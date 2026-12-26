import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GameError,
  acceptQuest,
  buyHousing,
  buyItem,
  combatAction,
  completeQuest,
  createGame,
  gatherResource,
  getAttack,
  getItemCount,
  getQuestProgress,
  isQuestReady,
  rest,
  sellItem,
  startCombat,
  talkTo,
  travelTo,
  useItem
} from '../public/src/game.js';

const highRoll = () => 0.99;
const lowRoll = () => 0;

function defeatCurrentEnemy(state, random = highRoll) {
  let next = state;
  let rounds = 0;
  while (next.combat && rounds < 30) {
    next = combatAction(next, 'attack', random);
    rounds += 1;
  }
  assert.equal(next.combat, null);
  return next;
}

test('crée une partie et voyage sans modifier l’état précédent', () => {
  const state = createGame('  Aelin  ');
  assert.equal(state.player.name, 'Aelin');
  assert.equal(state.player.position, 'village');
  assert.equal(state.player.health, 120);
  assert.equal(state.day, 1);

  const moved = travelTo(state, 'forest');
  assert.equal(moved.player.position, 'forest');
  assert.equal(moved.player.energy, 86);
  assert.equal(state.player.position, 'village');
  assert.equal(state.player.energy, 90);
  assert.throws(() => travelTo(moved, 'home'), GameError);
  assert.throws(() => createGame('A'), GameError);
});

test('une conversation par jour améliore une relation', () => {
  let state = createGame('Aelin');
  state = talkTo(state, 'maelis');
  state = talkTo(state, 'maelis');
  assert.equal(state.relationships.maelis.points, 1);

  state = rest(state);
  assert.equal(state.day, 2);
  assert.equal(state.player.gold, 37);
  state = talkTo(state, 'maelis');
  assert.equal(state.relationships.maelis.points, 2);
});

test('accomplit la quête des herbes et distribue les récompenses', () => {
  let state = createGame('Aelin');
  state = acceptQuest(state, 'herbs');
  state = travelTo(state, 'lake');
  state = gatherResource(state, 'moonHerb');
  state = gatherResource(state, 'moonHerb');
  state = gatherResource(state, 'moonHerb');
  assert.equal(getQuestProgress(state, 'herbs'), 3);
  assert.equal(isQuestReady(state, 'herbs'), true);

  state = travelTo(state, 'village');
  state = completeQuest(state, 'herbs');
  assert.equal(state.quests.herbs.status, 'completed');
  assert.equal(getItemCount(state, 'moonHerb'), 0);
  assert.equal(getItemCount(state, 'potion'), 3);
  assert.equal(state.player.gold, 80);
  assert.equal(state.player.xp, 40);
  assert.equal(state.relationships.maelis.points, 2);
});

test('les victoires font avancer une quête de chasse et font monter de niveau', () => {
  let state = createGame('Aelin');
  state = acceptQuest(state, 'pack');
  state = travelTo(state, 'forest');

  state = startCombat(state, 'wolf');
  state = defeatCurrentEnemy(state);
  assert.equal(state.quests.pack.progress, 1);
  assert.equal(getItemCount(state, 'wolfFang'), 1);
  assert.equal(state.stats.monstersDefeated, 1);

  state = startCombat(state, 'wolf');
  state = defeatCurrentEnemy(state);
  assert.equal(state.quests.pack.progress, 2);
  assert.equal(isQuestReady(state, 'pack'), true);

  state = travelTo(state, 'village');
  state = completeQuest(state, 'pack');
  assert.equal(state.player.level, 2);
  assert.equal(state.quests.pack.status, 'completed');
});

test('la garde renforcée du Gardien réduit les dégâts de la contre-attaque', () => {
  let state = createGame('Aelin');
  state = travelTo(state, 'forest');
  state = startCombat(state, 'wolf');
  state = combatAction(state, 'guard', lowRoll);
  assert.equal(state.player.health, 119);
  assert.equal(state.combat.guard, false);
  assert.equal(state.combat.round, 2);
});

test('une défaite ramène le héros au village sans suppression de partie', () => {
  let state = createGame('Aelin', 'mystic');
  state = travelTo(state, 'ruins');
  state = startCombat(state, 'guardian');
  state = defeatCurrentEnemy(state, lowRoll);
  assert.equal(state.player.position, 'village');
  assert.equal(state.player.health, 51);
  assert.equal(state.player.gold, 35);
  assert.equal(state.stats.monstersDefeated, 0);
});

