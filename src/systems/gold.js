// The player's gold. Changes are announced with the goldChanged event.

import { DEATH } from '../config.js';
import * as events from '../core/events.js';

let total = 0;

export function getGold() {
  return total;
}

/** Sets the total without an event (used when loading a save). */
export function setGold(amount) {
  total = Math.max(0, Math.floor(amount));
}

export function addGold(amount) {
  if (amount === 0) return;
  total = Math.max(0, total + amount);
  events.emit(events.EVENTS.GOLD_CHANGED, { amount, total });
}

/** Removes the death penalty (10%) and returns how much was lost. */
export function applyDeathPenalty() {
  const lost = Math.floor(total * DEATH.goldPenalty);
  if (lost > 0) addGold(-lost);
  return lost;
}
