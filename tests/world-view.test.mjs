import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../public/src/game.js';
import { getMapObjects, getObjectPixelPosition, WorldView } from '../public/src/world.js';

test('le canvas dessine, déplace le héros et déclenche les interactions', () => {
  let drawCalls = 0;
  const context = {
    clearRect() { drawCalls += 1; },
    fillRect() { drawCalls += 1; },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() { drawCalls += 1; },
    arc() {},
    ellipse() {},
    fill() { drawCalls += 1; },
    fillText() { drawCalls += 1; },
    save() {},
    restore() {},
    translate() {}
  };
  const canvasListeners = {};
  const canvas = {
    width: 960,
    height: 528,
    getContext() {
      return context;
    },
    addEventListener(type, listener) {
      canvasListeners[type] = listener;
    },
    removeEventListener(type) {
      delete canvasListeners[type];
    }
  };
  const prompt = { textContent: '', classList: { toggle() {} } };
  const windowListeners = {};
  let cancelled = false;

  globalThis.document = {
    querySelector(selector) {
      return selector === '#world-prompt' ? prompt : null;
    }
  };
  globalThis.window = {
    addEventListener(type, listener) {
      windowListeners[type] = listener;
    },
    removeEventListener(type) {
      delete windowListeners[type];
    },
    requestAnimationFrame() {
      return 1;
    },
    cancelAnimationFrame() {
      cancelled = true;
    }
  };

  const state = createGame('Aelin', 'ranger');
  let interaction = null;
  let moves = 0;
  let destroyed = 0;
  const view = new WorldView(canvas, state, {
    onInteract(object) {
      interaction = object;
    },
    onMove() {
      moves += 1;
    },
    onDestroy() {
      destroyed += 1;
    }
  });

  assert.equal(canvas.width, 960);
  assert.equal(canvas.height, 528);
  assert.notEqual(canvas.width, view.map.cols * 48);
  view.start();
  assert.equal(view.viewBounds.right - view.viewBounds.left, 960);
  assert.equal(view.viewBounds.bottom - view.viewBounds.top, 528);
  assert.ok(drawCalls > 50);
  assert.match(prompt.textContent, /ZQSD/);
  assert.equal(typeof windowListeners.keydown, 'function');
  assert.equal(typeof canvasListeners.click, 'function');

  const initialY = state.player.avatar.y;
  view.nudge('up');
  assert.equal(state.player.avatar.y, initialY - 32);
  assert.equal(state.player.avatar.direction, 'up');
  assert.equal(moves, 1);

  windowListeners.keydown({
    key: 'z',
    code: 'KeyZ',
    target: { tagName: 'CANVAS' },
    preventDefault() {},
    repeat: false
  });
  assert.equal(view.keys.has('up'), true);
  windowListeners.keyup({ key: 'z', code: 'KeyZ' });
  assert.equal(view.keys.has('up'), false);

  const maelis = getMapObjects(state).find((object) => object.id === 'maelis');
  state.player.avatar = { ...getObjectPixelPosition(maelis), direction: 'down' };
  view.interact();
  assert.equal(interaction.id, 'maelis');
  assert.equal(interaction.kind, 'npc');

  view.destroy();
  assert.equal(cancelled, true);
  assert.equal(destroyed, 1);
  assert.equal(windowListeners.keydown, undefined);
  assert.equal(canvasListeners.click, undefined);
});
