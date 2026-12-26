import * as THREE from 'three';

function addMesh(parent, name, geometry, material, position = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function box(parent, name, size, material, position) {
  return addMesh(parent, name, new THREE.BoxGeometry(...size), material, position);
}

function cylinder(parent, name, radiusTop, radiusBottom, height, segments, material, position) {
  return addMesh(parent, name, new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material, position);
}

function sphere(parent, name, radius, material, position, width = 12, height = 8) {
  return addMesh(parent, name, new THREE.SphereGeometry(radius, width, height), material, position);
}

function beamBetween(parent, name, start, end, width, material) {
  const from = new THREE.Vector3(...start);
  const to = new THREE.Vector3(...end);
  const direction = to.clone().sub(from);
  const beam = box(parent, name, [width, direction.length(), width], material, [0, 0, 0]);
  beam.position.copy(from).add(to).multiplyScalar(0.5);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return beam;
}

function createWindow(parent, art, x, y, z) {
  const group = new THREE.Group();
  group.name = 'warm-window';
  group.position.set(x, y, z);
  parent.add(group);
  box(group, 'window-frame', [1.35, 1.35, 0.16], art.materials.darkWood, [0, 0, 0]);
  box(group, 'window-glass', [1.05, 1.05, 0.08], art.materials.window, [0, 0, 0.11]);
  box(group, 'window-mullion-vertical', [0.07, 1.08, 0.08], art.materials.darkWood, [0, 0, 0.17]);
  box(group, 'window-mullion-horizontal', [1.08, 0.07, 0.08], art.materials.darkWood, [0, 0, 0.17]);
  box(group, 'window-sill', [1.55, 0.14, 0.36], art.materials.stone, [0, -0.73, 0.1]);
  box(group, 'window-shutter-left', [0.42, 1.22, 0.1], art.materials.fabricBlue, [-0.9, 0, 0.04]);
  box(group, 'window-shutter-right', [0.42, 1.22, 0.1], art.materials.fabricBlue, [0.9, 0, 0.04]);
  return group;
}

export function createHouse(width, depth, art, options = {}) {
  const group = new THREE.Group();
  group.name = 'half-timbered-house';
  const openInterior = options.openInterior ?? false;
  const doorWidth = options.doorWidth ?? 4;
  const foundationHeight = 0.45;
  const wallHeight = 3;
  const wallTop = foundationHeight + wallHeight;
  const roofHeight = Math.min(2.5, depth * 0.28);
  const frontZ = depth / 2 + 0.09;

  if (openInterior) {
    const thickness = 4;
    const frontSegmentWidth = (width - doorWidth) / 2;
    box(group, 'interior-floor', [width, 0.12, depth], art.materials.wood, [0, 0.06, 0]);
    box(group, 'house-wall-back', [width, wallTop, thickness], art.materials.plaster, [0, wallTop / 2, -depth / 2 + thickness / 2]);
    for (const side of [-1, 1]) {
      box(group, 'house-wall-side', [thickness, wallTop, depth - thickness], art.materials.plaster, [side * (width / 2 - thickness / 2), wallTop / 2, thickness / 2]);
      box(group, 'house-wall-front', [frontSegmentWidth, wallTop, thickness], art.materials.plaster, [side * (doorWidth / 2 + frontSegmentWidth / 2), wallTop / 2, depth / 2 - thickness / 2]);
    }
  } else {
    box(group, 'stone-foundation', [width + 0.18, foundationHeight, depth + 0.18], art.materials.stone, [0, foundationHeight / 2, 0]);
    box(group, 'plaster-walls', [width, wallHeight, depth], art.materials.plaster, [0, foundationHeight + wallHeight / 2, 0]);
  }

  const innerPost = openInterior ? doorWidth / 2 + 0.12 : 0.72;
  const verticals = [-width / 2 + 0.12, -width * 0.18, -innerPost, innerPost, width * 0.18, width / 2 - 0.12];
  verticals.forEach((x, index) => {
    const height = openInterior ? wallTop : wallHeight;
    const y = openInterior ? wallTop / 2 : foundationHeight + wallHeight / 2;
    box(group, `facade-post-${index}`, [0.18, height, 0.2], art.materials.darkWood, [x, y, frontZ]);
  });
  [0.62, 2.18, wallTop - 0.08].forEach((y, index) => {
    if (openInterior) {
      const segmentWidth = (width - doorWidth) / 2;
      for (const side of [-1, 1]) {
        box(group, `facade-beam-${index}`, [segmentWidth, 0.17, 0.2], art.materials.darkWood, [side * (doorWidth / 2 + segmentWidth / 2), y, frontZ]);
      }
    } else {
      box(group, `facade-beam-${index}`, [width, 0.17, 0.2], art.materials.darkWood, [0, y, frontZ]);
    }
  });
  beamBetween(group, 'facade-brace-left', [-width * 0.46, 0.72, frontZ + 0.03], [-width * 0.22, 2.08, frontZ + 0.03], 0.14, art.materials.darkWood);
  beamBetween(group, 'facade-brace-right', [width * 0.46, 2.08, frontZ + 0.03], [width * 0.22, 0.72, frontZ + 0.03], 0.14, art.materials.darkWood);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      box(group, 'corner-post', [0.2, wallHeight, 0.2], art.materials.darkWood, [side * (width / 2 - 0.08), foundationHeight + wallHeight / 2, end * (depth / 2 - 0.08)]);
    }
    box(group, 'side-beam', [0.18, 0.17, depth], art.materials.darkWood, [side * (width / 2 + 0.03), 2.18, 0]);
  }

  if (!openInterior) {
    box(group, 'door-frame', [1.35, 2.35, 0.2], art.materials.stone, [0, 1.52, frontZ + 0.03]);
    box(group, 'wooden-door', [1.02, 2.08, 0.16], art.materials.wood, [0, 1.47, frontZ + 0.16]);
    for (const x of [-0.32, 0.32]) {
      box(group, 'door-plank-seam', [0.035, 1.95, 0.03], art.materials.darkWood, [x, 1.47, frontZ + 0.25]);
    }
    sphere(group, 'door-handle', 0.065, art.materials.gold, [0.34, 1.43, frontZ + 0.29], 8, 6);
  }
  box(group, 'door-step', [1.65, 0.22, 0.65], art.materials.stone, [0, 0.11, frontZ + 0.35]);

  const windows = [];
  const windowPositions = width > 12 ? [-0.36, -0.18, 0.18, 0.36] : [-0.27, 0.27];
  windowPositions.forEach((ratio) => {
    windows.push(createWindow(group, art, width * ratio, 2.35, frontZ + 0.13));
  });

  const overhang = 0.55;
  const halfSpan = depth / 2 + overhang;
  const slopeLength = Math.hypot(halfSpan, roofHeight);
  const roofAngle = Math.atan2(roofHeight, halfSpan);
  const frontRoof = box(group, 'tiled-roof-front', [width + 1, 0.2, slopeLength], art.materials.roof, [0, wallTop + roofHeight / 2, halfSpan / 2]);
  frontRoof.rotation.x = roofAngle;
  const backRoof = box(group, 'tiled-roof-back', [width + 1, 0.2, slopeLength], art.materials.roof, [0, wallTop + roofHeight / 2, -halfSpan / 2]);
  backRoof.rotation.x = -roofAngle;
  const ridge = cylinder(group, 'roof-ridge', 0.13, 0.13, width + 1.1, 8, art.materials.roof, [0, wallTop + roofHeight + 0.04, 0]);
  ridge.rotation.z = Math.PI / 2;

  for (const side of [-1, 1]) {
    const x = side * width / 2;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([
      x, wallTop, -depth / 2,
      x, wallTop, depth / 2,
      x, wallTop + roofHeight, 0
    ], 3));
    geometry.computeVertexNormals();
    addMesh(group, 'plaster-gable', geometry, art.materials.plasterDouble);
    beamBetween(group, 'gable-beam-back', [x + side * 0.05, wallTop, -depth / 2], [x + side * 0.05, wallTop + roofHeight, 0], 0.16, art.materials.darkWood);
    beamBetween(group, 'gable-beam-front', [x + side * 0.05, wallTop + roofHeight, 0], [x + side * 0.05, wallTop, depth / 2], 0.16, art.materials.darkWood);
  }

  const chimneyHeight = roofHeight + 1.1;
  box(group, 'stone-chimney', [0.85, chimneyHeight, 0.85], art.materials.stone, [width * 0.27, wallTop + chimneyHeight / 2 - 0.2, -depth * 0.18]);
  box(group, 'chimney-cap', [1.05, 0.18, 1.05], art.materials.stone, [width * 0.27, wallTop + chimneyHeight - 0.15, -depth * 0.18]);

  const light = new THREE.PointLight(0xffa34d, 4, 7, 2);
  light.name = 'window-light';
  light.position.set(0, 2.5, frontZ + 1.1);
  group.add(light);
  group.userData = { type: 'house', windows, wallTop, roofHeight, openInterior, doorWidth };
  return group;
}

