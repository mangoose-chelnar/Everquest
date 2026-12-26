import * as THREE from 'three';
import { CLASSES } from './data.js';
import { getMapObjects } from './world.js';
import { getNearbyObject3d, getObjectWorldPosition, getSpawn3d, moveAvatar3d, WORLD_SCALE } from './worldMath.js';
import { createArtLibrary } from './worldTextures.js';
import { getWorldMap } from './worldGeneration.js';
import { getVisibleChunkContents } from './worldChunks.js';
import {
  animateHumanoid,
  createBanner,
  createBarrel,
  createCaveWall,
  createCrate,
  createDoorway,
  createFence,
  createFurniture,
  createHouse,
  createHumanoid,
  createLantern,
  createMarketStall,
  createWell
} from './worldModels.js';

const KEY_DIRECTIONS = {
  arrowup: 'up',
  w: 'up',
  z: 'up',
  arrowdown: 'down',
  s: 'down',
  arrowleft: 'left',
  a: 'left',
  q: 'left',
  arrowright: 'right',
  d: 'right'
};

const CODE_DIRECTIONS = {
  ArrowUp: 'up',
  KeyW: 'up',
  KeyZ: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  KeyQ: 'left',
  ArrowRight: 'right',
  KeyD: 'right'
};

export class World3D {
  constructor(container, state, callbacks = {}) {
    this.container = container;
    this.state = state;
    this.callbacks = callbacks;
    this.art = createArtLibrary();
    this.map = getWorldMap(state, state.player.position);
    this.objects = getMapObjects(state);
    this.avatar = state.player.avatar3d ?? getSpawn3d(this.map);
    this.keys = new Set();
    this.lastTime = 0;
    this.nearbyKey = null;
    this.moveBob = 0;
    this.lookPointer = null;
    this.suppressClick = false;
    this.pointerLockFailed = false;
    this.prompt = document.querySelector('#world-prompt');
    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(this.map.sky ?? this.map.ground);
    if (!this.map.indoor) {
      skyColor.lerp(new THREE.Color(0x9fb4c0), 0.55);
    }
    this.scene.background = skyColor;
    this.scene.fog = new THREE.Fog(skyColor, this.map.fogNear ?? 18, this.map.fogFar ?? 60);
    this.camera = new THREE.PerspectiveCamera(66, 1, 0.08, 90);
    this.camera.rotation.order = 'YXZ';
    this.renderer = callbacks.createRenderer?.() ?? new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio ?? 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.map.underground ? 0.85 : this.map.indoor ? 1.05 : 1.35;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'world-3d-canvas';
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.setAttribute('aria-label', 'Monde 3D à la première personne. Cliquez ou glissez pour regarder avec la souris.');
    this.container.appendChild(this.renderer.domElement);
    this.animatedObjects = [];
    this.animatedNPCs = [];
    this.chunkGroups = new Map();
    this.decorationMaterials = new Map();
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handleBlur = this.handleBlur.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleCanvasClick = this.handleCanvasClick.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handlePointerLockChange = this.handlePointerLockChange.bind(this);
    this.handlePointerLockError = this.handlePointerLockError.bind(this);
    this.animate = this.animate.bind(this);
    this.resize = this.resize.bind(this);
    this.buildLighting();
    this.buildMap();
    this.buildObjects();
    this.buildWeapon();
    this.resize();
    this.updateCamera();
  }

