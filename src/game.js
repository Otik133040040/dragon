// Game logic per frame: which entities update in which state, mounting and
// summoning the dragon, and which camera rig is active.
// main.js owns the renderer and the loop.

import * as THREE from 'three';
import { CAMERA, DRAGON, HERO, BOSS } from './config.js';
import { STATES, getState, setState, hasPlayerControl } from './core/state.js';
import * as input from './core/input.js';
import * as events from './core/events.js';
import * as cameraRig from './core/camera.js';
import * as heroModule from './entities/hero.js';
import * as dragonModule from './entities/dragon.js';
import * as heroCombat from './entities/heroCombat.js';
import * as dummyModule from './entities/dummy.js';
import * as enemyModule from './entities/enemy.js';
import * as bossModule from './entities/boss.js';
import * as loot from './entities/loot.js';
import * as particles from './systems/particles.js';
import { applyDeathPenalty } from './systems/gold.js';
import * as hud from './ui/hud.js';
import * as progress from './progress.js';
import * as dungeonGame from './dungeonGame.js';
import * as fade from './ui/fade.js';
import * as soundscape from './soundscape.js';
import * as tutorial from './ui/tutorial.js';
import { updateWorld } from './world/world.js';
import { isInsideCastle } from './world/castle.js';
import * as prompt from './ui/prompt.js';
import { notify } from './ui/notify.js';

const { hero } = heroModule;
const { dragon } = dragonModule;
const heroTarget = new THREE.Vector3();
const saddlePosition = new THREE.Vector3();
const saddleQuaternion = new THREE.Quaternion();
let elapsed = 0;
let gameOverTimer = -1; // counts down from the hero's death to the game over screen
let victoryTimer = -1;

export function init(scene) {
  heroModule.init(scene);
  heroCombat.init();
  dragonModule.init(scene);
  dummyModule.init(scene);
  loot.init(scene);
  enemyModule.init(scene);
  bossModule.init(scene);
  particles.init(scene);
  dungeonGame.init({ hero, placeHero: heroModule.placeAt });
  tutorial.init();
  progress.init(scene, {
    hero,
    boss: bossModule.boss,
    placeHero: (x, z) => heroModule.placeAt(x, z, 0),
    setBossDefeated: bossModule.setDefeated,
  });
  soundscape.init({ hero, dragon, boss: bossModule.boss });

  events.on(events.EVENTS.PLAYER_DIED, () => {
    gameOverTimer = HERO.deathDelay;
  });
  events.on(events.EVENTS.PLAYER_RESPAWNED, respawn);
  events.on(events.EVENTS.ENEMY_KILLED, ({ type }) => {
    if (type === 'boss') victoryTimer = BOSS.victoryDelay;
  });
}

function respawn() {
  heroCombat.respawn();
  cameraRig.setYaw(0);
  const lost = applyDeathPenalty();
  if (lost > 0) notify(`Kamu kehilangan ${lost} gold`, { type: 'warning', duration: 3 });
}

export function getHero() {
  return hero;
}

export function getDragon() {
  return dragon;
}

/** World simulation: runs only in PLAYING, RIDING and DIALOG. */
export function update(dt) {
  elapsed += dt;
  const state = getState();
  const onFoot = state === STATES.PLAYING;
  const riding = state === STATES.RIDING;

  const controls = onFoot && hero.alive && !fade.isActive();
  heroCombat.update(dt, { controls, cameraYaw: cameraRig.getYaw() });
  heroModule.update(dt, { controls, cameraYaw: cameraRig.getYaw() });
  heroCombat.animate(dt);
  if (controls) handleDragonInteraction();

  const event = dragonModule.update(dt, { controls: riding && dragon.mode === 'flying' });
  if (riding) {
    dragonModule.getSaddle(saddlePosition, saddleQuaternion);
    heroModule.followSaddle(saddlePosition, saddleQuaternion);
    if (dragon.mode === 'flying' && input.wasPressed('KeyF')) {
      if (!dragonModule.startLanding()) notify('Tidak bisa mendarat di sini', { type: 'warning' });
    }
    if (event === 'landed') dismount();
  }

  dummyModule.update(dt);
  enemyModule.update(dt, hero);
  bossModule.update(dt, hero);
  loot.update(dt, hero.position, onFoot && hero.alive);
  particles.update(dt);
  progress.update(dt);
  dungeonGame.update(dt);
  tutorial.update(dt, hero);
  soundscape.update(dt);
  updateTimers(dt);
  updateWorld(dt, elapsed, {
    heroPosition: hero.position,
    focus: riding ? dragon.position : hero.position,
    canInteract: onFoot,
  });
}

