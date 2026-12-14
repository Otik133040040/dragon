// Damage system. Anything that can be hurt registers a target:
// { position: Vector3, radius, hp, maxHp, alive, faction, invulnerable?,
//   blocking?, facing?, onDamage?(amount, info), onDeath?(info), onBlock?(info) }
// Factions: 'player', 'enemy', 'boss', 'dummy'.

import { HERO } from '../config.js';
import * as events from '../core/events.js';

const targets = new Set();

export function register(target) {
  targets.add(target);
  return target;
}

export function unregister(target) {
  targets.delete(target);
}

export function getTargets() {
  return targets;
}

/** True if `from` is within ±70° in front of a target facing `facing` (model faces -Z). */
function isInFront(target, from) {
  const dx = from.x - target.position.x;
  const dz = from.z - target.position.z;
  const fx = -Math.sin(target.facing ?? 0);
  const fz = -Math.cos(target.facing ?? 0);
  const len = Math.hypot(dx, dz) || 1;
  return (dx * fx + dz * fz) / len > Math.cos((70 * Math.PI) / 180);
}

/**
 * Applies damage, taking invulnerability and blocking into account.
 * @param {object} target
 * @param {number} amount
 * @param {{ source?: string, from?: {x:number,z:number} }} info
 * @returns {number} damage actually dealt
 */
export function applyDamage(target, amount, info = {}) {
  if (!target.alive || amount <= 0) return 0;
  if (target.invulnerable > 0) return 0;

  let damage = amount;
  if (target.blocking && info.from && isInFront(target, info.from)) {
    damage *= 1 - HERO.block.damageReduction;
    target.onBlock?.(info);
    events.emit(events.EVENTS.SOUND, { name: 'block' });
  } else if (info.source !== 'dragonFire') {
    // Fire damage is continuous: its sound is the fire loop.
    const name = target.faction === 'player' ? 'hurt' : 'hit';
    events.emit(events.EVENTS.SOUND, { name, x: target.position.x, z: target.position.z });
  }

  target.hp = Math.max(0, target.hp - damage);
  target.onDamage?.(damage, info);
  if (target.hp <= 0) {
    target.alive = false;
    target.onDeath?.(info);
  }
  return damage;
}

/**
 * Damages every matching target inside a cone.
 * @param {{x:number,y:number,z:number}} origin
 * @param {{x:number,y:number,z:number}} direction normalized
 * @param {number} range
 * @param {number} angleDegrees full cone angle
 * @param {number} amount
 * @param {object} info
 * @param {(target: object) => boolean} filter
 * @returns {object[]} targets hit
 */
export function damageInCone(origin, direction, range, angleDegrees, amount, info, filter) {
  const tanHalf = Math.tan(((angleDegrees / 2) * Math.PI) / 180);
  const hits = [];
  for (const target of targets) {
    if (!target.alive || !filter(target)) continue;
    const dx = target.position.x - origin.x;
    const dy = target.position.y + (target.height ?? 1.5) / 2 - origin.y;
    const dz = target.position.z - origin.z;
    // Distance along the cone axis, and how far the target is from the axis.
    const along = dx * direction.x + dy * direction.y + dz * direction.z;
    if (along < -target.radius || along > range + target.radius) continue;
    const px = dx - direction.x * along;
    const py = dy - direction.y * along;
    const pz = dz - direction.z * along;
    const fromAxis = Math.hypot(px, py, pz);
    // The cone widens with distance; the target's size and half its height count too.
    if (fromAxis > Math.max(along, 0) * tanHalf + target.radius + (target.height ?? 1.5) / 2) continue;
    applyDamage(target, amount, { ...info, from: origin });
    hits.push(target);
  }
  return hits;
}

/** Damages every matching target within `radius` of center (XZ distance). */
export function damageInRadius(center, radius, amount, info, filter) {
  const hits = [];
  for (const target of targets) {
    if (!target.alive || !filter(target)) continue;
    const d = Math.hypot(target.position.x - center.x, target.position.z - center.z);
    if (d > radius + target.radius) continue;
    applyDamage(target, amount, { ...info, from: center });
    hits.push(target);
  }
  return hits;
}
