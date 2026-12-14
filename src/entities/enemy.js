// Trolls and skeletons: wander near home, chase the hero inside their aggro
// range, attack with a wind-up, give up beyond the leash range, drop gold on
// death and respawn later. Death is announced with the enemyKilled event.

import * as THREE from 'three';
import { ENEMIES, LOCATIONS, WORLD } from '../config.js';
import * as events from '../core/events.js';
import * as combat from '../systems/combat.js';
import * as particles from '../systems/particles.js';
import * as colliders from '../world/colliders.js';
import { mulberry32, range } from '../core/random.js';
import { damp, dampAngle, angleDiff, yawFromDirection } from '../core/math.js';
import { createTroll, createSkeleton } from './enemyModels.js';
import { createHealthBar } from './healthBar.js';
import { dropGold } from './loot.js';

const MODELS = { troll: createTroll, skeleton: createSkeleton };
const enemies = [];
const rng = mulberry32(4242);
let scene = null;

export function init(targetScene) {
  scene = targetScene;
  for (const type of ['troll', 'skeleton']) {
    const stats = ENEMIES[type];
    const zone = LOCATIONS[stats.zone];
    for (let i = 0; i < stats.count; i++) {
      const home = findSpawnPoint(zone, stats.zoneRadius, stats.radius);
      enemies.push(createEnemy(type, home));
    }
  }
}

export function getEnemies() {
  return enemies;
}

/** Adds enemies with fixed home points (the dungeon skeletons). Call after init(). */
export function spawnAt(type, points) {
  for (const point of points) enemies.push(createEnemy(type, point));
}

function findSpawnPoint(zone, radius, bodyRadius) {
  const point = new THREE.Vector3();
  for (let attempt = 0; attempt < 40; attempt++) {
    const angle = rng() * Math.PI * 2;
    const distance = Math.sqrt(rng()) * radius;
    point.set(zone.x + Math.cos(angle) * distance, 0, zone.z + Math.sin(angle) * distance);
    point.y = colliders.groundHeight(point.x, point.z);
    if (colliders.isWater(point.x, point.z)) continue;
    colliders.resolve(point, bodyRadius, point.y);
    return point;
  }
  point.set(zone.x, colliders.groundHeight(zone.x, zone.z), zone.z);
  return point;
}

function createEnemy(type, home) {
  const stats = ENEMIES[type];
  const model = MODELS[type]();
  const bar = createHealthBar(type === 'troll' ? 1.6 : 1.1);
  bar.group.position.y = stats.height + 0.45;
  model.root.add(bar.group);
  scene.add(model.root);

  const enemy = combat.register({
    type,
    stats,
    model,
    bar,
    home: home.clone(),
    position: model.root.position,
    radius: stats.radius,
    height: stats.height,
    hp: stats.hp,
    maxHp: stats.hp,
    alive: true,
    faction: 'enemy',
    facing: rng() * Math.PI * 2,
    mode: 'idle', // idle | chase | attack | return | dead
    wanderTarget: home.clone(),
    wanderWait: range(rng, 1, 4),
    attackTime: 0,
    attackHit: false,
    cooldown: 0,
    walkPhase: rng() * 10,
    flash: 0,
    deadTime: 0,
    respawnTimer: 0,
    onDamage() {
      enemy.flash = 0.15;
      if (enemy.mode === 'idle' || enemy.mode === 'return') enemy.mode = 'chase';
    },
    onDeath() {
      enemy.mode = 'dead';
      enemy.deadTime = 0;
      enemy.respawnTimer = stats.respawnTime;
      enemy.bar.group.visible = false;
      dropGold(enemy.position.x, enemy.position.z, stats.gold);
      events.emit(events.EVENTS.ENEMY_KILLED, { type });
    },
  });
  enemy.position.copy(home);
  model.root.rotation.y = enemy.facing;
  return enemy;
}

/**
 * @param {number} dt
 * @param {object} hero the hero (also a combat target)
 */