function updateTimers(dt) {
  if (gameOverTimer >= 0) {
    gameOverTimer -= dt;
    if (gameOverTimer < 0) setState(STATES.GAME_OVER);
  }
  if (victoryTimer >= 0 && hero.alive) {
    victoryTimer -= dt;
    if (victoryTimer < 0) setState(STATES.VICTORY);
  }
}

function handleDragonInteraction() {
  const distance = Math.hypot(dragon.position.x - hero.position.x, dragon.position.z - hero.position.z);
  if (dragonModule.isRideable() && distance < DRAGON.mountDistance + 2) {
    prompt.request('Tekan F untuk naik naga', 2);
    if (input.wasPressed('KeyF')) mount();
    return;
  }

  if (input.wasPressed('KeyR')) {
    if (dungeonGame.isInside()) {
      notify('Naga tidak bisa datang ke dalam dungeon', { type: 'warning' });
      return;
    }
    if (isInsideCastle(hero.position.x, hero.position.z)) {
      notify('Naga tidak bisa datang ke dalam kastil', { type: 'warning' });
      return;
    }
    const result = dragonModule.summon(hero.position.x, hero.position.z, hero.facing);
    if (result === 'ok') {
      notify('Kamu bersiul memanggil naga...');
      events.emit(events.EVENTS.SOUND, { name: 'whistle' });
    }
    else if (result === 'cooldown') notify(`Naga masih beristirahat (${Math.ceil(dragon.summonCooldown)} detik)`, { type: 'warning' });
    else if (result === 'blocked') notify('Tidak ada tempat untuk naga mendarat di sini', { type: 'warning' });
  }
}

function mount() {
  heroModule.setMounted(true);
  dragonModule.mount();
  cameraRig.beginTransition();
  setState(STATES.RIDING);
}

function dismount() {
  const side = dragon.yaw + Math.PI / 2;
  heroModule.setMounted(false);
  heroModule.placeAt(dragon.position.x - Math.sin(side) * 3.5, dragon.position.z - Math.cos(side) * 3.5, dragon.yaw);
  cameraRig.setYaw(dragon.yaw);
  cameraRig.beginTransition();
  setState(STATES.PLAYING);
}

/** Camera and per-frame UI: runs in every state so the view stays alive. */
export function updateView(dt) {
  const riding = getState() === STATES.RIDING || (getState() === STATES.PAUSED && hero.mounted);
  if (riding) {
    cameraRig.update(dt, dragonModule.getCameraRig());
  } else {
    heroTarget.copy(hero.position);
    heroTarget.y += 1.5;
    cameraRig.update(dt, { target: heroTarget, distance: CAMERA.distance, useMouse: hasPlayerControl() });
  }
  const state = getState();
  progress.updateView(dt, { cameraYaw: cameraRig.getYaw(), dragon, enemies: enemyModule.getEnemies() });
  prompt.flush();
  tutorial.updateView();
  soundscape.updateView();
  hud.update({
    hero,
    boss: bossModule.boss,
    visible: state !== STATES.MENU && state !== STATES.CLICK_TO_PLAY && state !== STATES.GAME_OVER && state !== STATES.VICTORY,
  });
}
