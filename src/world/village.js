// The village: houses around a central well (the spawn and respawn point).
// NPCs are added in Phase 4.

import * as THREE from 'three';
import { LOCATIONS, PALETTE } from '../config.js';
import { mulberry32, range } from '../core/random.js';
import { yawFromDirection } from '../core/math.js';
import { getVillageHeight } from './terrain.js';
import * as colliders from './colliders.js';
import { mergeStatic } from '../core/mergeStatic.js';

const HOUSE_COUNT = 7;
const WALL_COLORS = [0xe8d6b5, 0xd9c09a, 0xefe2c8, 0xcfb08a];
const ROOF_COLORS = [PALETTE.roofRed, 0x7c4a3a, 0x52607a, 0x8a5a3c];

/** Triangular prism for a gable roof: ridge along local X. */
function createRoofGeometry(width, depth, height) {
  const shape = new THREE.Shape();
  shape.moveTo(-depth / 2, 0);
  shape.lineTo(depth / 2, 0);
  shape.lineTo(0, height);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
  geometry.translate(0, 0, -width / 2);
  geometry.rotateY(Math.PI / 2);
  return geometry;
}

function createHouse(rng, materials) {
  const width = range(rng, 7, 9.5);
  const depth = range(rng, 5.5, 7);
  const wallHeight = range(rng, 3.4, 4.2);
  const group = new THREE.Group();

  const wallMaterial = new THREE.MeshStandardMaterial({
    color: WALL_COLORS[Math.floor(rng() * WALL_COLORS.length)],
    roughness: 0.9,
  });
  const roofMaterial = new THREE.MeshStandardMaterial({
    color: ROOF_COLORS[Math.floor(rng() * ROOF_COLORS.length)],
    roughness: 0.8,
    flatShading: true,
  });

  const walls = new THREE.Mesh(new THREE.BoxGeometry(width, wallHeight, depth), wallMaterial);
  walls.position.y = wallHeight / 2;
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.8, depth + 0.4), materials.stone);
  foundation.position.y = 0.1;
  const roof = new THREE.Mesh(createRoofGeometry(width + 1, depth + 1.4, range(rng, 2.2, 3.2)), roofMaterial);
  roof.position.y = wallHeight;

  // Front faces -Z (toward the well).
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.3, 0.2), materials.wood);
  door.position.set(0, 1.15, -depth / 2 - 0.05);
  const windowLeft = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.15), materials.window);
  windowLeft.position.set(-width / 4 - 0.4, wallHeight * 0.6, -depth / 2 - 0.05);
  const windowRight = windowLeft.clone();
  windowRight.position.x = width / 4 + 0.4;
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.4, 0.8), materials.stone);
  chimney.position.set(width / 3, wallHeight + 1.6, depth / 5);

  group.add(walls, foundation, roof, door, windowLeft, windowRight, chimney);
  group.traverse((child) => {
    child.castShadow = true;
    child.receiveShadow = true;
  });
  return { group, width, depth, wallHeight };
}

function createWell(materials) {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 1, 14, 1, true), materials.stone);
  ring.position.y = 0.5;
  ring.material.side = THREE.DoubleSide;
  const water = new THREE.Mesh(new THREE.CircleGeometry(1.3, 14), new THREE.MeshStandardMaterial({ color: 0x2b4f6e }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.6;
  group.add(ring, water);
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.4, 0.2), materials.wood);
    post.position.set(side * 1.3, 1.2, 0);
    group.add(post);
  }
  const roof = new THREE.Mesh(createRoofGeometry(3.2, 2.4, 1), materials.roof);
  roof.position.y = 2.4;
  group.add(roof);
  group.traverse((child) => (child.castShadow = true));
  return group;
}

export function init(scene) {
  const rng = mulberry32(77);
  const { village } = LOCATIONS;
  const groundY = getVillageHeight();
  const materials = {
    stone: new THREE.MeshStandardMaterial({ color: PALETTE.stone, roughness: 0.95, flatShading: true }),
    wood: new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 }),
    window: new THREE.MeshStandardMaterial({ color: 0xffd38a, emissive: 0xc77a2a, emissiveIntensity: 0.6 }),
    roof: new THREE.MeshStandardMaterial({ color: PALETTE.roofRed, roughness: 0.8, flatShading: true }),
  };

  // Leave the north side open: the path to the bridge starts there.
  const start = 0.75;
  const end = Math.PI * 2 - 0.75;
  for (let i = 0; i < HOUSE_COUNT; i++) {
    const angle = start + ((end - start) * i) / (HOUSE_COUNT - 1) + range(rng, -0.08, 0.08);
    const radius = range(rng, 27, 34);
    // angle 0 = north (-Z)
    const x = village.x + Math.sin(angle) * radius;
    const z = village.z - Math.cos(angle) * radius;
    const yaw = yawFromDirection(village.x - x, village.z - z);

    const house = createHouse(rng, materials);
    mergeStatic(house.group);
    house.group.position.set(x, groundY, z);
    house.group.rotation.y = yaw;
    scene.add(house.group);
    colliders.addBox({
      x,
      z,
      halfWidth: house.width / 2 + 0.1,
      halfDepth: house.depth / 2 + 0.1,
      rotation: yaw,
      top: groundY + house.wallHeight + 3,
    });
  }

  const well = createWell(materials);
  well.position.set(village.x, groundY, village.z);
  scene.add(well);
  colliders.addCircle(village.x, village.z, 1.6);
  // The well roof: high enough to walk under, but it stops the camera (no view through the roof).
  colliders.addBox({ x: village.x, z: village.z, halfWidth: 1.9, halfDepth: 1.5, bottom: groundY + 2.2, top: groundY + 3.6 });
}
