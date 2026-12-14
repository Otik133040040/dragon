// Castle on the hill: walls with a south gate, corner towers and a keep.
// The courtyard in front of the keep is the boss arena (Phase 3).

import * as THREE from 'three';
import { LOCATIONS, PALETTE } from '../config.js';
import { getCastleHeight } from './terrain.js';
import * as colliders from './colliders.js';
import * as events from '../core/events.js';
import { mergeStatic } from '../core/mergeStatic.js';

const HALF = 32; // half the wall square
const THICK = 3;
const WALL_HEIGHT = 11;
const GATE_WIDTH = 8;
const GATE_HEIGHT = 7;
const KEEP = { width: 24, depth: 14, height: 16, offsetZ: -20 };

const center = LOCATIONS.castle;
let baseY = 0;
let gate = null;
let gateCollider = null;
let gateClosed = false;
let wasInside = false;

/** Courtyard (arena) bounds: in front of the keep, inside the walls. */
export const COURTYARD = {
  minX: center.x - HALF + THICK / 2,
  maxX: center.x + HALF - THICK / 2,
  minZ: center.z + KEEP.offsetZ + KEEP.depth / 2,
  maxZ: center.z + HALF - THICK / 2,
};

export const ARENA_CENTER = { x: center.x, z: (COURTYARD.minZ + COURTYARD.maxZ) / 2 };

export function isInsideCourtyard(x, z) {
  return x > COURTYARD.minX && x < COURTYARD.maxX && z > COURTYARD.minZ && z < COURTYARD.maxZ;
}

/** True anywhere within the castle walls (used to block dragon summoning). */
export function isInsideCastle(x, z) {
  return Math.abs(x - center.x) < HALF + 2 && Math.abs(z - center.z) < HALF + 2;
}

export function getBaseHeight() {
  return baseY;
}

function addWall(group, material, x, z, width, depth) {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(width, WALL_HEIGHT + 2, depth), material);
  wall.position.set(x, baseY + WALL_HEIGHT / 2 - 1, z);
  group.add(wall);
  colliders.addBox({ x, z, halfWidth: width / 2, halfDepth: depth / 2, top: baseY + WALL_HEIGHT });

  // Battlements along the top
  const along = width > depth ? 'x' : 'z';
  const length = Math.max(width, depth);
  const count = Math.floor(length / 2.6);
  const merlon = new THREE.BoxGeometry(1.3, 1.3, 1.3);
  for (let i = 0; i < count; i++) {
    const offset = -length / 2 + 1 + (i * (length - 2)) / Math.max(count - 1, 1);
    const m = new THREE.Mesh(merlon, material);
    m.position.set(along === 'x' ? x + offset : x, baseY + WALL_HEIGHT + 0.65, along === 'z' ? z + offset : z);
    group.add(m);
  }
}

function addTower(group, materials, x, z, radius, height) {
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.08, height + 2, 10), materials.stone);
  tower.position.set(x, baseY + height / 2 - 1, z);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(radius * 1.25, radius * 1.4, 10), materials.roof);
  roof.position.set(x, baseY + height + radius * 0.7, z);
  group.add(tower, roof);
  colliders.addCircle(x, z, radius);
}

