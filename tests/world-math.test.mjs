import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_VERSION, WORLD_MAPS } from '../public/src/data.js';
import { createGame, migrateGame, setViewMode } from '../public/src/game.js';
import { getMapObjects } from '../public/src/world.js';
import {
  getNearbyObject3d,
  getObjectWorldPosition,
  getSpawn3d,
  isPositionBlocked3d,
  moveAvatar3d
} from '../public/src/worldMath.js';

test('chaque carte possède un point de départ 3D libre', () => {
  for (const [locationId, map] of Object.entries(WORLD_MAPS)) {
    const spawn = getSpawn3d(map);
    assert.equal(isPositionBlocked3d(map, spawn.x, spawn.z), false, locationId);
    assert.equal(spawn.yaw, 0);
    assert.equal(spawn.pitch, 0);
  }
});

test('le déplacement 3D respecte les limites et les bâtiments', () => {
  const map = WORLD_MAPS.village;
  const spawn = getSpawn3d(map);
  const moved = moveAvatar3d(map, spawn, 0, -1);
  assert.equal(moved.z, spawn.z - 1);
  assert.equal(spawn.z, getSpawn3d(map).z);
  assert.equal(moveAvatar3d(map, spawn, 1000, 0).x, spawn.x);

  const structure = map.structures[0];
  const wall = map.obstacles.find((obstacle) => (
    obstacle.type === 'houseWall'
    && obstacle.x === structure.x
    && obstacle.y === structure.y + structure.h - 1
  ));
  const nearHouse = {
    ...getObjectWorldPosition({ x: wall.x + 1, y: wall.y + 1 }, map),
    yaw: 0,
    pitch: 0
  };
  assert.equal(isPositionBlocked3d(map, nearHouse.x, nearHouse.z), false);
  const blocked = moveAvatar3d(map, nearHouse, 0, -3);
  assert.equal(blocked.x, nearHouse.x);
  assert.equal(blocked.z, nearHouse.z);
});

test('la proximité 3D détecte les interactions dans le monde', () => {
  const state = createGame('Aelin', 'ranger');
  const map = WORLD_MAPS.village;
  const objects = getMapObjects(state);
  const maelis = objects.find((object) => object.id === 'maelis');
  const position = getObjectWorldPosition(maelis, map);
  const nearby = getNearbyObject3d(objects, map, { ...position, yaw: 0, pitch: 0 });
  assert.equal(nearby.id, 'maelis');
  assert.equal(nearby.label, 'Parler à Maelis');
  assert.equal(getNearbyObject3d(objects, map, getSpawn3d(map)), null);
});

test('le choix 2D/3D et la migration version 2 préservent la partie', () => {
  const state = createGame('Aelin', 'ranger');
  const view2d = setViewMode(state, '2d');
  assert.equal(view2d.player.viewMode, '2d');
  assert.equal(state.player.viewMode, '3d');
  assert.throws(() => setViewMode(state, 'inconnue'), /vue/);

  const oldSave = createGame('Aelin', 'ranger');
  oldSave.version = 2;
  oldSave.player.gold = 99;
  delete oldSave.player.avatar3d;
  delete oldSave.player.viewMode;
  const migrated = migrateGame(oldSave);
  assert.equal(migrated.version, GAME_VERSION);
  assert.equal(migrated.player.classId, 'ranger');
  assert.equal(migrated.player.gold, 99);
  assert.equal(migrated.player.viewMode, '3d');
  assert.deepEqual(migrated.player.avatar3d, getSpawn3d(WORLD_MAPS.village));
});
