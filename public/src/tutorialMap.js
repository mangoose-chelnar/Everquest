const COLS = 44;
const ROWS = 22;
const TILE_PIXELS = 48;
const WORLD_SCALE = 4;
const CAVE = { x: 29, y: 2, w: 14, h: 19 };

export const WORLD_COLS = 250;
export const WORLD_ROWS = 250;
export const WORLD_UNITS = 1000;
export const CHUNK_TILES = 10;
export const CORE_OFFSET = { x: 103, y: 114 };

const CHUNK_CACHE_LIMIT = 128;
const chunkCache = new Map();
const MACRO_ROADS = [
  { name: 'paved-road', x: 115, y: 135, w: 3, h: 115, texture: 'pavers', color: '#8b8173' },
  { name: 'paved-road', x: 0, y: 124, w: 104, h: 3, texture: 'pavers', color: '#8b8173' },
  { name: 'paved-road', x: 146, y: 124, w: 104, h: 3, texture: 'pavers', color: '#8b8173' },
  { name: 'paved-road', x: 101, y: 0, w: 3, h: 124, texture: 'pavers', color: '#8b8173' },
  { name: 'paved-road', x: 101, y: 122, w: 7, h: 2, texture: 'pavers', color: '#8b8173' },
  { name: 'paved-road', x: 115, y: 135, w: 135, h: 3, texture: 'pavers', color: '#8b8173' },
  { name: 'paved-road', x: 246, y: 124, w: 3, h: 14, texture: 'pavers', color: '#8b8173' }
];
const REGIONS = [
  { id: 'forest', name: 'Forêt du tutoriel', x: 0, y: 0, w: 250, h: 114 },
  { id: 'hills', name: 'Collines du tutoriel', x: 0, y: 136, w: 250, h: 114 },
  { id: 'plain', name: 'Plaine occidentale', x: 0, y: 114, w: 103, h: 22 },
  { id: 'ruins', name: 'Ruines orientales', x: 147, y: 114, w: 103, h: 22 },
  { id: 'meadow', name: 'Prairie de Brumeval', x: 103, y: 114, w: 44, h: 22 }
];

function createRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function hashText(text) {
  let hash = 2166136261;
  for (const character of String(text)) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  }
  return hash >>> 0;
}

function tileKey(x, y) {
  return `${x}:${y}`;
}

function insideCave(x, y) {
  return x >= CAVE.x && x < CAVE.x + CAVE.w && y >= CAVE.y && y < CAVE.y + CAVE.h;
}

function insideCaveInterior(x, y) {
  return x > CAVE.x && x < CAVE.x + CAVE.w - 1 && y > CAVE.y && y < CAVE.y + CAVE.h - 1;
}

function caveNeighbors(x, y, step = 1) {
  return [
    { x: x + step, y },
    { x: x - step, y },
    { x, y: y + step },
    { x, y: y - step }
  ].filter((tile) => insideCave(tile.x, tile.y));
}

function carveRect(grid, x, y, width, height) {
  for (let tileY = y; tileY < y + height; tileY += 1) {
    for (let tileX = x; tileX < x + width; tileX += 1) {
      if (insideCave(tileX, tileY)) {
        grid[tileY][tileX] = false;
      }
    }
  }
}

function carveCaveMaze(grid, random, start) {
  const visited = new Set([tileKey(start.x, start.y)]);
  const stack = [start];
  grid[start.y][start.x] = false;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const candidates = caveNeighbors(current.x, current.y, 2).filter((tile) => (
      insideCaveInterior(tile.x, tile.y) && !visited.has(tileKey(tile.x, tile.y))
    ));
    if (candidates.length === 0) {
      stack.pop();
      continue;
    }
    const next = candidates.splice(Math.floor(random() * candidates.length), 1)[0];
    grid[(current.y + next.y) / 2][(current.x + next.x) / 2] = false;
    grid[next.y][next.x] = false;
    visited.add(tileKey(next.x, next.y));
    stack.push(next);
  }
}