export function createWell(art) {
  const group = new THREE.Group();
  group.name = 'village-well';
  cylinder(group, 'well-stone-ring', 1.18, 1.28, 0.85, 16, art.materials.stone, [0, 0.425, 0]);
  cylinder(group, 'well-water', 0.91, 0.91, 0.05, 24, art.materials.water, [0, 0.87, 0]);
  const rim = addMesh(group, 'well-rim', new THREE.TorusGeometry(1.06, 0.15, 8, 24), art.materials.stone, [0, 0.9, 0]);
  rim.rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) {
    box(group, 'well-post', [0.16, 2.15, 0.16], art.materials.wood, [side * 0.98, 1.85, 0]);
  }
  const spindle = cylinder(group, 'well-spindle', 0.09, 0.09, 2.25, 8, art.materials.darkWood, [0, 2.05, 0]);
  spindle.rotation.z = Math.PI / 2;
  cylinder(group, 'well-rope', 0.025, 0.025, 1.05, 6, art.materials.fabricCream, [0, 1.5, 0]);
  cylinder(group, 'well-bucket', 0.23, 0.18, 0.36, 10, art.materials.wood, [0, 0.92, 0]);
  const roofAngle = 0.48;
  const frontRoof = box(group, 'well-roof-front', [2.75, 0.14, 1.35], art.materials.roof, [0, 2.92, 0.48]);
  frontRoof.rotation.x = roofAngle;
  const backRoof = box(group, 'well-roof-back', [2.75, 0.14, 1.35], art.materials.roof, [0, 2.92, -0.48]);
  backRoof.rotation.x = -roofAngle;
  group.userData.type = 'well';
  return group;
}

