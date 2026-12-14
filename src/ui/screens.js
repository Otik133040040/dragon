// Full-screen overlays. Phase 0: click to play and pause.
// Main menu, game over and victory screens are added in later phases.

import { STATES, getState, setState, onStateChange, onEnter, hasPlayerControl } from '../core/state.js';
import * as input from '../core/input.js';

// The state to return to after a pause (on foot or riding the dragon).
let resumeState = STATES.PLAYING;

const root = document.getElementById('screens');

const clickToPlay = createScreen(`
  <h1>Dragon Realm</h1>
  <p class="subtitle">Lembah Azura menanti</p>
  <p class="prompt">Klik untuk main</p>
  <p class="hint">WASD bergerak · Mouse melihat · Esc pause</p>
  <p class="error"></p>
`);

const paused = createScreen(`
  <h1>Jeda</h1>
  <p class="prompt">Klik untuk lanjut</p>
  <p class="error"></p>
`);

export function init() {
  clickToPlay.addEventListener('click', () => startPlaying(clickToPlay));
  paused.addEventListener('click', () => startPlaying(paused));

  // Losing pointer lock (Esc) while playing pauses the game.
  // DIALOG frees the cursor on purpose, so it is not paused.
  onEnter(STATES.PAUSED, (previous) => {
    resumeState = previous === STATES.RIDING ? STATES.RIDING : STATES.PLAYING;
  });

  document.addEventListener('pointerlockchange', () => {
    if (input.isPointerLocked()) {
      const state = getState();
      if (state === STATES.CLICK_TO_PLAY) setState(STATES.PLAYING);
      else if (state === STATES.PAUSED) setState(resumeState);
    } else if (hasPlayerControl()) {
      setState(STATES.PAUSED);
    }
  });

  // A hidden tab pauses the game.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && hasPlayerControl()) setState(STATES.PAUSED);
  });

  onStateChange(render);
  render(getState());
}

async function startPlaying(screen) {
  const error = screen.querySelector('.error');
  error.textContent = '';
  const locked = await input.requestPointerLock();
  if (!locked) {
    error.textContent = 'Browser belum mengizinkan. Tunggu sebentar lalu klik lagi.';
  }
  // Success is handled by the pointerlockchange listener.
}

function render(state) {
  clickToPlay.hidden = state !== STATES.CLICK_TO_PLAY;
  paused.hidden = state !== STATES.PAUSED;
}

function createScreen(html) {
  const element = document.createElement('div');
  element.className = 'screen';
  element.hidden = true;
  element.innerHTML = html;
  root.appendChild(element);
  return element;
}
