import {
  CLASSES,
  COMBAT_ENTRY_COST,
  ENEMIES,
  GAME_VERSION,
  HOUSING_UPGRADES,
  INN_COST,
  ITEMS,
  LOCATIONS,
  NPCS,
  QUESTS,
  RELATIONSHIP_LEVELS,
  RESOURCES,
  SHOP_STOCK,
  TRAVEL_COST,
  WORLD_MAPS
} from './data.js';
import { getSpawn3d, MAP_TILE_PIXELS } from './worldMath.js';
import { createCaveSeed, getWorldMap } from './worldGeneration.js';

export class GameError extends Error {
  constructor(message) {
    super(message);
    this.name = 'GameError';
  }
}

function copyState(state) {
  return JSON.parse(JSON.stringify(state));
}

function fail(message) {
  throw new GameError(message);
}

function addLog(state, text) {
  state.log.push({ day: state.day, text });
  if (state.log.length > 40) {
    state.log.shift();
  }
}

export function getItemCount(state, itemId) {
  return state.player.inventory[itemId] ?? 0;
}

function addItem(state, itemId, quantity = 1) {
  state.player.inventory[itemId] = getItemCount(state, itemId) + quantity;
}

function removeItem(state, itemId, quantity = 1) {
  if (getItemCount(state, itemId) < quantity) {
    fail('Vous ne possédez pas assez de cet objet.');
  }
  const remaining = getItemCount(state, itemId) - quantity;
  if (remaining === 0) {
    delete state.player.inventory[itemId];
  } else {
    state.player.inventory[itemId] = remaining;
  }
}

export function getAttack(state) {
  const weapon = ITEMS[state.player.equipment.weapon];
  return state.player.attack + (weapon?.attack ?? 0);
}

export function getDefense(state) {
  const armor = ITEMS[state.player.equipment.armor];
  return state.player.defense + (armor?.defense ?? 0);
}

export function getQuestProgress(state, questId) {
  const quest = QUESTS[questId];
  const progress = state.quests[questId];
  if (!quest || !progress) {
    return 0;
  }
  if (progress.status === 'completed') {
    return quest.objective.count;
  }
  if (quest.objective.type === 'item') {
    return Math.min(getItemCount(state, quest.objective.target), quest.objective.count);
  }
  return Math.min(progress.progress, quest.objective.count);
}

export function isQuestReady(state, questId) {
  return state.quests[questId]?.status === 'active' && getQuestProgress(state, questId) >= QUESTS[questId].objective.count;
}

export function getTrackedQuest(state) {
  const tracked = state.player.trackedQuest;
  if (tracked && state.quests[tracked]?.status === 'active') {
    return tracked;
  }
  return Object.keys(QUESTS).find((questId) => state.quests[questId].status === 'active' && QUESTS[questId].isMain)
    ?? Object.keys(QUESTS).find((questId) => state.quests[questId].status === 'active')
    ?? null;
}

export function getRelationship(state, npcId) {
  const points = state.relationships[npcId]?.points ?? 0;
  let index = 0;
  for (let candidate = 1; candidate < RELATIONSHIP_LEVELS.length; candidate += 1) {
    if (points >= RELATIONSHIP_LEVELS[candidate].minimum) {
      index = candidate;
    }
  }
  const current = RELATIONSHIP_LEVELS[index];
  const next = RELATIONSHIP_LEVELS[index + 1];
  const progress = next
    ? Math.min(100, Math.round(((points - current.minimum) / (next.minimum - current.minimum)) * 100))
    : 100;
  return {
    name: current.name,
    points,
    progress,
    nextName: next?.name ?? null,
    pointsToNext: next ? Math.max(0, next.minimum - points) : 0
  };
}

