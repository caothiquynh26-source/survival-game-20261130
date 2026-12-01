// Every sound the vale makes, synthesised with WebAudio — no audio files, no
// network. The context starts on the first gesture (a browser rule), and
// every call is safe before that: silence, never a crash.

let ctx = null;
let master = null;
let wind = null;

function ensure() {
  if (ctx) return ctx;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  } catch {
    return null;
  }
  return ctx;
}

/** Call from the first key or click so the vale can speak. */
export function unlockAudio() {
  const audio = ensure();
  if (!audio) return;
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  startWind();
}

function startWind() {
  if (wind || !ctx) return;
  const length = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start();
  lfo.start();
  wind = source;
}

function tone({ frequency = 440, to = null, duration = 0.15, type = 'sine', volume = 0.2, delay = 0 }) {
  const audio = ensure();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const oscillator = audio.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (to !== null) oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  oscillator.connect(gain);
  gain.connect(master);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.05);
}

function noise({ duration = 0.1, volume = 0.2, frequency = 1200, delay = 0 }) {
  const audio = ensure();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const length = Math.max(1, Math.floor(audio.sampleRate * duration));
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  const gain = audio.createGain();
  gain.gain.value = volume;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(start);
}

/** The axe bites wood, or a rock chips. */
export function playChop() {
  noise({ duration: 0.08, volume: 0.35, frequency: 900 });
  tone({ frequency: 180, to: 90, duration: 0.09, type: 'triangle', volume: 0.25 });
}

/** Something gathered lands in the pack. */
export function playPickup() {
  tone({ frequency: 660, duration: 0.09, volume: 0.18 });
  tone({ frequency: 990, duration: 0.12, volume: 0.15, delay: 0.07 });
}

/** A campfire, a palisade, a shelter goes up. */
export function playBuild() {
  noise({ duration: 0.12, volume: 0.25, frequency: 500 });
  tone({ frequency: 220, to: 330, duration: 0.16, type: 'triangle', volume: 0.2, delay: 0.05 });
}

/** The axe swings through the air. */
export function playSwing() {
  noise({ duration: 0.12, volume: 0.12, frequency: 2400 });
}

/** A wolf's bite lands. */
export function playHurt() {
  tone({ frequency: 140, to: 60, duration: 0.25, type: 'sawtooth', volume: 0.25 });
  noise({ duration: 0.15, volume: 0.2, frequency: 400 });
}

/** A wolf falls. */
export function playWolfDown() {
  tone({ frequency: 300, to: 70, duration: 0.4, type: 'sawtooth', volume: 0.2 });
}

/** A howl from the treeline: two falling notes. */
export function playHowl() {
  tone({ frequency: 520, to: 380, duration: 0.9, type: 'sine', volume: 0.12 });
  tone({ frequency: 660, to: 470, duration: 0.8, type: 'sine', volume: 0.08, delay: 0.15 });
}

/** Eating: a small pop. */
export function playEat() {
  tone({ frequency: 500, to: 700, duration: 0.08, type: 'sine', volume: 0.2 });
  tone({ frequency: 700, to: 900, duration: 0.08, type: 'sine', volume: 0.15, delay: 0.08 });
}

/** Dawn of day 4: the vale is yours. */
export function playWin() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((frequency, index) => {
    tone({ frequency, duration: 0.35, volume: 0.2, delay: index * 0.16 });
  });
}

/** The vale claims the wanderer. */
export function playLose() {
  const notes = [392, 330, 262, 196];
  notes.forEach((frequency, index) => {
    tone({ frequency, duration: 0.4, type: 'triangle', volume: 0.2, delay: index * 0.2 });
  });
}
