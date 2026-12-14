// The dragon: rests on the ground, can be mounted (F), flown, landed (F),
// summoned (R) and breathes fire (left click). PRD 8.2.
// Modes: 'ground' | 'flying' (ridden) | 'landing' (ridden) | 'summon'.

import * as THREE from 'three';
import { DRAGON, WORLD, LOCATIONS, SETTINGS } from '../config.js';
import * as input from '../core/input.js';
import * as colliders from '../world/colliders.js';
import { WATER_LEVEL } from '../world/terrain.js';
import { isInsideCastle } from '../world/castle.js';
import { clamp, damp, dampAngle, angleDiff, yawFromDirection } from '../core/math.js';
import { createDragonModel, createTail } from './dragonModel.js';
import { animateDragon, updateTail, breatheFire, updateFireLight } from './dragonEffects.js';

const SENSITIVITY = 0.0018;
const CASTLE_BARRIER = 50;
const CRUISE_HEIGHT = 25;

const model = createDragonModel();
let tail = null;

export const dragon = {
  model,
  group: model.root,
  position: model.root.position,
  mode: 'ground',
  yaw: 0,
  pitch: 0,
  roll: 0,
  speed: 0,
  verticalSpeed: 0,
  flapTime: 0,
  firing: false,
  summonCooldown: 0,
  summonTarget: new THREE.Vector3(),
  summonSpeed: 0,
};

const forward = new THREE.Vector3();
const temp = new THREE.Vector3();

export function init(scene) {
  scene.add(dragon.group);
  // Rests on the open field north of the village.
  const x = LOCATIONS.spawn.x + 14;
  const z = LOCATIONS.spawn.z - 62;
  dragon.position.set(x, colliders.groundHeight(x, z), z);
  dragon.yaw = -0.4;
  tail = createTail(scene, model.materials);
  updateTail(dragon, tail, 1, true);
}

export function isRideable() {
  return dragon.mode === 'ground';
}

export function isRidden() {
  return dragon.mode === 'flying' || dragon.mode === 'landing';
}

/** Can the dragon land on the ground below a point? Not on water or inside the castle. */
export function canLandAt(x, z) {
  const ground = colliders.groundHeight(x, z);
  return ground > WATER_LEVEL + 0.3 && !isInsideCastle(x, z);
}

export function mount() {
  dragon.mode = 'flying';
  dragon.speed = DRAGON.minSpeed;
  dragon.verticalSpeed = 14; // take-off jump
  dragon.pitch = 0.15;
}

/** Starts landing. Returns false if the ground below is not allowed. */
export function startLanding() {
  if (!canLandAt(dragon.position.x, dragon.position.z)) return false;
  dragon.mode = 'landing';
  return true;
}

/**
 * Summons the dragon next to (x, z). Returns a reason string if it cannot come.
 * @returns {'ok' | 'cooldown' | 'blocked' | 'busy'}
 */
export function summon(x, z, facing) {
  if (dragon.mode !== 'ground') return 'busy';
  if (dragon.summonCooldown > 0) return 'cooldown';
  // Try a few spots around the player for dry, open ground.
  for (const angle of [Math.PI / 2, -Math.PI / 2, Math.PI, 0, Math.PI * 0.75, -Math.PI * 0.75]) {
    const a = facing + angle;
    const tx = x - Math.sin(a) * 7;
    const tz = z - Math.cos(a) * 7;
    if (!canLandAt(tx, tz)) continue;
    dragon.summonTarget.set(tx, colliders.groundHeight(tx, tz), tz);
    const distance = Math.hypot(tx - dragon.position.x, tz - dragon.position.z);
    dragon.summonSpeed = clamp(distance / DRAGON.summon.arriveTime, DRAGON.minSpeed, 150);
    dragon.mode = 'summon';
    dragon.summonCooldown = DRAGON.summon.cooldown;
    return 'ok';
  }
  return 'blocked';
}

/**
 * @param {number} dt
 * @param {{ controls: boolean }} options controls = the player is flying the dragon
 * @returns {'landed' | null}
 */
export function update(dt, { controls }) {
  dragon.summonCooldown = Math.max(0, dragon.summonCooldown - dt);
  let event = null;
  let yawRate = 0;

  if (dragon.mode === 'flying') {
    yawRate = updateFlight(dt, controls);
  } else if (dragon.mode === 'landing') {
    dragon.speed = damp(dragon.speed, 0, 2.5, dt);
    dragon.pitch = damp(dragon.pitch, 0, 4, dt);
    moveForward(dt);
    const ground = colliders.groundHeight(dragon.position.x, dragon.position.z);
    dragon.position.y = Math.max(ground, dragon.position.y - 16 * dt);
    if (dragon.position.y - ground < 0.05) {
      dragon.position.y = ground;
      dragon.mode = 'ground';
      dragon.speed = 0;
      event = 'landed';
    }
  } else if (dragon.mode === 'summon') {
    yawRate = updateSummon(dt);
  } else {
    dragon.position.y = colliders.groundHeight(dragon.position.x, dragon.position.z);
    dragon.pitch = damp(dragon.pitch, 0, 4, dt);
  }

  dragon.firing = controls && dragon.mode === 'flying' && input.isMouseDown(0);
  dragon.roll = damp(dragon.roll, clamp(-yawRate * 0.35, -0.6, 0.6), 4, dt);
  dragon.group.rotation.set(dragon.pitch, dragon.yaw, dragon.roll);

  animateDragon(dragon, dt);
  updateTail(dragon, tail, dt, dragon.mode === 'ground');
  if (dragon.firing) breatheFire(dragon, dt);
  else updateFireLight(false, dt);
  return event;
}

