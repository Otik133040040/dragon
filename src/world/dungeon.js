// Dungeon entrance in the cliff side (Phase 1: exterior only).
// The interior with torches and lava comes in Phase 5b.

import * as THREE from 'three';
import { LOCATIONS, PALETTE } from '../config.js';
import { getHeight } from './terrain.js';
import * as colliders from './colliders.js';
import * as events from '../core/events.js';

const door = LOCATIONS.dungeonDoor;
let inside = false;

export function init(scene) {
  const y = getHeight(door.x, door.z);
  const stone = new THREE.MeshStandardMaterial({ color: 0x7d746c, roughness: 0.95, flatShading: true });
  const group = new THREE.Group();

  // Rocky outcrop the door is cut into
  const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(10, 1), new THREE.MeshStandardMaterial({
    color: PALETTE.rock,
    roughness: 1,
    flatShading: true,
  }));
  mound.scale.set(1.3, 0.9, 0.9);
  mound.position.set(door.x, y + 2, door.z - 12);
  group.add(mound);

  // Arch: two pillars and a lintel, facing south (+Z)
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 8, 1.6), stone);
    pillar.position.set(door.x + side * 2.4, y + 2, door.z);
    group.add(pillar);
    colliders.addBox({ x: door.x + side * 2.4, z: door.z, halfWidth: 0.7, halfDepth: 0.8 });
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.4, 1.8), stone);
  lintel.position.set(door.x, y + 6.4, door.z);
  group.add(lintel);

  // Dark doorway with a faint purple glow from inside
  const opening = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 5.6),
    new THREE.MeshStandardMaterial({ color: 0x0d0812, emissive: 0x2a1240, emissiveIntensity: 0.8 }),
  );
  opening.position.set(door.x, y + 2.8, door.z + 0.2);
  group.add(opening);

  group.traverse((child) => {
    child.castShadow = true;
    child.receiveShadow = true;
  });
  scene.add(group);

  // The doorway stays closed until the interior exists (Phase 5b).
  colliders.addBox({ x: door.x, z: door.z - 0.6, halfWidth: 1.8, halfDepth: 0.6 });
  colliders.addCircle(door.x, door.z - 12, 10);
}

/** Emits areaEntered once per visit when the hero reaches the door. */
export function update(heroPosition) {
  const d = Math.hypot(heroPosition.x - door.x, heroPosition.z - door.z);
  if (!inside && d < door.radius) {
    inside = true;
    events.emit(events.EVENTS.AREA_ENTERED, { area: 'dungeonDoor' });
  } else if (inside && d > door.radius * 2) {
    inside = false;
  }
}
