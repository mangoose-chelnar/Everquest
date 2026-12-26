import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../public/src/game.js';
import { getObjectWorldPosition } from '../public/src/worldMath.js';
import { World3D } from '../public/src/world3d.js';
import { createCanvasMock } from './helpers/canvasMock.mjs';

test('la scène Three.js construit le monde et anime la caméra sans erreur de matériau', async () => {
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));
  const prompt = { textContent: '', classList: { toggle() {} } };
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
      return createCanvasMock(256, 64);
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
  let pointerRequests = 0;
  domElement.requestPointerLock = () => {
    pointerRequests += 1;
    return Promise.reject(new Error('Pointer lock refusé'));
  };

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
    assert.ok(view.chunkGroups.size > 0);
    assert.ok(view.chunkGroups.size <= 25);
    const houses = [];
    const roads = [];
    const lanterns = [];
    view.scene.traverse((object) => {
      if (object.name === 'half-timbered-house') houses.push(object);
      if (object.name === 'paved-road') roads.push(object);
      if (object.name === 'road-lantern') lanterns.push(object);
    });
    assert.equal(houses.length, 3);
    assert.ok(houses.every((house) => house.userData.windows.length === 4));
    assert.ok(houses.every((house) => house.userData.openInterior));
    assert.ok(houses.every((house) => house.getObjectByName('interior-floor')));
    assert.ok(houses.every((house) => !house.getObjectByName('wooden-door')));
    assert.equal(roads.length, view.map.groundPatches.filter((patch) => patch.name === 'paved-road').length);
    assert.equal(lanterns.length, view.map.props.filter((prop) => prop.type === 'lantern').length);
    assert.ok(view.scene.getObjectByName('village-well'));
    assert.ok(view.scene.getObjectByName('lyra-market-stall'));
    assert.equal(view.animatedNPCs.length, 3);
    const initialHeadRotation = view.animatedNPCs[0].userData.rig.head.rotation.y;

    const initialZ = view.avatar.z;
    view.nudge('up');
    assert.ok(view.avatar.z < initialZ);
    assert.ok(moves > 0);

    view.keys.add('up');
    view.animate(1000);
    view.animate(1016);
    view.keys.clear();
    assert.equal(renderer.renderCalls, 2);
    assert.notEqual(view.animatedNPCs[0].userData.rig.head.rotation.y, initialHeadRotation);

    const maelis = view.objects.find((object) => object.id === 'maelis');
    const position = getObjectWorldPosition(maelis, view.map);
    view.avatar = { ...position, yaw: 0, pitch: 0 };
    state.player.avatar3d = view.avatar;
    view.interact();
    assert.equal(interaction.id, 'maelis');
    view.updatePrompt();
    assert.equal(view.highlight.visible, true);
    assert.match(prompt.textContent, /Parler à Maelis/);

    view.avatar = { x: 0, z: 8, yaw: 0, pitch: 0 };
    view.nearbyKey = null;
    view.handlePointerDown({ pointerId: 1, button: 0, clientX: 10, clientY: 10 });
    view.handlePointerMove({ pointerId: 1, clientX: 40, clientY: 30, preventDefault() {} });
    view.handlePointerUp({ pointerId: 1 });
    assert.equal(view.avatar.yaw, -0.12);
    assert.equal(view.avatar.pitch, -0.08);
    assert.equal(view.suppressClick, true);
    view.handleCanvasClick();
    assert.equal(pointerRequests, 0);
    view.handleCanvasClick();
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(pointerRequests, 1);
    assert.equal(view.pointerLockFailed, true);
    assert.match(prompt.textContent, /Glissez dans la vue pour pivoter/);
    view.handleCanvasClick();
    assert.equal(pointerRequests, 1);
    const initialChunkKey = [...view.chunkGroups.keys()].sort().join('|');
    let chunkDisposals = 0;
    view.chunkGroups.forEach((group) => group.traverse((object) => {
      if (object.geometry) {
        object.geometry.addEventListener('dispose', () => {
          chunkDisposals += 1;
        });
      }
    }));
    view.avatar = { ...view.avatar, x: view.avatar.x + 40 };
    view.updateCamera();
    const nextChunkKey = [...view.chunkGroups.keys()].sort().join('|');
    assert.notEqual(nextChunkKey, initialChunkKey);
    assert.ok(view.chunkGroups.size <= 25);
    assert.ok(chunkDisposals > 0);
    view.buildDecoration('🌼', 0, 0);
    const sharedMaterialCount = view.decorationMaterials.size;
    view.buildDecoration('🌼', 1, 1);
    assert.equal(view.decorationMaterials.size, sharedMaterialCount);
    assert.deepEqual(warnings, []);
  } finally {
    view.destroy();
    console.warn = originalWarn;
  }

  assert.equal(destroyed, 1);
  assert.equal(renderer.disposed, true);
  assert.equal(domElement.removed, true);
});
