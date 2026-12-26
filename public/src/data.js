export const GAME_VERSION = 3;
export const TRAVEL_COST = 4;
export const COMBAT_ENTRY_COST = 5;
export const INN_COST = 8;

export const CLASSES = {
  guardian: {
    name: 'Gardien',
    icon: '🛡️',
    color: '#d8b76e',
    description: 'Un protecteur endurant qui encaisse les coups et contrôle le combat.',
    maxHealth: 120,
    maxEnergy: 90,
    attack: 13,
    defense: 8,
    weapon: 'rustyBlade',
    armor: 'travelCoat',
    guardFactor: 0.25,
    criticalChance: 0,
    potionBonus: 0,
    passive: 'Garde renforcée : les dégâts bloqués sont réduits de 75 %.',
    skill: {
      id: 'bulwark',
      name: 'Posture de fer',
      icon: '🛡️',
      cost: 15,
      type: 'guard',
      power: 10,
      description: 'Récupère 10 PV et prépare une garde renforcée.'
    }
  },
  ranger: {
    name: 'Rôdeur',
    icon: '🏹',
    color: '#78b895',
    description: 'Un chasseur mobile qui privilégie la précision et les frappes rapides.',
    maxHealth: 90,
    maxEnergy: 115,
    attack: 16,
    defense: 4,
    weapon: 'huntersBow',
    armor: 'travelCoat',
    guardFactor: 0.5,
    criticalChance: 0.2,
    potionBonus: 0,
    passive: '20 % de chances d’infliger un coup critique double.',
    skill: {
      id: 'precision',
      name: 'Tir précis',
      icon: '🎯',
      cost: 12,
      type: 'damage',
      power: 12,
      description: 'Attaque puissante ignorant la moitié de la défense ennemie.'
    }
  },
  mystic: {
    name: 'Mystique',
    icon: '🔮',
    color: '#b99ade',
    description: 'Un guérisseur fragile mais polyvalent, capable de restaurer ses forces.',
    maxHealth: 85,
    maxEnergy: 130,
    attack: 15,
    defense: 3,
    weapon: 'sageStaff',
    armor: 'travelCoat',
    guardFactor: 0.5,
    criticalChance: 0,
    potionBonus: 20,
    passive: 'Les potions restaurent 20 PV supplémentaires.',
    skill: {
      id: 'mend',
      name: 'Onde de soin',
      icon: '✨',
      cost: 18,
      type: 'heal',
      power: 35,
      description: 'Récupère 35 PV pendant le combat.'
    }
  }
};

export const LOCATIONS = {
  village: {
    name: 'Brumeval',
    icon: '🏘️',
    danger: 'Sanctuaire',
    scene: 'village',
    description: 'Un village de pierre blonde blotti dans le val. Sa cloche d’aube, silencieuse depuis une lune, veille sur les toits.'
  },
  forest: {
    name: 'Brumebois',
    icon: '🌲',
    danger: 'Danger modéré',
    scene: 'forest',
    description: 'Des arbres anciens retiennent une brume argentée. Des crocs marquent les sentiers et quelque chose observe entre les fougères.'
  },
  lake: {
    name: 'Lac Mirassin',
    icon: '💧',
    danger: 'Danger modéré',
    scene: 'lake',
    description: 'Une eau calme reflète deux lunes certaines nuits. Les herbes de lune y poussent près des roseaux chantants.'
  },
  ruins: {
    name: 'Ruines d’Aeldor',
    icon: '🏛️',
    danger: 'Danger élevé',
    scene: 'ruins',
    description: 'Les colonnes d’une cité oubliée percent la colline. Un gardien de pierre bloque encore le sanctuaire intérieur.'
  },
  home: {
    name: 'Votre refuge',
    icon: '🏡',
    danger: 'Sanctuaire',
    scene: 'home',
    requiresHousing: true,
    description: 'Votre propre toit dans le val. Un endroit pour récupérer, cultiver vos simples et recevoir vos compagnons.'
  }
};

export const NPCS = {
  maelis: {
    name: 'Maelis',
    icon: '🌿',
    role: 'Herboriste et gardienne des récits',
    location: 'village'
  },
  brann: {
    name: 'Brann',
    icon: '🪓',
    role: 'Charpentier du val',
    location: 'village'
  },
  lyra: {
    name: 'Lyra',
    icon: '⚖️',
    role: 'Marchande itinérante',
    location: 'village'
  }
};