function openCaveRooms(grid, random) {
  for (let room = 0; room < 5; room += 1) {
    const centerX = CAVE.x + 2 + Math.floor(random() * (CAVE.w - 4));
    const centerY = CAVE.y + 2 + Math.floor(random() * (CAVE.h - 4));
    carveRect(grid, centerX - 1, centerY - 1, 3, 3);
  }
  for (let loop = 0; loop < 8; loop += 1) {
    const x = CAVE.x + 2 + Math.floor(random() * (CAVE.w - 4));
    const y = CAVE.y + 2 + Math.floor(random() * (CAVE.h - 4));
    const directions = [{ x: 2, y: 0 }, { x: 0, y: 2 }];
    const direction = directions[Math.floor(random() * directions.length)];
    const nextX = x + direction.x;
    const nextY = y + direction.y;
    if (insideCaveInterior(nextX, nextY) && !grid[y][x] && !grid[nextY][nextX]) {
      grid[y + direction.y / 2][x + direction.x / 2] = false;
    }
  }
}

function getCaveDistances(grid, start) {
  const distances = new Map([[tileKey(start.x, start.y), 0]]);
  const queue = [start];
  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index];
    const distance = distances.get(tileKey(current.x, current.y));
    caveNeighbors(current.x, current.y).forEach((next) => {
      const key = tileKey(next.x, next.y);
      if (!grid[next.y][next.x] && !distances.has(key)) {
        distances.set(key, distance + 1);
        queue.push(next);
      }
    });
  }
  return distances;
}

function createCaveObstacles(grid) {
  const obstacles = [];
  for (let y = CAVE.y; y < CAVE.y + CAVE.h; y += 1) {
    let x = CAVE.x;
    while (x < CAVE.x + CAVE.w) {
      if (!grid[y][x]) {
        x += 1;
        continue;
      }
      const start = x;
      while (x < CAVE.x + CAVE.w && grid[y][x]) {
        x += 1;
      }
      obstacles.push({ x: start, y, w: x - start, h: 1, type: 'caveWall' });
    }
  }
  return obstacles;
}

function addHouse(map, x, y, variant) {
  const width = 7;
  const height = 6;
  const doorX = x + 3;
  const bottom = y + height - 1;
  map.obstacles.push(
    { x, y, w: width, h: 1, type: 'houseWall' },
    { x, y: y + 1, w: 1, h: height - 1, type: 'houseWall' },
    { x: x + width - 1, y: y + 1, w: 1, h: height - 1, type: 'houseWall' },
    { x, y: bottom, w: 3, h: 1, type: 'houseWall' },
    { x: doorX + 1, y: bottom, w: 3, h: 1, type: 'houseWall' }
  );
  map.structures.push({
    type: 'house',
    variant,
    x,
    y,
    w: width,
    h: height,
    openInterior: true,
    doorWidth: 4,
    door: { x: doorX, y: bottom }
  });

  if (variant === 'maelis') {
    map.obstacles.push(
      { x: x + 1, y: y + 1, w: 3, h: 1, type: 'furniture', variant: 'shelf' },
      { x: x + 4, y: y + 3, w: 1, h: 1, type: 'furniture', variant: 'table' },
      { x: x + 1, y: y + 4, w: 1, h: 1, type: 'furniture', variant: 'fireplace' }
    );
  } else if (variant === 'brann') {
    map.obstacles.push(
      { x: x + 1, y: y + 1, w: 3, h: 1, type: 'furniture', variant: 'shelf' },
      { x: x + 4, y: y + 3, w: 1, h: 1, type: 'furniture', variant: 'table' },
      { x: x + 1, y: y + 4, w: 1, h: 1, type: 'furniture', variant: 'fireplace' }
    );
  } else {
    map.obstacles.push(
      { x: x + 1, y: y + 1, w: 4, h: 1, type: 'furniture', variant: 'counter' },
      { x: x + 1, y: y + 3, w: 1, h: 1, type: 'furniture', variant: 'table' },
      { x: x + 4, y: y + 4, w: 1, h: 1, type: 'furniture', variant: 'table' },
      { x: x + 5, y: y + 4, w: 1, h: 1, type: 'furniture', variant: 'fireplace' }
    );
  }
  map.decorations.push({ icon: '🕯️', x: x + 4, y: y + 2 });
}

