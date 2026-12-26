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
  RESOURCES,
  SHOP_STOCK,
  TRAVEL_COST
} from './data.js';
import {
  acceptQuest,
  applyClassToSave,
  buyHousing,
  buyItem,
  combatAction,
  completeQuest,
  createGame,
  enterDoor,
  gatherResource,
  getAttack,
  getDefense,
  getItemCount,
  getNpcDialogue,
  getQuestProgress,
  getRelationship,
  getTrackedQuest,
  isQuestReady,
  migrateGame,
  rest,
  sellItem,
  setViewMode,
  startCombat,
  talkTo,
  trackQuest,
  travelTo,
  useItem
} from './game.js';
import { getMapObjects, WorldView } from './world.js';
import { World3D } from './world3d.js';

const STORAGE_KEY = 'brumeval.save.v1';
const app = document.querySelector('#app');
const toast = document.querySelector('#toast');
let toastTimer;
let activeTab = 'quests';
let selectedNpcId = null;
let worldView = null;
let lastMoveSave = 0;
let pendingMigration = null;
let state = loadGame();

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[character]);
}

function loadGame() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.version === 1 && saved.player?.name && saved.quests && saved.relationships) {
      pendingMigration = migrateGame(saved);
      return null;
    }
    const migrated = migrateGame(saved);
    if (migrated?.player?.name && migrated.quests && migrated.relationships) {
      return migrated;
    }
  } catch {
    return null;
  }
  return null;
}

function saveGame() {
  if (!state) {
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    showToast('La sauvegarde locale est indisponible dans ce navigateur.');
  }
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('is-visible');
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3600);
}

function percent(value, maximum) {
  return Math.max(0, Math.min(100, Math.round((value / maximum) * 100)));
}

function renderMeter(value, maximum, className, label) {
  return `<div class="meter ${className}" role="progressbar" aria-label="${escapeHtml(label)}" aria-valuemin="0" aria-valuemax="${maximum}" aria-valuenow="${value}"><span style="width:${percent(value, maximum)}%"></span></div>`;
}

function renderClassCards(selectedClassId) {
  return Object.entries(CLASSES).map(([classId, heroClass]) => `
    <label class="class-card" style="--class-color:${heroClass.color}">
      <input type="radio" name="classId" value="${classId}" ${classId === selectedClassId ? 'checked' : ''}>
      <span class="class-card-check" aria-hidden="true">✓</span>
      <span class="class-card-icon" aria-hidden="true">${heroClass.icon}</span>
      <strong>${heroClass.name}</strong>
      <small>${heroClass.description}</small>
      <span class="class-stats">♥ ${heroClass.maxHealth} · ⚡ ${heroClass.maxEnergy} · ⚔ ${heroClass.attack} · ◆ ${heroClass.defense}</span>
      <span class="class-passive">${heroClass.passive}</span>
      <span class="class-skill">${heroClass.skill.icon} ${heroClass.skill.name} · ⚡ ${heroClass.skill.cost}</span>
    </label>`).join('');
}

function renderStart() {
  app.innerHTML = `
    <main class="start-screen">
      <section class="start-hero">
        <div class="start-sigil" aria-hidden="true"><span>ᛒ</span></div>
        <p class="eyebrow">UN RPG FANTASY DANS LE NAVIGATEUR</p>
        <h1>BRUMEVAL</h1>
        <p class="start-subtitle">Les Chroniques du Val</p>
        <p class="start-intro">La cloche d’aube s’est tue. Explorez une forêt de brume, gagnez la confiance des habitants et bâtissez votre refuge avant que le val ne sombre.</p>
        <form id="start-form" class="start-form">
          <label for="player-name">Quel est le nom de votre héros ?</label>
          <div class="start-form-row">
            <input id="player-name" name="name" type="text" minlength="2" maxlength="20" autocomplete="off" placeholder="Ex. Aelin" required autofocus>
          </div>
          <fieldset class="class-picker">
            <legend>Choisissez votre classe</legend>
            <div class="class-grid">
              ${renderClassCards('guardian')}
            </div>
          </fieldset>
          <button class="button button-primary button-large button-full" type="submit">Commencer l’aventure <span aria-hidden="true">→</span></button>
        </form>
        <div class="start-features" aria-label="Fonctionnalités">
          <span>🧊 Exploration 3D à la 1re personne</span>
          <span>⚔️ Classes et combats tactiques</span>
          <span>💞 Relations durables</span>
          <span>🏡 Maison améliorable</span>
        </div>
        <p class="start-save-note">Progression sauvegardée automatiquement et localement. Aucun compte requis.</p>
      </section>
      <section class="start-lore" aria-label="Le monde de Brumeval">
        <div class="lore-card"><span>🌲</span><div><strong>Brumebois</strong><small>Des sentiers disparus sous la brume</small></div></div>
        <div class="lore-card"><span>💧</span><div><strong>Lac Mirassin</strong><small>Des simples rares et des esprits veilleurs</small></div></div>
        <div class="lore-card"><span>🏛️</span><div><strong>Ruines d’Aeldor</strong><small>Le secret de la cloche silencieuse</small></div></div>
      </section>
    </main>`;
}

