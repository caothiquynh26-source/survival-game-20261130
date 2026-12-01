// The screenshot scenes behind ?shot=day|build|night|dawn. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple autopilot — walk to the nearest tree and gather, raise a campfire
// and palisades, stand in the firelight while the wolves circle — so the
// frame is what a short game really looks like, and the same seed always
// gives the same frame. The dawn scene stages the win screen over a morning
// in the vale, using the same build calls a player would.

import { DAY_LENGTH, STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';
import { spotIsFree, tryBuild } from './crafting.js';

const SAMPLE = STEP;

/** A blank input, the way a frame with no keys held looks. */
function blankInput() {
  return { mx: 0, my: 0, gather: false, gatherTarget: null, attack: false, attackAngle: 0, build: null, eat: null };
}

/** A unit step toward (tx, ty), or still when already within `stop` of it. */
function moveToward(state, tx, ty, stop) {
  const dx = tx - state.player.x;
  const dy = ty - state.player.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  if (distance <= stop) return { mx: 0, my: 0 };
  return { mx: dx / distance, my: dy / distance };
}

/** The nearest living resource of a kind, or null when the vale has none. */
function nearestResource(state, kind) {
  let best = null;
  let bestDistance = Infinity;
  for (const resource of state.resources) {
    if (!resource.alive || resource.kind !== kind) continue;
    const distance = Math.hypot(resource.x - state.player.x, resource.y - state.player.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = resource;
    }
  }
  return best;
}

/**
 * Walk to a resource of `kind` and work it until `done(state)` is true.
 * Returns true when the task is finished (or the vale has no such resource).
 */
function pilotGather(state, kind, done, input) {
  if (done(state)) return true;
  const resource = nearestResource(state, kind);
  if (!resource) return true;
  const distance = Math.hypot(resource.x - state.player.x, resource.y - state.player.y) - resource.radius;
  if (distance < 60) {
    input.gather = true;
    input.gatherTarget = resource;
    return false;
  }
  const move = moveToward(state, resource.x, resource.y, resource.radius + 40);
  input.mx = move.mx;
  input.my = move.my;
  return false;
}

/**
 * Walk to the stand-point for a build at `task.at` and raise it. The
 * stand-point sits 72 px short of the target on the line from the wanderer,
 * so the last steps face the target and the structure lands on it. The target
 * itself is nudged to the nearest free ground once — and remembered on the
 * task — so a tree or rock never blocks the build, and the "already built"
 * check looks at the ground that was actually chosen, not the first guess.
 * Returns true when the build stands, or when the pack cannot pay for it.
 */
function pilotBuild(state, task, input) {
  const kind = task.kind;
  if (!task.spot) task.spot = freeSpotNear(state, kind, task.at);
  if (!task.spot) return true;
  if (state.structures.some((built) => built.kind === kind && Math.hypot(built.x - task.spot[0], built.y - task.spot[1]) < 30)) return true;
  const spot = task.spot;
  const dx = spot[0] - state.player.x;
  const dy = spot[1] - state.player.y;
  const distance = Math.sqrt(dx * dx + dy * dy) || 1;
  const standX = spot[0] - (dx / distance) * 72;
  const standY = spot[1] - (dy / distance) * 72;
  const standDistance = Math.hypot(standX - state.player.x, standY - state.player.y);
  if (standDistance < 12) {
    input.mx = dx / distance;
    input.my = dy / distance;
    input.build = kind;
    return false;
  }
  const move = moveToward(state, standX, standY, 6);
  input.mx = move.mx;
  input.my = move.my;
  return false;
}

/** The target, or the nearest point to it where this structure can stand. */
function freeSpotNear(state, kind, at) {
  const offsets = [[0, 0], [70, 0], [0, 70], [-70, 0], [0, -70], [70, 70], [-70, 70], [70, -70], [-70, -70], [140, 0], [0, 140]];
  for (const [ox, oy] of offsets) {
    if (spotIsFree(state, kind, at[0] + ox, at[1] + oy)) return [at[0] + ox, at[1] + oy];
  }
  return null;
}

/** Step the world for `seconds` of game time, letting `pilot` steer each step. */
function playFor(world, seconds, pilot) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let index = 0; index < steps; index += 1) {
    const input = blankInput();
    if (pilot) pilot(world.state, input);
    world.step(SAMPLE, input);
    if (world.state.over || world.state.won) break;
  }
}

/** Raise a structure where a player would: walk there, face it, build it. */
function placeBuilt(world, kind, at, approach) {
  const state = world.state;
  state.player.x = at[0] - approach[0] * 72;
  state.player.y = at[1] - approach[1] * 72;
  state.player.facing = Math.atan2(approach[1], approach[0]);
  return tryBuild(state, kind);
}

/**
 * A clearing near the spawn where a camp can stand: no living resource
 * within 130 px, so every staged build lands on the first try.
 */
function clearAnchor(state) {
  const cx = state.world.width / 2;
  const cy = state.world.height / 2;
  for (let radius = 60; radius <= 420; radius += 60) {
    for (let step = 0; step < 12; step += 1) {
      const angle = (step / 12) * Math.PI * 2;
      const x = Math.round(cx + Math.cos(angle) * radius);
      const y = Math.round(cy + Math.sin(angle) * radius);
      let clear = true;
      for (const resource of state.resources) {
        if (resource.alive && Math.hypot(resource.x - x, resource.y - y) < 130) { clear = false; break; }
      }
      if (clear) return [x, y];
    }
  }
  return [cx + 130, cy];
}

