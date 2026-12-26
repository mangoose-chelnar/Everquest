import * as THREE from 'three';
import { CLASSES, WORLD_MAPS } from './data.js';
import { getMapObjects } from './world.js';
import { getNearbyObject3d, getObjectWorldPosition, getSpawn3d, moveAvatar3d, WORLD_SCALE } from './worldMath.js';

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
    this.map = WORLD_MAPS[state.player.position];
    this.objects = getMapObjects(state);
    this.avatar = state.player.avatar3d ?? getSpawn3d(this.map);
    this.keys = new Set();
    this.lastTime = 0;
    this.nearbyKey = null;
    this.moveBob = 0;
    this.prompt = document.querySelector('#world-prompt');
    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(this.map.ground).lerp(new THREE.Color(0x9fb4c0), 0.55);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.Fog(skyColor, 18, 60);
    this.camera = new THREE.PerspectiveCamera(66, 1, 0.08, 90);
    this.camera.rotation.order = 'YXZ';
    this.renderer = callbacks.createRenderer?.() ?? new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio ?? 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.35;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.className = 'world-3d-canvas';
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.setAttribute('aria-label', 'Monde 3D à la première personne. Cliquez pour regarder avec la souris.');
    this.container.appendChild(this.renderer.domElement);
    this.animatedObjects = [];
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handleBlur = this.handleBlur.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleCanvasClick = this.handleCanvasClick.bind(this);
    this.handlePointerLockChange = this.handlePointerLockChange.bind(this);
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
    this.renderer.domElement.addEventListener('click', this.handleCanvasClick);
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
    this.renderer.domElement.removeEventListener('click', this.handleCanvasClick);
    this.resizeObserver?.disconnect();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock();
    }
    this.scene.traverse((object) => {
      object.geometry?.dispose();
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => {
          material.map?.dispose();
          material.dispose();
        });
      }
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.callbacks.onDestroy?.();
  }

  buildLighting() {
    const hemisphere = new THREE.HemisphereLight(0xc9d8ff, 0x263328, 2);
    this.scene.add(hemisphere);
    const sun = new THREE.DirectionalLight(0xffe2a8, 2.8);
    sun.position.set(14, 24, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -35;
    sun.shadow.camera.right = 35;
    sun.shadow.camera.top = 35;
    sun.shadow.camera.bottom = -35;
    sun.shadow.camera.far = 70;
    this.scene.add(sun);
  }

  buildMap() {
    const width = this.map.cols * WORLD_SCALE;
    const depth = this.map.rows * WORLD_SCALE;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(this.map.ground).multiplyScalar(1.25), roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    const grid = new THREE.GridHelper(width, this.map.cols, this.map.accent, this.map.accent);
    grid.scale.z = depth / width;
    grid.position.y = 0.015;
    grid.material.transparent = true;
    grid.material.opacity = 0.11;
    this.scene.add(grid);

    this.map.obstacles.forEach((obstacle) => this.buildObstacle(obstacle));
    this.map.decorations.forEach((decoration) => {
      const position = getObjectWorldPosition(decoration, this.map);
      this.buildDecoration(decoration.icon, position.x, position.z);
    });
    this.buildHousingDetails();
  }

  buildObstacle(obstacle) {
    const width = obstacle.w * WORLD_SCALE;
    const depth = obstacle.h * WORLD_SCALE;
    const x = (obstacle.x + obstacle.w / 2 - this.map.cols / 2) * WORLD_SCALE;
    const z = (obstacle.y + obstacle.h / 2 - this.map.rows / 2) * WORLD_SCALE;
    if (obstacle.type === 'water') {
      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(width, depth),
        new THREE.MeshPhongMaterial({ color: 0x2b7282, transparent: true, opacity: 0.82, shininess: 110 })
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
    if (obstacle.type === 'house') {
      const group = new THREE.Group();
      const walls = new THREE.Mesh(
        new THREE.BoxGeometry(width, 3.2, depth),
        new THREE.MeshStandardMaterial({ color: 0x6a5138, roughness: 0.95 })
      );
      walls.position.y = 1.6;
      walls.castShadow = true;
      walls.receiveShadow = true;
      group.add(walls);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(width, depth) * 0.72, 2.1, 4),
        new THREE.MeshStandardMaterial({ color: 0x302722, roughness: 0.9 })
      );
      roof.position.y = 4.15;
      roof.rotation.y = Math.PI / 4;
      roof.scale.z = depth / width;
      roof.castShadow = true;
      group.add(roof);
      const door = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 1.8, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x241c17 })
      );
      door.position.set(0, 0.9, depth / 2 + 0.07);
      group.add(door);
      group.position.set(x, 0, z);
      this.scene.add(group);
      return;
    }
    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.55, 3.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x81788a, roughness: 0.95 })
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
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: ['🔔', '🕯️', '✨'].includes(icon) ? 0.65 : 0.05,
      roughness: 0.75
    }));
    mesh.position.set(x, 0.55, z);
    mesh.castShadow = true;
    this.scene.add(mesh);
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
      const nameColor = object.kind === 'enemy' ? '#f0a294' : object.kind === 'npc' ? '#f0d58e' : '#d7dfd6';
      const label = this.createNameSprite(object.name, nameColor);
      label.position.y = object.kind === 'enemy' && object.id === 'guardian' ? 3.8 : 2.75;
      group.add(label);
    });

    this.highlight = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.9, 32),
      new THREE.MeshBasicMaterial({ color: this.map.accent, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    this.highlight.rotation.x = -Math.PI / 2;
    this.highlight.position.y = 0.04;
    this.highlight.visible = false;
    this.scene.add(this.highlight);
  }

  createObjectModel(object) {
    if (object.kind === 'npc') {
      const colors = { maelis: 0x5f9e78, brann: 0x9a6a43, lyra: 0x8c6aa8 };
      return this.createHumanoid(colors[object.id] ?? 0x7c8b80, 1);
    }
    if (object.kind === 'rest') {
      const group = new THREE.Group();
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2, 0.45, 1.1), new THREE.MeshStandardMaterial({ color: 0x725139 }));
      bed.position.y = 0.35;
      bed.castShadow = true;
      group.add(bed);
      const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.85), new THREE.MeshStandardMaterial({ color: 0xd8d0b8 }));
      pillow.position.set(-0.62, 0.68, 0);
      group.add(pillow);
      return group;
    }
    if (object.kind === 'resource') {
      const group = new THREE.Group();
      const color = object.id === 'moonHerb' ? 0x8fc7b0 : 0x79563a;
      for (let index = 0; index < 4; index += 1) {
        const mesh = new THREE.Mesh(
          object.id === 'moonHerb' ? new THREE.ConeGeometry(0.18, 0.9, 5) : new THREE.CylinderGeometry(0.12, 0.16, 1.2, 6),
          new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: object.id === 'moonHerb' ? 0.25 : 0 })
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
      const material = new THREE.MeshStandardMaterial({ color: 0x9bd7d2, emissive: 0x5ca8a8, emissiveIntensity: 0.8, transparent: true, opacity: 0.72 });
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
      return this.createHumanoid(0x777381, 1.45);
    }
    const group = new THREE.Group();
    const color = object.id === 'boar' ? 0x70513d : 0x59645f;
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.65, 0.65), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    body.position.y = 0.85;
    body.castShadow = true;
    group.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.5), new THREE.MeshStandardMaterial({ color }));
    head.position.set(0.78, 0.95, 0);
    head.castShadow = true;
    group.add(head);
    for (const x of [-0.42, 0.42]) {
      for (const z of [-0.22, 0.22]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.16), new THREE.MeshStandardMaterial({ color }));
        leg.position.set(x, 0.3, z);
        group.add(leg);
      }
    }
    return group;
  }

  createHumanoid(color, scale) {
    const group = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.85 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 1.15, 8), material);
    body.position.y = 1.05;
    body.castShadow = true;
    group.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.29, 12, 10), new THREE.MeshStandardMaterial({ color: 0xe0b892, roughness: 0.9 }));
    head.position.y = 1.88;
    head.castShadow = true;
    group.add(head);
    for (const x of [-0.18, 0.18]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.65, 6), material);
      leg.position.set(x, 0.35, 0);
      group.add(leg);
    }
    group.scale.setScalar(scale);
    return group;
  }

  createTree(x, z, scale) {
    const group = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.25, 1.8, 7),
      new THREE.MeshStandardMaterial({ color: 0x5b4030, roughness: 1 })
    );
    trunk.position.y = 0.9;
    trunk.castShadow = true;
    group.add(trunk);
    const foliage = new THREE.Mesh(
      new THREE.ConeGeometry(1.05, 2.8, 7),
      new THREE.MeshStandardMaterial({ color: 0x245c40, roughness: 1 })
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
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    sprite.scale.set(3.4, 0.85, 1);
    return sprite;
  }

  buildWeapon() {
    const heroClass = CLASSES[this.state.player.classId] ?? CLASSES.guardian;
    this.weapon = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({ color: heroClass.color, metalness: 0.55, roughness: 0.35 });
    if (this.state.player.classId === 'ranger') {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 6, 18, Math.PI), material);
      bow.rotation.z = Math.PI / 2;
      this.weapon.add(bow);
    } else {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.65, 0.055), material);
      blade.rotation.z = -0.25;
      this.weapon.add(blade);
    }
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe0b892 }));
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

  handleMouseMove(event) {
    if (document.pointerLockElement !== this.renderer.domElement || this.state.combat) {
      return;
    }
    this.avatar.yaw -= event.movementX * 0.0022;
    this.avatar.pitch = Math.max(-0.85, Math.min(0.85, this.avatar.pitch - event.movementY * 0.0022));
    this.callbacks.onMove?.(this.avatar);
    this.updateCamera();
  }

  handleCanvasClick() {
    if (this.state.combat) {
      return;
    }
    if (document.pointerLockElement !== this.renderer.domElement) {
      this.renderer.domElement.requestPointerLock();
    } else {
      this.interact();
    }
  }

  handlePointerLockChange() {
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
          : 'Cliquez sur la vue 3D pour regarder avec la souris · ZQSD / WASD pour vous déplacer';
    this.prompt.classList.toggle('is-active', Boolean(nearby));
    this.highlight.visible = Boolean(nearby);
    if (nearby) {
      this.highlight.position.x = nearby.worldX;
      this.highlight.position.z = nearby.worldZ;
    }
  }
}
