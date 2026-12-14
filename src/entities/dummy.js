// Training dummy near the village for testing fire breath and the sword.
// It never dies: when its HP runs out it resets after a moment.

import * as THREE from 'three';
import * as colliders from '../world/colliders.js';
import * as combat from '../systems/combat.js';

const POSITION = { x: -16, z: 104 };
const MAX_HP = 100;

let group = null;
let flash = 0;
let shake = 0;
let resetTimer = 0;
let strawMaterial = null;

export const dummy = combat.register({
  position: new THREE.Vector3(),
  radius: 0.6,
  height: 2,
  hp: MAX_HP,
  maxHp: MAX_HP,
  alive: true,
  faction: 'dummy',
  name: 'Boneka latihan',
  onDamage() {
    flash = 0.15;
    shake = 0.3;
  },
  onDeath() {
    resetTimer = 2;
  },
});

export function init(scene) {
  const y = colliders.groundHeight(POSITION.x, POSITION.z);
  dummy.position.set(POSITION.x, y, POSITION.z);

  group = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 0.9 });
  strawMaterial = new THREE.MeshStandardMaterial({ color: 0xd9b866, roughness: 1, emissive: 0xff2200, emissiveIntensity: 0 });

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.4, 6), wood);
  post.position.y = 1.2;
  const arms = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 6), wood);
  arms.rotation.z = Math.PI / 2;
  arms.position.y = 1.55;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 0.9, 10), strawMaterial);
  body.position.y = 1.25;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), strawMaterial);
  head.position.y = 2.0;
  group.add(post, arms, body, head);
  group.traverse((child) => (child.castShadow = true));
  group.position.copy(dummy.position);
  scene.add(group);

  colliders.addCircle(POSITION.x, POSITION.z, 0.5);
}

export function update(dt) {
  if (!dummy.alive) {
    resetTimer -= dt;
    if (resetTimer <= 0) {
      dummy.hp = MAX_HP;
      dummy.alive = true;
    }
  }
  flash = Math.max(0, flash - dt);
  shake = Math.max(0, shake - dt);
  strawMaterial.emissiveIntensity = flash > 0 ? 0.6 : 0;
  group.rotation.z = Math.sin(shake * 40) * shake * 0.4;
  group.rotation.x = dummy.alive ? 0 : 0.5;
}
