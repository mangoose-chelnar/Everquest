import test from 'node:test';
import assert from 'node:assert/strict';
import { LOCATIONS, WORLD_MAPS } from '../public/src/data.js';
import { createGame } from '../public/src/game.js';
import { createTutorialWorld } from '../public/src/tutorialMap.js';
import { createCaveSeed, getWorldMap } from '../public/src/worldGeneration.js';
import { getSpawn3d, isPositionBlocked3d } from '../public/src/worldMath.js';
import { isPositionBlocked } from '../public/src/world.js';

test('la sélection du tutoriel est déterministe et utilise sa propre graine', () => {
  const state = createGame('Aelin', 'ranger', () => 0);
  state.world.tutorialSeed = 12345;
  const first = getWorldMap(state, 'village');
  assert.deepEqual(first, createTutorialWorld(12345));
  assert.equal(getWorldMap(state, 'village'), first);
  assert.equal(first.seed, 12345);
  assert.notEqual(createCaveSeed('Aelin'), createCaveSeed('Brann'));

  state.world.tutorialSeed = 67890;
  assert.notDeepEqual(getWorldMap(state, 'village').obstacles, first.obstacles);
  assert.deepEqual(getWorldMap(state, 'village').structures, first.structures);
});

test('seules les destinations actives ont une carte et un spawn accessible', () => {
  const state = createGame('Aelin');
  assert.equal(LOCATIONS.cave, undefined);
  assert.equal(WORLD_MAPS.cave, undefined);
  assert.equal(getWorldMap(state, 'cave'), undefined);
  for (const locationId of Object.keys(LOCATIONS)) {
    const map = getWorldMap(state, locationId);
    assert.ok(map, locationId);
    assert.equal(isPositionBlocked(map, map.spawn.x, map.spawn.y), false, locationId);
    const spawn3d = getSpawn3d(map);
    assert.equal(isPositionBlocked3d(map, spawn3d.x, spawn3d.z), false, locationId);
  }
});
