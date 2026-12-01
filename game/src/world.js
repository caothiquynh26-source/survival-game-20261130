// Fernlight Vale itself: the state, the clock, and one fixed step of the rules.
// The world owns the day/night cycle, hunger and health, the rain, the wolves'
// comings and goings, and the particles — everything the renderer draws and
// the screenshots stage. Input arrives as one small object per step, so the
// live game and the screenshot autopilot drive the same rules.

import {
  BUILD, DAY_LENGTH, PHASES, PLAYER, RESOURCE, SPAWN, WIN_DAY, WORLD,
} from './config.js';
import { createRandom, range } from './random.js';
import { attackStep, gatherStep, movePlayer } from './player.js';
import { releaseNightPack, updateWolves } from './enemies.js';
import { emptyPack, nearestFire, tryBuild, tryEat } from './crafting.js';

export const EVENT_NONE = 0;
export const EVENT_GATHER = 1;
export const EVENT_BUILD = 2;
export const EVENT_HIT = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;
export const EVENT_WOLF_DOWN = 32;
export const EVENT_EAT = 64;
export const EVENT_HOWL = 128;

export function createWorld(random) {
  const world = {
    random,
    state: null,
    reset(seed) {
      const rng = seed === undefined ? random : createRandom(seed);
      world.random = rng;
      world.state = freshState(rng);
      return world.state;
    },
    step(dt, input) {
      return stepWorld(world.state, world.random, dt, input);
    },
  };
  world.reset();
  return world;
}

function freshState(random) {
  const state = {
    world: WORLD,
    time: 0,
    day: 1,
    phase: 'day',
    phaseTime: 0,
    rain: { active: false, until: 0, nextRollDay: 1 },
    player: {
      x: WORLD.width / 2,
      y: WORLD.height / 2,
      radius: PLAYER.radius,
      facing: -Math.PI / 2,
      moving: false,
      stepPhase: 0,
      health: PLAYER.maxHealth,
      hunger: PLAYER.maxHunger,
      attackCooldown: 0,
      swingTime: 0,
      swingAngle: 0,
      gatherTime: 0,
      gatherTarget: null,
      invulnerable: 0,
    },
    pack: emptyPack(),
    resources: [],
    structures: [],
    wolves: [],
    particles: [],
    floaters: [],
    stats: { gathered: 0, built: 0, wolvesDown: 0, eaten: 0 },
    message: 'Gather wood, stone and berries before dark.',
    messageTime: 4,
    over: false,
    won: false,
    score: 0,
  };
  scatterResources(state, random);
  scatterDecor(state, random);
  return state;
}

/** Trees, rocks and berry bushes, spread with room to walk between them. */
function scatterResources(state, random) {
  const placed = [];
  function place(kind, count, minGap) {
    for (let i = 0; i < count; i += 1) {
      let x = 0;
      let y = 0;
      let ok = false;
      for (let attempt = 0; attempt < 40 && !ok; attempt += 1) {
        x = range(random, 90, WORLD.width - 90);
        y = range(random, 90, WORLD.height - 90);
        ok = Math.hypot(x - WORLD.width / 2, y - WORLD.height / 2) > 130;
        for (const other of placed) {
          if (Math.hypot(x - other.x, y - other.y) < minGap) { ok = false; break; }
        }
      }
      const spec = RESOURCE[kind];
      placed.push({ kind, x, y, radius: spec.radius, hits: spec.hits, maxHits: spec.hits, alive: true, regrowDay: 0, sway: random() * Math.PI * 2 });
      state.resources.push(placed[placed.length - 1]);
    }
  }
  place('tree', SPAWN.trees, 110);
  place('rock', SPAWN.rocks, 120);
  place('bush', SPAWN.bushes, 130);
}

/** Grass tufts, flowers, pebbles and mushrooms: pure decoration, seeded once. */
function scatterDecor(state, random) {
  state.decor = [];
  for (let i = 0; i < 420; i += 1) {
    state.decor.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      kind: random() < 0.62 ? 'tuft' : random() < 0.75 ? 'flower' : random() < 0.92 ? 'pebble' : 'mushroom',
      shade: random(),
      phase: random() * Math.PI * 2,
    });
  }
  state.fireflies = [];
  for (let i = 0; i < 26; i += 1) {
    state.fireflies.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      phase: random() * Math.PI * 2,
      speed: 0.4 + random() * 0.8,
    });
  }
}

