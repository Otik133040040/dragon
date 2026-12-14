// Varkhul's attack visuals and hit tests: red ground telegraphs (circle and
// cone) and flying boulders. Damage only reaches the player faction.

import * as THREE from 'three';
import * as combat from '../systems/combat.js';
import * as events from '../core/events.js';
import * as particles from '../systems/particles.js';
import * as colliders from '../world/colliders.js';
import { createBoulderMesh } from './bossModel.js';

const telegraphMaterial = new THREE.MeshBasicMaterial({
  color: 0xff2a1a,
  transparent: true,
  opacity: 0.4,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  side: THREE.DoubleSide,
});

const active = []; // { mesh, duration, time, onDone, boulder?, from?, to? }
let scene = null;
const isPlayer = (target) => target.faction === 'player';

export function init(targetScene) {
  scene = targetScene;
}

function groundY(x, z) {
  return colliders.groundHeight(x, z) + 0.06;
}

function addTelegraph(geometry, x, z, rotationY, duration, onDone) {
  const material = telegraphMaterial.clone();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.set(-Math.PI / 2, rotationY, 0);
  mesh.position.set(x, groundY(x, z), z);
  mesh.renderOrder = 2;
  scene.add(mesh);
  const entry = { mesh, duration, time: 0, onDone };
  active.push(entry);
  return entry;
}

/** Ground Slam: a red circle around the boss, then damage inside it. */
export function groundSlam(center, radius, damage, duration) {
  const cx = center.x;
  const cz = center.z;
  addTelegraph(new THREE.CircleGeometry(radius, 40), cx, cz, 0, duration, () => {
    combat.damageInRadius({ x: cx, z: cz }, radius, damage, { source: 'groundSlam' }, isPlayer);
    events.emit(events.EVENTS.SOUND, { name: 'slam', x: cx, z: cz });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const p = { x: cx + Math.cos(a) * radius * 0.7, y: groundY(cx, cz) + 0.3, z: cz + Math.sin(a) * radius * 0.7 };
      particles.burst('dust', p, 2, 3, 1.4);
    }
  });
}

/** Axe Sweep: a red cone in front of the boss (yaw = facing), then damage inside it. */
export function axeSweep(center, yaw, angleDegrees, rangeUnits, damage, duration) {
  const half = (angleDegrees * Math.PI) / 360;
  // CircleGeometry's sector starts at +X; after laying it flat, local +X becomes
  // the boss's forward (-Z rotated by yaw) with this offset.
  const geometry = new THREE.CircleGeometry(rangeUnits, 32, Math.PI / 2 - half, half * 2);
  const origin = { x: center.x, y: center.y + 1, z: center.z };
  const direction = { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) };
  addTelegraph(geometry, center.x, center.z, yaw, duration, () => {
    combat.damageInCone(origin, direction, rangeUnits, angleDegrees, damage, { source: 'axeSweep' }, isPlayer);
    events.emit(events.EVENTS.SOUND, { name: 'sweep', x: center.x, z: center.z });
    for (let i = 0; i < 10; i++) {
      const a = yaw - half + (i / 9) * half * 2;
      const p = { x: center.x - Math.sin(a) * rangeUnits * 0.8, y: center.y + 1, z: center.z - Math.cos(a) * rangeUnits * 0.8 };
      particles.burst('spark', p, 2, 3);
    }
  });
}

/** Boulder Throw: a red circle at the target; a boulder lands on it when the telegraph ends. */
export function boulderThrow(from, target, radius, damage, duration) {
  const tx = target.x;
  const tz = target.z;
  const entry = addTelegraph(new THREE.CircleGeometry(radius, 32), tx, tz, 0, duration, () => {
    combat.damageInRadius({ x: tx, z: tz }, radius, damage, { source: 'boulder' }, isPlayer);
    events.emit(events.EVENTS.SOUND, { name: 'boulder', x: tx, z: tz });
    particles.burst('dust', { x: tx, y: groundY(tx, tz) + 0.4, z: tz }, 22, 5, 1.5);
  });
  entry.boulder = createBoulderMesh();
  entry.from = new THREE.Vector3(from.x, from.y, from.z);
  entry.to = new THREE.Vector3(tx, groundY(tx, tz) + 0.6, tz);
  scene.add(entry.boulder);
}

export function update(dt) {
  for (let i = active.length - 1; i >= 0; i--) {
    const entry = active[i];
    entry.time += dt;
    const t = Math.min(1, entry.time / entry.duration);
    // Fill grows brighter, with a quick pulse near the end.
    entry.mesh.material.opacity = 0.25 + 0.35 * t + (t > 0.7 ? Math.sin(entry.time * 40) * 0.1 : 0);
    if (entry.boulder) {
      entry.boulder.position.lerpVectors(entry.from, entry.to, t);
      entry.boulder.position.y += Math.sin(t * Math.PI) * 6;
      entry.boulder.rotation.x += dt * 6;
      entry.boulder.rotation.z += dt * 4;
    }
    if (entry.time >= entry.duration) {
      entry.onDone();
      remove(entry);
      active.splice(i, 1);
    }
  }
}

function remove(entry) {
  scene.remove(entry.mesh);
  entry.mesh.geometry.dispose();
  entry.mesh.material.dispose();
  if (entry.boulder) scene.remove(entry.boulder);
}

/** Cancels every pending attack (boss reset or death). */
export function clear() {
  for (const entry of active) remove(entry);
  active.length = 0;
}

export function pendingCount() {
  return active.length;
}