export function createGame(playerName, classId = 'guardian', random = Math.random) {
  const name = playerName.trim();
  if (name.length < 2 || name.length > 20) {
    fail('Le nom du héros doit contenir entre 2 et 20 caractères.');
  }
  const heroClass = CLASSES[classId];
  if (!heroClass) {
    fail('Cette classe de héros n’existe pas.');
  }

  const quests = Object.fromEntries(Object.keys(QUESTS).map((questId) => [questId, { status: 'available', progress: 0 }]));
  const relationships = Object.fromEntries(Object.keys(NPCS).map((npcId) => [npcId, { points: 0, lastTalkDay: 0 }]));
  const state = {
    version: GAME_VERSION,
    day: 1,
    player: {
      name,
      classId,
      level: 1,
      xp: 0,
      xpNext: 60,
      health: heroClass.maxHealth,
      maxHealth: heroClass.maxHealth,
      energy: heroClass.maxEnergy,
      maxEnergy: heroClass.maxEnergy,
      gold: 45,
      attack: heroClass.attack,
      defense: heroClass.defense,
      position: 'village',
      avatar: { ...WORLD_MAPS.village.spawn },
      avatar3d: getSpawn3d(WORLD_MAPS.village),
      viewMode: '3d',
      inventory: { potion: 2 },
      equipment: { weapon: heroClass.weapon, armor: heroClass.armor },
      trackedQuest: null
    },
    quests,
    relationships,
    housing: { owned: false, upgrades: [] },
    combat: null,
    stats: { monstersDefeated: 0, itemsGathered: 0, questsCompleted: 0 },
    flags: { dawnRestored: false },
    world: { tutorialSeed: Math.floor(random() * 1000000000), worldVersion: 2 },
    log: []
  };
  addLog(state, `Bienvenue à Brumeval, ${name}, ${heroClass.name} du val.`);
  addLog(state, 'Maelis et Brann semblent avoir besoin d’aide sur la place du village.');
  return state;
}

export function migrateGame(saved) {
  if (!saved?.player || !Number.isInteger(saved.version) || saved.version < 1 || saved.version > GAME_VERSION) {
    return null;
  }
  const next = copyState(saved);
  const previousVersion = next.version;
  next.version = GAME_VERSION;
  next.world = {
    tutorialSeed: createCaveSeed(`${next.player.name}:tutorial`),
    ...next.world,
    worldVersion: 2
  };
  delete next.world.caveSeed;
  if (!CLASSES[next.player.classId]) {
    next.player.classId = 'guardian';
  }
  let resetPosition = next.player.position === 'cave' || (previousVersion < 5
    && ['village', 'maelisInterior', 'brannInterior', 'innInterior'].includes(next.player.position));
  if (resetPosition) {
    next.player.position = 'village';
  }
  let map = LOCATIONS[next.player.position] ? getWorldMap(next, next.player.position) : null;
  if (!map) {
    next.player.position = 'village';
    map = getWorldMap(next, 'village');
    resetPosition = true;
  }
  const shiftTutorialAvatar = previousVersion >= 5 && previousVersion < 7
    && next.player.position === 'village' && !resetPosition && next.player.avatar;
  if (shiftTutorialAvatar) {
    next.player.avatar = {
      ...next.player.avatar,
      x: next.player.avatar.x + map.coreOffset.x * MAP_TILE_PIXELS,
      y: next.player.avatar.y + map.coreOffset.y * MAP_TILE_PIXELS
    };
  }
  if (resetPosition) {
    next.combat = null;
    next.player.avatar = { ...map.spawn };
    next.player.avatar3d = getSpawn3d(map);
  } else {
    next.player.avatar = { ...map.spawn, ...next.player.avatar };
    next.player.avatar3d = { ...getSpawn3d(map), ...next.player.avatar3d };
  }
  if (!['2d', '3d'].includes(next.player.viewMode)) {
    next.player.viewMode = '3d';
  }
  return next;
}

export function applyClassToSave(state, classId) {
  const heroClass = CLASSES[classId];
  if (!heroClass) {
    fail('Cette classe de héros n’existe pas.');
  }
  const next = copyState(state);
  const player = next.player;
  const healthRatio = player.maxHealth > 0 ? Math.max(0, Math.min(1, player.health / player.maxHealth)) : 1;
  const energyRatio = player.maxEnergy > 0 ? Math.max(0, Math.min(1, player.energy / player.maxEnergy)) : 1;
  const level = Math.max(1, player.level);
  const upgrades = next.housing?.upgrades ?? [];

  player.classId = classId;
  player.maxHealth = heroClass.maxHealth + (level - 1) * 15 + (upgrades.includes('commonRoom') ? 15 : 0);
  player.maxEnergy = heroClass.maxEnergy + (level - 1) * 5 + (upgrades.includes('cabin') ? 10 : 0);
  player.attack = heroClass.attack + (level - 1) * 3 + (upgrades.includes('workshop') ? 3 : 0);
  player.defense = heroClass.defense + (level - 1) * 2;
  player.health = Math.max(1, Math.round(player.maxHealth * healthRatio));
  player.energy = Math.round(player.maxEnergy * energyRatio);
  next.version = GAME_VERSION;
  addLog(next, `Mise à jour : classe ${heroClass.name} choisie. Votre progression est conservée.`);
  return next;
}

