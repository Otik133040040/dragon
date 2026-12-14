// Main menu (state MENU): continue, new game and settings, with the world
// rendering behind it. A new game over an existing save asks first, then
// clears the save and reloads the page so every system starts fresh.

import { QUALITY, SETTINGS } from '../config.js';
import * as save from '../core/save.js';
import * as audio from '../systems/audio.js';
import { createSettingsPanel, renderAll } from './settings.js';

let element = null;
let mainView = null;
let settingsView = null;
let confirmView = null;

/**
 * @param {HTMLElement} root the #screens container
 * @param {(screen: HTMLElement) => void} startPlaying requests pointer lock and starts
 */
export function init(root, startPlaying) {
  element = document.createElement('div');
  element.className = 'screen main-menu';
  element.hidden = true;
  element.innerHTML = `
    <h1>Dragon Realm</h1>
    <p class="subtitle">Lembah Azura menanti</p>
    <div class="menu-view" data-view="main">
      <button type="button" class="menu-button primary" data-action="continue">Lanjutkan</button>
      <button type="button" class="menu-button" data-action="new">Permainan baru</button>
      <button type="button" class="menu-button" data-action="settings">Pengaturan</button>
    </div>
    <div class="menu-view" data-view="settings" hidden>
      <div class="settings-slot"></div>
      <button type="button" class="menu-button" data-action="back">Kembali</button>
    </div>
    <div class="menu-view" data-view="confirm" hidden>
      <p class="subtitle">Mulai dari awal? Progres yang tersimpan akan dihapus.</p>
      <button type="button" class="menu-button primary" data-action="confirm-new">Ya, mulai baru</button>
      <button type="button" class="menu-button" data-action="back">Batal</button>
    </div>
    <p class="hint">WASD bergerak · Klik kiri pedang · Klik kanan block · Q roll · E bicara · F naga · R panggil naga<br>J catatan quest · M peta · Esc pause</p>
    <p class="error"></p>
  `;
  element.classList.add('menu-screen');
  root.appendChild(element);
  mainView = element.querySelector('[data-view="main"]');
  settingsView = element.querySelector('[data-view="settings"]');
  confirmView = element.querySelector('[data-view="confirm"]');
  element.querySelector('.settings-slot').appendChild(createSettingsPanel());

  const actions = {
    continue: () => startPlaying(element),
    new: () => {
      // Nothing saved yet: this page already is a fresh game.
      if (!save.exists()) startPlaying(element);
      else show(confirmView);
    },
    'confirm-new': () => {
      const { mouseSensitivity, volume } = SETTINGS;
      save.startNewGame({ quality: QUALITY.current, mouseSensitivity, volume });
      window.location.reload();
    },
    settings: () => {
      renderAll();
      show(settingsView);
    },
    back: () => show(mainView),
  };
  element.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    audio.play('click');
    actions[button.dataset.action]();
  });
}

/** Shows or hides the menu; on showing, the buttons match whether a save exists. */
export function setVisible(visible) {
  const wasHidden = element.hidden;
  element.hidden = !visible;
  if (!visible || !wasHidden) return;
  show(mainView);
  const hasSave = save.exists();
  const continueButton = element.querySelector('[data-action="continue"]');
  const newButton = element.querySelector('[data-action="new"]');
  continueButton.hidden = !hasSave;
  newButton.textContent = hasSave ? 'Permainan baru' : 'Mulai petualangan';
  newButton.classList.toggle('primary', !hasSave);
  element.querySelector('.error').textContent = '';
}

function show(view) {
  for (const v of [mainView, settingsView, confirmView]) v.hidden = v !== view;
}
