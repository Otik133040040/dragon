// Hero: third-person movement, jumping, stamina and the walk animation.
// Sword, block and roll live in heroCombat.js.

import * as THREE from 'three';
import { HERO, WORLD, LOCATIONS } from '../config.js';
import * as input from '../core/input.js';
import * as colliders from '../world/colliders.js';
import { isDeepWater } from '../world/terrain.js';
import { damp, dampAngle, yawFromDirection } from '../core/math.js';
import { createHeroModel } from './heroModel.js';

export const RADIUS = 0.4;

const model = createHeroModel();

export const hero = {
  group: model.root,
  parts: model.parts,
  position: model.root.position,
  velocityY: 0,
  onGround: true,
  facing: 0,
  hp: HERO.maxHp,
  stamina: HERO.maxStamina,
  staminaIdle: 0,
  moving: false,
  running: false,
  walkPhase: 0,
  mounted: false,
  speedMultiplier: 1, // lowered while blocking
  inputDir: new THREE.Vector3(), // last movement direction from the keys (world space)
  rollTime: 0, // > 0 while rolling
  rollDir: new THREE.Vector3(),
};

const move = new THREE.Vector3();
const next = new THREE.Vector3();

export function init(scene) {
  scene.add(hero.group);
  placeAtSpawn();
}

/** Puts the hero just north of the village well, facing north (open path to the bridge). */
export function placeAtSpawn() {
  const x = LOCATIONS.spawn.x;
  const z = LOCATIONS.spawn.z - 5;
  hero.position.set(x, colliders.groundHeight(x, z), z);
  hero.velocityY = 0;
  hero.onGround = true;
  hero.facing = 0;
  hero.group.rotation.y = 0;
}

/** Seats the hero on the dragon: position and orientation come from the saddle. */
export function setMounted(mounted) {
  hero.mounted = mounted;
  const { legs, arms } = hero.parts;
  if (mounted) {
    hero.group.rotation.order = 'YXZ';
    legs[0].rotation.set(1.25, 0, -0.45);
    legs[1].rotation.set(1.25, 0, 0.45);
    arms[0].rotation.set(-0.5, 0, 0);
    arms[1].rotation.set(-0.5, 0, 0);
  } else {
    hero.group.rotation.set(0, hero.facing, 0);
    for (const leg of legs) leg.rotation.set(0, 0, 0);
  }
}

export function followSaddle(position, quaternion) {
  hero.position.copy(position);
  hero.group.quaternion.copy(quaternion);
}

/** Places the hero on the ground at (x, z), facing `facing`. */
export function placeAt(x, z, facing) {
  hero.position.set(x, 0, z);
  colliders.resolve(hero.position, RADIUS, colliders.groundHeight(x, z));
  hero.position.y = colliders.groundHeight(hero.position.x, hero.position.z);
  hero.velocityY = 0;
  hero.onGround = true;
  hero.facing = facing;
  hero.group.rotation.set(0, facing, 0);
}

export function spendStamina(amount) {
  if (hero.stamina < amount) return false;
  hero.stamina -= amount;
  hero.staminaIdle = 0;
  return true;
}

/**
 * @param {number} dt
 * @param {{ controls: boolean, cameraYaw: number }} options
 */
