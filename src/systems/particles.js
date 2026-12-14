// Pooled glowing particles (fire, sparks, dust) drawn as one Points object
// with additive blending. Each particle fades from colorA to colorB.

import * as THREE from 'three';

const MAX = 1200;

const positions = new Float32Array(MAX * 3);
const ages = new Float32Array(MAX); // 0..1, >= 1 means dead
const sizes = new Float32Array(MAX);
const colorsA = new Float32Array(MAX * 3);
const colorsB = new Float32Array(MAX * 3);
const velocities = new Float32Array(MAX * 3);
const lifetimes = new Float32Array(MAX);
const growth = new Float32Array(MAX);
const drag = new Float32Array(MAX);
const lift = new Float32Array(MAX);
ages.fill(1);

let next = 0;
let geometry = null;

const PRESETS = {
  fire: { a: new THREE.Color(1.0, 0.85, 0.35), b: new THREE.Color(0.8, 0.12, 0.02), life: 0.65, size: 1.4, grow: 3.2, drag: 1.6, lift: 3 },
  spark: { a: new THREE.Color(1.0, 0.95, 0.7), b: new THREE.Color(1.0, 0.45, 0.1), life: 0.35, size: 0.35, grow: -0.5, drag: 2, lift: -6 },
  dust: { a: new THREE.Color(0.75, 0.66, 0.55), b: new THREE.Color(0.45, 0.4, 0.35), life: 0.8, size: 0.9, grow: 1.5, drag: 3, lift: 0.5 },
  gold: { a: new THREE.Color(1.0, 0.9, 0.4), b: new THREE.Color(1.0, 0.6, 0.1), life: 0.6, size: 0.4, grow: 0, drag: 1, lift: 2 },
};

export function init(scene) {
  geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aAge', new THREE.BufferAttribute(ages, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aColorA', new THREE.BufferAttribute(colorsA, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('aColorB', new THREE.BufferAttribute(colorsB, 3).setUsage(THREE.DynamicDrawUsage));

  const material = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: window.innerHeight / 2 } },
    vertexShader: /* glsl */ `
      attribute float aAge;
      attribute float aSize;
      attribute vec3 aColorA;
      attribute vec3 aColorB;
      uniform float uScale;
      varying float vAge;
      varying vec3 vColor;
      void main() {
        vAge = aAge;
        vColor = mix(aColorA, aColorB, aAge);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aAge >= 1.0 ? 0.0 : aSize * uScale / -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAge;
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float alpha = smoothstep(0.5, 0.1, d) * (1.0 - vAge);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(vColor * 1.6 * alpha, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  window.addEventListener('resize', () => {
    material.uniforms.uScale.value = window.innerHeight / 2;
  });
}

/**
 * Spawns one particle.
 * @param {'fire'|'spark'|'dust'|'gold'} kind
 * @param {{x:number,y:number,z:number}} position
 * @param {{x:number,y:number,z:number}} velocity
 * @param {number} [sizeScale]
 */
export function spawn(kind, position, velocity, sizeScale = 1) {
  const p = PRESETS[kind];
  const i = next;
  next = (next + 1) % MAX;
  positions[i * 3] = position.x;
  positions[i * 3 + 1] = position.y;
  positions[i * 3 + 2] = position.z;
  velocities[i * 3] = velocity.x;
  velocities[i * 3 + 1] = velocity.y;
  velocities[i * 3 + 2] = velocity.z;
  ages[i] = 0;
  lifetimes[i] = p.life * (0.8 + Math.random() * 0.4);
  sizes[i] = p.size * sizeScale;
  growth[i] = p.grow * sizeScale;
  drag[i] = p.drag;
  lift[i] = p.lift;
  colorsA[i * 3] = p.a.r;
  colorsA[i * 3 + 1] = p.a.g;
  colorsA[i * 3 + 2] = p.a.b;
  colorsB[i * 3] = p.b.r;
  colorsB[i * 3 + 1] = p.b.g;
  colorsB[i * 3 + 2] = p.b.b;
}

/** Spawns a small burst in random directions. */
export function burst(kind, position, count, speed, sizeScale = 1) {
  const v = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < count; i++) {
    v.x = (Math.random() - 0.5) * 2 * speed;
    v.y = Math.random() * speed;
    v.z = (Math.random() - 0.5) * 2 * speed;
    spawn(kind, position, v, sizeScale);
  }
}

export function update(dt) {
  for (let i = 0; i < MAX; i++) {
    if (ages[i] >= 1) continue;
    ages[i] = Math.min(1, ages[i] + dt / lifetimes[i]);
    const k = Math.exp(-drag[i] * dt);
    velocities[i * 3] *= k;
    velocities[i * 3 + 1] = velocities[i * 3 + 1] * k + lift[i] * dt;
    velocities[i * 3 + 2] *= k;
    positions[i * 3] += velocities[i * 3] * dt;
    positions[i * 3 + 1] += velocities[i * 3 + 1] * dt;
    positions[i * 3 + 2] += velocities[i * 3 + 2] * dt;
    sizes[i] = Math.max(0.05, sizes[i] + growth[i] * dt);
  }
  for (const name of ['position', 'aAge', 'aSize', 'aColorA', 'aColorB']) {
    geometry.attributes[name].needsUpdate = true;
  }
}
