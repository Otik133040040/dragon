// Camera. Phase 0: an orbit camera around a target, driven by the mouse
// while pointer lock is active. Phase 1 turns this into the third-person
// camera that follows the hero and avoids terrain and walls.

import * as THREE from 'three';
import { CAMERA } from '../config.js';
import * as input from './input.js';

export const camera = new THREE.PerspectiveCamera(
  CAMERA.fov,
  window.innerWidth / window.innerHeight,
  CAMERA.near,
  CAMERA.far,
);

const target = new THREE.Vector3();
let yaw = 0;
let pitch = 0.35;

export function setTarget(x, y, z) {
  target.set(x, y, z);
}

export function getYaw() {
  return yaw;
}

export function update() {
  if (input.isPointerLocked()) {
    const delta = input.getMouseDelta();
    yaw -= delta.x * CAMERA.mouseSensitivity;
    pitch += delta.y * CAMERA.mouseSensitivity;
    pitch = THREE.MathUtils.clamp(pitch, CAMERA.minPitch, CAMERA.maxPitch);
  }

  const horizontal = Math.cos(pitch) * CAMERA.distance;
  camera.position.set(
    target.x + Math.sin(yaw) * horizontal,
    target.y + Math.sin(pitch) * CAMERA.distance,
    target.z + Math.cos(yaw) * horizontal,
  );
  camera.lookAt(target);
}

export function resize(width, height) {
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