export function createCrate(art) {
  const group = new THREE.Group();
  group.name = 'wooden-crate';
  box(group, 'crate-body', [0.75, 0.65, 0.75], art.materials.wood, [0, 0.325, 0]);
  for (const y of [0.08, 0.57]) {
    box(group, 'crate-rim', [0.82, 0.09, 0.82], art.materials.darkWood, [0, y, 0]);
  }
  beamBetween(group, 'crate-brace', [-0.3, 0.1, 0.39], [0.3, 0.55, 0.39], 0.08, art.materials.darkWood);
  return group;
}

export function createBarrel(art) {
  const group = new THREE.Group();
  group.name = 'wooden-barrel';
  cylinder(group, 'barrel-body', 0.4, 0.4, 0.95, 12, art.materials.wood, [0, 0.475, 0]);
  cylinder(group, 'barrel-lid', 0.36, 0.36, 0.06, 12, art.materials.darkWood, [0, 0.97, 0]);
  for (const y of [0.18, 0.76]) {
    const ring = addMesh(group, 'barrel-band', new THREE.TorusGeometry(0.405, 0.035, 6, 16), art.materials.metal, [0, y, 0]);
    ring.rotation.x = Math.PI / 2;
  }
  return group;
}

export function createMarketStall(art) {
  const group = new THREE.Group();
  group.name = 'lyra-market-stall';
  box(group, 'stall-counter', [3.4, 0.18, 1.25], art.materials.wood, [0, 1.05, 0]);
  box(group, 'stall-front', [3.15, 0.75, 0.12], art.materials.fabricRed, [0, 0.62, 0.57]);
  for (const x of [-1.48, 1.48]) {
    for (const z of [-0.48, 0.48]) {
      box(group, 'stall-leg', [0.14, 1.05, 0.14], art.materials.darkWood, [x, 0.525, z]);
      box(group, 'stall-canopy-post', [0.12, 2.75, 0.12], art.materials.wood, [x, 1.375, z]);
    }
  }
  const leftCanopy = box(group, 'striped-canopy-left', [3.85, 0.1, 1.45], art.materials.awning, [0, 2.72, -0.53]);
  leftCanopy.rotation.x = -0.16;
  const rightCanopy = box(group, 'striped-canopy-right', [3.85, 0.1, 1.45], art.materials.awning, [0, 2.72, 0.53]);
  rightCanopy.rotation.x = 0.16;
  for (let index = 0; index < 10; index += 1) {
    box(group, 'canopy-valance', [0.37, 0.28, 0.06], index % 2 ? art.materials.fabricCream : art.materials.fabricRed, [-1.67 + index * 0.37, 2.42, 1.18]);
  }

  const crate = createCrate(art);
  crate.position.set(-1.05, 1.14, 0);
  crate.scale.setScalar(0.65);
  group.add(crate);
  const produceMaterials = [
    art.createMaterial({ color: 0xb85c38, roughness: 0.85 }),
    art.createMaterial({ color: 0x7d9b4c, roughness: 0.85 }),
    art.createMaterial({ color: 0x74506f, roughness: 0.85 })
  ];
  for (let index = 0; index < 9; index += 1) {
    sphere(group, 'market-produce', 0.11, produceMaterials[index % 3], [-1.28 + (index % 3) * 0.22, 1.62 + Math.floor(index / 3) * 0.08, -0.18 + (index % 2) * 0.2], 8, 6);
  }

  const scales = new THREE.Group();
  scales.name = 'merchant-scales';
  scales.position.set(0.75, 1.16, 0);
  group.add(scales);
  cylinder(scales, 'scales-base', 0.24, 0.28, 0.08, 12, art.materials.metal, [0, 0.04, 0]);
  cylinder(scales, 'scales-post', 0.035, 0.035, 0.75, 8, art.materials.gold, [0, 0.42, 0]);
  box(scales, 'scales-beam', [1.05, 0.05, 0.05], art.materials.gold, [0, 0.77, 0]);
  for (const side of [-1, 1]) {
    cylinder(scales, 'scales-chain', 0.012, 0.012, 0.38, 6, art.materials.metal, [side * 0.43, 0.57, 0]);
    cylinder(scales, 'scales-pan', 0.24, 0.18, 0.06, 12, art.materials.metal, [side * 0.43, 0.36, 0]);
  }
  const groundCrate = createCrate(art);
  groundCrate.position.set(1.85, 0, 0.25);
  group.add(groundCrate);
  const barrel = createBarrel(art);
  barrel.position.set(-1.95, 0, 0.2);
  barrel.scale.setScalar(0.8);
  group.add(barrel);
  group.userData.type = 'market-stall';
  return group;
}

