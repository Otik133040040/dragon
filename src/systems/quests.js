// Quests (PRD Phase 4). QUESTS is a plain array: add a new entry to add a quest.
// Progress comes only from the event bus; this module never calls combat,
// the world or the NPCs directly.
//
// Status: locked (a required quest is unfinished) → available (the giver
// offers it) → active (accepted) → completed. Matching events also count
// before the quest is accepted (unless onlyWhileActive), so it completes as
// soon as it is accepted.

import { LOCATIONS, NPCS, QUEST_BALANCE } from '../config.js';
import * as events from '../core/events.js';
import { addGold } from './gold.js';
import { notify } from '../ui/notify.js';

const { EVENTS } = events;

export const QUESTS = [
  {
    id: 'mushrooms',
    title: 'Jamur untuk ramuan',
    giver: 'sari',
    summary: 'Kumpulkan jamur di hutan jamur barat daya.',
    offer: 'Persediaan ramuanku habis. Bisakah kamu memetik 5 jamur di hutan jamur, di barat daya desa?',
    reminder: 'Jamurnya tumbuh di hutan sebelah barat daya, dekat danau.',
    thanks: 'Ramuan ini akan menyembuhkan banyak orang. Terima kasih!',
    event: EVENTS.ITEM_COLLECTED,
    matches: (e) => e.item === 'mushroom',
    unit: 'jamur',
    marker: LOCATIONS.mushroomForest,
  },
  {
    id: 'trolls',
    title: 'Pemburu troll',
    giver: 'bram',
    summary: 'Kalahkan troll di hutan timur, seberang sungai.',
    offer: 'Troll dari hutan timur merusak gerobak kami. Kalahkan 3 troll, dan aku akan membayarmu.',
    reminder: 'Hutan troll ada di timur, menyeberang lewat jembatan batu.',
    thanks: 'Jalan dagang aman lagi. Ini upahmu, pejuang.',
    event: EVENTS.ENEMY_KILLED,
    matches: (e) => e.type === 'troll',
    unit: 'troll',
    marker: LOCATIONS.trollForest,
  },
  {
    id: 'letter',
    title: 'Surat untuk Tomas',
    giver: 'maren',
    target: 'tomas',
    summary: 'Antar surat Tetua Maren ke Tomas, penjaga jembatan.',
    offer: 'Tolong antarkan surat ini ke Tomas, penjaga jembatan batu di utara. Ini tentang kastil di bukit.',
    reminder: 'Tomas berjaga di ujung selatan jembatan batu.',
    thanks: 'Tomas sudah menerima suratku? Bagus. Kegelapan di kastil makin dekat...',
    delivered: 'Surat dari Tetua Maren? Jadi benar... ada yang bangun di kastil. Terima kasih sudah datang jauh-jauh.',
    event: EVENTS.NPC_TALKED,
    matches: (e) => e.npcId === 'tomas',
    onlyWhileActive: true, // the letter must be received first
    unit: 'surat',
    marker: LOCATIONS.bridge,
  },
  {
    id: 'dungeon',
    title: 'Pintu di tebing',
    giver: 'lina',
    requires: ['letter'],
    summary: 'Temukan pintu dungeon di tebing barat laut.',
    offer: 'Aku melihat cahaya aneh di tebing barat laut. Ada pintu tua di sana. Maukah kamu memeriksanya?',
    reminder: 'Pintunya di sisi tebing, jauh di barat laut. Hati-hati, ada skeleton!',
    thanks: 'Jadi pintu itu benar-benar ada! Aku akan menandainya di peta.',
    event: EVENTS.AREA_ENTERED,
    matches: (e) => e.area === 'dungeonDoor',
    unit: 'pintu',
    marker: LOCATIONS.dungeonDoor,
  },
  {
    id: 'boss',
    title: 'Ksatria batu',
    giver: 'doran',
    requires: ['dungeon'],
    summary: 'Kalahkan Varkhul di halaman kastil di atas bukit.',
    offer: 'Varkhul, ksatria batu, telah bangkit di kastil. Hanya pahlawan sejati yang bisa menghentikannya. Kamukah orangnya?',
    reminder: 'Kastil ada di bukit tertinggi, timur laut. Masuk lewat gerbang selatan.',
    thanks: 'Kamu mengalahkan Varkhul! Lembah Azura berutang padamu.',
    event: EVENTS.ENEMY_KILLED,
    matches: (e) => e.type === 'boss',
    unit: 'Varkhul',
    marker: LOCATIONS.castle,
  },
];

