// Phase 6 glue for sound: sounds that follow from what the hero and dragon
// are doing (footsteps, jumps, wing flaps, fire and wind loops), sounds for
// existing game events, and the music mood. One-shot sounds from other
// modules arrive through the `sound` event (see audio.js).

import { AUDIO, DRAGON } from './config.js';
import { STATES, getState, isWorldActive, onEnter } from './core/state.js';
import * as events from './core/events.js';
import * as audio from './systems/audio.js';
import { sky } from './world/dayNight.js';
import * as dungeonGame from './dungeonGame.js';

let hero = null;
let dragon = null;
let boss = null;
let lastX = 0;
let lastZ = 0;
let stride = 0;
let airTime = 0;
let wasOnGround = true;
let flapCycle = 0;
let wasDragonGround = true;

/** @param {{ hero: object, dragon: object, boss: object }} game */
export function init(game) {
  ({ hero, dragon, boss } = game);
  lastX = hero.position.x;
  lastZ = hero.position.z;
  audio.init();

  const { EVENTS } = events;
  events.on(EVENTS.GOLD_CHANGED, ({ amount }) => {
    if (amount > 0) audio.play('coin');
  });
  events.on(EVENTS.ENEMY_KILLED, ({ type }) => {
    if (type === 'boss') return audio.play('bossDeath');
    audio.play('enemyDeath', { volume: 0.8 });
    if (type === 'skeleton') audio.play('bones');
  });
  events.on(EVENTS.QUEST_UPDATED, () => audio.play('questUpdate'));
  events.on(EVENTS.QUEST_COMPLETED, () => audio.play('questDone'));
  events.on(EVENTS.NPC_TALKED, () => audio.play('talk'));
  events.on(EVENTS.PLAYER_DIED, () => audio.play('heroDeath'));
  onEnter(STATES.VICTORY, () => audio.play('victory'));
}

/** World update (PLAYING, RIDING, DIALOG): footsteps, jumps and landings, wing flaps. */
export function update(dt) {
  const { x, z } = hero.position;
  const moved = Math.hypot(x - lastX, z - lastZ);
  lastX = x;
  lastZ = z;

  if (!hero.mounted && hero.alive) {
    if (hero.onGround && hero.rollTime <= 0 && moved < 2) {
      // moved < 2 skips teleports (respawn, entering the dungeon).
      const running = moved / Math.max(dt, 1e-3) > 7;
      stride += moved;
      if (stride >= (running ? AUDIO.runStepDistance : AUDIO.stepDistance)) {
        stride = 0;
        audio.play(dungeonGame.isInside() ? 'stepStone' : 'step', { volume: running ? 1 : 0.8 });
      }
    }
    if (wasOnGround && !hero.onGround && hero.velocityY > 1) audio.play('jump');
    if (!wasOnGround && hero.onGround && airTime > 0.3) audio.play('land', { volume: Math.min(1, airTime) });
  }
  airTime = hero.onGround ? 0 : airTime + dt;
  wasOnGround = hero.onGround;

  // One flap sound per wing beat while the dragon is in the air.
  const airborne = dragon.mode !== 'ground';
  const cycle = Math.floor(dragon.flapTime / (Math.PI * 2));
  if (airborne && cycle !== flapCycle) {
    audio.play('flap', { x: dragon.position.x, z: dragon.position.z, volume: hero.mounted ? 0.6 : 1 });
  }
  flapCycle = cycle;
  if (!wasDragonGround && !airborne) audio.play('land', { x: dragon.position.x, z: dragon.position.z, volume: 1 });
  if (wasDragonGround && dragon.mode === 'summon') audio.play('roar', { x: dragon.position.x, z: dragon.position.z });
  wasDragonGround = !airborne;
}

/** Every frame, in every state: listener, fire and wind loops, music mood. */
export function updateView() {
  const state = getState();
  const active = isWorldActive();
  const flying = hero.mounted && dragon.mode === 'flying';
  audio.setListener(hero.position.x, hero.position.z);
  audio.setLoop('fire', active && dragon.firing ? AUDIO.fireVolume : 0);
  const speed = (dragon.speed - DRAGON.minSpeed) / (DRAGON.maxSpeed - DRAGON.minSpeed);
  audio.setLoop('wind', active && flying ? AUDIO.windMaxVolume * (0.35 + 0.65 * Math.max(0, speed)) : 0);

  let mood = 'explore';
  if (boss.fighting && boss.alive) mood = 'boss';
  else if (dungeonGame.isInside()) mood = 'dungeon';
  else if (sky.night > 0.5) mood = 'night';
  const menu = state === STATES.MENU || state === STATES.PAUSED || state === STATES.CLICK_TO_PLAY;
  audio.update({ mood, menu });
}
