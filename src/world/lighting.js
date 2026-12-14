// Sun (or moon at night) with soft shadows that follow the player, and a
// hemisphere light for colored fill. Colors follow the day-night clock.

import * as THREE from 'three';
import { PALETTE, SUN, MOON, DUNGEON, currentQuality } from '../config.js';
import { SUN_DIRECTION } from './sky.js';

let sun = null;
let hemisphere = null;
const lightDirection = SUN_DIRECTION.clone();
const moonColor = new THREE.Color(MOON.color);

export function init(scene) {
  const quality = currentQuality();

  hemisphere = new THREE.HemisphereLight(PALETTE.hemisphereSky, PALETTE.hemisphereGround, SUN.hemisphereIntensity);
  scene.add(hemisphere);

  sun = new THREE.DirectionalLight(PALETTE.sun, SUN.intensity);
  sun.castShadow = quality.shadows;
  sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
  const cam = sun.shadow.camera;
  cam.left = -SUN.shadowRadius;
  cam.right = SUN.shadowRadius;
  cam.top = SUN.shadowRadius;
  cam.bottom = -SUN.shadowRadius;
  cam.near = 1;
  cam.far = 400;
  cam.updateProjectionMatrix();
  sun.shadow.normalBias = 0.04;
  sun.shadow.bias = -0.0005;
  scene.add(sun, sun.target);
}

/** Moves the shadow area with the player, snapped to shadow texels to avoid shimmering. */
export function follow(position) {
  const texel = (SUN.shadowRadius * 2) / sun.shadow.mapSize.x;
  const x = Math.round(position.x / texel) * texel;
  const z = Math.round(position.z / texel) * texel;
  sun.target.position.set(x, position.y, z);
  sun.position.set(x, position.y, z).addScaledVector(lightDirection, 200);
}

/**
 * Sets light colors and the light direction from the clock. Near the horizon
 * both sun and moon are dim, so switching between them is not visible.
 * @param {object} state `sky` from dayNight.js
 */
export function applyTime(state) {
  const moonUp = state.elevation < -0.03;
  lightDirection.copy(moonUp ? state.moonDirection : SUN_DIRECTION);
  // Keep shadows from stretching to infinity at the horizon.
  if (lightDirection.y < 0.08) lightDirection.y = 0.08;
  lightDirection.normalize();
  if (moonUp) {
    sun.color.copy(moonColor);
    sun.intensity = MOON.intensity * state.night;
  } else {
    sun.color.copy(state.colors.sunGlow);
    sun.intensity = SUN.intensity * state.daylight;
  }
  hemisphere.color.copy(state.colors.hemiSky);
  hemisphere.groundColor.copy(state.colors.hemiGround);
  hemisphere.intensity = state.hemi;
}

const caveSky = new THREE.Color(0x6a5a8a);
const caveGround = new THREE.Color(0x1a1420);

/** Inside the dungeon: no sun or moon, only a faint purple fill (torches do the rest). */
export function applyUnderground() {
  sun.intensity = 0;
  hemisphere.color.copy(caveSky);
  hemisphere.groundColor.copy(caveGround);
  hemisphere.intensity = DUNGEON.hemiIntensity;
}

/** Quality toggle: shadows on/off and the shadow map size. */
export function setShadows(enabled, mapSize) {
  sun.castShadow = enabled;
  if (sun.shadow.mapSize.x !== mapSize) {
    sun.shadow.mapSize.set(mapSize, mapSize);
    sun.shadow.map?.dispose();
    sun.shadow.map = null; // recreated at the new size on the next render
  }
}
