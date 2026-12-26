import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../public/src/game.js';
import { getObjectWorldPosition } from '../public/src/worldMath.js';
import { World3D } from '../public/src/world3d.js';

test('la scène Three.js construit le monde et anime la caméra sans erreur de matériau', () => {
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  const prompt = { textContent: '', classList: { toggle() {} } };
  const context2d = { fillRect() {}, fillText() {} };
  const domElement = {
    className: '',
    tabIndex: 0,
    setAttribute() {},
    addEventListener() {},
    removeEventListener() {},
    remove() {
      this.removed = true;
    }
  };
  const renderer = {
    domElement,
    shadowMap: {},
    renderCalls: 0,
    setPixelRatio() {},
    setSize() {},
    setAnimationLoop() {},
    render() {
      this.renderCalls += 1;
    },
    dispose() {
      this.disposed = true;
    }
  };
  const container = {
    clientWidth: 800,
    clientHeight: 500,
    appendChild(child) {
      this.child = child;
    }
  };

  globalThis.window = {
    devicePixelRatio: 1,
    addEventListener() {},
    removeEventListener() {}
  };
  globalThis.document = {
    pointerLockElement: null,
    querySelector(selector) {
      return selector === '#world-prompt' ? prompt : null;
    },
    createElement() {
      return {
        width: 256,
        height: 64,
        getContext() {
          return context2d;
        }
      };
    },
    addEventListener() {},
    removeEventListener() {},
    exitPointerLock() {}
  };

  const state = createGame('Aelin', 'ranger');
  let interaction = null;
  let moves = 0;
  let destroyed = 0;
  const view = new World3D(container, state, {
    createRenderer: () => renderer,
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

  try {
    let meshCount = 0;
    view.scene.traverse((object) => {
      if (object.isMesh) {
        meshCount += 1;
      }
    });
    assert.ok(meshCount > 20);
    assert.equal(view.camera.isPerspectiveCamera, true);
    assert.equal(container.child, domElement);
    assert.ok(view.objects.length > 0);

    const initialZ = view.avatar.z;
    view.nudge('up');
    assert.ok(view.avatar.z < initialZ);
    assert.ok(moves > 0);

    view.keys.add('up');
    view.animate(1000);
    view.animate(1016);
    view.keys.clear();
    assert.equal(renderer.renderCalls, 2);

    const maelis = view.objects.find((object) => object.id === 'maelis');
    const position = getObjectWorldPosition(maelis, view.map);
    view.avatar = { ...position, yaw: 0, pitch: 0 };
    state.player.avatar3d = view.avatar;
    view.interact();
    assert.equal(interaction.id, 'maelis');
    view.updatePrompt();
    assert.equal(view.highlight.visible, true);
    assert.match(prompt.textContent, /Parler à Maelis/);
    assert.deepEqual(warnings, []);
  } finally {
    view.destroy();
    console.warn = originalWarn;
  }

  assert.equal(destroyed, 1);
  assert.equal(renderer.disposed, true);
  assert.equal(domElement.removed, true);
});
