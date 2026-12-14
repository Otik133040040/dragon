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
  drawDistance: 220, // |dx| + |dz| from the hero; farther enemies are hidden
};

/** Dungeon interior (Phase 5b): a closed area outside the map, entered through the door. */
export const DUNGEON = {
  origin: { x: -700, z: -700 }, // center of the interior, far outside the valley
  floorY: -40,
  cell: 3, // size of one map cell in dungeonMap.js
  wallHeight: 7,
  interactDistance: 3, // door, exit stairs and chest
  fadeTime: 0.35, // seconds to fade to black (and back)
  torchLights: 3, // only the torches nearest the hero get a real light (≤ 4 dynamic lights)
  torchIntensity: 22,
  torchRange: 18,
  chestGold: 100,
  chestCoins: 5,
  hemiIntensity: 0.22,
  envIntensity: 0.05,
  fog: { color: 0x0b0710, near: 8, far: 60 },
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

/** Player settings stored in the save, changed in the main and pause menus. */
export const SETTINGS = {
  mouseSensitivity: 1, // multiplier on the camera and dragon mouse sensitivity
  volume: 0.8,
  sensitivityRange: { min: 0.3, max: 2.5 },
};

/** Synthesized sound (Phase 6). Volumes are 0..1 under the master volume. */
export const AUDIO = {
  sfxVolume: 0.9,
  musicVolume: 0.32,
  menuMusicLevel: 0.6, // music level while a menu or pause screen is open
  hearingRange: 70, // positional sounds fade out over this distance
  stepDistance: 1.8, // walking distance between footsteps
  runStepDistance: 2.4,
  windMaxVolume: 0.35,
  fireVolume: 0.55,
  moodFade: 1.2, // seconds to fade between music moods
  tempo: { explore: 84, night: 66, dungeon: 56, boss: 138 }, // beats per minute
};

/** Tutorial at the start of a new game (Phase 6). */
export const TUTORIAL = {
  moveDistance: 5, // units walked to finish the first step
  stepDelay: 0.8, // pause before the next step appears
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

/** Day-night cycle (Phase 5a). Phase 0..1: 0 = sunrise, dayFraction = sunset. */
export const TIME = {
  dayLengthSeconds: 600, // one full day and night
  dayFraction: 0.65, // share of the cycle with the sun above the horizon
  startPhase: 0.56, // the game starts in the late afternoon, near golden hour
  speed: 1, // dev: speed up the clock in lil-gui
  environmentRefresh: 2, // seconds between sky environment-map updates
};

/**
 * Sky and light colors by sun height (sun direction y). Values in between are blended.
 * The 0.3 key is the golden-hour look from PRD 1.1.
 */
export const SKY_KEYS = [
  { e: -0.3, top: 0x070b20, horizon: 0x1c2550, bottom: 0x0d1124, fog: 0x1d2645, hemiSky: 0x6a7ec0, hemiGround: 0x24342c, hemi: 0.8, env: 0.35, sunGlow: 0x000000 },
  { e: -0.06, top: 0x272a5c, horizon: 0xb8676a, bottom: 0x4a3446, fog: 0x7a5a6e, hemiSky: 0x9a88b0, hemiGround: 0x2e3a2c, hemi: 0.55, env: 0.4, sunGlow: 0xff7a50 },
  { e: 0.12, top: 0x4c4c8e, horizon: 0xf29a62, bottom: 0xc07e64, fog: 0xe39d7c, hemiSky: 0xffbf96, hemiGround: 0x4a6638, hemi: 0.85, env: 0.8, sunGlow: 0xffb070 },
  { e: 0.3, top: 0x5a5596, horizon: 0xf4a46e, bottom: 0xc98a6a, fog: 0xe9a985, hemiSky: 0xffc9a0, hemiGround: 0x4d6b3c, hemi: 0.9, env: 0.85, sunGlow: 0xffd2a1 },
  { e: 0.7, top: 0x3d78c8, horizon: 0xbfd6ea, bottom: 0xa6b8bc, fog: 0xbcd0de, hemiSky: 0xd6e6ff, hemiGround: 0x5a7a42, hemi: 1.0, env: 0.95, sunGlow: 0xfff0dc },
];

/** Moonlight at night (the full moon is opposite the sun). */
export const MOON = {
  color: 0xa8bcff,
  intensity: 0.9,
};

/** Thin fog that collects low in the valleys (on top of distance fog). */
export const VALLEY_FOG = {
  strength: 0.35, // maximum extra fog
  baseHeight: 1.5, // fog is densest below this height
  falloff: 6, // fog fades over this many units above the base
  startDistance: 25, // no valley fog right around the camera
  fullDistance: 160,
};

/** Wind-blown grass around the player (Phase 5a). */
export const GRASS = {
  bladeHeight: 0.45,
  bladeWidth: 0.13,
  windStrength: 0.35,
  windSpeed: 1.6,
  pushRadius: 1.2, // blades bend away from the hero
  hideAltitude: { from: 35, to: 70 }, // grass fades out as the camera climbs
};

/** Post-processing (Phase 5a; the quality toggle in Phase 5b turns it off on Low). */
export const POSTFX = {
  bloom: { strength: 0.32, radius: 0.55, threshold: 1.1 },
  ao: { radius: 1.2, scale: 1, samples: 12, blendIntensity: 0.85 },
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
  low: { maxPixelRatio: 1, shadows: false, shadowMapSize: 1024, viewDistance: 500, postprocessing: false, bloom: false, ao: false, grassCount: 18000, grassPatch: 70 },
  high: { maxPixelRatio: 2, shadows: true, shadowMapSize: 2048, viewDistance: 1200, postprocessing: true, bloom: true, ao: true, grassCount: 70000, grassPatch: 110 },
};

export function currentQuality() {
  return QUALITY[QUALITY.current];
}