function addVillage(map) {
  addHouse(map, 2, 2, 'maelis');
  addHouse(map, 11, 2, 'brann');
  addHouse(map, 20, 2, 'inn');
  map.obstacles.push(
    { x: 1, y: 10, w: 2, h: 2, type: 'trees' },
    { x: 27, y: 2, w: 2, h: 2, type: 'trees' },
    { x: 1, y: 16, w: 2, h: 2, type: 'trees' },
    { x: 26, y: 17, w: 2, h: 2, type: 'trees' }
  );
  map.groundPatches.push(
    { name: 'paved-road', x: 12, y: 8, w: 3, h: 13, texture: 'pavers', color: '#8b8173' },
    { name: 'paved-road', x: 4, y: 8, w: 23, h: 2, texture: 'pavers', color: '#8b8173' },
    { name: 'paved-road', x: 4, y: 10, w: 29, h: 3, texture: 'pavers', color: '#8b8173' }
  );
  map.props.push(
    { type: 'well', icon: '⛲', x: 7, y: 13 },
    { type: 'stall', icon: '⚖️', x: 16, y: 13 },
    { type: 'lantern', icon: '🏮', x: 11, y: 10, withLight: true },
    { type: 'lantern', icon: '🏮', x: 15, y: 10, withLight: false },
    { type: 'lantern', icon: '🏮', x: 11, y: 16, withLight: true },
    { type: 'lantern', icon: '🏮', x: 15, y: 16, withLight: false },
    { type: 'lantern', icon: '🏮', x: 28, y: 10, withLight: true },
    { type: 'lantern', icon: '🏮', x: 28, y: 12, withLight: true },
    { type: 'fence', icon: '🚧', x: 7, y: 17, length: 5 },
    { type: 'fence', icon: '🚧', x: 19, y: 17, length: 5 },
    { type: 'banner', icon: '🚩', x: 3, y: 8 },
    { type: 'banner', icon: '🚩', x: 18, y: 8, rotation: Math.PI },
    { type: 'crate', icon: '📦', x: 18, y: 13, scale: 0.8 },
    { type: 'barrel', icon: '🛢️', x: 19, y: 13, scale: 0.8 }
  );
  map.decorations.push(
    { icon: '🌳', x: 1, y: 5 }, { icon: '🌳', x: 9, y: 5 },
    { icon: '🌳', x: 18, y: 5 }, { icon: '🌳', x: 27, y: 5 },
    { icon: '🌳', x: 2, y: 19 }, { icon: '🌳', x: 25, y: 19 },
    { icon: '🪴', x: 6, y: 10 }, { icon: '🪴', x: 17, y: 10 },
    { icon: '🪴', x: 8, y: 15 }
  );
  map.objects.push(
    { kind: 'npc', id: 'maelis', x: 5, y: 4 },
    { kind: 'npc', id: 'brann', x: 14, y: 4 },
    { kind: 'npc', id: 'lyra', x: 15, y: 12 },
    { kind: 'rest', id: 'inn', name: 'Chambre du Cerf', icon: '🛏️', x: 24, y: 5 }
  );
}