/** Which phase the clock is in, and how far through it. */
export function phaseAt(timeOfDay) {
  if (timeOfDay < PHASES.day[1]) return 'day';
  if (timeOfDay < PHASES.dusk[1]) return 'dusk';
  if (timeOfDay < PHASES.night[1]) return 'night';
  return 'dawn';
}

/** 1 in full daylight, 0.22 at the dead of night. */
export function lightLevel(state) {
  const tod = state.time % DAY_LENGTH;
  if (tod < 78) return 1;
  if (tod < 95) return 1 - ((tod - 78) / 17) * 0.72;
  if (tod < 138) return 0.28;
  if (tod < 150) return 0.28 + ((tod - 138) / 12) * 0.72;
  return 1;
}

/** The sun/moon dial: 0 at dawn, 0.5 at dusk, 1 at the next dawn. */
export function dialPosition(state) {
  return (state.time % DAY_LENGTH) / DAY_LENGTH;
}

function stepWorld(state, random, dt, input) {
  let events = EVENT_NONE;
  if (state.over || state.won) {
    updateParticles(state, dt);
    return events;
  }

  const previousPhase = state.phase;
  state.time += dt;
  const tod = state.time % DAY_LENGTH;
  state.day = Math.floor(state.time / DAY_LENGTH) + 1;
  state.phase = phaseAt(tod);
  state.phaseTime = tod - PHASES[state.phase][0];

  if (state.phase !== previousPhase) {
    if (state.phase === 'night') releaseNightPack(state, random);
    if (state.phase === 'dawn') {
      regrowAtDawn(state);
      // The pack melts back into the treeline: daylight belongs to the wanderer.
      state.wolves = [];
      if (state.day >= WIN_DAY) {
        state.won = true;
        state.score = scoreOf(state);
        return EVENT_WIN;
      }
      state.message = state.day === 2
        ? 'Dawn of day 2 — you lived through the night.'
        : `Dawn of day ${state.day} — the vale wakes again.`;
      state.messageTime = 3.5;
    }
    if (state.phase === 'dusk') {
      state.message = 'Dusk — the wolves will come. Light a fire.';
      state.messageTime = 3.5;
    }
  }

  // Rain: one storm a day at most, rolled at dawn, never on the first day.
  if (state.day >= 2 && state.day !== state.rain.nextRollDay && state.phase === 'day' && state.phaseTime < dt) {
    state.rain.nextRollDay = state.day;
    if (random() < 0.3) {
      state.rain.active = true;
      state.rain.until = state.time + 18 + random() * 12;
      state.message = 'A storm rolls over the vale.';
      state.messageTime = 3;
    }
  }
  if (state.rain.active && state.time > state.rain.until) state.rain.active = false;

  const player = state.player;
  player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  player.swingTime = Math.max(0, player.swingTime - dt);
  player.invulnerable = Math.max(0, player.invulnerable - dt);

  movePlayer(state, input, dt);

  // Gathering.
  const gathered = gatherStep(state, input, dt);
  if (gathered) {
    events |= EVENT_GATHER;
    burstLeaves(state, random, gathered.resource.x, gathered.resource.y, gathered.kind);
    addFloater(state, gathered.resource.x, gathered.resource.y - 30, `+${gathered.amount} ${gathered.kind}`);
  }

  // Building and eating.
  if (input.build) {
    const built = tryBuild(state, input.build);
    if (built) {
      events |= EVENT_BUILD;
      burstLeaves(state, random, built.x, built.y, 'build');
      addFloater(state, built.x, built.y - 34, built.kind === 'campfire' ? 'Campfire lit!' : built.kind === 'palisade' ? 'Palisade raised!' : 'Shelter built!');
    }
  }
  if (input.eat) {
    const food = tryEat(state, input.eat);
    if (food) {
      events |= EVENT_EAT;
      addFloater(state, player.x, player.y - 34, `+${food.hunger} hunger`);
    }
  }

  // The axe.
  if (input.attack && player.attackCooldown <= 0) {
    const angle = input.attackAngle ?? player.facing;
    const hits = attackStep(state, angle);
    for (const wolf of hits) {
      burstLeaves(state, random, wolf.x, wolf.y, 'hit');
      if (wolf.hp <= 0) {
        events |= EVENT_WOLF_DOWN;
        state.stats.wolvesDown += 1;
        state.pack.meat += 2;
        addFloater(state, wolf.x, wolf.y - 26, '+2 meat');
        burstLeaves(state, random, wolf.x, wolf.y, 'down');
      }
    }
  }
  state.wolves = state.wolves.filter((wolf) => wolf.hp > 0);

  // Wolves.
  const howls = [];
  const bites = updateWolves(state, dt, random, howls);
  if (howls.length > 0) events |= EVENT_HOWL;
  for (const wolf of bites) {
    if (player.invulnerable <= 0) {
      player.health -= wolf.bite;
      player.invulnerable = PLAYER.invulnerable;
      events |= EVENT_HIT;
      burstLeaves(state, random, player.x, player.y, 'hurt');
    }
  }

  // Hunger and health.
  let drain = PLAYER.hungerPerSecond;
  if (state.phase === 'night') drain += PLAYER.hungerNightExtra;
  if (state.rain.active) drain += PLAYER.hungerRainExtra;
  player.hunger = Math.max(0, player.hunger - drain * dt);
  if (player.hunger <= 0) player.health -= PLAYER.starvePerSecond * dt;
  const fire = nearestFire(state);
  let heal = 0;
  if (fire.fire && fire.distance < BUILD.campfire.light * 0.75 && player.hunger > 25) heal += BUILD.campfire.healPerSecond;
  const shelterNear = state.structures.some((built) => built.kind === 'shelter'
    && Math.hypot(built.x - player.x, built.y - player.y) < 120);
  if (shelterNear && player.hunger > 25) heal += BUILD.shelter.healPerSecond;
  if (heal > 0) player.health = Math.min(PLAYER.maxHealth, player.health + heal * dt);

  if (player.health <= 0) {
    player.health = 0;
    state.over = true;
    state.score = scoreOf(state);
    return EVENT_OVER;
  }

  // Ambience: drifting leaves by day, fireflies by night, rain when it storms.
  if (random() < dt * 2.2) {
    state.particles.push({
      kind: 'leaf', x: player.x + (random() - 0.5) * 900, y: player.y + (random() - 0.5) * 600,
      vx: (random() - 0.5) * 22, vy: 12 + random() * 18, life: 5 + random() * 3, maxLife: 8,
      size: 3 + random() * 3, shade: random(),
    });
  }
  if (state.rain.active && random() < dt * 60) {
    state.particles.push({
      kind: 'rain', x: player.x + (random() - 0.5) * 1300, y: player.y - 420,
      vx: -40, vy: 620, life: 1.2, maxLife: 1.2, size: 2, shade: 0,
    });
  }
  if (state.phase === 'night') {
    for (const fly of state.fireflies) {
      fly.phase += dt * fly.speed;
      fly.x += Math.cos(fly.phase) * 12 * dt;
      fly.y += Math.sin(fly.phase * 1.3) * 10 * dt;
    }
  }

  updateParticles(state, dt);
  if (state.messageTime > 0) state.messageTime -= dt;
  state.score = scoreOf(state);
  return events;
}

