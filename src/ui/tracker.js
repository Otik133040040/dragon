// Top-left quest tracker and the top-right gold counter. Both redraw only
// when a quest or gold event arrives.

import * as events from '../core/events.js';
import * as quests from '../systems/quests.js';
import { getGold } from '../systems/gold.js';

const hud = document.getElementById('hud');

const tracker = document.createElement('div');
tracker.className = 'quest-tracker';
hud.appendChild(tracker);

const goldBox = document.createElement('div');
goldBox.className = 'gold';
goldBox.innerHTML = '<span class="coin"></span><span class="amount">0</span>';
hud.appendChild(goldBox);
const goldAmount = goldBox.querySelector('.amount');

let trackedId = null;

/** The quest shown on the compass and the minimap: the last one touched. */
export function getTrackedQuest() {
  if (trackedId && quests.getStatus(trackedId) === 'active') return quests.getQuest(trackedId);
  return quests.list('active')[0] ?? null;
}

export function init() {
  events.on(events.EVENTS.QUEST_UPDATED, ({ questId }) => {
    if (questId && quests.getStatus(questId) === 'active') trackedId = questId;
    renderQuests();
  });
  events.on(events.EVENTS.GOLD_CHANGED, renderGold);
  renderQuests();
  renderGold();
}

export function renderGold() {
  goldAmount.textContent = getGold();
  goldBox.classList.remove('bump');
  void goldBox.offsetWidth; // restart the bump animation
  goldBox.classList.add('bump');
}

function renderQuests() {
  const active = quests.list('active');
  const tracked = getTrackedQuest();
  if (active.length === 0) {
    const available = quests.list('available').length;
    tracker.innerHTML = `<div class="heading">Quest</div><div class="empty">${
      available ? 'Bicaralah dengan warga desa (E) untuk mendapat quest.' : 'Tidak ada quest aktif.'
    }</div>`;
    return;
  }
  tracker.innerHTML = '<div class="heading">Quest</div>';
  for (const quest of active) {
    const progress = quests.getProgress(quest.id);
    const item = document.createElement('div');
    item.className = `quest${quest === tracked ? ' tracked' : ''}`;
    item.innerHTML = `<div class="name"></div><div class="detail"></div>
      <div class="progress"><span style="width:${(progress / quest.goal) * 100}%"></span></div>`;
    item.querySelector('.name').textContent = quest.title;
    item.querySelector('.detail').textContent = `${quest.summary} ${progress}/${quest.goal}`;
    tracker.appendChild(item);
  }
}
