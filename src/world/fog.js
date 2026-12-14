// Distance fog plus a thin valley fog that collects low in the terrain.
// The valley fog is added to three.js's fog shader chunks once at startup,
// so every material that uses fog (built-in or custom) gets it.

import * as THREE from 'three';
import { VALLEY_FOG, DUNGEON } from '../config.js';

const f = (n) => Number(n).toFixed(4);

THREE.ShaderChunk.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  varying float vFogHeight;
#endif
`;

THREE.ShaderChunk.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  // World height from the view-space position (the view matrix is rigid).
  vFogHeight = (transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz)).y;
#endif
`;

THREE.ShaderChunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying float vFogHeight;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif
`;

THREE.ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  float valleyHeight = exp( - max( vFogHeight - ${f(VALLEY_FOG.baseHeight)}, 0.0 ) / ${f(VALLEY_FOG.falloff)} );
  float valleyDistance = smoothstep( ${f(VALLEY_FOG.startDistance)}, ${f(VALLEY_FOG.fullDistance)}, vFogDepth );
  float valley = ${f(VALLEY_FOG.strength)} * valleyHeight * valleyDistance;
  fogFactor = 1.0 - ( 1.0 - fogFactor ) * ( 1.0 - valley );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif
`;

let fog = null;
let far = 0;

export function init(scene, viewDistance, color) {
  fog = new THREE.Fog(color, 120, viewDistance * 0.6);
  far = fog.far;
  scene.fog = fog;
}

/** View distance from the quality setting. */
export function setViewDistance(viewDistance) {
  far = viewDistance * 0.6;
}

/** @param {object} state `sky` from dayNight.js */
export function applyTime(state) {
  fog.color.copy(state.colors.fog);
  fog.near = 120;
  fog.far = far;
}

export function applyUnderground() {
  fog.color.set(DUNGEON.fog.color);
  fog.near = DUNGEON.fog.near;
  fog.far = DUNGEON.fog.far;
}
