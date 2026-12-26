import { CLASSES, ENEMIES, NPCS, RESOURCES } from './data.js';
import { getWorldMap } from './worldGeneration.js';
import { getNearbyObstacles, getVisibleChunkContents } from './worldChunks.js';

export const TILE_SIZE = 48;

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

const DIRECTION_VECTORS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

export function getMapObjects(state) {
  const map = getWorldMap(state, state.player.position);
  if (!map) {
    return [];
  }
  return map.objects.map((object) => {
    if (object.kind === 'npc') {
      const npc = NPCS[object.id];
      return { ...object, name: npc.name, icon: npc.icon, label: `Parler à ${npc.name}` };
    }
    if (object.kind === 'enemy') {
      const enemy = ENEMIES[object.id];
      return { ...object, name: enemy.name, icon: enemy.icon, label: `Combattre ${enemy.name}` };
    }
    if (object.kind === 'resource') {
      const resource = RESOURCES[object.id];
      return { ...object, name: resource.name, icon: resource.icon, label: `Récolter · ${resource.name}` };
    }
    if (object.kind === 'door') {
      return { ...object, label: `${object.exit ? 'Sortir' : 'Entrer'} · ${object.name}` };
    }
    return { ...object, label: `Se reposer · ${object.name}` };
  });
}

export function getObjectPixelPosition(object) {
  return {
    x: object.x * TILE_SIZE + TILE_SIZE / 2,
    y: object.y * TILE_SIZE + TILE_SIZE / 2
  };
}

export function isPositionBlocked(map, x, y, radius = 14) {
  if (x < radius || y < radius || x > map.cols * TILE_SIZE - radius || y > map.rows * TILE_SIZE - radius) {
    return true;
  }
  return getNearbyObstacles(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)).some((obstacle) => {
    const left = obstacle.x * TILE_SIZE - radius;
    const right = (obstacle.x + obstacle.w) * TILE_SIZE + radius;
    const top = obstacle.y * TILE_SIZE - radius;
    const bottom = (obstacle.y + obstacle.h) * TILE_SIZE + radius;
    return x > left && x < right && y > top && y < bottom;
  });
}

function getDirection(dx, dy, previous) {
  if (dx === 0 && dy === 0) {
    return previous;
  }
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx > 0 ? 'right' : 'left';
  }
  return dy > 0 ? 'down' : 'up';
}

export function moveAvatar(map, avatar, dx, dy) {
  const direction = getDirection(dx, dy, avatar.direction);
  const diagonalScale = dx !== 0 && dy !== 0 ? Math.SQRT1_2 : 1;
  const stepX = dx * diagonalScale;
  const stepY = dy * diagonalScale;
  const candidates = [
    { x: avatar.x + stepX, y: avatar.y + stepY },
    { x: avatar.x + stepX, y: avatar.y },
    { x: avatar.x, y: avatar.y + stepY }
  ];
  const destination = candidates.find((candidate) => !isPositionBlocked(map, candidate.x, candidate.y));
  return {
    x: destination?.x ?? avatar.x,
    y: destination?.y ?? avatar.y,
    direction
  };
}

export function getNearbyObject(state, avatar, radius = 76) {
  const nearby = getMapObjects(state).map((object) => {
    const position = getObjectPixelPosition(object);
    return {
      ...object,
      pixelX: position.x,
      pixelY: position.y,
      distance: Math.hypot(avatar.x - position.x, avatar.y - position.y)
    };
  }).filter((object) => object.distance <= radius).sort((a, b) => a.distance - b.distance);
  return nearby[0] ?? null;
}

