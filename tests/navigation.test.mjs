import test from 'node:test';
import assert from 'node:assert/strict';
import { CAVE_RETURN, GAME_VERSION, LOCATIONS, WORLD_MAPS } from '../public/src/data.js';
import {
  createGame,
  enterDoor,
  gatherResource,
  getItemCount,
  migrateGame,
  rest,
  startCombat,
  travelTo
} from '../public/src/game.js';
import { createCaveSeed, getWorldMap } from '../public/src/worldGeneration.js';
import { getObjectWorldPosition, getSpawn3d, isPositionBlocked3d } from '../public/src/worldMath.js';
import { getMapObjects, getObjectPixelPosition, isPositionBlocked } from '../public/src/world.js';

test('les portes des maisons font entrer et ressortir sans consommer d’énergie', () => {
  const initial = createGame('Aelin', 'ranger');
  const energy = initial.player.energy;
  let state = enterDoor(initial, 'maelisDoor');
  assert.equal(state.player.position, 'maelisInterior');
  assert.equal(state.player.energy, energy);
  assert.equal(initial.player.position, 'village');
  assert.deepEqual(state.player.avatar, WORLD_MAPS.maelisInterior.spawn);
  assert.deepEqual(state.player.avatar3d, WORLD_MAPS.maelisInterior.spawn3d);
  assert.equal(isPositionBlocked(getWorldMap(state, 'maelisInterior'), state.player.avatar.x, state.player.avatar.y), false);
  assert.equal(isPositionBlocked3d(getWorldMap(state, 'maelisInterior'), state.player.avatar3d.x, state.player.avatar3d.z), false);
  assert.equal(getMapObjects(state).find((object) => object.id === 'exit').label, 'Sortir · Porte de sortie');
  assert.throws(() => travelTo(state, 'village'), /porte de sortie/);

  state = enterDoor(state, 'exit');
  assert.equal(state.player.position, 'village');
  assert.equal(state.player.energy, energy);
  assert.deepEqual(state.player.avatar, { x: 168, y: 204, direction: 'down' });
  assert.deepEqual(state.player.avatar3d, { x: -26, z: -6, yaw: Math.PI, pitch: 0 });
  assert.throws(() => enterDoor(state, 'exit'), /Cette porte/);
  assert.throws(() => travelTo(state, 'maelisInterior'), /intérieur/);
});

test('l’auberge et le refuge permettent de se reposer dans leurs intérieurs', () => {
  let state = createGame('Aelin');
  state = enterDoor(state, 'innDoor');
  assert.equal(state.player.position, 'innInterior');
  const gold = state.player.gold;
  state = rest(state);
  assert.equal(state.day, 2);
  assert.equal(state.player.gold, gold - 8);
  assert.equal(state.player.energy, state.player.maxEnergy);
  state = enterDoor(state, 'exit');

  state.housing.owned = true;
  state = travelTo(state, 'home');
  state = enterDoor(state, 'homeDoor');
  assert.equal(state.player.position, 'homeInterior');
  assert.ok(getMapObjects(state).some((object) => object.kind === 'rest' && object.id === 'home'));
  const homeGold = state.player.gold;
  state = rest(state);
  assert.equal(state.day, 3);
  assert.equal(state.player.gold, homeGold);
});

test('la grotte conserve sa graine par voyage, par la forêt et après migration', () => {
  const initial = createGame('Aelin', 'ranger');
  const seed = initial.world.caveSeed;
  const byTravel = travelTo(initial, 'cave');
  const travelMap = getWorldMap(byTravel, 'cave');
  assert.equal(byTravel.player.position, 'cave');
  assert.equal(travelMap.seed, seed);
  assert.deepEqual(byTravel.player.avatar, travelMap.spawn);
  assert.deepEqual(byTravel.player.avatar3d, getSpawn3d(travelMap));

  const forest = travelTo(initial, 'forest');
  const energyBeforeEntrance = forest.player.energy;
  const byDoor = enterDoor(forest, 'caveEntrance');
  assert.equal(byDoor.player.position, 'cave');
  assert.equal(byDoor.player.energy, energyBeforeEntrance);
  assert.deepEqual(getWorldMap(byDoor, 'cave'), travelMap);
  const exited = enterDoor(byDoor, 'caveExit');
  assert.equal(exited.player.position, 'forest');
  assert.equal(exited.player.energy, energyBeforeEntrance);
  assert.deepEqual(exited.player.avatar, CAVE_RETURN.spawn);
  assert.deepEqual(exited.player.avatar3d, CAVE_RETURN.spawn3d);

  const oldSave = createGame('Ancien');
  oldSave.version = 3;
  oldSave.player.gold = 99;
  delete oldSave.world;
  const migrated = migrateGame(oldSave);
  assert.equal(migrated.version, GAME_VERSION);
  assert.equal(migrated.player.gold, 99);
  assert.equal(migrated.world.caveSeed, createCaveSeed('Ancien'));
  const reloaded = migrateGame(JSON.parse(JSON.stringify(byTravel)));
  assert.equal(reloaded.world.caveSeed, seed);
  assert.deepEqual(getWorldMap(reloaded, 'cave'), travelMap);
});

test('le contenu procédural de la grotte utilise les systèmes de récolte et de combat', () => {
  const state = travelTo(createGame('Aelin', 'ranger'), 'cave');
  const gathered = gatherResource(state, 'caveCrystal');
  assert.equal(getItemCount(gathered, 'caveCrystal'), 1);
  assert.equal(gathered.player.energy, state.player.energy - 7);
  const combat = startCombat(state, 'caveLurker');
  assert.equal(combat.combat.enemyId, 'caveLurker');
  assert.equal(combat.player.energy, state.player.energy - 5);
});

test('toutes les portes et leurs points d’arrivée sont sur des cases libres', () => {
  for (const locationId of Object.keys(LOCATIONS)) {
    const state = createGame('Aelin');
    state.player.position = locationId;
    state.housing.owned = true;
    const map = getWorldMap(state, locationId);
    for (const door of map.objects.filter((object) => object.kind === 'door')) {
      const pixel = getObjectPixelPosition(door);
      const world = getObjectWorldPosition(door, map);
      assert.equal(isPositionBlocked(map, pixel.x, pixel.y), false, `${locationId}:${door.id} en 2D`);
      assert.equal(isPositionBlocked3d(map, world.x, world.z), false, `${locationId}:${door.id} en 3D`);
      const targetMap = getWorldMap(state, door.target);
      const target = door.targetSpawn ?? targetMap.spawn;
      const target3d = door.targetSpawn3d ?? getSpawn3d(targetMap);
      assert.equal(isPositionBlocked(targetMap, target.x, target.y), false, `${door.id} -> ${door.target} en 2D`);
      assert.equal(isPositionBlocked3d(targetMap, target3d.x, target3d.z), false, `${door.id} -> ${door.target} en 3D`);
    }
  }
});

test('les portes sont inutilisables pendant un combat', () => {
  let state = createGame('Aelin');
  state = travelTo(state, 'forest');
  state = startCombat(state, 'wolf');
  assert.throws(() => enterDoor(state, 'caveEntrance'), /Terminez d’abord le combat/);
});
