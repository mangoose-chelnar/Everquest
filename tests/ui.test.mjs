import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_VERSION } from '../public/src/data.js';

test('le formulaire et les clics permettent de jouer une quête complète', async () => {
  const storage = new Map();
  const appListeners = {};
  const documentListeners = {};
  const classList = { add() {}, remove() {} };
  const app = {
    innerHTML: '',
    addEventListener(type, listener) {
      appListeners[type] = listener;
    }
  };
  const toast = { textContent: '', classList };

  globalThis.localStorage = {
    getItem(key) {
      return storage.get(key) ?? null;
    },
    setItem(key, value) {
      storage.set(key, value);
    },
    removeItem(key) {
      storage.delete(key);
    }
  };
  globalThis.window = {
    clearTimeout() {},
    setTimeout() {
      return 1;
    },
    confirm() {
      return true;
    }
  };
  globalThis.document = {
    querySelector(selector) {
      return selector === '#app' ? app : toast;
    },
    addEventListener(type, listener) {
      documentListeners[type] = listener;
    }
  };

  await import('../public/src/main.js');
  assert.match(app.innerHTML, /BRUMEVAL/);
  assert.match(app.innerHTML, /start-form/);
  assert.match(app.innerHTML, /Gardien/);
  assert.match(app.innerHTML, /Rôdeur/);
  assert.match(app.innerHTML, /Mystique/);

  appListeners.submit({
    target: { id: 'start-form', elements: { name: { value: 'Aelin' }, classId: { value: 'ranger' } } },
    preventDefault() {}
  });
  assert.match(app.innerHTML, /Aelin/);
  assert.match(app.innerHTML, /Brumeval/);
  assert.match(app.innerHTML, /world-3d/);
  assert.equal(JSON.parse(storage.get('brumeval.save.v1')).player.name, 'Aelin');
  assert.equal(JSON.parse(storage.get('brumeval.save.v1')).player.classId, 'ranger');
  assert.equal(JSON.parse(storage.get('brumeval.save.v1')).version, GAME_VERSION);

  function click(action, id) {
    const button = { dataset: { action, id }, disabled: false };
    appListeners.click({ target: { closest: () => button } });
  }

  const energyBeforeDoors = JSON.parse(storage.get('brumeval.save.v1')).player.energy;
  click('enter-door', 'maelisDoor');
  assert.equal(JSON.parse(storage.get('brumeval.save.v1')).player.position, 'maelisInterior');
  assert.equal(JSON.parse(storage.get('brumeval.save.v1')).player.energy, energyBeforeDoors);
  assert.match(app.innerHTML, /Maison de Maelis/);
  assert.match(app.innerHTML, /Utilisez la porte de sortie/);
  assert.doesNotMatch(app.innerHTML, /data-action="travel" data-id="maelisInterior"/);
  click('enter-door', 'exit');
  assert.equal(JSON.parse(storage.get('brumeval.save.v1')).player.position, 'village');

  click('set-view', '2d');
  assert.match(app.innerHTML, /world-canvas/);
  assert.equal(JSON.parse(storage.get('brumeval.save.v1')).player.viewMode, '2d');

  click('talk', 'maelis');
  assert.match(app.innerHTML, /Remèdes de Maelis/);
  click('accept-quest', 'herbs');
  assert.equal(JSON.parse(storage.get('brumeval.save.v1')).quests.herbs.status, 'active');

  click('travel', 'lake');
  click('gather', 'moonHerb');
  click('gather', 'moonHerb');
  click('gather', 'moonHerb');
  click('travel', 'village');
  click('complete-quest', 'herbs');

  const saved = JSON.parse(storage.get('brumeval.save.v1'));
  assert.equal(saved.quests.herbs.status, 'completed');
  assert.equal(saved.stats.questsCompleted, 1);
  assert.equal(saved.relationships.maelis.points, 3);

  for (const tab of ['relations', 'inventory', 'housing', 'journal', 'quests']) {
    click('tab', tab);
    assert.ok(app.innerHTML.length > 1000);
  }

  click('travel', 'forest');
  click('enter-door', 'caveEntrance');
  assert.equal(JSON.parse(storage.get('brumeval.save.v1')).player.position, 'cave');
  assert.match(app.innerHTML, /Graine procédurale/);
  click('enter-door', 'caveExit');
  assert.equal(JSON.parse(storage.get('brumeval.save.v1')).player.position, 'forest');
  click('start-combat', 'wolf');
  assert.match(app.innerHTML, /Combat au tour par tour/);
  assert.match(app.innerHTML, /Tir précis/);
  click('combat', 'guard');
  assert.equal(JSON.parse(storage.get('brumeval.save.v1')).combat.round, 2);
  const energyBeforeSkill = JSON.parse(storage.get('brumeval.save.v1')).player.energy;
  click('combat', 'skill');
  const afterSkill = JSON.parse(storage.get('brumeval.save.v1'));
  assert.equal(afterSkill.combat.round, 3);
  assert.equal(afterSkill.player.energy, energyBeforeSkill - 12);
  assert.equal(typeof documentListeners.keydown, 'function');
});
