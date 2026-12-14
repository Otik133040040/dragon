// Settings panel shared by the main menu and the pause menu: master volume,
// mouse sensitivity and graphics quality. Changes apply at once and are
// saved when a slider is released or a button is pressed.

import { SETTINGS } from '../config.js';
import * as quality from '../core/quality.js';
import * as save from '../core/save.js';
import * as audio from '../systems/audio.js';

const panels = [];

export function createSettingsPanel() {
  const { min, max } = SETTINGS.sensitivityRange;
  const panel = document.createElement('div');
  panel.className = 'settings-panel';
  panel.innerHTML = `
    <label class="setting">
      <span>Volume</span>
      <input type="range" min="0" max="100" step="1" data-setting="volume" />
      <output data-output="volume"></output>
    </label>
    <label class="setting">
      <span>Sensitivitas mouse</span>
      <input type="range" min="${min}" max="${max}" step="0.05" data-setting="sensitivity" />
      <output data-output="sensitivity"></output>
    </label>
    <div class="quality-toggle">
      <span>Kualitas grafis</span>
      <button type="button" data-quality="high">Tinggi</button>
      <button type="button" data-quality="low">Rendah</button>
    </div>
  `;
  // Clicks inside the panel must not resume the game or reach the game input.
  for (const type of ['click', 'mousedown', 'mouseup']) panel.addEventListener(type, (event) => event.stopPropagation());

  const volume = panel.querySelector('[data-setting="volume"]');
  const sensitivity = panel.querySelector('[data-setting="sensitivity"]');
  volume.addEventListener('input', () => {
    audio.setVolume(Number(volume.value) / 100);
    renderAll();
  });
  sensitivity.addEventListener('input', () => {
    SETTINGS.mouseSensitivity = Number(sensitivity.value);
    renderAll();
  });
  for (const slider of [volume, sensitivity]) {
    slider.addEventListener('change', () => {
      save.save();
      audio.play('click');
    });
  }
  for (const button of panel.querySelectorAll('[data-quality]')) {
    button.addEventListener('click', () => {
      quality.set(button.dataset.quality);
      save.save();
      audio.play('click');
      renderAll();
    });
  }

  panels.push(panel);
  render(panel);
  return panel;
}

/** Redraws every panel from the current settings (e.g. after a save was loaded). */
export function renderAll() {
  for (const panel of panels) render(panel);
}

function render(panel) {
  const volume = panel.querySelector('[data-setting="volume"]');
  const sensitivity = panel.querySelector('[data-setting="sensitivity"]');
  volume.value = String(Math.round(SETTINGS.volume * 100));
  sensitivity.value = String(SETTINGS.mouseSensitivity);
  panel.querySelector('[data-output="volume"]').textContent = `${Math.round(SETTINGS.volume * 100)}%`;
  panel.querySelector('[data-output="sensitivity"]').textContent = `${SETTINGS.mouseSensitivity.toFixed(2)}×`;
  for (const button of panel.querySelectorAll('[data-quality]')) {
    button.classList.toggle('active', button.dataset.quality === quality.get());
  }
}
