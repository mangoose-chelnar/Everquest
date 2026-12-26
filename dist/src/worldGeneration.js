import { CAVE_RETURN, WORLD_MAPS } from './data.js';
import { createTutorialMap } from './tutorialMap.js';
import { MAP_TILE_PIXELS } from './worldMath.js';

const caveCache = new Map();
const tutorialCache = new Map();

function createRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function tileKey(x, y) {
  return `${x}:${y}`;
}

function getNeighbors(grid, x, y, step = 1) {
  return [
    { x: x + step, y },
    { x: x - step, y },
    { x, y: y + step },
    { x, y: y - step }
  ].filter((tile) => tile.y >= 0 && tile.y < grid.length && tile.x >= 0 && tile.x < grid[0].length);
}

function carveMaze(grid, random, start) {
  const visited = new Set([tileKey(start.x, start.y)]);
  const stack = [start];
  grid[start.y][start.x] = false;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const candidates = getNeighbors(grid, current.x, current.y, 2).filter((tile) => (
      tile.x > 0 && tile.x < grid[0].length - 1
      && tile.y > 0 && tile.y < grid.length - 1
      && !visited.has(tileKey(tile.x, tile.y))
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

function openRooms(grid, random) {
  for (let room = 0; room < 6; room += 1) {
    const centerX = 1 + Math.floor(random() * ((grid[0].length - 2) / 2)) * 2;
    const centerY = 1 + Math.floor(random() * ((grid.length - 2) / 2)) * 2;
    for (let y = centerY - 1; y <= centerY + 1; y += 1) {
      for (let x = centerX - 1; x <= centerX + 1; x += 1) {
        if (x > 0 && x < grid[0].length - 1 && y > 0 && y < grid.length - 1) {
          grid[y][x] = false;
        }
      }
    }
  }
  for (let loop = 0; loop < 10; loop += 1) {
    const x = 1 + Math.floor(random() * ((grid[0].length - 2) / 2)) * 2;
    const y = 1 + Math.floor(random() * ((grid.length - 2) / 2)) * 2;
    const directions = [{ x: 2, y: 0 }, { x: 0, y: 2 }];
    const direction = directions[Math.floor(random() * directions.length)];
    const nextX = x + direction.x;
    const nextY = y + direction.y;
    if (nextX < grid[0].length - 1 && nextY < grid.length - 1) {
      grid[y + direction.y / 2][x + direction.x / 2] = false;
    }
  }
}

function createWallObstacles(grid) {
  const obstacles = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) {
        x += 1;
        continue;
      }
      const start = x;
      while (x < row.length && row[x]) {
        x += 1;
      }
      obstacles.push({ x: start, y, w: x - start, h: 1, type: 'caveWall' });
    }
  });
  return obstacles;
}

function getDistances(grid, start) {
  const distances = new Map([[tileKey(start.x, start.y), 0]]);
  const queue = [start];
  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index];
    const distance = distances.get(tileKey(current.x, current.y));
    getNeighbors(grid, current.x, current.y).forEach((next) => {
      const key = tileKey(next.x, next.y);
      if (!grid[next.y][next.x] && !distances.has(key)) {
        distances.set(key, distance + 1);
        queue.push(next);
      }
    });
  }
  return distances;
}

function getContentTiles(grid, distances, start) {
  return [...distances.entries()].map(([key, distance]) => {
    const [x, y] = key.split(':').map(Number);
    return { x, y, distance };
  }).filter((tile) => (
    tile.distance >= 5
    && tile.y < grid.length - 2
    && !(tile.x === start.x && tile.y === start.y)
  )).sort((a, b) => b.distance - a.distance || a.y - b.y || a.x - b.x);
}

export function createCaveSeed(text) {
  let hash = 2166136261;
  for (const character of String(text)) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  }
  return (hash >>> 0) % 1000000000;
}

export function generateCaveMap(seed) {
  const random = createRandom(seed);
  const base = WORLD_MAPS.cave;
  const grid = Array.from({ length: base.rows }, () => Array(base.cols).fill(true));
  const start = { x: 11, y: 13 };
  carveMaze(grid, random, start);
  openRooms(grid, random);
  grid[start.y + 1][start.x] = false;
  grid[start.y + 2][start.x] = false;
  const distances = getDistances(grid, start);
  const contentTiles = getContentTiles(grid, distances, start);
  const enemyTile = contentTiles[0];
  const resourceTile = contentTiles.find((tile) => (
    Math.abs(tile.x - enemyTile.x) + Math.abs(tile.y - enemyTile.y) >= 4
  )) ?? contentTiles[1];
  const occupied = new Set([
    tileKey(start.x, start.y),
    tileKey(start.x, start.y + 1),
    tileKey(enemyTile.x, enemyTile.y),
    tileKey(resourceTile.x, resourceTile.y)
  ]);
  const decorations = [];
  getNeighbors(grid, start.x, start.y).filter((tile) => (
    !grid[tile.y][tile.x] && !occupied.has(tileKey(tile.x, tile.y)) && tile.y < base.rows - 2
  )).slice(0, 2).forEach((tile) => {
    occupied.add(tileKey(tile.x, tile.y));
    decorations.push({ icon: '🕯️', x: tile.x, y: tile.y });
  });
  const decorationTiles = [...distances.keys()].map((key) => {
    const [x, y] = key.split(':').map(Number);
    return { x, y };
  }).filter((tile) => !occupied.has(tileKey(tile.x, tile.y)) && tile.y < base.rows - 2);
  const decorationIcons = ['✨', '🪨', '🕯️', '💎'];
  for (let index = 0; index < 8 && decorationTiles.length > 0; index += 1) {
    const tile = decorationTiles.splice(Math.floor(random() * decorationTiles.length), 1)[0];
    decorations.push({ icon: decorationIcons[index % decorationIcons.length], x: tile.x, y: tile.y });
  }
  return {
    ...base,
    seed,
    spawn: {
      x: (start.x + 0.5) * MAP_TILE_PIXELS,
      y: (start.y + 0.5) * MAP_TILE_PIXELS,
      direction: 'up'
    },
    obstacles: createWallObstacles(grid),
    decorations,
    objects: [
      {
        kind: 'door',
        id: 'caveExit',
        name: 'Sortie de la grotte',
        icon: '🚪',
        exit: true,
        x: start.x,
        y: start.y + 1,
        target: 'forest',
        targetSpawn: { ...CAVE_RETURN.spawn },
        targetSpawn3d: { ...CAVE_RETURN.spawn3d }
      },
      { kind: 'resource', id: 'caveCrystal', x: resourceTile.x, y: resourceTile.y },
      { kind: 'enemy', id: 'caveLurker', x: enemyTile.x, y: enemyTile.y }
    ]
  };
}

function getCachedMap(cache, seed, generate) {
  if (!cache.has(seed)) {
    if (cache.size >= 12) {
      cache.delete(cache.keys().next().value);
    }
    cache.set(seed, generate(seed));
  }
  return cache.get(seed);
}

export function getWorldMap(state, locationId) {
  if (locationId === 'village') {
    const seed = state.world?.tutorialSeed ?? createCaveSeed(`${state.player?.name ?? 'Brumeval'}:tutorial`);
    return getCachedMap(tutorialCache, seed, createTutorialMap);
  }
  if (locationId !== 'cave') {
    return WORLD_MAPS[locationId];
  }
  const seed = state.world?.caveSeed ?? createCaveSeed(state.player?.name ?? 'Brumeval');
  return getCachedMap(caveCache, seed, generateCaveMap);
}