export class WorldView {
  constructor(canvas, state, callbacks = {}) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.state = state;
    this.callbacks = callbacks;
    this.map = getWorldMap(state, state.player.position);
    this.viewWidth = this.map.layout === 'tutorial-1km2' ? 960 : this.map.cols * TILE_SIZE;
    this.viewHeight = this.map.layout === 'tutorial-1km2' ? 528 : this.map.rows * TILE_SIZE;
    this.canvas.width = this.viewWidth;
    this.canvas.height = this.viewHeight;
    this.keys = new Set();
    this.frame = null;
    this.lastTime = 0;
    this.destroyed = false;
    this.nearbyKey = null;
    this.prompt = document.querySelector('#world-prompt');
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.handleBlur = this.handleBlur.bind(this);
    this.handleCanvasClick = this.handleCanvasClick.bind(this);
    this.animate = this.animate.bind(this);
  }

  start() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.canvas.addEventListener('click', this.handleCanvasClick);
    this.draw(0);
    this.updatePrompt();
    this.frame = window.requestAnimationFrame(this.animate);
  }

  destroy() {
    this.destroyed = true;
    if (this.frame !== null) {
      window.cancelAnimationFrame(this.frame);
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('click', this.handleCanvasClick);
    this.callbacks.onDestroy?.();
  }

  handleBlur() {
    this.keys.clear();
  }

  handleCanvasClick() {
    this.interact();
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

  animate(time) {
    if (this.destroyed) {
      return;
    }
    const delta = this.lastTime ? Math.min(40, time - this.lastTime) : 0;
    this.lastTime = time;
    if (!this.state.combat && this.keys.size > 0 && delta > 0) {
      let dx = 0;
      let dy = 0;
      this.keys.forEach((direction) => {
        const vector = DIRECTION_VECTORS[direction];
        dx += vector.x;
        dy += vector.y;
      });
      const speed = 0.17 * delta;
      const previous = this.state.player.avatar;
      const moved = moveAvatar(this.map, previous, dx * speed, dy * speed);
      this.state.player.avatar = moved;
      if (moved.x !== previous.x || moved.y !== previous.y) {
        this.callbacks.onMove?.(moved);
      }
    }
    this.draw(time);
    this.updatePrompt();
    this.frame = window.requestAnimationFrame(this.animate);
  }

  nudge(direction) {
    if (this.state.combat || !DIRECTION_VECTORS[direction]) {
      return;
    }
    const vector = DIRECTION_VECTORS[direction];
    const previous = this.state.player.avatar;
    const moved = moveAvatar(this.map, previous, vector.x * 32, vector.y * 32);
    this.state.player.avatar = moved;
    this.callbacks.onMove?.(moved);
    this.draw(this.lastTime);
    this.updatePrompt();
  }

  interact() {
    if (this.state.combat) {
      return;
    }
    const nearby = getNearbyObject(this.state, this.state.player.avatar);
    if (nearby) {
      this.callbacks.onInteract?.(nearby);
    }
  }

  updatePrompt() {
    if (!this.prompt) {
      return;
    }
    const nearby = this.state.combat ? null : getNearbyObject(this.state, this.state.player.avatar);
    const key = nearby ? `${nearby.kind}:${nearby.id}` : 'none';
    if (key === this.nearbyKey) {
      return;
    }
    this.nearbyKey = key;
    this.prompt.textContent = this.state.combat
      ? '⚔️ Combat en cours : choisissez une action sous la carte.'
      : nearby
        ? `${nearby.icon} ${nearby.label} — touche E, Espace ou cliquez sur la carte.`
        : 'ZQSD, WASD ou flèches pour vous déplacer · E pour interagir';
    this.prompt.classList.toggle('is-active', Boolean(nearby));
  }

  draw(time) {
    const context = this.context;
    const width = this.canvas.width;
    const height = this.canvas.height;
    const worldWidth = this.map.cols * TILE_SIZE;
    const worldHeight = this.map.rows * TILE_SIZE;
    const avatar = this.state.player.avatar;
    const cameraX = Math.max(0, Math.min(worldWidth - width, avatar.x - width / 2));
    const cameraY = Math.max(0, Math.min(worldHeight - height, avatar.y - height / 2));
    this.viewBounds = {
      left: cameraX,
      right: cameraX + width,
      top: cameraY,
      bottom: cameraY + height
    };
    context.clearRect(0, 0, width, height);
    context.fillStyle = this.map.ground;
    context.fillRect(0, 0, width, height);
    context.save();
    context.translate(-cameraX, -cameraY);

    context.strokeStyle = 'rgba(255,255,255,0.025)';
    context.lineWidth = 1;
    const firstColumn = Math.max(0, Math.floor(cameraX / TILE_SIZE));
    const lastColumn = Math.min(this.map.cols, Math.ceil((cameraX + width) / TILE_SIZE));
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      context.beginPath();
      context.moveTo(column * TILE_SIZE, cameraY);
      context.lineTo(column * TILE_SIZE, cameraY + height);
      context.stroke();
    }
    const firstRow = Math.max(0, Math.floor(cameraY / TILE_SIZE));
    const lastRow = Math.min(this.map.rows, Math.ceil((cameraY + height) / TILE_SIZE));
    for (let row = firstRow; row <= lastRow; row += 1) {
      context.beginPath();
      context.moveTo(cameraX, row * TILE_SIZE);
      context.lineTo(cameraX + width, row * TILE_SIZE);
      context.stroke();
    }

    const chunks = getVisibleChunkContents(
      this.map,
      Math.floor(avatar.x / TILE_SIZE),
      Math.floor(avatar.y / TILE_SIZE),
      2
    );
    chunks.forEach((chunk) => chunk.groundPatches.forEach((patch) => this.drawGroundPatch(patch)));
    (this.map.groundPatches ?? []).forEach((patch) => this.drawGroundPatch(patch));
    chunks.forEach((chunk) => chunk.structures.forEach((structure) => this.drawStructure(structure)));
    (this.map.structures ?? []).forEach((structure) => this.drawStructure(structure));
    const nearby = this.state.combat ? null : getNearbyObject(this.state, avatar);
    this.map.obstacles.forEach((obstacle) => this.drawObstacle(obstacle, time));
    chunks.forEach((chunk) => chunk.obstacles.forEach((obstacle) => this.drawObstacle(obstacle, time)));
    (this.map.props ?? []).forEach((prop) => this.drawProp(prop));
    chunks.forEach((chunk) => chunk.props.forEach((prop) => this.drawProp(prop)));
    this.map.decorations.forEach((decoration) => {
      this.drawEmoji(decoration.icon, decoration.x * TILE_SIZE + TILE_SIZE / 2, decoration.y * TILE_SIZE + TILE_SIZE / 2, 25);
    });
    chunks.forEach((chunk) => chunk.decorations.forEach((decoration) => {
      this.drawEmoji(decoration.icon, decoration.x * TILE_SIZE + TILE_SIZE / 2, decoration.y * TILE_SIZE + TILE_SIZE / 2, 25);
    }));
    this.drawHousingDetails();

    const drawables = getMapObjects(this.state).map((object) => ({
      type: 'object',
      y: object.y * TILE_SIZE + TILE_SIZE / 2,
      object
    }));
    drawables.push({ type: 'player', y: avatar.y });
    drawables.sort((a, b) => a.y - b.y);
    drawables.forEach((drawable) => {
      if (drawable.type === 'player') {
        this.drawPlayer(time);
      } else {
        this.drawObject(drawable.object, nearby);
      }
    });
    context.restore();
  }

  drawGroundPatch(patch) {
    const context = this.context;
    const x = patch.x * TILE_SIZE;
    const y = patch.y * TILE_SIZE;
    const width = patch.w * TILE_SIZE;
    const height = patch.h * TILE_SIZE;
    context.fillStyle = patch.color ?? '#8b8173';
    context.fillRect(x, y, width, height);
    if (patch.texture === 'pavers') {
      const bounds = this.viewBounds ?? { left: x, right: x + width, top: y, bottom: y + height };
      const left = Math.max(x, bounds.left);
      const right = Math.min(x + width, bounds.right);
      const top = Math.max(y, bounds.top);
      const bottom = Math.min(y + height, bounds.bottom);
      if (left >= right || top >= bottom) {
        return;
      }
      context.strokeStyle = 'rgba(45,40,35,0.28)';
      context.lineWidth = 1;
      const firstLineX = x + 24 + Math.max(0, Math.ceil((left - x - 24) / 24)) * 24;
      for (let lineX = firstLineX; lineX < right; lineX += 24) {
        context.beginPath();
        context.moveTo(lineX, top);
        context.lineTo(lineX, bottom);
        context.stroke();
      }
      const firstLineY = y + 24 + Math.max(0, Math.ceil((top - y - 24) / 24)) * 24;
      for (let lineY = firstLineY; lineY < bottom; lineY += 24) {
        context.beginPath();
        context.moveTo(left, lineY);
        context.lineTo(right, lineY);
        context.stroke();
      }
    }
  }

  drawStructure(structure) {
    if (structure.type !== 'house') {
      return;
    }
    const context = this.context;
    const x = structure.x * TILE_SIZE;
    const y = structure.y * TILE_SIZE;
    const width = structure.w * TILE_SIZE;
    const height = structure.h * TILE_SIZE;
    context.fillStyle = '#6a4f35';
    context.fillRect(x, y, width, height);
    context.strokeStyle = 'rgba(43,28,18,0.35)';
    context.lineWidth = 2;
    for (let lineY = y + 12; lineY < y + height; lineY += 12) {
      context.beginPath();
      context.moveTo(x, lineY);
      context.lineTo(x + width, lineY);
      context.stroke();
    }
  }

  drawProp(prop) {
    const icons = {
      well: '⛲',
      stall: '⚖️',
      lantern: '🏮',
      fence: '🚧',
      banner: '🚩',
      crate: '📦',
      barrel: '🛢️'
    };
    this.drawEmoji(icons[prop.type] ?? prop.icon, (prop.x + 0.5) * TILE_SIZE, (prop.y + 0.5) * TILE_SIZE, prop.type === 'stall' ? 40 : 30);
  }

  drawObstacle(obstacle, time) {
    const context = this.context;
    const x = obstacle.x * TILE_SIZE;
    const y = obstacle.y * TILE_SIZE;
    const width = obstacle.w * TILE_SIZE;
    const height = obstacle.h * TILE_SIZE;
    if (obstacle.type === 'water') {
      context.fillStyle = '#245d6c';
      context.fillRect(x, y, width, height);
      context.strokeStyle = 'rgba(105,169,183,0.45)';
      context.lineWidth = 2;
      for (let line = 1; line < obstacle.h * 2; line += 1) {
        const offset = Math.sin(time / 900 + line) * 5;
        context.beginPath();
        context.moveTo(x + 12 + offset, y + line * 24);
        context.lineTo(x + width - 12 + offset, y + line * 24);
        context.stroke();
      }
      return;
    }
    if (obstacle.type === 'trees') {
      context.fillStyle = 'rgba(5,25,18,0.35)';
      context.fillRect(x + 5, y + 8, width - 10, height - 8);
      for (let treeX = x + 24; treeX < x + width; treeX += 48) {
        for (let treeY = y + 24; treeY < y + height; treeY += 48) {
          this.drawEmoji('🌲', treeX, treeY, 38);
        }
      }
      return;
    }
    if (obstacle.type === 'wall') {
      context.fillStyle = '#4b382b';
      context.fillRect(x, y, width, height);
      context.fillStyle = '#b7a47d';
      context.fillRect(x + 4, y + 4, Math.max(0, width - 8), Math.max(0, height - 8));
      context.fillStyle = '#6b4a32';
      context.fillRect(x, y + height - 7, width, 7);
      return;
    }
    if (obstacle.type === 'caveWall') {
      context.fillStyle = '#24232a';
      context.fillRect(x, y, width, height);
      context.strokeStyle = '#4a4654';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x, y + height);
      for (let point = 0; point <= obstacle.w * 2; point += 1) {
        const offset = (point + obstacle.x + obstacle.y) % 2 ? 7 : 15;
        context.lineTo(x + point * 24, y + offset);
      }
      context.lineTo(x + width, y + height);
      context.stroke();
      return;
    }
    if (obstacle.type === 'rock') {
      context.fillStyle = 'rgba(0,0,0,0.25)';
      context.fillRect(x + 5, y + 8, width - 10, height - 8);
      this.drawEmoji('🪨', x + width / 2, y + height / 2, 36);
      return;
    }
    if (obstacle.type === 'houseWall') {
      context.fillStyle = '#3a2b22';
      context.fillRect(x, y, width, height);
      context.fillStyle = '#b7a47d';
      context.fillRect(x + 3, y + 3, Math.max(0, width - 6), Math.max(0, height - 6));
      context.fillStyle = '#6b4a32';
      if (width >= height) {
        context.fillRect(x, y + height - 7, width, 7);
      } else {
        context.fillRect(x + width - 7, y, 7, height);
      }
      return;
    }
    if (obstacle.type === 'furniture') {
      const icons = { shelf: '📚', table: '🍽️', fireplace: '🔥', counter: '🍲', bed: '🛏️' };
      context.fillStyle = 'rgba(0,0,0,0.3)';
      context.fillRect(x + 5, y + 7, width, height);
      context.fillStyle = obstacle.variant === 'fireplace' ? '#716a68' : '#6a4a32';
      context.fillRect(x + 3, y + 3, width - 6, height - 6);
      this.drawEmoji(icons[obstacle.variant] ?? '🪵', x + width / 2, y + height / 2, 28);
      return;
    }
    if (obstacle.type === 'house') {
      context.fillStyle = '#2b2522';
      context.fillRect(x - 5, y - 7, width + 10, 24);
      context.fillStyle = '#6a5138';
      context.fillRect(x, y + 12, width, height - 12);
      context.fillStyle = '#2d241d';
      context.fillRect(x + width / 2 - 13, y + height - 32, 26, 32);
      context.fillStyle = '#d8b76e';
      context.fillRect(x + 18, y + 28, 18, 18);
      context.fillRect(x + width - 36, y + 28, 18, 18);
      return;
    }
    context.fillStyle = '#716a78';
    context.fillRect(x + 10, y + 5, 28, 40);
    context.fillStyle = '#928a9b';
    context.fillRect(x + 6, y, 36, 9);
  }

  drawHousingDetails() {
    if (this.state.player.position !== 'home') {
      return;
    }
    if (this.state.housing.upgrades.includes('garden')) {
      this.drawEmoji('🌱', 3 * TILE_SIZE + 24, 4 * TILE_SIZE + 24, 34);
    }
    if (this.state.housing.upgrades.includes('workshop')) {
      this.drawEmoji('🔨', 16 * TILE_SIZE + 24, 4 * TILE_SIZE + 24, 32);
    }
    if (this.state.housing.upgrades.includes('commonRoom')) {
      this.drawEmoji('💞', 12 * TILE_SIZE + 24, 6 * TILE_SIZE + 24, 25);
    }
  }

  drawObject(object, nearby) {
    const context = this.context;
    const position = getObjectPixelPosition(object);
    const isNearby = nearby?.kind === object.kind && nearby?.id === object.id;
    context.fillStyle = 'rgba(0,0,0,0.28)';
    context.beginPath();
    context.ellipse(position.x, position.y + 17, 18, 7, 0, 0, Math.PI * 2);
    context.fill();
    if (isNearby) {
      context.strokeStyle = this.map.accent;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(position.x, position.y, 29 + Math.sin(this.lastTime / 180) * 2, 0, Math.PI * 2);
      context.stroke();
    }
    this.drawEmoji(object.icon, position.x, position.y - 5, 34);
    context.fillStyle = isNearby ? '#f0d58e' : 'rgba(237,240,232,0.78)';
    context.font = '10px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(object.name, position.x, position.y + 29);
  }

  drawPlayer(time) {
    const context = this.context;
    const avatar = this.state.player.avatar;
    const heroClass = CLASSES[this.state.player.classId] ?? CLASSES.guardian;
    const bob = this.keys.size > 0 && !this.state.combat ? Math.sin(time / 90) * 2 : 0;
    const x = avatar.x;
    const y = avatar.y + bob;
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.ellipse(x, avatar.y + 17, 17, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = heroClass.color;
    context.beginPath();
    context.arc(x, y + 3, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e7c9a5';
    context.beginPath();
    context.arc(x, y - 12, 9, 0, Math.PI * 2);
    context.fill();
    const vector = DIRECTION_VECTORS[avatar.direction] ?? DIRECTION_VECTORS.down;
    context.fillStyle = '#27332d';
    context.beginPath();
    context.arc(x + vector.x * 6, y - 12 + vector.y * 6, 2.5, 0, Math.PI * 2);
    context.fill();
    this.drawEmoji(heroClass.icon, x, y - 36, 17);
    context.fillStyle = '#f2e8ce';
    context.font = 'bold 11px system-ui, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(this.state.player.name, x, y + 31);
  }

  drawEmoji(icon, x, y, size) {
    this.context.font = `${size}px system-ui, sans-serif`;
    this.context.textAlign = 'center';
    this.context.textBaseline = 'middle';
    this.context.fillText(icon, x, y);
  }
}
