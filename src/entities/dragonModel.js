// Red dragon built from curved primitives (PRD 1.1): rounded body, segmented
// neck, horned head, curved membrane wings, and a tail made of world-space
// segments that trail behind the body. Faces -Z.

import * as THREE from 'three';
import { mergeStatic } from '../core/mergeStatic.js';
import { PALETTE, DRAGON } from '../config.js';

const COLORS = { belly: 0xe2a35c, horn: 0xeadcc0, membrane: 0x8a2420, eye: 0xffd34a };

function mat(color, roughness = 0.55) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05 });
}

/** Wing membrane in the XZ plane, extending along +X (side = 1) or -X (side = -1). */
function createWing(side, materials) {
  const pivot = new THREE.Group();
  const points = [
    [0, 0.7], [2.2, 1.6], [4.6, 1.9], [7.4, 1.2], [8.2, -0.4],
    [6.6, -1.2], [5.6, -0.9], [4.4, -2.0], [3.2, -1.5], [1.8, -2.6], [0.4, -2.0],
  ];
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => (i === 0 ? shape.moveTo(side * x, y) : shape.lineTo(side * x, y)));
  shape.closePath();
  const membraneGeometry = new THREE.ShapeGeometry(shape, 6);
  membraneGeometry.rotateX(-Math.PI / 2); // shape +Y → forward (-Z)
  const membrane = new THREE.Mesh(membraneGeometry, materials.membrane);
  pivot.add(membrane);

  // Bones along the leading edge and fingers
  const bone = (from, to, radius) => {
    const a = new THREE.Vector3(side * from[0], 0.05, -from[1]);
    const b = new THREE.Vector3(side * to[0], 0.05, -to[1]);
    const length = a.distanceTo(b);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.7, radius, length, 6), materials.scales);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    pivot.add(mesh);
  };
  bone([0, 0.7], [4.6, 1.9], 0.2);
  bone([4.6, 1.9], [8.2, -0.4], 0.12);
  bone([4.6, 1.9], [4.4, -2.0], 0.07);
  bone([4.6, 1.9], [1.8, -2.6], 0.07);
  return pivot;
}

function createHead(materials) {
  const head = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 12), materials.scales);
  skull.scale.set(1, 0.85, 1.2);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 1.5, 12), materials.scales);
  snout.rotation.x = -Math.PI / 2;
  snout.position.set(0, -0.1, -1.05);
  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.45, 1.3, 10), materials.belly);
  jaw.rotation.x = -Math.PI / 2 - 0.12;
  jaw.position.set(0, -0.38, -0.9);
  head.add(skull, snout, jaw);

  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.3, 8), materials.horn);
    horn.position.set(side * 0.4, 0.55, 0.45);
    horn.rotation.set(0.9, 0, side * -0.35);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), materials.eye);
    eye.position.set(side * 0.42, 0.18, -0.45);
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), materials.dark);
    nostril.position.set(side * 0.16, 0.1, -1.78);
    head.add(horn, eye, nostril);
  }

  const mouth = new THREE.Object3D();
  mouth.position.set(0, -0.2, -1.9);
  head.add(mouth);
  return { head, mouth };
}

export function createDragonModel() {
  const materials = {
    scales: mat(PALETTE.dragonRed),
    belly: mat(COLORS.belly, 0.7),
    horn: mat(COLORS.horn, 0.6),
    dark: mat(0x2a0d0a, 0.9),
    eye: new THREE.MeshStandardMaterial({ color: COLORS.eye, emissive: COLORS.eye, emissiveIntensity: 1.2 }),
    membrane: new THREE.MeshStandardMaterial({ color: COLORS.membrane, roughness: 0.7, side: THREE.DoubleSide }),
  };

  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const body = new THREE.Group(); // tilts and bobs without moving the root
  root.add(body);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(1.6, 24, 16), materials.scales);
  torso.scale.set(1.05, 0.95, 1.9);
  torso.position.set(0, 2.6, 0.2);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(1.5, 20, 12), materials.belly);
  belly.scale.set(0.85, 0.7, 1.7);
  belly.position.set(0, 2.15, 0.1);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(1.3, 20, 14), materials.scales);
  chest.position.set(0, 2.95, -1.7);
  body.add(torso, belly, chest);

  // Spikes along the back
  for (let i = 0; i < 6; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.6, 6), materials.horn);
    spike.position.set(0, 4.15 - Math.abs(i - 2) * 0.08, -1.4 + i * 0.75);
    spike.rotation.x = 0.4;
    body.add(spike);
  }

  // Neck: spheres along a curve from the chest to the head
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 3.3, -2.4),
    new THREE.Vector3(0, 4.3, -3.4),
    new THREE.Vector3(0, 5.1, -4.3),
  ]);
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const segment = new THREE.Mesh(new THREE.SphereGeometry(0.85 - t * 0.35, 14, 10), materials.scales);
    segment.position.copy(neckCurve.getPoint(t));
    body.add(segment);
  }
  const { head, mouth } = createHead(materials);
  head.position.set(0, 5.35, -4.75);
  body.add(head);

  // Legs
  const legs = [];
  for (const [x, z] of [[-1, -1.3], [1, -1.3], [-1.1, 1.5], [1.1, 1.5]]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.3, 4, 8), materials.scales);
    leg.position.set(x, 1.1, z);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 6), materials.dark);
    foot.scale.set(1, 0.5, 1.4);
    foot.position.set(x, 0.2, z - 0.2);
    body.add(leg, foot);
    legs.push(leg);
  }

  // Wings
  const wings = [];
  for (const side of [-1, 1]) {
    const wing = createWing(side, materials);
    wing.position.set(side * 0.95, 3.5, -1.2);
    body.add(wing);
    wings.push(wing);
  }

  // Where the rider sits (hero origin = feet) and where the tail starts.
  const saddle = new THREE.Object3D();
  saddle.position.set(0, 3.05, -0.6);
  body.add(saddle);
  const tailAnchor = new THREE.Object3D();
  tailAnchor.position.set(0, 2.5, 3.6);
  body.add(tailAnchor);

  root.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });

  mergeStatic(root, [body, head, mouth, wings, legs, saddle, tailAnchor]);
  return { root, body, head, mouth, wings, legs, saddle, tailAnchor, materials };
}

/** Tail segments live in world space so they can trail behind. */
export function createTail(scene, materials) {
  const segments = [];
  const count = Math.max(DRAGON.tailSegments, 12);
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const radius = 0.62 * (1 - t) + 0.1;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 8), materials.scales);
    mesh.castShadow = true;
    scene.add(mesh);
    segments.push({ mesh, radius, spacing: 0.75 - t * 0.3, position: mesh.position });
  }
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.9, 4), materials.scales);
  tip.castShadow = true;
  scene.add(tip);
  return { segments, tip };
}
