// NPC dialogue box (E). Opens the DIALOG state with a free cursor, emits
// npcTalked, and offers the NPC's quest (accept / later).

import { NPCS } from '../config.js';
import { STATES, getState, setState } from '../core/state.js';
import * as events from '../core/events.js';
import * as input from '../core/input.js';
import * as quests from '../systems/quests.js';

const IDLE_LINES = {
  maren: 'Lembah ini dulu damai. Semoga tetap begitu.',
  sari: 'Hati-hati di luar sana. Ambil napas, minum air.',
  bram: 'Pedangmu tumpul? Bilang saja kalau butuh apa-apa.',
  lina: 'Aku sudah menjelajah hampir seluruh lembah ini!',
  doran: 'Penjaga desa siap. Tapi kastil itu... di luar kemampuan kami.',
  tomas: 'Jembatan ini aman selama aku berjaga.',
};

const box = document.createElement('div');
box.className = 'dialogue';
box.hidden = true;
box.innerHTML = `
  <div class="speaker"></div>
  <div class="title"></div>
  <p class="text"></p>
  <div class="choices"></div>
`;
document.getElementById('screens').appendChild(box);
const speaker = box.querySelector('.speaker');
const titleLine = box.querySelector('.title');
const textLine = box.querySelector('.text');
const choices = box.querySelector('.choices');

let openNpc = null;

export function isOpen() {
  return openNpc !== null;
}

/** Opens the dialogue with an NPC. */
export function open(npcId) {
  const people = NPCS.people[npcId];
  if (!people || getState() !== STATES.PLAYING) return;
  openNpc = npcId;

  // A quest that is delivered by talking to this NPC (the letter to Tomas).
  const delivering = quests.QUESTS.find((q) => q.target === npcId && quests.getStatus(q.id) === 'active');
  events.emit(events.EVENTS.NPC_TALKED, { npcId });

  setState(STATES.DIALOG);
  input.exitPointerLock();
  speaker.textContent = people.name;
  titleLine.textContent = '';
  choices.innerHTML = '';

  if (delivering && quests.getStatus(delivering.id) === 'completed') {
    show(delivering.delivered, [['Sama-sama', close]]);
    return;
  }
  const quest = quests.questFor(npcId);
  const status = quest ? quests.getStatus(quest.id) : null;
  if (status === 'available') {
    titleLine.textContent = `Quest: ${quest.title} (+${quest.reward} gold)`;
    show(quest.offer, [
      ['Terima', () => {
        quests.accept(quest.id);
        close();
      }],
      ['Nanti saja', close],
    ]);
  } else if (status === 'active') {
    titleLine.textContent = `${quest.title}: ${quests.getProgress(quest.id)}/${quest.goal}`;
    show(quest.reminder, [['Baik', close]]);
  } else if (status === 'completed') {
    show(quest.thanks, [['Sampai jumpa', close]]);
  } else {
    show(IDLE_LINES[npcId] ?? 'Halo, pengembara.', [['Sampai jumpa', close]]);
  }
}

function show(text, options) {
  textLine.textContent = text;
  options.forEach(([label, action], index) => {
    const button = document.createElement('button');
    button.textContent = `${index + 1}. ${label}`;
    button.addEventListener('click', action);
    choices.appendChild(button);
  });
  box.hidden = false;
}

/** Closes the box and returns to play (pointer lock needs the click or key press). */
export async function close() {
  if (!openNpc) return;
  openNpc = null;
  box.hidden = true;
  setState(STATES.PLAYING);
  const locked = await input.requestPointerLock();
  // Without pointer lock the pause screen asks for one more click.
  if (!locked && getState() === STATES.PLAYING) setState(STATES.PAUSED);
}

/** Keyboard: 1/2 pick a choice, Esc or E closes. Called while in DIALOG. */
export function update() {
  if (!openNpc) return;
  const buttons = choices.querySelectorAll('button');
  if (input.wasPressed('Digit1')) buttons[0]?.click();
  else if (input.wasPressed('Digit2')) buttons[1]?.click();
  else if (input.wasPressed('Escape') || input.wasPressed('KeyE')) close();
}