export function init(scene) {
  baseY = getCastleHeight();
  const group = new THREE.Group();
  const materials = {
    stone: new THREE.MeshStandardMaterial({ color: PALETTE.stone, roughness: 0.92, flatShading: true }),
    dark: new THREE.MeshStandardMaterial({ color: 0x6f675f, roughness: 0.95, flatShading: true }),
    roof: new THREE.MeshStandardMaterial({ color: PALETTE.roofRed, roughness: 0.75, flatShading: true }),
    wood: new THREE.MeshStandardMaterial({ color: 0x4e3424, roughness: 0.9 }),
    banner: new THREE.MeshStandardMaterial({ color: 0x8e2430, roughness: 0.7, side: THREE.DoubleSide }),
  };

  const { x: cx, z: cz } = center;
  const full = HALF * 2 + THICK;
  addWall(group, materials.stone, cx, cz - HALF, full, THICK); // north
  addWall(group, materials.stone, cx - HALF, cz, THICK, full); // west
  addWall(group, materials.stone, cx + HALF, cz, THICK, full); // east
  const sideLength = HALF + THICK / 2 - GATE_WIDTH / 2;
  addWall(group, materials.stone, cx - GATE_WIDTH / 2 - sideLength / 2, cz + HALF, sideLength, THICK);
  addWall(group, materials.stone, cx + GATE_WIDTH / 2 + sideLength / 2, cz + HALF, sideLength, THICK);

  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    addTower(group, materials, cx + sx * HALF, cz + sz * HALF, 4.5, 17);
  }
  for (const side of [-1, 1]) {
    addTower(group, materials, cx + side * (GATE_WIDTH / 2 + 2.5), cz + HALF + 1, 2.8, 14);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 4), materials.banner);
    banner.position.set(cx + side * (GATE_WIDTH / 2 + 2.5), baseY + 9, cz + HALF + 3.9);
    group.add(banner);
  }

  // Lintel over the gate
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(GATE_WIDTH + 1, WALL_HEIGHT - GATE_HEIGHT + 1, THICK), materials.stone);
  lintel.position.set(cx, baseY + GATE_HEIGHT + (WALL_HEIGHT - GATE_HEIGHT) / 2, cz + HALF);
  group.add(lintel);

  // Portcullis-style gate: raised when open
  gate = new THREE.Mesh(new THREE.BoxGeometry(GATE_WIDTH, GATE_HEIGHT, 0.6), materials.wood);
  gate.position.set(cx, baseY + GATE_HEIGHT / 2 + GATE_HEIGHT - 0.5, cz + HALF);
  group.add(gate);
  gateCollider = colliders.addBox({ x: cx, z: cz + HALF, halfWidth: GATE_WIDTH / 2, halfDepth: 1.5, top: baseY + WALL_HEIGHT });
  gateCollider.enabled = false;

  // Keep
  const keepZ = cz + KEEP.offsetZ;
  const keep = new THREE.Mesh(new THREE.BoxGeometry(KEEP.width, KEEP.height + 2, KEEP.depth), materials.dark);
  keep.position.set(cx, baseY + KEEP.height / 2 - 1, keepZ);
  const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(KEEP.width * 0.62, 9, 4), materials.roof);
  keepRoof.rotation.y = Math.PI / 4;
  keepRoof.scale.z = KEEP.depth / KEEP.width;
  keepRoof.position.set(cx, baseY + KEEP.height + 4.5, keepZ);
  const keepDoor = new THREE.Mesh(new THREE.BoxGeometry(4, 6, 0.3), materials.wood);
  keepDoor.position.set(cx, baseY + 3, keepZ + KEEP.depth / 2 + 0.1);
  group.add(keep, keepRoof, keepDoor);
  colliders.addBox({ x: cx, z: keepZ, halfWidth: KEEP.width / 2, halfDepth: KEEP.depth / 2, top: baseY + KEEP.height });

  group.traverse((child) => {
    child.castShadow = true;
    child.receiveShadow = true;
  });
  mergeStatic(group, [gate]);
  scene.add(group);
}

export function setGateClosed(closed) {
  gateClosed = closed;
  gateCollider.enabled = closed;
}

export function isGateClosed() {
  return gateClosed;
}

export function update(dt, heroPosition) {
  // Animate the gate toward its target height.
  const targetY = baseY + GATE_HEIGHT / 2 + (gateClosed ? 0 : GATE_HEIGHT - 0.5);
  gate.position.y += (targetY - gate.position.y) * Math.min(1, dt * 6);

  const inside = isInsideCourtyard(heroPosition.x, heroPosition.z);
  if (inside && !wasInside) events.emit(events.EVENTS.AREA_ENTERED, { area: 'castle' });
  wasInside = inside;
}