function assertNoCombat(state) {
  if (state.combat) {
    fail('Terminez d’abord le combat en cours.');
  }
}

export function setViewMode(state, mode) {
  if (!['2d', '3d'].includes(mode)) {
    fail('Ce mode de vue n’existe pas.');
  }
  const next = copyState(state);
  next.player.viewMode = mode;
  return next;
}

export function travelTo(state, locationId) {
  const next = copyState(state);
  assertNoCombat(next);
  const location = LOCATIONS[locationId];
  if (!location) {
    fail('Cette destination n’existe pas.');
  }
  if (LOCATIONS[next.player.position]?.hidden) {
    fail('Utilisez la porte de sortie avant de voyager.');
  }
  if (location.requiresHousing && !next.housing.owned) {
    fail('Vous devez d’abord acheter une cabane auprès de Brann.');
  }
  if (location.hidden) {
    fail('Ce lieu est un intérieur : franchissez sa porte pour y entrer.');
  }
  if (next.player.position === locationId) {
    fail('Vous vous trouvez déjà dans ce lieu.');
  }
  if (next.player.energy < TRAVEL_COST) {
    fail('Pas assez d’énergie pour voyager. Reposez-vous au village.');
  }
  next.player.energy -= TRAVEL_COST;
  next.player.position = locationId;
  const map = getWorldMap(next, locationId);
  next.player.avatar = { ...map.spawn };
  next.player.avatar3d = getSpawn3d(map);
  addLog(next, `Voyage vers ${location.name} (−${TRAVEL_COST} énergie).`);
  return next;
}

export function enterDoor(state, doorId) {
  const next = copyState(state);
  assertNoCombat(next);
  const map = getWorldMap(next, next.player.position);
  const door = map?.objects.find((object) => object.kind === 'door' && object.id === doorId);
  if (!door) {
    fail('Cette porte ne se trouve pas ici.');
  }
  const location = LOCATIONS[door.target];
  const targetMap = getWorldMap(next, door.target);
  if (!location || !targetMap) {
    fail('Cette porte ne mène nulle part.');
  }
  if (location.requiresHousing && !next.housing.owned) {
    fail('Vous devez d’abord acheter cette maison.');
  }
  next.player.position = door.target;
  next.player.avatar = { ...(door.targetSpawn ?? targetMap.spawn) };
  next.player.avatar3d = { ...(door.targetSpawn3d ?? getSpawn3d(targetMap)) };
  addLog(next, `${door.exit ? 'Sortie' : 'Entrée'} : ${location.name}.`);
  return next;
}

export function talkTo(state, npcId) {
  const next = copyState(state);
  assertNoCombat(next);
  const npc = NPCS[npcId];
  if (!npc || npc.location !== next.player.position) {
    fail('Ce personnage ne se trouve pas ici.');
  }
  const relationship = next.relationships[npcId];
  if (relationship.lastTalkDay !== next.day) {
    relationship.points += 1;
    relationship.lastTalkDay = next.day;
    addLog(next, `Votre conversation avec ${npc.name} renforce votre lien.`);
  }
  return next;
}

