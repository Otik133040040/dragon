// Hero combat: sword (left click), block (right click), roll (Q), taking
// damage and dying. The hero object itself is the combat target.

import * as THREE from 'three';
import { HERO } from '../config.js';
import * as input from '../core/input.js';
import * as events from '../core/events.js';
import * as combat from '../systems/combat.js';
import * as particles from '../systems/particles.js';
import { damp, dampAngle } from '../core/math.js';
import { hero, spendStamina, placeAtSpawn } from './hero.js';

const swordOrigin = new THREE.Vector3();
const swordDirection = new THREE.Vector3();
const hitPoint = new THREE.Vector3();

const combatState = {
  swingTime: 0, // > 0 while the swing animation plays
  swingHit: false, // damage already dealt in this swing
  cooldown: 0,
  deathTime: 0,
};

/** Builds the sword and shield and registers the hero as a combat target. */
export function init() {
  const steel = new THREE.MeshStandardMaterial({ color: 0xd8dde3, metalness: 0.85, roughness: 0.25 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd9b45a, metalness: 0.7, roughness: 0.35 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a4f2c, roughness: 0.8 });

  // Sword: the blade points along the arm, tilted forward.
  const sword = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.05, 0.025), steel);
  blade.position.y = -0.62;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 4), steel);
  tip.position.y = -1.22;
  tip.rotation.z = Math.PI;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.08), gold);
  guard.position.y = -0.08;
  sword.add(blade, tip, guard);
  sword.rotation.x = -1.2;
  hero.parts.rightHand.add(sword);
  hero.group.rotation.order = 'YXZ'; // lean (x) is applied in the hero's own frame

  // Round shield on the left arm, kept facing forward.
  const shield = new THREE.Group();
  const board = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 16), wood);
  board.rotation.x = Math.PI / 2;
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), gold);
  boss.position.z = -0.04;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 6, 20), gold);
  shield.add(board, boss, rim);
  shield.position.set(-0.05, 0, -0.05);
  hero.parts.leftArmMount.add(shield);
  hero.parts.shield = shield;
  hero.parts.sword = sword;
  for (const object of [sword, shield]) object.traverse((child) => (child.castShadow = true));

  Object.assign(hero, {
    alive: true,
    maxHp: HERO.maxHp,
    radius: 0.45,
    height: HERO.height,
    faction: 'player',
    invulnerable: 0,
    blocking: false,
    hurtFlash: 0,
    onDamage() {
      hero.hurtFlash = 0.45;
      hitPoint.set(hero.position.x, hero.position.y + 1.2, hero.position.z);
      particles.burst('spark', hitPoint, 6, 3);
    },
    onBlock() {
      if (!spendStamina(HERO.block.staminaPerHit)) hero.stamina = 0;
      hitPoint.set(hero.position.x - Math.sin(hero.facing) * 0.5, hero.position.y + 1.3, hero.position.z - Math.cos(hero.facing) * 0.5);
      particles.burst('spark', hitPoint, 12, 5);
    },
    onDeath() {
      combatState.deathTime = 0;
      hero.blocking = false;
      events.emit(events.EVENTS.PLAYER_DIED, {});
    },
  });
  combat.register(hero);
}

export function isSwinging() {
  return combatState.swingTime > 0;
}

/**
 * Reads combat input. Runs before hero movement.
 * @param {number} dt
 * @param {{ controls: boolean, cameraYaw: number }} options
 */