export function createLantern(art, withLight = true) {
  const group = new THREE.Group();
  group.name = 'road-lantern';
  cylinder(group, 'lantern-foot', 0.28, 0.34, 0.18, 10, art.materials.stone, [0, 0.09, 0]);
  cylinder(group, 'lantern-post', 0.065, 0.09, 2.3, 8, art.materials.darkWood, [0, 1.24, 0]);
  box(group, 'lantern-arm', [0.72, 0.08, 0.08], art.materials.metal, [0.25, 2.36, 0]);
  const lamp = new THREE.Group();
  lamp.name = 'lantern-lamp';
  lamp.position.set(0.55, 2.03, 0);
  group.add(lamp);
  box(lamp, 'lantern-glass', [0.3, 0.44, 0.3], art.materials.lantern, [0, 0, 0]);
  for (const x of [-0.18, 0.18]) {
    for (const z of [-0.18, 0.18]) {
      box(lamp, 'lantern-cage', [0.035, 0.55, 0.035], art.materials.metal, [x, 0, z]);
    }
  }
  box(lamp, 'lantern-base', [0.46, 0.08, 0.46], art.materials.metal, [0, -0.3, 0]);
  addMesh(lamp, 'lantern-cap', new THREE.ConeGeometry(0.35, 0.25, 4), art.materials.metal, [0, 0.38, 0]).rotation.y = Math.PI / 4;
  if (withLight) {
    const light = new THREE.PointLight(0xffa34d, 2.6, 6, 2);
    light.name = 'lantern-light';
    lamp.add(light);
  }
  group.userData.type = 'lantern';
  return group;
}

export function createFence(length, art) {
  const group = new THREE.Group();
  group.name = 'wood-fence';
  const posts = Math.max(2, Math.ceil(length / 1.5) + 1);
  for (let index = 0; index < posts; index += 1) {
    const x = -length / 2 + index * length / (posts - 1);
    box(group, 'fence-post', [0.16, 1.15, 0.16], art.materials.darkWood, [x, 0.575, 0]);
    addMesh(group, 'fence-post-cap', new THREE.ConeGeometry(0.14, 0.18, 4), art.materials.darkWood, [x, 1.23, 0]).rotation.y = Math.PI / 4;
  }
  for (const y of [0.42, 0.86]) {
    box(group, 'fence-rail', [length, 0.12, 0.12], art.materials.wood, [0, y, 0]);
  }
  group.userData.type = 'fence';
  return group;
}