function renderMigration() {
  const player = pendingMigration.player;
  app.innerHTML = `
    <main class="start-screen migration-screen">
      <section class="start-hero">
        <div class="start-sigil" aria-hidden="true"><span>ᛒ</span></div>
        <p class="eyebrow">MISE À JOUR · SAUVEGARDE PRÉSERVÉE</p>
        <h1>BON RETOUR</h1>
        <p class="start-subtitle">${escapeHtml(player.name)} · Niveau ${player.level}</p>
        <p class="start-intro">Votre aventure est toujours là. Choisissez simplement la classe de votre héros pour activer ses nouvelles capacités et la vue 3D.</p>
        <div class="migration-progress" aria-label="Progression conservée">
          <span><strong>${player.xp}</strong> XP conservés</span>
          <span><strong>${pendingMigration.stats.questsCompleted}</strong> quêtes terminées</span>
          <span><strong>${player.gold}</strong> pièces</span>
          <span><strong>${pendingMigration.housing.owned ? 'Oui' : 'Non'}</strong> maison acquise</span>
        </div>
        <form id="migration-form" class="start-form">
          <fieldset class="class-picker">
            <legend>Choisissez la classe de ${escapeHtml(player.name)}</legend>
            <div class="class-grid">${renderClassCards(player.classId ?? 'guardian')}</div>
          </fieldset>
          <button class="button button-primary button-large button-full" type="submit">Continuer mon aventure <span aria-hidden="true">→</span></button>
        </form>
        <p class="start-save-note">✓ Niveau, quêtes, inventaire, équipement, relations et habitat sont conservés. Aucune réinitialisation.</p>
      </section>
    </main>`;
}

function renderCharacter() {
  const player = state.player;
  const weapon = ITEMS[player.equipment.weapon];
  const armor = ITEMS[player.equipment.armor];
  const heroClass = CLASSES[player.classId] ?? CLASSES.guardian;
  return `
    <section class="panel character-panel">
      <div class="character-heading">
        <div class="avatar" aria-hidden="true">${escapeHtml(player.name.charAt(0).toUpperCase())}</div>
        <div><p class="eyebrow">${heroClass.icon} ${heroClass.name} · NIVEAU ${player.level}</p><h2>${escapeHtml(player.name)}</h2></div>
      </div>
      <div class="xp-block"><div class="meter-label"><span>Expérience</span><span>${player.xp} / ${player.xpNext} XP</span></div>${renderMeter(player.xp, player.xpNext, 'meter-xp', 'Expérience')}</div>
      <div class="vitals">
        <div><div class="meter-label"><span>♥ Points de vie</span><strong>${player.health} / ${player.maxHealth}</strong></div>${renderMeter(player.health, player.maxHealth, 'meter-health', 'Points de vie')}</div>
        <div><div class="meter-label"><span>⚡ Énergie</span><strong>${player.energy} / ${player.maxEnergy}</strong></div>${renderMeter(player.energy, player.maxEnergy, 'meter-energy', 'Énergie')}</div>
      </div>
      <div class="stat-grid">
        <div><span>Pièces</span><strong>● ${player.gold}</strong></div>
        <div><span>Attaque</span><strong>⚔ ${getAttack(state)}</strong></div>
        <div><span>Défense</span><strong>◆ ${getDefense(state)}</strong></div>
      </div>
      <div class="hero-passive"><strong>${heroClass.skill.icon} ${heroClass.skill.name}</strong><span>${heroClass.passive}</span></div>
      <div class="equipment-list">
        <div><span>${weapon.icon}</span><p><small>Arme</small><strong>${weapon.name}</strong></p><b>+${weapon.attack} att.</b></div>
        <div><span>${armor.icon}</span><p><small>Armure</small><strong>${armor.name}</strong></p><b>+${armor.defense} déf.</b></div>
      </div>
      ${!state.combat ? `<button class="button button-quiet button-full" data-action="use-item" data-id="potion" ${getItemCount(state, 'potion') < 1 ? 'disabled' : ''}>🧪 Utiliser une potion <span>${getItemCount(state, 'potion')}</span></button>` : ''}
    </section>`;
}

function renderObjective() {
  const questId = getTrackedQuest(state);
  if (!questId) {
    return `<section class="panel objective-panel"><p class="eyebrow">OBJECTIF ACTUEL</p><h3>Votre histoire commence</h3><p>Parlez aux habitants de Brumeval pour découvrir les quêtes disponibles.</p><button class="text-button" data-action="tab" data-id="quests">Consulter les quêtes →</button></section>`;
  }
  const quest = QUESTS[questId];
  const progress = getQuestProgress(state, questId);
  const ready = isQuestReady(state, questId);
  return `
    <section class="panel objective-panel ${ready ? 'is-ready' : ''}">
      <p class="eyebrow">${ready ? 'OBJECTIF TERMINÉ' : 'OBJECTIF ACTUEL'}</p>
      <h3>${quest.icon} ${quest.name}</h3>
      <p>${ready ? `Retournez auprès de ${NPCS[quest.giver].name} à Brumeval.` : quest.description}</p>
      <div class="meter-label"><span>Progression</span><strong>${progress} / ${quest.objective.count}</strong></div>
      ${renderMeter(progress, quest.objective.count, 'meter-quest', `Progression de ${quest.name}`)}
      <button class="text-button" data-action="tab" data-id="quests">Voir le journal →</button>
    </section>`;
}

