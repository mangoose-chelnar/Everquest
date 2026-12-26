import * as THREE from 'three';

function createRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function paintPlaster(context, width, height, random) {
  context.fillStyle = '#d8c8a7';
  context.fillRect(0, 0, width, height);
  for (let index = 0; index < 1800; index += 1) {
    const light = random() > 0.48;
    context.fillStyle = light ? 'rgba(255,250,225,0.10)' : 'rgba(75,54,35,0.07)';
    const size = 1 + random() * 2;
    context.fillRect(random() * width, random() * height, size, size);
  }
  context.strokeStyle = 'rgba(91,69,45,0.16)';
  context.lineWidth = 1;
  for (let index = 0; index < 9; index += 1) {
    const x = random() * width;
    const y = random() * height;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + random() * 12 - 6, y + 5 + random() * 8);
    context.lineTo(x + random() * 16 - 8, y + 12 + random() * 12);
    context.stroke();
  }
}

function paintStone(context, width, height, random) {
  context.fillStyle = '#504e49';
  context.fillRect(0, 0, width, height);
  const rows = 6;
  const columns = 4;
  const cellWidth = width / columns;
  const cellHeight = height / rows;
  for (let row = 0; row < rows; row += 1) {
    const offset = row % 2 ? -cellWidth / 2 : 0;
    for (let column = -1; column <= columns; column += 1) {
      const shade = Math.floor(116 + random() * 42);
      const x = column * cellWidth + offset;
      const y = row * cellHeight;
      context.fillStyle = `rgb(${shade + 8},${shade + 5},${shade})`;
      context.fillRect(x + 2, y + 2, cellWidth - 4, cellHeight - 4);
      context.fillStyle = 'rgba(255,246,220,0.13)';
      context.fillRect(x + 4, y + 4, cellWidth - 8, 2);
      context.fillStyle = 'rgba(35,31,28,0.16)';
      context.fillRect(x + 4, y + cellHeight - 6, cellWidth - 8, 3);
    }
  }
}

function paintWood(context, width, height, random) {
  context.fillStyle = '#6f472b';
  context.fillRect(0, 0, width, height);
  const planks = 8;
  const plankWidth = width / planks;
  for (let plank = 0; plank < planks; plank += 1) {
    const red = Math.floor(100 + random() * 35);
    context.fillStyle = `rgb(${red + 15},${red - 15},${Math.max(35, red - 45)})`;
    context.fillRect(plank * plankWidth + 1, 0, plankWidth - 2, height);
    context.fillStyle = 'rgba(38,20,12,0.42)';
    context.fillRect(plank * plankWidth, 0, 2, height);
    context.fillStyle = 'rgba(255,220,165,0.10)';
    context.fillRect(plank * plankWidth + 3, 0, 1, height);
  }
  for (let index = 0; index < 42; index += 1) {
    const x = random() * width;
    const y = random() * height;
    context.strokeStyle = random() > 0.5 ? 'rgba(45,23,13,0.25)' : 'rgba(245,205,145,0.13)';
    context.lineWidth = 0.6 + random();
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + random() * 8 - 4, y + 12, x + random() * 6 - 3, y + 28 + random() * 30);
    context.stroke();
  }
  for (let index = 0; index < 7; index += 1) {
    const x = random() * width;
    const y = random() * height;
    context.strokeStyle = 'rgba(42,22,14,0.38)';
    context.beginPath();
    context.ellipse(x, y, 3 + random() * 4, 7 + random() * 8, 0, 0, Math.PI * 2);
    context.stroke();
  }
}

function paintRoof(context, width, height, random) {
  context.fillStyle = '#512a25';
  context.fillRect(0, 0, width, height);
  const rows = 8;
  const columns = 8;
  const tileWidth = width / columns;
  const tileHeight = height / rows;
  for (let row = 0; row < rows; row += 1) {
    const offset = row % 2 ? -tileWidth / 2 : 0;
    for (let column = -1; column <= columns; column += 1) {
      const red = Math.floor(125 + random() * 45);
      const x = column * tileWidth + offset;
      const y = row * tileHeight;
      context.fillStyle = `rgb(${red + 25},${Math.floor(red * 0.48)},${Math.floor(red * 0.35)})`;
      context.fillRect(x + 1, y + 1, tileWidth - 2, tileHeight - 2);
      context.fillStyle = 'rgba(255,190,135,0.18)';
      context.fillRect(x + 3, y + 2, tileWidth - 6, 2);
      context.fillStyle = 'rgba(48,20,18,0.38)';
      context.fillRect(x + 1, y + tileHeight - 4, tileWidth - 2, 3);
    }
  }
}

