// Fade to black and back (dungeon door and stairs). Runs on game time, so it
// pauses with the game. onMiddle runs while the screen is fully black.

import { DUNGEON } from '../config.js';

const overlay = document.createElement('div');
overlay.className = 'fade';
document.getElementById('screens').appendChild(overlay);

let time = -1;
let onMiddle = null;

export function isActive() {
  return time >= 0;
}

export function run(callback) {
  if (isActive()) return;
  time = 0;
  onMiddle = callback;
}

export function update(dt) {
  if (time < 0) return;
  const half = DUNGEON.fadeTime;
  const before = time;
  time += dt;
  if (before < half && time >= half) {
    onMiddle?.();
    onMiddle = null;
  }
  const opacity = time < half ? time / half : 1 - (time - half) / half;
  overlay.style.opacity = Math.max(0, Math.min(1, opacity)).toFixed(3);
  if (time >= half * 2) {
    time = -1;
    overlay.style.opacity = '0';
  }
}
