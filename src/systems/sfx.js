// Sound effect recipes, synthesized from oscillators and filtered noise.
// Each recipe gets a kit (tone/noise helpers bound to one output) and
// schedules its voices; small random pitch changes keep repeats from sounding
// identical. audio.js picks the recipe by name.

/** Random factor around 1, e.g. vary(0.1) gives 0.9..1.1. */
const vary = (amount) => 1 + (Math.random() * 2 - 1) * amount;

/**
 * Helpers that create short voices connected to `out`. kit.end is the time the
 * last voice ends, so audio.js knows when to disconnect the output.
 */
export function createKit(ctx, noiseBuffer, out) {
  const start = ctx.currentTime + 0.005;
  const kit = { end: start };

  function envelope(param, at, peak, attack, duration) {
    param.setValueAtTime(0.0001, at);
    param.linearRampToValueAtTime(peak, at + attack);
    param.exponentialRampToValueAtTime(0.0001, at + duration);
  }

  /** An oscillator with a pitch glide (freq → to) and an attack/decay envelope. */
  kit.tone = ({ type = 'sine', freq, to = freq, dur = 0.2, attack = 0.005, gain = 0.3, at = 0, filter = null }) => {
    const s = start + at;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, s);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, s + dur);
    const amp = ctx.createGain();
    envelope(amp.gain, s, gain, attack, dur);
    let node = osc;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = filter.type;
      f.frequency.value = filter.freq;
      f.Q.value = filter.q ?? 1;
      osc.connect(f);
      node = f;
    }
    node.connect(amp);
    amp.connect(out);
    osc.start(s);
    osc.stop(s + dur + 0.05);
    kit.end = Math.max(kit.end, s + dur + 0.05);
  };

  /** Filtered white noise with a filter sweep (freq → to). */
  kit.noise = ({ dur = 0.2, attack = 0.005, gain = 0.3, type = 'bandpass', freq = 1000, to = freq, q = 1, at = 0 }) => {
    const s = start + at;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, s);
    if (to !== freq) f.frequency.exponentialRampToValueAtTime(to, s + dur);
    const amp = ctx.createGain();
    envelope(amp.gain, s, gain, attack, dur);
    source.connect(f);
    f.connect(amp);
    amp.connect(out);
    source.start(s, Math.random() * 0.8);
    source.stop(s + dur + 0.05);
    kit.end = Math.max(kit.end, s + dur + 0.05);
  };

  return kit;
}

function clicks(k, count, spread, freq, gain) {
  for (let i = 0; i < count; i++) {
    k.noise({ dur: 0.035, gain, type: 'bandpass', freq: freq * vary(0.3), q: 4, at: i * spread + Math.random() * spread * 0.5 });
  }
}

function arpeggio(k, notes, gap, dur, gain, type = 'triangle') {
  notes.forEach((freq, i) => k.tone({ type, freq, dur, gain, at: i * gap, attack: 0.01 }));
}