function paintFabric(context, width, height, random) {
  context.fillStyle = '#d7d7d7';
  context.fillRect(0, 0, width, height);
  for (let position = 0; position < width; position += 3) {
    context.fillStyle = position % 2 ? 'rgba(255,255,255,0.20)' : 'rgba(40,40,40,0.10)';
    context.fillRect(position, 0, 1, height);
    context.fillRect(0, position, width, 1);
  }
  for (let index = 0; index < 500; index += 1) {
    context.fillStyle = random() > 0.5 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.06)';
    context.fillRect(random() * width, random() * height, 1, 1);
  }
}

function paintPavers(context, width, height, random) {
  context.fillStyle = '#45443f';
  context.fillRect(0, 0, width, height);
  const rows = 8;
  const columns = 8;
  const cellWidth = width / columns;
  const cellHeight = height / rows;
  for (let row = 0; row < rows; row += 1) {
    const offset = row % 2 ? -cellWidth / 2 : 0;
    for (let column = -1; column <= columns; column += 1) {
      const x = column * cellWidth + offset;
      const y = row * cellHeight;
      const insetX = 2 + random() * 2;
      const insetY = 2 + random() * 2;
      const left = x + insetX;
      const right = x + cellWidth - insetX;
      const top = y + insetY;
      const bottom = y + cellHeight - insetY;
      const shade = Math.floor(105 + random() * 45);
      context.fillStyle = `rgb(${shade + 7},${shade + 4},${shade - 3})`;
      context.beginPath();
      context.moveTo(left + 3, top);
      context.lineTo(right - 3, top + random() * 2);
      context.lineTo(right, top + 4);
      context.lineTo(right - random() * 2, bottom - 3);
      context.lineTo(right - 4, bottom);
      context.lineTo(left + 3, bottom - random() * 2);
      context.lineTo(left, bottom - 4);
      context.lineTo(left + random() * 2, top + 4);
      context.closePath();
      context.fill();
      context.strokeStyle = 'rgba(235,220,190,0.13)';
      context.lineWidth = 1;
      context.stroke();
    }
  }
}

function paintGrass(context, width, height, random) {
  context.fillStyle = '#66704a';
  context.fillRect(0, 0, width, height);
  for (let index = 0; index < 1700; index += 1) {
    const green = Math.floor(65 + random() * 55);
    context.fillStyle = `rgba(${Math.floor(green * 0.8)},${green + 25},${Math.floor(green * 0.55)},0.34)`;
    context.fillRect(random() * width, random() * height, 1 + random() * 2, 1 + random() * 3);
  }
  context.lineWidth = 1;
  for (let index = 0; index < 240; index += 1) {
    const x = random() * width;
    const y = random() * height;
    context.strokeStyle = random() > 0.5 ? 'rgba(185,190,115,0.20)' : 'rgba(28,55,32,0.25)';
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + random() * 4 - 2, y - 3 - random() * 5);
    context.stroke();
  }
}

function paintAwning(context, width, height) {
  const stripeWidth = width / 8;
  for (let stripe = 0; stripe < 8; stripe += 1) {
    context.fillStyle = stripe % 2 ? '#e2d3ae' : '#873f49';
    context.fillRect(stripe * stripeWidth, 0, stripeWidth, height);
  }
  for (let position = 0; position < width; position += 4) {
    context.fillStyle = 'rgba(255,255,255,0.10)';
    context.fillRect(position, 0, 1, height);
    context.fillRect(0, position, width, 1);
  }
  context.fillStyle = 'rgba(42,20,25,0.15)';
  context.fillRect(0, height - 5, width, 5);
}

