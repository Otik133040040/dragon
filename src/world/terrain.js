// Hills from simplex-noise and getHeight(x, z), used by every entity.
// The layout follows PRD section 5: flat village, castle hill with a plateau,
// a ridge behind the dungeon door, a lake, and a river flowing east.

import * as THREE from 'three';
import { createNoise2D } from 'simplex-noise';
import { WORLD, LOCATIONS, PALETTE } from '../config.js';
import { mulberry32 } from '../core/random.js';
import { lerp, smooth, dist2, distToSegment } from '../core/math.js';

export const WATER_LEVEL = 0;

const noiseA = createNoise2D(mulberry32(1337));
const noiseB = createNoise2D(mulberry32(7331));

const { village, castle, lake, river, dungeonDoor } = LOCATIONS;
const RIDGE = { x: dungeonDoor.x, z: dungeonDoor.z - 25 };

/** Dirt paths: village → bridge → castle gate. */
export const PATHS = [
  [{ x: 8, z: 105 }, { x: 100, z: 64 }],
  [{ x: 100, z: 23 }, { x: 180, z: -192 }],
];

function baseHeight(x, z) {
  return (
    7 +
    noiseA(x * 0.0035, z * 0.0035) * 9 +
    noiseA(x * 0.011 + 50, z * 0.011) * 3 +
    noiseB(x * 0.045, z * 0.045) * 0.6
  );
}

function rawHeight(x, z) {
  let h = baseHeight(x, z);
  // Castle hill
  const dc = dist2(x, z, castle.x, castle.z);
  h += 34 * Math.exp(-((dc / 85) ** 2));
  // Ridge (cliff) behind the dungeon door, stretched east-west
  const rx = (x - RIDGE.x) / 70;
  const rz = (z - RIDGE.z) / 22;
  h += 28 * Math.exp(-(rx * rx + rz * rz));
  // Mountains along the world edge
  const edge = Math.max(Math.abs(x), Math.abs(z));
  h += smooth(290, 395, edge) * (40 + noiseB(x * 0.02, z * 0.02) * 12);
  return h;
}

const VILLAGE_HEIGHT = Math.max(rawHeight(village.x, village.z), 2);
const CASTLE_HEIGHT = rawHeight(castle.x, castle.z);

export function getVillageHeight() {
  return VILLAGE_HEIGHT;
}

export function getCastleHeight() {
  return CASTLE_HEIGHT;
}

/** Ground height at (x, z). Fast enough to call many times per frame. */
export function getHeight(x, z) {
  let h = rawHeight(x, z);
  h = lerp(h, VILLAGE_HEIGHT, smooth(village.radius + 30, village.radius, dist2(x, z, village.x, village.z)));
  h = lerp(h, CASTLE_HEIGHT, smooth(58, 44, dist2(x, z, castle.x, castle.z)));
  h = Math.max(h, WATER_LEVEL + 0.8); // no random ponds outside the lake and river
  h = lerp(h, WATER_LEVEL - 4, smooth(lake.radius + 14, lake.radius - 18, dist2(x, z, lake.x, lake.z)));
  const dr = distToSegment(x, z, river.from, river.to);
  h = lerp(h, WATER_LEVEL - 2.5, smooth(river.width * 0.5 + 9, river.width * 0.5 - 1, dr));
  return h;
}

/** True where the water is too deep to walk through (lake and river). */
export function isDeepWater(height) {
  return height < WATER_LEVEL - 1;
}

/** Upward component of the ground normal: 1 = flat, lower = steeper. */
export function getSlope(x, z) {
  const e = 1.5;
  const dx = getHeight(x + e, z) - getHeight(x - e, z);
  const dz = getHeight(x, z + e) - getHeight(x, z - e);
  return 2 * e / Math.hypot(dx, 2 * e, dz);
}

export function distanceToPath(x, z) {
  let best = Infinity;
  for (const [a, b] of PATHS) best = Math.min(best, distToSegment(x, z, a, b));
  return best;
}

// ---------- Mesh ----------

const color = (hex) => new THREE.Color(hex);
const COLORS = {
  grassDark: color(PALETTE.grassDark),
  grassLight: color(PALETTE.grassLight),
  sand: color(PALETTE.sand),
  mud: color(0x6e5a43),
  dirt: color(PALETTE.dirt),
  rock: color(PALETTE.rock),
  cobble: color(0x8f857a),
};

export function createTerrainMesh() {
  const segments = 200;
  const geometry = new THREE.PlaneGeometry(WORLD.size, WORLD.size, segments, segments);
  geometry.rotateX(-Math.PI / 2);

  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    position.setY(i, getHeight(position.getX(i), position.getZ(i)));
  }
  geometry.computeVertexNormals();

  const normal = geometry.attributes.normal;
  const colors = new Float32Array(position.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const h = position.getY(i);

    c.lerpColors(COLORS.grassDark, COLORS.grassLight, noiseB(x * 0.02, z * 0.02) * 0.5 + 0.5);
    c.lerp(COLORS.dirt, smooth(16, 10, dist2(x, z, village.x, village.z)) * 0.9);
    c.lerp(COLORS.dirt, smooth(3.5, 1.5, distanceToPath(x, z)) * 0.8);
    c.lerp(COLORS.cobble, smooth(36, 30, Math.max(Math.abs(x - castle.x), Math.abs(z - castle.z))));
    c.lerp(COLORS.rock, smooth(0.86, 0.68, normal.getY(i)));
    c.lerp(COLORS.rock, smooth(28, 40, h) * 0.7);
    // Sand only on real shores (near the lake or the river), not on low plains.
    const shore = Math.max(
      smooth(lake.radius + 22, lake.radius + 8, dist2(x, z, lake.x, lake.z)),
      smooth(river.width * 0.5 + 16, river.width * 0.5 + 6, distToSegment(x, z, river.from, river.to)),
    );
    c.lerp(COLORS.sand, smooth(WATER_LEVEL + 1.6, WATER_LEVEL + 0.6, h) * shore);
    c.lerp(COLORS.mud, smooth(WATER_LEVEL - 0.5, WATER_LEVEL - 3, h));

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}