export function createBanner(art) {
  const group = new THREE.Group();
  group.name = 'village-banner';
  cylinder(group, 'banner-pole', 0.045, 0.065, 3.1, 8, art.materials.darkWood, [0, 1.55, 0]);
  sphere(group, 'banner-finial', 0.11, art.materials.gold, [0, 3.16, 0], 8, 6);
  box(group, 'banner-arm', [1.05, 0.07, 0.07], art.materials.gold, [0.42, 2.9, 0]);
  const cloth = addMesh(group, 'banner-cloth', new THREE.PlaneGeometry(0.85, 1.35, 1, 4), art.materials.banner, [0.47, 2.18, 0]);
  box(group, 'banner-top-trim', [0.9, 0.06, 0.04], art.materials.gold, [0.47, 2.84, 0.02]);
  const emblem = addMesh(group, 'banner-emblem', new THREE.OctahedronGeometry(0.18, 0), art.materials.gold, [0.47, 2.25, 0.04]);
  emblem.scale.y = 1.35;
  group.userData = { type: 'banner', cloth };
  return group;
}

export function createFurniture(variant, width, depth, art) {
  const group = new THREE.Group();
  group.name = `furniture-${variant}`;
  if (variant === 'table' || variant === 'counter') {
    const height = variant === 'counter' ? 1.1 : 1;
    box(group, 'furniture-top', [width, 0.18, depth], art.materials.wood, [0, height, 0]);
    for (const x of [-width / 2 + 0.25, width / 2 - 0.25]) {
      for (const z of [-depth / 2 + 0.25, depth / 2 - 0.25]) {
        box(group, 'furniture-leg', [0.18, height, 0.18], art.materials.darkWood, [x, height / 2, z]);
      }
    }
    if (variant === 'counter') {
      box(group, 'counter-front', [width - 0.3, 0.85, 0.15], art.materials.darkWood, [0, 0.55, depth / 2 - 0.1]);
    }
    return group;
  }
  if (variant === 'shelf') {
    const shelfDepth = Math.max(0.65, depth * 0.45);
    box(group, 'shelf-back', [width, 2.3, 0.18], art.materials.darkWood, [0, 1.15, -shelfDepth / 2]);
    for (const y of [0.15, 0.85, 1.55, 2.25]) {
      box(group, 'shelf-board', [width, 0.14, shelfDepth], art.materials.wood, [0, y, 0]);
    }
    for (const x of [-width / 2 + 0.12, width / 2 - 0.12]) {
      box(group, 'shelf-side', [0.18, 2.3, shelfDepth], art.materials.darkWood, [x, 1.15, 0]);
    }
    const bookMaterials = [art.materials.fabricRed, art.materials.fabricBlue, art.materials.fabricGreen, art.materials.fabricOchre];
    for (let index = 0; index < Math.max(3, Math.floor(width * 1.5)); index += 1) {
      const bookWidth = 0.18 + (index % 3) * 0.05;
      box(group, 'shelf-book', [bookWidth, 0.48 + (index % 2) * 0.12, 0.32], bookMaterials[index % 4], [-width / 2 + 0.45 + index * 0.55, 1.12, 0.05]);
    }
    return group;
  }
  if (variant === 'fireplace') {
    const hearthDepth = Math.max(0.9, depth * 0.55);
    box(group, 'fireplace-stone', [width, 1.9, hearthDepth], art.materials.stone, [0, 0.95, 0]);
    box(group, 'fireplace-opening', [width * 0.58, 0.85, 0.12], art.materials.eye, [0, 0.62, hearthDepth / 2 + 0.07]);
    const flame = addMesh(group, 'fireplace-flame', new THREE.ConeGeometry(width * 0.18, 0.75, 7), art.materials.lantern, [0, 0.65, hearthDepth / 2 + 0.18]);
    flame.castShadow = false;
    box(group, 'fireplace-mantel', [width + 0.3, 0.18, hearthDepth + 0.3], art.materials.darkWood, [0, 1.95, 0]);
    const light = new THREE.PointLight(0xff8a32, 5, 8, 2);
    light.name = 'fireplace-light';
    light.position.set(0, 1.25, hearthDepth / 2 + 0.8);
    group.add(light);
    return group;
  }
  box(group, 'bed-base', [width, 0.45, depth], art.materials.darkWood, [0, 0.3, 0]);
  box(group, 'bed-mattress', [width - 0.2, 0.28, depth - 0.2], art.materials.fabricCream, [0, 0.65, 0]);
  box(group, 'bed-pillow', [Math.min(1.1, width * 0.35), 0.18, depth - 0.45], art.materials.fabricCream, [-width / 2 + 0.65, 0.88, 0]);
  return group;
}