function renderDialogue() {
  const npc = NPCS[selectedNpcId];
  if (!npc || npc.location !== state.player.position || state.combat) {
    return '';
  }
  const relationship = getRelationship(state, selectedNpcId);
  const questActions = Object.entries(QUESTS).filter(([, quest]) => quest.giver === selectedNpcId).map(([questId, quest]) => {
    const status = state.quests[questId].status;
    if (status === 'available') {
      return `<div class="dialogue-quest"><div><strong>${quest.icon} ${quest.name}</strong><small>Nouvelle quête disponible</small></div><button class="button button-secondary" data-action="accept-quest" data-id="${questId}">Accepter</button></div>`;
    }
    if (status === 'active' && isQuestReady(state, questId)) {
      return `<div class="dialogue-quest is-ready"><div><strong>${quest.icon} ${quest.name}</strong><small>Objectifs terminés</small></div><button class="button button-primary" data-action="complete-quest" data-id="${questId}">Remettre les preuves</button></div>`;
    }
    if (status === 'active') {
      return `<div class="dialogue-quest"><div><strong>${quest.icon} ${quest.name}</strong><small>Progression : ${getQuestProgress(state, questId)} / ${quest.objective.count}</small></div><span class="status-chip">En cours</span></div>`;
    }
    return `<div class="dialogue-quest is-complete"><div><strong>${quest.icon} ${quest.name}</strong><small>Quête terminée</small></div><span aria-hidden="true">✓</span></div>`;
  }).join('');
  return `
    <section class="dialogue-panel">
      <button class="dialogue-close" data-action="close-dialogue" aria-label="Fermer la conversation">×</button>
      <div class="dialogue-avatar" aria-hidden="true">${npc.icon}</div>
      <div class="dialogue-content"><p class="eyebrow">${npc.name} · ${relationship.name}</p><blockquote>« ${getNpcDialogue(state, selectedNpcId)} »</blockquote>${questActions}${selectedNpcId === 'lyra' ? '<button class="button button-secondary" data-action="open-shop">Voir la boutique de Lyra</button>' : ''}</div>
    </section>`;
}

function renderLocationActions() {
  const position = state.player.position;
  const doors = getMapObjects(state).filter((object) => object.kind === 'door').map((object) => `
    <article class="action-card"><div class="action-card-icon">${object.icon}</div><div class="action-card-copy"><h3>${object.name}</h3><p>${object.exit ? 'Revenir au lieu précédent.' : 'Franchir le passage et explorer ce lieu.'}</p></div><button class="button button-secondary" data-action="enter-door" data-id="${object.id}">${object.exit ? 'Sortir' : 'Entrer'}</button></article>`).join('');
  const npcs = Object.entries(NPCS).filter(([, npc]) => npc.location === position).map(([npcId, npc]) => {
    const relationship = getRelationship(state, npcId);
    return `<article class="action-card"><div class="action-card-icon">${npc.icon}</div><div class="action-card-copy"><h3>${npc.name}</h3><p>${npc.role}</p><span class="relation-chip">💞 ${relationship.name} · ${relationship.points} pts</span></div><button class="button button-secondary" data-action="talk" data-id="${npcId}">Parler</button></article>`;
  }).join('');
  const resources = Object.entries(RESOURCES).filter(([, resource]) => resource.location === position).map(([resourceId, resource]) => `
    <article class="action-card"><div class="action-card-icon">${resource.icon}</div><div class="action-card-copy"><h3>${resource.name}</h3><p>${resource.description}</p><span class="cost-chip">⚡ ${resource.energy} énergie</span></div><button class="button button-secondary" data-action="gather" data-id="${resourceId}">Récolter</button></article>`).join('');
  const enemies = Object.entries(ENEMIES).filter(([, enemy]) => enemy.location === position).map(([enemyId, enemy]) => `
    <article class="action-card action-card-danger"><div class="action-card-icon">${enemy.icon}</div><div class="action-card-copy"><h3>${enemy.name}</h3><p>Niveau ${enemy.level} · ${enemy.health} PV · ${enemy.xp} XP</p><span class="cost-chip">⚡ ${COMBAT_ENTRY_COST} énergie · ● ${enemy.gold}</span></div><button class="button button-danger" data-action="start-combat" data-id="${enemyId}">Combattre</button></article>`).join('');
  let restCard = '';
  if (['village', 'innInterior'].includes(position)) {
    restCard = `<article class="action-card"><div class="action-card-icon">🛏️</div><div class="action-card-copy"><h3>Auberge du Cerf</h3><p>Récupérez toute votre vie et votre énergie. Un nouveau jour commence.</p><span class="cost-chip">● ${INN_COST} pièces</span></div><button class="button button-secondary" data-action="rest">Se reposer</button></article>`;
  }
  if (['home', 'homeInterior'].includes(position)) {
    restCard = `<article class="action-card"><div class="action-card-icon">🛏️</div><div class="action-card-copy"><h3>Votre refuge</h3><p>Passez une nuit gratuite${state.housing.upgrades.includes('garden') ? ' et récoltez le produit du jardin' : ''}.</p><span class="cost-chip">Repos gratuit</span></div><button class="button button-secondary" data-action="rest">Passer la nuit</button></article>`;
  }
  const content = npcs + resources + enemies + doors + restCard;
  return content || '<div class="empty-state"><span>🍃</span><p>Ce lieu est paisible. Explorez une autre destination sur la carte.</p></div>';
}

