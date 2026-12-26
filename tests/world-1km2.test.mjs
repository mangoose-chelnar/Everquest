import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_VERSION } from '../public/src/data.js';
import { createGame, migrateGame } from '../public/src/game.js';
import {
  CHUNK_TILES,
  CORE_OFFSET,
  WORLD_COLS,
  WORLD_ROWS,
  WORLD_UNITS,
  createTutorialMap,
  createTutorialWorld,
  getTutorialChunk
} from '../public/src/tutorialMap.js';
import { getVisibleChunkContents } from '../public/src/worldChunks.js';
import {
  getObjectWorldPosition,
  getSpawn3d,
  isPositionBlocked3d,
  moveAvatar3d
} from '../public/src/worldMath.js';
import { isPositionBlocked, moveAvatar } from '../public/src/world.js';

function tileKey(x, y) {
  return `${x}:${y}`;
}

function analyzeWorld(world) {
  const free = Array.from({ length: world.rows }, () => Array(world.cols).fill(true));
  const block = (obstacle) => {
    for (let y = obstacle.y; y < obstacle.y + obstacle.h; y += 1) {
      for (let x = obstacle.x; x < obstacle.x + obstacle.w; x += 1) {
        free[y][x] = false;
      }
    }
  };
  world.obstacles.forEach(block);
  for (let chunkY = 0; chunkY < 25; chunkY += 1) {
    for (let chunkX = 0; chunkX < 25; chunkX += 1) {
      getTutorialChunk(world, chunkX, chunkY).obstacles.forEach(block);
    }
  }
  const start = { x: Math.floor(world.spawn.x / 48), y: Math.floor(world.spawn.y / 48) };
  const distances = new Map([[tileKey(start.x, start.y), 0]]);
  const previous = new Map();
  const queue = [start];
  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index];
    const distance = distances.get(tileKey(current.x, current.y));
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = current.x + dx;
      const y = current.y + dy;
      const key = tileKey(x, y);
      if (x >= 0 && y >= 0 && x < world.cols && y < world.rows && free[y][x] && !distances.has(key)) {
        distances.set(key, distance + 1);
        previous.set(key, current);
        queue.push({ x, y });
      }
    }
  }
  return { free, distances, previous, start };
}

function getPath(analysis, target) {
  const path = [target];
  let current = target;
  while (tileKey(current.x, current.y) !== tileKey(analysis.start.x, analysis.start.y)) {
    current = analysis.previous.get(tileKey(current.x, current.y));
    assert.ok(current, `chemin absent vers ${tileKey(target.x, target.y)}`);
    path.push(current);
  }
  return path.reverse();
}

function followPath(world, path) {
  let avatar = { ...world.spawn };
  let avatar3d = getSpawn3d(world);
  for (const tile of path.slice(1)) {
    const target = { x: (tile.x + 0.5) * 48, y: (tile.y + 0.5) * 48 };
    while (avatar.x !== target.x || avatar.y !== target.y) {
      const dx = Math.sign(target.x - avatar.x) * Math.min(6, Math.abs(target.x - avatar.x));
      const dy = Math.sign(target.y - avatar.y) * Math.min(6, Math.abs(target.y - avatar.y));
      const moved = moveAvatar(world, avatar, dx, dy);
      assert.ok(moved.x !== avatar.x || moved.y !== avatar.y, `blocage 2D à ${avatar.x}:${avatar.y}`);
      avatar = moved;
    }
    const target3d = getObjectWorldPosition(tile, world);
    while (avatar3d.x !== target3d.x || avatar3d.z !== target3d.z) {
      const dx = Math.sign(target3d.x - avatar3d.x) * Math.min(1, Math.abs(target3d.x - avatar3d.x));
      const dz = Math.sign(target3d.z - avatar3d.z) * Math.min(1, Math.abs(target3d.z - avatar3d.z));
      const moved = moveAvatar3d(world, avatar3d, dx, dz);
      assert.ok(moved.x !== avatar3d.x || moved.z !== avatar3d.z, `blocage 3D à ${avatar3d.x}:${avatar3d.z}`);
      avatar3d = moved;
    }
  }
  return { avatar, avatar3d };
}

test('le monde fait 1 km² et conserve le noyau actuel à l’identique en 3D', () => {
  const core = createTutorialMap(42);
  const world = createTutorialWorld(42);
  assert.equal(world.cols, WORLD_COLS);
  assert.equal(world.rows, WORLD_ROWS);
  assert.equal(world.worldUnits, WORLD_UNITS);
  assert.equal(world.chunkTiles, CHUNK_TILES);
  assert.equal(world.layout, 'tutorial-1km2');
  assert.deepEqual(world.coreOffset, CORE_OFFSET);
  assert.equal(world.regions.length, 5);
  assert.equal(world.spawn.x, core.spawn.x + CORE_OFFSET.x * 48);
  assert.equal(world.spawn.y, core.spawn.y + CORE_OFFSET.y * 48);
  assert.deepEqual(world.spawn3d, core.spawn3d);
  assert.equal(world.structures.length, 3);
  world.structures.forEach((structure, index) => {
    assert.equal(structure.x, core.structures[index].x + CORE_OFFSET.x);
    assert.equal(structure.y, core.structures[index].y + CORE_OFFSET.y);
    assert.equal(structure.door.x, core.structures[index].door.x + CORE_OFFSET.x);
    assert.equal(structure.door.y, core.structures[index].door.y + CORE_OFFSET.y);
  });
  world.objects.forEach((object, index) => {
    const coreObject = core.objects[index];
    assert.equal(object.x, coreObject.x + CORE_OFFSET.x);
    assert.equal(object.y, coreObject.y + CORE_OFFSET.y);
    assert.deepEqual(getObjectWorldPosition(object, world), getObjectWorldPosition(coreObject, core));
  });
  assert.equal(isPositionBlocked(world, world.spawn.x, world.spawn.y), false);
  const spawn3d = getSpawn3d(world);
  assert.equal(isPositionBlocked3d(world, spawn3d.x, spawn3d.z), false);
  assert.equal(getVisibleChunkContents(world, 116, 132, 2).length, 25);
});

