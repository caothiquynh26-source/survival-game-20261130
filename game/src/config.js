// Fernlight Vale — every tuning number and colour in one place.
// The world is a 2400 x 1440 forest vale; the camera follows the wanderer and the
// renderer scales a 1280 x 720 logical view to the window, so no rule here
// depends on the screen size.

export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1440 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 80 s of daylight, 15 s of dusk, 45 s of night, 10 s of dawn. */
export const DAY_LENGTH = 150;
export const PHASES = {
  day: [0, 80],
  dusk: [80, 95],
  night: [95, 140],
  dawn: [140, 150],
};

/** Survive the night of day 3; dawn of day 4 is the win. */
export const WIN_DAY = 4;

export const PLAYER = {
  radius: 16,
  speed: 235,
  rainSpeed: 205,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger drains this many points a second by day; night and rain add more. */
  hungerPerSecond: 0.34,
  hungerNightExtra: 0.16,
  hungerRainExtra: 0.2,
  starvePerSecond: 3,
  attackRange: 84,
  /** Half-angle of the axe swing, in radians. */
  attackArc: 1.05,
  attackDamage: 34,
  attackCooldown: 0.45,
  gatherRange: 66,
  gatherSeconds: 0.7,
  invulnerable: 0.8,
};

export const WOLF = {
  radius: 18,
  hp: 68,
  speed: 152,
  stalkSpeed: 92,
  bite: 8,
  biteCooldown: 1.2,
  /** A wolf will not close inside this distance of a lit campfire. */
  fireFear: 235,
  senseRange: 460,
};

/** What each build costs, and what it gives back. */
export const COSTS = {
  campfire: { wood: 2, stone: 1 },
  palisade: { wood: 3 },
  shelter: { wood: 4, stone: 2 },
};
export const BUILD = {
  campfire: { radius: 20, light: 250, healPerSecond: 2.2 },
  palisade: { radius: 24 },
  shelter: { radius: 30, healPerSecond: 3.5 },
};
export const FIRE_LIGHT = 250;

export const FOOD = {
  berry: { hunger: 22, health: 3 },
  meat: { hunger: 30, health: 0 },
};

export const RESOURCE = {
  tree: { yields: 2, hits: 3, radius: 24, kind: 'wood' },
  rock: { yields: 2, hits: 3, radius: 20, kind: 'stone' },
  bush: { yields: 2, hits: 2, radius: 18, kind: 'berries' },
};

/** How many of each resource the vale holds at dawn of day 1. */
export const SPAWN = { trees: 42, rocks: 22, bushes: 16 };

export const PALETTE = {
  grass: '#4a7c3a',
  grassDark: '#3d6b31',
  grassLight: '#5d9048',
  dirt: '#7a5c3e',
  pine: '#2c5a34',
  pineDark: '#22482a',
  trunk: '#6b4a2f',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berry: '#c94f6d',
  leaf: '#7fb069',
  playerCloak: '#3f6fb5',
  playerHood: '#2e4f86',
  lantern: '#ffd97a',
  wolf: '#7a7f8a',
  wolfDark: '#565b66',
  wolfEye: '#ff5a4e',
  fire: '#ff9a3c',
  fireCore: '#ffd97a',
  palisade: '#8a6a42',
  shelter: '#b5763f',
  night: '#0a1030',
  hudPanel: 'rgba(16, 22, 34, 0.78)',
  hudText: '#f2ead8',
  hudMuted: '#b8b09a',
  health: '#e5534b',
  hunger: '#f2a541',
  barBack: '#232a1e',
  title: '#ffe9a8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'fernlight-vale.best';