function renderWorld() {
  const location = LOCATIONS[state.player.position];
  const is3d = state.player.viewMode !== '2d';
  const targetMode = is3d ? '2d' : '3d';
  const seedLabel = state.player.position === 'village'
    ? ` Graine de la zone : ${state.world.tutorialSeed}. Elle reste identique dans cette sauvegarde.`
    : state.player.position === 'cave' ? ` Graine procédurale : ${state.world.caveSeed}.` : '';
  const view = is3d
    ? `<div class="world-3d-wrap"><div id="world-3d" class="world-3d" aria-label="Monde 3D de ${location.name} à la première personne"></div><span class="world-view-badge">${location.icon} VRAIE 3D · 1ÈRE PERSONNE</span></div>`
    : `<div class="world-canvas-wrap"><canvas id="world-canvas" width="960" height="528" tabindex="0" aria-label="Carte 2D de ${location.name}. Déplacez votre héros avec ZQSD, WASD ou les flèches, puis appuyez sur E pour interagir."></canvas><span class="world-view-badge">${location.icon} VUE DE DESSUS</span></div>`;
  return `
    <section class="world-panel panel">
      <div class="world-heading"><div><p class="eyebrow">EXPLORATION ${is3d ? '3D · 1ÈRE PERSONNE' : '2D · 3ÈME PERSONNE'}</p><h1>${location.name}</h1></div><div class="world-heading-actions"><span class="status-chip">${location.danger}</span><button class="button button-quiet view-toggle" data-action="set-view" data-id="${targetMode}">${is3d ? '🗺️ Vue 2D' : '🧊 Vue 3D'}</button></div></div>
      <p class="world-description">${location.description}${seedLabel}</p>
      ${view}
      <div id="world-prompt" class="world-prompt" aria-live="polite">${is3d ? 'Cliquez sur la vue 3D pour regarder avec la souris · ZQSD / WASD pour vous déplacer' : 'ZQSD, WASD ou flèches pour vous déplacer · E pour interagir'}</div>
      <div class="world-controls">
        <div class="touch-dpad" aria-label="Commandes de déplacement">
          <button class="touch-key touch-up" data-action="move" data-id="up" aria-label="Se déplacer vers le haut">▲</button>
          <button class="touch-key touch-left" data-action="move" data-id="left" aria-label="Se déplacer vers la gauche">◀</button>
          <button class="touch-key touch-down" data-action="move" data-id="down" aria-label="Se déplacer vers le bas">▼</button>
          <button class="touch-key touch-right" data-action="move" data-id="right" aria-label="Se déplacer vers la droite">▶</button>
        </div>
        <button class="button button-primary touch-interact" data-action="interact"><kbd>E</kbd> Interagir</button>
      </div>
      <div class="world-help">${is3d ? '<span>Clique : capturer la souris · Échap : la libérer</span><span>ZQSD / WASD : déplacement · E / Espace : interaction</span>' : '<span>ZQSD / WASD / flèches : déplacer</span><span>E / Espace / clic : interagir</span>'}</div>
    </section>`;
}

function renderLocation() {
  const interactions = Object.values(NPCS).filter((npc) => npc.location === state.player.position).length
    + Object.values(RESOURCES).filter((resource) => resource.location === state.player.position).length
    + Object.values(ENEMIES).filter((enemy) => enemy.location === state.player.position).length
    + getMapObjects(state).filter((object) => object.kind === 'door').length;
  return `${renderWorld()}${state.combat ? '' : `${renderDialogue()}
    <section class="actions-section"><div class="section-heading"><div><p class="eyebrow">ACTIONS RAPIDES</p><h2>Points d’intérêt</h2></div><span>${interactions} interactions</span></div><div class="action-list">${renderLocationActions()}</div></section>`}`;
}