const state = new Map(); // id → { status, progress }

export function init() {
  for (const quest of QUESTS) {
    quest.goal = QUEST_BALANCE[quest.id].target;
    quest.reward = QUEST_BALANCE[quest.id].reward;
    quest.giverName = NPCS.people[quest.giver]?.name ?? quest.giver;
    state.set(quest.id, { status: 'locked', progress: 0 });
  }
  unlock();
  const eventNames = new Set(QUESTS.map((q) => q.event));
  for (const name of eventNames) events.on(name, (payload) => onEvent(name, payload));
}

export function getQuest(id) {
  return QUESTS.find((q) => q.id === id);
}

export function getStatus(id) {
  return state.get(id).status;
}

export function getProgress(id) {
  return state.get(id).progress;
}

export function list(status) {
  return QUESTS.filter((q) => state.get(q.id).status === status);
}

/** The quest an NPC should talk about: offered, active, or just finished. */
export function questFor(npcId) {
  const order = ['available', 'active', 'completed'];
  for (const status of order) {
    const quest = QUESTS.find((q) => q.giver === npcId && state.get(q.id).status === status);
    if (quest) return quest;
  }
  return null;
}

export function accept(id) {
  const entry = state.get(id);
  if (entry.status !== 'available') return false;
  entry.status = 'active';
  notify(`Quest baru: ${getQuest(id).title}`, { type: 'success', duration: 3 });
  events.emit(EVENTS.QUEST_UPDATED, { questId: id });
  checkComplete(getQuest(id));
  return true;
}

function onEvent(name, payload) {
  for (const quest of QUESTS) {
    const entry = state.get(quest.id);
    if (quest.event !== name || entry.status === 'completed' || !quest.matches(payload)) continue;
    if (entry.progress >= quest.goal || (quest.onlyWhileActive && entry.status !== 'active')) continue;
    entry.progress += 1;
    if (entry.status === 'active') {
      if (entry.progress < quest.goal) notify(`${quest.title}: ${entry.progress}/${quest.goal} ${quest.unit}`);
      events.emit(EVENTS.QUEST_UPDATED, { questId: quest.id });
      checkComplete(quest);
    }
  }
}

function checkComplete(quest) {
  const entry = state.get(quest.id);
  if (entry.status !== 'active' || entry.progress < quest.goal) return;
  entry.status = 'completed';
  notify(`Quest selesai: ${quest.title} (+${quest.reward} gold)`, { type: 'success', duration: 3.5 });
  addGold(quest.reward);
  unlock();
  events.emit(EVENTS.QUEST_COMPLETED, { questId: quest.id });
  events.emit(EVENTS.QUEST_UPDATED, { questId: quest.id });
}

/** Locked quests whose requirements are all completed become available. */
function unlock() {
  for (const quest of QUESTS) {
    const entry = state.get(quest.id);
    if (entry.status !== 'locked') continue;
    if ((quest.requires ?? []).every((id) => state.get(id).status === 'completed')) entry.status = 'available';
  }
}

/** Save data: { [id]: { status, progress } } */
export function serialize() {
  const data = {};
  for (const [id, entry] of state) data[id] = { status: entry.status, progress: entry.progress };
  return data;
}

export function restore(data) {
  for (const quest of QUESTS) {
    const saved = data?.[quest.id];
    if (!saved) continue;
    const entry = state.get(quest.id);
    if (['locked', 'available', 'active', 'completed'].includes(saved.status)) entry.status = saved.status;
    entry.progress = Math.max(0, Math.min(quest.goal, Math.floor(Number(saved.progress) || 0)));
  }
  unlock();
  events.emit(EVENTS.QUEST_UPDATED, { questId: null });
}
