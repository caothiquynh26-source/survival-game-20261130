// The pack and the workbench: what the wanderer carries, what a campfire, a
// palisade and a shelter cost, where they can stand, and what eating restores.
// Nothing here touches the canvas; the world asks it, the renderer reads it.

import { BUILD, COSTS, FOOD } from './config.js';

export const SLOT_KEYS = ['1', '2', '3', '4', '5'];

/** The five hotbar slots, in the order the HUD shows them. */
export const SLOTS = [
  { key: '1', kind: 'campfire', label: 'Campfire', cost: '2 wood + 1 stone' },
  { key: '2', kind: 'palisade', label: 'Palisade', cost: '3 wood' },
  { key: '3', kind: 'shelter', label: 'Shelter', cost: '4 wood + 2 stone' },
  { key: '4', kind: 'berry', label: 'Eat berry', cost: '+22 hunger' },
  { key: '5', kind: 'meat', label: 'Eat meat', cost: '+30 hunger' },
];

export function emptyPack() {
  return { wood: 0, stone: 0, berries: 0, meat: 0 };
}

export function canAfford(pack, kind) {
  const cost = COSTS[kind];
  if (!cost) return false;
  return Object.keys(cost).every((item) => pack[item] >= cost[item]);
}

export function pay(pack, kind) {
  const cost = COSTS[kind];
  if (!cost) return false;
  for (const item of Object.keys(cost)) pack[item] -= cost[item];
  return true;
}

/** Is the spot free of resources, other structures and the world's edge? */
export function spotIsFree(state, kind, x, y) {
  const radius = BUILD[kind].radius;
  if (x < radius + 8 || y < radius + 8 || x > state.world.width - radius - 8 || y > state.world.height - radius - 8) return false;
  for (const resource of state.resources) {
    if (!resource.alive) continue;
    const dx = resource.x - x;
    const dy = resource.y - y;
    if (dx * dx + dy * dy < (radius + resource.radius + 6) * (radius + resource.radius + 6)) return false;
  }
  for (const built of state.structures) {
    const dx = built.x - x;
    const dy = built.y - y;
    const other = BUILD[built.kind].radius;
    if (dx * dx + dy * dy < (radius + other + 4) * (radius + other + 4)) return false;
  }
  const px = state.player.x - x;
  const py = state.player.y - y;
  if (px * px + py * py < (radius + state.player.radius + 4) * (radius + state.player.radius + 4)) return false;
  return true;
}

/**
 * Raise a structure in front of the wanderer. Returns the structure, or null
 * when the pack is short or the ground is taken.
 */
export function tryBuild(state, kind) {
  if (!COSTS[kind] || !canAfford(state.pack, kind)) return null;
  const player = state.player;
  const reach = 72;
  const x = player.x + Math.cos(player.facing) * reach;
  const y = player.y + Math.sin(player.facing) * reach;
  if (!spotIsFree(state, kind, x, y)) return null;
  pay(state.pack, kind);
  const built = { kind, x, y, hp: kind === 'palisade' ? 60 : 100, lit: kind === 'campfire', born: state.time };
  state.structures.push(built);
  state.stats.built += 1;
  return built;
}

/** Eat from the pack. Returns the food eaten, or null when there is none. */
export function tryEat(state, kind) {
  if (kind === 'berry' && state.pack.berries > 0) {
    state.pack.berries -= 1;
    return applyFood(state, FOOD.berry);
  }
  if (kind === 'meat' && state.pack.meat > 0) {
    state.pack.meat -= 1;
    return applyFood(state, FOOD.meat);
  }
  return null;
}

function applyFood(state, food) {
  const player = state.player;
  player.hunger = Math.min(100, player.hunger + food.hunger);
  player.health = Math.min(100, player.health + food.health);
  state.stats.eaten += 1;
  return food;
}

/** The nearest lit campfire, and how far the wanderer stands from it. */
export function nearestFire(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const built of state.structures) {
    if (built.kind !== 'campfire' || !built.lit) continue;
    const dx = built.x - state.player.x;
    const dy = built.y - state.player.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = built;
    }
  }
  return { fire: best, distance: bestDistance };
}

/** Does any lit campfire's light reach this point? */
export function insideFirelight(state, x, y) {
  for (const built of state.structures) {
    if (built.kind !== 'campfire' || !built.lit) continue;
    const dx = built.x - x;
    const dy = built.y - y;
    if (dx * dx + dy * dy < BUILD.campfire.light * BUILD.campfire.light) return true;
  }
  return false;
}