export function update(dt, hero) {
  const heroTargetable = hero.alive && !hero.mounted;
  for (const enemy of enemies) {
    if (enemy.mode === 'dead') {
      updateDead(enemy, dt);
      continue;
    }
    think(enemy, dt, hero, heroTargetable);
    // Far-away enemies (beyond the fog) are not drawn or animated.
    const far = Math.abs(enemy.position.x - hero.position.x) + Math.abs(enemy.position.z - hero.position.z) > ENEMIES.drawDistance;
    enemy.model.root.visible = !far;
    if (!far) animate(enemy, dt);
  }
}

function think(enemy, dt, hero, heroTargetable) {
  const { stats } = enemy;
  const dx = hero.position.x - enemy.position.x;
  const dz = hero.position.z - enemy.position.z;
  const distance = Math.hypot(dx, dz);
  const fromHome = Math.hypot(hero.position.x - enemy.home.x, hero.position.z - enemy.home.z);
  enemy.cooldown = Math.max(0, enemy.cooldown - dt);

  if (enemy.mode === 'idle' && heroTargetable && distance < stats.aggroRange) enemy.mode = 'chase';
  if ((enemy.mode === 'chase' || enemy.mode === 'attack') && (!heroTargetable || fromHome > ENEMIES.leashRange)) {
    enemy.mode = 'return';
    // Shaking off the hero (leash) heals; losing sight of a rider on the dragon does not.
    enemy.healOnArrive = heroTargetable;
  }

  let moveX = 0;
  let moveZ = 0;
  let speed = stats.speed;

  if (enemy.mode === 'attack') {
    enemy.attackTime += dt;
    enemy.facing = dampAngle(enemy.facing, yawFromDirection(dx, dz), 6, dt);
    if (!enemy.attackHit && enemy.attackTime >= stats.attackWindup) {
      enemy.attackHit = true;
      const facingHero = Math.abs(angleDiff(enemy.facing, yawFromDirection(dx, dz))) < 1.2;
      if (heroTargetable && facingHero && distance <= stats.attackRange + hero.radius + 0.4) {
        combat.applyDamage(hero, stats.damage, { source: enemy.type, from: enemy.position });
      }
    }
    if (enemy.attackTime >= stats.attackWindup + 0.35) {
      enemy.mode = 'chase';
      enemy.cooldown = stats.attackCooldown;
    }
  } else if (enemy.mode === 'chase') {
    if (distance <= stats.attackRange && enemy.cooldown <= 0) {
      enemy.mode = 'attack';
      enemy.attackTime = 0;
      enemy.attackHit = false;
    } else if (distance > stats.attackRange * 0.8) {
      moveX = dx / distance;
      moveZ = dz / distance;
    } else {
      enemy.facing = dampAngle(enemy.facing, yawFromDirection(dx, dz), 8, dt);
    }
  } else if (enemy.mode === 'return') {
    const hx = enemy.home.x - enemy.position.x;
    const hz = enemy.home.z - enemy.position.z;
    const homeDistance = Math.hypot(hx, hz);
    if (homeDistance < 1) {
      enemy.mode = 'idle';
      if (enemy.healOnArrive) enemy.hp = enemy.maxHp; // healed after giving up the chase
    } else {
      moveX = hx / homeDistance;
      moveZ = hz / homeDistance;
    }
  } else {
    // Idle: stroll between random points near home.
    const wx = enemy.wanderTarget.x - enemy.position.x;
    const wz = enemy.wanderTarget.z - enemy.position.z;
    const wanderDistance = Math.hypot(wx, wz);
    if (wanderDistance < 0.5) {
      enemy.wanderWait -= dt;
      if (enemy.wanderWait <= 0) {
        const angle = rng() * Math.PI * 2;
        const r = rng() * ENEMIES.wanderRadius;
        enemy.wanderTarget.set(enemy.home.x + Math.cos(angle) * r, 0, enemy.home.z + Math.sin(angle) * r);
        enemy.wanderWait = range(rng, 2, 5);
      }
    } else {
      moveX = wx / wanderDistance;
      moveZ = wz / wanderDistance;
      speed *= 0.35;
    }
  }

  enemy.moving = moveX !== 0 || moveZ !== 0;
  if (enemy.moving) {
    enemy.facing = dampAngle(enemy.facing, yawFromDirection(moveX, moveZ), 8, dt);
    step(enemy, moveX * speed * dt, moveZ * speed * dt);
  }
  keepApart(enemy, hero);
  enemy.position.y = colliders.groundHeight(enemy.position.x, enemy.position.z);
  enemy.speedNow = enemy.moving ? speed : 0;
}

