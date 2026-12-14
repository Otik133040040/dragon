// Troll and skeleton models from primitives. Both face -Z and expose limb
// pivots (legs, arms) for the walk and attack animations.

import * as THREE from 'three';
import { mergeStatic } from '../core/mergeStatic.js';

function pivotAt(x, y, z) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  return pivot;
}

function hanging(mesh, length) {
  mesh.position.y = -length / 2;
  return mesh;
}

/** Big hunched forest troll with a club, about 3 units tall. */
export function createTroll() {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0x6f8a55, roughness: 0.85, flatShading: true, emissive: 0xff2200, emissiveIntensity: 0 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x5b4330, roughness: 0.95, flatShading: true });
  const wood = new THREE.MeshStandardMaterial({ color: 0x4e3424, roughness: 0.9, flatShading: true });
  const eye = new THREE.MeshStandardMaterial({ color: 0xffd24a, emissive: 0xffa020, emissiveIntensity: 1.5 });

  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), skin);
  body.scale.set(1.05, 1.1, 0.85);
  body.position.set(0, 1.85, 0.1);
  body.rotation.x = 0.25;
  const belly = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 1), skin);
  belly.position.set(0, 1.45, -0.25);
  const loincloth = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.85, 0.5, 8), cloth);
  loincloth.position.y = 1.05;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), skin);
  head.position.set(0, 2.65, -0.55);
  head.scale.set(1, 0.85, 1.05);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.35, 6), skin);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 2.6, -0.98);
  root.add(body, belly, loincloth, head, nose);
  for (const side of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), eye);
    e.position.set(side * 0.16, 2.72, -0.9);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.35, 5), skin);
    ear.rotation.z = -side * 1.2;
    ear.position.set(side * 0.45, 2.75, -0.5);
    root.add(e, ear);
  }

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = pivotAt(side * 0.42, 1.05, 0.05);
    leg.add(hanging(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 1.05, 7), skin), 1.05));
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.55), skin);
    foot.position.set(0, -1.0, -0.1);
    leg.add(foot);
    root.add(leg);
    legs.push(leg);
  }

  const arms = [];
  for (const side of [-1, 1]) {
    const arm = pivotAt(side * 1.0, 2.25, -0.1);
    arm.add(hanging(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 1.35, 7), skin), 1.35));
    const fist = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), skin);
    fist.position.y = -1.42;
    arm.add(fist);
    root.add(arm);
    arms.push(arm);
  }
  // Club in the right hand, pointing forward.
  const club = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.08, 1.5, 7), wood);
  club.rotation.x = -Math.PI / 2 + 0.3;
  club.position.set(0, -1.45, -0.7);
  arms[1].add(club);

  return finish(root, { legs, arms, flash: [skin] });
}

/** Skeleton warrior with a rusty sword, about 1.9 units tall. */
export function createSkeleton() {
  const root = new THREE.Group();
  const bone = new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 0.7, emissive: 0xff2200, emissiveIntensity: 0 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1014, roughness: 1 });
  const rust = new THREE.MeshStandardMaterial({ color: 0x8c6a55, metalness: 0.6, roughness: 0.55 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x7fd8ff, emissive: 0x40b8ff, emissiveIntensity: 2 });

  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 6), bone);
  spine.position.y = 1.3;
  const pelvis = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 6, 10), bone);
  pelvis.rotation.x = Math.PI / 2;
  pelvis.position.y = 0.98;
  root.add(spine, pelvis);
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.2 - i * 0.02, 0.025, 5, 12), bone);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = 1.55 - i * 0.12;
    rib.scale.y = 0.75;
    root.add(rib);
  }
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), bone);
  skull.position.y = 1.82;
  skull.scale.set(0.95, 1, 1.05);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.16), bone);
  jaw.position.set(0, 1.66, -0.08);
  root.add(skull, jaw);
  for (const side of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), dark);
    socket.position.set(side * 0.07, 1.84, -0.16);
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), glow);
    spark.position.set(side * 0.07, 1.84, -0.19);
    root.add(socket, spark);
  }

  const legs = [];
  for (const side of [-1, 1]) {
    const leg = pivotAt(side * 0.13, 0.95, 0);
    leg.add(hanging(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.9, 5), bone), 0.9));
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.22), bone);
    foot.position.set(0, -0.9, -0.05);
    leg.add(foot);
    root.add(leg);
    legs.push(leg);
  }
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = pivotAt(side * 0.26, 1.6, 0);
    arm.add(hanging(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.7, 5), bone), 0.7));
    root.add(arm);
    arms.push(arm);
  }
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 0.02), rust);
  blade.position.set(0, -0.72, -0.45);
  blade.rotation.x = -1.2;
  arms[1].add(blade);

  return finish(root, { legs, arms, flash: [bone] });
}

function finish(root, parts) {
  root.rotation.order = 'YXZ';
  root.traverse((child) => {
    if (child.isMesh) child.castShadow = true;
  });
  mergeStatic(root, [parts.legs, parts.arms]);
  return { root, parts };
}
