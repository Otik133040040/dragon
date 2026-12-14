// Arched stone bridge over the river at LOCATIONS.bridge.
// Its deck is a walkable surface, and low walls on both sides keep the
// player from walking off the edge.

import * as THREE from 'three';
import { LOCATIONS, PALETTE } from '../config.js';
import { getHeight, WATER_LEVEL } from './terrain.js';
import * as colliders from './colliders.js';

const HALF_LENGTH = 17;
const HALF_WIDTH = 2.6;
const ARCH = 1.6;
const SEGMENTS = 14;

export function init(scene) {
  const { river, bridge } = LOCATIONS;
  const x = bridge.x;
  // Where the river crosses x = bridge.x
  const t = (x - river.from.x) / (river.to.x - river.from.x);
  const centerZ = river.from.z + (river.to.z - river.from.z) * t;
  const northZ = centerZ - HALF_LENGTH;
  const southZ = centerZ + HALF_LENGTH;
  const northY = getHeight(x, northZ);
  const southY = getHeight(x, southZ);

  const deckHeight = (z) => {
    const u = (z - northZ) / (southZ - northZ);
    return northY + (southY - northY) * u + 0.25 + Math.sin(Math.PI * u) * ARCH;
  };

  const stone = new THREE.MeshStandardMaterial({ color: PALETTE.stone, roughness: 0.9, flatShading: true });
  const group = new THREE.Group();

  for (let i = 0; i < SEGMENTS; i++) {
    const z0 = northZ + ((southZ - northZ) * i) / SEGMENTS;
    const z1 = northZ + ((southZ - northZ) * (i + 1)) / SEGMENTS;
    const y0 = deckHeight(z0);
    const y1 = deckHeight(z1);
    const length = Math.hypot(z1 - z0, y1 - y0) + 0.05;
    const angle = -Math.atan2(y1 - y0, z1 - z0);

    const deck = new THREE.Mesh(new THREE.BoxGeometry(HALF_WIDTH * 2, 0.6, length), stone);
    deck.position.set(x, (y0 + y1) / 2 - 0.3, (z0 + z1) / 2);
    deck.rotation.x = angle;
    group.add(deck);

    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, length), stone);
      wall.position.set(x + side * (HALF_WIDTH - 0.2), (y0 + y1) / 2 + 0.45, (z0 + z1) / 2);
      wall.rotation.x = angle;
      group.add(wall);
    }
  }

  // Two piers standing in the river
  for (const u of [0.36, 0.64]) {
    const z = northZ + (southZ - northZ) * u;
    const top = deckHeight(z) - 0.4;
    const bottom = WATER_LEVEL - 3;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(HALF_WIDTH * 2 - 0.4, top - bottom, 2.2), stone);
    pier.position.set(x, (top + bottom) / 2, z);
    group.add(pier);
  }

  group.traverse((child) => {
    child.castShadow = true;
    child.receiveShadow = true;
  });
  scene.add(group);

  colliders.addSurface({
    minX: x - HALF_WIDTH,
    maxX: x + HALF_WIDTH,
    minZ: northZ,
    maxZ: southZ,
    heightAt: (_x, z) => deckHeight(z),
  });
  for (const side of [-1, 1]) {
    colliders.addBox({ x: x + side * (HALF_WIDTH + 0.1), z: centerZ, halfWidth: 0.3, halfDepth: HALF_LENGTH - 1 });
  }
}
