// Quest log panel (J): active quests with progress, then completed ones.
// It does not pause the game.

import * as events from '../core/events.js';
import * as quests from '../systems/quests.js';

const panel = document.createElement('div');
panel.className = 'quest-log';
panel.hidden = true;
document.getElementById('hud').appendChild(panel);

export function init() {
  events.on(events.EVENTS.QUEST_UPDATED, () => {
    if (!panel.hidden) render();
  });
}

export function isOpen() {
  return !panel.hidden;
}

export function toggle() {
  panel.hidden = !panel.hidden;
  if (!panel.hidden) render();
}

function section(title, list, describe) {
  const wrap = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = title;
  wrap.appendChild(heading);
  if (list.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = '—';
    wrap.appendChild(empty);
  }
  for (const quest of list) {
    const item = document.createElement('div');
    item.className = 'entry';
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = quest.title;
    const detail = document.createElement('div');
    detail.className = 'detail';
    detail.textContent = describe(quest);
    item.append(name, detail);
    wrap.appendChild(item);
  }
  panel.appendChild(wrap);
}

function render() {
  panel.innerHTML = '<h2>Catatan Quest <span>(J untuk menutup)</span></h2>';
  section('Aktif', quests.list('active'), (q) => `${q.summary} Progres: ${quests.getProgress(q.id)}/${q.goal}. Hadiah ${q.reward} gold.`);
  section('Tersedia', quests.list('available'), (q) => `Bicara dengan ${q.giverName ?? q.giver} di desa.`);
  section('Selesai', quests.list('completed'), (q) => `Hadiah ${q.reward} gold diterima.`);
}
