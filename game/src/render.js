// Everything the eye sees: the vale, its trees and fires, the wanderer and the
// wolves, the night and its lantern-light, and the HUD — all drawn on one
// canvas in the world's own palette. Animation runs off the world's clock, so
// a staged screenshot is the same frame every time it is taken.

import { BUILD, FIELD, FONT, PALETTE, PLAYER, WORLD } from './config.js';
import { dialPosition, lightLevel } from './world.js';
import { SLOTS } from './crafting.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');
  const dark = document.createElement('canvas');
  dark.width = FIELD.width;
  dark.height = FIELD.height;
  const darkCtx = dark.getContext('2d');

  function camera(state) {
    const player = state.player;
    return {
      x: Math.max(0, Math.min(WORLD.width - FIELD.width, player.x - FIELD.width / 2)),
      y: Math.max(0, Math.min(WORLD.height - FIELD.height, player.y - FIELD.height / 2)),
    };
  }

  function drawGround(state, cam) {
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Soft patches of lighter and darker grass, fixed to the world.
    for (let i = 0; i < state.decor.length; i += 1) {
      const d = state.decor[i];
      const x = d.x - cam.x;
      const y = d.y - cam.y;
      if (x < -30 || y < -30 || x > FIELD.width + 30 || y > FIELD.height + 30) continue;
      if (d.kind === 'tuft') {
        ctx.strokeStyle = d.shade < 0.5 ? PALETTE.grassDark : PALETTE.grassLight;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 4, y);
        ctx.lineTo(x - 5, y - 8);
        ctx.moveTo(x, y);
        ctx.lineTo(x, y - 10);
        ctx.moveTo(x + 4, y);
        ctx.lineTo(x + 5, y - 8);
        ctx.stroke();
      } else if (d.kind === 'flower') {
        ctx.fillStyle = d.shade < 0.33 ? '#e8a2b8' : d.shade < 0.66 ? '#f2e394' : '#c9a2e8';
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (d.kind === 'pebble') {
        ctx.fillStyle = '#6f7a5e';
        ctx.beginPath();
        ctx.ellipse(x, y, 4, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#c96f4a';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f2ead8';
        ctx.fillRect(x - 2, y - 2, 1.5, 1.5);
        ctx.fillRect(x + 1, y, 1.5, 1.5);
      }
    }
  }

  function drawResource(state, cam, resource) {
    const x = resource.x - cam.x;
    const y = resource.y - cam.y;
    if (x < -80 || y < -80 || x > FIELD.width + 80 || y > FIELD.height + 80) return;
    const sway = Math.sin(state.time * 0.9 + resource.sway) * 0.02;
    if (resource.kind === 'tree') {
      if (!resource.alive) {
        ctx.fillStyle = PALETTE.trunk;
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a8d08a';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(sway);
      ctx.fillStyle = PALETTE.trunk;
      ctx.fillRect(-4, -6, 8, 26);
      ctx.fillStyle = resource.hits < resource.maxHits ? PALETTE.pineDark : PALETTE.pine;
      for (let tier = 0; tier < 3; tier += 1) {
        const width = 46 - tier * 11;
        const top = -66 + tier * 20;
        ctx.beginPath();
        ctx.moveTo(0, top);
        ctx.lineTo(-width / 2, top + 30);
        ctx.lineTo(width / 2, top + 30);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // Soft shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.ellipse(x, y + 20, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (resource.kind === 'rock') {
      if (!resource.alive) return;
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.moveTo(x - 18, y + 8);
      ctx.lineTo(x - 10, y - 14);
      ctx.lineTo(x + 8, y - 16);
      ctx.lineTo(x + 18, y + 6);
      ctx.lineTo(x + 8, y + 12);
      ctx.lineTo(x - 12, y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 12);
      ctx.lineTo(x + 6, y - 14);
      ctx.lineTo(x + 12, y + 2);
      ctx.lineTo(x - 4, y + 6);
      ctx.closePath();
      ctx.fill();
      if (resource.hits < resource.maxHits) {
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.beginPath();
        ctx.arc(x, y - 2, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      if (!resource.alive) {
        ctx.strokeStyle = PALETTE.grassDark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, 12, 0.3, Math.PI * 1.4);
        ctx.stroke();
        return;
      }
      ctx.fillStyle = '#3f7a37';
      ctx.beginPath();
      ctx.arc(x - 8, y, 12, 0, Math.PI * 2);
      ctx.arc(x + 8, y, 12, 0, Math.PI * 2);
      ctx.arc(x, y - 8, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.berry;
      for (let i = 0; i < 5; i += 1) {
        const angle = (i / 5) * Math.PI * 2 + resource.sway;
        ctx.beginPath();
        ctx.arc(x + Math.cos(angle) * 9, y - 2 + Math.sin(angle) * 7, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawStructure(state, cam, built) {
    const x = built.x - cam.x;
    const y = built.y - cam.y;
    if (x < -120 || y < -120 || x > FIELD.width + 120 || y > FIELD.height + 120) return;
    if (built.kind === 'campfire') {
      const flicker = Math.sin(state.time * 11) * 0.5 + Math.sin(state.time * 23 + 1.7) * 0.5;
      ctx.fillStyle = 'rgba(255, 154, 60, 0.16)';
      ctx.beginPath();
      ctx.arc(x, y, 46 + flicker * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.rockDark;
      for (let i = 0; i < 7; i += 1) {
        const angle = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(x + Math.cos(angle) * 20, y + Math.sin(angle) * 14, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = PALETTE.trunk;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 4);
      ctx.lineTo(x + 12, y - 4);
      ctx.moveTo(x - 12, y - 4);
      ctx.lineTo(x + 12, y + 4);
      ctx.stroke();
      const flame = 16 + flicker * 3;
      ctx.fillStyle = PALETTE.fire;
      ctx.beginPath();
      ctx.moveTo(x, y - 8 - flame);
      ctx.quadraticCurveTo(x + 11, y - 4, x + 6, y + 6);
      ctx.quadraticCurveTo(x, y + 10, x - 6, y + 6);
      ctx.quadraticCurveTo(x - 11, y - 4, x, y - 8 - flame);
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.moveTo(x, y - 4 - flame * 0.55);
      ctx.quadraticCurveTo(x + 6, y, x + 3, y + 5);
      ctx.quadraticCurveTo(x, y + 8, x - 3, y + 5);
      ctx.quadraticCurveTo(x - 6, y, x, y - 4 - flame * 0.55);
      ctx.fill();
    } else if (built.kind === 'palisade') {
      ctx.fillStyle = PALETTE.palisade;
      for (let i = -2; i <= 2; i += 1) {
        const lx = x + i * 11;
        ctx.beginPath();
        ctx.moveTo(lx - 5, y + 16);
        ctx.lineTo(lx - 5, y - 12);
        ctx.lineTo(lx, y - 22);
        ctx.lineTo(lx + 5, y - 12);
        ctx.lineTo(lx + 5, y + 16);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#6b4f30';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 28, y - 4);
      ctx.lineTo(x + 28, y - 4);
      ctx.stroke();
    } else {
      // Shelter: a hide tent with a bedroll.
      ctx.fillStyle = PALETTE.shelter;
      ctx.beginPath();
      ctx.moveTo(x, y - 30);
      ctx.lineTo(x - 30, y + 14);
      ctx.lineTo(x + 30, y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#8a5a2e';
      ctx.beginPath();
      ctx.moveTo(x, y - 30);
      ctx.lineTo(x - 8, y + 14);
      ctx.lineTo(x + 8, y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#5d9048';
      ctx.fillRect(x - 40, y + 14, 80, 6);
    }
  }

  function drawWolf(state, cam, wolf) {
    const x = wolf.x - cam.x;
    const y = wolf.y - cam.y;
    if (x < -80 || y < -80 || x > FIELD.width + 80 || y > FIELD.height + 80) return;
    const bob = Math.sin(wolf.stepPhase) * 2;
    const night = state.phase === 'night' || state.phase === 'dusk';
    ctx.save();
    ctx.translate(x, y + bob * 0.3);
    ctx.rotate(wolf.facing);
    // A dark outline keeps the wolf readable against the grass at night.
    ctx.strokeStyle = 'rgba(20, 22, 30, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tail.
    ctx.strokeStyle = PALETTE.wolfDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.quadraticCurveTo(-34, -6 + bob, -30, -12 + bob);
    ctx.stroke();
    // Head, with an outline.
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath();
    ctx.arc(22, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 22, 30, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Snout and tall ears.
    ctx.fillStyle = PALETTE.wolfDark;
    ctx.beginPath();
    ctx.moveTo(28, -4);
    ctx.lineTo(38, 0);
    ctx.lineTo(28, 4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(15, -8);
    ctx.lineTo(17, -20);
    ctx.lineTo(23, -9);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(24, -8);
    ctx.lineTo(27, -18);
    ctx.lineTo(31, -7);
    ctx.closePath();
    ctx.fill();
    // Legs.
    ctx.strokeStyle = PALETTE.wolfDark;
    ctx.lineWidth = 4;
    const legSwing = Math.sin(wolf.stepPhase) * 4;
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.lineTo(-12 + legSwing, 16);
    ctx.moveTo(12, 8);
    ctx.lineTo(12 - legSwing, 16);
    ctx.moveTo(-12, -8);
    ctx.lineTo(-12 - legSwing, -16);
    ctx.moveTo(12, -8);
    ctx.lineTo(12 + legSwing, -16);
    ctx.stroke();
    // Eyes: red in the dark, amber by day.
    ctx.fillStyle = night ? PALETTE.wolfEye : '#e8b23c';
    ctx.beginPath();
    ctx.arc(24, -4, 2.2, 0, Math.PI * 2);
    ctx.arc(24, 4, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Health pips above a hurt wolf.
    if (wolf.hp < 68) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x - 20, y - 34, 40, 5);
      ctx.fillStyle = PALETTE.health;
      ctx.fillRect(x - 19, y - 33, 38 * (wolf.hp / 68), 3);
    }
  }

  function drawPlayer(state, cam) {
    const player = state.player;
    const x = player.x - cam.x;
    const y = player.y - cam.y;
    const bob = player.moving ? Math.abs(Math.sin(player.stepPhase)) * 3 : 0;
    const blink = player.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0;
    ctx.save();
    ctx.translate(x, y - bob);
    if (blink) ctx.globalAlpha = 0.45;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 16 + bob, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = PALETTE.playerCloak;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.quadraticCurveTo(14, -8, 13, 12);
    ctx.quadraticCurveTo(0, 17, -13, 12);
    ctx.quadraticCurveTo(-14, -8, 0, -20);
    ctx.fill();
    // Belt and clasp.
    ctx.fillStyle = '#2e4f86';
    ctx.fillRect(-11, 2, 22, 4);
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath();
    ctx.arc(0, 4, 3, 0, Math.PI * 2);
    ctx.fill();
    // Hood.
    ctx.fillStyle = PALETTE.playerHood;
    ctx.beginPath();
    ctx.arc(0, -16, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-9, -14);
    ctx.quadraticCurveTo(0, -28, 9, -14);
    ctx.quadraticCurveTo(0, -8, -9, -14);
    ctx.fill();
    // Face in shadow, two eyes.
    ctx.fillStyle = '#f2ead8';
    ctx.beginPath();
    ctx.arc(-3.5, -15, 1.6, 0, Math.PI * 2);
    ctx.arc(3.5, -15, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // Lantern swinging at the side, warm glow.
    const lanternX = Math.cos(player.facing + Math.PI / 2) * 18;
    const lanternY = Math.sin(player.facing + Math.PI / 2) * 18 + 4;
    ctx.fillStyle = 'rgba(255, 217, 122, 0.22)';
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2f1e';
    ctx.fillRect(lanternX - 3, lanternY - 6, 6, 10);
    ctx.fillStyle = PALETTE.lantern;
    ctx.fillRect(lanternX - 2, lanternY - 4, 4, 6);
    // The axe swing.
    if (player.swingTime > 0) {
      const progress = 1 - player.swingTime / 0.28;
      const angle = player.swingAngle - 0.9 + progress * 1.8;
      ctx.save();
      ctx.rotate(angle);
      ctx.strokeStyle = '#c9a06a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(30, 0);
      ctx.stroke();
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath();
      ctx.moveTo(30, -8);
      ctx.lineTo(42, 0);
      ctx.lineTo(30, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 46, player.swingAngle - 0.9, player.swingAngle - 0.9 + progress * 1.8);
      ctx.stroke();
    }
    ctx.restore();
    // Gathering progress ring.
    if (player.gatherTarget && player.gatherTime > 0) {
      const fraction = player.gatherTime / PLAYER.gatherSeconds;
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y - 34, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.lantern;
      ctx.beginPath();
      ctx.arc(x, y - 34, 14, -Math.PI / 2, -Math.PI / 2 + fraction * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawParticles(state, cam) {
    for (const particle of state.particles) {
      const x = particle.x - cam.x;
      const y = particle.y - cam.y;
      if (x < -20 || y < -20 || x > FIELD.width + 20 || y > FIELD.height + 20) continue;
      const alpha = Math.max(0, Math.min(1, particle.life / particle.maxLife));
      if (particle.kind === 'rain') {
        ctx.strokeStyle = 'rgba(174, 194, 224, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 4, y + 16);
        ctx.stroke();
      } else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = particle.shade;
        ctx.beginPath();
        ctx.arc(x, y, particle.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    ctx.font = 'bold 15px ' + FONT;
    ctx.textAlign = 'center';
    for (const floater of state.floaters) {
      const x = floater.x - cam.x;
      const y = floater.y - cam.y;
      ctx.globalAlpha = Math.max(0, Math.min(1, floater.life));
      ctx.fillStyle = '#fff6d8';
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.lineWidth = 3;
      ctx.strokeText(floater.text, x, y);
      ctx.fillText(floater.text, x, y);
    }
    ctx.globalAlpha = 1;
  }

  function drawNight(state, cam) {
    const level = lightLevel(state);
    const darkness = Math.max(0, (1 - level) * 0.66);
    if (darkness <= 0.01 && !state.rain.active) return;
    darkCtx.clearRect(0, 0, FIELD.width, FIELD.height);
    darkCtx.globalCompositeOperation = 'source-over';
    darkCtx.fillStyle = `rgba(8, 12, 40, ${darkness})`;
    darkCtx.fillRect(0, 0, FIELD.width, FIELD.height);
    if (state.rain.active) {
      darkCtx.fillStyle = 'rgba(40, 52, 84, 0.18)';
      darkCtx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    // Punch lantern-light and firelight out of the dark.
    darkCtx.globalCompositeOperation = 'destination-out';
    function hole(wx, wy, radius) {
      const x = wx - cam.x;
      const y = wy - cam.y;
      const gradient = darkCtx.createRadialGradient(x, y, radius * 0.15, x, y, radius);
      gradient.addColorStop(0, 'rgba(0,0,0,1)');
      gradient.addColorStop(0.7, 'rgba(0,0,0,0.75)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      darkCtx.fillStyle = gradient;
      darkCtx.beginPath();
      darkCtx.arc(x, y, radius, 0, Math.PI * 2);
      darkCtx.fill();
    }
    hole(state.player.x, state.player.y, 190);
    for (const built of state.structures) {
      if (built.kind === 'campfire' && built.lit) hole(built.x, built.y, BUILD.campfire.light + 30);
    }
    ctx.drawImage(dark, 0, 0);
    // Warm firelight on top of the dark, so fires glow instead of going grey.
    ctx.globalCompositeOperation = 'lighter';
    for (const built of state.structures) {
      if (built.kind !== 'campfire' || !built.lit) continue;
      const x = built.x - cam.x;
      const y = built.y - cam.y;
      const flicker = Math.sin(state.time * 11) * 6;
      const gradient = ctx.createRadialGradient(x, y, 10, x, y, BUILD.campfire.light * 0.6 + flicker);
      gradient.addColorStop(0, 'rgba(255, 154, 60, 0.20)');
      gradient.addColorStop(1, 'rgba(255, 154, 60, 0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, BUILD.campfire.light * 0.6 + flicker, 0, Math.PI * 2);
      ctx.fill();
    }
    // Fireflies.
    if (state.phase === 'night') {
      for (const fly of state.fireflies) {
        const x = fly.x - cam.x;
        const y = fly.y - cam.y;
        if (x < 0 || y < 0 || x > FIELD.width || y > FIELD.height) continue;
        const glow = 0.4 + 0.6 * Math.abs(Math.sin(fly.phase * 2));
        ctx.fillStyle = `rgba(190, 255, 120, ${glow * 0.8})`;
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function bar(x, y, width, height, fraction, colour) {
    ctx.fillStyle = PALETTE.barBack;
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = colour;
    ctx.fillRect(x + 1, y + 1, Math.max(0, (width - 2) * Math.max(0, Math.min(1, fraction))), height - 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, width, height);
  }

  function drawHud(state, screen, best) {
    const player = state.player;
    // Top-left vitals.
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(14, 12, 252, 74, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('HEALTH', 26, 32);
    ctx.fillText('HUNGER', 26, 62);
    bar(96, 20, 156, 14, player.health / 100, PALETTE.health);
    bar(96, 50, 156, 14, player.hunger / 100, PALETTE.hunger);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '12px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.ceil(player.health)}`, 258, 32);
    ctx.fillText(`${Math.ceil(player.hunger)}`, 258, 62);
    if (player.hunger < 25) {
      ctx.fillStyle = '#ffb04a';
      ctx.font = 'bold 12px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText('Hungry! Eat (4 / 5)', 26, 82);
    }

    // Top-centre: day, dial and phase.
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(FIELD.width / 2 - 130, 12, 260, 56, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 17px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(`DAY ${state.day}  ·  ${state.phase.toUpperCase()}`, FIELD.width / 2, 34);
    const dialX = FIELD.width / 2 - 104;
    const dialY = 40;
    ctx.strokeStyle = PALETTE.hudMuted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dialX, dialY, 13, 0, Math.PI * 2);
    ctx.stroke();
    const angle = -Math.PI / 2 + dialPosition(state) * Math.PI * 2;
    const mx = dialX + Math.cos(angle) * 13;
    const my = dialY + Math.sin(angle) * 13;
    const isNight = state.phase === 'night';
    ctx.fillStyle = isNight ? '#dfe6ff' : '#ffd97a';
    ctx.beginPath();
    ctx.arc(mx, my, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '12px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(state.phase === 'night' ? 'Wolves hunt' : state.phase === 'dusk' ? 'Light a fire' : state.rain.active ? 'Storm' : state.phase === 'dawn' ? 'Dawn breaks' : 'Gather by day', FIELD.width / 2, 60);

    // Top-right: score.
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(FIELD.width - 206, 12, 192, 56, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 15px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE  ${state.score}`, FIELD.width - 28, 34);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '12px ' + FONT;
    ctx.fillText(`BEST  ${Math.max(best, state.score)}`, FIELD.width - 28, 56);

    // Message banner.
    if (state.messageTime > 0 && screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(16, 22, 34, 0.72)';
      ctx.font = 'bold 16px ' + FONT;
      const width = ctx.measureText(state.message).width + 36;
      roundRect(FIELD.width / 2 - width / 2, 82, width, 34, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.title;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, FIELD.width / 2, 105);
    }

    // Hotbar.
    const slotSize = 58;
    const gap = 8;
    const total = SLOTS.length * slotSize + (SLOTS.length - 1) * gap;
    let x = FIELD.width / 2 - total / 2;
    const y = FIELD.height - slotSize - 14;
    for (let i = 0; i < SLOTS.length; i += 1) {
      const slot = SLOTS[i];
      const count = slot.kind === 'campfire' || slot.kind === 'palisade' || slot.kind === 'shelter'
        ? null
        : state.pack[slot.kind === 'berry' ? 'berries' : 'meat'];
      const affordable = slot.kind === 'berry' || slot.kind === 'meat'
        ? count > 0
        : canBuild(state, slot.kind);
      ctx.fillStyle = affordable ? 'rgba(30, 40, 56, 0.88)' : 'rgba(30, 40, 56, 0.6)';
      roundRect(x, y, slotSize, slotSize, 8);
      ctx.fill();
      ctx.strokeStyle = affordable ? PALETTE.lantern : 'rgba(180,170,150,0.35)';
      ctx.lineWidth = affordable ? 2 : 1;
      roundRect(x, y, slotSize, slotSize, 8);
      ctx.stroke();
      ctx.fillStyle = PALETTE.hudMuted;
      ctx.font = 'bold 11px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText(slot.key, x + 6, y + 14);
      drawSlotIcon(slot.kind, x + slotSize / 2, y + 30);
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = '11px ' + FONT;
      ctx.textAlign = 'center';
      if (count !== null) ctx.fillText(`x${count}`, x + slotSize / 2, y + slotSize - 6);
      else ctx.fillText(slot.cost, x + slotSize / 2, y + slotSize - 6);
      x += slotSize + gap;
    }
    // Pack counts above the hotbar.
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 14px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(`Wood ${state.pack.wood}   ·   Stone ${state.pack.stone}   ·   Berries ${state.pack.berries}   ·   Meat ${state.pack.meat}`, FIELD.width / 2, y - 12);

    // Controls hint, bottom-left.
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = '12px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('WASD move  ·  E gather  ·  1–3 build  ·  4–5 eat  ·  Space / click attack  ·  P pause', 16, FIELD.height - 16);
  }

  function canBuild(state, kind) {
    const cost = { campfire: { wood: 2, stone: 1 }, palisade: { wood: 3 }, shelter: { wood: 4, stone: 2 } }[kind];
    return Object.keys(cost).every((item) => state.pack[item] >= cost[item]);
  }

  function drawSlotIcon(kind, x, y) {
    if (kind === 'campfire') {
      ctx.fillStyle = PALETTE.fire;
      ctx.beginPath();
      ctx.moveTo(x, y - 9);
      ctx.quadraticCurveTo(x + 7, y, x + 3, y + 6);
      ctx.quadraticCurveTo(x, y + 8, x - 3, y + 6);
      ctx.quadraticCurveTo(x - 7, y, x, y - 9);
      ctx.fill();
    } else if (kind === 'palisade') {
      ctx.fillStyle = PALETTE.palisade;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x + i * 8 - 3, y + 8);
        ctx.lineTo(x + i * 8 - 3, y - 4);
        ctx.lineTo(x + i * 8, y - 9);
        ctx.lineTo(x + i * 8 + 3, y - 4);
        ctx.lineTo(x + i * 8 + 3, y + 8);
        ctx.closePath();
        ctx.fill();
      }
    } else if (kind === 'shelter') {
      ctx.fillStyle = PALETTE.shelter;
      ctx.beginPath();
      ctx.moveTo(x, y - 10);
      ctx.lineTo(x - 11, y + 7);
      ctx.lineTo(x + 11, y + 7);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'berry') {
      ctx.fillStyle = PALETTE.berry;
      ctx.beginPath();
      ctx.arc(x - 4, y, 5, 0, Math.PI * 2);
      ctx.arc(x + 4, y - 2, 5, 0, Math.PI * 2);
      ctx.arc(x, y + 4, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#c98a5e';
      ctx.beginPath();
      ctx.ellipse(x, y, 10, 6, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2ead8';
      ctx.beginPath();
      ctx.arc(x + 8, y - 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function roundRect(x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + width, y, x + width, y + height, radius);
    ctx.arcTo(x + width, y + height, x, y + height, radius);
    ctx.arcTo(x, y + height, x, y, radius);
    ctx.arcTo(x, y, x + width, y, radius);
    ctx.closePath();
  }

  function overlayPanel(title, lines, accent) {
    ctx.fillStyle = 'rgba(8, 12, 24, 0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.hudPanel;
    roundRect(FIELD.width / 2 - 320, FIELD.height / 2 - 150, 640, 300, 16);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    roundRect(FIELD.width / 2 - 320, FIELD.height / 2 - 150, 640, 300, 16);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.font = 'bold 40px ' + FONT;
    const titleFont = Math.max(22, Math.min(40, Math.floor((600 / Math.max(1, ctx.measureText(title).width)) * 40)));
    ctx.font = `bold ${titleFont}px ` + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(title, FIELD.width / 2, FIELD.height / 2 - 84);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '17px ' + FONT;
    lines.forEach((line, index) => {
      ctx.fillText(line, FIELD.width / 2, FIELD.height / 2 - 34 + index * 28);
    });
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(8, 12, 24, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.title;
    ctx.font = 'bold 64px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('FERNLIGHT VALE', FIELD.width / 2, 210);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '20px ' + FONT;
    ctx.fillText('A survival game of three nights in a haunted forest vale', FIELD.width / 2, 252);
    ctx.font = '17px ' + FONT;
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.fillText('Gather wood, stone and berries by day. Raise a campfire and palisades.', FIELD.width / 2, 300);
    ctx.fillText('When the wolves come at night, hold the light — or fight in the dark.', FIELD.width / 2, 328);
    ctx.fillText('Eat to keep your hunger up. Survive until dawn of day 4.', FIELD.width / 2, 356);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 16px ' + FONT;
    ctx.fillText('WASD / arrows — move      E — gather      1–3 — build      4–5 — eat', FIELD.width / 2, 420);
    ctx.fillText('Space or click — swing the axe      P — pause', FIELD.width / 2, 448);
    ctx.fillStyle = PALETTE.title;
    ctx.font = 'bold 22px ' + FONT;
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
    ctx.globalAlpha = pulse;
    ctx.fillText('Press Enter or click to begin', FIELD.width / 2, 510);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.fillStyle = PALETTE.hudMuted;
      ctx.font = '15px ' + FONT;
      ctx.fillText(`Best score: ${best}`, FIELD.width / 2, 548);
    }
  }

  function draw(screen, state, best) {
    const cam = camera(state);
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawGround(state, cam);
    const drawables = [];
    for (const resource of state.resources) drawables.push({ y: resource.y, draw: () => drawResource(state, cam, resource) });
    for (const built of state.structures) drawables.push({ y: built.y, draw: () => drawStructure(state, cam, built) });
    for (const wolf of state.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(state, cam, wolf) });
    drawables.push({ y: state.player.y, draw: () => drawPlayer(state, cam) });
    drawables.sort((a, b) => a.y - b.y);
    for (const item of drawables) item.draw();
    drawParticles(state, cam);
    drawNight(state, cam);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawHud(state, screen, best);
    if (screen === SCREEN_PAUSED) {
      overlayPanel('PAUSED', ['The vale waits for you.', 'Press P or Enter to carry on.'], PALETTE.lantern);
    } else if (screen === SCREEN_OVER) {
      overlayPanel('THE VALE CLAIMS YOU', [
        `You survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'} and gathered ${state.stats.gathered} goods.`,
        `Wolves driven off: ${state.stats.wolvesDown}   ·   Score: ${state.score}`,
        `Best: ${Math.max(best, state.score)}`,
        'Press Enter to try the vale again.',
      ], PALETTE.health);
    } else if (screen === SCREEN_WIN) {
      overlayPanel('DAWN OF DAY 4 — YOU SURVIVED!', [
        'Three nights behind you. The vale is yours.',
        `Gathered ${state.stats.gathered} goods  ·  built ${state.stats.built} structures  ·  wolves driven off: ${state.stats.wolvesDown}`,
        `Score: ${state.score}   ·   Best: ${Math.max(best, state.score)}`,
        'Press Enter to play the vale again.',
      ], PALETTE.title);
    }
  }

  return { draw };
}
