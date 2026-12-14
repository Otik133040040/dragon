// Small math helpers shared across modules.

export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const lerp = (a, b, t) => a + (b - a) * t;

/** Smooth 0..1 ramp from edge0 to edge1. Works with edge0 > edge1 (reversed ramp). */
export function smooth(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export const dist2 = (x1, z1, x2, z2) => Math.hypot(x1 - x2, z1 - z2);

/** Distance from point (px, pz) to the segment a→b, where a and b are {x, z}. */
export function distToSegment(px, pz, a, b) {
  const vx = b.x - a.x;
  const vz = b.z - a.z;
  const t = clamp(((px - a.x) * vx + (pz - a.z) * vz) / (vx * vx + vz * vz), 0, 1);
  return Math.hypot(px - (a.x + vx * t), pz - (a.z + vz * t));
}

/** Shortest signed difference from angle a to angle b, in (-PI, PI]. */
export function angleDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Frame-rate independent exponential approach. Higher lambda = faster. */
export function damp(current, target, lambda, dt) {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function dampAngle(current, target, lambda, dt) {
  return current + angleDiff(current, target) * (1 - Math.exp(-lambda * dt));
}

/** Yaw that makes a model facing -Z look along (dx, dz). */
export const yawFromDirection = (dx, dz) => Math.atan2(-dx, -dz);
