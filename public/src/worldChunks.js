import { CHUNK_TILES, getTutorialChunk } from './tutorialMap.js';

const obstacleIndices = new WeakMap();

function chunkKey(x, y) {
  return `${x}:${y}`;
}

function getChunkCoordinates(map, tileX, tileY, radius) {
  const centerX = Math.floor(tileX / CHUNK_TILES);
  const centerY = Math.floor(tileY / CHUNK_TILES);
  const maximumX = Math.ceil(map.cols / CHUNK_TILES) - 1;
  const maximumY = Math.ceil(map.rows / CHUNK_TILES) - 1;
  const coordinates = [];
  for (let y = centerY - radius; y <= centerY + radius; y += 1) {
    for (let x = centerX - radius; x <= centerX + radius; x += 1) {
      if (x >= 0 && y >= 0 && x <= maximumX && y <= maximumY) {
        coordinates.push({ x, y });
      }
    }
  }
  return coordinates;
}

function getObstacleIndex(map) {
  const source = map.obstacles ?? [];
  const previous = obstacleIndices.get(map);
  if (previous?.source === source && previous.length === source.length) {
    return previous;
  }
  const chunks = new Map();
  source.forEach((obstacle) => {
    const width = Math.max(1, obstacle.w ?? 1);
    const height = Math.max(1, obstacle.h ?? 1);
    const minimumX = Math.floor(obstacle.x / CHUNK_TILES);
    const maximumX = Math.floor((obstacle.x + width - 1) / CHUNK_TILES);
    const minimumY = Math.floor(obstacle.y / CHUNK_TILES);
    const maximumY = Math.floor((obstacle.y + height - 1) / CHUNK_TILES);
    for (let y = minimumY; y <= maximumY; y += 1) {
      for (let x = minimumX; x <= maximumX; x += 1) {
        const key = chunkKey(x, y);
        if (!chunks.has(key)) {
          chunks.set(key, []);
        }
        chunks.get(key).push(obstacle);
      }
    }
  });
  const index = { source, length: source.length, chunks };
  obstacleIndices.set(map, index);
  return index;
}

export function getVisibleChunkContents(map, tileX, tileY, radius = 2) {
  if (map.layout !== 'tutorial-1km2') {
    return [];
  }
  return getChunkCoordinates(map, tileX, tileY, radius).map(({ x, y }) => getTutorialChunk(map, x, y));
}

export function getNearbyObstacles(map, tileX, tileY) {
  const index = getObstacleIndex(map);
  const obstacles = new Set();
  getChunkCoordinates(map, tileX, tileY, 1).forEach(({ x, y }) => {
    (index.chunks.get(chunkKey(x, y)) ?? []).forEach((obstacle) => obstacles.add(obstacle));
    if (map.layout === 'tutorial-1km2') {
      getTutorialChunk(map, x, y).obstacles.forEach((obstacle) => obstacles.add(obstacle));
    }
  });
  return [...obstacles];
}
