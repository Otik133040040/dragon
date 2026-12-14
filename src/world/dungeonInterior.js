// Dungeon interior: builds the map, flickers the torches (a small pool of
// point lights follows the torches nearest the hero), animates the lava and
// the gold chest. Entering, leaving and the chest reward live in dungeonGame.js.

import * as THREE from 'three';
import { DUNGEON } from '../config.js';
import * as colliders from './colliders.js';
import { build } from './dungeonMap.js';
import { damp } from '../core/math.js';

let layout = null;
const lights = [];
const nearest = []; // reused every frame
let chest = null;
let chestLid = null;
let chestOpen = false;

export function init(scene) {
  layout = build(scene);

  // A fixed pool of lights: only switched on while the hero is inside, so the
  // valley never pays for them.
  for (let i = 0; i < DUNGEON.torchLights; i++) {
    const light = new THREE.PointLight(0xff8a3a, DUNGEON.torchIntensity, DUNGEON.torchRange, 1.6);
    light.visible = false;
    scene.add(light);
    lights.push(light);
  }

  chest = createChest();
  chest.position.copy(layout.chest);
  scene.add(chest);
  colliders.addCircle(layout.chest.x, layout.chest.z, 0.8);
}

function createChest() {
  const group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.8 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9b45a, metalness: 0.8, roughness: 0.35, emissive: 0x3a2500 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.7, 0.85), wood);
  base.position.y = 0.35;
  const band = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.12, 0.89), gold);
  band.position.y = 0.6;
  // The lid hinges on the back edge (+Z, away from the room).
  chestLid = new THREE.Group();
  chestLid.position.set(0, 0.7, 0.425);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.3, 12, 1, false, 0, Math.PI), wood);
  lid.rotation.set(0, 0, Math.PI / 2);
  lid.scale.set(1, 1, 1);
  lid.position.z = -0.425;
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.06), gold);
  lock.position.set(0, 0.0, -0.87);
  chestLid.add(lid, lock);
  const coins = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.15, 12), gold);
  coins.position.y = 0.62;
  coins.scale.z = 0.6;
  group.add(base, band, coins, chestLid);
  group.traverse((child) => (child.castShadow = true));
  return group;
}

export function getLayout() {
  return layout;
}

export function isChestOpen() {
  return chestOpen;
}

/** Opens the lid (instant = true when restoring a save). */
export function openChest(instant = false) {
  chestOpen = true;
  if (instant) chestLid.rotation.x = -1.9;
}

/**
 * @param {number} dt
 * @param {number} elapsed
 * @param {THREE.Vector3} heroPosition
 */
export function update(dt, elapsed, heroPosition) {
  layout.lava.uniforms.uTime.value = elapsed;
  chestLid.rotation.x = damp(chestLid.rotation.x, chestOpen ? -1.9 : 0, 5, dt);

  const inside = colliders.isUnderground(heroPosition.x, heroPosition.z);
  // Flames flicker always (cheap); lights only near the hero.
  for (const [i, torch] of layout.torches.entries()) {
    const flicker = 0.8 + Math.sin(elapsed * 11 + i * 3.1) * 0.1 + Math.sin(elapsed * 23.7 + i) * 0.1;
    torch.flame.scale.set(1, flicker, 1);
    torch.flicker = flicker;
  }
  if (!inside) {
    for (const light of lights) light.visible = false;
    return;
  }
  // Pick the nearest torches without allocating (there are only a few).
  nearest.length = 0;
  for (const torch of layout.torches) {
    torch.distance = torch.position.distanceToSquared(heroPosition);
    let i = nearest.length;
    while (i > 0 && nearest[i - 1].distance > torch.distance) i--;
    if (i < lights.length) {
      nearest.splice(i, 0, torch);
      if (nearest.length > lights.length) nearest.pop();
    }
  }
  lights.forEach((light, i) => {
    const torch = nearest[i];
    light.visible = Boolean(torch);
    if (!torch) return;
    light.position.copy(torch.position);
    light.intensity = DUNGEON.torchIntensity * torch.flicker;
  });
}