function step(enemy, dx, dz) {
  const x = enemy.position.x + dx;
  const z = enemy.position.z + dz;
  if (!colliders.isWater(x, z)) {
    enemy.position.x = x;
    enemy.position.z = z;
  } else if (enemy.mode === 'idle') {
    enemy.wanderTarget.copy(enemy.home);
  }
  const bound = WORLD.bound - 2;
  colliders.clampToWorld(enemy.position, bound);
  colliders.resolve(enemy.position, enemy.radius, enemy.position.y, enemy.height);
}

function pushApart(enemy, other) {
  const dx = enemy.position.x - other.position.x;
  const dz = enemy.position.z - other.position.z;
  const minimum = enemy.radius + other.radius;
  const d = Math.hypot(dx, dz);
  if (d > 0.001 && d < minimum) {
    enemy.position.x += (dx / d) * (minimum - d);
    enemy.position.z += (dz / d) * (minimum - d);
  }
}

/** Pushes the enemy out of the hero and other enemies (no allocations per frame). */
function keepApart(enemy, hero) {
  if (hero.alive && !hero.mounted) pushApart(enemy, hero);
  for (const other of enemies) {
    if (other === enemy || !other.alive) continue;
    pushApart(enemy, other);
  }
}

function animate(enemy, dt) {
  const { root, parts } = enemy.model;
  const { legs, arms } = parts;
  root.rotation.y = enemy.facing;
  root.rotation.x = 0;

  let swing = 0;
  if (enemy.moving) {
    enemy.walkPhase += dt * enemy.speedNow * (enemy.type === 'troll' ? 1.6 : 2.2);
    swing = Math.sin(enemy.walkPhase) * 0.6;
  }
  legs[0].rotation.x = damp(legs[0].rotation.x, swing, 12, dt);
  legs[1].rotation.x = damp(legs[1].rotation.x, -swing, 12, dt);
  arms[0].rotation.x = damp(arms[0].rotation.x, -swing * 0.7, 12, dt);

  if (enemy.mode === 'attack') {
    // Raise the weapon during the wind-up, then smash down.
    const windup = enemy.stats.attackWindup;
    const t = enemy.attackTime;
    arms[1].rotation.x = t < windup ? THREE.MathUtils.lerp(0.3, 2.6, t / windup) : THREE.MathUtils.lerp(2.6, 0.4, Math.min(1, (t - windup) / 0.15));
  } else {
    arms[1].rotation.x = damp(arms[1].rotation.x, 0.3 + swing * 0.5, 12, dt);
  }

  enemy.flash = Math.max(0, enemy.flash - dt);
  for (const material of parts.flash) material.emissiveIntensity = enemy.flash > 0 ? 0.7 : 0;

  const hurt = enemy.hp < enemy.maxHp;
  enemy.bar.group.visible = hurt || enemy.mode === 'chase' || enemy.mode === 'attack';
  enemy.bar.set(enemy.hp / enemy.maxHp);
}

function updateDead(enemy, dt) {
  const { root } = enemy.model;
  enemy.deadTime += dt;
  enemy.respawnTimer -= dt;
  if (enemy.deadTime < ENEMIES.deathTime) {
    root.rotation.x = damp(root.rotation.x, Math.PI / 2 - 0.15, 6, dt);
  } else if (root.visible) {
    root.visible = false;
    particles.burst('dust', { x: enemy.position.x, y: enemy.position.y + 0.5, z: enemy.position.z }, 12, 2);
  }
  if (enemy.respawnTimer <= 0) respawn(enemy);
}

function respawn(enemy) {
  enemy.position.copy(enemy.home);
  enemy.position.y = colliders.groundHeight(enemy.home.x, enemy.home.z);
  enemy.hp = enemy.maxHp;
  enemy.alive = true;
  enemy.mode = 'idle';
  enemy.cooldown = 0;
  enemy.wanderTarget.copy(enemy.home);
  enemy.model.root.rotation.x = 0;
  enemy.model.root.visible = true;
}
