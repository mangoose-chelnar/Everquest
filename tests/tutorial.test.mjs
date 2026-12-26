import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_VERSION } from '../public/src/data.js';
import { createGame, migrateGame } from '../public/src/game.js';
import { createTutorialMap, createTutorialWorld } from '../public/src/tutorialMap.js';
import { createCaveSeed, getWorldMap } from '../public/src/worldGeneration.js';
import {
  getObjectWorldPosition,
  getSpawn3d,
  isPositionBlocked3d,
  moveAvatar3d
} from '../public/src/worldMath.js';
import { isPositionBlocked, moveAvatar } from '../public/src/world.js';

const CAVE = { x: 29, y: 2, w: 14, h: 19 };

function tileKey(x, y) {
  return `${x}:${y}`;
}

function analyzeMap(map) {
  const free = Array.from({ length: map.rows }, () => Array(map.cols).fill(true));
  for (const obstacle of map.obstacles) {
    for (let y = obstacle.y; y < obstacle.y + obstacle.h; y += 1) {
      for (let x = obstacle.x; x < obstacle.x + obstacle.w; x += 1) {
        free[y][x] = false;
      }
    }
  }
  const start = { x: Math.floor(map.spawn.x / 48), y: Math.floor(map.spawn.y / 48) };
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
      if (x >= 0 && x < map.cols && y >= 0 && y < map.rows && free[y][x] && !distances.has(key)) {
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

function assertCaveShell(map, free, seed) {
  for (let y = CAVE.y; y < CAVE.y + CAVE.h; y += 1) {
    for (let x = CAVE.x; x < CAVE.x + CAVE.w; x += 1) {
      const boundary = x === CAVE.x || x === CAVE.x + CAVE.w - 1 || y === CAVE.y || y === CAVE.y + CAVE.h - 1;
      const entrance = x === CAVE.x && y >= 9 && y <= 13;
      if (boundary && !entrance) {
        assert.equal(free[y][x], false, `ouverture parasite ${x}:${y}, graine ${seed}`);
      }
    }
  }
}

test('le tutoriel est déterministe, variable et fixe ses repères majeurs', () => {
  const first = createTutorialMap(12345);
  const same = createTutorialMap(12345);
  const different = createTutorialMap(67890);
  assert.deepEqual(first, same);
  assert.notDeepEqual(first.obstacles, different.obstacles);
  assert.deepEqual(first.structures, different.structures);
  assert.deepEqual(first.props, different.props);
  assert.deepEqual(first.groundPatches, different.groundPatches);
  assert.deepEqual(first.spawn, different.spawn);
  assert.equal(first.seed, 12345);

  const state = createGame('Aelin', 'ranger', () => 0);
  state.world.tutorialSeed = 12345;
  assert.deepEqual(getWorldMap(state, 'village'), createTutorialWorld(12345));
  assert.equal(getWorldMap(state, 'village'), getWorldMap(state, 'village'));
});

test('les nouvelles parties varient et le rechargement conserve la configuration', () => {
  const first = createGame('Aelin', 'guardian', () => 0.125);
  const second = createGame('Aelin', 'guardian', () => 0.875);
  assert.equal(first.world.tutorialSeed, 125000000);
  assert.equal(second.world.tutorialSeed, 875000000);
  assert.equal('caveSeed' in first.world, false);
  assert.notDeepEqual(getWorldMap(first, 'village').obstacles, getWorldMap(second, 'village').obstacles);
  assert.deepEqual(getWorldMap(first, 'village').structures, getWorldMap(second, 'village').structures);

  const reloaded = migrateGame(JSON.parse(JSON.stringify(first)));
  assert.equal(reloaded.version, GAME_VERSION);
  assert.equal(reloaded.world.tutorialSeed, first.world.tutorialSeed);
  assert.deepEqual(getWorldMap(reloaded, 'village'), getWorldMap(first, 'village'));
});

test('la migration version 4 replace les anciens intérieurs dans la zone continue', () => {
  for (const position of ['village', 'maelisInterior', 'brannInterior', 'innInterior']) {
    const oldSave = createGame('Ancien', 'guardian', () => 0.5);
    oldSave.version = 4;
    oldSave.player.position = position;
    oldSave.player.avatar = { x: 12, y: 12, direction: 'left' };
    oldSave.player.avatar3d = { x: 999, z: 999, yaw: 1, pitch: 1 };
    delete oldSave.world.tutorialSeed;
    const migrated = migrateGame(oldSave);
    const map = getWorldMap(migrated, 'village');
    assert.equal(migrated.version, GAME_VERSION, position);
    assert.equal(migrated.player.position, 'village', position);
    assert.equal(migrated.world.tutorialSeed, createCaveSeed('Ancien:tutorial'), position);
    assert.deepEqual(migrated.player.avatar, map.spawn, position);
    assert.deepEqual(migrated.player.avatar3d, getSpawn3d(map), position);
    assert.equal(isPositionBlocked(map, migrated.player.avatar.x, migrated.player.avatar.y), false, position);
    assert.equal(isPositionBlocked3d(map, migrated.player.avatar3d.x, migrated.player.avatar3d.z), false, position);
  }

  for (const position of ['forest', 'homeInterior']) {
    const oldSave = createGame('Ancien', 'guardian', () => 0.5);
    oldSave.version = 4;
    oldSave.player.position = position;
    const map = getWorldMap(oldSave, position);
    oldSave.player.avatar = { ...map.spawn, direction: 'left' };
    oldSave.player.avatar3d = { ...getSpawn3d(map), yaw: 0.4 };
    delete oldSave.world.tutorialSeed;
    const migrated = migrateGame(oldSave);
    assert.equal(migrated.player.position, position);
    assert.equal(migrated.player.avatar.direction, 'left');
    assert.equal(migrated.player.avatar3d.yaw, 0.4);
  }
});

test('1000 configurations gardent toute la zone et tous les objets accessibles', () => {
  const baseline = createTutorialMap(0);
  for (let seed = 0; seed < 1000; seed += 1) {
    const map = createTutorialMap(seed);
    const { free, distances } = analyzeMap(map);
    const freeCount = free.flat().filter(Boolean).length;
    assert.equal(distances.size, freeCount, `zone non connectée, graine ${seed}: ${distances.size}/${freeCount}`);
    assert.deepEqual(map.structures, baseline.structures, `repères modifiés, graine ${seed}`);
    assert.deepEqual(map.props, baseline.props, `props modifiés, graine ${seed}`);
    assertCaveShell(map, free, seed);
    assert.equal(isPositionBlocked(map, map.spawn.x, map.spawn.y), false, `spawn 2D, graine ${seed}`);
    const spawn3d = getSpawn3d(map);
    assert.equal(isPositionBlocked3d(map, spawn3d.x, spawn3d.z), false, `spawn 3D, graine ${seed}`);
    for (const object of map.objects) {
      assert.ok(distances.has(tileKey(object.x, object.y)), `objet ${object.id} inaccessible, graine ${seed}`);
      const pixel = { x: (object.x + 0.5) * 48, y: (object.y + 0.5) * 48 };
      const world = getObjectWorldPosition(object, map);
      assert.equal(isPositionBlocked(map, pixel.x, pixel.y), false, `${object.id} 2D, graine ${seed}`);
      assert.equal(isPositionBlocked3d(map, world.x, world.z), false, `${object.id} 3D, graine ${seed}`);
    }
  }
});

test('les chemins du village aux maisons et à la grotte sont praticables sans chargement', () => {
  const state = createGame('Aelin', 'ranger', () => 0.000042);
  const map = createTutorialMap(state.world.tutorialSeed);
  const analysis = analyzeMap(map);
  for (const id of ['maelis', 'brann', 'inn', 'tutorialCrystal', 'tutorialLurker']) {
    const object = map.objects.find((candidate) => candidate.id === id);
    const path = getPath(analysis, object);
    let avatar = { ...map.spawn };
    let avatar3d = getSpawn3d(map);
    for (const tile of path.slice(1)) {
      const target = { x: (tile.x + 0.5) * 48, y: (tile.y + 0.5) * 48 };
      while (avatar.x !== target.x || avatar.y !== target.y) {
        const dx = Math.sign(target.x - avatar.x) * Math.min(6, Math.abs(target.x - avatar.x));
        const dy = Math.sign(target.y - avatar.y) * Math.min(6, Math.abs(target.y - avatar.y));
        const moved = moveAvatar(map, avatar, dx, dy);
        assert.ok(moved.x !== avatar.x || moved.y !== avatar.y, `${id} bloqué en 2D à ${avatar.x}:${avatar.y}`);
        avatar = moved;
      }
      const target3d = getObjectWorldPosition(tile, map);
      while (avatar3d.x !== target3d.x || avatar3d.z !== target3d.z) {
        const dx = Math.sign(target3d.x - avatar3d.x) * Math.min(1, Math.abs(target3d.x - avatar3d.x));
        const dz = Math.sign(target3d.z - avatar3d.z) * Math.min(1, Math.abs(target3d.z - avatar3d.z));
        const moved = moveAvatar3d(map, avatar3d, dx, dz);
        assert.ok(moved.x !== avatar3d.x || moved.z !== avatar3d.z, `${id} bloqué en 3D à ${avatar3d.x}:${avatar3d.z}`);
        avatar3d = moved;
      }
    }
    assert.equal(avatar.x, (object.x + 0.5) * 48, id);
    assert.equal(avatar.y, (object.y + 0.5) * 48, id);
    assert.equal(avatar3d.x, getObjectWorldPosition(object, map).x, id);
    assert.equal(avatar3d.z, getObjectWorldPosition(object, map).z, id);
    assert.equal(state.player.position, 'village', id);
  }
});
