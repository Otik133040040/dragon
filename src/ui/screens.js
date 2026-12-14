// Full-screen overlays: main menu, pause, game over and victory.
// The game starts in the main menu (state MENU) with the world behind it.

import { STATES, getState, setState, onStateChange, onEnter, hasPlayerControl } from '../core/state.js';
import * as input from '../core/input.js';
import * as events from '../core/events.js';
import * as audio from '../systems/audio.js';
import * as menu from './menu.js';
import { createSettingsPanel, renderAll } from './settings.js';

// The state to return to after a pause or the main menu (on foot or riding the dragon).
let resumeState = STATES.PLAYING;

const root = document.getElementById('screens');

const paused = createScreen(`
  <h1>Jeda</h1>
  <div class="pause-buttons">
    <button type="button" class="menu-button primary" data-action="resume">Lanjutkan</button>
    <button type="button" class="menu-button" data-action="menu">Menu utama</button>
  </div>
  <div class="settings-slot"></div>
  <p class="hint">Klik di mana saja untuk lanjut</p>
  <p class="error"></p>
`, 'pause-screen');
paused.querySelector('.settings-slot').appendChild(createSettingsPanel());

const gameOver = createScreen(`
  <h1>Kamu gugur</h1>
  <p class="subtitle">Bangkit lagi di sumur desa. Kamu kehilangan 10% gold.</p>
  <p class="prompt">Klik untuk bangkit</p>
  <p class="error"></p>
`, 'game-over');

const victory = createScreen(`
  <h1>Varkhul telah runtuh!</h1>
  <p class="subtitle">Lembah Azura aman kembali. Terima kasih, pahlawan.</p>
  <p class="prompt">Klik untuk lanjut menjelajah</p>
  <p class="error"></p>
`, 'victory');

// The respawn event is sent once per death, even if pointer lock needs a second click.
let respawnSent = false;

export function init() {
  menu.init(root, startPlaying);
  renderAll(); // the pause panel was built before the save (and its settings) loaded

  // Pause: "Main menu" goes back to the menu; anything else outside the settings resumes.
  paused.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action) audio.play('click');
    if (action === 'menu') setState(STATES.MENU);
    else startPlaying(paused);
  });
  onEnter(STATES.PAUSED, renderAll);

  gameOver.addEventListener('click', () => {
    respawn();
    startPlaying(gameOver);
  });
  victory.addEventListener('click', () => startPlaying(victory));

  // The cursor is freed on the game over and victory screens.
  onEnter(STATES.GAME_OVER, () => {
    respawnSent = false;
    input.exitPointerLock();
  });
  onEnter(STATES.VICTORY, () => input.exitPointerLock());
  onEnter(STATES.MENU, () => input.exitPointerLock());

  // Losing pointer lock (Esc) while playing pauses the game.
  // DIALOG frees the cursor on purpose, so it is not paused.
  onEnter(STATES.PAUSED, (previous) => {
    resumeState = previous === STATES.RIDING ? STATES.RIDING : STATES.PLAYING;
  });

  document.addEventListener('pointerlockchange', () => {
    if (input.isPointerLocked()) {
      const state = getState();
      if (state === STATES.CLICK_TO_PLAY || state === STATES.VICTORY) setState(STATES.PLAYING);
      else if (state === STATES.GAME_OVER && respawnSent) setState(STATES.PLAYING);
      else if (state === STATES.PAUSED || state === STATES.MENU) setState(resumeState);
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

/** Sends the respawn event (the game moves the hero to the well). */
export function respawn() {
  if (respawnSent || getState() !== STATES.GAME_OVER) return;
  respawnSent = true;
  events.emit(events.EVENTS.PLAYER_RESPAWNED, {});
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
  menu.setVisible(state === STATES.MENU || state === STATES.CLICK_TO_PLAY);
  paused.hidden = state !== STATES.PAUSED;
  gameOver.hidden = state !== STATES.GAME_OVER;
  victory.hidden = state !== STATES.VICTORY;
}

function createScreen(html, extraClass = '') {
  const element = document.createElement('div');
  element.className = `screen ${extraClass}`.trim();
  element.hidden = true;
  element.innerHTML = html;
  root.appendChild(element);
  return element;
}