function renderCombat() {
  const combat = state.combat;
  const enemy = ENEMIES[combat.enemyId];
  const heroClass = CLASSES[state.player.classId] ?? CLASSES.guardian;
  const potionHealing = ITEMS.potion.heal + heroClass.potionBonus;
  const recentLog = state.log.slice(-5).reverse().map((entry) => `<li>${escapeHtml(entry.text)}</li>`).join('');
  return `
    <section class="combat-panel">
      <div class="section-heading"><div><p class="eyebrow">ROUND ${combat.round}</p><h1>Combat au tour par tour</h1></div><span class="danger-chip">⚔ En danger</span></div>
      <div class="combatants">
        <div class="combatant"><div class="combatant-icon hero-icon">${escapeHtml(state.player.name.charAt(0).toUpperCase())}</div><h2>${escapeHtml(state.player.name)}</h2><p>Niveau ${state.player.level} · ${heroClass.name}</p>${renderMeter(state.player.health, state.player.maxHealth, 'meter-health', 'Vos points de vie')}<strong>${state.player.health} / ${state.player.maxHealth} PV</strong></div>
        <div class="versus" aria-hidden="true">⚔</div>
        <div class="combatant enemy-combatant"><div class="combatant-icon">${enemy.icon}</div><h2>${enemy.name}</h2><p>Niveau ${enemy.level} · Défense ${enemy.defense}</p>${renderMeter(combat.health, combat.maxHealth, 'meter-enemy', `Points de vie de ${enemy.name}`)}<strong>${combat.health} / ${combat.maxHealth} PV</strong></div>
      </div>
      <div class="combat-actions">
        <button class="combat-action attack-action" data-action="combat" data-id="attack"><span>⚔️</span><strong>Attaquer</strong><small>Infliger des dégâts</small><kbd>A</kbd></button>
        <button class="combat-action" data-action="combat" data-id="guard"><span>🛡️</span><strong>Se protéger</strong><small>Réduire le prochain coup</small><kbd>G</kbd></button>
        <button class="combat-action" data-action="combat" data-id="potion" ${getItemCount(state, 'potion') < 1 ? 'disabled' : ''}><span>🧪</span><strong>Potion × ${getItemCount(state, 'potion')}</strong><small>Récupérer jusqu’à ${potionHealing} PV</small><kbd>P</kbd></button>
        <button class="combat-action class-skill-action" data-action="combat" data-id="skill" ${state.player.energy < heroClass.skill.cost ? 'disabled' : ''}><span>${heroClass.skill.icon}</span><strong>${heroClass.skill.name}</strong><small>⚡ ${heroClass.skill.cost} · ${heroClass.skill.description}</small><kbd>R</kbd></button>
        <button class="combat-action" data-action="combat" data-id="flee"><span>🏃</span><strong>Fuir</strong><small>60 % de réussite</small><kbd>F</kbd></button>
      </div>
      <div class="combat-log"><p class="eyebrow">DERNIÈRES ACTIONS</p><ul>${recentLog}</ul></div>
    </section>`;
}

function renderWorldMap() {
  const mustUseDoor = Boolean(LOCATIONS[state.player.position]?.hidden);
  const destinations = Object.entries(LOCATIONS).filter(([, location]) => !location.hidden).map(([locationId, location]) => {
    const current = state.player.position === locationId;
    const locked = location.requiresHousing && !state.housing.owned;
    const label = current ? 'Vous êtes ici' : mustUseDoor ? 'Utilisez la porte de sortie' : locked ? '🔒 Cabane requise' : `Voyager · ⚡ ${TRAVEL_COST}`;
    return `<button class="destination ${current ? 'is-current' : ''}" data-action="travel" data-id="${locationId}" ${current || mustUseDoor || locked || state.combat ? 'disabled' : ''}><span class="destination-icon">${location.icon}</span><span><strong>${location.name}</strong><small>${label}</small></span>${current ? '<i>●</i>' : '<i>→</i>'}</button>`;
  }).join('');
  return `<section class="panel world-map"><div class="section-heading"><div><p class="eyebrow">CARTE DU VAL</p><h2>Destinations</h2></div><span>⚡ ${TRAVEL_COST} par voyage</span></div><div class="destination-grid">${destinations}</div></section>`;
}

function renderAdventureLog() {
  const entries = state.log.slice(-6).reverse().map((entry) => `<li><span>J${entry.day}</span><p>${escapeHtml(entry.text)}</p></li>`).join('');
  return `<section class="panel adventure-log"><div class="section-heading"><div><p class="eyebrow">CHRONIQUE</p><h2>Derniers événements</h2></div><button class="text-button" data-action="tab" data-id="journal">Tout voir</button></div><ul>${entries}</ul></section>`;
}

function getQuestLockReason(questId) {
  const quest = QUESTS[questId];
  if (state.player.level < quest.requiredLevel) {
    return `Niveau ${quest.requiredLevel} requis`;
  }
  const missing = quest.requiredQuests.filter((requiredId) => state.quests[requiredId].status !== 'completed');
  return missing.length ? `Prérequis : ${missing.map((id) => QUESTS[id].name).join(', ')}` : null;
}

function renderQuestCard(questId) {
  const quest = QUESTS[questId];
  const status = state.quests[questId].status;
  const progress = getQuestProgress(state, questId);
  const tracked = getTrackedQuest(state) === questId;
  const lockReason = getQuestLockReason(questId);
  const statusLabel = status === 'completed' ? '✓ Terminée' : status === 'active' ? (isQuestReady(state, questId) ? 'Récompense à récupérer' : 'En cours') : (lockReason ?? `Disponible auprès de ${NPCS[quest.giver].name}`);
  return `
    <article class="quest-card ${status} ${tracked ? 'is-tracked' : ''}">
      <div class="quest-card-heading"><span class="quest-icon">${status === 'completed' ? '✓' : quest.icon}</span><div><h3>${quest.name}</h3><p>${NPCS[quest.giver].name} · ${quest.isMain ? 'Quête principale' : 'Quête secondaire'}</p></div><span class="status-chip">${statusLabel}</span></div>
      <p class="quest-description">${quest.description}</p>
      ${status !== 'available' ? `<div class="meter-label"><span>Progression</span><strong>${progress} / ${quest.objective.count}</strong></div>${renderMeter(progress, quest.objective.count, 'meter-quest', `Progression de ${quest.name}`)}` : ''}
      <div class="quest-card-footer"><span>Récompenses : <strong>${quest.rewards.xp} XP · ● ${quest.rewards.gold}</strong></span>${status === 'active' && !tracked ? `<button class="text-button" data-action="track-quest" data-id="${questId}">Suivre</button>` : ''}${tracked ? '<span class="tracked-label">◆ Suivie</span>' : ''}</div>
    </article>`;
}

