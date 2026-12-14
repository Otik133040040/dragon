// Dungeon gameplay: going in through the cliff door and back up the stairs
// (with a fade), the skeletons inside, and the one-time gold chest.

import { DUNGEON, LOCATIONS } from './config.js';
import { STATES, getState } from './core/state.js';
import * as input from './core/input.js';
import * as cameraRig from './core/camera.js';
import * as save from './core/save.js';
import * as events from './core/events.js';
import * as colliders from './world/colliders.js';
import * as interior from './world/dungeonInterior.js';
import * as enemyModule from './entities/enemy.js';
import { dropGold } from './entities/loot.js';
import * as particles from './systems/particles.js';
import * as fade from './ui/fade.js';
import * as prompt from './ui/prompt.js';
import { notify } from './ui/notify.js';

const door = LOCATIONS.dungeonDoor;
let hero = null;
let placeHero = null;

/** @param {{ hero: object, placeHero: (x: number, z: number, facing: number) => void }} game */
export function init(game) {
  ({ hero, placeHero } = game);
  enemyModule.spawnAt('skeleton', interior.getLayout().skeletons);
}

export function isInside() {
  return colliders.isUnderground(hero.position.x, hero.position.z);
}

/** Where to put the hero when a save is made inside (just outside the door). */
export function outsidePosition() {
  return { x: door.x, z: door.z + 4 };
}

export function enter() {
  events.emit(events.EVENTS.SOUND, { name: 'door' });
  fade.run(() => {
    const { entrance } = interior.getLayout();
    placeHero(entrance.x, entrance.z - 1, 0);
    cameraRig.setYaw(0);
    notify('Dungeon di bawah tebing', { duration: 3 });
  });
}

export function leave() {
  events.emit(events.EVENTS.SOUND, { name: 'door' });
  fade.run(() => {
    const out = outsidePosition();
    placeHero(out.x, out.z, Math.PI);
    cameraRig.setYaw(Math.PI);
  });
}

function openChest() {
  interior.openChest();
  events.emit(events.EVENTS.SOUND, { name: 'chest' });
  const { chest } = interior.getLayout();
  const coins = DUNGEON.chestCoins;
  for (let i = 0; i < coins; i++) {
    const angle = Math.PI * (0.25 + (0.5 * i) / Math.max(1, coins - 1)); // fan out toward the room (south)
    dropGold(chest.x + Math.cos(angle) * 1.6, chest.z + Math.sin(angle) * 1.6, DUNGEON.chestGold / coins);
  }
  particles.burst('gold', { x: chest.x, y: chest.y + 1, z: chest.z }, 30, 4);
  notify(`Peti harta! ${DUNGEON.chestGold} gold berhamburan.`, { type: 'success', duration: 3 });
  save.save();
}

/** Runs in the world update. */
export function update(dt) {
  fade.update(dt);
  if (getState() !== STATES.PLAYING || !hero.alive || hero.mounted || fade.isActive()) return;
  const { x, z } = hero.position;

  if (!isInside()) {
    if (Math.hypot(x - door.x, z - door.z) < DUNGEON.interactDistance + 1) {
      prompt.request('Tekan E untuk masuk dungeon', 4);
      if (input.wasPressed('KeyE')) enter();
    }
    return;
  }

  const { entrance, chest } = interior.getLayout();
  if (Math.hypot(x - entrance.x, z - entrance.z) < DUNGEON.interactDistance) {
    prompt.request('Tekan E untuk naik keluar', 4);
    if (input.wasPressed('KeyE')) leave();
  } else if (!interior.isChestOpen() && Math.hypot(x - chest.x, z - chest.z) < DUNGEON.interactDistance) {
    prompt.request('Tekan E untuk membuka peti', 4);
    if (input.wasPressed('KeyE')) openChest();
  }
}