export function getNpcDialogue(state, npcId) {
  if (npcId === 'maelis') {
    if (state.quests.dawn.status === 'completed') {
      return 'La cloche chante de nouveau. Le val se souviendra de toi, et ma porte te sera toujours ouverte.';
    }
    if (state.quests.dawn.status === 'active') {
      return isQuestReady(state, 'dawn')
        ? 'Cet éclat… il est bien vivant ! Approche, je vais le placer dans le mécanisme de la cloche.'
        : 'Le gardien d’Aeldor détient l’éclat. Prépare-toi, prends des potions et reviens me le rapporter.';
    }
    if (state.quests.herbs.status === 'active') {
      return isQuestReady(state, 'herbs')
        ? 'Ces herbes sont parfaites. Tu as apaisé bien des souffrances aujourd’hui.'
        : `Il me faut encore ${QUESTS.herbs.objective.count - getQuestProgress(state, 'herbs')} herbe(s) de lune. Tu en trouveras au lac Mirassin.`;
    }
    if (state.quests.herbs.status === 'available') {
      return 'La brume apporte des fièvres étranges. Cueille trois herbes de lune au lac Mirassin ; je te donnerai de quoi te soigner en retour.';
    }
    if (state.quests.dawn.status === 'available' && state.player.level >= 2 && state.quests.pack.status === 'completed') {
      return 'Le sentier est sûr grâce à toi. L’éclat de la cloche est prisonnier des ruines d’Aeldor. Veux-tu tenter de le récupérer ?';
    }
    return 'Brann connaît les sentiers et les dangers de la forêt. Son aide sera précieuse avant que nous ne touchions au mystère de la cloche.';
  }

  if (npcId === 'brann') {
    if (state.quests.pack.status === 'active') {
      return isQuestReady(state, 'pack')
        ? 'Le sentier est enfin silencieux. Tu as ma reconnaissance, et peut-être bien mieux qu’un simple merci.'
        : `La meute compte encore trop de loups. Il t’en reste ${QUESTS.pack.objective.count - getQuestProgress(state, 'pack')} à vaincre.`;
    }
    if (state.quests.pack.status === 'available') {
      return 'Des loups des brumes rodent sur mon sentier. Vainques-en deux et je pourrai travailler sans craindre pour ma famille.';
    }
    if (!state.housing.owned) {
      return 'Tu as fait tes preuves. Je peux te céder une cabane pour 60 pièces. Un vrai refuge change tout, surtout l’hiver.';
    }
    return 'Ta cabane te ressemble déjà. Avec un jardin, un atelier ou un salon, elle pourra devenir un véritable foyer.';
  }

  if (npcId === 'lyra') {
    return 'Potion, lame ou cuirasse : je garantis mes marchandises jusqu’à la prochaine lune. Mes stocks sont disponibles dans ton sac, onglet Boutique.';
  }

  return '';
}

export function acceptQuest(state, questId) {
  const next = copyState(state);
  assertNoCombat(next);
  const quest = QUESTS[questId];
  if (!quest || next.quests[questId].status !== 'available') {
    fail('Cette quête n’est pas disponible.');
  }
  if (NPCS[quest.giver].location !== next.player.position) {
    fail(`Parlez à ${NPCS[quest.giver].name} pour accepter cette quête.`);
  }
  if (next.player.level < quest.requiredLevel) {
    fail(`Cette quête demande le niveau ${quest.requiredLevel}.`);
  }
  if (!quest.requiredQuests.every((requiredId) => next.quests[requiredId].status === 'completed')) {
    fail('Terminez d’abord les quêtes précédentes.');
  }
  next.quests[questId].status = 'active';
  if (!next.player.trackedQuest) {
    next.player.trackedQuest = questId;
  }
  addLog(next, `Quête acceptée : ${quest.name}.`);
  return next;
}

export function trackQuest(state, questId) {
  const next = copyState(state);
  if (next.quests[questId]?.status !== 'active') {
    fail('Seule une quête active peut être suivie.');
  }
  next.player.trackedQuest = questId;
  return next;
}

function gainExperience(state, amount) {
  state.player.xp += amount;
  while (state.player.xp >= state.player.xpNext) {
    state.player.xp -= state.player.xpNext;
    state.player.level += 1;
    state.player.maxHealth += 15;
    state.player.health = state.player.maxHealth;
    state.player.maxEnergy += 5;
    state.player.energy = state.player.maxEnergy;
    state.player.attack += 3;
    state.player.defense += 2;
    state.player.xpNext = Math.round(state.player.xpNext * 1.45);
    addLog(state, `Niveau ${state.player.level} atteint ! Vos caractéristiques augmentent.`);
  }
}

export function completeQuest(state, questId) {
  const next = copyState(state);
  assertNoCombat(next);
  const quest = QUESTS[questId];
  if (!quest || next.quests[questId].status !== 'active') {
    fail('Cette quête n’est pas active.');
  }
  if (NPCS[quest.giver].location !== next.player.position) {
    fail(`Retournez auprès de ${NPCS[quest.giver].name} pour terminer cette quête.`);
  }
  if (!isQuestReady(next, questId)) {
    fail('Les objectifs de cette quête ne sont pas encore terminés.');
  }
  if (quest.objective.type === 'item') {
    removeItem(next, quest.objective.target, quest.objective.count);
  }
  next.quests[questId].status = 'completed';
  next.player.gold += quest.rewards.gold;
  Object.entries(quest.rewards.items).forEach(([itemId, quantity]) => addItem(next, itemId, quantity));
  next.relationships[quest.giver].points += quest.rewards.relationship;
  next.stats.questsCompleted += 1;
  if (next.player.trackedQuest === questId) {
    next.player.trackedQuest = null;
  }
  if (questId === 'dawn') {
    next.flags.dawnRestored = true;
  }
  addLog(next, `Quête terminée : ${quest.name} (+${quest.rewards.xp} XP, +${quest.rewards.gold} pièces).`);
  gainExperience(next, quest.rewards.xp);
  return next;
}