function renderQuestsTab() {
  const activeCount = Object.values(state.quests).filter((quest) => quest.status === 'active').length;
  return `<div class="tab-heading"><div><p class="eyebrow">VOTRE AVENTURE</p><h2>Journal des quêtes</h2></div><span>${activeCount} active${activeCount > 1 ? 's' : ''}</span></div><div class="tab-stack">${Object.keys(QUESTS).map(renderQuestCard).join('')}</div>`;
}

function renderRelationsTab() {
  const cards = Object.entries(NPCS).map(([npcId, npc]) => {
    const relationship = getRelationship(state, npcId);
    const details = state.relationships[npcId];
    const present = npc.location === state.player.position;
    return `<article class="relationship-card"><div class="relationship-heading"><span class="relationship-avatar">${npc.icon}</span><div><h3>${npc.name}</h3><p>${npc.role}</p></div><strong>${relationship.points}</strong></div><div class="meter-label"><span>${relationship.name}</span><span>${relationship.nextName ? `${relationship.pointsToNext} pts avant ${relationship.nextName}` : 'Lien maximal'}</span></div>${renderMeter(relationship.progress, 100, 'meter-relation', `Relation avec ${npc.name}`)}<div class="relationship-footer"><span>${details.lastTalkDay === state.day ? '✓ Conversation du jour terminée' : '💬 Conversation disponible'}</span><button class="button button-quiet" data-action="talk" data-id="${npcId}" ${!present || state.combat ? 'disabled' : ''}>${present ? 'Parler' : 'À Brumeval'}</button></div></article>`;
  }).join('');
  return `<div class="tab-heading"><div><p class="eyebrow">LIENS DU VAL</p><h2>Relations</h2></div></div><p class="tab-intro">Discutez une fois par jour et terminez des quêtes pour gagner la confiance des habitants. Un lien de 4 points débloque le salon des compagnons.</p><div class="tab-stack">${cards}</div>`;
}

function renderInventoryTab() {
  const items = Object.entries(state.player.inventory).filter(([, quantity]) => quantity > 0).map(([itemId, quantity]) => {
    const item = ITEMS[itemId];
    let useButton = '';
    if (item.type === 'consumable') {
      useButton = `<button class="button button-quiet" data-action="use-item" data-id="${itemId}" ${state.combat ? 'disabled' : ''}>Utiliser</button>`;
    }
    if (item.type === 'weapon' || item.type === 'armor') {
      useButton = `<button class="button button-quiet" data-action="use-item" data-id="${itemId}" ${state.combat ? 'disabled' : ''}>Équiper</button>`;
    }
    const sellButton = item.sellPrice > 0 && item.type !== 'quest' ? `<button class="text-button" data-action="sell-item" data-id="${itemId}" ${state.player.position !== 'village' || state.combat ? 'disabled' : ''}>Vendre · ● ${item.sellPrice}</button>` : '';
    return `<article class="inventory-item"><span class="item-icon">${item.icon}</span><div class="item-copy"><div><h3>${item.name}</h3><strong>× ${quantity}</strong></div><p>${item.description}</p><div class="item-actions">${useButton}${sellButton}</div></div></article>`;
  }).join('');
  const shop = state.player.position === 'village' ? `<section class="shop-section"><div class="tab-heading"><div><p class="eyebrow">LYRA · MARCHANDE</p><h2>Boutique</h2></div><span>● ${state.player.gold}</span></div><div class="shop-list">${SHOP_STOCK.map((itemId) => {
    const item = ITEMS[itemId];
    return `<article class="shop-item"><span>${item.icon}</span><div><h3>${item.name}</h3><p>${item.description}</p></div><button class="button button-secondary" data-action="buy-item" data-id="${itemId}" ${state.combat ? 'disabled' : ''}>● ${item.price}</button></article>`;
  }).join('')}</div></section>` : '<p class="shop-hint">💡 Lyra achète et vend ses marchandises à Brumeval.</p>';
  return `<div class="tab-heading"><div><p class="eyebrow">ÉQUIPEMENT</p><h2>Votre sac</h2></div><span>● ${state.player.gold}</span></div><div class="tab-stack">${items || '<div class="empty-state"><span>🎒</span><p>Votre sac est vide.</p></div>'}</div>${shop}`;
}

function getHousingLockReason(upgradeId) {
  const upgrade = HOUSING_UPGRADES[upgradeId];
  if (!['village', 'home', 'homeInterior'].includes(state.player.position)) {
    return 'Disponible à Brumeval ou au refuge';
  }
  if (!upgrade.requires.every((requiredId) => state.housing.upgrades.includes(requiredId))) {
    return 'Cabane requise';
  }
  if (state.player.level < upgrade.requiredLevel) {
    return `Niveau ${upgrade.requiredLevel} requis`;
  }
  const bestRelationship = Math.max(...Object.values(state.relationships).map((relationship) => relationship.points));
  if (bestRelationship < upgrade.requiredRelationship) {
    return `Lien de ${upgrade.requiredRelationship} points requis`;
  }
  if (state.player.gold < upgrade.cost) {
    return `Il manque ${upgrade.cost - state.player.gold} pièces`;
  }
  return null;
}

