// Procedural background music: a 16-step sequencer with a pad chord, bass,
// a wandering melody and (for the boss fight) drums. Four moods: explore,
// night, dungeon and boss. Switching mood fades out, swaps the pattern and
// fades back in. Notes are scheduled slightly ahead on the audio clock.

import { AUDIO } from '../config.js';

const midi = (note) => 440 * 2 ** ((note - 69) / 12);

// chords: [root offset, intervals] per bar; scale: melody notes (semitones from the root).
const MOODS = {
  explore: {
    root: 57, // A3, A major pentatonic
    chords: [[0, [0, 4, 7]], [5, [0, 4, 7]], [-3, [0, 3, 7]], [7, [0, 4, 7]]],
    scale: [0, 2, 4, 7, 9, 12, 14, 16, 19],
    padType: 'triangle',
    leadType: 'sine',
    density: 0.45,
    bassSteps: [0, 8],
    drums: false,
  },
  night: {
    root: 50, // D3, D minor pentatonic
    chords: [[0, [0, 3, 7]], [-4, [0, 4, 7]], [3, [0, 4, 7]], [-2, [0, 4, 7]]],
    scale: [0, 3, 5, 7, 10, 12, 15, 17],
    padType: 'sine',
    leadType: 'sine',
    density: 0.25,
    bassSteps: [0],
    drums: false,
  },
  dungeon: {
    root: 45, // A2, phrygian colour
    chords: [[0, [0, 3, 7]], [1, [0, 4, 7]], [0, [0, 3, 7]], [-2, [0, 3, 6]]],
    scale: [0, 1, 3, 5, 7, 8, 12],
    padType: 'sawtooth',
    leadType: 'triangle',
    density: 0.14,
    bassSteps: [0],
    drums: false,
  },
  boss: {
    root: 45, // A2, harmonic minor
    chords: [[0, [0, 3, 7]], [-4, [0, 4, 7]], [-7, [0, 3, 7]], [-5, [0, 4, 7]]],
    scale: [0, 2, 3, 5, 7, 8, 11, 12, 14, 15],
    padType: 'sawtooth',
    leadType: 'square',
    density: 0.6,
    bassSteps: [0, 3, 6, 8, 11, 14],
    drums: true,
  },
};

let ctx = null;
let noiseBuffer = null;
let moodGain = null; // fades during a mood change
let mood = 'explore';
let pendingMood = null;
let switchAt = 0;
let nextStepTime = 0;
let step = 0;
let melodyIndex = 4;

export function init(audioContext, output, noise) {
  ctx = audioContext;
  noiseBuffer = noise;
  moodGain = ctx.createGain();
  moodGain.gain.value = 0;
  moodGain.gain.setTargetAtTime(1, ctx.currentTime, 1.5); // fade in on start
  moodGain.connect(output);
  nextStepTime = ctx.currentTime + 0.1;
}

export function getMood() {
  return pendingMood ?? mood;
}

export function setMood(next) {
  if (!ctx || !(next in MOODS) || next === getMood()) return;
  pendingMood = next;
  switchAt = ctx.currentTime + AUDIO.moodFade / 2;
  moodGain.gain.setTargetAtTime(0, ctx.currentTime, AUDIO.moodFade / 6);
}

/** Schedules the notes of the next ~0.25 s. Call every frame. */
export function update() {
  if (!ctx) return;
  const now = ctx.currentTime;
  if (pendingMood && now >= switchAt) {
    mood = pendingMood;
    pendingMood = null;
    step = 0;
    nextStepTime = now + 0.05;
    moodGain.gain.setTargetAtTime(1, now, AUDIO.moodFade / 6);
  }
  if (nextStepTime < now - 0.2) nextStepTime = now + 0.05; // after a long pause (hidden tab)
  const stepLength = 60 / AUDIO.tempo[mood] / 4; // sixteenth notes
  while (nextStepTime < now + 0.25) {
    if (!pendingMood) playStep(MOODS[mood], step, nextStepTime, stepLength);
    nextStepTime += stepLength;
    step++;
  }
}

function playStep(m, index, time, stepLength) {
  const inBar = index % 16;
  const [offset, intervals] = m.chords[Math.floor(index / 16) % m.chords.length];
  const chordRoot = m.root + offset;
  const barLength = stepLength * 16;

  if (inBar === 0) {
    for (const interval of intervals) {
      voice(m.padType, midi(chordRoot + interval), time, barLength * 1.05, 0.045, barLength * 0.3, 900);
    }
  }
  if (m.bassSteps.includes(inBar)) {
    const length = m.drums ? stepLength * 2 : stepLength * 6;
    voice(m.drums ? 'sawtooth' : 'triangle', midi(chordRoot - 12), time, length, m.drums ? 0.09 : 0.11, 0.01, 400);
  }
  // Melody: a random walk over the scale on even steps, resting at the end of each 4 bars.
  const phraseEnd = index % 64 >= 56;
  if (inBar % 2 === 0 && !phraseEnd && Math.random() < m.density) {
    melodyIndex = Math.max(0, Math.min(m.scale.length - 1, melodyIndex + Math.round((Math.random() * 2 - 1) * 2)));
    const length = stepLength * (Math.random() < 0.3 ? 4 : 2);
    const gain = m.leadType === 'square' ? 0.025 : 0.06;
    voice(m.leadType, midi(m.root + 12 + m.scale[melodyIndex]), time, length, gain, 0.02, 2600);
  }
  if (m.drums) drums(inBar, time);
}

/** One note: oscillator → lowpass → envelope → mood gain. */
function voice(type, freq, time, length, gain, attack, cutoff) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, time);
  amp.gain.linearRampToValueAtTime(gain, time + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + length);
  osc.connect(filter);
  filter.connect(amp);
  amp.connect(moodGain);
  osc.start(time);
  osc.stop(time + length + 0.05);
}

function drums(inBar, time) {
  if (inBar % 4 === 0) {
    // Kick: a quick falling sine.
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.frequency.setValueAtTime(130, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.18);
    amp.gain.setValueAtTime(0.35, time);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + 0.25);
    osc.connect(amp);
    amp.connect(moodGain);
    osc.start(time);
    osc.stop(time + 0.3);
  }
  if (inBar === 4 || inBar === 12) hit(time, 'bandpass', 1800, 0.16, 0.12);
  if (inBar % 2 === 1) hit(time, 'highpass', 7000, 0.04, 0.05);
}

function hit(time, type, freq, length, gain) {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, time);
  amp.gain.exponentialRampToValueAtTime(0.0001, time + length);
  source.connect(filter);
  filter.connect(amp);
  amp.connect(moodGain);
  source.start(time, Math.random() * 0.5);
  source.stop(time + length + 0.02);
}