function updateFlight(dt, controls) {
  let yawRate = 0;
  if (controls) {
    const delta = input.getMouseDelta();
    const sensitivity = SENSITIVITY * SETTINGS.mouseSensitivity;
    yawRate = -delta.x * sensitivity / Math.max(dt, 1e-3);
    dragon.yaw -= delta.x * sensitivity;
    dragon.pitch = clamp(dragon.pitch - delta.y * sensitivity, -0.6, 0.6);
    if (input.isDown('KeyW')) dragon.speed += 18 * dt;
    if (input.isDown('KeyS')) dragon.speed -= 18 * dt;
  }
  dragon.speed = clamp(dragon.speed, DRAGON.minSpeed, DRAGON.maxSpeed);

  // Space climbs, Shift descends, take-off boost fades out.
  let climb = dragon.verticalSpeed;
  dragon.verticalSpeed = damp(dragon.verticalSpeed, 0, 1.5, dt);
  if (controls && input.isDown('Space')) climb += 12;
  if (controls && input.isDown('ShiftLeft')) climb -= 12;
  dragon.position.y += climb * dt;
  moveForward(dt);

  const ground = colliders.groundHeight(dragon.position.x, dragon.position.z);
  if (dragon.position.y < ground + 3) {
    dragon.position.y = ground + 3;
    if (dragon.pitch < 0) dragon.pitch = damp(dragon.pitch, 0.1, 6, dt);
  }
  dragon.position.y = Math.min(dragon.position.y, ground + DRAGON.maxAltitude);
  return yawRate;
}

/** Moves along the facing direction (including pitch), with world bounds and the castle barrier. */
function moveForward(dt) {
  forward.set(-Math.sin(dragon.yaw) * Math.cos(dragon.pitch), Math.sin(dragon.pitch), -Math.cos(dragon.yaw) * Math.cos(dragon.pitch));
  dragon.position.addScaledVector(forward, dragon.speed * dt);

  const bound = WORLD.bound - 5;
  dragon.position.x = clamp(dragon.position.x, -bound, bound);
  dragon.position.z = clamp(dragon.position.z, -bound, bound);

  // The boss is fought on foot: keep the dragon out of the castle.
  const { castle } = LOCATIONS;
  const dx = dragon.position.x - castle.x;
  const dz = dragon.position.z - castle.z;
  const d = Math.hypot(dx, dz);
  if (d < CASTLE_BARRIER) {
    dragon.position.x = castle.x + (dx / (d || 1)) * CASTLE_BARRIER;
    dragon.position.z = castle.z + (dz / (d || 1)) * CASTLE_BARRIER;
  }
}

function updateSummon(dt) {
  const target = dragon.summonTarget;
  temp.set(target.x - dragon.position.x, 0, target.z - dragon.position.z);
  const distance = temp.length();
  const previousYaw = dragon.yaw;

  if (distance > 0.5) {
    const step = Math.min(dragon.summonSpeed * dt, distance);
    dragon.position.addScaledVector(temp.normalize(), step);
    dragon.yaw = dampAngle(dragon.yaw, yawFromDirection(temp.x, temp.z), 5, dt);
  }
  const ground = colliders.groundHeight(dragon.position.x, dragon.position.z);
  const desired = distance > 14 ? Math.max(ground, target.y) + CRUISE_HEIGHT : ground;
  dragon.position.y = damp(dragon.position.y, Math.max(desired, ground), distance > 14 ? 2 : 4, dt);
  dragon.pitch = damp(dragon.pitch, distance > 14 ? 0.05 : -0.1, 3, dt);
  dragon.speed = distance > 1 ? dragon.summonSpeed : 0;

  if (distance <= 0.5 && dragon.position.y - ground < 0.3) {
    dragon.position.y = ground;
    dragon.mode = 'ground';
    dragon.speed = 0;
  }
  return angleDiff(previousYaw, dragon.yaw) / Math.max(dt, 1e-3);
}

/** World position where the rider sits, and the dragon's orientation. */
export function getSaddle(outPosition, outQuaternion) {
  dragon.group.updateMatrixWorld(true);
  model.saddle.getWorldPosition(outPosition);
  dragon.group.getWorldQuaternion(outQuaternion);
}

const cameraTarget = new THREE.Vector3();
export function getCameraRig() {
  cameraTarget.copy(dragon.position);
  cameraTarget.y += 4.5;
  return {
    target: cameraTarget,
    distance: 20,
    useMouse: false,
    yaw: dragon.yaw,
    pitch: clamp(0.25 - dragon.pitch * 0.6, -0.1, 0.7),
  };
}
