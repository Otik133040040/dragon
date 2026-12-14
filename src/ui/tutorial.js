// Short step-by-step tutorial for a new game: move, jump, talk to a villager,
// summon and ride the dragon, attack. T skips it. The current step is saved,
// so a finished (or skipped) tutorial never comes back.

import { TUTORIAL } from '../config.js';
import { STATES, getState, onEnter } from '../core/state.js';
import * as input from '../core/input.js';
import * as events from '../core/events.js';
import { notify } from './notify.js';

const STEPS = [
  { text: 'Gerakkan hero dengan <b>W A S D</b>. Gerakkan mouse untuk melihat sekeliling.', done: (p) => p.walked >= TUTORIAL.moveDistance },
  { text: 'Tekan <b>Space</b> untuk melompat.', done: (p) => p.jumped },
  { text: 'Dekati warga desa, lalu tekan <b>E</b> untuk bicara.', done: (p) => p.talked },
  { text: 'Tekan <b>R</b> untuk memanggil naga, lalu <b>F</b> untuk naik.', done: (p) => p.rode },
  { text: '<b>Klik kiri</b> untuk menyerang. Di atas naga: menyembur api, <b>F</b> untuk mendarat.', done: (p) => p.attacked },
];

export const DONE = STEPS.length;

let step = 0;
let delay = 0; // short pause with a check mark before the next step
let lastX = null;
let lastZ = null;
const progress = { walked: 0, jumped: false, talked: false, rode: false, attacked: false };

const element = document.createElement('div');
element.className = 'tutorial';
element.hidden = true;
element.innerHTML = `
  <div class="tutorial-head"><span class="tutorial-title">Tutorial</span><span class="tutorial-count"></span></div>
  <p class="tutorial-text"></p>
  <p class="tutorial-skip">T: lewati tutorial</p>
`;
document.getElementById('hud').appendChild(element);
const countText = element.querySelector('.tutorial-count');
const stepText = element.querySelector('.tutorial-text');

export function init() {
  events.on(events.EVENTS.NPC_TALKED, () => {
    progress.talked = true;
  });
  onEnter(STATES.RIDING, () => {
    progress.rode = true;
  });
  render();
}

export function getStep() {
  return step;
}

export function setStep(value) {
  step = Math.max(0, Math.min(DONE, Math.floor(value)));
  delay = 0;
  render();
}

export function isActive() {
  return step < DONE;
}

/** World update: checks the current step. */
export function update(dt, hero) {
  if (step >= DONE) return;
  const state = getState();
  const onFoot = state === STATES.PLAYING;

  if (input.wasPressed('KeyT') && (onFoot || state === STATES.RIDING)) {
    setStep(DONE);
    notify('Tutorial dilewati');
    return;
  }

  // Progress for any step counts, so doing things early is fine.
  if (lastX !== null && onFoot) {
    const moved = Math.hypot(hero.position.x - lastX, hero.position.z - lastZ);
    if (moved < 2) progress.walked += moved; // ignore teleports
  }
  lastX = hero.position.x;
  lastZ = hero.position.z;
  if (onFoot && input.wasPressed('Space')) progress.jumped = true;
  if ((onFoot || state === STATES.RIDING) && input.wasMousePressed(0)) progress.attacked = true;

  if (delay > 0) {
    delay -= dt;
    if (delay <= 0) {
      step++;
      if (step >= DONE) notify('Tutorial selesai! Ikuti penanda quest di kompas.', { duration: 4 });
      render();
    }
    return;
  }
  if (STEPS[step].done(progress)) {
    delay = TUTORIAL.stepDelay;
    element.classList.add('complete');
  }
}

/** Every frame: visible only while playing and not finished. */
export function updateView() {
  const state = getState();
  element.hidden = step >= DONE || !(state === STATES.PLAYING || state === STATES.RIDING || state === STATES.DIALOG);
}

function render() {
  element.classList.remove('complete');
  if (step >= DONE) {
    element.hidden = true;
    return;
  }
  countText.textContent = `${step + 1}/${DONE}`;
  stepText.innerHTML = STEPS[step].text;
}
