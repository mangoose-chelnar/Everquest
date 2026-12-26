import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../public/src/game.js';
import { getWorldMap } from '../public/src/worldGeneration.js';
import { getSpawn3d } from '../public/src/worldMath.js';
import { World3D } from '../public/src/world3d.js';
import { createCanvasMock } from './helpers/canvasMock.mjs';

function createView(location) {
  const state = createGame('Aelin', 'ranger');
  state.player.position = location;
  state.housing.owned = true;
  const map = getWorldMap(state, location);
  state.player.avatar = { ...map.spawn };
  state.player.avatar3d = getSpawn3d(map);
  const prompt = { textContent: '', classList: { toggle() {} } };
  globalThis.window = { devicePixelRatio: 1, addEventListener() {}, removeEventListener() {} };
  globalThis.document = {
    pointerLockElement: null,
    querySelector: () => prompt,
    createElement: () => createCanvasMock(),
    addEventListener() {},
    removeEventListener() {},
    exitPointerLock() {}
  };
  const domElement = {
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
  const container = { clientWidth: 800, clientHeight: 500, appendChild() {} };
  const view = new World3D(container, state, { createRenderer: () => renderer });
  return { view, renderer, domElement };
}

function countNamed(view, name) {
  let count = 0;
  view.scene.traverse((object) => {
    if (object.name === name) {
      count += 1;
    }
  });
  return count;
}

test('chaque maison possède un intérieur 3D clos, meublé et une porte de sortie', () => {
  for (const location of ['maelisInterior', 'brannInterior', 'innInterior', 'homeInterior']) {
    const { view, renderer, domElement } = createView(location);
    assert.equal(countNamed(view, 'interior-wall'), 5, location);
    assert.ok(countNamed(view, 'ceiling') === 1, location);
    assert.ok(countNamed(view, 'door-marker') === 1, location);
    const furniture = [];
    view.scene.traverse((object) => {
      if (object.name.startsWith('furniture-')) {
        furniture.push(object);
      }
    });
    assert.ok(furniture.length >= 3, location);
    assert.ok(view.objects.some((object) => object.kind === 'door' && object.id === 'exit'), location);
    view.animate(1000);
    view.destroy();
    assert.equal(renderer.disposed, true, location);
    assert.equal(domElement.removed, true, location);
  }
});

test('la grotte procédurale construit ses parois, son plafond et sa sortie en 3D', () => {
  const { view, renderer } = createView('cave');
  assert.equal(countNamed(view, 'cave-wall'), view.map.obstacles.length);
  assert.equal(countNamed(view, 'stalactite'), 12);
  assert.equal(countNamed(view, 'ceiling'), 1);
  assert.equal(countNamed(view, 'cave-entrance'), 1);
  assert.equal(view.map.seed, view.state.world.caveSeed);
  assert.ok(view.objects.some((object) => object.id === 'caveCrystal'));
  assert.ok(view.objects.some((object) => object.id === 'caveLurker'));
  view.animate(1000);
  view.animate(1016);
  assert.equal(renderer.renderCalls, 2);
  view.destroy();
  assert.equal(renderer.disposed, true);
});

test('la zone tutoriel 3D assemble village, maisons ouvertes et grotte sans porte de chargement', () => {
  const { view, renderer, domElement } = createView('village');
  assert.equal(countNamed(view, 'half-timbered-house'), 3);
  assert.equal(countNamed(view, 'interior-floor'), 3);
  assert.equal(countNamed(view, 'ceiling-patch'), view.map.ceilingPatches.length);
  assert.equal(countNamed(view, 'cave-wall'), view.map.obstacles.filter((obstacle) => obstacle.type === 'caveWall').length);
  assert.equal(countNamed(view, 'paved-road'), view.map.groundPatches.filter((patch) => patch.name === 'paved-road').length);
  assert.equal(countNamed(view, 'door-marker'), 0);
  assert.ok(view.objects.some((object) => object.id === 'tutorialCrystal'));
  assert.ok(view.objects.some((object) => object.id === 'tutorialLurker'));
  view.animate(1000);
  assert.equal(renderer.renderCalls, 1);
  view.destroy();
  assert.equal(renderer.disposed, true);
  assert.equal(domElement.removed, true);
});
