// Builds the whole world in one call and updates its animated parts.

import * as THREE from 'three';
import { PALETTE, currentQuality } from '../config.js';
import { createTerrainMesh } from './terrain.js';
import * as sky from './sky.js';
import * as lighting from './lighting.js';
import * as water from './water.js';
import * as props from './props.js';
import * as bridge from './bridge.js';
import * as mushrooms from './mushrooms.js';
import * as village from './village.js';
import * as castle from './castle.js';
import * as dungeon from './dungeon.js';

export function buildWorld(scene, renderer) {
  const quality = currentQuality();
  scene.fog = new THREE.Fog(PALETTE.fog, 120, quality.viewDistance * 0.6);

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
}

/**
 * @param {number} dt
 * @param {number} elapsed game time in seconds
 * @param {{ heroPosition: THREE.Vector3, focus: THREE.Vector3, camera: THREE.Camera, canInteract: boolean }} context
 */
export function updateWorld(dt, elapsed, { heroPosition, focus, canInteract }) {
  water.update(elapsed);
  lighting.follow(focus);
  castle.update(dt, heroPosition);
  dungeon.update(heroPosition);
  mushrooms.update(dt, elapsed, heroPosition, canInteract);
}

/** Runs every frame, even while paused. */
export function updateView(camera) {
  sky.update(camera);
}