export function gatherResource(state, resourceId) {
  const next = copyState(state);
  assertNoCombat(next);
  const resource = RESOURCES[resourceId];
  if (!resource || resource.location !== next.player.position) {
    fail('Cette ressource ne se trouve pas ici.');
  }
  if (next.player.energy < resource.energy) {
    fail('Pas assez d’énergie pour récolter. Reposez-vous avant de continuer.');
  }
  next.player.energy -= resource.energy;
  addItem(next, resource.item, resource.quantity);
  next.stats.itemsGathered += resource.quantity;
  addLog(next, `Récolte : ${resource.quantity} × ${ITEMS[resource.item].name} (−${resource.energy} énergie).`);
  return next;
}

export function startCombat(state, enemyId) {
  const next = copyState(state);
  assertNoCombat(next);
  const enemy = ENEMIES[enemyId];
  if (!enemy || enemy.location !== next.player.position) {
    fail('Cette créature ne se trouve pas ici.');
  }
  if (next.player.energy < COMBAT_ENTRY_COST) {
    fail('Pas assez d’énergie pour engager le combat.');
  }
  next.player.energy -= COMBAT_ENTRY_COST;
  next.combat = {
    enemyId,
    health: enemy.health,
    maxHealth: enemy.health,
    guard: false,
    round: 1
  };
  addLog(next, `Combat engagé contre ${enemy.name}.`);
  return next;
}

function winCombat(state) {
  const enemyId = state.combat.enemyId;
  const enemy = ENEMIES[enemyId];
  state.combat = null;
  state.player.gold += enemy.gold;
  state.stats.monstersDefeated += 1;
  Object.entries(enemy.drops).forEach(([itemId, quantity]) => addItem(state, itemId, quantity));
  Object.entries(QUESTS).forEach(([questId, quest]) => {
    if (state.quests[questId].status === 'active'
      && quest.objective.type === 'kill'
      && quest.objective.target === enemyId) {
      state.quests[questId].progress = Math.min(quest.objective.count, state.quests[questId].progress + 1);
    }
  });
  addLog(state, `Victoire contre ${enemy.name} : +${enemy.xp} XP et +${enemy.gold} pièces.`);
  gainExperience(state, enemy.xp);
}

function handleDefeat(state) {
  const lostGold = Math.min(10, state.player.gold);
  state.player.gold -= lostGold;
  state.player.position = 'village';
  const village = getWorldMap(state, 'village');
  state.player.avatar = { ...village.spawn };
  state.player.avatar3d = getSpawn3d(village);
  state.player.health = Math.round(state.player.maxHealth * 0.6);
  state.player.energy = Math.round(state.player.maxEnergy * 0.5);
  state.combat = null;
  addLog(state, `Vous avez été secouru à Brumeval. Vous perdez ${lostGold} pièces, mais conservez votre équipement.`);
}

function enemyCounterattack(state, random) {
  const combat = state.combat;
  const enemy = ENEMIES[combat.enemyId];
  let damage = Math.max(1, enemy.attack + Math.floor(random() * 4) - getDefense(state));
  if (combat.guard) {
    const heroClass = CLASSES[state.player.classId] ?? CLASSES.guardian;
    damage = Math.max(1, Math.floor(damage * heroClass.guardFactor));
  }
  combat.guard = false;
  state.player.health = Math.max(0, state.player.health - damage);
  addLog(state, `${enemy.name} vous inflige ${damage} dégâts.`);
  if (state.player.health === 0) {
    handleDefeat(state);
  } else {
    combat.round += 1;
  }
}