export const ITEMS = {
  potion: {
    name: 'Potion de sève',
    icon: '🧪',
    type: 'consumable',
    heal: 45,
    price: 18,
    sellPrice: 7,
    description: 'Rend jusqu’à 45 points de vie.'
  },
  moonHerb: {
    name: 'Herbe de lune',
    icon: '🌙',
    type: 'quest',
    price: 0,
    sellPrice: 0,
    description: 'Une simple argentée recherchée par Maelis.'
  },
  wolfFang: {
    name: 'Croc de loup',
    icon: '🦷',
    type: 'loot',
    price: 0,
    sellPrice: 7,
    description: 'Une preuve du passage de la meute de Brumebois.'
  },
  ancientWood: {
    name: 'Bois de brume',
    icon: '🪵',
    type: 'resource',
    price: 0,
    sellPrice: 5,
    description: 'Un bois résineux que les artisans apprécient.'
  },
  dawnShard: {
    name: 'Éclat d’aube',
    icon: '✨',
    type: 'quest',
    price: 0,
    sellPrice: 0,
    description: 'Un fragment lumineux capable de réveiller la cloche du village.'
  },
  rustyBlade: {
    name: 'Lame rouillée',
    icon: '🗡️',
    type: 'weapon',
    attack: 0,
    price: 0,
    sellPrice: 3,
    description: 'Une vieille lame, mais elle a déjà survécu à son propriétaire.'
  },
  huntersBow: {
    name: 'Arc du rôdeur',
    icon: '🏹',
    type: 'weapon',
    attack: 3,
    price: 0,
    sellPrice: 12,
    description: 'Un arc souple issu de la formation des rôdeurs. Attaque +3.'
  },
  sageStaff: {
    name: 'Bâton des brumes',
    icon: '🪄',
    type: 'weapon',
    attack: 2,
    price: 0,
    sellPrice: 12,
    description: 'Un bâton imprégné de magie ancienne. Attaque +2.'
  },
  travelCoat: {
    name: 'Veste de voyage',
    icon: '🧥',
    type: 'armor',
    defense: 0,
    price: 0,
    sellPrice: 3,
    description: 'Une veste renforcée adaptée aux chemins du val.'
  },
  mistBlade: {
    name: 'Lame de brume',
    icon: '⚔️',
    type: 'weapon',
    attack: 5,
    price: 65,
    sellPrice: 28,
    description: 'Une lame légère qui augmente l’attaque de 5.'
  },
  leatherArmor: {
    name: 'Cuirasse de cuir',
    icon: '🛡️',
    type: 'armor',
    defense: 3,
    price: 55,
    sellPrice: 24,
    description: 'Une armure souple qui augmente la défense de 3.'
  },
  guardianArmor: {
    name: 'Plaque du gardien',
    icon: '🪖',
    type: 'armor',
    defense: 5,
    price: 0,
    sellPrice: 45,
    description: 'Une plaque de pierre et de métal. Défense +5.'
  }
};

export const SHOP_STOCK = ['potion', 'mistBlade', 'leatherArmor'];

export const ENEMIES = {
  wolf: {
    name: 'Loup des brumes',
    icon: '🐺',
    location: 'forest',
    level: 1,
    health: 42,
    attack: 10,
    defense: 2,
    xp: 25,
    gold: 12,
    drops: { wolfFang: 1 }
  },
  boar: {
    name: 'Sanglier des ronces',
    icon: '🐗',
    location: 'forest',
    level: 2,
    health: 60,
    attack: 13,
    defense: 3,
    xp: 35,
    gold: 18,
    drops: { ancientWood: 2 }
  },
  spirit: {
    name: 'Esprit des roseaux',
    icon: '👻',
    location: 'lake',
    level: 2,
    health: 55,
    attack: 12,
    defense: 3,
    xp: 30,
    gold: 15,
    drops: { moonHerb: 1 }
  },
  guardian: {
    name: 'Gardien d’Aeldor',
    icon: '🗿',
    location: 'ruins',
    level: 3,
    health: 95,
    attack: 17,
    defense: 5,
    xp: 80,
    gold: 60,
    drops: { dawnShard: 1, guardianArmor: 1 }
  }
};

export const RESOURCES = {
  moonHerb: {
    name: 'Herbes de lune',
    icon: '🌿',
    location: 'lake',
    item: 'moonHerb',
    quantity: 1,
    energy: 8,
    description: 'Cueiller une simple argentée près des roseaux.'
  },
  ancientWood: {
    name: 'Bois mort',
    icon: '🪵',
    location: 'forest',
    item: 'ancientWood',
    quantity: 2,
    energy: 6,
    description: 'Ramasser deux branches de bois de brume.'
  }
};