export function update(dt, { controls, cameraYaw }) {
  if (hero.mounted) return;

  // ---------- Input → desired direction (relative to the camera) ----------
  move.set(0, 0, 0);
  if (controls && hero.alive !== false) {
    const forward = (input.isDown('KeyW') ? 1 : 0) - (input.isDown('KeyS') ? 1 : 0);
    const strafe = (input.isDown('KeyD') ? 1 : 0) - (input.isDown('KeyA') ? 1 : 0);
    const sin = Math.sin(cameraYaw);
    const cos = Math.cos(cameraYaw);
    move.x = -sin * forward + cos * strafe;
    move.z = -cos * forward - sin * strafe;
    if (move.lengthSq() > 0) move.normalize();
  }
  hero.inputDir.copy(move);
  const rolling = hero.rollTime > 0;
  if (rolling) move.copy(hero.rollDir);
  hero.moving = move.lengthSq() > 0;

  // ---------- Stamina and speed ----------
  hero.running = !rolling && hero.moving && controls && input.isDown('ShiftLeft') && hero.stamina > 0 && hero.speedMultiplier >= 1;
  if (hero.running) {
    hero.stamina = Math.max(0, hero.stamina - HERO.runStaminaCost * dt);
    hero.staminaIdle = 0;
  } else {
    hero.staminaIdle += dt;
    if (hero.staminaIdle >= HERO.staminaRegenDelay) {
      hero.stamina = Math.min(HERO.maxStamina, hero.stamina + HERO.staminaRegen * dt);
    }
  }
  const speed = rolling ? HERO.roll.speed : (hero.running ? HERO.runSpeed : HERO.walkSpeed) * hero.speedMultiplier;

  // ---------- Horizontal movement (deep water blocks, axis by axis) ----------
  if (hero.moving) {
    const step = speed * dt;
    tryMove(move.x * step, 0);
    tryMove(0, move.z * step);
    if (!rolling && !hero.parts.lockFacing) hero.facing = dampAngle(hero.facing, yawFromDirection(move.x, move.z), 12, dt);
  }
  const bound = WORLD.bound - 2;
  hero.position.x = THREE.MathUtils.clamp(hero.position.x, -bound, bound);
  hero.position.z = THREE.MathUtils.clamp(hero.position.z, -bound, bound);
  colliders.resolve(hero.position, RADIUS, hero.position.y);

  // ---------- Vertical: gravity, jump, ground snap ----------
  const ground = colliders.groundHeight(hero.position.x, hero.position.z);
  if (controls && hero.alive !== false && !rolling && hero.onGround && input.wasPressed('Space')) {
    hero.velocityY = HERO.jumpSpeed;
    hero.onGround = false;
  }
  hero.velocityY -= HERO.gravity * dt;
  hero.position.y += hero.velocityY * dt;
  // Stick to the ground when walking downhill instead of hopping.
  if (hero.position.y <= ground || (hero.onGround && hero.velocityY <= 0 && hero.position.y - ground < 0.6)) {
    hero.position.y = ground;
    hero.velocityY = 0;
    hero.onGround = true;
  } else {
    hero.onGround = false;
  }

  hero.group.rotation.y = hero.facing;
  animate(dt, speed);
}

function tryMove(dx, dz) {
  next.set(hero.position.x + dx, 0, hero.position.z + dz);
  if (isDeepWater(colliders.groundHeight(next.x, next.z))) return;
  hero.position.x = next.x;
  hero.position.z = next.z;
}

function animate(dt, speed) {
  const { legs, arms, cape } = hero.parts;
  let swing = 0;
  if (hero.moving && hero.onGround) {
    hero.walkPhase += dt * speed * 1.7;
    swing = Math.sin(hero.walkPhase) * (hero.running ? 0.9 : 0.6);
  }
  const airborne = !hero.onGround;
  legs[0].rotation.x = damp(legs[0].rotation.x, airborne ? -0.5 : swing, 14, dt);
  legs[1].rotation.x = damp(legs[1].rotation.x, airborne ? 0.3 : -swing, 14, dt);
  if (!hero.parts.leftArmBusy) {
    arms[0].rotation.x = damp(arms[0].rotation.x, airborne ? -0.6 : -swing * 0.8, 14, dt);
  }
  if (!hero.parts.rightArmBusy) {
    arms[1].rotation.x = damp(arms[1].rotation.x, airborne ? -0.6 : swing * 0.8, 14, dt);
  }
  cape.rotation.x = damp(cape.rotation.x, 0.12 + (hero.moving ? (hero.running ? 0.7 : 0.35) : 0), 6, dt);
}
