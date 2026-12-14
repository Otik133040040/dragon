// Full-screen overlays: click to play, pause, game over and victory.
// The main menu is added in Phase 6.

import { STATES, getState, setState, onStateChange, onEnter, hasPlayerControl } from '../core/state.js';
import * as input from '../core/input.js';
import * as events from '../core/events.js';
import * as quality from '../core/quality.js';
import * as save from '../core/save.js';

// The state to return to after a pause (on foot or riding the dragon).
let resumeState = STATES.PLAYING;

const root = document.getElementById('screens');

const clickToPlay = createScreen(`
  <h1>Dragon Realm</h1>
  <p class="subtitle">Lembah Azura menanti</p>
  <p class="prompt">Klik untuk main</p>
  <p class="hint">WASD bergerak · Klik kiri pedang · Klik kanan block · Q roll · E bicara · F naga · R panggil naga<br>J catatan quest · M peta · Esc pause</p>
  <p class="error"></p>
`);

const paused = createScreen(`
  <h1>Jeda</h1>
  <p class="prompt">Klik untuk lanjut</p>
  <div class="quality-toggle">
    <span>Kualitas grafis</span>
    <button type="button" data-quality="high">Tinggi</button>
    <button type="button" data-quality="low">Rendah</button>
  </div>
  <p class="error"></p>
`);
const qualityButtons = paused.querySelectorAll('[data-quality]');

function renderQuality() {
  for (const button of qualityButtons) button.classList.toggle('active', button.dataset.quality === quality.get());
}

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
  clickToPlay.addEventListener('click', () => startPlaying(clickToPlay));
  paused.addEventListener('click', () => startPlaying(paused));
  // Quality buttons apply at once and do not resume the game.
  for (const button of qualityButtons) {
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      quality.set(button.dataset.quality);
      save.save();
      renderQuality();
    });
  }
  onEnter(STATES.PAUSED, renderQuality);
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
  clickToPlay.hidden = state !== STATES.CLICK_TO_PLAY;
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
