// Compass strip at the top of the screen: cardinal directions and a marker
// for the tracked quest, placed by the camera's heading.

import { HUD } from '../config.js';
import { angleDiff } from '../core/math.js';

const strip = document.createElement('div');
strip.className = 'compass';
document.getElementById('hud').appendChild(strip);

// Bearings use the camera yaw convention: 0 = north (-Z), +π/2 = west.
const LABELS = [
  ['U', 0],
  ['TL', -Math.PI / 4],
  ['T', -Math.PI / 2],
  ['TG', (-3 * Math.PI) / 4],
  ['S', Math.PI],
  ['BD', (3 * Math.PI) / 4],
  ['B', Math.PI / 2],
  ['BL', Math.PI / 4],
];
const marks = LABELS.map(([text, bearing]) => {
  const el = document.createElement('span');
  el.className = text.length === 1 ? 'mark cardinal' : 'mark';
  el.textContent = text;
  strip.appendChild(el);
  return { el, bearing };
});
const questMarker = document.createElement('span');
questMarker.className = 'mark quest-marker';
questMarker.textContent = '◆';
strip.appendChild(questMarker);

function place(el, bearing, yaw) {
  const half = (HUD.compassFov * Math.PI) / 360;
  const offset = angleDiff(bearing, yaw); // positive = to the right (east when facing north)
  const visible = Math.abs(offset) < half;
  el.style.display = visible ? '' : 'none';
  if (visible) el.style.left = `${50 + (offset / half) * 50}%`;
}

/**
 * @param {number} yaw camera yaw
 * @param {{x:number,z:number}} from player position
 * @param {{x:number,z:number}|null} target tracked quest location
 */
export function update(yaw, from, target) {
  for (const mark of marks) place(mark.el, mark.bearing, yaw);
  if (target) {
    place(questMarker, Math.atan2(-(target.x - from.x), -(target.z - from.z)), yaw);
  } else {
    questMarker.style.display = 'none';
  }
}
