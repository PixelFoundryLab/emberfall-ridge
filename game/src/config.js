// Emberfall Ridge — every tuning number and colour in one place.
// The world is a fixed 2600x1800 snowy valley; the renderer shows a 1280x720
// window of it and follows the ranger, so no rule below depends on screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A day of gathering, then a night of wolves. Five nights, then the dawn patrol. */
export const DAY_LEN = 75;
export const NIGHT_LEN = 45;
export const NIGHTS_TO_SURVIVE = 5;

export const PLAYER = {
  radius: 15,
  speed: 178,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  attackRange: 78,
  attackArc: 1.15,
  attackCooldown: 0.45,
  attackDuration: 0.22,
  hurtInvulnerable: 0.9,
  gatherReach: 84,
  gatherInterval: 0.38,
};

export const HUNGER_DRAIN = 0.45;
export const EAT_BERRY = 16;
export const EAT_MEAT = 30;
export const STARVE_DAMAGE = 2.0;
export const COLD_DRAIN = 2.6;
export const COLD_DAMAGE = 1.2;
export const WARM_NEAR_FIRE = 9.0;
export const WARM_DAY = 3.0;
export const REGEN_RATE = 0.45;

export const FIRE = {
  radius: 190,
  fuelMax: 120,
  fuelBurn: 1.0,
  addWoodFuel: 28,
  relightWood: 2,
  startFuel: 70,
};

export const WOLF = {
  hp: 3,
  alphaHp: 9,
  biteDamage: 12,
  alphaBite: 18,
  biteRange: 30,
  biteCooldown: 1.3,
  stalkSpeed: 72,
  lungeSpeed: 250,
  circleSpeed: 62,
  fleeSpeed: 190,
  fireKeepAway: 235,
  torchKeepAway: 150,
  lungeRange: 300,
};

export const RABBIT = {
  wanderSpeed: 42,
  fleeSpeed: 130,
  fleeRange: 130,
};

export const RECIPES = {
  campfire: { key: '1', name: 'Campfire', cost: { wood: 6, stone: 4 }, place: true,
    blurb: 'Light and warmth. Wolves keep their distance from its glow.' },
  shelter: { key: '2', name: 'Lean-to shelter', cost: { wood: 8 }, place: true,
    blurb: 'A roof of pine boughs. Heals +25 health at every dawn.' },
  torch: { key: '3', name: 'Torch', cost: { wood: 2, hide: 1 }, place: false,
    blurb: 'Carried flame. Pushes wolves back and slows the cold.' },
  spear: { key: '4', name: 'Spear', cost: { wood: 4, stone: 2 }, place: false,
    blurb: 'A flint-tipped spear. Longer reach, double damage.' },
  snare: { key: '5', name: 'Snare', cost: { wood: 2, berries: 1 }, place: true,
    blurb: 'Set it on a rabbit trail. Check it for meat and hide.' },
};
export const RECIPE_ORDER = ['campfire', 'shelter', 'torch', 'spear', 'snare'];

export const SCORE = { night: 100, kill: 25, resource: 1 };

export const PALETTE = {
  snowDay: '#dfe9f4',
  snowDusk: '#c9b8c4',
  snowNight: '#8fa0b8',
  groundDay: '#e8f0f8',
  groundNight: '#5d6d8a',
  pine: '#2e5d43',
  pineDark: '#224634',
  pineSnow: '#eef4fa',
  trunk: '#4a3423',
  creek: '#5f9cc4',
  creekBank: '#cfe0ea',
  rock: '#8d97a3',
  rockDark: '#6b7480',
  berry: '#c23b4e',
  bush: '#3d6b4a',
  fireGlow: '#ff9a3c',
  flameCore: '#ffd76a',
  wolf: '#7d8590',
  wolfDark: '#5a616c',
  wolfAlpha: '#3f454e',
  rabbit: '#e8e2d4',
  playerCloak: '#8a3b2e',
  playerHood: '#6d2c22',
  playerSkin: '#e8c39a',
  panel: '#241c14',
  panelEdge: '#c9a86a',
  text: '#f2e8d5',
  textDim: '#cbb98f',
  health: '#d64545',
  hunger: '#e8a33d',
  warmth: '#5fb4d6',
  objective: '#ffe9a8',
};

export const FONT_TITLE = 'Georgia, "Times New Roman", serif';
export const FONT_HUD = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall-ridge.best';
