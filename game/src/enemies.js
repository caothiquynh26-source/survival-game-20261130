// The vale's threat: grey wolves that slip out of the treeline at nightfall.
// They hunt the wanderer, but they fear firelight — a wolf will circle a lit
// campfire rather than step into its glow — and they break off, briefly, when
// an axe swing lands. Palisades are solid to them: they walk around, not through.

import { BUILD, WOLF } from './config.js';
import { insideFirelight } from './crafting.js';

/** How many wolves the night of `day` sends (day 1 sends two). */
export function wolvesForNight(day) {
  return 1 + day;
}

/** Slip one wolf in at a treeline point away from the wanderer. */
export function spawnWolf(state, random) {
  const player = state.player;
  let x = 0;
  let y = 0;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const edge = Math.floor(random() * 4);
    if (edge === 0) { x = random() * state.world.width; y = 40; }
    else if (edge === 1) { x = random() * state.world.width; y = state.world.height - 40; }
    else if (edge === 2) { x = 40; y = random() * state.world.height; }
    else { x = state.world.width - 40; y = random() * state.world.height; }
    const dx = x - player.x;
    const dy = y - player.y;
    if (dx * dx + dy * dy > 500 * 500) break;
  }
  state.wolves.push({
    x, y,
    hp: WOLF.hp,
    facing: Math.atan2(player.y - y, player.x - x),
    mode: 'stalk',
    biteCooldown: 0,
    fleeTime: 0,
    circleAngle: random() * Math.PI * 2,
    circleDir: random() < 0.5 ? 1 : -1,
    howled: false,
    stepPhase: random() * Math.PI * 2,
  });
}

/** Send the night's pack in, and warn the wanderer. */
export function releaseNightPack(state, random) {
  const count = wolvesForNight(state.day);
  for (let i = 0; i < count; i += 1) spawnWolf(state, random);
  state.message = count === 1 ? 'Night falls — a wolf is hunting!' : `Night falls — ${count} wolves are hunting!`;
  state.messageTime = 3.5;
}

/** Push a point out of every solid circle (palisades, campfires, shelters). */
export function pushOutOfStructures(state, x, y, radius) {
  let px = x;
  let py = y;
  for (const built of state.structures) {
    const solid = BUILD[built.kind].radius;
    const dx = px - built.x;
    const dy = py - built.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const min = solid + radius;
    if (distance > 0.001 && distance < min) {
      px = built.x + (dx / distance) * min;
      py = built.y + (dy / distance) * min;
    }
  }
  return { x: px, y: py };
}

/**
 * One wolf, one step. Returns 'bite' when it lands a bite on the wanderer.
 * `onHowl` is called once per wolf, the first time it closes in at night.
 */
export function updateWolf(state, wolf, dt, random, onHowl) {
  const player = state.player;
  wolf.biteCooldown = Math.max(0, wolf.biteCooldown - dt);
  if (wolf.fleeTime > 0) wolf.fleeTime -= dt;

  const dx = player.x - wolf.x;
  const dy = player.y - wolf.y;
  const distance = Math.sqrt(dx * dx + dy * dy) || 1;
  const playerLit = insideFirelight(state, player.x, player.y);
  const wolfLit = insideFirelight(state, wolf.x, wolf.y);

  let speed = 0;
  let targetX = player.x;
  let targetY = player.y;

  if (wolf.fleeTime > 0) {
    // A struck wolf breaks off and runs for the treeline.
    targetX = wolf.x - dx;
    targetY = wolf.y - dy;
    speed = WOLF.speed * 1.15;
    wolf.mode = 'flee';
  } else if (wolfLit && distance > WOLF.fireFear * 0.55) {
    // Inside the firelight a wolf keeps its distance, circling the glow.
    wolf.mode = 'circle';
    wolf.circleAngle += wolf.circleDir * dt * 0.7;
    targetX = player.x + Math.cos(wolf.circleAngle) * WOLF.fireFear;
    targetY = player.y + Math.sin(wolf.circleAngle) * WOLF.fireFear;
    speed = WOLF.stalkSpeed;
  } else if (distance < WOLF.senseRange || state.phase === 'night') {
    if (playerLit && distance < WOLF.fireFear) {
      // The wanderer is safe in the light: the wolf holds at the fire's edge.
      wolf.mode = 'circle';
      wolf.circleAngle += wolf.circleDir * dt * 0.7;
      const fire = nearestFirePoint(state);
      const fx = fire ? fire.x : player.x;
      const fy = fire ? fire.y : player.y;
      const fa = Math.atan2(wolf.y - fy, wolf.x - fx);
      targetX = fx + Math.cos(fa + wolf.circleDir * dt * 0.7) * WOLF.fireFear;
      targetY = fy + Math.sin(fa + wolf.circleDir * dt * 0.7) * WOLF.fireFear;
      speed = WOLF.stalkSpeed;
    } else {
      wolf.mode = 'chase';
      speed = WOLF.speed;
      if (!wolf.howled && distance < 380) {
        wolf.howled = true;
        onHowl();
      }
    }
  } else {
    wolf.mode = 'stalk';
    speed = WOLF.stalkSpeed * 0.5;
  }

  const tx = targetX - wolf.x;
  const ty = targetY - wolf.y;
  const tDistance = Math.sqrt(tx * tx + ty * ty) || 1;
  if (tDistance > 4) {
    wolf.x += (tx / tDistance) * speed * dt;
    wolf.y += (ty / tDistance) * speed * dt;
    wolf.facing = Math.atan2(ty, tx);
  }
  const pushed = pushOutOfStructures(state, wolf.x, wolf.y, WOLF.radius);
  wolf.x = Math.max(WOLF.radius, Math.min(state.world.width - WOLF.radius, pushed.x));
  wolf.y = Math.max(WOLF.radius, Math.min(state.world.height - WOLF.radius, pushed.y));
  wolf.stepPhase += dt * (speed > 0 ? 9 : 3);

  if (wolf.mode === 'chase' && distance < WOLF.radius + player.radius + 10 && wolf.biteCooldown <= 0) {
    wolf.biteCooldown = WOLF.biteCooldown;
    return 'bite';
  }
  return null;
}

function nearestFirePoint(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const built of state.structures) {
    if (built.kind !== 'campfire' || !built.lit) continue;
    const dx = built.x - state.player.x;
    const dy = built.y - state.player.y;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = built;
    }
  }
  return best;
}

/** Step every wolf; returns the events it caused (bites, deaths are handled by the world). */
export function updateWolves(state, dt, random, events) {
  const bites = [];
  for (const wolf of state.wolves) {
    if (wolf.hp <= 0) continue;
    const result = updateWolf(state, wolf, dt, random, () => events.push('howl'));
    if (result === 'bite') bites.push(wolf);
  }
  return bites;
}
