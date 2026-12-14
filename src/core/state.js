// Game state machine (PRD section 6).

export const STATES = Object.freeze({
  CLICK_TO_PLAY: 'CLICK_TO_PLAY',
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  RIDING: 'RIDING',
  DIALOG: 'DIALOG',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER',
  VICTORY: 'VICTORY',
});

// States in which the world simulation runs.
const WORLD_ACTIVE = new Set([STATES.PLAYING, STATES.RIDING, STATES.DIALOG]);
// States in which the player controls the hero or the dragon.
const PLAYER_CONTROL = new Set([STATES.PLAYING, STATES.RIDING]);

let current = STATES.MENU;
let previous = null;
const listeners = new Set();

export function getState() {
  return current;
}

export function getPreviousState() {
  return previous;
}

export function is(state) {
  return current === state;
}

export function isWorldActive() {
  return WORLD_ACTIVE.has(current);
}

export function hasPlayerControl() {
  return PLAYER_CONTROL.has(current);
}

export function setState(next) {
  if (!(next in STATES)) {
    throw new Error(`Unknown state: ${next}`);
  }
  if (next === current) return;
  previous = current;
  current = next;
  for (const listener of listeners) listener(current, previous);
}

/** Calls fn(next, prev) on every state change. Returns an unsubscribe function. */
export function onStateChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Calls fn(prev) whenever the given state is entered. */
export function onEnter(state, fn) {
  return onStateChange((next, prev) => {
    if (next === state) fn(prev);
  });
}

/** Calls fn(next) whenever the given state is left. */
export function onExit(state, fn) {
  return onStateChange((next, prev) => {
    if (prev === state) fn(next);
  });
}