function addProceduralCave(map, random) {
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
  for (let y = CAVE.y; y < CAVE.y + CAVE.h; y += 1) {
    for (let x = CAVE.x; x < CAVE.x + CAVE.w; x += 1) {
      grid[y][x] = true;
    }
  }
  const start = { x: 31, y: 11 };
  carveCaveMaze(grid, random, start);
  openCaveRooms(grid, random);
  carveRect(grid, 28, 9, 6, 5);
  carveRect(grid, 24, 10, 9, 3);
  const distances = getCaveDistances(grid, start);
  const candidates = [...distances.entries()].map(([key, distance]) => {
    const [x, y] = key.split(':').map(Number);
    return { x, y, distance };
  }).filter((tile) => tile.distance >= 5 && !(tile.x >= 28 && tile.x <= 33 && tile.y >= 9 && tile.y <= 13))
    .sort((a, b) => b.distance - a.distance || a.y - b.y || a.x - b.x);
  const enemy = candidates[0];
  const resource = candidates.find((tile) => Math.abs(tile.x - enemy.x) + Math.abs(tile.y - enemy.y) >= 4) ?? candidates[1];
  map.obstacles.push(...createCaveObstacles(grid));
  map.objects.push(
    { kind: 'resource', id: 'tutorialCrystal', x: resource.x, y: resource.y },
    { kind: 'enemy', id: 'tutorialLurker', x: enemy.x, y: enemy.y }
  );

  const occupied = new Set([tileKey(resource.x, resource.y), tileKey(enemy.x, enemy.y)]);
  const decorationTiles = [...distances.keys()].map((key) => {
    const [x, y] = key.split(':').map(Number);
    return { x, y };
  }).filter((tile) => !occupied.has(tileKey(tile.x, tile.y)) && !(tile.x >= 28 && tile.x <= 33 && tile.y >= 9 && tile.y <= 13));
  const icons = ['🕯️', '✨', '🪨', '💎'];
  for (let index = 0; index < 10 && decorationTiles.length > 0; index += 1) {
    const tile = decorationTiles.splice(Math.floor(random() * decorationTiles.length), 1)[0];
    map.decorations.push({ icon: icons[index % icons.length], x: tile.x, y: tile.y });
  }
}

export function createTutorialMap(seed = 0) {
  const random = createRandom(seed);
  const map = {
    cols: COLS,
    rows: ROWS,
    ground: '#2c4438',
    accent: '#d8b76e',
    scene: 'village',
    layout: 'tutorial',
    procedural: true,
    seed,
    texture: 'grass',
    spawn: { x: 13.5 * TILE_PIXELS, y: 18.5 * TILE_PIXELS, direction: 'up' },
    spawn3d: { x: (13.5 - COLS / 2) * WORLD_SCALE, z: (18.5 - ROWS / 2) * WORLD_SCALE, yaw: 0, pitch: 0 },
    obstacles: [],
    structures: [],
    groundPatches: [
      { name: 'cave-floor', x: CAVE.x, y: CAVE.y, w: CAVE.w, h: CAVE.h, texture: 'stone', color: '#27252d' }
    ],
    ceilingPatches: [
      { x: CAVE.x, y: CAVE.y, w: CAVE.w, h: CAVE.h, height: 4.5, texture: 'stone' }
    ],
    props: [],
    decorations: [],
    objects: []
  };
  addVillage(map);
  addProceduralCave(map, random);
  return map;
}

function shiftItem(item, offset) {
  const shifted = { ...item, x: item.x + offset.x, y: item.y + offset.y };
  if (item.door) {
    shifted.door = { ...item.door, x: item.door.x + offset.x, y: item.door.y + offset.y };
  }
  return shifted;
}

function shiftItems(items, offset) {
  return items.map((item) => shiftItem(item, offset));
}

function createEmptyChunk(x, y) {
  return {
    x,
    y,
    obstacles: [],
    structures: [],
    groundPatches: [],
    ceilingPatches: [],
    props: [],
    decorations: [],
    objects: []
  };
}

function isCoreTile(world, x, y) {
  return x >= world.coreOffset.x && x < world.coreOffset.x + world.coreCols
    && y >= world.coreOffset.y && y < world.coreOffset.y + world.coreRows;
}

function isRoadTile(world, x, y) {
  return world.groundPatches.some((patch) => (
    patch.name === 'paved-road'
    && x >= patch.x && x < patch.x + patch.w
    && y >= patch.y && y < patch.y + patch.h
  ));
}

function getRegion(world, x, y) {
  return world.regions.find((region) => (
    x >= region.x && x < region.x + region.w
    && y >= region.y && y < region.y + region.h
  ))?.id ?? 'meadow';
}

