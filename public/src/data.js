export const GAME_VERSION = 1;
export const TRAVEL_COST = 4;
export const COMBAT_ENTRY_COST = 5;
export const INN_COST = 8;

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
