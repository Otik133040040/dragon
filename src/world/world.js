// Builds the whole world in one call and updates its animated parts.

import { PALETTE, DUNGEON, currentQuality } from '../config.js';
import * as fog from './fog.js'; // first: patches the fog shader chunks
import { createTerrainMesh, getHeight } from './terrain.js';
import * as sky from './sky.js';
import * as dayNight from './dayNight.js';
import * as grass from './grass.js';
import * as lighting from './lighting.js';
import * as water from './water.js';
import * as props from './props.js';
import * as bridge from './bridge.js';
import * as mushrooms from './mushrooms.js';
import * as village from './village.js';
import * as castle from './castle.js';
import * as dungeon from './dungeon.js';
import * as dungeonInterior from './dungeonInterior.js';
import { isUnderground } from './colliders.js';

let sceneRef = null;

export function buildWorld(scene, renderer) {
  sceneRef = scene;
  const quality = currentQuality();
  fog.init(scene, quality.viewDistance, PALETTE.fog);

  sky.init(scene, renderer);
  lighting.init(scene);
  scene.add(createTerrainMesh());
  water.init(scene);
  village.init(scene);
  castle.init(scene);
  dungeon.init(scene);
  bridge.init(scene);
  props.init(scene);
  mushrooms.init(scene);
  grass.init(scene);
  dungeonInterior.init(scene);
  applyTime(0, 0);
}

function applyTime(dt, elapsed) {
  const state = dayNight.sky;
  sky.applyTime(dt, elapsed, state);
  lighting.applyTime(state);
  fog.applyTime(state);
  water.update(elapsed, state);
}

/**
 * @param {number} dt
 * @param {number} elapsed game time in seconds
 * @param {{ heroPosition: import('three').Vector3, focus: import('three').Vector3, canInteract: boolean }} context
 */
export function updateWorld(dt, elapsed, { heroPosition, focus, canInteract }) {
  dayNight.update(dt);
  applyTime(dt, elapsed);
  const underground = isUnderground(focus.x, focus.z);
  if (underground) {
    lighting.applyUnderground();
    fog.applyUnderground();
    sceneRef.environmentIntensity = DUNGEON.envIntensity;
  }
  grass.update(elapsed, focus, heroPosition, underground ? Infinity : focus.y - getHeight(focus.x, focus.z));
  dungeonInterior.update(dt, elapsed, heroPosition);
  lighting.follow(focus);
  castle.update(dt, heroPosition);
  dungeon.update(heroPosition);
  mushrooms.update(dt, elapsed, heroPosition, canInteract);
}

/** Runs every frame, even while paused. */
export function updateView(camera) {
  sky.update(camera);
}

/** Objects the ambient-occlusion pass must skip: the sky, grass, water, sprites and particles. */
export function getEffectExclusions(scene) {
  const list = [sky.getDome(), grass.getMesh()];
  scene.traverse((object) => {
    if (object.isSprite || object.isPoints || object.name === 'water') list.push(object);
  });
  return list;
}
