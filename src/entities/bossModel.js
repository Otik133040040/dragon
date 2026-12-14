// Varkhul, the stone knight: built from irregular angular rock chunks with a
// huge axe. Faces -Z, about 4.6 units tall.

import * as THREE from 'three';
import { mulberry32 } from '../core/random.js';
import { mergeStatic } from '../core/mergeStatic.js';

const rng = mulberry32(777);

/** An irregular angular rock: an icosahedron with jittered vertices. */
function chunk(radius, material, detail = 0) {
  const geometry = new THREE.IcosahedronGeometry(radius, detail);
  const position = geometry.attributes.position;
  const offsets = new Map();
  for (let i = 0; i < position.count; i++) {
    // Same jitter for vertices that share a position, so the surface stays closed.
    const key = `${position.getX(i).toFixed(3)},${position.getY(i).toFixed(3)},${position.getZ(i).toFixed(3)}`;
    if (!offsets.has(key)) offsets.set(key, 0.78 + rng() * 0.38);
    const k = offsets.get(key);
    position.setXYZ(i, position.getX(i) * k, position.getY(i) * k, position.getZ(i) * k);
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

function place(mesh, x, y, z, sx = 1, sy = 1, sz = 1) {
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.rotation.set(rng() * 0.6, rng() * Math.PI, rng() * 0.6);
  return mesh;
}

export function createBossModel() {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const stone = new THREE.MeshStandardMaterial({ color: 0x7d7670, roughness: 0.95, flatShading: true, emissive: 0xff3300, emissiveIntensity: 0 });
  const darkStone = new THREE.MeshStandardMaterial({ color: 0x55504c, roughness: 1, flatShading: true, emissive: 0xff3300, emissiveIntensity: 0 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x5c5f66, metalness: 0.8, roughness: 0.4, flatShading: true });
  const handleWood = new THREE.MeshStandardMaterial({ color: 0x3e2a1d, roughness: 0.9 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff6a10, emissiveIntensity: 3 });

  // Body: torso, shoulders, hips. `body` bobs and leans as one group.
  const body = new THREE.Group();
  body.position.y = 2.2;
  body.add(place(chunk(1.05, stone, 1), 0, 0.55, 0, 1.15, 1.05, 0.85));
  body.add(place(chunk(0.75, darkStone), 0, -0.35, 0.05, 1.1, 0.8, 0.8));
  body.add(place(chunk(0.6, darkStone), -1.05, 1.15, 0, 1, 0.8, 1));
  body.add(place(chunk(0.6, darkStone), 1.05, 1.15, 0, 1, 0.8, 1));
  // Glowing crack in the chest
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), glow);
  core.position.set(0, 0.6, -0.85);
  core.scale.set(0.7, 1.4, 0.5);
  body.add(core);

  const head = new THREE.Group();
  head.position.set(0, 1.75, -0.15);
  head.add(place(chunk(0.48, stone), 0, 0, 0, 0.9, 1, 0.95));
  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.05), glow);
    eye.position.set(side * 0.16, 0.05, -0.42);
    head.add(eye);
    eyes.push(eye);
  }
  // Horned crest
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 5), darkStone);
    horn.position.set(side * 0.35, 0.4, 0);
    horn.rotation.z = -side * 0.5;
    head.add(horn);
  }
  body.add(head);
  root.add(body);

  // Legs
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.55, 1.75, 0);
    leg.add(place(chunk(0.42, darkStone), 0, -0.45, 0, 1, 1.4, 1));
    leg.add(place(chunk(0.38, stone), 0, -1.25, 0, 1, 1.3, 1));
    leg.add(place(chunk(0.4, darkStone), 0, -1.65, -0.15, 1.1, 0.5, 1.4));
    root.add(leg);
    legs.push(leg);
  }

  // Arms hang from the shoulders (pivots inside `body`).
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 1.25, 1.05, 0);
    arm.add(place(chunk(0.36, stone), 0, -0.55, 0, 1, 1.5, 1));
    arm.add(place(chunk(0.33, darkStone), 0, -1.35, 0, 1, 1.3, 1));
    arm.add(place(chunk(0.32, stone), 0, -1.85, 0, 1, 1, 1));
    body.add(arm);
    arms.push(arm);
  }

  // Huge axe in the right hand: handle along the forearm, double blade at the end.
  const axe = new THREE.Group();
  axe.position.set(0, -1.9, 0);
  axe.rotation.x = -Math.PI / 2 + 0.25;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 8), handleWood);
  handle.position.y = 0.9;
  axe.add(handle);
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.25);
  bladeShape.quadraticCurveTo(0.6, -0.6, 1.05, -0.85);
  bladeShape.quadraticCurveTo(0.8, 0, 1.05, 0.85);
  bladeShape.quadraticCurveTo(0.6, 0.6, 0, 0.25);
  bladeShape.lineTo(0, -0.25);
  const bladeGeometry = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  bladeGeometry.translate(0, 0, -0.04);
  for (const side of [-1, 1]) {
    const blade = new THREE.Mesh(bladeGeometry, iron);
    blade.position.y = 2.2;
    blade.rotation.y = side > 0 ? 0 : Math.PI;
    axe.add(blade);
  }
  arms[1].add(axe);

  root.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  const parts = { body, head, legs, arms, axe, eyes, core };
  mergeStatic(root, parts);
  return { root, parts, materials: { stone, darkStone, glow } };
}

const boulderMaterial = new THREE.MeshStandardMaterial({ color: 0x6e6862, roughness: 1, flatShading: true });

/** A thrown boulder. */
export function createBoulderMesh() {
  const mesh = chunk(0.9, boulderMaterial);
  mesh.castShadow = true;
  return mesh;
}
