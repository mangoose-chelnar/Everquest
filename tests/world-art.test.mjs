import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createArtLibrary } from '../public/src/worldTextures.js';
import {
  animateHumanoid,
  createBanner,
  createFence,
  createHouse,
  createHumanoid,
  createLantern,
  createMarketStall,
  createWell
} from '../public/src/worldModels.js';
import { createCanvasMock } from './helpers/canvasMock.mjs';

function useArt(t) {
  globalThis.document = {
    createElement() {
      return createCanvasMock();
    }
  };
  const art = createArtLibrary();
  t.after(() => {
    art.dispose();
    delete globalThis.document;
  });
  return art;
}

test('les textures originales sont procédurales, répétables et déterministes', (t) => {
  const art = useArt(t);
  globalThis.document = {
    createElement() {
      return createCanvasMock();
    }
  };
  const secondArt = createArtLibrary();
  t.after(() => secondArt.dispose());
  const names = ['plaster', 'stone', 'wood', 'roof', 'fabric', 'pavers', 'grass', 'awning'];
  for (const name of names) {
    const texture = art.textures[name];
    assert.equal(texture.isTexture, true, name);
    assert.equal(texture.image.width, 128, name);
    assert.equal(texture.wrapS, THREE.RepeatWrapping, name);
    assert.equal(texture.wrapT, THREE.RepeatWrapping, name);
    assert.equal(texture.colorSpace, THREE.SRGBColorSpace, name);
    assert.ok(texture.image.operations.length > 20, name);
    assert.deepEqual(texture.image.operations, secondArt.textures[name].image.operations, name);
  }
  assert.equal(art.materials.roof.map.repeat.x, 3);
  assert.equal(art.materials.fabricGreen.map.repeat.y, 2);
  assert.notEqual(art.materials.fabricGreen.map, art.textures.fabric);
});

test('les maisons et le mobilier du village utilisent les nouveaux modèles texturés', (t) => {
  const art = useArt(t);
  const house = createHouse(20, 8, art);
  assert.equal(house.userData.type, 'house');
  assert.equal(house.userData.windows.length, 4);
  assert.ok(house.getObjectByName('plaster-walls').material.map);
  assert.ok(house.getObjectByName('tiled-roof-front').material.map);
  assert.ok(house.getObjectByName('facade-brace-left'));
  assert.ok(house.getObjectByName('stone-chimney'));
  assert.ok(house.getObjectByName('window-glass').material.emissiveIntensity > 0);

  const well = createWell(art);
  assert.ok(well.getObjectByName('well-stone-ring'));
  assert.ok(well.getObjectByName('well-bucket'));
  const stall = createMarketStall(art);
  assert.equal(stall.getObjectByName('striped-canopy-left').material, art.materials.awning);
  assert.ok(stall.getObjectByName('merchant-scales'));
  assert.ok(stall.getObjectByName('market-produce'));
  const lantern = createLantern(art);
  assert.ok(lantern.getObjectByName('lantern-glass'));
  assert.ok(lantern.getObjectByName('lantern-light'));
  assert.equal(createLantern(art, false).getObjectByName('lantern-light'), undefined);
  assert.ok(createFence(6, art).getObjectByName('fence-rail'));
  assert.equal(createBanner(art).getObjectByName('banner-cloth').material.side, THREE.DoubleSide);
});

test('une maison ouverte conserve ses murs et son toit sans bloquer le passage', (t) => {
  const art = useArt(t);
  const closed = createHouse(28, 24, art);
  assert.equal(closed.userData.openInterior, false);
  assert.ok(closed.getObjectByName('plaster-walls'));
  assert.ok(closed.getObjectByName('wooden-door'));

  const open = createHouse(28, 24, art, { openInterior: true, doorWidth: 4 });
  assert.equal(open.userData.openInterior, true);
  assert.equal(open.userData.doorWidth, 4);
  assert.equal(open.getObjectByName('plaster-walls'), undefined);
  assert.equal(open.getObjectByName('wooden-door'), undefined);
  assert.equal(open.getObjectByName('door-frame'), undefined);
  assert.equal(open.getObjectByName('door-handle'), undefined);
  assert.ok(open.getObjectByName('interior-floor'));
  assert.ok(open.getObjectByName('house-wall-back'));
  assert.ok(open.getObjectByName('tiled-roof-front'));
  let frontSegments = 0;
  open.traverse((object) => {
    if (object.name === 'house-wall-front') {
      frontSegments += 1;
    }
  });
  assert.equal(frontSegments, 2);
});

test('les PNJ ont un squelette, un visage, des vêtements et des accessoires de métier animés', (t) => {
  const art = useArt(t);
  const accessories = {
    maelis: 'herbalist-satchel',
    brann: 'carpenter-hammer',
    lyra: 'merchant-ledger'
  };
  for (const [id, accessory] of Object.entries(accessories)) {
    const npc = createHumanoid(art, { id });
    const rig = npc.userData.rig;
    assert.equal(npc.userData.type, 'npc', id);
    assert.equal(rig.arms.length, 2, id);
    assert.equal(rig.legs.length, 2, id);
    assert.equal(rig.eyes.length, 2, id);
    assert.ok(npc.getObjectByName('face'), id);
    assert.ok(npc.getObjectByName('nose'), id);
    assert.ok(npc.getObjectByName('hair-cap').geometry.parameters.thetaLength < Math.PI / 2, id);
    assert.ok(npc.getObjectByName('textured-tunic').material.map, id);
    assert.ok(npc.getObjectByName(accessory), id);
    const initialHead = rig.head.rotation.y;
    const initialArm = rig.arms[0].pivot.rotation.x;
    const initialTorso = rig.torso.position.y;
    const initialPosition = npc.position.clone();
    animateHumanoid(rig, 1000);
    assert.notEqual(rig.head.rotation.y, initialHead, id);
    assert.notEqual(rig.arms[0].pivot.rotation.x, initialArm, id);
    assert.notEqual(rig.torso.position.y, initialTorso, id);
    assert.deepEqual(npc.position, initialPosition, id);
    rig.phase = 0;
    animateHumanoid(rig, 4650);
    assert.ok(rig.eyes.every((eye) => eye.scale.y === 0.12), id);
  }
  const guardian = createHumanoid(art, { id: 'guardian', scale: 1.45 });
  assert.equal(guardian.scale.x, 1);
  assert.equal(guardian.userData.model.scale.x, 1.45);
  assert.ok(guardian.getObjectByName('guardian-chest-rune'));
});

test('les matériaux et textures partagés sont libérés une seule fois', (t) => {
  const art = useArt(t);
  let materialDisposals = 0;
  let textureDisposals = 0;
  art.materials.stone.addEventListener('dispose', () => {
    materialDisposals += 1;
  });
  art.textures.stone.addEventListener('dispose', () => {
    textureDisposals += 1;
  });
  art.dispose();
  art.dispose();
  assert.equal(materialDisposals, 1);
  assert.equal(textureDisposals, 1);
});
