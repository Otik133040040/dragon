// Simple event bus (PRD section 6).
// Modules talk through events instead of importing each other directly,
// e.g. combat emits enemyKilled and quests listens for it.

export const EVENTS = Object.freeze({
  ENEMY_KILLED: 'enemyKilled', // { type: 'troll' | 'skeleton' | 'boss' }
  ITEM_COLLECTED: 'itemCollected', // { item: 'mushroom' }
  AREA_ENTERED: 'areaEntered', // { area: 'dungeonDoor' | 'castle' | ... }
  NPC_TALKED: 'npcTalked', // { npcId }
  GOLD_CHANGED: 'goldChanged', // { amount, total }
  PLAYER_DIED: 'playerDied', // {}
  PLAYER_RESPAWNED: 'playerRespawned', // {} — the respawn button was pressed
  QUEST_COMPLETED: 'questCompleted', // { questId }
  QUEST_UPDATED: 'questUpdated', // { questId } — accepted or progressed (for the HUD)
  SOUND: 'sound', // { name, x?, z?, volume? } — a one-shot sound effect (audio.js plays it)
});

const handlers = new Map();

/** Subscribe to an event. Returns an unsubscribe function. */
export function on(event, handler) {
  if (!handlers.has(event)) handlers.set(event, new Set());
  handlers.get(event).add(handler);
  return () => off(event, handler);
}

export function off(event, handler) {
  handlers.get(event)?.delete(handler);
}

/** Subscribe for a single call. */
export function once(event, handler) {
  const unsubscribe = on(event, (payload) => {
    unsubscribe();
    handler(payload);
  });
  return unsubscribe;
}

export function emit(event, payload = {}) {
  const set = handlers.get(event);
  if (!set) return;
  // Copy so handlers may unsubscribe while the event is being dispatched.
  for (const handler of [...set]) {
    try {
      handler(payload);
    } catch (error) {
      console.error(`Error in "${event}" handler:`, error);
    }
  }
}