test('les chunks sont déterministes après éviction et indépendants de l’ordre de visite', () => {
  const world = createTutorialWorld(42);
  const sameWorld = createTutorialWorld(42);
  const differentWorld = createTutorialWorld(43);
  const first = getTutorialChunk(world, 0, 0);
  getTutorialChunk(world, 24, 24);
  assert.deepEqual(getTutorialChunk(sameWorld, 0, 0), first);
  assert.notDeepEqual(getTutorialChunk(differentWorld, 0, 0), first);
  for (let y = 0; y < 25; y += 1) {
    for (let x = 0; x < 25; x += 1) {
      getTutorialChunk(world, x, y);
    }
  }
  assert.deepEqual(getTutorialChunk(world, 0, 0), first);
  assert.equal(getVisibleChunkContents(world, 116, 132, 1).length, 9);
  assert.deepEqual(getVisibleChunkContents(createTutorialMap(42), 13, 18, 2), []);
});

test('toutes les routes et tous les objets sont connectés sur plusieurs graines', () => {
  for (const seed of [0, 1, 42, 999]) {
    const world = createTutorialWorld(seed);
    const analysis = analyzeWorld(world);
    for (const patch of world.groundPatches.filter((candidate) => candidate.name === 'paved-road')) {
      for (let y = patch.y; y < patch.y + patch.h; y += 1) {
        for (let x = patch.x; x < patch.x + patch.w; x += 1) {
          assert.equal(analysis.free[y][x], true, `route bloquée ${x}:${y}, graine ${seed}`);
          assert.ok(analysis.distances.has(tileKey(x, y)), `route isolée ${x}:${y}, graine ${seed}`);
        }
      }
    }
    for (const object of world.objects) {
      assert.ok(analysis.distances.has(tileKey(object.x, object.y)), `${object.id}, graine ${seed}`);
    }
    for (const target of [{ x: 102, y: 0 }, { x: 116, y: 249 }, { x: 0, y: 125 }, { x: 249, y: 125 }]) {
      assert.ok(analysis.distances.has(tileKey(target.x, target.y)), `bord ${target.x}:${target.y}, graine ${seed}`);
    }
  }
});

test('les quatre bords sont atteignables en marchant en 2D et 3D à travers les chunks', () => {
  const world = createTutorialWorld(42);
  const analysis = analyzeWorld(world);
  for (const target of [{ x: 102, y: 0 }, { x: 116, y: 249 }, { x: 0, y: 125 }, { x: 249, y: 125 }]) {
    const { avatar, avatar3d } = followPath(world, getPath(analysis, target));
    assert.equal(avatar.x, (target.x + 0.5) * 48);
    assert.equal(avatar.y, (target.y + 0.5) * 48);
    assert.equal(avatar3d.x, getObjectWorldPosition(target, world).x);
    assert.equal(avatar3d.z, getObjectWorldPosition(target, world).z);
  }
});

test('les sauvegardes 5 et 6 conservent leur position dans le noyau centré', () => {
  for (const version of [5, 6]) {
    const current = createGame('Aelin', 'ranger', () => 0.125);
    const oldSave = JSON.parse(JSON.stringify(current));
    oldSave.version = version;
    oldSave.world.worldVersion = 1;
    oldSave.player.avatar = {
      ...oldSave.player.avatar,
      x: oldSave.player.avatar.x - CORE_OFFSET.x * 48,
      y: oldSave.player.avatar.y - CORE_OFFSET.y * 48
    };
    const previous3d = { ...oldSave.player.avatar3d };
    oldSave.combat = { enemyId: 'tutorialLurker', health: 46, maxHealth: 46, guard: false, round: 1 };
    const migrated = migrateGame(oldSave);
    assert.equal(migrated.version, GAME_VERSION);
    assert.equal(migrated.world.worldVersion, 2);
    assert.equal(migrated.world.tutorialSeed, current.world.tutorialSeed);
    assert.deepEqual(migrated.player.avatar, current.player.avatar);
    assert.deepEqual(migrated.player.avatar3d, previous3d);
    assert.deepEqual(migrated.combat, oldSave.combat);
    const map = createTutorialWorld(migrated.world.tutorialSeed);
    assert.equal(map.layout, 'tutorial-1km2');
    assert.equal(isPositionBlocked(map, migrated.player.avatar.x, migrated.player.avatar.y), false);
    assert.equal(isPositionBlocked3d(map, migrated.player.avatar3d.x, migrated.player.avatar3d.z), false);
  }
});
