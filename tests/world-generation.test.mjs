import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../public/src/game.js';
import { createCaveSeed, generateCaveMap, getWorldMap } from '../public/src/worldGeneration.js';
import { getSpawn3d, isPositionBlocked3d, WORLD_SCALE } from '../public/src/worldMath.js';
import { isPositionBlocked } from '../public/src/world.js';

function analyzeCave(map) {
  const free = Array.from({ length: map.rows }, () => Array(map.cols).fill(true));
  for (const obstacle of map.obstacles) {
    for (let y = obstacle.y; y < obstacle.y + obstacle.h; y += 1) {
      for (let x = obstacle.x; x < obstacle.x + obstacle.w; x += 1) {
        free[y][x] = false;
      }
    }
  }
  const start = { x: Math.floor(map.spawn.x / 48), y: Math.floor(map.spawn.y / 48) };
  const distances = new Map([[`${start.x}:${start.y}`, 0]]);
  const queue = [start];
  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index];
    const distance = distances.get(`${current.x}:${current.y}`);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = current.x + dx;
      const y = current.y + dy;
      const key = `${x}:${y}`;
      if (x >= 0 && x < map.cols && y >= 0 && y < map.rows && free[y][x] && !distances.has(key)) {
        distances.set(key, distance + 1);
        queue.push({ x, y });
      }
    }
  }
  return { free, distances };
}

test('la génération procédurale est déterministe et varie avec la graine', () => {
  const first = generateCaveMap(12345);
  const same = generateCaveMap(12345);
  const different = generateCaveMap(67890);
  assert.deepEqual(first, same);
  assert.notDeepEqual(first.obstacles, different.obstacles);
  assert.equal(first.seed, 12345);
  assert.notEqual(createCaveSeed('Aelin'), createCaveSeed('Brann'));

  const state = createGame('Aelin');
  state.world.caveSeed = 12345;
  assert.deepEqual(getWorldMap(state, 'cave'), first);
  assert.equal(getWorldMap(state, 'cave'), getWorldMap(state, 'cave'));
});

test('chaque graine testée garde toutes les cases et tous les objets accessibles', () => {
  for (let index = 0; index < 16; index += 1) {
    const map = generateCaveMap(index * 7919 + 17);
    const { free, distances } = analyzeCave(map);
    const freeCount = free.flat().filter(Boolean).length;
    assert.equal(distances.size, freeCount, `graine ${map.seed}`);
    for (const object of map.objects) {
      const key = `${object.x}:${object.y}`;
      assert.ok(distances.has(key), `objet ${object.id} inaccessible pour la graine ${map.seed}`);
      assert.equal(isPositionBlocked(map, (object.x + 0.5) * 48, (object.y + 0.5) * 48, 0), false, object.id);
      if (object.kind !== 'door') {
        assert.ok(distances.get(key) >= 5, `${object.id} est trop proche de l’entrée`);
      }
    }
    const spawn = getSpawn3d(map);
    assert.equal(isPositionBlocked3d(map, spawn.x, spawn.z), false);
    const wall = map.obstacles[0];
    const wallX = (wall.x + wall.w / 2 - map.cols / 2) * WORLD_SCALE;
    const wallZ = (wall.y + wall.h / 2 - map.rows / 2) * WORLD_SCALE;
    assert.equal(isPositionBlocked3d(map, wallX, wallZ), true);
  }
});
