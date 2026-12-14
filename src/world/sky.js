// Sky dome with a sunset gradient and a sun glow, plus environment lighting
// generated from the same sky (PMREMGenerator.fromScene, no HDR file).
// Phase 5a turns this into a full day-night cycle.

import * as THREE from 'three';
import { PALETTE, SUN } from '../config.js';

export const SUN_DIRECTION = new THREE.Vector3(SUN.direction.x, SUN.direction.y, SUN.direction.z).normalize();

let dome = null;

function createSkyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(PALETTE.skyTop) },
      uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
      uBottom: { value: new THREE.Color(PALETTE.skyBottom) },
      uSunColor: { value: new THREE.Color(PALETTE.sun) },
      uSunDir: { value: SUN_DIRECTION.clone() },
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
      varying vec3 vDir;
      void main() {
        vec3 dir = normalize(vDir);
        float y = dir.y;
        vec3 color = y > 0.0
          ? mix(uHorizon, uTop, pow(y, 0.55))
          : mix(uHorizon, uBottom, min(-y * 4.0, 1.0));
        float s = max(dot(dir, uSunDir), 0.0);
        color += uSunColor * (pow(s, 900.0) * 6.0 + pow(s, 24.0) * 0.45 + pow(s, 4.0) * 0.12);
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

function createDome() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), createSkyMaterial());
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

export function init(scene, renderer) {
  dome = createDome();
  scene.add(dome);

  // Environment light from the sky itself.
  const envScene = new THREE.Scene();
  envScene.add(createDome());
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = SUN.environmentIntensity;
  pmrem.dispose();
}

/** Keeps the dome centered on the camera. */
export function update(camera) {
  dome.position.copy(camera.position);
}
