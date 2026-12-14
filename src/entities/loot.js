// Gold coins dropped by enemies. They float toward the hero when close and
// are picked up automatically.

import * as THREE from 'three';
import { LOOT } from '../config.js';
import * as colliders from '../world/colliders.js';
import * as particles from '../systems/particles.js';
import { addGold } from '../systems/gold.js';
import { notify } from '../ui/notify.js';

const coins = [];
let scene = null;
const geometry = new THREE.CylinderGeometry(0.28, 0.28, 0.07, 14);
const material = new THREE.MeshStandardMaterial({
  color: 0xf2c14e,
  metalness: 0.8,
  roughness: 0.3,
  emissive: 0x6b4a00,
  emissiveIntensity: 0.6,
});

export function init(targetScene) {
  scene = targetScene;
}

/** Drops a coin worth `amount` gold at (x, z). */
export function dropGold(x, z, amount) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = true;
  const y = colliders.groundHeight(x, z) + 0.6;
  mesh.position.set(x, y, z);
  scene.add(mesh);
  coins.push({ mesh, amount, baseY: y, time: Math.random() * 6 });
}

export function getCoins() {
  return coins;
}

export function update(dt, heroPosition, canCollect) {
  for (let i = coins.length - 1; i >= 0; i--) {
    const coin = coins[i];
    coin.time += dt;
    const { mesh } = coin;
    mesh.rotation.z += dt * 3;

    const dx = heroPosition.x - mesh.position.x;
    const dz = heroPosition.z - mesh.position.z;
    const distance = Math.hypot(dx, dz);
    if (canCollect && distance < LOOT.magnetRadius && distance > 0.01) {
      const step = Math.min(distance, LOOT.magnetSpeed * dt);
      mesh.position.x += (dx / distance) * step;
      mesh.position.z += (dz / distance) * step;
      coin.baseY = colliders.groundHeight(mesh.position.x, mesh.position.z) + 0.6;
    }
    mesh.position.y = coin.baseY + Math.sin(coin.time * 3) * 0.12;

    if (canCollect && distance < LOOT.pickupRadius) {
      particles.burst('gold', mesh.position, 14, 3);
      addGold(coin.amount);
      notify(`+${coin.amount} gold`, { type: 'success', duration: 1.5 });
      scene.remove(mesh);
      coins.splice(i, 1);
    }
  }
}
