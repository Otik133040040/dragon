// Post-processing: light bloom (sun, fire, glowing eyes) and ambient
// occlusion (GTAO) so corners and object bases sit in the ground.
// With post-processing off (Low quality, Phase 5b) the scene renders directly.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { POSTFX } from '../config.js';

let renderer = null;
let scene = null;
let camera = null;
let composer = null;
let aoPass = null;
let bloomPass = null;
let enabled = false;
const hiddenForAo = []; // objects GTAO must not see (sky dome, grass, water, effects)

/**
 * @param {THREE.WebGLRenderer} targetRenderer
 * @param {THREE.Scene} targetScene
 * @param {THREE.Camera} targetCamera
 * @param {{ postprocessing: boolean, bloom: boolean, ao: boolean }} quality
 */
export function init(targetRenderer, targetScene, targetCamera, quality) {
  renderer = targetRenderer;
  scene = targetScene;
  camera = targetCamera;
  const width = window.innerWidth;
  const height = window.innerHeight;

  // Own multisampled half-float buffer: the composer would lose the renderer's antialiasing.
  composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples: 4 }),
  );
  composer.setSize(width, height);
  composer.addPass(new RenderPass(scene, camera));

  aoPass = new GTAOPass(scene, camera, width, height);
  aoPass.updateGtaoMaterial({ radius: POSTFX.ao.radius, scale: POSTFX.ao.scale, samples: POSTFX.ao.samples });
  aoPass.blendIntensity = POSTFX.ao.blendIntensity;
  // GTAO re-renders the scene for depth and normals: hide what it cannot handle
  // (the far-plane sky, shader-placed grass, transparent water, sprites).
  const render = aoPass.render.bind(aoPass);
  aoPass.render = (...args) => {
    const visible = hiddenForAo.map((object) => object.visible);
    for (const object of hiddenForAo) object.visible = false;
    render(...args);
    hiddenForAo.forEach((object, i) => (object.visible = visible[i]));
  };
  composer.addPass(aoPass);

  const { strength, radius, threshold } = POSTFX.bloom;
  bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), strength, radius, threshold);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  setQuality(quality);
}

/** Objects to leave out of the ambient-occlusion pass. */
export function hideFromAo(...objects) {
  hiddenForAo.push(...objects.filter(Boolean));
}

export function setQuality({ postprocessing, bloom, ao }) {
  enabled = postprocessing;
  aoPass.enabled = ao;
  bloomPass.enabled = bloom;
}

export function setSize(width, height) {
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(width, height);
}

export function render() {
  if (enabled) composer.render();
  else renderer.render(scene, camera);
}
