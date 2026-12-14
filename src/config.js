// All tunable numbers live here (PRD sections 5 and 8).
// Other modules import from this file instead of hard-coding values.
// In dev mode, lil-gui (F3) edits these objects live.

/** Game loop */
export const LOOP = {
  maxDt: 0.1, // seconds; clamps dt after lag or a hidden tab
};

/** World layout (PRD section 5). 1 unit = 1 meter. -Z = north, +X = east. */
export const WORLD = {
  size: 800,
  bound: 400, // player and dragon stay within ±bound on X and Z
};

export const LOCATIONS = {
  spawn: { x: 0, z: 150 }, // village well, also the respawn point
  village: { x: 0, z: 150, radius: 50 },
  lake: { x: -180, z: 60, radius: 70 },
  river: { from: { x: -110, z: 60 }, to: { x: 400, z: 20 }, width: 12 },
  bridge: { x: 100, z: 45 },
  mushroomForest: { x: -230, z: 180, radius: 45 },
  trollForest: { x: 220, z: 120, radius: 60 },
  dungeonDoor: { x: -230, z: -180, radius: 6 },
  castle: { x: 180, z: -230, radius: 45 },
};

/** Hero (PRD 8.1) */
export const HERO = {
  height: 1.8,
  maxHp: 100,
  maxStamina: 100,
  staminaRegen: 20, // per second
  staminaRegenDelay: 1, // seconds without spending stamina
  walkSpeed: 5,
  runSpeed: 9,
  runStaminaCost: 15, // per second
  jumpSpeed: 6,
  gravity: 20,
  roll: { staminaCost: 25, invulnerableTime: 0.4 },
  sword: { damage: 20, cooldown: 0.6 },
  block: { damageReduction: 0.7, staminaPerHit: 10 },
};

/** Dragon (PRD 8.2) */
export const DRAGON = {
  minSpeed: 15,
  maxSpeed: 40,
  maxAltitude: 150, // above the ground
  mountDistance: 5,
  summon: { arriveTime: 3, cooldown: 10 },
  fire: { damagePerSecond: 30, range: 15 },
  cameraTransition: 0.5, // seconds
  tailSegments: 10, // minimum
};

/** Enemies (PRD 8.3) */
export const ENEMIES = {
  troll: { hp: 120, damage: 25, speed: 3, aggroRange: 20, gold: 15, respawnTime: 60 },
  skeleton: { hp: 40, damage: 10, speed: 6, aggroRange: 25, gold: 5, respawnTime: 45 },
  leashRange: 40, // enemies return home when the player is farther than this
};

/** Boss Varkhul (PRD 8.4) */
export const BOSS = {
  hp: 600,
  telegraphTime: 1,
  attacks: {
    groundSlam: { radius: 6, damage: 30 },
    axeSweep: { angle: 120, range: 5, damage: 25 },
    boulderThrow: { radius: 3, damage: 20 },
  },
  phase2: { hpRatio: 0.5, speedMultiplier: 1.3, telegraphTime: 0.6, boulders: 3 },
};

/** Death and saving (PRD 8.5) */
export const DEATH = {
  goldPenalty: 0.1,
};

export const SAVE = {
  key: 'dragonRealm.save',
  version: 1,
  autosaveInterval: 30, // seconds
};

/** Camera (PRD 8.6) */
export const CAMERA = {
  fov: 60,
  near: 0.1,
  far: 1500,
  distance: 8, // third-person distance from the target
  minPitch: -0.35, // radians, looking up
  maxPitch: 1.2, // radians, looking down
  mouseSensitivity: 0.0022,
};

/** Day-night cycle (Phase 5a) */
export const TIME = {
  dayLengthSeconds: 600,
};

/** Visual style (PRD 1.1): sunset palette */
export const PALETTE = {
  skyTop: 0x6b5a9e,
  skyHorizon: 0xf6a96b,
  fog: 0xe8a17a,
  sun: 0xffd2a1,
  grass: 0x6f9e4c,
  leavesBlue: 0x3d7fd1,
  stone: 0x9c938a,
  dragonRed: 0xc8362f,
};

/** Graphics quality presets (Phase 5b toggle) */
export const QUALITY = {
  current: 'high',
  low: { maxPixelRatio: 1, shadows: false, shadowMapSize: 1024, viewDistance: 500, postprocessing: false },
  high: { maxPixelRatio: 2, shadows: true, shadowMapSize: 2048, viewDistance: 1200, postprocessing: true },
};

export function currentQuality() {
  return QUALITY[QUALITY.current];
}