export const QUESTS = {
  herbs: {
    name: 'Remèdes de Maelis',
    giver: 'maelis',
    icon: '🌿',
    description: 'Maelis doit soigner les voyageurs avant la prochaine brume. Rapportez-lui trois herbes de lune du lac Mirassin.',
    objective: { type: 'item', target: 'moonHerb', count: 3 },
    rewards: { xp: 40, gold: 35, items: { potion: 1 }, relationship: 2 },
    requiredLevel: 1,
    requiredQuests: []
  },
  pack: {
    name: 'La meute de Brumebois',
    giver: 'brann',
    icon: '🐺',
    description: 'Les loups empêchent Brann de rejoindre sa forêt. Vainquez deux loups des brumes pour sécuriser le sentier.',
    objective: { type: 'kill', target: 'wolf', count: 2 },
    rewards: { xp: 50, gold: 45, items: {}, relationship: 2 },
    requiredLevel: 1,
    requiredQuests: []
  },
  dawn: {
    name: 'La cloche silencieuse',
    giver: 'maelis',
    icon: '🔔',
    description: 'La cloche d’aube attend son éclat perdu. Affrontez le gardien des ruines d’Aeldor et rapportez l’éclat à Maelis.',
    objective: { type: 'item', target: 'dawnShard', count: 1 },
    rewards: { xp: 100, gold: 80, items: { potion: 2 }, relationship: 3 },
    requiredLevel: 2,
    requiredQuests: ['herbs', 'pack'],
    isMain: true
  }
};

export const HOUSING_UPGRADES = {
  cabin: {
    name: 'Cabane de Brumeval',
    icon: '🏡',
    cost: 60,
    description: 'Achetez un refuge et débloquez les repos gratuits.',
    benefit: 'Énergie maximale +10 et nouveau lieu : Votre refuge.',
    requires: [],
    requiredLevel: 1,
    requiredRelationship: 0
  },
  garden: {
    name: 'Jardin des simples',
    icon: '🌱',
    cost: 40,
    description: 'Cultivez des plantes médicinales derrière votre cabane.',
    benefit: 'Chaque repos à la maison prépare une potion de sève.',
    requires: ['cabin'],
    requiredLevel: 1,
    requiredRelationship: 0
  },
  workshop: {
    name: 'Atelier de Brann',
    icon: '🔨',
    cost: 75,
    description: 'Installez un établi pour entretenir et améliorer votre équipement.',
    benefit: 'Attaque permanente +3.',
    requires: ['cabin'],
    requiredLevel: 2,
    requiredRelationship: 0
  },
  commonRoom: {
    name: 'Salon des compagnons',
    icon: '🔥',
    cost: 90,
    description: 'Créez une pièce chaleureuse où vos amis aiment se retrouver.',
    benefit: 'Points de vie maximale +15.',
    requires: ['cabin'],
    requiredLevel: 1,
    requiredRelationship: 4
  }
};

export const RELATIONSHIP_LEVELS = [
  { minimum: 0, name: 'Étranger' },
  { minimum: 2, name: 'Connaissance' },
  { minimum: 5, name: 'Ami' },
  { minimum: 8, name: 'Compagnon' }
];

