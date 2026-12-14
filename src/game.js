// Game logic per frame: which entities update in which state, and which
// camera rig is active. main.js owns the renderer and the loop.

import * as THREE from 'three';
import { CAMERA } from './config.js';
import { STATES, getState, hasPlayerControl } from './core/state.js';
import * as cameraRig from './core/camera.js';
import * as heroModule from './entities/hero.js';
import { updateWorld } from './world/world.js';
import * as prompt from './ui/prompt.js';

const { hero } = heroModule;
const heroTarget = new THREE.Vector3();
let elapsed = 0;

export function init(scene) {
  heroModule.init(scene);
}

export function getHero() {
  return hero;
}

/** World simulation: runs only in PLAYING, RIDING and DIALOG. */
export function update(dt) {
  elapsed += dt;
  const state = getState();
  const controls = hasPlayerControl() && state === STATES.PLAYING;

  heroModule.update(dt, { controls, cameraYaw: cameraRig.getYaw() });

  updateWorld(dt, elapsed, {
    heroPosition: hero.position,
    focus: hero.position,
    canInteract: controls,
  });
}

/** Camera and per-frame UI: runs in every state so the view stays alive. */
export function updateView(dt) {
  heroTarget.copy(hero.position);
  heroTarget.y += 1.5;
  cameraRig.update(dt, { target: heroTarget, distance: CAMERA.distance, useMouse: hasPlayerControl() });
  prompt.flush();
}
