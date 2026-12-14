// Low/High graphics quality (pause menu). Applies every setting live:
// pixel ratio, shadows, grass, view distance and post-processing.

import { QUALITY, currentQuality } from '../config.js';
import * as postfx from './postfx.js';
import { camera } from './camera.js';
import * as lighting from '../world/lighting.js';
import * as grass from '../world/grass.js';
import * as fog from '../world/fog.js';

let renderer = null;
let scene = null;

export function init(targetRenderer, targetScene) {
  renderer = targetRenderer;
  scene = targetScene;
}

export function get() {
  return QUALITY.current;
}

/** @param {'low' | 'high'} name */
export function set(name) {
  if (name !== 'low' && name !== 'high') return;
  QUALITY.current = name;
  apply();
}

export function apply() {
  const q = currentQuality();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.maxPixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  const shadowsChanged = renderer.shadowMap.enabled !== q.shadows;
  renderer.shadowMap.enabled = q.shadows;
  lighting.setShadows(q.shadows, q.shadowMapSize);
  grass.setQuality(q.grassCount, q.grassPatch, q.shadows);
  fog.setViewDistance(q.viewDistance);
  camera.far = q.viewDistance + 300;
  camera.updateProjectionMatrix();
  postfx.setQuality(q);
  postfx.setSize(window.innerWidth, window.innerHeight);
  // Materials compile shadow support in; rebuild them when shadows switch.
  if (shadowsChanged) {
    scene.traverse((object) => {
      if (!object.material) return;
      for (const material of [].concat(object.material)) material.needsUpdate = true;
    });
  }
}
