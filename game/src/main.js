// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// play, paused, game over and the dawn-of-day-4 win.
//
// ?seed=N fixes the vale. ?shot=day|build|night|dawn (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, FIELD, STEP, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUILD, EVENT_EAT, EVENT_GATHER, EVENT_HIT, EVENT_HOWL, EVENT_OVER, EVENT_WIN, EVENT_WOLF_DOWN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import {
  playBuild, playChop, playEat, playHowl, playHurt, playLose, playPickup, playSwing, playWin, playWolfDown, unlockAudio,
} from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

// The camera the renderer uses, so a mouse click aims at the world, not the screen.
let cameraX = 0;
let cameraY = 0;
function toWorld(screenX, screenY) {
  return { x: screenX + cameraX, y: screenY + cameraY };
}
function updateCamera() {
  const player = world.state.player;
  cameraX = Math.max(0, Math.min(WORLD.width - FIELD.width, player.x - FIELD.width / 2));
  cameraY = Math.max(0, Math.min(WORLD.height - FIELD.height, player.y - FIELD.height / 2));
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  updateCamera();
  // A handle for screenshot debugging: the staged state, never the network.
  window.__shotState = world.state;
  let painted = 0;
  function paint() {
    renderer.draw(scene.screen, world.state, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, toWorld);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather by day, survive the night.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (won) {
      playWin();
      announce(`You survived. Score ${world.state.score}. Best ${best}.`);
    } else {
      playLose();
      announce(`Game over. Score ${world.state.score}. Best ${best}.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions(screen);
    if (actions & ACTION_CONFIRM) {
      unlockAudio();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function playEvents(events) {
    if (events & EVENT_GATHER) {
      playChop();
      playPickup();
    }
    if (events & EVENT_BUILD) playBuild();
    if (events & EVENT_EAT) playEat();
    if (events & EVENT_HIT) {
      playHurt();
      announce(`A wolf bit you. Health ${Math.ceil(world.state.player.health)}.`);
    }
    if (events & EVENT_WOLF_DOWN) playWolfDown();
    if (events & EVENT_HOWL) playHowl();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen shows the vale breathing: leaves drift, nothing hunts.
      world.step(STEP, { mx: 0, my: 0, gather: false, gatherTarget: null, attack: false, attackAngle: 0, build: null, eat: null });
      return;
    }
    const frameInput = input.read(world.state.player);
    if (frameInput.attack && world.state.player.attackCooldown <= 0) playSwing();
    const events = world.step(STEP, frameInput);
    playEvents(events);
    if (events & EVENT_OVER) endGame(false);
    else if (events & EVENT_WIN) endGame(true);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    updateCamera();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(screen, world.state, best);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A handle for playtests and screenshots: the live state, never the network.
  window.__fernlight = { world, get screen() { return screen; }, get best() { return best; } };

  announce('Fernlight Vale. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