  start() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('mousemove', this.handleMouseMove);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('pointerlockerror', this.handlePointerLockError);
    this.renderer.domElement.addEventListener('click', this.handleCanvasClick);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointercancel', this.handlePointerUp);
    if ('ResizeObserver' in window) {
      this.resizeObserver = new window.ResizeObserver(this.resize);
      this.resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', this.resize);
    }
    this.updatePrompt();
    this.renderer.setAnimationLoop(this.animate);
  }

  destroy() {
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('pointerlockerror', this.handlePointerLockError);
    this.renderer.domElement.removeEventListener('click', this.handleCanvasClick);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointercancel', this.handlePointerUp);
    this.resizeObserver?.disconnect();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    const geometries = new Set();
    this.scene.traverse((object) => {
      if (object.geometry) {
        geometries.add(object.geometry);
      }
    });
    geometries.forEach((geometry) => geometry.dispose());
    this.art.dispose();
    this.decorationMaterials.clear();
    this.chunkGroups.clear();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.callbacks.onDestroy?.();
  }

  buildLighting() {
    const hemisphere = new THREE.HemisphereLight(
      this.map.underground ? 0x6f6a8f : 0xc9d8ff,
      this.map.indoor ? 0x17141a : 0x263328,
      this.map.indoor ? 0.45 : 2
    );
    this.scene.add(hemisphere);
    const sun = new THREE.DirectionalLight(0xffe2a8, this.map.indoor ? 0.35 : 2.8);
    sun.position.set(14, 24, 10);
    sun.castShadow = !this.map.underground;
    sun.shadow.mapSize.set(1024, 1024);
    const largeWorld = this.map.layout === 'tutorial-1km2';
    const halfWidth = largeWorld ? 60 : Math.max(35, this.map.cols * WORLD_SCALE / 2);
    const halfDepth = largeWorld ? 60 : Math.max(35, this.map.rows * WORLD_SCALE / 2);
    sun.shadow.camera.left = -halfWidth;
    sun.shadow.camera.right = halfWidth;
    sun.shadow.camera.top = halfDepth;
    sun.shadow.camera.bottom = -halfDepth;
    sun.shadow.camera.far = 100;
    this.sun = largeWorld ? sun : null;
    this.scene.add(sun);
    if (largeWorld) {
      this.scene.add(sun.target);
    }
  }

  buildMap() {
    const width = this.map.cols * WORLD_SCALE;
    const depth = this.map.rows * WORLD_SCALE;
    const groundColor = new THREE.Color(this.map.ground).lerp(new THREE.Color(0xffffff), 0.18);
    const textureName = this.map.texture ?? 'grass';
    const textureScale = textureName === 'grass' ? 5 : 3;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      this.art.createMaterial({
        color: groundColor,
        map: this.art.cloneTexture(textureName, width / textureScale, depth / textureScale),
        roughness: 1
      })
    );
    ground.name = 'textured-ground';
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    if (this.map.ceiling) {
      const ceiling = new THREE.Mesh(
        new THREE.PlaneGeometry(width, depth),
        this.art.createMaterial({
          color: this.map.underground ? 0x514b60 : 0x8a6a4a,
          map: this.art.cloneTexture(textureName, width / 4, depth / 4),
          roughness: 1,
          side: THREE.DoubleSide
        })
      );
      ceiling.name = 'ceiling';
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.y = this.map.ceiling;
      ceiling.receiveShadow = true;
      this.scene.add(ceiling);
      if (this.map.underground) {
        for (let index = 0; index < 12; index += 1) {
          const stalactite = new THREE.Mesh(
            new THREE.ConeGeometry(0.28 + (index % 3) * 0.12, 1 + (index % 4) * 0.25, 7),
            this.art.materials.caveStone
          );
          stalactite.name = 'stalactite';
          stalactite.position.set((index % 6 - 2.5) * 12, this.map.ceiling - 0.65, (Math.floor(index / 6) - 0.5) * 22);
          stalactite.rotation.z = Math.PI;
          this.scene.add(stalactite);
        }
      }
    }

    if (!this.map.indoor && !['village', 'home'].includes(this.state.player.position)) {
      const grid = new THREE.GridHelper(width, this.map.cols, this.map.accent, this.map.accent);
      grid.scale.z = depth / width;
      grid.position.y = 0.015;
      grid.material.transparent = true;
      grid.material.opacity = 0.06;
      this.art.trackMaterial(grid.material);
      this.scene.add(grid);
    }

    (this.map.groundPatches ?? []).forEach((patch, index) => this.buildGroundPatch(patch, index));
    (this.map.ceilingPatches ?? []).forEach((patch) => this.buildCeilingPatch(patch));
    (this.map.structures ?? []).forEach((structure) => this.buildStructure(structure));
    this.map.obstacles.forEach((obstacle) => this.buildObstacle(obstacle));
    (this.map.props ?? []).forEach((prop) => this.buildProp(prop));
    this.map.decorations.forEach((decoration) => {
      const position = getObjectWorldPosition(decoration, this.map);
      this.buildDecoration(decoration.icon, position.x, position.z);
    });
    this.buildHousingDetails();
  }

  buildChunk(chunk) {
    const previousChildren = new Set(this.scene.children);
    (chunk.groundPatches ?? []).forEach((patch, index) => this.buildGroundPatch(patch, index));
    (chunk.ceilingPatches ?? []).forEach((patch) => this.buildCeilingPatch(patch));
    (chunk.structures ?? []).forEach((structure) => this.buildStructure(structure));
    chunk.obstacles.forEach((obstacle) => this.buildObstacle(obstacle));
    (chunk.props ?? []).forEach((prop) => this.buildProp(prop));
    chunk.decorations.forEach((decoration) => {
      const position = getObjectWorldPosition(decoration, this.map);
      this.buildDecoration(decoration.icon, position.x, position.z);
    });
    const group = new THREE.Group();
    const additions = this.scene.children.filter((child) => !previousChildren.has(child));
    additions.forEach((child) => {
      this.scene.remove(child);
      group.add(child);
    });
    group.name = 'world-chunk';
    group.userData.chunk = { x: chunk.x, y: chunk.y };
    this.scene.add(group);
    this.chunkGroups.set(`${chunk.x}:${chunk.y}`, group);
  }

  updateChunks() {
    if (this.map.layout !== 'tutorial-1km2') {
      return;
    }
    const tileX = Math.floor(this.avatar.x / WORLD_SCALE + this.map.cols / 2);
    const tileY = Math.floor(this.avatar.z / WORLD_SCALE + this.map.rows / 2);
    const chunks = getVisibleChunkContents(this.map, tileX, tileY, 2);
    const desired = new Set(chunks.map((chunk) => `${chunk.x}:${chunk.y}`));
    for (const [key, group] of this.chunkGroups) {
      if (desired.has(key)) {
        continue;
      }
      const geometries = new Set();
      group.traverse((object) => {
        if (object.geometry) {
          geometries.add(object.geometry);
        }
      });
      geometries.forEach((geometry) => geometry.dispose());
      this.scene.remove(group);
      this.chunkGroups.delete(key);
    }
    chunks.forEach((chunk) => {
      const key = `${chunk.x}:${chunk.y}`;
      if (!this.chunkGroups.has(key)) {
        this.buildChunk(chunk);
      }
    });
  }

  buildGroundPatch(patch, index) {
    const width = patch.w * WORLD_SCALE;
    const depth = patch.h * WORLD_SCALE;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      this.art.createMaterial({
        map: this.art.cloneTexture(patch.texture ?? 'pavers', width / 4, depth / 4),
        color: new THREE.Color(patch.color ?? 0xffffff),
        roughness: 1,
        polygonOffset: true,
        polygonOffsetFactor: -1
      })
    );
    ground.name = patch.name ?? 'ground-patch';
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(
      (patch.x + patch.w / 2 - this.map.cols / 2) * WORLD_SCALE,
      0.025 + index * 0.008,
      (patch.y + patch.h / 2 - this.map.rows / 2) * WORLD_SCALE
    );
    ground.receiveShadow = true;
    this.scene.add(ground);
  }

  buildCeilingPatch(patch) {
    const width = patch.w * WORLD_SCALE;
    const depth = patch.h * WORLD_SCALE;
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      this.art.createMaterial({
        color: patch.color ?? 0x514b60,
        map: this.art.cloneTexture(patch.texture ?? 'stone', width / 4, depth / 4),
        roughness: 1,
        side: THREE.DoubleSide
      })
    );
    ceiling.name = 'ceiling-patch';
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(
      (patch.x + patch.w / 2 - this.map.cols / 2) * WORLD_SCALE,
      patch.height ?? this.map.ceiling ?? 4.5,
      (patch.y + patch.h / 2 - this.map.rows / 2) * WORLD_SCALE
    );
    ceiling.castShadow = true;
    ceiling.receiveShadow = true;
    this.scene.add(ceiling);
  }

  buildStructure(structure) {
    if (structure.type !== 'house') {
      return;
    }
    const house = createHouse(structure.w * WORLD_SCALE, structure.h * WORLD_SCALE, this.art, {
      openInterior: structure.openInterior,
      doorWidth: structure.doorWidth
    });
    house.position.set(
      (structure.x + structure.w / 2 - this.map.cols / 2) * WORLD_SCALE,
      0,
      (structure.y + structure.h / 2 - this.map.rows / 2) * WORLD_SCALE
    );
    house.userData.structure = structure;
    this.scene.add(house);
  }

  buildProp(prop) {
    const factories = {
      well: () => createWell(this.art),
      stall: () => createMarketStall(this.art),
      lantern: () => createLantern(this.art, prop.withLight ?? true),
      fence: () => createFence(prop.length ?? 6, this.art),
      banner: () => createBanner(this.art),
      crate: () => createCrate(this.art),
      barrel: () => createBarrel(this.art)
    };
    const group = factories[prop.type]?.();
    if (!group) {
      return;
    }
    const position = getObjectWorldPosition(prop, this.map);
    group.position.set(position.x, 0, position.z);
    group.rotation.y = prop.rotation ?? 0;
    group.scale.setScalar(prop.scale ?? 1);
    this.scene.add(group);
  }

  buildObstacle(obstacle) {
    const width = obstacle.w * WORLD_SCALE;
    const depth = obstacle.h * WORLD_SCALE;
    const x = (obstacle.x + obstacle.w / 2 - this.map.cols / 2) * WORLD_SCALE;
    const z = (obstacle.y + obstacle.h / 2 - this.map.rows / 2) * WORLD_SCALE;
    if (obstacle.type === 'water') {
      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(width, depth),
        this.art.trackMaterial(new THREE.MeshPhongMaterial({ color: 0x2b7282, transparent: true, opacity: 0.82, shininess: 110 }))
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(x, 0.07, z);
      this.scene.add(water);
      this.water = water;
      return;
    }
    if (obstacle.type === 'trees') {
      for (let tileX = obstacle.x; tileX < obstacle.x + obstacle.w; tileX += 1) {
        for (let tileY = obstacle.y; tileY < obstacle.y + obstacle.h; tileY += 1) {
          const position = getObjectWorldPosition({ x: tileX, y: tileY }, this.map);
          this.createTree(position.x, position.z, 1.15);
        }
      }
      return;
    }
    if (obstacle.type === 'wall') {
      const group = new THREE.Group();
      group.name = 'interior-wall';
      const wall = new THREE.Mesh(new THREE.BoxGeometry(width, 3.2, depth), this.art.materials.plaster);
      wall.position.y = 1.6;
      wall.castShadow = true;
      wall.receiveShadow = true;
      group.add(wall);
      const baseboard = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.28, depth + 0.08), this.art.materials.darkWood);
      baseboard.position.y = 0.14;
      group.add(baseboard);
      const topBeam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.18, depth + 0.1), this.art.materials.darkWood);
      topBeam.position.y = 3.15;
      group.add(topBeam);
      group.position.set(x, 0, z);
      this.scene.add(group);
      return;
    }
    if (obstacle.type === 'furniture') {
      const group = createFurniture(obstacle.variant, width, depth, this.art);
      group.position.set(x, 0, z);
      this.scene.add(group);
      return;
    }
    if (obstacle.type === 'caveWall') {
      const group = createCaveWall(width, depth, this.art, obstacle.x + obstacle.y);
      group.position.set(x, 0, z);
      this.scene.add(group);
      return;
    }
    if (obstacle.type === 'rock') {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 0), this.art.materials.caveStone);
      rock.name = 'rock';
      rock.position.set(x, 0.85, z);
      rock.scale.set(1, 0.75, 1);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.scene.add(rock);
      return;
    }
    if (obstacle.type === 'houseWall') {
      return;
    }
    if (obstacle.type === 'house') {
      const group = createHouse(width, depth, this.art);
      group.position.set(x, 0, z);
      this.scene.add(group);
      return;
    }
    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.55, 3.4, 8),
      this.art.materials.stone
    );
    column.position.set(x, 1.7, z);
    column.castShadow = true;
    column.receiveShadow = true;
    this.scene.add(column);
  }

  buildDecoration(icon, x, z) {
    if (['🌲', '🌳'].includes(icon)) {
      this.createTree(x, z, 0.85);
      return;
    }
    let geometry;
    let color = this.map.accent;
    if (icon === '🪨') {
      geometry = new THREE.DodecahedronGeometry(0.55, 0);
      color = 0x77776f;
    } else if (['🌿', '🪴', '🌾'].includes(icon)) {
      geometry = new THREE.ConeGeometry(0.42, 1.1, 6);
      color = 0x4f8b5f;
    } else {
      geometry = new THREE.OctahedronGeometry(0.38, 0);
    }
    const emissiveIntensity = ['🔔', '🕯️', '✨', '💎'].includes(icon) ? 0.65 : 0.05;
    const materialKey = `${color}:${emissiveIntensity}`;
    if (!this.decorationMaterials.has(materialKey)) {
      this.decorationMaterials.set(materialKey, this.art.createMaterial({
        color,
        emissive: color,
        emissiveIntensity,
        roughness: 0.75
      }));
    }
    const mesh = new THREE.Mesh(geometry, this.decorationMaterials.get(materialKey));
    mesh.position.set(x, icon === '🕯️' ? 1.25 : 0.55, z);
    mesh.castShadow = true;
    this.scene.add(mesh);
    const underCeiling = (this.map.ceilingPatches ?? []).some((patch) => (
      Math.abs(x - (patch.x + patch.w / 2 - this.map.cols / 2) * WORLD_SCALE) <= patch.w * WORLD_SCALE / 2
      && Math.abs(z - (patch.y + patch.h / 2 - this.map.rows / 2) * WORLD_SCALE) <= patch.h * WORLD_SCALE / 2
    ));
    if ((this.map.indoor || underCeiling) && ['🕯️', '✨', '💎', '🔥'].includes(icon)) {
      const light = new THREE.PointLight(this.map.accent, this.map.underground ? 3 : 2, 8, 2);
      light.position.set(x, 1.5, z);
      this.scene.add(light);
    }
  }

  buildHousingDetails() {
    if (this.state.player.position !== 'home') {
      return;
    }
    if (this.state.housing.upgrades.includes('garden')) {
      for (let index = 0; index < 5; index += 1) {
        this.buildDecoration('🌿', -12 + index * 1.2, -2 + (index % 2));
      }
    }
    if (this.state.housing.upgrades.includes('workshop')) {
      this.buildDecoration('🔨', 12, -2);
    }
    if (this.state.housing.upgrades.includes('commonRoom')) {
      const light = new THREE.PointLight(0xff9b55, 12, 9);
      light.position.set(7, 2, 2);
      this.scene.add(light);
    }
  }

  buildObjects() {
    this.objects.forEach((object) => {
      const position = getObjectWorldPosition(object, this.map);
      const group = this.createObjectModel(object);
      group.position.set(position.x, 0, position.z);
      group.userData.interaction = object;
      group.userData.baseY = 0;
      this.scene.add(group);
      if (object.id === 'spirit') {
        this.animatedObjects.push(group);
      }
      if (object.kind === 'npc') {
        this.animatedNPCs.push(group);
      }
      const nameColor = object.kind === 'enemy' ? '#f0a294' : ['npc', 'door'].includes(object.kind) ? '#f0d58e' : '#d7dfd6';
      const label = this.createNameSprite(object.name, nameColor);
      label.position.y = object.kind === 'enemy' && object.id === 'guardian' ? 3.8 : object.kind === 'door' ? 1.8 : 2.75;
      group.add(label);
    });

    this.highlight = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.9, 32),
      this.art.trackMaterial(new THREE.MeshBasicMaterial({ color: this.map.accent, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }))
    );
    this.highlight.rotation.x = -Math.PI / 2;
    this.highlight.position.y = 0.04;
    this.highlight.visible = false;
    this.scene.add(this.highlight);
  }

  createObjectModel(object) {
    if (object.kind === 'npc') {
      return createHumanoid(this.art, { id: object.id, scale: 1 });
    }
    if (object.kind === 'door') {
      return createDoorway(this.art, {
        frame: this.map.scene === 'interior'
      });
    }
    if (object.kind === 'rest') {
      const group = new THREE.Group();
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2, 0.45, 1.1), this.art.materials.wood);
      bed.position.y = 0.35;
      bed.castShadow = true;
      group.add(bed);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.85), this.art.materials.fabricCream);
      pillow.position.set(-0.62, 0.68, 0);
      group.add(pillow);
      return group;
    }
    if (object.kind === 'resource') {
      const group = new THREE.Group();
      if (object.id === 'tutorialCrystal') {
        for (let index = 0; index < 4; index += 1) {
          const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 + index * 0.04, 0), this.art.materials.magic);
          crystal.position.set((index - 1.5) * 0.32, 0.45 + (index % 2) * 0.25, (index % 2) * 0.25);
          crystal.rotation.z = (index - 1.5) * 0.18;
          group.add(crystal);
        }
        const light = new THREE.PointLight(0x9bd7d2, 3, 7, 2);
        light.position.y = 1;
        group.add(light);
        return group;
      }
      const color = object.id === 'moonHerb' ? 0x8fc7b0 : 0x79563a;
      const material = this.art.createMaterial({ color, emissive: color, emissiveIntensity: object.id === 'moonHerb' ? 0.25 : 0 });
      for (let index = 0; index < 4; index += 1) {
        const mesh = new THREE.Mesh(
          object.id === 'moonHerb' ? new THREE.ConeGeometry(0.18, 0.9, 5) : new THREE.CylinderGeometry(0.12, 0.16, 1.2, 6),
          material
        );
        mesh.position.set((index - 1.5) * 0.28, 0.5, (index % 2) * 0.25);
        mesh.rotation.z = (index - 1.5) * 0.12;
        mesh.castShadow = true;
        group.add(mesh);
      }
      return group;
    }
    if (object.id === 'spirit') {
      const group = new THREE.Group();
      const material = this.art.materials.magic;
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), material);
      body.position.y = 1.25;
      group.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), material);
      head.position.y = 1.95;
      group.add(head);
      const light = new THREE.PointLight(0x79d4cb, 5, 6);
      light.position.y = 1.5;
      group.add(light);
      return group;
    }
    if (object.id === 'guardian') {
      return createHumanoid(this.art, { id: 'guardian', scale: 1.45 });
    }
    const group = new THREE.Group();
    const color = object.id === 'boar' ? 0x70513d : 0x59645f;
    const material = this.art.createMaterial({ color, roughness: 1 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.65, 0.65), material);
    body.position.y = 0.85;
    body.castShadow = true;
    group.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.5), material);
    head.position.set(0.78, 0.95, 0);
    head.castShadow = true;
    group.add(head);
    for (const x of [-0.42, 0.42]) {
      for (const z of [-0.22, 0.22]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.16), material);
        leg.position.set(x, 0.3, z);
        group.add(leg);
      }
    }
    return group;
  }

  createTree(x, z, scale) {
    const group = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.25, 1.8, 7),
      this.art.materials.trunk
    );
    trunk.position.y = 0.9;
    trunk.castShadow = true;
    group.add(trunk);
    const foliage = new THREE.Mesh(
      new THREE.ConeGeometry(1.05, 2.8, 7),
      this.art.materials.leaf
    );
    foliage.position.y = 2.55;
    foliage.castShadow = true;
    group.add(foliage);
    group.position.set(x, 0, z);
    group.scale.setScalar(scale);
    this.scene.add(group);
  }

  createNameSprite(text, color) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const context = canvas.getContext('2d');
    context.fillStyle = 'rgba(8,14,12,0.72)';
    context.fillRect(0, 10, 256, 44);
    context.font = 'bold 25px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = color;
    context.fillText(text, 128, 33, 240);
    const texture = this.art.trackTexture(new THREE.CanvasTexture(canvas));
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(this.art.trackMaterial(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })));
    sprite.scale.set(3.4, 0.85, 1);
    return sprite;
  }

  buildWeapon() {
    const heroClass = CLASSES[this.state.player.classId] ?? CLASSES.guardian;
    this.weapon = new THREE.Group();
    const material = this.art.createMaterial({ color: heroClass.color, metalness: 0.55, roughness: 0.35 });
    if (this.state.player.classId === 'ranger') {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 6, 18, Math.PI), material);
      bow.rotation.z = Math.PI / 2;
      this.weapon.add(bow);
    } else {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.65, 0.055), material);
      blade.rotation.z = -0.25;
      this.weapon.add(blade);
    }
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), this.art.materials.skin);
    hand.position.set(0, -0.28, 0.03);
    this.weapon.add(hand);
    this.weapon.scale.setScalar(0.65);
    this.weapon.position.set(0.38, -0.3, -0.85);
    this.weapon.rotation.set(-0.15, 0.1, -0.1);
    this.camera.add(this.weapon);
    this.scene.add(this.camera);
  }

  resize() {
    const width = Math.max(320, this.container.clientWidth);
    const height = Math.max(360, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  updateCamera() {
    this.camera.position.set(this.avatar.x, 1.65, this.avatar.z);
    this.camera.rotation.y = this.avatar.yaw;
    this.camera.rotation.x = this.avatar.pitch;
    if (this.sun) {
      this.sun.position.set(this.avatar.x + 14, 24, this.avatar.z + 10);
      this.sun.target.position.set(this.avatar.x, 0, this.avatar.z);
      this.sun.target.updateMatrixWorld();
    }
    this.updateChunks();
  }

  handleBlur() {
    this.keys.clear();
  }

  handleKeyDown(event) {
    if (this.state.combat || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) {
      return;
    }
    const key = event.key.toLowerCase();
    const direction = KEY_DIRECTIONS[key] ?? CODE_DIRECTIONS[event.code];
    if (direction) {
      event.preventDefault();
      this.keys.add(direction);
      return;
    }
    if ((key === 'e' || event.code === 'Space') && !event.repeat) {
      if (event.code === 'Space' && ['BUTTON', 'A'].includes(event.target.tagName)) {
        return;
      }
      event.preventDefault();
      this.interact();
    }
  }

  handleKeyUp(event) {
    const key = event.key.toLowerCase();
    const direction = KEY_DIRECTIONS[key] ?? CODE_DIRECTIONS[event.code];
    if (direction) {
      this.keys.delete(direction);
    }
  }

  rotateLook(dx, dy, sensitivity = 0.0022) {
    this.avatar.yaw -= dx * sensitivity;
    this.avatar.pitch = Math.max(-0.85, Math.min(0.85, this.avatar.pitch - dy * sensitivity));
    this.callbacks.onMove?.(this.avatar);
    this.updateCamera();
  }

  handleMouseMove(event) {
    if (document.pointerLockElement !== this.renderer.domElement || this.state.combat) {
      return;
    }
    this.rotateLook(event.movementX, event.movementY);
  }

  handlePointerDown(event) {
    if (this.state.combat || event.button !== 0 || document.pointerLockElement === this.renderer.domElement) {
      return;
    }
    this.lookPointer = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      distance: 0
    };
    this.suppressClick = false;
    this.renderer.domElement.setPointerCapture?.(event.pointerId);
  }

  handlePointerMove(event) {
    const pointer = this.lookPointer;
    if (this.state.combat || !pointer || pointer.id !== event.pointerId || document.pointerLockElement === this.renderer.domElement) {
      this.lookPointer = null;
      return;
    }
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.distance = Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY);
    if (pointer.distance > 3) {
      this.rotateLook(dx, dy, 0.004);
      event.preventDefault();
    }
  }

  handlePointerUp(event) {
    const pointer = this.lookPointer;
    if (!pointer || pointer.id !== event.pointerId) {
      return;
    }
    this.suppressClick = pointer.distance > 4;
    this.lookPointer = null;
    if (this.renderer.domElement.hasPointerCapture?.(event.pointerId)) {
      this.renderer.domElement.releasePointerCapture?.(event.pointerId);
    }
  }

  handleCanvasClick() {
    if (this.state.combat) {
      return;
    }
    if (this.suppressClick) {
      this.suppressClick = false;
      return;
    }
    if (document.pointerLockElement !== this.renderer.domElement && !this.pointerLockFailed) {
      try {
        const request = this.renderer.domElement.requestPointerLock();
        request?.catch(() => this.handlePointerLockError());
      } catch {
        this.handlePointerLockError();
      }
    } else {
      this.interact();
    }
  }

  handlePointerLockChange() {
    this.lookPointer = null;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.pointerLockFailed = false;
    }
    this.nearbyKey = null;
    this.updatePrompt();
  }

  handlePointerLockError() {
    this.pointerLockFailed = true;
    this.lookPointer = null;
    this.suppressClick = false;
    this.nearbyKey = null;
    this.updatePrompt();
  }

  getMovement(dx, dz) {
    const sin = Math.sin(this.avatar.yaw);
    const cos = Math.cos(this.avatar.yaw);
    return {
      x: (-sin * dz + cos * dx),
      z: (-cos * dz - sin * dx)
    };
  }

  animate(time) {
    const delta = this.lastTime ? Math.min(0.05, (time - this.lastTime) / 1000) : 0;
    this.lastTime = time;
    let moving = false;
    if (!this.state.combat && this.keys.size > 0 && delta > 0) {
      let forward = 0;
      let strafe = 0;
      if (this.keys.has('up')) forward += 1;
      if (this.keys.has('down')) forward -= 1;
      if (this.keys.has('right')) strafe += 1;
      if (this.keys.has('left')) strafe -= 1;
      const length = Math.hypot(forward, strafe) || 1;
      const speed = 3.4 * delta / length;
      const movement = this.getMovement(strafe * speed, forward * speed);
      const previous = this.avatar;
      const moved = moveAvatar3d(this.map, previous, movement.x, movement.z);
      this.state.player.avatar3d = moved;
      this.avatar = moved;
      moving = moved.x !== previous.x || moved.z !== previous.z;
      if (moving) {
        this.callbacks.onMove?.(moved);
      }
    }
    if (moving) {
      this.moveBob += delta * 10;
    }
    this.weapon.position.y = -0.3 + (moving ? Math.sin(this.moveBob * 0.5) * 0.018 : 0);
    if (this.water) {
      this.water.position.y = 0.07 + Math.sin(time / 900) * 0.025;
    }
    this.animatedObjects.forEach((object, index) => {
      object.position.y = Math.sin(time / 650 + index) * 0.18;
    });
    this.animatedNPCs.forEach((npc) => {
      animateHumanoid(npc.userData.rig, time);
    });
    this.updateCamera();
    this.camera.position.y = 1.65 + (moving ? Math.sin(this.moveBob) * 0.035 : 0);
    this.updatePrompt();
    this.renderer.render(this.scene, this.camera);
  }

  nudge(direction) {
    if (this.state.combat) {
      return;
    }
    const directions = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
    const vector = directions[direction];
    if (!vector) {
      return;
    }
    const movement = this.getMovement(vector[0] * 0.8, vector[1] * 0.8);
    const moved = moveAvatar3d(this.map, this.avatar, movement.x, movement.z);
    this.state.player.avatar3d = moved;
    this.avatar = moved;
    this.callbacks.onMove?.(moved);
    this.updateCamera();
    this.updatePrompt();
  }

  interact() {
    if (this.state.combat) {
      return;
    }
    const nearby = getNearbyObject3d(this.objects, this.map, this.avatar);
    if (nearby) {
      this.callbacks.onInteract?.(nearby);
    }
  }

  updatePrompt() {
    if (!this.prompt) {
      return;
    }
    const nearby = this.state.combat ? null : getNearbyObject3d(this.objects, this.map, this.avatar);
    const locked = document.pointerLockElement === this.renderer.domElement;
    const key = `${nearby?.kind ?? 'none'}:${nearby?.id ?? 'none'}:${locked}:${this.state.combat ? 'combat' : 'free'}`;
    if (key === this.nearbyKey) {
      return;
    }
    this.nearbyKey = key;
    this.prompt.textContent = this.state.combat
      ? '⚔️ Combat en cours : choisissez une action sous la vue 3D.'
      : nearby
        ? `${nearby.icon} ${nearby.label} — touche E ou cliquez pour interagir.`
        : locked
          ? 'Souris : regarder · ZQSD / WASD : avancer · E : interagir · Échap : libérer la souris'
          : this.pointerLockFailed
            ? 'Glissez dans la vue pour pivoter · ZQSD / WASD : avancer · E ou clic : interagir'
            : 'Cliquez pour capturer la souris ou glissez pour pivoter · ZQSD / WASD pour vous déplacer';
    this.prompt.classList.toggle('is-active', Boolean(nearby));
    this.highlight.visible = Boolean(nearby);
    if (nearby) {
      this.highlight.position.x = nearby.worldX;
      this.highlight.position.z = nearby.worldZ;
    }
  }
}
