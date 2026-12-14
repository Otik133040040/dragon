// Hero model from primitives. Faces -Z. Limbs hang from pivot groups so
// they can swing for the walk cycle and attacks.

import * as THREE from 'three';
import { mergeStatic } from '../core/mergeStatic.js';

const COLORS = {
  tunic: 0x2f5d9e,
  trim: 0xd9b45a,
  pants: 0x5a4632,
  boots: 0x3b2a1e,
  skin: 0xe2b48c,
  hair: 0x3a2618,
  cape: 0x9e2f2f,
};

function material(color, roughness = 0.8) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function limb(radius, length, mat) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 8), mat);
  mesh.position.y = -(length / 2 + radius * 0.6);
  return mesh;
}

/** @param {Partial<typeof COLORS>} [colors] overrides, used for the NPC villagers */
export function createHeroModel(colors = {}) {
  const c = { ...COLORS, ...colors };
  const root = new THREE.Group();
  const m = {
    tunic: material(c.tunic),
    trim: material(c.trim, 0.5),
    pants: material(c.pants),
    boots: material(c.boots),
    skin: material(c.skin, 0.7),
    hair: material(c.hair),
    cape: new THREE.MeshStandardMaterial({ color: c.cape, roughness: 0.85, side: THREE.DoubleSide }),
  };

  // Legs
  const legs = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.14, 0.92, 0);
    pivot.add(limb(0.12, 0.55, m.pants));
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.34), m.boots);
    boot.position.set(0, -0.85, -0.05);
    pivot.add(boot);
    root.add(pivot);
    legs.push(pivot);
  }

  // Torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 0.42, 4, 10), m.tunic);
  torso.position.y = 1.2;
  torso.scale.z = 0.8;
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.09, 12), m.trim);
  belt.position.y = 0.98;
  belt.scale.z = 0.82;
  root.add(torso, belt);

  // Cape hanging from the shoulders (behind = +Z)
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.95, 1, 4), m.cape);
  cape.geometry.translate(0, -0.47, 0);
  cape.position.set(0, 1.5, 0.24);
  cape.rotation.x = 0.12;
  root.add(cape);

  // Head
  const head = new THREE.Group();
  head.position.y = 1.68;
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), m.skin);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), m.hair);
  hair.position.y = 0.02;
  hair.rotation.x = 0.25;
  head.add(face, hair);
  root.add(head);

  // Arms (pivots at the shoulders)
  const arms = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.37, 1.45, 0);
    pivot.add(limb(0.09, 0.5, m.tunic));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), m.skin);
    hand.position.y = -0.72;
    pivot.add(hand);
    root.add(pivot);
    arms.push(pivot);
  }

  // Attachment points for the sword (right hand) and shield (left arm), used in Phase 3.
  const rightHand = new THREE.Group();
  rightHand.position.y = -0.72;
  arms[1].add(rightHand);
  const leftArmMount = new THREE.Group();
  leftArmMount.position.set(-0.1, -0.45, 0);
  arms[0].add(leftArmMount);

  root.traverse((child) => {
    if (child.isMesh) child.castShadow = true;
  });

  const parts = { legs, arms, torso, head, cape, rightHand, leftArmMount };
  mergeStatic(root, parts);
  return { root, parts };
}