export function createCaveWall(width, depth, art, variant = 0) {
  const group = new THREE.Group();
  group.name = 'cave-wall';
  box(group, 'cave-wall-core', [width, 3.5, depth], art.materials.caveStone, [0, 1.75, 0]);
  const rocks = Math.max(1, Math.ceil(width / 3));
  for (let index = 0; index < rocks; index += 1) {
    const rock = addMesh(group, 'cave-rock', new THREE.DodecahedronGeometry(1, 0), art.materials.caveStone, [-width / 2 + (index + 0.5) * width / rocks, 3.1 + (index % 2) * 0.35, (index % 2 ? 1 : -1) * depth * 0.18]);
    rock.scale.set(width / rocks * 0.72, 0.85 + ((index + variant) % 3) * 0.18, depth * 0.72);
    rock.rotation.set(index * 0.37, variant * 0.41 + index, index * 0.19);
  }
  return group;
}

export function createDoorway(art, { cave = false, frame = false } = {}) {
  const group = new THREE.Group();
  group.name = cave ? 'cave-entrance' : 'door-marker';
  if (cave) {
    box(group, 'cave-darkness', [2.1, 2.35, 0.3], art.materials.eye, [0, 1.18, -0.25]);
    for (const [x, y, scale] of [[-1.15, 0.85, 1.15], [1.15, 0.85, 1.15], [0, 2.15, 1.3]]) {
      const rock = addMesh(group, 'entrance-rock', new THREE.DodecahedronGeometry(1, 0), art.materials.caveStone, [x, y, 0]);
      rock.scale.setScalar(scale);
    }
    const light = new THREE.PointLight(0x9b8ac4, 2, 6, 2);
    light.position.set(0, 1.5, 1.2);
    group.add(light);
    return group;
  }
  box(group, 'door-mat', [1.5, 0.06, 0.9], art.materials.fabricOchre, [0, 0.03, 0]);
  const ring = addMesh(group, 'door-marker-ring', new THREE.TorusGeometry(0.55, 0.035, 6, 24), art.materials.gold, [0, 0.08, 0]);
  ring.rotation.x = Math.PI / 2;
  if (frame) {
    for (const side of [-1, 1]) {
      box(group, 'exit-frame-post', [0.18, 2.5, 0.2], art.materials.darkWood, [side * 0.82, 1.25, 0]);
    }
    box(group, 'exit-frame-top', [1.85, 0.2, 0.22], art.materials.darkWood, [0, 2.5, 0]);
  }
  return group;
}

const NPC_STYLES = {
  maelis: { shirt: 'fabricGreen', pants: 'fabricBrown', hair: 'hairAuburn', phase: 0.4 },
  brann: { shirt: 'fabricBlue', pants: 'fabricBrown', hair: 'hairBrown', phase: 2.1 },
  lyra: { shirt: 'fabricPurple', pants: 'fabricPurple', hair: 'hairDark', phase: 4.2 },
  guardian: { shirt: 'guardianStone', pants: 'guardianStone', hair: 'guardianStone', phase: 1.2 }
};

function createLeg(model, art, style, side, guardian) {
  const pivot = new THREE.Group();
  pivot.name = side < 0 ? 'left-leg-pivot' : 'right-leg-pivot';
  pivot.position.set(side * 0.18, 0.92, 0);
  model.add(pivot);
  const legMaterial = art.materials[style.pants];
  cylinder(pivot, 'upper-leg', 0.11, 0.13, 0.48, 7, legMaterial, [0, -0.24, 0]);
  const knee = new THREE.Group();
  knee.name = 'knee-pivot';
  knee.position.y = -0.48;
  pivot.add(knee);
  cylinder(knee, 'lower-leg', 0.09, 0.11, 0.38, 7, guardian ? legMaterial : art.materials.leather, [0, -0.19, 0]);
  box(knee, 'boot', [0.24, 0.18, 0.38], guardian ? legMaterial : art.materials.leather, [0, -0.35, 0.07]);
  return { pivot, knee, side };
}

function createArm(torso, art, style, side, guardian) {
  const pivot = new THREE.Group();
  pivot.name = side < 0 ? 'left-arm-pivot' : 'right-arm-pivot';
  pivot.position.set(side * 0.43, 0.63, 0);
  pivot.rotation.z = side * 0.08;
  torso.add(pivot);
  const sleeveMaterial = art.materials[style.shirt];
  cylinder(pivot, 'upper-arm', 0.09, 0.11, 0.46, 7, sleeveMaterial, [0, -0.23, 0]);
  const elbow = new THREE.Group();
  elbow.name = 'elbow-pivot';
  elbow.position.y = -0.46;
  pivot.add(elbow);
  cylinder(elbow, 'forearm', 0.075, 0.09, 0.4, 7, guardian ? sleeveMaterial : art.materials.skin, [0, -0.2, 0]);
  const hand = sphere(elbow, 'hand', 0.1, guardian ? sleeveMaterial : art.materials.skin, [0, -0.45, 0], 10, 8);
  return { pivot, elbow, hand, side, baseZ: side * 0.08, baseX: 0 };
}

