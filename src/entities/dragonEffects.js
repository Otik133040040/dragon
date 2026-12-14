// Dragon animation (wings, body, legs), the trailing tail, and fire breath.

import * as THREE from 'three';
import { DRAGON } from '../config.js';
import * as colliders from '../world/colliders.js';
import * as particles from '../systems/particles.js';
import * as combat from '../systems/combat.js';
import { damp } from '../core/math.js';

const FIRE_CONE_DEGREES = 50;
const FIRE_RATE = 140; // particles per second

const fireLight = new THREE.PointLight(0xff8a3a, 0, 30, 1.6);
let fireLightAdded = false;
let fireAccumulator = 0;

const mouthPosition = new THREE.Vector3();
const fireDirection = new THREE.Vector3();
const velocity = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const anchor = new THREE.Vector3();
const offset = new THREE.Vector3();

export function animateDragon(dragon, dt) {
  const { wings, body, head, legs } = dragon.model;
  const airborne = dragon.mode !== 'ground';

  if (airborne) {
    // Faster flaps when climbing or slow, gliding when diving fast.
    const climbing = dragon.pitch > 0.1 || dragon.verticalSpeed > 2 || dragon.mode === 'summon';
    const rate = climbing ? 7 : 4.5;
    dragon.flapTime += dt * rate;
    const flap = Math.sin(dragon.flapTime) * (climbing ? 0.75 : 0.45);
    wings[0].rotation.set(0, damp(wings[0].rotation.y, 0, 6, dt), -flap);
    wings[1].rotation.set(0, damp(wings[1].rotation.y, 0, 6, dt), flap);
    body.position.y = -Math.sin(dragon.flapTime) * 0.25;
    for (const leg of legs) leg.rotation.x = damp(leg.rotation.x, 0.9, 5, dt);
  } else {
    // Folded wings and slow breathing on the ground.
    dragon.flapTime += dt;
    wings[0].rotation.set(0, damp(wings[0].rotation.y, 0.9, 4, dt), damp(wings[0].rotation.z, -0.75, 4, dt));
    wings[1].rotation.set(0, damp(wings[1].rotation.y, -0.9, 4, dt), damp(wings[1].rotation.z, 0.75, 4, dt));
    body.position.y = Math.sin(dragon.flapTime * 1.5) * 0.05;
    for (const leg of legs) leg.rotation.x = damp(leg.rotation.x, 0, 5, dt);
  }
  head.rotation.x = damp(head.rotation.x, dragon.firing ? -0.25 : 0, 8, dt);
}

/** Follow-the-leader tail: each segment keeps its spacing from the previous one. */
export function updateTail(dragon, tail, dt, onGround) {
  dragon.group.updateMatrixWorld(true);
  dragon.model.tailAnchor.getWorldPosition(anchor);
  let previous = anchor;
  const sway = Math.sin(dragon.flapTime * 0.8) * 0.04;

  for (let i = 0; i < tail.segments.length; i++) {
    const segment = tail.segments[i];
    offset.subVectors(segment.position, previous);
    let length = offset.length();
    if (length < 1e-4) {
      // First frame: lay the tail out behind the body.
      offset.set(Math.sin(dragon.yaw), -0.15, Math.cos(dragon.yaw));
      length = offset.length();
    }
    offset.multiplyScalar(segment.spacing / length);
    // Small sideways sway so the tail feels alive.
    offset.x += Math.cos(dragon.yaw) * sway * i;
    offset.z -= Math.sin(dragon.yaw) * sway * i;
    segment.position.copy(previous).add(offset);

    const ground = colliders.groundHeight(segment.position.x, segment.position.z) + segment.radius * 0.8;
    if (onGround) segment.position.y = Math.max(ground, damp(segment.position.y, ground, 3, dt));
    else segment.position.y = Math.max(segment.position.y, ground);
    previous = segment.position;
  }

  const last = tail.segments[tail.segments.length - 1].position;
  const beforeLast = tail.segments[tail.segments.length - 2].position;
  tail.tip.position.copy(last).addScaledVector(offset.subVectors(last, beforeLast).normalize(), 0.45);
  tail.tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), offset);
}

/** Emits fire particles and damages everything in the cone in front of the mouth. */
export function breatheFire(dragon, dt) {
  const { mouth } = dragon.model;
  mouth.getWorldPosition(mouthPosition);
  mouth.getWorldQuaternion(quaternion);
  fireDirection.set(0, 0, -1).applyQuaternion(quaternion).normalize();

  if (!fireLightAdded) {
    dragon.group.parent.add(fireLight);
    fireLightAdded = true;
  }
  fireLight.position.copy(mouthPosition).addScaledVector(fireDirection, 4);
  fireLight.intensity = 80 + Math.random() * 40;

  fireAccumulator += dt * FIRE_RATE;
  const forwardSpeed = dragon.speed;
  while (fireAccumulator >= 1) {
    fireAccumulator -= 1;
    const speed = 24 + Math.random() * 8;
    velocity.set(
      fireDirection.x * speed + (Math.random() - 0.5) * 5,
      fireDirection.y * speed + (Math.random() - 0.5) * 5,
      fireDirection.z * speed + (Math.random() - 0.5) * 5,
    );
    velocity.x += -Math.sin(dragon.yaw) * forwardSpeed;
    velocity.z += -Math.cos(dragon.yaw) * forwardSpeed;
    particles.spawn('fire', mouthPosition, velocity, 0.8 + Math.random() * 0.6);
  }

  combat.damageInCone(
    mouthPosition,
    fireDirection,
    DRAGON.fire.range,
    FIRE_CONE_DEGREES,
    DRAGON.fire.damagePerSecond * dt,
    { source: 'dragonFire' },
    (target) => target.faction === 'enemy' || target.faction === 'dummy',
  );
}

/** Fades the fire light out when not firing. */
export function updateFireLight(firing, dt) {
  if (!firing) fireLight.intensity = damp(fireLight.intensity, 0, 10, dt);
}
