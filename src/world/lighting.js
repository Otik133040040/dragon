// Golden-hour lighting: a warm sun with soft shadows that follow the player,
// and a hemisphere light for colored fill.

import * as THREE from 'three';
import { PALETTE, SUN, currentQuality } from '../config.js';
import { SUN_DIRECTION } from './sky.js';

let sun = null;

export function init(scene) {
  const quality = currentQuality();

  const hemisphere = new THREE.HemisphereLight(PALETTE.hemisphereSky, PALETTE.hemisphereGround, SUN.hemisphereIntensity);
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
  sun.position.set(x, position.y, z).addScaledVector(SUN_DIRECTION, 200);
}
