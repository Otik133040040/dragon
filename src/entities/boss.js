// Boss Varkhul in the castle courtyard (PRD 8.4). The fight starts when the
// hero walks into the courtyard: the gate closes behind them until the boss
// falls or the hero dies. Every attack shows a red ground telegraph first.

import * as THREE from 'three';
import { BOSS } from '../config.js';
import * as events from '../core/events.js';
import * as combat from '../systems/combat.js';
import * as particles from '../systems/particles.js';
import * as colliders from '../world/colliders.js';
import { ARENA_CENTER, COURTYARD, isInsideCourtyard, setGateClosed } from '../world/castle.js';
import { damp, dampAngle, yawFromDirection } from '../core/math.js';
import { notify } from '../ui/notify.js';
import { createBossModel } from './bossModel.js';
import * as attacks from './bossAttacks.js';

const model = createBossModel();
const handPosition = new THREE.Vector3();

export const boss = combat.register({
  name: 'Varkhul, Ksatria Batu',
  position: model.root.position,
  radius: BOSS.radius,
  height: BOSS.height,
  hp: BOSS.hp,
  maxHp: BOSS.hp,
  alive: true,
  faction: 'boss',
  facing: Math.PI, // toward the gate (south)
  fighting: false,
  defeated: false,
  phase: 1,
  action: 'idle', // idle | move | windup | recover
  attack: null, // 'groundSlam' | 'axeSweep' | 'boulderThrow'
  actionTime: 0,
  actionLength: 0,
  moveTime: 0,
  walkPhase: 0,
  flash: 0,
  deadTime: 0,
  onDamage() {
    boss.flash = 0.12;
  },
  onDeath() {
    boss.defeated = true;
    boss.fighting = false;
    boss.deadTime = 0;
    attacks.clear();
    setGateClosed(false);
    events.emit(events.EVENTS.ENEMY_KILLED, { type: 'boss' });
  },
});

export function init(scene) {
  attacks.init(scene);
  scene.add(model.root);
  placeHome();
  // A dead hero resets the fight (full HP, gate open).
  events.on(events.EVENTS.PLAYER_DIED, reset);
}

function placeHome() {
  boss.position.set(ARENA_CENTER.x, colliders.groundHeight(ARENA_CENTER.x, ARENA_CENTER.z), ARENA_CENTER.z);
  boss.facing = Math.PI;
  model.root.rotation.set(0, boss.facing, 0);
}

export function reset() {
  if (boss.defeated) return;
  attacks.clear();
  boss.hp = BOSS.hp;
  boss.alive = true;
  boss.fighting = false;
  boss.phase = 1;
  boss.action = 'idle';
  boss.attack = null;
  setGateClosed(false);
  placeHome();
  setGlow(0);
}

/** Restores a defeated boss from a save: a pile of rubble, gate open. */
export function setDefeated() {
  attacks.clear();
  Object.assign(boss, { defeated: true, alive: false, hp: 0, fighting: false });
  setGateClosed(false);
  model.root.rotation.x = -1.3;
  model.root.position.y -= 0.8;
  model.materials.glow.emissiveIntensity = 0;
  boss.deadTime = 10;
}

function telegraphTime() {
  return boss.phase === 2 ? BOSS.phase2.telegraphTime : BOSS.telegraphTime;
}

function speedMultiplier() {
  return boss.phase === 2 ? BOSS.phase2.speedMultiplier : 1;
}

/**
 * @param {number} dt
 * @param {object} hero
 */
export function update(dt, hero) {
  attacks.update(dt);
  if (boss.defeated) {
    animateDeath(dt);
    return;
  }

  const heroInside = hero.alive && !hero.mounted && isInsideCourtyard(hero.position.x, hero.position.z);
  if (!boss.fighting && heroInside && hero.position.z < COURTYARD.maxZ - BOSS.gateCloseDepth) {
    boss.fighting = true;
    setGateClosed(true);
    notify('Varkhul bangkit! Gerbang tertutup di belakangmu.', { type: 'warning', duration: 3 });
  }
  if (boss.fighting && boss.phase === 1 && boss.hp < BOSS.hp * BOSS.phase2.hpRatio) {
    boss.phase = 2;
    setGlow(1);
    notify('Varkhul mengamuk!', { type: 'warning', duration: 2.5 });
  }

  if (boss.fighting && hero.alive) think(dt, hero);
  else boss.action = 'idle';
  animate(dt);
}

function think(dt, hero) {
  const dx = hero.position.x - boss.position.x;
  const dz = hero.position.z - boss.position.z;
  const distance = Math.hypot(dx, dz);
  boss.actionTime += dt;

  if (boss.action === 'windup') {
    if (boss.actionTime >= boss.actionLength) startAction('recover', BOSS.attackCooldown / speedMultiplier());
    return;
  }
  if (boss.action === 'recover') {
    boss.facing = dampAngle(boss.facing, yawFromDirection(dx, dz), 3, dt);
    if (boss.actionTime >= boss.actionLength) startAction('move', 0);
    return;
  }

  // Moving (or idle at the start of the fight): close in, then pick an attack.
  boss.action = 'move';
  boss.moveTime += dt;
  boss.facing = dampAngle(boss.facing, yawFromDirection(dx, dz), 5, dt);
  if (distance <= BOSS.meleeRange) {
    beginAttack(distance <= BOSS.attacks.groundSlam.radius * 0.6 && Math.random() < 0.5 ? 'groundSlam' : 'axeSweep', hero);
  } else if (distance > BOSS.meleeRange + 4 || boss.moveTime > 3) {
    beginAttack('boulderThrow', hero);
  } else {
    const speed = BOSS.moveSpeed * speedMultiplier();
    boss.position.x += (dx / distance) * speed * dt;
    boss.position.z += (dz / distance) * speed * dt;
    keepInArena();
  }
}

