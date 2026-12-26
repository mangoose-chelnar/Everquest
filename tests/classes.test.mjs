import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES, GAME_VERSION, WORLD_MAPS } from '../public/src/data.js';
import { combatAction, createGame, migrateGame, startCombat, travelTo } from '../public/src/game.js';

const highRoll = () => 0.99;
const lowRoll = () => 0;

test('chaque classe possède ses statistiques, son équipement et son avatar', () => {
  for (const [classId, heroClass] of Object.entries(CLASSES)) {
    const state = createGame('Aelin', classId);
    assert.equal(state.version, GAME_VERSION);
    assert.equal(state.player.classId, classId);
    assert.equal(state.player.maxHealth, heroClass.maxHealth);
    assert.equal(state.player.maxEnergy, heroClass.maxEnergy);
    assert.equal(state.player.attack, heroClass.attack);
    assert.equal(state.player.defense, heroClass.defense);
    assert.equal(state.player.equipment.weapon, heroClass.weapon);
    assert.deepEqual(state.player.avatar, WORLD_MAPS.village.spawn);
  }
  assert.throws(() => createGame('Aelin', 'inconnue'), /classe/);
});

test('la Posture de fer du Gardien soigne et renforce la garde', () => {
  let state = createGame('Aelin', 'guardian');
  state = travelTo(state, 'forest');
  state = startCombat(state, 'wolf');
  state.player.health = 80;
  state = combatAction(state, 'skill', lowRoll);
  assert.equal(state.player.health, 89);
  assert.equal(state.player.energy, 66);
  assert.equal(state.combat.round, 2);
  assert.equal(state.combat.guard, false);
});

test('le Rôdeur inflige des critiques et utilise Tir précis', () => {
  let criticalState = createGame('Aelin', 'ranger');
  criticalState = travelTo(criticalState, 'forest');
  criticalState = startCombat(criticalState, 'wolf');
  criticalState = combatAction(criticalState, 'attack', lowRoll);
  assert.equal(criticalState.combat.health, 8);
  assert.equal(criticalState.player.health, 84);
  assert.match(criticalState.log.at(-2).text, /Coup critique/);

  let skillState = createGame('Aelin', 'ranger');
  skillState = travelTo(skillState, 'forest');
  skillState = startCombat(skillState, 'wolf');
  skillState = combatAction(skillState, 'skill', highRoll);
  assert.equal(skillState.combat.health, 12);
  assert.equal(skillState.player.energy, 94);
  assert.equal(skillState.player.health, 81);
});

test('le Mystique améliore les potions et utilise Onde de soin', () => {
  let potionState = createGame('Aelin', 'mystic');
  potionState = travelTo(potionState, 'forest');
  potionState = startCombat(potionState, 'wolf');
  potionState.player.health = 10;
  potionState = combatAction(potionState, 'potion', lowRoll);
  assert.equal(potionState.player.health, 68);
  assert.equal(potionState.player.inventory.potion, 1);

  let skillState = createGame('Aelin', 'mystic');
  skillState = travelTo(skillState, 'forest');
  skillState = startCombat(skillState, 'wolf');
  skillState.player.health = 40;
  skillState = combatAction(skillState, 'skill', lowRoll);
  assert.equal(skillState.player.health, 68);
  assert.equal(skillState.player.energy, 103);
});

test('les sauvegardes version 1 sont migrées sans perdre la progression', () => {
  const oldSave = createGame('Ancien');
  oldSave.version = 1;
  oldSave.player.health = 77;
  delete oldSave.player.classId;
  delete oldSave.player.avatar;

  const migrated = migrateGame(oldSave);
  assert.equal(migrated.version, GAME_VERSION);
  assert.equal(migrated.player.classId, 'guardian');
  assert.equal(migrated.player.health, 77);
  assert.deepEqual(migrated.player.avatar, WORLD_MAPS.village.spawn);
  assert.equal(migrateGame({ version: 99, player: {} }), null);
});
