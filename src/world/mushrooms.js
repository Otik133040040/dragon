// Collectible mushrooms in the mushroom forest. Picked up with E, they emit
// itemCollected and grow back after a while, so the quest can always be done.

import * as THREE from 'three';
import { LOCATIONS } from '../config.js';
import { mulberry32, range } from '../core/random.js';
import { getHeight, getSlope, WATER_LEVEL } from './terrain.js';
import * as input from '../core/input.js';
import * as events from '../core/events.js';
import * as prompt from '../ui/prompt.js';

const COUNT = 9;
const PICK_RANGE = 2.4;
const REGROW_TIME = 90;

const mushrooms = [];

function createMushroomMesh(materials) {
  const group = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.5, 8), materials.stem);
  stem.position.y = 0.25;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), materials.cap);
  cap.position.y = 0.45;
  cap.scale.y = 0.75;
  group.add(stem, cap);
  for (let i = 0; i < 4; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), materials.dot);
    const a = (i / 4) * Math.PI * 2 + 0.4;
    dot.position.set(Math.cos(a) * 0.26, 0.69, Math.sin(a) * 0.26);
    group.add(dot);
  }
  group.traverse((child) => (child.castShadow = true));
  group.scale.setScalar(1.3);
  return group;
}

export function init(scene) {
  const rng = mulberry32(555);
  const materials = {
    stem: new THREE.MeshStandardMaterial({ color: 0xf1e6d0, roughness: 0.8 }),
    cap: new THREE.MeshStandardMaterial({ color: 0xd8453a, emissive: 0x5a120a, roughness: 0.5 }),
    dot: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
  };
  const { mushroomForest: forest } = LOCATIONS;

  for (let attempt = 0; attempt < 400 && mushrooms.length < COUNT; attempt++) {
    const angle = rng() * Math.PI * 2;
    const radius = range(rng, 4, forest.radius - 5);
    const x = forest.x + Math.cos(angle) * radius;
    const z = forest.z + Math.sin(angle) * radius;
    const h = getHeight(x, z);
    if (h < WATER_LEVEL + 1 || getSlope(x, z) < 0.85) continue;
    if (mushrooms.some((m) => Math.hypot(m.x - x, m.z - z) < 6)) continue;

    const mesh = createMushroomMesh(materials);
    mesh.position.set(x, h, z);
    mesh.rotation.y = rng() * Math.PI * 2;
    scene.add(mesh);
    mushrooms.push({ x, z, mesh, available: true, regrowAt: 0 });
  }
}

/**
 * @param {number} dt
 * @param {number} elapsed game time in seconds
 * @param {THREE.Vector3} heroPosition
 * @param {boolean} canInteract hero is on foot and in control
 */
export function update(dt, elapsed, heroPosition, canInteract) {
  let nearest = null;
  let nearestDistance = PICK_RANGE;

  for (const m of mushrooms) {
    if (!m.available) {
      if (elapsed >= m.regrowAt) {
        m.available = true;
        m.mesh.visible = true;
      }
      continue;
    }
    // Gentle pulse so mushrooms are easy to spot.
    m.mesh.children[1].material.emissiveIntensity = 0.6 + Math.sin(elapsed * 3 + m.x) * 0.4;
    const d = Math.hypot(m.x - heroPosition.x, m.z - heroPosition.z);
    if (d < nearestDistance) {
      nearest = m;
      nearestDistance = d;
    }
  }

  if (!nearest || !canInteract) return;
  prompt.request('Tekan E untuk mengambil jamur', 1);
  if (input.wasPressed('KeyE')) {
    nearest.available = false;
    nearest.mesh.visible = false;
    nearest.regrowAt = elapsed + REGROW_TIME;
    events.emit(events.EVENTS.ITEM_COLLECTED, { item: 'mushroom' });
  }
}
