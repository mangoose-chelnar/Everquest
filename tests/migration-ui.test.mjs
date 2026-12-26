import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../public/src/game.js';
import { GAME_VERSION } from '../public/src/data.js';

test('l’écran de migration permet de choisir une classe sans effacer la partie', async () => {
  const storage = new Map();
  const appListeners = {};
  const classList = { add() {}, remove() {} };
  const app = {
    innerHTML: '',
    addEventListener(type, listener) {
      appListeners[type] = listener;
    }
  };
  const toast = { textContent: '', classList };
  const oldSave = createGame('Ancien', 'guardian');
  oldSave.version = 1;
  oldSave.player.gold = 123;
  oldSave.quests.herbs.status = 'completed';
  oldSave.stats.questsCompleted = 1;
  delete oldSave.player.classId;
  delete oldSave.player.avatar;
  storage.set('brumeval.save.v1', JSON.stringify(oldSave));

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
    addEventListener() {}
  };

  await import('../public/src/main.js');
  assert.match(app.innerHTML, /migration-form/);
  assert.match(app.innerHTML, /SAUVEGARDE PRÉSERVÉE/);
  assert.match(app.innerHTML, /Ancien/);
  assert.match(app.innerHTML, /123/);
  assert.doesNotMatch(app.innerHTML, /id="start-form"/);

  appListeners.submit({
    target: { id: 'migration-form', elements: { classId: { value: 'mystic' } } },
    preventDefault() {}
  });

  const saved = JSON.parse(storage.get('brumeval.save.v1'));
  assert.equal(saved.version, GAME_VERSION);
  assert.equal(saved.player.classId, 'mystic');
  assert.equal(saved.player.name, 'Ancien');
  assert.equal(saved.player.gold, 123);
  assert.equal(saved.quests.herbs.status, 'completed');
  assert.equal(saved.stats.questsCompleted, 1);
  assert.equal(saved.player.equipment.weapon, 'rustyBlade');
  assert.match(app.innerHTML, /world-3d/);
  assert.doesNotMatch(app.innerHTML, /migration-form/);
});