export function combatAction(state, action, random = Math.random) {
  const next = copyState(state);
  if (!next.combat) {
    fail('Aucun combat n’est en cours.');
  }
  const combat = next.combat;
  const enemy = ENEMIES[combat.enemyId];
  const heroClass = CLASSES[next.player.classId] ?? CLASSES.guardian;

  if (action === 'attack') {
    const critical = heroClass.criticalChance > 0 && random() < heroClass.criticalChance;
    const baseDamage = Math.max(1, getAttack(next) + Math.floor(random() * 5) - enemy.defense);
    const damage = critical ? baseDamage * 2 : baseDamage;
    combat.health = Math.max(0, combat.health - damage);
    addLog(next, `${critical ? 'Coup critique ! ' : ''}Vous infligez ${damage} dégâts à ${enemy.name}.`);
    if (combat.health === 0) {
      winCombat(next);
      return next;
    }
    enemyCounterattack(next, random);
    return next;
  }

  if (action === 'guard') {
    combat.guard = true;
    addLog(next, 'Vous prenez une position défensive.');
    enemyCounterattack(next, random);
    return next;
  }

  if (action === 'potion') {
    if (getItemCount(next, 'potion') < 1) {
      fail('Vous n’avez plus de potion.');
    }
    if (next.player.health >= next.player.maxHealth) {
      fail('Vos points de vie sont déjà au maximum.');
    }
    removeItem(next, 'potion');
    const healing = ITEMS.potion.heal + heroClass.potionBonus;
    const healed = Math.min(healing, next.player.maxHealth - next.player.health);
    next.player.health += healed;
    addLog(next, `Vous buvez une potion et récupérez ${healed} PV.`);
    enemyCounterattack(next, random);
    return next;
  }

  if (action === 'skill') {
    const skill = heroClass.skill;
    if (next.player.energy < skill.cost) {
      fail(`Il vous faut ${skill.cost} énergie pour utiliser ${skill.name}.`);
    }
    if (skill.type === 'heal' && next.player.health >= next.player.maxHealth) {
      fail('Vos points de vie sont déjà au maximum.');
    }
    next.player.energy -= skill.cost;

    if (skill.type === 'guard') {
      const healed = Math.min(skill.power, next.player.maxHealth - next.player.health);
      next.player.health += healed;
      combat.guard = true;
      addLog(next, `${skill.name} : +${healed} PV et garde renforcée.`);
      enemyCounterattack(next, random);
      return next;
    }

    if (skill.type === 'heal') {
      const healed = Math.min(skill.power, next.player.maxHealth - next.player.health);
      next.player.health += healed;
      addLog(next, `${skill.name} vous rend ${healed} PV.`);
      enemyCounterattack(next, random);
      return next;
    }

    const damage = Math.max(1, getAttack(next) + skill.power - Math.floor(enemy.defense / 2));
    combat.health = Math.max(0, combat.health - damage);
    addLog(next, `${skill.name} inflige ${damage} dégâts à ${enemy.name}.`);
    if (combat.health === 0) {
      winCombat(next);
      return next;
    }
    enemyCounterattack(next, random);
    return next;
  }

  if (action === 'flee') {
    if (random() < 0.6) {
      next.combat = null;
      addLog(next, 'Vous parvenez à vous enfuir.');
      return next;
    }
    addLog(next, 'La fuite échoue !');
    enemyCounterattack(next, random);
    return next;
  }

  fail('Action de combat inconnue.');
}

export function rest(state) {
  const next = copyState(state);
  assertNoCombat(next);
  const atHome = ['home', 'homeInterior'].includes(next.player.position) && next.housing.owned;
  const atInn = ['village', 'innInterior'].includes(next.player.position);
  if (!atHome && !atInn) {
    fail('Vous pouvez vous reposer à l’auberge ou dans votre refuge.');
  }
  if (!atHome) {
    if (next.player.gold < INN_COST) {
      fail(`L’auberge demande ${INN_COST} pièces.`);
    }
    next.player.gold -= INN_COST;
  }
  next.day += 1;
  next.player.health = next.player.maxHealth;
  next.player.energy = next.player.maxEnergy;
  if (atHome && next.housing.upgrades.includes('garden')) {
    addItem(next, 'potion', 1);
  }
  addLog(next, atHome ? 'Vous passez une nuit paisible dans votre refuge.' : `Vous dormez à l’auberge (−${INN_COST} pièces).`);
  return next;
}

function ownsItem(state, itemId) {
  return getItemCount(state, itemId) > 0 || Object.values(state.player.equipment).includes(itemId);
}