function createHead(torso, art, style, id, guardian) {
  const head = new THREE.Group();
  head.name = 'head-pivot';
  head.position.y = 0.82;
  torso.add(head);
  const skin = guardian ? art.materials.guardianStone : art.materials.skin;
  cylinder(head, 'neck', 0.11, 0.12, 0.18, 8, skin, [0, 0.05, 0]);
  sphere(head, 'face', 0.28, skin, [0, 0.28, 0], 16, 12);
  const nose = sphere(head, 'nose', 0.055, skin, [0, 0.26, 0.275], 8, 6);
  nose.scale.z = 1.35;
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = sphere(head, side < 0 ? 'eye-left' : 'eye-right', 0.026, guardian ? art.materials.magic : art.materials.eye, [side * 0.09, 0.33, 0.255], 8, 6);
    eye.castShadow = false;
    eyes.push(eye);
    box(head, 'eyebrow', [0.09, 0.018, 0.02], guardian ? skin : art.materials.hairBrown, [side * 0.09, 0.39, 0.26]);
  }
  box(head, 'mouth', [0.11, 0.018, 0.018], guardian ? skin : art.materials.skinShadow, [0, 0.16, 0.27]);
  addMesh(head, 'hair-cap', new THREE.SphereGeometry(0.295, 12, 8, 0, Math.PI * 2, 0, Math.PI / 3), art.materials[style.hair], [0, 0.28, 0]);

  if (id === 'maelis') {
    for (let index = 0; index < 4; index += 1) {
      sphere(head, 'hair-braid', 0.085 - index * 0.008, art.materials.hairAuburn, [0.18, 0.12 - index * 0.12, -0.18], 8, 6);
    }
  }
  if (id === 'brann') {
    const beard = sphere(head, 'beard', 0.18, art.materials.hairBrown, [0, 0.07, 0.18], 10, 8);
    beard.scale.set(1, 1.35, 0.55);
    box(head, 'mustache-left', [0.11, 0.025, 0.025], art.materials.hairBrown, [-0.05, 0.19, 0.28]).rotation.z = -0.18;
    box(head, 'mustache-right', [0.11, 0.025, 0.025], art.materials.hairBrown, [0.05, 0.19, 0.28]).rotation.z = 0.18;
  }
  if (id === 'lyra') {
    for (const side of [-1, 1]) {
      const hair = sphere(head, 'hair-side', 0.13, art.materials.hairDark, [side * 0.23, 0.2, -0.03], 10, 8);
      hair.scale.y = 1.8;
      sphere(head, 'earring', 0.035, art.materials.gold, [side * 0.27, 0.18, 0.04], 8, 6);
    }
  }
  return { head, eyes };
}

function addNpcAccessories(torso, art, id, arms) {
  if (id === 'maelis') {
    box(torso, 'herbalist-satchel', [0.38, 0.42, 0.2], art.materials.leather, [-0.43, 0.12, 0]);
    beamBetween(torso, 'satchel-strap', [-0.28, 0.72, 0.3], [0.28, 0.12, 0.34], 0.055, art.materials.leather);
    box(torso, 'herbalist-apron', [0.48, 0.55, 0.055], art.materials.fabricCream, [0, 0.22, 0.37]);
    for (let index = 0; index < 3; index += 1) {
      const herb = addMesh(torso, 'herb-bundle', new THREE.ConeGeometry(0.07, 0.38, 5), art.materials.leafLight, [0.38 + index * 0.07, 0.18, 0.18]);
      herb.rotation.z = -0.25 + index * 0.2;
    }
  }
  if (id === 'brann') {
    box(torso, 'carpenter-apron', [0.58, 0.68, 0.06], art.materials.apron, [0, 0.2, 0.37]);
    const hammer = new THREE.Group();
    hammer.name = 'carpenter-hammer';
    hammer.position.set(0.48, 0.12, 0.08);
    hammer.rotation.z = -0.25;
    torso.add(hammer);
    cylinder(hammer, 'hammer-handle', 0.035, 0.035, 0.55, 8, art.materials.wood, [0, 0, 0]);
    box(hammer, 'hammer-head', [0.32, 0.13, 0.14], art.materials.metal, [0, 0.29, 0]);
    box(torso, 'carpenter-pencil', [0.025, 0.28, 0.025], art.materials.gold, [-0.2, 0.42, 0.41]).rotation.z = 0.2;
  }
  if (id === 'lyra') {
    sphere(torso, 'merchant-coin-pouch', 0.17, art.materials.leather, [0.4, 0.1, 0.13], 10, 8).scale.set(1, 1.2, 0.65);
    sphere(torso, 'pouch-clasp', 0.045, art.materials.gold, [0.4, 0.22, 0.22], 8, 6);
    const scarf = addMesh(torso, 'merchant-scarf', new THREE.TorusGeometry(0.2, 0.055, 7, 18), art.materials.fabricOchre, [0, 0.76, 0]);
    scarf.rotation.x = Math.PI / 2;
    const book = new THREE.Group();
    book.name = 'merchant-ledger';
    book.position.set(0, -0.48, 0.1);
    arms.find((arm) => arm.side < 0).elbow.add(book);
    box(book, 'ledger-cover', [0.3, 0.38, 0.08], art.materials.fabricRed, [0, 0, 0]);
    box(book, 'ledger-pages', [0.25, 0.33, 0.085], art.materials.fabricCream, [0, 0, 0.02]);
    arms.find((arm) => arm.side < 0).baseX = -0.42;
    arms.find((arm) => arm.side < 0).elbow.rotation.x = -0.55;
  }
}