function startAction(action, length) {
  boss.action = action;
  boss.actionTime = 0;
  boss.actionLength = length;
  if (action === 'move') boss.moveTime = 0;
}

function beginAttack(kind, hero) {
  const time = telegraphTime();
  const { attacks: stats } = BOSS;
  boss.attack = kind;
  startAction('windup', time);
  if (kind === 'groundSlam') {
    attacks.groundSlam(boss.position, stats.groundSlam.radius, stats.groundSlam.damage, time);
  } else if (kind === 'axeSweep') {
    boss.facing = yawFromDirection(hero.position.x - boss.position.x, hero.position.z - boss.position.z);
    attacks.axeSweep(boss.position, boss.facing, stats.axeSweep.angle, stats.axeSweep.range, stats.axeSweep.damage, time);
  } else {
    boss.facing = yawFromDirection(hero.position.x - boss.position.x, hero.position.z - boss.position.z);
    model.root.updateMatrixWorld(true);
    model.parts.arms[0].getWorldPosition(handPosition);
    handPosition.y += 1;
    const count = boss.phase === 2 ? BOSS.phase2.boulders : 1;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random();
      const spread = i === 0 ? 0 : BOSS.boulderSpread;
      const target = {
        x: clampX(hero.position.x + Math.cos(angle) * spread),
        z: clampZ(hero.position.z + Math.sin(angle) * spread),
      };
      attacks.boulderThrow(handPosition, target, stats.boulderThrow.radius, stats.boulderThrow.damage, time);
    }
  }
}

const clampX = (x) => THREE.MathUtils.clamp(x, COURTYARD.minX + 2, COURTYARD.maxX - 2);
const clampZ = (z) => THREE.MathUtils.clamp(z, COURTYARD.minZ + 2, COURTYARD.maxZ - 2);

function keepInArena() {
  const r = BOSS.radius;
  boss.position.x = THREE.MathUtils.clamp(boss.position.x, COURTYARD.minX + r, COURTYARD.maxX - r);
  boss.position.z = THREE.MathUtils.clamp(boss.position.z, COURTYARD.minZ + r, COURTYARD.maxZ - r);
  colliders.resolve(boss.position, r, boss.position.y, BOSS.height);
  boss.position.y = colliders.groundHeight(boss.position.x, boss.position.z);
}

function setGlow(level) {
  const { glow } = model.materials;
  glow.emissiveIntensity = 3 + level * 3;
}

function animate(dt) {
  const { root, parts, materials } = model;
  const { arms, legs, body } = parts;
  root.rotation.y = boss.facing;

  const moving = boss.action === 'move';
  if (moving) boss.walkPhase += dt * BOSS.moveSpeed * speedMultiplier() * 1.4;
  const swing = moving ? Math.sin(boss.walkPhase) * 0.45 : 0;
  legs[0].rotation.x = damp(legs[0].rotation.x, swing, 10, dt);
  legs[1].rotation.x = damp(legs[1].rotation.x, -swing, 10, dt);
  body.position.y = 2.2 + (moving ? Math.abs(Math.cos(boss.walkPhase)) * 0.12 : 0);

  // Arm poses: wind up during the telegraph, strike on impact, then relax.
  let left = -swing * 0.5;
  let right = 0.35;
  let rightSide = 0;
  let lean = 0;
  const t = boss.actionLength > 0 ? Math.min(1, boss.actionTime / boss.actionLength) : 1;
  if (boss.action === 'windup') {
    if (boss.attack === 'groundSlam') {
      left = right = 2.8 * t;
      lean = -0.15 * t;
    } else if (boss.attack === 'axeSweep') {
      right = 1.4;
      rightSide = 1.4 * t;
    } else {
      left = 2.6 * t;
    }
  } else if (boss.action === 'recover' && t < 0.3) {
    if (boss.attack === 'groundSlam') {
      left = right = 0.6;
      lean = 0.35;
    } else if (boss.attack === 'axeSweep') {
      right = 1.4;
      rightSide = -1.2;
    } else {
      left = 1.2;
    }
  }
  const rate = boss.action === 'recover' ? 25 : 8;
  arms[0].rotation.x = damp(arms[0].rotation.x, left, rate, dt);
  arms[1].rotation.x = damp(arms[1].rotation.x, right, rate, dt);
  arms[1].rotation.z = damp(arms[1].rotation.z, rightSide, rate, dt);
  body.rotation.x = damp(body.rotation.x, lean, rate, dt);

  boss.flash = Math.max(0, boss.flash - dt);
  const flash = boss.flash > 0 ? 0.5 : 0;
  materials.stone.emissiveIntensity = flash;
  materials.darkStone.emissiveIntensity = flash;
}

function animateDeath(dt) {
  const { root, parts } = model;
  boss.deadTime += dt;
  // Topple forward and sink into a pile of rubble.
  root.rotation.x = damp(root.rotation.x, -1.3, 2.5, dt);
  root.position.y = damp(root.position.y, colliders.groundHeight(root.position.x, root.position.z) - 0.8, 1.5, dt);
  model.materials.glow.emissiveIntensity = damp(model.materials.glow.emissiveIntensity, 0, 2, dt);
  if (boss.deadTime < 1.2 && Math.random() < dt * 20) {
    parts.body.getWorldPosition(handPosition);
    particles.burst('dust', handPosition, 4, 3, 1.5);
  }
}
