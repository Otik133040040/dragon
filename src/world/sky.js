// Sky dome: gradient, sun glow, stars and a full moon, all in one shader with
// no textures. Colors come from the day-night clock (dayNight.js). The
// environment light is rendered from the same dome (PMREMGenerator, no HDR
// file) and refreshed every few seconds as the sky changes.

import * as THREE from 'three';
import { PALETTE, SUN, TIME } from '../config.js';

export const SUN_DIRECTION = new THREE.Vector3(SUN.direction.x, SUN.direction.y, SUN.direction.z).normalize();

let dome = null;
let material = null;
let envScene = null;
let pmrem = null;
let sceneRef = null;
let envTimer = Infinity;

function createSkyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(PALETTE.skyTop) },
      uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
      uBottom: { value: new THREE.Color(PALETTE.skyBottom) },
      uSunColor: { value: new THREE.Color(PALETTE.sun) },
      uSunDir: { value: SUN_DIRECTION },
      uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
      uNight: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww; // always at the far plane
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform float uNight;
      uniform float uTime;
      varying vec3 vDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      // Small sharp stars on a 3D grid; a few twinkle.
      float stars(vec3 dir) {
        vec3 p = dir * 220.0;
        vec3 cell = floor(p);
        float h = hash(cell);
        if (h < 0.985) return 0.0;
        vec3 offset = vec3(hash(cell + 3.1), hash(cell + 7.7), hash(cell + 1.3)) - 0.5;
        float d = length(fract(p) - 0.5 - offset * 0.5);
        float twinkle = 0.65 + 0.35 * sin(uTime * (1.5 + h * 3.0) + h * 80.0);
        return smoothstep(0.16, 0.0, d) * twinkle * (h - 0.985) * 66.0;
      }

      void main() {
        vec3 dir = normalize(vDir);
        float y = dir.y;
        vec3 color = y > 0.0
          ? mix(uHorizon, uTop, pow(y, 0.55))
          : mix(uHorizon, uBottom, min(-y * 4.0, 1.0));

        // Sun disc and glow, gone once the sun is below the horizon.
        float sunUp = smoothstep(-0.12, 0.02, uSunDir.y);
        float s = max(dot(dir, uSunDir), 0.0);
        color += uSunColor * sunUp * (pow(s, 900.0) * 6.0 + pow(s, 24.0) * 0.45 + pow(s, 4.0) * 0.12);

        // Night: stars and a full moon.
        float above = smoothstep(-0.02, 0.12, y);
        color += vec3(0.85, 0.9, 1.0) * stars(dir) * uNight * above;
        float m = dot(dir, uMoonDir);
        float disc = smoothstep(0.99955, 0.9998, m);
        float maria = 0.82 + 0.18 * hash(floor(dir * 900.0));
        color = mix(color, vec3(1.6, 1.62, 1.75) * maria, disc * uNight);
        color += vec3(0.35, 0.42, 0.65) * pow(max(m, 0.0), 300.0) * uNight * 0.6;

        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
}

export function init(scene, renderer) {
  sceneRef = scene;
  material = createSkyMaterial();
  dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), material);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  dome.name = 'skyDome';
  scene.add(dome);

  // The environment scene shares the dome material, so it always matches the sky.
  envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(dome.geometry, material));
  pmrem = new THREE.PMREMGenerator(renderer);
  refreshEnvironment();
  scene.environmentIntensity = SUN.environmentIntensity;
}

export function getDome() {
  return dome;
}

function refreshEnvironment() {
  const previous = sceneRef.environment;
  sceneRef.environment = pmrem.fromScene(envScene, 0.04).texture;
  previous?.dispose();
  envTimer = 0;
}

/**
 * Applies the day-night colors. Called from the world update.
 * @param {number} dt
 * @param {number} elapsed
 * @param {object} state `sky` from dayNight.js
 */
export function applyTime(dt, elapsed, state) {
  const u = material.uniforms;
  u.uTop.value.copy(state.colors.top);
  u.uHorizon.value.copy(state.colors.horizon);
  u.uBottom.value.copy(state.colors.bottom);
  u.uSunColor.value.copy(state.colors.sunGlow);
  u.uMoonDir.value.copy(state.moonDirection);
  u.uNight.value = state.night;
  u.uTime.value = elapsed;
  sceneRef.environmentIntensity = state.env;

  envTimer += dt;
  if (envTimer >= TIME.environmentRefresh) refreshEnvironment();
}

/** Keeps the dome centered on the camera. */
export function update(camera) {
  dome.position.copy(camera.position);
}
