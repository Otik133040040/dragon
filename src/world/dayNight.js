// Day-night clock. Computes the sun and moon directions and blends the sky
// and light colors from SKY_KEYS by the sun's height. Other world modules
// read the result from `sky` (no rendering here).

import * as THREE from 'three';
import { TIME, SKY_KEYS, SUN } from '../config.js';
import { SUN_DIRECTION } from './sky.js';

// The sun travels from sunrise (south-west) to sunset (north-east), so the
// golden-hour sun stands behind the castle as in Phase 1.
const setting = new THREE.Vector3(SUN.direction.x, 0, SUN.direction.z).normalize();
const rising = setting.clone().negate();
const overhead = new THREE.Vector3(setting.z, 0, -setting.x).multiplyScalar(-0.45).add(new THREE.Vector3(0, 1, 0)).normalize();

const COLOR_KEYS = ['top', 'horizon', 'bottom', 'fog', 'hemiSky', 'hemiGround', 'sunGlow'];
const keys = SKY_KEYS.map((key) => {
  const colors = {};
  for (const name of COLOR_KEYS) colors[name] = new THREE.Color(key[name]);
  return { ...key, colors };
});

/** Current sky state, updated every frame. */
export const sky = {
  phase: TIME.startPhase,
  sunDirection: SUN_DIRECTION, // shared vector, also read by lighting and water
  moonDirection: new THREE.Vector3(),
  elevation: 0, // sun direction y
  night: 0, // 0 by day, 1 at full night (stars, moonlight)
  daylight: 1, // 0..1 sun strength
  hemi: 1,
  env: 1,
  colors: Object.fromEntries(COLOR_KEYS.map((name) => [name, new THREE.Color()])),
};

export function setPhase(phase) {
  sky.phase = ((phase % 1) + 1) % 1;
  compute();
}

export function update(dt) {
  sky.phase = (sky.phase + (dt * TIME.speed) / TIME.dayLengthSeconds) % 1;
  compute();
}

function compute() {
  // Sun angle: 0..π while it is up (dayFraction of the cycle), π..2π at night.
  const p = sky.phase;
  const angle = p < TIME.dayFraction
    ? Math.PI * (p / TIME.dayFraction)
    : Math.PI * (1 + (p - TIME.dayFraction) / (1 - TIME.dayFraction));
  SUN_DIRECTION.copy(rising).multiplyScalar(Math.cos(angle)).addScaledVector(overhead, Math.sin(angle)).normalize();
  sky.moonDirection.copy(SUN_DIRECTION).negate();
  sky.elevation = SUN_DIRECTION.y;
  sky.daylight = THREE.MathUtils.smoothstep(sky.elevation, -0.02, 0.12);
  sky.night = THREE.MathUtils.smoothstep(-sky.elevation, 0.02, 0.2);

  // Blend the two keys around the current sun height.
  const e = THREE.MathUtils.clamp(sky.elevation, keys[0].e, keys[keys.length - 1].e);
  let i = 0;
  while (i < keys.length - 2 && e > keys[i + 1].e) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const t = (e - a.e) / (b.e - a.e);
  for (const name of COLOR_KEYS) sky.colors[name].lerpColors(a.colors[name], b.colors[name], t);
  sky.hemi = THREE.MathUtils.lerp(a.hemi, b.hemi, t);
  sky.env = THREE.MathUtils.lerp(a.env, b.env, t);
}

/** Clock time for the debug panel, e.g. "17:40" (sunrise = 06:00). */
export function clockText() {
  const p = sky.phase;
  const hours = p < TIME.dayFraction ? 6 + (p / TIME.dayFraction) * 12 : 18 + ((p - TIME.dayFraction) / (1 - TIME.dayFraction)) * 12;
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours % 1) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

compute();