function renderHousingTab() {
  const cards = Object.entries(HOUSING_UPGRADES).map(([upgradeId, upgrade]) => {
    const owned = state.housing.upgrades.includes(upgradeId);
    const lockReason = owned ? null : getHousingLockReason(upgradeId);
    return `<article class="housing-card ${owned ? 'is-owned' : ''}"><div class="housing-card-heading"><span>${owned ? '✓' : upgrade.icon}</span><div><h3>${upgrade.name}</h3><p>${upgrade.description}</p></div></div><div class="housing-benefit">✦ ${upgrade.benefit}</div><div class="housing-card-footer"><span>${owned ? 'Construit' : `● ${upgrade.cost}`}</span>${owned ? '<span class="status-chip">Acquis</span>' : `<button class="button button-secondary" data-action="buy-housing" data-id="${upgradeId}" ${lockReason || state.combat ? 'disabled' : ''}>${lockReason ?? 'Construire'}</button>`}</div></article>`;
  }).join('');
  return `<div class="tab-heading"><div><p class="eyebrow">VOTRE FOYER</p><h2>Habitat</h2></div><span>${state.housing.upgrades.length} / ${Object.keys(HOUSING_UPGRADES).length}</span></div><div class="housing-hero ${state.housing.owned ? 'is-owned' : ''}"><span>${state.housing.owned ? '🏡' : '🏚️'}</span><div><h3>${state.housing.owned ? 'Votre refuge vous attend' : 'Aucun toit pour le moment'}</h3><p>${state.housing.owned ? 'Repos gratuits, productions et bonus permanents.' : 'Terminez des quêtes, puis achetez la cabane de Brann.'}</p></div></div><div class="tab-stack">${cards}</div>`;
}

function renderJournalTab() {
  const entries = state.log.slice(-18).reverse().map((entry) => `<li><span>Jour ${entry.day}</span><p>${escapeHtml(entry.text)}</p></li>`).join('');
  return `<div class="tab-heading"><div><p class="eyebrow">CHRONIQUE COMPLÈTE</p><h2>Journal</h2></div></div><div class="stats-grid"><div><strong>${state.stats.monstersDefeated}</strong><span>Créatures vaincues</span></div><div><strong>${state.stats.questsCompleted}</strong><span>Quêtes terminées</span></div><div><strong>${state.stats.itemsGathered}</strong><span>Ressources récoltées</span></div><div><strong>${state.day}</strong><span>Jours écoulés</span></div></div><div class="full-log"><h3>Historial</h3><ul>${entries}</ul></div><div class="rules-card"><h3>Conseils d’aventurier</h3><p>⚡ Les voyages et actions consomment de l’énergie.</p><p>🛡️ La garde divise les dégâts du prochain coup.</p><p>💞 Une conversation par habitant et par jour renforce votre lien.</p><p>💾 La partie est sauvée après chaque action.</p></div>`;
}

function renderTab() {
  if (activeTab === 'relations') {
    return renderRelationsTab();
  }
  if (activeTab === 'inventory') {
    return renderInventoryTab();
  }
  if (activeTab === 'housing') {
    return renderHousingTab();
  }
  if (activeTab === 'journal') {
    return renderJournalTab();
  }
  return renderQuestsTab();
}

function renderTabs() {
  const tabs = [
    ['quests', '📜', 'Quêtes'],
    ['relations', '💞', 'Liens'],
    ['inventory', '🎒', 'Sac'],
    ['housing', '🏡', 'Habitat'],
    ['journal', '✦', 'Journal']
  ];
  return `<div class="tabs" role="tablist" aria-label="Panneaux du héros">${tabs.map(([tabId, icon, label]) => `<button role="tab" aria-selected="${activeTab === tabId}" class="${activeTab === tabId ? 'is-active' : ''}" data-action="tab" data-id="${tabId}"><span>${icon}</span><small>${label}</small></button>`).join('')}</div>`;
}

function renderGame() {
  app.innerHTML = `
    <header class="topbar">
      <div class="brand"><span class="brand-rune" aria-hidden="true">ᛒ</span><div><strong>BRUMEVAL</strong><small>LES CHRONIQUES DU VAL</small></div></div>
      <div class="topbar-actions"><span class="day-chip">☾ Jour ${state.day}</span><span class="save-status"><i></i> Sauvegarde auto</span><button class="icon-button" data-action="new-game" title="Commencer une nouvelle partie" aria-label="Commencer une nouvelle partie">↻</button></div>
    </header>
    ${state.flags.dawnRestored ? '<div class="victory-banner"><span>🔔</span><div><strong>La cloche d’aube retentit sur Brumeval !</strong><small>Quête principale accomplie. Le val reste ouvert à votre exploration.</small></div></div>' : ''}
    <div class="game-layout">
      <aside class="left-column">${renderCharacter()}${renderObjective()}</aside>
      <main class="center-column">${renderLocation()}${state.combat ? renderCombat() : ''}${renderWorldMap()}${renderAdventureLog()}</main>
      <aside class="right-column panel">${renderTabs()}<section class="tab-panel" role="tabpanel">${renderTab()}</section></aside>
    </div>
    <footer class="footer"><span>BRUMEVAL · PROTOTYPE JOUABLE</span><span>Univers original · Sauvegarde locale · v${GAME_VERSION}</span></footer>`;
}

