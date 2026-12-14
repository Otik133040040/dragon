// Third-person camera. Follows a "rig" (the hero, or the dragon in Phase 2),
// never goes below the terrain or inside walls, and blends smoothly when the
// rig changes.

import * as THREE from 'three';
import { CAMERA, DRAGON, SETTINGS } from '../config.js';
import * as input from './input.js';
import * as colliders from '../world/colliders.js';
import { damp } from './math.js';

export const camera = new THREE.PerspectiveCamera(
  CAMERA.fov,
  window.innerWidth / window.innerHeight,
  CAMERA.near,
  CAMERA.far,
);

let yaw = 0;
let pitch = 0.3;
let currentDistance = CAMERA.distance;

const desired = new THREE.Vector3();
const sample = new THREE.Vector3();
const look = new THREE.Vector3();
const blendFromPosition = new THREE.Vector3();
const blendFromLook = new THREE.Vector3();
const lastLook = new THREE.Vector3();
let blend = 1;

export function getYaw() {
  return yaw;
}

export function setYaw(value) {
  yaw = value;
}

export function setPitch(value) {
  pitch = THREE.MathUtils.clamp(value, CAMERA.minPitch, CAMERA.maxPitch);
}

/** Starts a smooth transition from the current view to the next rig. */
export function beginTransition() {
  blendFromPosition.copy(camera.position);
  blendFromLook.copy(lastLook);
  blend = 0;
}

/**
 * @param {number} dt
 * @param {{ target: THREE.Vector3, distance: number, useMouse: boolean, yaw?: number, pitch?: number }} rig
 */
export function update(dt, rig) {
  if (rig.useMouse && input.isPointerLocked()) {
    const delta = input.getMouseDelta();
    const sensitivity = CAMERA.mouseSensitivity * SETTINGS.mouseSensitivity;
    yaw -= delta.x * sensitivity;
    pitch += delta.y * sensitivity;
    pitch = THREE.MathUtils.clamp(pitch, CAMERA.minPitch, CAMERA.maxPitch);
  }
  const useYaw = rig.yaw ?? yaw;
  const usePitch = rig.pitch ?? pitch;

  // Direction from the target back toward the camera.
  const horizontal = Math.cos(usePitch);
  const dirX = Math.sin(useYaw) * horizontal;
  const dirY = Math.sin(usePitch);
  const dirZ = Math.cos(useYaw) * horizontal;

  // Shorten the distance if terrain or a wall is in the way.
  let allowed = rig.distance;
  const steps = 12;
  for (let i = 1; i <= steps; i++) {
    const d = (rig.distance * i) / steps;
    sample.set(rig.target.x + dirX * d, rig.target.y + dirY * d, rig.target.z + dirZ * d);
    const ground = colliders.groundHeight(sample.x, sample.z);
    if (sample.y < ground + 0.4 || colliders.blocksPoint(sample.x, sample.y, sample.z)) {
      allowed = Math.max(1.2, (rig.distance * (i - 1)) / steps);
      break;
    }
  }
  // Pull in instantly, ease back out.
  currentDistance = allowed < currentDistance ? allowed : damp(currentDistance, allowed, 4, dt);

  desired.set(
    rig.target.x + dirX * currentDistance,
    rig.target.y + dirY * currentDistance,
    rig.target.z + dirZ * currentDistance,
  );
  const ground = colliders.groundHeight(desired.x, desired.z);
  desired.y = Math.max(desired.y, ground + 0.4);

  if (blend < 1) {
    blend = Math.min(1, blend + dt / DRAGON.cameraTransition);
    const t = blend * blend * (3 - 2 * blend);
    camera.position.lerpVectors(blendFromPosition, desired, t);
    look.lerpVectors(blendFromLook, rig.target, t);
  } else {
    camera.position.copy(desired);
    look.copy(rig.target);
  }
  camera.lookAt(look);
  lastLook.copy(look);
}

export function resize(width, height) {
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