export function buyItem(state, itemId) {
  const next = copyState(state);
  assertNoCombat(next);
  if (next.player.position !== 'village' || !SHOP_STOCK.includes(itemId)) {
    fail('Cet article n’est pas disponible ici.');
  }
  const item = ITEMS[itemId];
  if (['weapon', 'armor'].includes(item.type) && ownsItem(next, itemId)) {
    fail('Vous possédez déjà cet équipement.');
  }
  if (next.player.gold < item.price) {
    fail(`Il vous manque ${item.price - next.player.gold} pièces.`);
  }
  next.player.gold -= item.price;
  addItem(next, itemId);
  addLog(next, `Achat : ${item.name} (−${item.price} pièces).`);
  return next;
}

export function sellItem(state, itemId) {
  const next = copyState(state);
  assertNoCombat(next);
  if (next.player.position !== 'village') {
    fail('Lyra n’achète des objets qu’à Brumeval.');
  }
  const item = ITEMS[itemId];
  if (!item || !item.sellPrice || item.type === 'quest' || getItemCount(next, itemId) < 1) {
    fail('Cet objet ne peut pas être vendu.');
  }
  removeItem(next, itemId);
  next.player.gold += item.sellPrice;
  addLog(next, `Vente : ${item.name} (+${item.sellPrice} pièces).`);
  return next;
}

export function useItem(state, itemId) {
  const next = copyState(state);
  assertNoCombat(next);
  const item = ITEMS[itemId];
  if (!item || getItemCount(next, itemId) < 1) {
    fail('Cet objet n’est pas dans votre sac.');
  }
  if (item.type === 'consumable' && item.heal) {
    if (next.player.health >= next.player.maxHealth) {
      fail('Vos points de vie sont déjà au maximum.');
    }
    const heroClass = CLASSES[next.player.classId] ?? CLASSES.guardian;
    const healing = item.heal + heroClass.potionBonus;
    removeItem(next, itemId);
    const healed = Math.min(healing, next.player.maxHealth - next.player.health);
    next.player.health += healed;
    addLog(next, `Vous utilisez ${item.name} et récupérez ${healed} PV.`);
    return next;
  }
  if (item.type === 'weapon' || item.type === 'armor') {
    const slot = item.type === 'weapon' ? 'weapon' : 'armor';
    const previous = next.player.equipment[slot];
    removeItem(next, itemId);
    addItem(next, previous);
    next.player.equipment[slot] = itemId;
    addLog(next, `Équipement : ${item.name}.`);
    return next;
  }
  fail('Cet objet ne peut pas être utilisé directement.');
}

export function buyHousing(state, upgradeId) {
  const next = copyState(state);
  assertNoCombat(next);
  if (!['village', 'home', 'homeInterior'].includes(next.player.position)) {
    fail('Parlez à Brann au village ou rendez-vous dans votre refuge.');
  }
  const upgrade = HOUSING_UPGRADES[upgradeId];
  if (!upgrade || next.housing.upgrades.includes(upgradeId)) {
    fail('Cette amélioration n’est pas disponible.');
  }
  if (!upgrade.requires.every((requiredId) => next.housing.upgrades.includes(requiredId))) {
    fail('Cette amélioration demande d’abord une cabane.');
  }
  if (next.player.level < upgrade.requiredLevel) {
    fail(`Cette amélioration demande le niveau ${upgrade.requiredLevel}.`);
  }
  const bestRelationship = Math.max(...Object.values(next.relationships).map((relationship) => relationship.points));
  if (bestRelationship < upgrade.requiredRelationship) {
    fail(`Il vous faut un lien de ${upgrade.requiredRelationship} points avec un habitant.`);
  }
  if (next.player.gold < upgrade.cost) {
    fail(`Il vous manque ${upgrade.cost - next.player.gold} pièces.`);
  }
  next.player.gold -= upgrade.cost;
  next.housing.upgrades.push(upgradeId);
  if (upgradeId === 'cabin') {
    next.housing.owned = true;
    next.player.maxEnergy += 10;
    next.player.energy += 10;
  }
  if (upgradeId === 'workshop') {
    next.player.attack += 3;
  }
  if (upgradeId === 'commonRoom') {
    next.player.maxHealth += 15;
    next.player.health += 15;
  }
  addLog(next, `Habitat amélioré : ${upgrade.name} (−${upgrade.cost} pièces).`);
  return next;
}