/** Trees, rocks and bushes that were cut down grow back at dawn. */
function regrowAtDawn(state) {
  for (const resource of state.resources) {
    if (!resource.alive && resource.regrowDay <= state.day) {
      resource.alive = true;
      resource.hits = resource.maxHits;
    }
  }
}

function updateParticles(state, dt) {
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const floater of state.floaters) {
    floater.y -= 26 * dt;
    floater.life -= dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
}

function burstLeaves(state, random, x, y, kind) {
  const colours = kind === 'hit' || kind === 'hurt' ? ['#e5534b', '#ffd97a'] : kind === 'down' ? ['#7a7f8a', '#565b66'] : kind === 'build' ? ['#ffd97a', '#ff9a3c'] : ['#7fb069', '#a8d08a'];
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2;
    state.particles.push({
      kind: 'burst', x, y,
      vx: Math.cos(angle) * (30 + random() * 50),
      vy: Math.sin(angle) * (30 + random() * 50),
      life: 0.5 + random() * 0.3, maxLife: 0.8,
      size: 3 + random() * 3, shade: colours[i % colours.length],
    });
  }
}

function addFloater(state, x, y, text) {
  state.floaters.push({ x, y, text, life: 1.4 });
}

export function scoreOf(state) {
  return state.day * 100 + state.stats.gathered * 5 + state.stats.built * 40
    + state.stats.wolvesDown * 25 + (state.won ? 300 : 0);
}
