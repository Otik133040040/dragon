// Phase 4 glue: NPCs and dialogue, quests, the quest HUD (tracker, compass,
// minimap, quest log) and saving. game.js calls init/update/updateView.

import { HERO, QUALITY, SETTINGS, SAVE, LOCATIONS } from './config.js';
import { STATES, getState, onEnter } from './core/state.js';
import * as input from './core/input.js';
import * as events from './core/events.js';
import * as save from './core/save.js';
import * as npc from './entities/npc.js';
import * as quests from './systems/quests.js';
import { getGold, setGold } from './systems/gold.js';
import { isDeepWater } from './world/terrain.js';
import * as colliders from './world/colliders.js';
import * as dungeonInterior from './world/dungeonInterior.js';
import * as dungeonGame from './dungeonGame.js';
import * as dialogue from './ui/dialogue.js';
import * as tracker from './ui/tracker.js';
import * as questlog from './ui/questlog.js';
import * as compass from './ui/compass.js';
import * as minimap from './ui/minimap.js';
import * as tutorial from './ui/tutorial.js';
import * as prompt from './ui/prompt.js';
import { notify } from './ui/notify.js';

let hero = null;
let boss = null;
let placeHero = null;
let setBossDefeated = null;
let autosaveTimer = 0;

/**
 * @param {THREE.Scene} scene
 * @param {{ hero: object, boss: object, placeHero: Function, setBossDefeated: Function }} game
 */
export function init(scene, game) {
  ({ hero, boss, placeHero, setBossDefeated } = game);
  npc.init(scene);
  quests.init();
  tracker.init();
  questlog.init();
  minimap.init();

  save.init({ collect, apply });
  events.on(events.EVENTS.QUEST_COMPLETED, () => save.save());
  onEnter(STATES.PAUSED, () => save.save());
  window.addEventListener('pagehide', () => save.save());
  if (save.load()) notify('Progres tersimpan dimuat', { duration: 3 });
  else applySettings(save.takeCarriedSettings());
}

function collect() {
  const alive = hero.alive;
  // Dead: back at the well. Inside the dungeon: just outside its door.
  const spot = !alive ? { x: LOCATIONS.spawn.x, z: LOCATIONS.spawn.z - 5 } : dungeonGame.isInside() ? dungeonGame.outsidePosition() : hero.position;
  return {
    version: SAVE.version,
    player: {
      x: spot.x,
      y: colliders.groundHeight(spot.x, spot.z),
      z: spot.z,
      hp: alive ? Math.round(hero.hp) : HERO.maxHp,
      gold: getGold(),
    },
    quests: quests.serialize(),
    bossDefeated: boss.defeated,
    dungeonChestOpened: dungeonInterior.isChestOpen(),
    tutorialStep: tutorial.getStep(),
    settings: { quality: QUALITY.current, mouseSensitivity: SETTINGS.mouseSensitivity, volume: SETTINGS.volume },
  };
}

function apply(data) {
  const { player, settings } = data;
  // Saved while flying over water: start on the village path instead.
  if (!isDeepWater(colliders.groundHeight(player.x, player.z))) placeHero(player.x, player.z);
  hero.hp = Math.min(HERO.maxHp, Math.max(1, player.hp));
  setGold(player.gold);
  tracker.renderGold();
  quests.restore(data.quests);
  if (data.bossDefeated) setBossDefeated();
  if (data.dungeonChestOpened === true) dungeonInterior.openChest(true);
  applySettings(settings);
  // Saves from before the tutorial existed belong to players who know the game.
  tutorial.setStep(Number.isFinite(data.tutorialStep) ? data.tutorialStep : tutorial.DONE);
}

function applySettings(settings) {
  if (!settings) return;
  const { min, max } = SETTINGS.sensitivityRange;
  if (settings.quality === 'low' || settings.quality === 'high') QUALITY.current = settings.quality;
  if (Number.isFinite(settings.mouseSensitivity)) SETTINGS.mouseSensitivity = Math.min(max, Math.max(min, settings.mouseSensitivity));
  if (Number.isFinite(settings.volume)) SETTINGS.volume = Math.min(1, Math.max(0, settings.volume));
}

/** World update (PLAYING, RIDING, DIALOG). */
export function update(dt) {
  const state = getState();
  npc.update(dt, hero.position);

  if (state === STATES.DIALOG) {
    dialogue.update();
  } else if (state === STATES.PLAYING && hero.alive && !hero.mounted) {
    const nearby = npc.findNearby(hero.position);
    if (nearby) {
      prompt.request(`Tekan E untuk bicara dengan ${nearby.name}`, 3);
      if (input.wasPressed('KeyE')) dialogue.open(nearby.id);
    }
  }
  if (input.wasPressed('KeyJ')) questlog.toggle();
  if (input.wasPressed('KeyM')) minimap.toggleSize();

  autosaveTimer += dt;
  if (autosaveTimer >= SAVE.autosaveInterval) {
    autosaveTimer = 0;
    save.save();
  }
}

/**
 * Every frame: compass and minimap.
 * @param {number} dt
 * @param {{ cameraYaw: number, dragon: object, enemies: object[] }} context
 */
export function updateView(dt, { cameraYaw, dragon, enemies }) {
  const quest = tracker.getTrackedQuest();
  const target = quest ? quest.marker : null;
  compass.update(cameraYaw, hero.position, target);
  minimap.update(dt, { hero, dragon, enemies, quest: target });
}
