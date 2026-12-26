import { getNearbyObstacles } from './worldChunks.js';

export const WORLD_SCALE = 4;
export const MAP_TILE_PIXELS = 48;

export function getSpawn3d(map) {
  if (map.spawn3d) {
    return { ...map.spawn3d };
  }
  return {
    x: (map.spawn.x / MAP_TILE_PIXELS - map.cols / 2) * WORLD_SCALE,
    z: (map.spawn.y / MAP_TILE_PIXELS - map.rows / 2) * WORLD_SCALE,
    yaw: 0,
    pitch: 0
  };
}

export function getObjectWorldPosition(object, map) {
  return {
    x: (object.x + 0.5 - map.cols / 2) * WORLD_SCALE,
    z: (object.y + 0.5 - map.rows / 2) * WORLD_SCALE
  };
}

export function isPositionBlocked3d(map, x, z, radius = 0.45) {
  const halfWidth = map.cols * WORLD_SCALE / 2;
  const halfDepth = map.rows * WORLD_SCALE / 2;
  if (x < -halfWidth + radius || x > halfWidth - radius || z < -halfDepth + radius || z > halfDepth - radius) {
    return true;
  }
  const tileX = Math.floor(x / WORLD_SCALE + map.cols / 2);
  const tileY = Math.floor(z / WORLD_SCALE + map.rows / 2);
  return getNearbyObstacles(map, tileX, tileY).some((obstacle) => {
    const left = (obstacle.x - map.cols / 2) * WORLD_SCALE - radius;
    const right = (obstacle.x + obstacle.w - map.cols / 2) * WORLD_SCALE + radius;
    const top = (obstacle.y - map.rows / 2) * WORLD_SCALE - radius;
    const bottom = (obstacle.y + obstacle.h - map.rows / 2) * WORLD_SCALE + radius;
    return x > left && x < right && z > top && z < bottom;
  });
}

export function moveAvatar3d(map, avatar, dx, dz) {
  const candidates = [
    { x: avatar.x + dx, z: avatar.z + dz },
    { x: avatar.x + dx, z: avatar.z },
    { x: avatar.x, z: avatar.z + dz }
  ];
  const destination = candidates.find((candidate) => !isPositionBlocked3d(map, candidate.x, candidate.z));
  return {
    ...avatar,
    x: destination?.x ?? avatar.x,
    z: destination?.z ?? avatar.z
  };
}

export function getNearbyObject3d(objects, map, avatar, radius = 3.4) {
  const nearby = objects.map((object) => {
    const position = getObjectWorldPosition(object, map);
    return {
      ...object,
      worldX: position.x,
      worldZ: position.z,
      distance: Math.hypot(avatar.x - position.x, avatar.z - position.z)
    };
  }).filter((object) => object.distance <= radius).sort((a, b) => a.distance - b.distance);
  return nearby[0] ?? null;
}
