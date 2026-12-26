import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_MAPS } from '../public/src/data.js';
import { createGame } from '../public/src/game.js';
import {
  getMapObjects,
  getNearbyObject,
  getObjectPixelPosition,
  isPositionBlocked,
  moveAvatar
} from '../public/src/world.js';

test('chaque lieu possède une carte 2D avec un point de départ libre', () => {
  for (const [locationId, map] of Object.entries(WORLD_MAPS)) {
    assert.ok(map.cols > 0, locationId);
    assert.ok(map.rows > 0, locationId);
    assert.equal(isPositionBlocked(map, map.spawn.x, map.spawn.y), false, locationId);
    if (!map.procedural) {
      assert.ok(map.objects.length > 0, locationId);
    }
  }
});

test('le déplacement met à jour la direction sans modifier la position précédente', () => {
  const map = WORLD_MAPS.village;
  const avatar = { ...map.spawn };
  const moved = moveAvatar(map, avatar, 0, -32);
  assert.equal(moved.y, avatar.y - 32);
  assert.equal(moved.direction, 'up');
  assert.equal(avatar.y, map.spawn.y);
});

test('les limites et les obstacles bloquent le héros', () => {
  const map = WORLD_MAPS.village;
  const outside = moveAvatar(map, { ...map.spawn }, 10000, 0);
  assert.equal(outside.x, map.spawn.x);

  const structure = map.structures[0];
  const wall = map.obstacles.find((obstacle) => (
    obstacle.type === 'houseWall'
    && obstacle.x === structure.x
    && obstacle.y === structure.y + structure.h - 1
  ));
  const nearHouse = {
    x: (wall.x + 1.5) * 48,
    y: (wall.y + 1.5) * 48,
    direction: 'down'
  };
  assert.equal(isPositionBlocked(map, nearHouse.x, nearHouse.y), false);
  const blocked = moveAvatar(map, nearHouse, 0, -32);
  assert.equal(blocked.x, nearHouse.x);
  assert.equal(blocked.y, nearHouse.y);
  assert.equal(blocked.direction, 'up');
});

test('les interactions 2D détectent le PNJ le plus proche', () => {
  const state = createGame('Aelin', 'ranger');
  const maelis = getMapObjects(state).find((object) => object.id === 'maelis');
  const position = getObjectPixelPosition(maelis);
  const nearby = getNearbyObject(state, { ...position, direction: 'down' });
  assert.equal(nearby.id, 'maelis');
  assert.equal(nearby.kind, 'npc');
  assert.equal(nearby.label, 'Parler à Maelis');
  assert.equal(getNearbyObject(state, { ...WORLD_MAPS.village.spawn }), null);
});

test('les objets de la carte correspondent aux systèmes de jeu existants', () => {
  const state = createGame('Aelin');
  assert.deepEqual(getMapObjects(state).map((object) => object.id), [
    'maelis', 'brann', 'lyra', 'inn', 'tutorialCrystal', 'tutorialLurker'
  ]);
  state.player.position = 'forest';
  assert.deepEqual(getMapObjects(state).map((object) => object.id), ['ancientWood', 'wolf', 'boar', 'caveEntrance']);
  state.player.position = 'lake';
  assert.deepEqual(getMapObjects(state).map((object) => object.id), ['moonHerb', 'spirit']);
});
