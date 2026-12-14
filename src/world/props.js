// Blue-leaved trees and rocks, drawn with InstancedMesh so thousands of
// objects cost only a few draw calls.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createNoise2D } from 'simplex-noise';
import { WORLD, LOCATIONS, PALETTE } from '../config.js';
import { mulberry32, range } from '../core/random.js';
import { dist2 } from '../core/math.js';
import { getHeight, getSlope, distanceToPath, WATER_LEVEL } from './terrain.js';
import * as colliders from './colliders.js';

const TREE_COUNT = 750;
const ROCK_COUNT = 220;

const { village, castle, dungeonDoor, bridge, mushroomForest, trollForest } = LOCATIONS;
const density = createNoise2D(mulberry32(99));

/** Places that must stay clear of trees and rocks. */
function isBlocked(x, z, margin) {
  const h = getHeight(x, z);
  if (h < WATER_LEVEL + 1) return true;
  if (dist2(x, z, village.x, village.z) < village.radius + 6 + margin) return true;
  if (dist2(x, z, castle.x, castle.z) < 58 + margin) return true;
  if (dist2(x, z, dungeonDoor.x, dungeonDoor.z) < 14 + margin) return true;
  if (dist2(x, z, bridge.x, bridge.z) < 22 + margin) return true;
  if (distanceToPath(x, z) < 4 + margin) return true;
  if (getSlope(x, z) < 0.8) return true;
  return false;
}

function treeChance(x, z) {
  let chance = 0.18 + density(x * 0.008, z * 0.008) * 0.45;
  if (dist2(x, z, mushroomForest.x, mushroomForest.z) < mushroomForest.radius + 10) chance += 0.5;
  if (dist2(x, z, trollForest.x, trollForest.z) < trollForest.radius + 10) chance += 0.45;
  return chance;
}

function createTrees(scene, rng) {
  const trunkGeometry = new THREE.CylinderGeometry(0.22, 0.34, 2.6, 6).translate(0, 1.3, 0);
  const leavesGeometry = mergeGeometries([
    new THREE.ConeGeometry(2.1, 3.4, 7).translate(0, 3.6, 0),
    new THREE.ConeGeometry(1.6, 2.8, 7).translate(0, 5.3, 0),
    new THREE.ConeGeometry(1.0, 2.0, 7).translate(0, 6.7, 0),
  ]);

  const trunks = new THREE.InstancedMesh(
    trunkGeometry,
    new THREE.MeshStandardMaterial({ color: PALETTE.trunk, roughness: 0.9 }),
    TREE_COUNT,
  );
  const leaves = new THREE.InstancedMesh(
    leavesGeometry,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, flatShading: true }),
    TREE_COUNT,
  );

  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const position = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const base = new THREE.Color(PALETTE.leavesBlue);
  const color = new THREE.Color();

  let count = 0;
  for (let attempt = 0; attempt < 12000 && count < TREE_COUNT; attempt++) {
    const x = range(rng, -WORLD.bound + 10, WORLD.bound - 10);
    const z = range(rng, -WORLD.bound + 10, WORLD.bound - 10);
    if (rng() > treeChance(x, z) || isBlocked(x, z, 0)) continue;

    const s = range(rng, 0.75, 1.35);
    position.set(x, getHeight(x, z) - 0.15, z);
    quaternion.setFromAxisAngle(up, rng() * Math.PI * 2);
    scale.set(s, s * range(rng, 0.9, 1.15), s);
    matrix.compose(position, quaternion, scale);
    trunks.setMatrixAt(count, matrix);
    leaves.setMatrixAt(count, matrix);
    color.copy(base).offsetHSL(range(rng, -0.03, 0.03), range(rng, -0.1, 0.05), range(rng, -0.1, 0.08));
    leaves.setColorAt(count, color);
    colliders.addCircle(x, z, 0.45 * s);
    count++;
  }

  for (const mesh of [trunks, leaves]) {
    mesh.count = count;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }
}

function createRocks(scene, rng) {
  const rocks = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: PALETTE.rock, roughness: 0.95, flatShading: true }),
    ROCK_COUNT,
  );
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();
  const position = new THREE.Vector3();
  const color = new THREE.Color();

  let count = 0;
  for (let attempt = 0; attempt < 6000 && count < ROCK_COUNT; attempt++) {
    const x = range(rng, -WORLD.bound + 10, WORLD.bound - 10);
    const z = range(rng, -WORLD.bound + 10, WORLD.bound - 10);
    if (isBlocked(x, z, -2)) continue;

    const s = range(rng, 0.4, 2.2);
    position.set(x, getHeight(x, z) + s * 0.25, z);
    quaternion.setFromEuler(euler.set(rng() * 3, rng() * 3, rng() * 3));
    scale.set(s * range(rng, 0.8, 1.4), s * range(rng, 0.6, 1), s * range(rng, 0.8, 1.3));
    matrix.compose(position, quaternion, scale);
    rocks.setMatrixAt(count, matrix);
    rocks.setColorAt(count, color.setHex(PALETTE.rock).offsetHSL(0, 0, range(rng, -0.08, 0.08)));
    if (s > 1) colliders.addCircle(x, z, s * 0.9);
    count++;
  }

  rocks.count = count;
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  rocks.computeBoundingSphere();
  scene.add(rocks);
}

export function init(scene) {
  const rng = mulberry32(2024);
  createTrees(scene, rng);
  createRocks(scene, rng);
}