export function createHumanoid(art, options = {}) {
  const id = options.id ?? 'guardian';
  const style = NPC_STYLES[id] ?? NPC_STYLES.guardian;
  const guardian = id === 'guardian';
  const root = new THREE.Group();
  root.name = `${guardian ? 'enemy' : 'npc'}-${id}`;
  const model = new THREE.Group();
  model.name = 'articulated-model';
  root.add(model);

  const legs = [-1, 1].map((side) => createLeg(model, art, style, side, guardian));
  const torso = new THREE.Group();
  torso.name = 'torso-pivot';
  torso.position.y = 0.92;
  model.add(torso);
  cylinder(torso, 'textured-tunic', 0.34, 0.44, 0.82, 8, art.materials[style.shirt], [0, 0.43, 0]);
  cylinder(torso, 'tunic-skirt', 0.44, 0.5, 0.35, 8, art.materials[style.shirt], [0, 0.05, 0]);
  cylinder(torso, 'belt', 0.455, 0.455, 0.12, 8, art.materials.leather, [0, 0.18, 0]);
  box(torso, 'belt-buckle', [0.14, 0.12, 0.06], art.materials.gold, [0, 0.18, 0.43]);

  const arms = [-1, 1].map((side) => createArm(torso, art, style, side, guardian));
  const { head, eyes } = createHead(torso, art, style, id, guardian);
  if (guardian) {
    for (const side of [-1, 1]) {
      const shoulder = sphere(torso, 'stone-shoulder', 0.24, art.materials.guardianStone, [side * 0.43, 0.65, 0], 8, 6);
      shoulder.scale.set(1.2, 0.75, 1);
    }
    box(torso, 'guardian-chest-rune', [0.18, 0.28, 0.04], art.materials.magic, [0, 0.43, 0.38]).rotation.z = Math.PI / 4;
  } else {
    addNpcAccessories(torso, art, id, arms);
  }

  const scale = options.scale ?? 1;
  model.scale.setScalar(scale);
  const rig = {
    root,
    model,
    torso,
    torsoBaseY: 0.92,
    head,
    eyes,
    arms,
    legs,
    phase: style.phase,
    id
  };
  root.userData = { type: guardian ? 'enemy' : 'npc', id, rig, model };
  animateHumanoid(rig, 0);
  return root;
}

export function animateHumanoid(rig, time) {
  const seconds = time / 1000;
  const phase = rig.phase;
  const breath = Math.sin(seconds * 1.7 + phase);
  rig.torso.position.y = rig.torsoBaseY + breath * 0.012;
  rig.torso.rotation.z = Math.sin(seconds * 0.55 + phase) * 0.012;
  rig.head.rotation.y = Math.sin(seconds * 0.45 + phase) * 0.14;
  rig.head.rotation.x = Math.sin(seconds * 0.7 + phase) * 0.025;
  rig.arms.forEach((arm) => {
    arm.pivot.rotation.x = arm.baseX + Math.sin(seconds * 1.15 + phase + arm.side) * 0.035;
    arm.pivot.rotation.z = arm.baseZ + Math.sin(seconds * 0.8 + phase + arm.side) * 0.012;
  });
  rig.legs.forEach((leg) => {
    leg.pivot.rotation.z = Math.sin(seconds * 0.55 + phase) * 0.008 * leg.side;
  });
  const blink = (seconds + phase) % 4.7;
  const eyeScale = blink > 4.58 ? 0.12 : 1;
  rig.eyes.forEach((eye) => {
    eye.scale.y = eyeScale;
  });
}
