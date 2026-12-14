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
  skeletonYard: { x: -225, z: -152 }, // skeletons gather in front of the dungeon door
  castle: { x: 180, z: -230, radius: 45 },
};

/** NPCs (Phase 4): five villagers around the well and the bridge guard. facing: yaw (0 = north). */
export const NPCS = {
  talkDistance: 3,
  people: {
    maren: { name: 'Tetua Maren', x: 6, z: 142, facing: 2.4 },
    sari: { name: 'Bu Sari', x: -14, z: 158, facing: -2.2 },
    bram: { name: 'Pak Bram', x: 15, z: 160, facing: 2.3 },
    lina: { name: 'Lina', x: -11, z: 133, facing: -0.8 },
    doran: { name: 'Kapten Doran', x: 13, z: 132, facing: 0.8 },
    tomas: { name: 'Tomas', x: 105, z: 60, facing: -2.6 }, // bridge guard, south end of the bridge
  },
};

/** Quest targets and gold rewards (Phase 4). Quest texts live in quests.js. */
export const QUEST_BALANCE = {
  mushrooms: { target: 5, reward: 30 },
  trolls: { target: 3, reward: 60 },
  letter: { target: 1, reward: 20 },
  dungeon: { target: 1, reward: 40 },
  boss: { target: 1, reward: 200 },
};

/** HUD (Phase 4) */
export const HUD = {
  compassFov: 160, // degrees shown across the compass strip
  minimap: { range: 90, rangeLarge: 420, refreshRate: 10, enemyRange: 70 },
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
  roll: { staminaCost: 25, invulnerableTime: 0.4, duration: 0.5, speed: 11 },
  sword: { damage: 20, cooldown: 0.6, range: 2.6, arc: 120, swingTime: 0.35, hitTime: 0.15 },
  block: { damageReduction: 0.7, staminaPerHit: 10, speedMultiplier: 0.5 },
  deathDelay: 1.5, // seconds of the fall animation before the game over screen
  respawnInvulnerable: 2,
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
  troll: {
    hp: 120, damage: 25, speed: 3, aggroRange: 20, gold: 15, respawnTime: 60,
    count: 4, zone: 'trollForest', zoneRadius: 38,
    radius: 0.9, height: 3, attackRange: 2.8, attackWindup: 0.6, attackCooldown: 1.8,
  },
  skeleton: {
    hp: 40, damage: 10, speed: 6, aggroRange: 25, gold: 5, respawnTime: 45,
    count: 5, zone: 'skeletonYard', zoneRadius: 20,
    radius: 0.45, height: 1.9, attackRange: 1.9, attackWindup: 0.4, attackCooldown: 1.2,
  },
  leashRange: 40, // enemies return home when the player is farther than this
  wanderRadius: 8,
  deathTime: 2, // seconds the body stays before disappearing
};

/** Gold coins dropped by enemies */
export const LOOT = {
  pickupRadius: 1.6,
  magnetRadius: 5,
  magnetSpeed: 12,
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
  moveSpeed: 3.2,
  radius: 1.6,
  height: 4.6,
  attackCooldown: 1.4, // pause after each attack
  meleeRange: 5, // closer than this: slam or sweep; farther: boulders
  boulderSpread: 4, // phase 2 extra boulders land this far from the player
  gateCloseDepth: 6, // the gate closes once the player is this far inside
  victoryDelay: 2.5,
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

/** Player settings stored in the save (menus to change them come in Phase 6). */
export const SETTINGS = {
  mouseSensitivity: 1, // multiplier on CAMERA.mouseSensitivity
  volume: 0.8,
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
  skyTop: 0x5a5596,
  skyHorizon: 0xf4a46e,
  skyBottom: 0xc98a6a,
  fog: 0xe9a985,
  sun: 0xffd2a1,
  hemisphereSky: 0xffc9a0,
  hemisphereGround: 0x4d6b3c,
  grass: 0x6f9e4c,
  grassDark: 0x4f7d3a,
  grassLight: 0x8db45a,
  sand: 0xd8c08f,
  dirt: 0xa17c56,
  rock: 0x8a8079,
  leavesBlue: 0x3d7fd1,
  trunk: 0x6b4a32,
  stone: 0x9c938a,
  roofRed: 0x9b3f33,
  dragonRed: 0xc8362f,
  waterDeep: 0x1f6286,
  waterSky: 0x8a90c0,
};

/** Low sunset sun, coming from the north-east (sun is visible behind the castle from the village). */
export const SUN = {
  direction: { x: 0.45, y: 0.32, z: -0.83 }, // normalized in sky.js
  intensity: 2.6,
  hemisphereIntensity: 0.9,
  environmentIntensity: 0.85,
  shadowRadius: 35, // shadows are drawn this far around the player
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
