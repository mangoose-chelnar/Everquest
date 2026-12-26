import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_VERSION, LOCATIONS, WORLD_MAPS } from '../public/src/data.js';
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
import { getWorldMap } from '../public/src/worldGeneration.js';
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

test('le tutoriel conserve sa graine et l’ancienne grotte est inaccessible', () => {
  const initial = createGame('Aelin', 'ranger');
  const seed = initial.world.tutorialSeed;
  const tutorial = getWorldMap(initial, 'village');
  const forest = travelTo(initial, 'forest');
  const returned = travelTo(forest, 'village');
  assert.equal(returned.world.tutorialSeed, seed);
  assert.deepEqual(getWorldMap(returned, 'village'), tutorial);
  assert.equal(getMapObjects(forest).some((object) => object.id === 'caveEntrance'), false);
  assert.throws(() => enterDoor(forest, 'caveEntrance'), /Cette porte/);
  assert.throws(() => travelTo(initial, 'cave'), /destination/);
  assert.throws(() => gatherResource(initial, 'caveCrystal'), /ressource/);
  assert.throws(() => startCombat(initial, 'caveLurker'), /créature/);
  assert.equal(LOCATIONS.cave, undefined);
  assert.equal(WORLD_MAPS.cave, undefined);
  assert.equal(getWorldMap(initial, 'cave'), undefined);
  assert.equal('caveSeed' in initial.world, false);

  const reloaded = migrateGame(JSON.parse(JSON.stringify(returned)));
  assert.equal(reloaded.world.tutorialSeed, seed);
  assert.deepEqual(getWorldMap(reloaded, 'village'), tutorial);
});

test('une sauvegarde dans l’ancienne grotte migre vers le village sans perdre ses objets', () => {
  const oldSave = createGame('Ancien', 'ranger', () => 0.25);
  const tutorialSeed = oldSave.world.tutorialSeed;
  oldSave.version = 5;
  oldSave.player.position = 'cave';
  oldSave.player.avatar = { x: 552, y: 648, direction: 'up' };
  oldSave.player.avatar3d = { x: 0, z: 8, yaw: 0, pitch: 0 };
  oldSave.player.gold = 99;
  oldSave.player.inventory.caveCrystal = 2;
  oldSave.world.caveSeed = 12345;
  oldSave.combat = { enemyId: 'caveLurker', health: 58, maxHealth: 58, guard: false, round: 2 };

  const migrated = migrateGame(oldSave);
  const map = getWorldMap(migrated, 'village');
  assert.equal(migrated.version, GAME_VERSION);
  assert.equal(migrated.player.position, 'village');
  assert.equal(migrated.player.gold, 99);
  assert.equal(getItemCount(migrated, 'caveCrystal'), 2);
  assert.equal(migrated.world.tutorialSeed, tutorialSeed);
  assert.equal('caveSeed' in migrated.world, false);
  assert.equal(migrated.combat, null);
  assert.deepEqual(migrated.player.avatar, map.spawn);
  assert.deepEqual(migrated.player.avatar3d, getSpawn3d(map));
  assert.equal(isPositionBlocked(map, migrated.player.avatar.x, migrated.player.avatar.y), false);
  assert.equal(isPositionBlocked3d(map, migrated.player.avatar3d.x, migrated.player.avatar3d.z), false);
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