/** The day scene: morning light, the wanderer gathering wood and berries. */
function stageDay(world) {
  world.reset(7);
  const tasks = [
    { kind: 'tree', done: (state) => state.pack.wood >= 4 },
    { kind: 'bush', done: (state) => state.pack.berries >= 4 },
  ];
  let taskIndex = 0;
  playFor(world, 30, (state, input) => {
    if (taskIndex >= tasks.length) return;
    const task = tasks[taskIndex];
    if (pilotGather(state, task.kind, task.done, input)) taskIndex += 1;
  });
  return { screen: SCREEN_PLAY, best: 0 };
}

/** The build scene: a campfire, two palisades and a shelter around it. */
function stageBuild(world) {
  world.reset(7);
  const anchor = clearAnchor(world.state);
  const tasks = [
    { type: 'gather', kind: 'tree', done: (state) => state.pack.wood >= 14 },
    { type: 'gather', kind: 'rock', done: (state) => state.pack.stone >= 4 },
    { type: 'build', kind: 'campfire', at: anchor },
    { type: 'build', kind: 'palisade', at: [anchor[0], anchor[1] - 84] },
    { type: 'build', kind: 'palisade', at: [anchor[0] + 84, anchor[1]] },
    { type: 'build', kind: 'shelter', at: [anchor[0] - 96, anchor[1] + 72] },
    { type: 'gather', kind: 'bush', done: (state) => state.pack.berries >= 4 },
  ];
  let taskIndex = 0;
  let taskTime = 0;
  playFor(world, 170, (state, input) => {
    if (taskIndex >= tasks.length) return;
    const task = tasks[taskIndex];
    taskTime += SAMPLE;
    // A task that will not finish in twenty seconds is skipped, not waited on.
    if (taskTime > 20) {
      taskIndex += 1;
      taskTime = 0;
      return;
    }
    let done = false;
    if (task.type === 'gather') done = pilotGather(state, task.kind, task.done, input);
    else done = pilotBuild(state, task, input);
    if (done) {
      taskIndex += 1;
      taskTime = 0;
    }
  });
  return { screen: SCREEN_PLAY, best: world.state.score };
}

/** The night scene: wolves circling a lit campfire while the wanderer holds it. */
function stageNight(world) {
  world.reset(11);
  const state = world.state;
  state.pack.wood = 12;
  state.pack.stone = 6;
  state.pack.berries = 6;
  const anchor = clearAnchor(state);
  placeBuilt(world, 'campfire', anchor, [1, 0]);
  placeBuilt(world, 'palisade', [anchor[0], anchor[1] - 84], [0, -1]);
  placeBuilt(world, 'palisade', [anchor[0] + 84, anchor[1]], [1, 0]);
  state.player.x = anchor[0] - 40;
  state.player.y = anchor[1] + 30;
  state.player.facing = Math.PI;
  // Night begins at 95 s; start a breath before it so the pack is released
  // by the rules, then play on while the wolves close in.
  state.time = 94.9;
  playFor(world, 16, (live, input) => {
    // Stand by the fire and swing at any wolf that gets close.
    const near = live.wolves
      .filter((wolf) => wolf.hp > 0)
      .sort((a, b) => Math.hypot(a.x - live.player.x, a.y - live.player.y) - Math.hypot(b.x - live.player.x, b.y - live.player.y))[0];
    if (near && Math.hypot(near.x - live.player.x, near.y - live.player.y) < 95) {
      input.attack = true;
      input.attackAngle = Math.atan2(near.y - live.player.y, near.x - live.player.x);
      return;
    }
    const move = moveToward(live, anchor[0] - 40, anchor[1] + 30, 8);
    input.mx = move.mx;
    input.my = move.my;
  });
  return { screen: SCREEN_PLAY, best: state.score };
}

/** The dawn scene: day 4 breaks, and the win screen tells the tale. */
function stageDawn(world) {
  world.reset(3);
  const state = world.state;
  state.pack.wood = 12;
  state.pack.stone = 6;
  state.pack.berries = 5;
  state.pack.meat = 2;
  const anchor = clearAnchor(state);
  placeBuilt(world, 'campfire', anchor, [1, 0]);
  placeBuilt(world, 'palisade', [anchor[0], anchor[1] - 84], [0, -1]);
  placeBuilt(world, 'shelter', [anchor[0] - 96, anchor[1] + 72], [-1, 1]);
  state.stats.gathered = 34;
  state.stats.built = 3;
  state.stats.wolvesDown = 4;
  state.player.x = anchor[0] - 60;
  state.player.y = anchor[1] + 40;
  state.player.health = 82;
  state.player.hunger = 64;
  // Dawn of day 4: three nights survived.
  state.time = DAY_LENGTH * 3 + 142;
  state.day = 4;
  state.phase = 'dawn';
  state.won = true;
  state.score = 740;
  for (let i = 0; i < 30; i += 1) world.step(SAMPLE, blankInput());
  return { screen: SCREEN_WIN, best: 740 };
}

/**
 * Set `world` to the named scene (day, build, night or dawn; any other name
 * is day) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  if (name === 'build') return stageBuild(world);
  if (name === 'night') return stageNight(world);
  if (name === 'dawn') return stageDawn(world);
  return stageDay(world);
}
