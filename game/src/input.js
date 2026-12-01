// Keyboard and mouse, read once a frame. Movement keys give an axis, action
// keys give one-shot actions the game consumes, and the mouse gives an aim
// point in world coordinates — click to swing the axe that way, or hold it
// near a resource to gather. The screenshot scenes never touch this file.

import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas, toWorld) {
  const held = new Set();
  const pressed = new Set();
  let mouseX = FIELD.width / 2;
  let mouseY = FIELD.height / 2;
  let mouseDown = false;
  let mouseClicked = false;

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  function trackMouse(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * FIELD.width;
    mouseY = ((event.clientY - rect.top) / rect.height) * FIELD.height;
  }
  canvas.addEventListener('mousemove', trackMouse);
  canvas.addEventListener('mousedown', (event) => {
    mouseDown = true;
    mouseClicked = true;
    trackMouse(event);
  });
  window.addEventListener('mouseup', () => {
    mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** The frame's input for the world: axes, held actions and one-shot actions. */
  function read(player) {
    let mx = 0;
    let my = 0;
    for (const code of held) {
      const dir = MOVE_KEYS[code];
      if (dir) {
        mx += dir[0];
        my += dir[1];
      }
    }
    const worldPoint = toWorld(mouseX, mouseY);
    const attackAngle = Math.atan2(worldPoint.y - player.y, worldPoint.x - player.x);
    const input = {
      mx, my,
      gather: held.has('KeyE') || mouseDown,
      gatherTarget: null,
      attack: pressed.has('Space') || mouseClicked,
      attackAngle,
      build: null,
      eat: null,
    };
    if (pressed.has('Digit1') || pressed.has('Numpad1')) input.build = 'campfire';
    else if (pressed.has('Digit2') || pressed.has('Numpad2')) input.build = 'palisade';
    else if (pressed.has('Digit3') || pressed.has('Numpad3')) input.build = 'shelter';
    if (pressed.has('Digit4') || pressed.has('Numpad4')) input.eat = 'berry';
    else if (pressed.has('Digit5') || pressed.has('Numpad5')) input.eat = 'meat';
    // Space is an attack in play, never a confirm there: the loop asks for
    // actions first and only then reads the frame, so takeActions leaves
    // Space alone while the game is running (see takeActions).
    pressed.clear();
    mouseClicked = false;
    return input;
  }

  /**
   * One-shot actions the game loop consumes (start, pause, restart). Space
   * counts as a confirm everywhere except in play, where it is the axe swing
   * and must reach read() untouched.
   */
  function takeActions(screen) {
    let actions = 0;
    if (pressed.has('Enter') || mouseClicked) actions |= ACTION_CONFIRM;
    if (screen !== 'play' && pressed.has('Space')) actions |= ACTION_CONFIRM;
    if (pressed.has('KeyP') || pressed.has('Escape')) actions |= ACTION_PAUSE;
    if (actions & ACTION_CONFIRM) {
      pressed.delete('Enter');
      pressed.delete('Space');
      mouseClicked = false;
    }
    if (actions & ACTION_PAUSE) {
      pressed.delete('KeyP');
      pressed.delete('Escape');
    }
    return actions;
  }

  return { read, takeActions };
}