function generateChunk(world, chunkX, chunkY) {
  const chunk = createEmptyChunk(chunkX, chunkY);
  const random = createRandom(hashText(`${world.generatorVersion}:${world.seed}:${chunkX}:${chunkY}`));
  const startX = chunkX * CHUNK_TILES;
  const startY = chunkY * CHUNK_TILES;
  const decorationIcons = { forest: '🍄', hills: '🪨', ruins: '📜', plain: '🌾', meadow: '🌼' };
  for (let y = startY; y < startY + CHUNK_TILES; y += 1) {
    for (let x = startX; x < startX + CHUNK_TILES; x += 1) {
      if (isCoreTile(world, x, y) || isRoadTile(world, x, y)) {
        continue;
      }
      const region = getRegion(world, x, y);
      const obstacleRoll = random();
      let blocked = false;
      if (region === 'forest' && obstacleRoll < 0.11) {
        chunk.obstacles.push({ x, y, w: 1, h: 1, type: 'trees' });
        blocked = true;
      } else if (region === 'hills' && obstacleRoll < 0.075) {
        chunk.obstacles.push({ x, y, w: 1, h: 1, type: 'rock' });
        blocked = true;
      } else if (region === 'ruins' && obstacleRoll < 0.055) {
        chunk.obstacles.push({ x, y, w: 1, h: 1, type: 'column' });
        blocked = true;
      } else if (region === 'plain' && obstacleRoll < 0.025) {
        chunk.obstacles.push({ x, y, w: 1, h: 1, type: 'trees' });
        blocked = true;
      } else if (region === 'meadow' && obstacleRoll < 0.012) {
        chunk.obstacles.push({ x, y, w: 1, h: 1, type: 'trees' });
        blocked = true;
      }
      if (!blocked && random() < 0.035) {
        chunk.decorations.push({ icon: decorationIcons[region], x, y });
      }
    }
  }
  return chunk;
}

export function createTutorialWorld(seed = 0) {
  const core = createTutorialMap(seed);
  const offset = { ...CORE_OFFSET };
  return {
    ...core,
    cols: WORLD_COLS,
    rows: WORLD_ROWS,
    worldUnits: WORLD_UNITS,
    chunkTiles: CHUNK_TILES,
    generatorVersion: 2,
    layout: 'tutorial-1km2',
    coreOffset: offset,
    coreCols: COLS,
    coreRows: ROWS,
    regions: REGIONS.map((region) => ({ ...region })),
    spawn: {
      ...core.spawn,
      x: core.spawn.x + offset.x * TILE_PIXELS,
      y: core.spawn.y + offset.y * TILE_PIXELS
    },
    spawn3d: { ...core.spawn3d },
    obstacles: shiftItems(core.obstacles, offset),
    structures: shiftItems(core.structures, offset),
    groundPatches: [
      ...shiftItems(core.groundPatches, offset),
      ...MACRO_ROADS.map((patch) => ({ ...patch }))
    ],
    ceilingPatches: shiftItems(core.ceilingPatches, offset),
    props: shiftItems(core.props, offset),
    decorations: shiftItems(core.decorations, offset),
    objects: shiftItems(core.objects, offset)
  };
}

export function getTutorialChunk(world, chunkX, chunkY) {
  if (chunkX < 0 || chunkY < 0 || chunkX >= Math.ceil(world.cols / CHUNK_TILES) || chunkY >= Math.ceil(world.rows / CHUNK_TILES)) {
    return createEmptyChunk(chunkX, chunkY);
  }
  const key = `${world.generatorVersion}:${world.seed}:${chunkX}:${chunkY}`;
  if (chunkCache.has(key)) {
    const chunk = chunkCache.get(key);
    chunkCache.delete(key);
    chunkCache.set(key, chunk);
    return chunk;
  }
  const chunk = generateChunk(world, chunkX, chunkY);
  if (chunkCache.size >= CHUNK_CACHE_LIMIT) {
    chunkCache.delete(chunkCache.keys().next().value);
  }
  chunkCache.set(key, chunk);
  return chunk;
}
