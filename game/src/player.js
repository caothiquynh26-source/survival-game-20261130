// The wanderer: a hooded figure with a lantern, an axe and a pack. This file
// owns movement (with collision against trees, rocks, palisades and the vale's
// edge), the axe swing and the gathering channel. The world calls it each step.

import { BUILD, PLAYER, RESOURCE } from './config.js';
import { pushOutOfStructures } from './enemies.js';

/** Move the wanderer by the input's axes, sliding around solid things. */
export function movePlayer(state, input, dt) {
  const player = state.player;
  const speed = state.rain.active ? PLAYER.rainSpeed : PLAYER.speed;
  let mx = input.mx;
  let my = input.my;
  const length = Math.sqrt(mx * mx + my * my);
  if (length > 1) {
    mx /= length;
    my /= length;
  }
  player.moving = length > 0.05;
  if (player.moving) player.facing = Math.atan2(my, mx);
  player.x += mx * speed * dt;
  player.y += my * speed * dt;

  // Trees and rocks are solid; bushes are soft and can be walked through.
  for (const resource of state.resources) {
    if (!resource.alive || resource.kind === 'bush') continue;
    const dx = player.x - resource.x;
    const dy = player.y - resource.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const min = resource.radius * 0.7 + PLAYER.radius;
    if (distance > 0.001 && distance < min) {
      player.x = resource.x + (dx / distance) * min;
      player.y = resource.y + (dy / distance) * min;
    }
  }
  const pushed = pushOutOfStructures(state, player.x, player.y, PLAYER.radius);
  player.x = pushed.x;
  player.y = pushed.y;
  player.x = Math.max(PLAYER.radius, Math.min(state.world.width - PLAYER.radius, player.x));
  player.y = Math.max(PLAYER.radius, Math.min(state.world.height - PLAYER.radius, player.y));
  if (player.moving) player.stepPhase += dt * 10;
}

/** The nearest resource the wanderer can reach from where they stand. */
export function nearestReachableResource(state) {
  const player = state.player;
  let best = null;
  let bestDistance = Infinity;
  for (const resource of state.resources) {
    if (!resource.alive) continue;
    const dx = resource.x - player.x;
    const dy = resource.y - player.y;
    const distance = Math.sqrt(dx * dx + dy * dy) - resource.radius;
    if (distance < PLAYER.gatherRange && distance < bestDistance) {
      bestDistance = distance;
      best = resource;
    }
  }
  return best;
}

/**
 * Work the gathering channel: while the gather key (or a clicked resource) is
 * held near a resource, the channel fills; each full channel takes one yield.
 * Returns the resource that gave something up, or null.
 */
export function gatherStep(state, input, dt) {
  const player = state.player;
  const target = input.gatherTarget ?? nearestReachableResource(state);
  const inRange = target && target.alive
    && Math.hypot(target.x - player.x, target.y - player.y) - target.radius < PLAYER.gatherRange;
  if (!input.gather || !inRange) {
    player.gatherTime = 0;
    player.gatherTarget = null;
    return null;
  }
  player.gatherTarget = target;
  player.facing = Math.atan2(target.y - player.y, target.x - player.x);
  player.gatherTime += dt;
  if (player.gatherTime < PLAYER.gatherSeconds) return null;
  player.gatherTime = 0;
  const spec = RESOURCE[target.kind];
  const amount = spec.yields;
  state.pack[spec.kind] += amount;
  state.stats.gathered += amount;
  target.hits -= 1;
  if (target.hits <= 0) {
    target.alive = false;
    target.regrowDay = state.day + 1;
  }
  return { resource: target, amount, kind: spec.kind };
}

/**
 * Swing the axe toward `angle`. The world only calls this on a fresh press,
 * and only when the cooldown has run out. Returns the wolves it caught.
 * The swing itself is drawn for a quarter of a second.
 */
export function attackStep(state, angle) {
  const player = state.player;
  player.attackCooldown = PLAYER.attackCooldown;
  player.swingTime = 0.28;
  player.facing = angle;
  player.swingAngle = angle;
  const hits = [];
  for (const wolf of state.wolves) {
    if (wolf.hp <= 0) continue;
    const dx = wolf.x - player.x;
    const dy = wolf.y - player.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance > PLAYER.attackRange + wolfRadius(wolf)) continue;
    let difference = Math.atan2(dy, dx) - angle;
    while (difference > Math.PI) difference -= Math.PI * 2;
    while (difference < -Math.PI) difference += Math.PI * 2;
    if (Math.abs(difference) > PLAYER.attackArc) continue;
    wolf.hp -= PLAYER.attackDamage;
    wolf.fleeTime = 1.4;
    wolf.x += (dx / (distance || 1)) * 26;
    wolf.y += (dy / (distance || 1)) * 26;
    hits.push(wolf);
  }
  return hits;
}

function wolfRadius(wolf) {
  return 18;
}