export function createArtLibrary() {
  const textures = {};
  const materials = {};
  const ownedTextures = new Set();
  const ownedMaterials = new Set();

  const trackTexture = (texture) => {
    ownedTextures.add(texture);
    return texture;
  };
  const trackMaterial = (material) => {
    ownedMaterials.add(material);
    return material;
  };
  const createMaterial = (options) => trackMaterial(new THREE.MeshStandardMaterial(options));
  const registerTexture = (name, painter, seed = 1) => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    painter(context, canvas.width, canvas.height, createRandom(seed));
    const texture = trackTexture(new THREE.CanvasTexture(canvas));
    texture.name = name;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    textures[name] = texture;
  };
  const cloneTexture = (name, repeatX = 1, repeatY = 1) => {
    const texture = trackTexture(textures[name].clone());
    texture.name = `${name}-copy`;
    texture.repeat.set(repeatX, repeatY);
    texture.needsUpdate = true;
    return texture;
  };
  const texturedMaterial = (name, textureName, color, repeatX = 1, repeatY = 1, options = {}) => {
    const material = createMaterial({
      color,
      map: cloneTexture(textureName, repeatX, repeatY),
      roughness: 0.9,
      ...options
    });
    material.name = name;
    materials[name] = material;
    return material;
  };

  registerTexture('plaster', paintPlaster, 11);
  registerTexture('stone', paintStone, 23);
  registerTexture('wood', paintWood, 37);
  registerTexture('roof', paintRoof, 41);
  registerTexture('fabric', paintFabric, 53);
  registerTexture('pavers', paintPavers, 67);
  registerTexture('grass', paintGrass, 71);
  registerTexture('awning', paintAwning, 83);

  texturedMaterial('plaster', 'plaster', 0xffffff, 2, 1);
  texturedMaterial('plasterDouble', 'plaster', 0xffffff, 2, 1, { side: THREE.DoubleSide });
  texturedMaterial('stone', 'stone', 0xffffff, 2, 2);
  texturedMaterial('caveStone', 'stone', 0x6a6478, 2, 2);
  texturedMaterial('guardianStone', 'stone', 0x8d8996, 1, 2);
  texturedMaterial('wood', 'wood', 0xffffff, 1, 2);
  texturedMaterial('darkWood', 'wood', 0x5c4638, 1, 2);
  texturedMaterial('roof', 'roof', 0xffffff, 3, 2);
  texturedMaterial('pavers', 'pavers', 0xffffff, 2, 2);
  texturedMaterial('awning', 'awning', 0xffffff, 2, 1, { side: THREE.DoubleSide });
  texturedMaterial('fabricGreen', 'fabric', 0x5f8f72, 1, 2);
  texturedMaterial('fabricBrown', 'fabric', 0x8a5a3c, 1, 2);
  texturedMaterial('fabricPurple', 'fabric', 0x76558e, 1, 2);
  texturedMaterial('fabricCream', 'fabric', 0xd8c9a8, 1, 2);
  texturedMaterial('fabricOchre', 'fabric', 0xc28b45, 1, 2);
  texturedMaterial('fabricBlue', 'fabric', 0x4f6f78, 1, 2);
  texturedMaterial('fabricRed', 'fabric', 0x8f3f46, 1, 2);
  texturedMaterial('banner', 'fabric', 0x66507e, 1, 1, { side: THREE.DoubleSide });
  texturedMaterial('trunk', 'wood', 0x65503a, 1, 2);

  materials.skin = createMaterial({ color: 0xe0b892, roughness: 0.92 });
  materials.skinShadow = createMaterial({ color: 0xa87560, roughness: 0.95 });
  materials.hairBrown = createMaterial({ color: 0x4a3328, roughness: 1 });
  materials.hairAuburn = createMaterial({ color: 0x7b4530, roughness: 1 });
  materials.hairDark = createMaterial({ color: 0x28262b, roughness: 1 });
  materials.leather = createMaterial({ color: 0x4d3428, roughness: 0.96 });
  materials.apron = createMaterial({ color: 0x8a7354, roughness: 1 });
  materials.metal = createMaterial({ color: 0x65706d, metalness: 0.65, roughness: 0.38 });
  materials.gold = createMaterial({ color: 0xc59a45, metalness: 0.55, roughness: 0.35 });
  materials.eye = createMaterial({ color: 0x211c19, roughness: 0.8 });
  materials.window = createMaterial({ color: 0xffc56b, emissive: 0xff8a32, emissiveIntensity: 1.8, roughness: 0.35 });
  materials.lantern = createMaterial({ color: 0xffd78a, emissive: 0xff8a32, emissiveIntensity: 2.4, roughness: 0.3 });
  materials.water = createMaterial({ color: 0x2b7282, metalness: 0.1, roughness: 0.25, transparent: true, opacity: 0.82 });
  materials.leaf = createMaterial({ color: 0x245c40, roughness: 1 });
  materials.leafLight = createMaterial({ color: 0x4f8b5f, roughness: 1 });
  materials.magic = createMaterial({ color: 0x9bd7d2, emissive: 0x5ca8a8, emissiveIntensity: 0.8, transparent: true, opacity: 0.72 });

  return {
    textures,
    materials,
    cloneTexture,
    createMaterial,
    trackMaterial,
    trackTexture,
    dispose() {
      ownedMaterials.forEach((material) => material.dispose());
      ownedTextures.forEach((texture) => texture.dispose());
      ownedMaterials.clear();
      ownedTextures.clear();
    }
  };
}
