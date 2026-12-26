import { WORLD_MAPS } from './data.js';
import { createTutorialWorld } from './tutorialMap.js';

const tutorialCache = new Map();

export function createCaveSeed(text) {
  let hash = 2166136261;
  for (const character of String(text)) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  }
  return (hash >>> 0) % 1000000000;
}

function getCachedMap(cache, seed, generate) {
  if (!cache.has(seed)) {
    if (cache.size >= 12) {
      cache.delete(cache.keys().next().value);
    }
    cache.set(seed, generate(seed));
  }
  return cache.get(seed);
}

export function getWorldMap(state, locationId) {
  if (locationId === 'village') {
    const seed = state.world?.tutorialSeed ?? createCaveSeed(`${state.player?.name ?? 'Brumeval'}:tutorial`);
    return getCachedMap(tutorialCache, seed, createTutorialWorld);
  }
  return WORLD_MAPS[locationId];
}
