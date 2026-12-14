// Wind-blown grass: one instanced draw call of blades in a square patch that
// follows the player. Each blade keeps a fixed spot in the world (its offset
// wraps around the patch), so blades never slide as the patch moves.
// Ground height and grass density come from a small data texture made from
// getHeight() at load time (no image files). Blades fade out at the patch edge.

import * as THREE from 'three';
import { GRASS, LOCATIONS, PALETTE, QUALITY, WORLD, currentQuality } from '../config.js';
import { getHeight, distanceToPath, WATER_LEVEL } from './terrain.js';
import { mulberry32 } from '../core/random.js';
import { smooth } from '../core/math.js';

const MAP = 400; // texels across the world (2 units each)
let mesh = null;
let uniforms = null;

/** RG half-float texture: R = ground height, G = grass density 0..1. */
function createGroundTexture() {
  const data = new Uint16Array(MAP * MAP * 2);
  const { village, castle } = LOCATIONS;
  const cell = WORLD.size / MAP;
  const heights = new Float32Array(MAP * MAP);
  for (let j = 0; j < MAP; j++) {
    for (let i = 0; i < MAP; i++) {
      heights[j * MAP + i] = getHeight(((i + 0.5) / MAP) * WORLD.size - WORLD.bound, ((j + 0.5) / MAP) * WORLD.size - WORLD.bound);
    }
  }
  const heightAt = (i, j) => heights[Math.min(MAP - 1, Math.max(0, j)) * MAP + Math.min(MAP - 1, Math.max(0, i))];
  for (let j = 0; j < MAP; j++) {
    for (let i = 0; i < MAP; i++) {
      const x = ((i + 0.5) / MAP) * WORLD.size - WORLD.bound;
      const z = ((j + 0.5) / MAP) * WORLD.size - WORLD.bound;
      const h = heightAt(i, j);
      // Upward part of the ground normal (1 = flat), from neighbouring heights.
      const dx = heightAt(i + 1, j) - heightAt(i - 1, j);
      const dz = heightAt(i, j + 1) - heightAt(i, j - 1);
      const flatness = (2 * cell) / Math.hypot(dx, 2 * cell, dz);
      let density = smooth(WATER_LEVEL + 0.4, WATER_LEVEL + 1.4, h); // none in or at the water
      density *= smooth(1.8, 3.6, distanceToPath(x, z)); // keep paths clear
      density *= smooth(14, 20, Math.hypot(x - village.x, z - village.z)); // village square
      density *= smooth(0, 4, Math.max(Math.abs(x - castle.x), Math.abs(z - castle.z)) - 36); // castle yard
      density *= smooth(0.72, 0.86, flatness); // not on steep rock
      density *= smooth(30, 22, h); // thins out on the high hills
      const k = (j * MAP + i) * 2;
      data[k] = THREE.DataUtils.toHalfFloat(h);
      data[k + 1] = THREE.DataUtils.toHalfFloat(density);
    }
  }
  const texture = new THREE.DataTexture(data, MAP, MAP, THREE.RGFormat, THREE.HalfFloatType);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** One blade: a tapered strip of 3 segments, 7 vertices, base at y = 0. */
function createBladeGeometry() {
  const w = GRASS.bladeWidth / 2;
  const positions = [-w, 0, 0, w, 0, 0, -w * 0.75, 0.35, 0, w * 0.75, 0.35, 0, -w * 0.4, 0.7, 0, w * 0.4, 0.7, 0, 0, 1, 0];
  const indices = [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6];
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(21).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setIndex(indices);
  return geometry;
}

export function init(scene) {
  const quality = currentQuality();
  // Room for the largest setting; the quality toggle only changes instanceCount and the patch size.
  const capacity = Math.max(QUALITY.low.grassCount, QUALITY.high.grassCount);
  const geometry = createBladeGeometry();
  const rng = mulberry32(99);
  const offsets = new Float32Array(capacity * 4); // x, z (0..1 of the patch), random, random
  for (let i = 0; i < capacity; i++) {
    offsets[i * 4] = rng();
    offsets[i * 4 + 1] = rng();
    offsets[i * 4 + 2] = rng();
    offsets[i * 4 + 3] = rng();
  }
  geometry.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 4));
  geometry.instanceCount = quality.grassCount;

  uniforms = {
    uGround: { value: createGroundTexture() },
    uCenter: { value: new THREE.Vector2() },
    uPlayer: { value: new THREE.Vector3() },
    uTime: { value: 0 },
    uPatch: { value: quality.grassPatch },
    uVisible: { value: 1 },
  };

  // Lambert lighting, shadows and fog come from three.js; only the vertex
  // position is replaced. The normal points up so blades shade like the ground.
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide, vertexColors: false });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `
        #include <common>
        attribute vec4 aOffset;
        uniform sampler2D uGround;
        uniform vec2 uCenter;
        uniform vec3 uPlayer;
        uniform float uTime;
        uniform float uPatch;
        uniform float uVisible;
        varying float vTip;
        varying vec3 vTint;
      `)
      .replace('#include <begin_vertex>', /* glsl */ `
        // World spot of this blade: its offset wrapped into the patch around uCenter.
        vec2 local = mod(aOffset.xy * uPatch - uCenter + uPatch * 0.5, uPatch) - uPatch * 0.5;
        vec2 world = uCenter + local;
        vec2 ground = texture2D(uGround, (world + ${WORLD.bound.toFixed(1)}) / ${WORLD.size.toFixed(1)}).rg;
        float edge = 1.0 - smoothstep(uPatch * 0.36, uPatch * 0.5, max(abs(local.x), abs(local.y)));
        float size = ground.g * edge * uVisible * step(aOffset.w, ground.g + 0.15) * (0.65 + aOffset.z * 0.7);

        float angle = aOffset.z * 6.2832;
        vec3 p = position * vec3(1.0, ${GRASS.bladeHeight.toFixed(3)} * size, 1.0);
        p.x *= step(0.001, size);
        p = vec3(p.x * cos(angle), p.y, p.x * sin(angle));

        // Wind: a slow wave across the valley plus a quick flutter; tips bend most.
        float bend = position.y * position.y;
        float wave = sin(dot(world, vec2(0.08, 0.05)) + uTime * ${GRASS.windSpeed.toFixed(3)}) * 0.7
          + sin(world.x * 0.7 + uTime * 3.1 + aOffset.w * 6.0) * 0.3;
        vec2 sway = vec2(0.8, 0.5) * wave * ${GRASS.windStrength.toFixed(3)} * bend;
        // Blades near the hero lean away.
        vec2 away = world - uPlayer.xz;
        float push = 1.0 - smoothstep(0.0, ${GRASS.pushRadius.toFixed(3)}, length(away));
        sway += normalize(away + 1e-4) * push * 0.5 * bend;
        p.xz += sway;

        vec3 transformed = vec3(world.x + p.x, ground.r - 0.05 + p.y, world.y + p.z);
        vTip = position.y;
        vTint = mix(vec3(0.85, 0.95, 0.8), vec3(1.1, 1.05, 0.85), aOffset.w);
      `)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTip;\nvarying vec3 vTint;')
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', /* glsl */ `
        vec3 grassBase = vec3(${colorGlsl(PALETTE.grassDark)});
        vec3 grassTip = vec3(${colorGlsl(PALETTE.grassLight)});
        vec4 diffuseColor = vec4(mix(grassBase * 0.7, grassTip * 1.15, vTip) * vTint, 1.0);
      `);
  };

  mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false; // positions are made in the shader
  mesh.receiveShadow = quality.shadows;
  mesh.name = 'grass';
  scene.add(mesh);
}

function colorGlsl(hex) {
  const c = new THREE.Color(hex); // linear values, like the material colors
  return `${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)}`;
}

/** Quality toggle: blade count, patch size and shadows. */
export function setQuality(count, patch, shadows) {
  mesh.geometry.instanceCount = count;
  uniforms.uPatch.value = patch;
  mesh.receiveShadow = shadows;
}

export function getMesh() {
  return mesh;
}

/**
 * @param {number} elapsed
 * @param {THREE.Vector3} focus patch center (hero, or the dragon when riding)
 * @param {THREE.Vector3} heroPosition
 * @param {number} cameraAltitude camera height above the ground
 */
export function update(elapsed, focus, heroPosition, cameraAltitude) {
  uniforms.uTime.value = elapsed;
  uniforms.uCenter.value.set(focus.x, focus.z);
  uniforms.uPlayer.value.copy(heroPosition);
  const { from, to } = GRASS.hideAltitude;
  uniforms.uVisible.value = 1 - smooth(from, to, cameraAltitude);
  mesh.visible = uniforms.uVisible.value > 0.01;
}