export const RECIPES = {
  // ---------- Hero ----------
  step(k) {
    const p = vary(0.15);
    k.noise({ dur: 0.1, gain: 0.22, type: 'lowpass', freq: 700 * p, to: 220, q: 0.7 });
    k.tone({ freq: 100 * p, to: 55, dur: 0.08, gain: 0.12 });
  },
  stepStone(k) {
    const p = vary(0.15);
    k.noise({ dur: 0.07, gain: 0.16, type: 'bandpass', freq: 1900 * p, to: 900, q: 1.5 });
    k.tone({ freq: 170 * p, to: 80, dur: 0.06, gain: 0.1 });
  },
  jump(k) {
    k.noise({ dur: 0.18, attack: 0.03, gain: 0.1, freq: 500, to: 1400 * vary(0.1), q: 1.2 });
  },
  land(k) {
    k.tone({ freq: 120, to: 45, dur: 0.14, gain: 0.32 });
    k.noise({ dur: 0.15, gain: 0.22, type: 'lowpass', freq: 500, to: 150 });
  },
  swing(k) {
    k.noise({ dur: 0.2, attack: 0.05, gain: 0.32, freq: 700, to: 3200 * vary(0.12), q: 2.5 });
  },
  roll(k) {
    k.noise({ dur: 0.35, attack: 0.08, gain: 0.28, type: 'lowpass', freq: 900, to: 250 });
  },
  hit(k) {
    const p = vary(0.1);
    k.tone({ type: 'triangle', freq: 220 * p, to: 70, dur: 0.14, gain: 0.38 });
    k.noise({ dur: 0.12, gain: 0.32, type: 'lowpass', freq: 2500, to: 400 });
    k.tone({ type: 'square', freq: 1400 * p, dur: 0.04, gain: 0.04 });
  },
  block(k) {
    const p = vary(0.05);
    for (const freq of [880, 1330, 2010, 2780]) k.tone({ type: 'triangle', freq: freq * p, dur: 0.45, gain: 0.1 });
    k.noise({ dur: 0.05, gain: 0.2, type: 'highpass', freq: 3000 });
  },
  hurt(k) {
    const p = vary(0.08);
    k.tone({ type: 'sawtooth', freq: 210 * p, to: 120, dur: 0.18, gain: 0.16, filter: { type: 'lowpass', freq: 900 } });
    k.tone({ freq: 90, to: 50, dur: 0.15, gain: 0.32 });
  },
  heroDeath(k) {
    const filter = { type: 'lowpass', freq: 900 };
    k.tone({ type: 'sawtooth', freq: 392, dur: 0.5, gain: 0.12, filter, attack: 0.02 });
    k.tone({ type: 'sawtooth', freq: 311, dur: 0.5, gain: 0.12, filter, attack: 0.02, at: 0.3 });
    k.tone({ type: 'sawtooth', freq: 262, dur: 1.2, gain: 0.12, filter, attack: 0.02, at: 0.6 });
  },

  // ---------- Enemies and boss ----------
  enemyDeath(k) {
    k.tone({ type: 'sawtooth', freq: 320 * vary(0.1), to: 70, dur: 0.5, gain: 0.16, filter: { type: 'lowpass', freq: 1200 } });
    k.noise({ dur: 0.4, gain: 0.18, type: 'lowpass', freq: 800, to: 200 });
  },
  bones(k) {
    clicks(k, 7, 0.06, 2500, 0.22);
  },
  slam(k) {
    k.tone({ freq: 75, to: 32, dur: 0.8, gain: 0.65 });
    k.noise({ dur: 0.7, gain: 0.45, type: 'lowpass', freq: 500, to: 80 });
  },
  sweep(k) {
    k.noise({ dur: 0.35, attack: 0.12, gain: 0.38, freq: 400, to: 1200, q: 1.5 });
  },
  boulder(k) {
    k.tone({ freq: 95, to: 40, dur: 0.5, gain: 0.5 });
    k.noise({ dur: 0.45, gain: 0.42, type: 'lowpass', freq: 900, to: 120 });
    clicks(k, 4, 0.05, 1800, 0.15);
  },
  bossDeath(k) {
    RECIPES.slam(k);
    k.tone({ freq: 50, to: 28, dur: 1.8, gain: 0.45, attack: 0.1, at: 0.2 });
    clicks(k, 10, 0.08, 1400, 0.16);
  },

  // ---------- Dragon ----------
  flap(k) {
    k.noise({ dur: 0.3, attack: 0.08, gain: 0.32, type: 'lowpass', freq: 450 * vary(0.1), to: 150 });
    k.tone({ freq: 70, to: 45, dur: 0.25, gain: 0.12, attack: 0.05 });
  },
  whistle(k) {
    k.tone({ freq: 1150, to: 1750, dur: 0.22, gain: 0.16, attack: 0.03 });
    k.tone({ freq: 1300, to: 2050, dur: 0.3, gain: 0.16, attack: 0.03, at: 0.28 });
  },
  roar(k) {
    const filter = { type: 'lowpass', freq: 700, q: 2 };
    k.tone({ type: 'sawtooth', freq: 110, to: 70, dur: 0.9, gain: 0.2, attack: 0.1, filter });
    k.tone({ type: 'sawtooth', freq: 116, to: 66, dur: 0.9, gain: 0.16, attack: 0.1, filter });
    k.noise({ dur: 0.8, attack: 0.1, gain: 0.25, type: 'bandpass', freq: 500, to: 260, q: 1 });
  },

  // ---------- World and UI ----------
  coin(k) {
    const p = vary(0.03);
    k.tone({ freq: 1568 * p, dur: 0.18, gain: 0.14 });
    k.tone({ freq: 2093 * p, dur: 0.3, gain: 0.12, at: 0.07 });
  },
  questUpdate(k) {
    k.tone({ type: 'triangle', freq: 784, dur: 0.25, gain: 0.12 });
    k.tone({ type: 'triangle', freq: 1175, dur: 0.35, gain: 0.1, at: 0.12 });
  },
  questDone(k) {
    arpeggio(k, [523, 659, 784, 1047], 0.11, 0.5, 0.14);
    k.tone({ freq: 2093, dur: 0.6, gain: 0.05, at: 0.44 });
  },
  victory(k) {
    arpeggio(k, [523, 659, 784, 1047], 0.12, 0.35, 0.15);
    k.tone({ type: 'triangle', freq: 784, dur: 0.3, gain: 0.14, at: 0.6 });
    k.tone({ type: 'triangle', freq: 1047, dur: 1.2, gain: 0.16, at: 0.72 });
  },
  chest(k) {
    k.tone({ type: 'sawtooth', freq: 110, to: 190, dur: 0.45, gain: 0.08, filter: { type: 'bandpass', freq: 600, q: 3 } });
    arpeggio(k, [1760, 2093, 2637], 0.07, 0.3, 0.1, 'sine');
  },
  door(k) {
    k.noise({ dur: 1.0, attack: 0.2, gain: 0.45, type: 'lowpass', freq: 260, to: 90 });
    k.tone({ freq: 55, to: 40, dur: 1.0, gain: 0.22, attack: 0.2 });
  },
  talk(k) {
    k.tone({ type: 'triangle', freq: 660 * vary(0.05), dur: 0.12, gain: 0.08 });
  },
  click(k) {
    k.tone({ freq: 900, dur: 0.05, gain: 0.1 });
  },
};
