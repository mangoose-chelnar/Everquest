import test from 'node:test';
import assert from 'node:assert/strict';
import { CAVE_RETURN, GAME_VERSION, LOCATIONS } from '../public/src/data.js';
import {
  createGame,
  enterDoor,
  gatherResource,
  getItemCount,
  migrateGame,
  rest,
  startCombat,
  talkTo,
  travelTo
} from '../public/src/game.js';
import { createCaveSeed, getWorldMap } from '../public/src/worldGeneration.js';
import { getObjectWorldPosition, getSpawn3d, isPositionBlocked3d, moveAvatar3d } from '../public/src/worldMath.js';
import { getMapObjects, getObjectPixelPosition, isPositionBlocked, moveAvatar } from '../public/src/world.js';

test('les trois maisons se traversent à pied sans changer de carte', () => {
  const state = createGame('Aelin', 'ranger');
  const map = getWorldMap(state, 'village');
  assert.equal(state.player.position, 'village');
  assert.equal(map.structures.length, 3);
  assert.ok(map.structures.every((structure) => structure.openInterior));
  assert.equal(map.objects.some((object) => object.kind === 'door'), false);

  for (const structure of map.structures) {
    const door = structure.door;
    let avatar = {
      x: (door.x + 0.5) * 48,
      y: (door.y + 1.5) * 48,
      direction: 'up'
    };
    for (let step = 0; step < 8; step += 1) {
      avatar = moveAvatar(map, avatar, 0, -12);
    }
    assert.equal(avatar.x, (door.x + 0.5) * 48, structure.variant);
    assert.equal(avatar.y, (door.y - 0.5) * 48, structure.variant);
    assert.equal(isPositionBlocked(map, avatar.x, avatar.y), false, structure.variant);

    const outside = getObjectWorldPosition({ x: door.x, y: door.y + 1 }, map);
    const inside = getObjectWorldPosition({ x: door.x, y: door.y - 1 }, map);
    let avatar3d = { ...outside, yaw: 0, pitch: 0 };
    for (let step = 0; step < 8; step += 1) {
      avatar3d = moveAvatar3d(map, avatar3d, 0, -1);
    }
    assert.equal(avatar3d.x, inside.x, structure.variant);
    assert.equal(avatar3d.z, inside.z, structure.variant);
    assert.equal(isPositionBlocked3d(map, avatar3d.x, avatar3d.z), false, structure.variant);
    assert.equal(state.player.position, 'village');
  }
  assert.throws(() => enterDoor(state, 'maelisDoor'), /Cette porte/);
  assert.throws(() => travelTo(state, 'maelisInterior'), /intérieur/);
});

test('l’auberge de la zone unique et le refuge permettent de se reposer', () => {
  let state = createGame('Aelin');
  const gold = state.player.gold;
  state = rest(state);
  assert.equal(state.day, 2);
  assert.equal(state.player.gold, gold - 8);
  assert.equal(state.player.energy, state.player.maxEnergy);
  assert.equal(state.player.position, 'village');
  assert.ok(getMapObjects(state).some((object) => object.kind === 'rest' && object.id === 'inn'));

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

test('les PNJ, la ressource et le monstre du tutoriel utilisent les règles du village', () => {
  const state = createGame('Aelin', 'ranger');
  const talked = talkTo(state, 'maelis');
  assert.equal(talked.player.position, 'village');
  assert.equal(talked.relationships.maelis.points, 1);
  const gathered = gatherResource(state, 'tutorialCrystal');
  assert.equal(gathered.player.position, 'village');
  assert.equal(getItemCount(gathered, 'caveCrystal'), 1);
  assert.equal(gathered.player.energy, state.player.energy - 5);
  const combat = startCombat(state, 'tutorialLurker');
  assert.equal(combat.player.position, 'village');
  assert.equal(combat.combat.enemyId, 'tutorialLurker');
  assert.equal(combat.player.energy, state.player.energy - 5);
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