function render() {
  if (worldView) {
    worldView.destroy();
    worldView = null;
  }
  if (state) {
    renderGame();
    const callbacks = {
      onInteract: handleWorldInteraction,
      onMove: handleWorldMove,
      onDestroy: saveGame
    };
    if (state.player.viewMode === '2d') {
      const canvas = document.querySelector('#world-canvas');
      if (canvas && typeof canvas.getContext === 'function') {
        worldView = new WorldView(canvas, state, callbacks);
        worldView.start();
      }
    } else {
      const container = document.querySelector('#world-3d');
      if (container && typeof container.appendChild === 'function') {
        try {
          worldView = new World3D(container, state, callbacks);
          worldView.start();
        } catch {
          state.player.viewMode = '2d';
          saveGame();
          render();
          showToast('La 3D WebGL est indisponible sur ce dispositif. La vue 2D a été activée.');
        }
      }
    }
  } else if (pendingMigration) {
    renderMigration();
  } else {
    renderStart();
  }
}

function handleWorldMove() {
  const now = Date.now();
  if (now - lastMoveSave > 800) {
    saveGame();
    lastMoveSave = now;
  }
}

function handleWorldInteraction(object) {
  const actions = { npc: 'talk', enemy: 'start-combat', resource: 'gather', rest: 'rest', door: 'enter-door' };
  const action = actions[object.kind];
  if (action) {
    performAction(action, object.id);
  }
}

function performAction(action, id) {
  const actions = {
    travel: travelTo,
    'enter-door': enterDoor,
    talk: talkTo,
    gather: gatherResource,
    'start-combat': startCombat,
    rest,
    'set-view': setViewMode,
    'accept-quest': acceptQuest,
    'complete-quest': completeQuest,
    'track-quest': trackQuest,
    'buy-item': buyItem,
    'sell-item': sellItem,
    'use-item': useItem,
    'buy-housing': buyHousing
  };
  if (action === 'combat') {
    update((current) => combatAction(current, id), () => {
      selectedNpcId = null;
    });
    return;
  }
  if (actions[action]) {
    update((current) => actions[action](current, id), () => {
      if (action === 'talk' || action === 'accept-quest' || action === 'complete-quest') {
        selectedNpcId = action === 'talk' ? id : QUESTS[id].giver;
      } else {
        selectedNpcId = null;
      }
    });
  }
}

function update(mutator, afterUpdate) {
  try {
    state = mutator(state);
    saveGame();
    if (afterUpdate) {
      afterUpdate();
    }
    render();
  } catch (error) {
    showToast(error.message);
  }
}

app.addEventListener('submit', (event) => {
  if (event.target.id === 'migration-form') {
    event.preventDefault();
    const classId = event.target.elements.classId?.value ?? 'guardian';
    try {
      state = applyClassToSave(pendingMigration, classId);
      pendingMigration = null;
      activeTab = 'quests';
      selectedNpcId = null;
      saveGame();
      render();
    } catch (error) {
      showToast(error.message);
    }
    return;
  }
  if (event.target.id !== 'start-form') {
    return;
  }
  event.preventDefault();
  const name = event.target.elements.name.value;
  const classId = event.target.elements.classId?.value ?? 'guardian';
  update(() => createGame(name, classId), () => {
    activeTab = 'quests';
    selectedNpcId = null;
  });
});

app.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) {
    return;
  }
  const action = button.dataset.action;
  const id = button.dataset.id;

  if (action === 'tab') {
    activeTab = id;
    render();
    return;
  }
  if (action === 'close-dialogue') {
    selectedNpcId = null;
    render();
    return;
  }
  if (action === 'open-shop') {
    activeTab = 'inventory';
    render();
    return;
  }
  if (action === 'new-game') {
    if (window.confirm('Commencer une nouvelle partie ? La sauvegarde actuelle sera effacée.')) {
      localStorage.removeItem(STORAGE_KEY);
      state = null;
      selectedNpcId = null;
      activeTab = 'quests';
      render();
    }
    return;
  }

  if (action === 'move') {
    worldView?.nudge(id);
    return;
  }
  if (action === 'interact') {
    worldView?.interact();
    return;
  }
  performAction(action, id);
});

document.addEventListener('keydown', (event) => {
  if (!state?.combat || event.ctrlKey || event.metaKey || event.altKey || ['INPUT', 'TEXTAREA'].includes(event.target.tagName)) {
    return;
  }
  const shortcuts = { a: 'attack', g: 'guard', p: 'potion', r: 'skill', f: 'flee' };
  const action = shortcuts[event.key.toLowerCase()];
  if (action) {
    event.preventDefault();
    update((current) => combatAction(current, action), () => {
      selectedNpcId = null;
    });
  }
});

window.addEventListener?.('beforeunload', () => saveGame());

render();