test('la fuite peut terminer un combat', () => {
  let state = createGame('Aelin');
  state = travelTo(state, 'forest');
  state = startCombat(state, 'wolf');
  state = combatAction(state, 'flee', lowRoll);
  assert.equal(state.combat, null);
  assert.equal(state.player.health, 120);
});

test('achète, équipe, utilise et vend les objets', () => {
  let state = createGame('Aelin');
  state.player.gold = 500;
  state = buyItem(state, 'mistBlade');
  assert.equal(getItemCount(state, 'mistBlade'), 1);
  state = useItem(state, 'mistBlade');
  assert.equal(state.player.equipment.weapon, 'mistBlade');
  assert.equal(getItemCount(state, 'rustyBlade'), 1);
  assert.equal(getAttack(state), 18);

  state = buyItem(state, 'potion');
  state.player.health = 40;
  state = useItem(state, 'potion');
  assert.equal(state.player.health, 85);
  assert.equal(getItemCount(state, 'potion'), 2);

  state.player.inventory.ancientWood = 2;
  const gold = state.player.gold;
  state = sellItem(state, 'ancientWood');
  assert.equal(state.player.gold, gold + 5);
  assert.equal(getItemCount(state, 'ancientWood'), 1);
});

test('la maison débloque le refuge et ses améliorations ont des effets', () => {
  let state = createGame('Aelin');
  state.player.gold = 500;
  state = buyHousing(state, 'cabin');
  assert.equal(state.housing.owned, true);
  assert.equal(state.player.maxEnergy, 100);
  state = buyHousing(state, 'garden');
  state = travelTo(state, 'home');
  state = rest(state);
  assert.equal(state.day, 2);
  assert.equal(state.player.energy, 100);
  assert.equal(getItemCount(state, 'potion'), 3);

  state.player.level = 2;
  state = buyHousing(state, 'workshop');
  assert.equal(state.player.attack, 16);
  state.relationships.maelis.points = 4;
  state = buyHousing(state, 'commonRoom');
  assert.equal(state.player.maxHealth, 135);
  assert.equal(state.housing.upgrades.length, 4);
});

test('accomplit toute la quête principale par les actions de jeu', () => {
  let state = createGame('Aelin');
  state = talkTo(state, 'maelis');
  state = acceptQuest(state, 'herbs');
  state = travelTo(state, 'lake');
  state = gatherResource(state, 'moonHerb');
  state = gatherResource(state, 'moonHerb');
  state = gatherResource(state, 'moonHerb');
  state = travelTo(state, 'village');
  state = completeQuest(state, 'herbs');

  state = talkTo(state, 'brann');
  state = acceptQuest(state, 'pack');
  state = travelTo(state, 'forest');
  state = startCombat(state, 'wolf');
  state = defeatCurrentEnemy(state);
  state = startCombat(state, 'wolf');
  state = defeatCurrentEnemy(state);
  state = travelTo(state, 'village');
  state = completeQuest(state, 'pack');
  assert.equal(state.player.level, 2);

  state = acceptQuest(state, 'dawn');
  state = travelTo(state, 'ruins');
  state = startCombat(state, 'guardian');
  state = defeatCurrentEnemy(state);
  assert.equal(state.player.position, 'ruins');
  assert.equal(getItemCount(state, 'dawnShard'), 1);
  state = travelTo(state, 'village');
  state = completeQuest(state, 'dawn');

  assert.equal(state.flags.dawnRestored, true);
  assert.equal(state.quests.dawn.status, 'completed');
  assert.equal(state.stats.questsCompleted, 3);
  assert.equal(state.stats.monstersDefeated, 3);
  assert.equal(getItemCount(state, 'dawnShard'), 0);
  assert.ok(state.player.level >= 3);
});

test('refuse les actions sans énergie ou hors du lieu approprié', () => {
  let state = createGame('Aelin');
  state.player.energy = 0;
  assert.throws(() => travelTo(state, 'forest'), /énergie/);
  assert.throws(() => gatherResource(state, 'moonHerb'), /ne se trouve pas ici/);
  assert.throws(() => completeQuest(state, 'herbs'), /pas active/);
  state = travelTo(createGame('Aelin'), 'lake');
  assert.throws(() => sellItem(state, 'ancientWood'), /qu’à Brumeval/);
});
