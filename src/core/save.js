// Save and load in localStorage (PRD 8.5). The game supplies collect() and
// apply(); this module only handles storage, the version and validation.
// A missing, outdated or broken save is ignored silently and the game starts fresh.

import { SAVE } from '../config.js';

let collect = () => null;
let apply = () => {};
let enabled = true;

/** @param {{ collect: () => object, apply: (data: object) => void }} providers */
export function init(providers) {
  collect = providers.collect;
  apply = providers.apply;
}

const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** True if `data` matches the version-1 schema. */
export function isValid(data) {
  if (!isObject(data) || data.version !== SAVE.version) return false;
  const { player, quests, bossDefeated, settings } = data;
  if (!isObject(player) || !['x', 'y', 'z', 'hp', 'gold'].every((k) => isNumber(player[k]))) return false;
  if (!isObject(quests)) return false;
  for (const entry of Object.values(quests)) {
    if (!isObject(entry) || typeof entry.status !== 'string' || !isNumber(entry.progress)) return false;
  }
  if (typeof bossDefeated !== 'boolean') return false;
  if (settings !== undefined && !isObject(settings)) return false;
  if (data.dungeonChestOpened !== undefined && typeof data.dungeonChestOpened !== 'boolean') return false;
  if (data.tutorialStep !== undefined && !isNumber(data.tutorialStep)) return false;
  return true;
}

/** Reads and validates the save. Returns the data or null. */
export function read() {
  try {
    const raw = localStorage.getItem(SAVE.key);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return isValid(data) ? data : null;
  } catch {
    return null; // broken JSON or storage blocked
  }
}

/** Loads the save into the game. Returns true if a save was applied. */
export function load() {
  const data = read();
  if (!data) return false;
  apply(data);
  return true;
}

/** True if a valid save exists (for the main menu's Continue button). */
export function exists() {
  return read() !== null;
}

const CARRY_KEY = 'dragonRealm.carrySettings';

/**
 * New game: deletes the save and stops saving until the page reloads (so the
 * pagehide autosave cannot bring it back). The settings are carried over the
 * reload in sessionStorage.
 */
export function startNewGame(settings) {
  clear();
  enabled = false;
  try {
    sessionStorage.setItem(CARRY_KEY, JSON.stringify(settings));
  } catch {
    // ignore: the new game just starts with default settings
  }
}

/** Settings carried over a new-game reload, or null. Reads them only once. */
export function takeCarriedSettings() {
  try {
    const raw = sessionStorage.getItem(CARRY_KEY);
    sessionStorage.removeItem(CARRY_KEY);
    const settings = raw ? JSON.parse(raw) : null;
    return isObject(settings) ? settings : null;
  } catch {
    return null;
  }
}

export function save() {
  if (!enabled) return false;
  const data = collect();
  if (!data) return false;
  try {
    localStorage.setItem(SAVE.key, JSON.stringify({ ...data, version: SAVE.version }));
    return true;
  } catch {
    return false; // storage full or blocked: keep playing without saving
  }
}

export function clear() {
  try {
    localStorage.removeItem(SAVE.key);
  } catch {
    // ignore
  }
}
