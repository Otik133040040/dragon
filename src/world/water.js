// Lake and river with a custom water shader: waves and normals come from a
// sum of sines in the fragment shader, with fresnel sky reflection and a
// sun highlight. No texture files.

import * as THREE from 'three';
import { WORLD, PALETTE } from '../config.js';
import { WATER_LEVEL } from './terrain.js';
import { SUN_DIRECTION } from './sky.js';

let material = null;

export function init(scene) {
  material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3() },
        uSunColor: { value: new THREE.Color(PALETTE.sun) },
        uDeep: { value: new THREE.Color(PALETTE.waterDeep) },
        uSky: { value: new THREE.Color(PALETTE.waterSky) },
        uLight: { value: new THREE.Color(1, 1, 1) },
      },
    ]),
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uDeep;
      uniform vec3 uSky;
      uniform vec3 uLight;
      varying vec3 vWorld;

      // Gradient of a sum of directional sine waves.
      vec2 waveGradient(vec2 p, float t) {
        vec2 g = vec2(0.0);
        vec2 d1 = normalize(vec2(1.0, 0.3));
        vec2 d2 = normalize(vec2(-0.4, 1.0));
        vec2 d3 = normalize(vec2(0.7, -0.8));
        vec2 d4 = normalize(vec2(-1.0, -0.2));
        g += d1 * 0.06 * cos(dot(d1, p) * 0.9 + t * 1.3);
        g += d2 * 0.05 * cos(dot(d2, p) * 1.4 + t * 1.7);
        g += d3 * 0.035 * cos(dot(d3, p) * 2.7 + t * 2.3);
        g += d4 * 0.025 * cos(dot(d4, p) * 4.1 + t * 2.9);
        return g;
      }

      void main() {
        vec2 g = waveGradient(vWorld.xz, uTime);
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 viewDir = normalize(cameraPosition - vWorld);

        float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 4.0);
        // Ripple shading keeps the surface from looking flat.
        float ripple = dot(g, vec2(0.7, 0.7)) * 2.5;
        vec3 color = (mix(uDeep, uSky, clamp(fresnel * 0.45, 0.0, 0.45)) + ripple * 0.04) * uLight;

        vec3 halfDir = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(n, halfDir), 0.0), 160.0);
        color += uSunColor * spec * 2.0;

        gl_FragColor = vec4(color, 0.9);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
    transparent: true,
    fog: true,
  });
  material.uniforms.uSunDir.value = SUN_DIRECTION; // shared: follows the clock

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.size, WORLD.size), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = WATER_LEVEL;
  mesh.name = 'water';
  scene.add(mesh);
}

const night = new THREE.Color(0.22, 0.27, 0.42);
const white = new THREE.Color(1, 1, 1);

/** @param {number} elapsed @param {object} state `sky` from dayNight.js */
export function update(elapsed, state) {
  material.uniforms.uTime.value = elapsed;
  // Darker, bluer water at night; the moon replaces the sun highlight.
  material.uniforms.uLight.value.lerpColors(white, night, state.night);
  material.uniforms.uSunDir.value = state.elevation > -0.03 ? SUN_DIRECTION : state.moonDirection;
  material.uniforms.uSunColor.value.copy(state.colors.sunGlow).lerp(night, state.night);
}