export const WORLD_MAPS = {
  village: {
    cols: 20,
    rows: 11,
    ground: '#2c4438',
    accent: '#d8b76e',
    spawn: { x: 480, y: 456, direction: 'up' },
    spawn3d: { x: 0, z: 8, yaw: 0, pitch: 0 },
    obstacles: [
      { x: 1, y: 1, w: 5, h: 2, type: 'house' },
      { x: 14, y: 1, w: 5, h: 2, type: 'house' },
      { x: 15, y: 6, w: 4, h: 2, type: 'house' }
    ],
    decorations: [
      { icon: '🌳', x: 0, y: 5 }, { icon: '🌳', x: 8, y: 1 },
      { icon: '🌳', x: 11, y: 1 }, { icon: '🌳', x: 19, y: 5 },
      { icon: '🪴', x: 7, y: 6 }, { icon: '🪴', x: 12, y: 6 },
      { icon: '🔔', x: 10, y: 1 }
    ],
    objects: [
      { kind: 'npc', id: 'maelis', x: 5, y: 4 },
      { kind: 'npc', id: 'brann', x: 14, y: 4 },
      { kind: 'npc', id: 'lyra', x: 10, y: 3 },
      { kind: 'rest', id: 'inn', name: 'Auberge du Cerf', icon: '🛏️', x: 17, y: 8 }
    ]
  },
  forest: {
    cols: 20,
    rows: 11,
    ground: '#173b30',
    accent: '#78b895',
    spawn: { x: 480, y: 456, direction: 'up' },
    spawn3d: { x: 0, z: 12, yaw: 0, pitch: 0 },
    obstacles: [
      { x: 1, y: 1, w: 2, h: 2, type: 'trees' },
      { x: 16, y: 1, w: 3, h: 2, type: 'trees' },
      { x: 2, y: 5, w: 2, h: 2, type: 'trees' },
      { x: 15, y: 6, w: 3, h: 2, type: 'trees' },
      { x: 8, y: 2, w: 1, h: 1, type: 'trees' },
      { x: 11, y: 5, w: 1, h: 1, type: 'trees' }
    ],
    decorations: [
      { icon: '🌲', x: 4, y: 2 }, { icon: '🌲', x: 13, y: 2 },
      { icon: '🍄', x: 6, y: 7 }, { icon: '🍄', x: 13, y: 8 },
      { icon: '🌿', x: 9, y: 8 }, { icon: '🪨', x: 17, y: 4 }
    ],
    objects: [
      { kind: 'resource', id: 'ancientWood', x: 4, y: 8 },
      { kind: 'enemy', id: 'wolf', x: 7, y: 3 },
      { kind: 'enemy', id: 'boar', x: 15, y: 4 }
    ]
  },
  lake: {
    cols: 20,
    rows: 11,
    ground: '#1d4049',
    accent: '#69a9b7',
    spawn: { x: 480, y: 456, direction: 'up' },
    spawn3d: { x: 0, z: 12, yaw: 0, pitch: 0 },
    obstacles: [
      { x: 5, y: 2, w: 10, h: 5, type: 'water' }
    ],
    decorations: [
      { icon: '🌾', x: 4, y: 3 }, { icon: '🌾', x: 15, y: 3 },
      { icon: '🪷', x: 8, y: 4 }, { icon: '🪷', x: 12, y: 5 },
      { icon: '🪨', x: 2, y: 7 }, { icon: '🌿', x: 17, y: 7 }
    ],
    objects: [
      { kind: 'resource', id: 'moonHerb', x: 3, y: 4 },
      { kind: 'enemy', id: 'spirit', x: 16, y: 3 }
    ]
  },
  ruins: {
    cols: 20,
    rows: 11,
    ground: '#37323f',
    accent: '#b99ade',
    spawn: { x: 480, y: 456, direction: 'up' },
    spawn3d: { x: 0, z: 10, yaw: 0, pitch: 0 },
    obstacles: [
      { x: 3, y: 2, w: 1, h: 1, type: 'column' },
      { x: 7, y: 2, w: 1, h: 1, type: 'column' },
      { x: 12, y: 2, w: 1, h: 1, type: 'column' },
      { x: 16, y: 2, w: 1, h: 1, type: 'column' },
      { x: 5, y: 5, w: 1, h: 1, type: 'column' },
      { x: 14, y: 5, w: 1, h: 1, type: 'column' }
    ],
    decorations: [
      { icon: '🏛️', x: 10, y: 1 }, { icon: '🕯️', x: 8, y: 4 },
      { icon: '🕯️', x: 12, y: 4 }, { icon: '📜', x: 2, y: 7 },
      { icon: '🪨', x: 17, y: 8 }
    ],
    objects: [
      { kind: 'enemy', id: 'guardian', x: 10, y: 3 }
    ]
  },
  home: {
    cols: 20,
    rows: 11,
    ground: '#4a3d2c',
    accent: '#d8b76e',
    spawn: { x: 480, y: 456, direction: 'up' },
    spawn3d: { x: 0, z: 10, yaw: 0, pitch: 0 },
    obstacles: [
      { x: 6, y: 1, w: 8, h: 3, type: 'house' }
    ],
    decorations: [
      { icon: '🌳', x: 1, y: 2 }, { icon: '🌳', x: 18, y: 2 },
      { icon: '🪴', x: 5, y: 6 }, { icon: '🪴', x: 15, y: 6 },
      { icon: '🔥', x: 12, y: 6 }
    ],
    objects: [
      { kind: 'rest', id: 'home', name: 'Votre refuge', icon: '🛏️', x: 10, y: 4 }
    ]
  }
};