export function update(dt, { controls, cameraYaw }) {
  hero.invulnerable = Math.max(0, hero.invulnerable - dt);
  hero.hurtFlash = Math.max(0, hero.hurtFlash - dt);
  hero.rollTime = Math.max(0, hero.rollTime - dt);
  combatState.cooldown = Math.max(0, combatState.cooldown - dt);
  if (!hero.alive) {
    combatState.deathTime += dt;
    return;
  }
  if (hero.mounted) {
    hero.blocking = false;
    hero.invulnerable = Math.max(hero.invulnerable, 0.1); // safe on the dragon's back
    return;
  }

  const canAct = controls && hero.rollTime <= 0;

  // Roll (Q): quick dash in the movement direction with a short invulnerability.
  if (canAct && input.wasPressed('KeyQ') && hero.onGround && spendStamina(HERO.roll.staminaCost)) {
    if (hero.inputDir.lengthSq() > 0) hero.rollDir.copy(hero.inputDir);
    else hero.rollDir.set(-Math.sin(hero.facing), 0, -Math.cos(hero.facing));
    hero.facing = Math.atan2(-hero.rollDir.x, -hero.rollDir.z);
    hero.rollTime = HERO.roll.duration;
    hero.invulnerable = Math.max(hero.invulnerable, HERO.roll.invulnerableTime);
    combatState.swingTime = 0;
    events.emit(events.EVENTS.SOUND, { name: 'roll' });
  }

  // Block (hold right click) while there is stamina left.
  hero.blocking = canAct && input.isMouseDown(2) && hero.stamina > 0 && combatState.swingTime <= 0;
  hero.speedMultiplier = hero.blocking ? HERO.block.speedMultiplier : 1;

  // Sword (left click), aimed where the camera looks.
  if (canAct && !hero.blocking && input.wasMousePressed(0) && combatState.cooldown <= 0) {
    combatState.swingTime = HERO.sword.swingTime;
    combatState.swingHit = false;
    combatState.cooldown = HERO.sword.cooldown;
    hero.facing = cameraYaw;
    events.emit(events.EVENTS.SOUND, { name: 'swing' });
  }

  hero.parts.lockFacing = hero.blocking || combatState.swingTime > 0;
  if (hero.blocking) hero.facing = dampAngle(hero.facing, cameraYaw, 14, dt);

  if (combatState.swingTime > 0) {
    combatState.swingTime = Math.max(0, combatState.swingTime - dt);
    const elapsed = HERO.sword.swingTime - combatState.swingTime;
    if (!combatState.swingHit && elapsed >= HERO.sword.hitTime) {
      combatState.swingHit = true;
      swingSword();
    }
  }
}

function swingSword() {
  swordDirection.set(-Math.sin(hero.facing), 0, -Math.cos(hero.facing));
  swordOrigin.set(hero.position.x, hero.position.y + 1.1, hero.position.z);
  const hits = combat.damageInCone(
    swordOrigin,
    swordDirection,
    HERO.sword.range,
    HERO.sword.arc,
    HERO.sword.damage,
    { source: 'sword' },
    (target) => target.faction === 'enemy' || target.faction === 'boss' || target.faction === 'dummy',
  );
  for (const target of hits) {
    hitPoint.set(target.position.x, target.position.y + (target.height ?? 1.5) * 0.55, target.position.z);
    particles.burst('spark', hitPoint, 10, 4);
  }
}

/** Arm poses for swing, block, roll and death. Runs after hero movement. */
export function animate(dt) {
  const { arms, leftArmMount } = hero.parts;
  const swinging = combatState.swingTime > 0;
  hero.parts.rightArmBusy = swinging;
  hero.parts.leftArmBusy = hero.blocking;

  if (swinging) {
    // Wind up overhead, then chop down and forward.
    const t = 1 - combatState.swingTime / HERO.sword.swingTime;
    const angle = t < 0.35 ? THREE.MathUtils.lerp(0.4, 2.3, t / 0.35) : THREE.MathUtils.lerp(2.3, 0.5, (t - 0.35) / 0.65);
    arms[1].rotation.x = angle;
  }
  if (hero.blocking) {
    arms[0].rotation.x = damp(arms[0].rotation.x, 1.35, 18, dt);
    arms[0].rotation.z = damp(arms[0].rotation.z, -0.45, 18, dt);
  } else {
    arms[0].rotation.z = damp(arms[0].rotation.z, 0, 12, dt);
  }
  leftArmMount.rotation.x = -arms[0].rotation.x; // shield keeps facing forward
  leftArmMount.rotation.z = -arms[0].rotation.z;

  if (hero.mounted) return;
  // Roll: crouch and lean forward. Death: fall backwards.
  let lean = 0;
  if (hero.rollTime > 0) lean = -Math.sin((1 - hero.rollTime / HERO.roll.duration) * Math.PI) * 0.9;
  if (!hero.alive) lean = Math.min(combatState.deathTime * 3, 1) * (Math.PI / 2 - 0.1);
  hero.group.rotation.x = damp(hero.group.rotation.x, lean, hero.alive ? 20 : 8, dt);
  const crouch = hero.rollTime > 0 ? 0.65 : 1;
  hero.group.scale.y = damp(hero.group.scale.y, crouch, 20, dt);
}

/** Brings the hero back to life at the village well. */
export function respawn() {
  placeAtSpawn();
  hero.hp = HERO.maxHp;
  hero.stamina = HERO.maxStamina;
  hero.alive = true;
  hero.blocking = false;
  hero.rollTime = 0;
  hero.invulnerable = HERO.respawnInvulnerable;
  hero.group.rotation.x = 0;
  hero.group.scale.y = 1;
  combatState.swingTime = 0;
}
