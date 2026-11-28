// The Great Turkey Escape v2 — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 636 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How far (metres) the turkey must run to escape Thanksgiving dinner. */
export const ESCAPE_DISTANCE = 300;

/** Distance (metres) where each stage begins: Farmyard, Barn, Kitchen. */
export const STAGE_STARTS = [0, 100, 200];

export const STAGES = [
  { name: 'Farmyard', tag: 'STAGE 1 · FARMYARD', hint: 'Outrun the farmer!' },
  { name: 'Barn', tag: 'STAGE 2 · BARN', hint: 'Flying knives in the dark…' },
  { name: 'Kitchen', tag: 'STAGE 3 · KITCHEN', hint: 'The BOSS CHEF is waiting!' },
];

export const PLAYER = {
  width: 64,
  height: 52,
  runSpeed: 430,
  boostSpeed: 640,
  jumpSpeed: 780,
  gravity: 2300,
  dashSpeed: 980,
  dashTime: 0.3,
  dashCooldown: 2,
  hideTime: 2.5,
  hideCooldown: 5,
  invulnerable: 2,
};

export const FARMER = {
  width: 74,
  height: 118,
  chaseSpeed: 205,
  chasePerStage: 26,
  searchSpeed: 150,
  cornerSpeed: 300,
  catchReach: 46,
};

/** The boss chef who runs the Kitchen: patrols, telegraphs, then charges. */
export const CHEF = {
  width: 86,
  height: 152,
  patrolSpeed: 120,
  patrolMinX: 180,
  patrolMaxX: 900,
  triggerRange: 320,
  telegraphSeconds: 0.55,
  chargeSpeed: 560,
  chargeSeconds: 0.9,
  staggerSeconds: 1.4,
  dodgePoints: 50,
};

/** Falling knives are tall now: a real blade body with a handle, not a triangle.
 * fallHeight is the collision box; the drawn blade is taller (see render.js). */
export const KNIFE = {
  fallWidth: 26,
  fallHeight: 48,
  flyWidth: 76,
  flyHeight: 26,
  fallSpeed: 240,
  fallPerStage: 55,
  flySpeed: 400,
  flyPerStage: 40,
  fallInterval: 1.2,
  fallScale: 0.9,
  flyInterval: 1.5,
  dodgePoints: 5,
};

export const CORN = {
  size: 26,
  fallSpeed: 200,
  interval: 1.5,
  intervalJitter: 0.9,
  points: 25,
  goldPoints: 125,
};

/** Five power-ups: corn is a pickup, the other four are timed/held powers. */
export const POWERUP = {
  size: 30,
  fallSpeed: 170,
  interval: 6,
  intervalJitter: 3,
  shieldSeconds: 0, // a shield lasts until it absorbs one hit
  boostSeconds: 4,
  chilliDashSeconds: 0.6,
};

export const LIVES = 3;

export const OVEN = {
  x: 1050,
  y: 396,
  width: 230,
  height: 240,
  tickSeconds: 1.1,
};

export const POOL_SIZE = 96;
export const PARTICLE_POOL = 180;

export const PALETTE = {
  backdrop: '#241708',
  skyTop: '#f7b733',
  skyMid: '#f98a3c',
  skyLow: '#e86a2c',
  sun: '#ffe9a3',
  grass: '#7a9b3f',
  grassDark: '#5d7a2e',
  ground: '#8a5a2b',
  barnWood: '#6b4423',
  barnDark: '#4a2c14',
  kitchenWall: '#f3e2c7',
  kitchenTile: '#d9a066',
  ovenBody: '#3a3f4a',
  ovenDoor: '#22252c',
  ovenFire: '#ff7b1c',
  ovenGlow: '#ffb347',
  turkeyBody: '#8a5230',
  turkeyDark: '#6b3d20',
  tail: ['#b5502a', '#d2691e', '#e8a33c', '#c96a2f', '#a8431f'],
  head: '#e8e2d5',
  beak: '#f2a007',
  wattle: '#e5534b',
  farmerShirt: '#c0392b',
  farmerOveralls: '#2e5fa3',
  farmerSkin: '#e8b98a',
  farmerHat: '#e8c96a',
  chefCoat: '#f5f0e6',
  chefHat: '#ffffff',
  chefSkin: '#e8b98a',
  chefMoustache: '#3a2a18',
  knife: '#d7dce3',
  knifeEdge: '#aab2bd',
  handle: '#5d3a1a',
  corn: '#f2c94c',
  cornHusk: '#7a9b3f',
  goldCorn: '#ffd700',
  shield: '#4fc3f7',
  wing: '#ffd54f',
  chilli: '#e53935',
  pumpkin: '#e86a1c',
  pumpkinDark: '#c24e0e',
  hay: '#e3b93c',
  hayDark: '#c79a26',
  puddle: '#5b8fc9',
  panel: '#2b1a0c',
  panelEdge: '#e8a33c',
  text: '#fff3dc',
  muted: '#d8b98a',
  danger: '#ff5a3c',
  good: '#8fd14f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score, best distance and escape streak are kept between visits. */
export const BEST_KEY = 'great-turkey-escape-v2.best';
export const BEST_DISTANCE_KEY = 'great-turkey-escape-v2.distance';
export const STREAK_KEY = 'great-turkey-escape-v2.streak';
