// Sound and music, synthesized with the Web Audio API (no audio files).
// The AudioContext is created on the first click or key press (browser
// autoplay rules), so nothing is played or warned about before that.
// Signal chain: voices → sfx bus / music bus → master (volume setting) → speakers.
// Other modules request one-shot sounds with the `sound` event.

import { AUDIO, SETTINGS } from '../config.js';
import * as events from '../core/events.js';
import { createKit, RECIPES } from './sfx.js';
import * as music from './music.js';

let ctx = null;
let master = null;
let sfxBus = null;
let musicBus = null;
let noiseBuffer = null;
const listener = { x: 0, z: 0 };
const loops = new Map(); // name → GainNode of a looping noise layer
const stats = { played: 0, last: '' };

export function init() {
  const unlock = () => start();
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
  events.on(events.EVENTS.SOUND, ({ name, x, z, volume }) => play(name, { x, z, volume }));
}

/** Creates (or resumes) the audio context. Must run inside a user gesture. */
function start() {
  if (!ctx) {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    ctx = new Context();
    master = ctx.createGain();
    master.gain.value = SETTINGS.volume;
    master.connect(ctx.destination);
    sfxBus = ctx.createGain();
    sfxBus.gain.value = AUDIO.sfxVolume;
    sfxBus.connect(master);
    musicBus = ctx.createGain();
    musicBus.gain.value = AUDIO.musicVolume;
    musicBus.connect(master);

    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    music.init(ctx, musicBus, noiseBuffer);
  }
  if (ctx.state === 'suspended') ctx.resume();
}

export function isRunning() {
  return ctx !== null && ctx.state === 'running';
}

/** Master volume 0..1, applied at once. */
export function setVolume(volume) {
  SETTINGS.volume = Math.min(1, Math.max(0, volume));
  if (master) master.gain.setTargetAtTime(SETTINGS.volume, ctx.currentTime, 0.02);
}

/** Positional sounds get quieter with distance from this point (the hero). */
export function setListener(x, z) {
  listener.x = x;
  listener.z = z;
}

/**
 * Plays a one-shot effect.
 * @param {string} name a recipe in sfx.js
 * @param {{ x?: number, z?: number, volume?: number }} [options] x/z make it positional
 */
export function play(name, { x, z, volume = 1 } = {}) {
  const recipe = RECIPES[name];
  if (!recipe || !isRunning()) return;
  let level = volume;
  if (x !== undefined && z !== undefined) {
    const distance = Math.hypot(x - listener.x, z - listener.z);
    level *= Math.max(0, 1 - distance / AUDIO.hearingRange) ** 2;
  }
  if (level < 0.01) return;
  const out = ctx.createGain();
  out.gain.value = level;
  out.connect(sfxBus);
  const kit = createKit(ctx, noiseBuffer, out);
  recipe(kit);
  setTimeout(() => out.disconnect(), (kit.end - ctx.currentTime + 0.2) * 1000);
  stats.played++;
  stats.last = name;
}

/** Continuous layers ('fire', 'wind'): level 0 is silent. Changes are smoothed. */
export function setLoop(name, level) {
  if (!isRunning()) return;
  let gain = loops.get(name);
  if (!gain) {
    if (level <= 0) return;
    gain = createLoop(name);
    loops.set(name, gain);
  }
  gain.gain.setTargetAtTime(Math.max(0, level), ctx.currentTime, 0.08);
}

function createLoop(name) {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  gain.gain.value = 0;
  if (name === 'fire') {
    // Roaring hiss with a fast flicker.
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const flicker = ctx.createOscillator();
    const depth = ctx.createGain();
    flicker.frequency.value = 11;
    depth.gain.value = 350;
    flicker.connect(depth);
    depth.connect(filter.frequency);
    flicker.start();
  } else {
    // Wind: a soft low band.
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.5;
  }
  source.connect(filter);
  filter.connect(gain);
  gain.connect(sfxBus);
  source.start();
  return gain;
}

/**
 * Every frame: music scheduling and mood.
 * @param {{ mood: string, menu: boolean }} context menu lowers the music
 */
export function update({ mood, menu }) {
  if (!isRunning()) return;
  musicBus.gain.setTargetAtTime(AUDIO.musicVolume * (menu ? AUDIO.menuMusicLevel : 1), ctx.currentTime, 0.3);
  music.setMood(mood);
  music.update();
}

/** For tests and the debug panel. */
export function getStats() {
  return {
    state: ctx ? ctx.state : 'none',
    volume: SETTINGS.volume,
    mood: music.getMood(),
    loops: Object.fromEntries([...loops].map(([name, gain]) => [name, Math.round(gain.gain.value * 100) / 100])),
    ...stats,
  };
}
