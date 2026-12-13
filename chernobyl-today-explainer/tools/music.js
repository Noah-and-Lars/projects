// Makes a part's soundtrack from nothing but maths (no samples): a dark, driving chiptune
// with a ticking clock, radiation-counter clicks and alarms. It reads the same part file
// as the picture, so every hit lines up.
//   node tools/music.js part=1   ->   out/part1/music.wav
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BEAT, BAR } from '../src/timeline.js';

const partArg = process.argv.find((a) => a.startsWith('part='));
const PARTNO = Number(partArg ? partArg.slice(5) : 1);
// song=a (the first soundtrack) or song=b (harder and more tense). Sound effects are the same in both.
const songArg = process.argv.find((a) => a.startsWith('song='));
const SONG = songArg ? songArg.slice(5) : 'a';
const { DURATION, T, CUES, PLAN } = await import(`../src/parts/part${PARTNO}.js`);

const SR = 44100;
const N = Math.round(DURATION * SR);
const L = new Float32Array(N), R = new Float32Array(N);
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
let seed = 24680;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };

function add(i, v, pan) { if (i >= 0 && i < N) { L[i] += v * (1 - Math.max(0, pan)); R[i] += v * (1 + Math.min(0, pan)); } }

// band-limited step, so square waves do not sound harsh
function blep(ph, dt) {
  if (ph < dt) { const x = ph / dt; return x + x - x * x - 1; }
  if (ph > 1 - dt) { const x = (ph - 1) / dt; return x * x + x + x + 1; }
  return 0;
}
/** One note. freq may be a number or a function of time-since-start. */
function tone(t0, dur, freq, { wave = 'square', duty = 0.5, vol = 0.2, pan = 0, attack = 0.004, release = 0.03, decay = 0, vib = 0, drive = 0 } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.round((dur + release) * SR);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let f = typeof freq === 'function' ? freq(t) : freq;
    if (vib) f *= 1 + vib * Math.sin(2 * Math.PI * 6 * t);
    const dt = f / SR;
    ph += dt; if (ph >= 1) ph -= 1;
    let s;
    if (wave === 'square') { s = ph < duty ? 1 : -1; s += blep(ph, dt); s -= blep((ph + 1 - duty) % 1, dt); }
    else if (wave === 'tri') s = 4 * Math.abs(ph - 0.5) - 1;
    else if (wave === 'saw') { s = 2 * ph - 1; s -= blep(ph, dt); }
    else s = Math.sin(2 * Math.PI * ph);
    if (drive) s = Math.tanh(s * drive);
    let env = Math.min(1, t / attack);
    if (decay) env *= Math.exp(-t / decay);
    if (t > dur) env *= Math.max(0, 1 - (t - dur) / release);
    add(i0 + i, s * env * vol, pan);
  }
}
/** Filtered noise burst. lp / hp are one-pole filter amounts (0..1). */
function noise(t0, dur, { vol = 0.2, pan = 0, decay = 0.05, lp = 1, hp = 0, attack = 0.001, swell = false } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.round(dur * SR);
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const x = rnd();
    a += lp * (x - a);
    b += hp * (a - b);
    const s = hp > 0 ? a - b : a;
    const env = swell ? Math.pow(t / dur, 2.5) : Math.min(1, t / attack) * Math.exp(-t / decay);
    add(i0 + i, s * env * vol, pan);
  }
}
const kick = (t, vol = 0.6) => { tone(t, 0.2, (x) => 42 + 170 * Math.exp(-x / 0.028), { wave: 'sine', vol, decay: 0.11, release: 0.02, drive: 2.2 }); noise(t, 0.02, { vol: vol * 0.3, decay: 0.005 }); };
const snare = (t, vol = 0.34) => { noise(t, 0.2, { vol, decay: 0.065, lp: 0.8, hp: 0.3 }); tone(t, 0.07, (x) => 180 + 90 * Math.exp(-x / 0.02), { wave: 'tri', vol: vol * 0.7, decay: 0.035 }); };
const clap = (t, vol = 0.22) => { for (const d of [0, 0.011, 0.023]) noise(t + d, 0.09, { vol, decay: 0.03, lp: 0.6, hp: 0.45, pan: d * 20 - 0.2 }); };
const hat = (t, vol = 0.1, pan = 0.3, open = false) => noise(t, open ? 0.16 : 0.05, { vol, pan, decay: open ? 0.06 : 0.012, hp: 0.9 });
const crash = (t, vol = 0.3) => noise(t, 1.4, { vol, decay: 0.36, hp: 0.6 });
const blip = (t, m, vol = 0.12, pan = 0) => { tone(t, 0.04, midi(m), { duty: 0.25, vol, pan }); tone(t + 0.045, 0.06, midi(m + 7), { duty: 0.25, vol, pan }); };
/** A big hit: deep falling boom, crash, and a breath of noise sucked in just before it. */
function impact(t, vol = 1) {
  noise(t - 0.3, 0.3, { vol: 0.22 * vol, hp: 0.5, swell: true });
  tone(t, 0.7, (x) => 34 + 110 * Math.exp(-x / 0.09), { wave: 'sine', vol: 0.75 * vol, decay: 0.3, release: 0.05, drive: 2.5 });
  noise(t, 0.06, { vol: 0.4 * vol, decay: 0.015 });
  crash(t, 0.34 * vol);
}
const zip = (t, dur, f0, f1, vol = 0.1, pan = 0) => tone(t, dur, (x) => f0 * Math.pow(f1 / f0, x / dur), { duty: 0.25, vol, pan, release: 0.02 });

// ---- the tune ---------------------------------------------------------------------
// One chord per bar: E minor, C, A minor, B. Minor and unresolved: tense, not cheerful.
// 16 steps to the bar, 150 beats a minute. Each part has the theme in its own register.
const CHORDS = [[40, [64, 67, 71]], [36, [64, 67, 72]], [33, [64, 69, 72]], [35, [63, 66, 71]]];
const MELODY = [
  [[0, 76, 3], [3, 79, 1], [4, 76, 2], [8, 83, 3], [11, 81, 1], [12, 79, 4]],
  [[0, 76, 3], [3, 79, 1], [4, 76, 2], [8, 84, 4], [12, 79, 2], [14, 76, 2]],
  [[0, 76, 3], [3, 81, 1], [4, 76, 2], [8, 84, 3], [11, 83, 1], [12, 81, 4]],
  [[0, 75, 2], [2, 78, 2], [4, 83, 4], [8, 87, 2], [10, 83, 2], [12, 78, 4]],
];
const UP = [0, 0, -12, 0][PARTNO];      // part 2 plays the theme an octave lower
const STEP = BEAT / 4;

function lead(t0, ci, voice, up = 0) {
  for (const [s, m, len] of MELODY[ci]) {
    tone(t0 + s * STEP, len * STEP * 0.86, midi(m + up + UP), { ...voice, vib: 0.004, release: 0.04, pan: 0.15 });
    tone(t0 + s * STEP, len * STEP * 0.86, midi(m + up + UP) * 1.006, { ...voice, vol: voice.vol * 0.5, release: 0.04, pan: -0.25 });   // a second, slightly detuned voice makes it fatter
    tone(t0 + s * STEP + 0.15, len * STEP * 0.6, midi(m + up + UP), { ...voice, vol: voice.vol * 0.22, pan: -0.55, release: 0.04 });      // echo
  }
}
function bassNote(t, m, len, vol) {
  tone(t, len, midi(m), { wave: 'tri', vol: vol * 0.42, release: 0.015 });
  tone(t, len, midi(m + 12), { wave: 'saw', vol: vol * 0.13, release: 0.015, drive: 1.5 });
  tone(t, len * 0.8, midi(m + 12) * 1.008, { duty: 0.25, vol: vol * 0.07, release: 0.015 });
}
const arp = (t, chord, s, up, vol = 0.05) => tone(t, STEP * 0.7, midi(chord[[0, 1, 2, 1][s % 4]] + up), { duty: 0.125, vol, pan: s % 2 ? 0.55 : -0.55, release: 0.03 });

/** Full power: kick on every beat, bass bouncing between them. */
function full(t0, ci, { tune = true, big = false } = {}) {
  const [root, chord] = CHORDS[ci];
  for (let s = 0; s < 16; s++) {
    const t = t0 + s * STEP;
    if (s % 4 === 0) kick(t, 0.7);
    if (s % 8 === 4) { snare(t, 0.3); clap(t, 0.2); }
    if (s % 4 === 2) { hat(t, 0.13, 0.3, true); bassNote(t, root + 12, STEP * 1.6, 0.9); }
    else if (s % 2 === 1) { hat(t, 0.05, -0.3); if (s % 4 === 3) bassNote(t, root, STEP * 0.8, 0.7); }
    arp(t, chord, s, s % 8 >= 4 ? 12 : 0);
    if (big && s % 2 === 0) arp(t + STEP / 2, chord, s + 1, 12, 0.035);
  }
  if (tune) lead(t0, ci, { duty: 0.5, vol: big ? 0.14 : 0.12 }, 0);
}
/** Half-time: big slow drums, busy hi-hats, steady bass. Under the explanations. */
function half(t0, ci, { tune = false, heavy = false, thin = false, fill = false, voice = 0.25 } = {}) {
  const [root, chord] = CHORDS[ci];
  for (let s = 0; s < 16; s++) {
    const t = t0 + s * STEP;
    if (!thin && (s === 0 || s === 10 || (heavy && s === 7))) kick(t, 0.68);
    if (thin && s === 0) kick(t, 0.6);
    if (s === 8) { snare(t, thin ? 0.26 : 0.4); if (!thin) clap(t, 0.22); }
    hat(t, s % 4 === 2 ? 0.1 : s % 2 ? 0.035 : 0.06, s % 2 ? 0.4 : -0.3, s % 8 === 6);
    if (fill && s >= 12) snare(t, 0.14 + (s - 12) * 0.05);
    if (fill && s === 15) snare(t + STEP / 2, 0.3);
    if (s % 2 === 0) bassNote(t, root + (s === 6 || s === 14 ? 12 : 0), STEP * 1.7, thin ? 0.65 : 0.8);
    if (!thin || s % 2 === 0) arp(t, chord, s, heavy && s % 8 >= 4 ? 12 : 0, 0.045);
  }
  if (tune) lead(t0, ci, { duty: voice, vol: 0.09 });
}
/** Slow motion: a deep drone, a slow heartbeat, soft pads and far-off pings. */
function slow(t0, ci, { rise = false } = {}) {
  const [root, chord] = CHORDS[ci];
  tone(t0, BAR, midi(root), { wave: 'sine', vol: 0.3, attack: 0.05, release: 0.1, drive: 1.6 });
  tone(t0, BAR, midi(root + 12) * 1.004, { wave: 'tri', vol: 0.07, attack: 0.2, release: 0.1 });
  chord.forEach((m, k) => tone(t0, BAR, midi(m), { wave: 'tri', vol: 0.06, attack: 0.25, release: 0.15, vib: 0.006, pan: k - 1 }));
  for (const s of [0, 8]) { kick(t0 + s * STEP, 0.5); kick(t0 + s * STEP + 0.17, 0.3); }
  for (const s of [4, 12]) hat(t0 + s * STEP, 0.07, 0.4);
  for (const [s, m] of [[2, 12], [6, 19], [10, 24], [14, 19]]) { tone(t0 + s * STEP, 0.5, midi(chord[0] + m), { wave: 'sine', vol: 0.07, decay: 0.2, pan: s % 4 ? 0.6 : -0.6 }); tone(t0 + s * STEP + 0.2, 0.4, midi(chord[0] + m), { wave: 'sine', vol: 0.025, decay: 0.2, pan: s % 4 ? -0.6 : 0.6 }); }
  if (rise) { for (let s = 0; s < 16; s++) snare(t0 + s * STEP, 0.05 + s * 0.016); noise(t0, BAR, { vol: 0.22, hp: 0.4, swell: true }); tone(t0, BAR, (x) => 110 * Math.pow(6, x / BAR), { wave: 'saw', vol: 0.05, attack: 0.8, release: 0.02 }); }
}
/** A one-bar build: drum roll, rising noise and a climbing tone. */
function build(t0, ci) {
  const [root] = CHORDS[ci];
  for (let s = 0; s < 16; s++) { const t = t0 + s * STEP; if (s % 4 === 0) kick(t, 0.6); snare(t, 0.07 + s * 0.02); if (s >= 8) snare(t + STEP / 2, 0.05 + s * 0.015); if (s % 2 === 0) bassNote(t, root, STEP * 1.5, 0.8); }
  noise(t0, BAR, { vol: 0.26, hp: 0.4, swell: true });
  tone(t0, BAR, (x) => 110 * Math.pow(8, x / BAR), { wave: 'saw', vol: 0.05, attack: 0.8, release: 0.02 });
}

/** 1986: a low drone, a slow heavy pulse, and (tick) a clock. No tune. */
function dark(t0, ci, { tick = false, heavy = false } = {}) {
  const [root, chord] = CHORDS[ci];
  tone(t0, BAR, midi(root), { wave: 'sine', vol: 0.34, attack: 0.03, release: 0.1, drive: 1.8 });
  tone(t0, BAR, midi(root + 7) * 0.997, { wave: 'tri', vol: 0.06, attack: 0.3, release: 0.1 });
  tone(t0, BAR, midi(chord[0] - 12), { wave: 'saw', vol: 0.035, attack: 0.4, release: 0.1, vib: 0.004, pan: -0.4 });
  for (const s of heavy ? [0, 6, 8, 14] : [0, 8]) kick(t0 + s * STEP, 0.62);
  if (heavy) snare(t0 + 12 * STEP, 0.22);
  for (let s = 0; s < 16; s += 2) bassNote(t0 + s * STEP, root, STEP * 1.2, s % 8 === 0 ? 0.7 : 0.4);
  if (tick) for (let s = 0; s < 16; s += 4) { tone(t0 + s * STEP, 0.012, 2400, { wave: 'sine', vol: 0.2, decay: 0.006, pan: 0.3 }); tone(t0 + (s + 2) * STEP, 0.012, 1700, { wave: 'sine', vol: 0.13, decay: 0.006, pan: -0.3 }); }
}
// ---- song B: hard and tense -----------------------------------------------------------
// A racing bass line that never changes its pattern, a kick on every beat, an alarm-like tune of close notes, short stabs of
// chords off the beat, a clock ticking all the way through, and risers into every big moment.
const ROOTS_B = [40, 40, 41, 43, 40, 40, 36, 35];                       // E E F G | E E C B
const BASS_B = [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 12];   // sixteen steps: low, low, high, low, the same on every beat
const ALARM_B = [76, 76, 77, 76, 79, 76, 77, 75];                       // E E F E G E F D#
function songB(t0, b, style, o) {
  const root = ROOTS_B[b % 8];
  // how hard this bar plays: 0 = heartbeat and clock, 1 = half power, 2 = full drums, 3 = everything
  const lvl = style === 'full' ? (o.tune === false ? 2 : 3) : style === 'half' ? (o.thin ? 1 : 2) : style === 'dark' ? (o.heavy ? 1 : 0) : 0;
  if (style === 'stop') {
    tone(t0, BAR, midi(28), { wave: 'sine', vol: 0.42, attack: 0.02, release: 0.2, drive: 1.8 });
    for (const s of [0, 6]) { kick(t0 + s * STEP, 0.5); kick(t0 + s * STEP + 0.16, 0.3); }
    noise(t0 + BAR * 0.5, BAR * 0.5, { vol: 0.2, hp: 0.5, swell: true });
    return;
  }
  if (style === 'build') {
    // riser: the roll gets faster, the pitch climbs, the noise swells
    for (let s = 0; s < 16; s++) { const t = t0 + s * STEP; if (s % 4 === 0) kick(t, 0.6); snare(t, 0.06 + s * 0.02); if (s >= 8) snare(t + STEP / 2, 0.05 + s * 0.016); if (s >= 12) { snare(t + STEP / 4, 0.1); snare(t + (STEP * 3) / 4, 0.1); } bassNote(t, root + (s % 2 ? 12 : 0), STEP * 0.8, 0.8); }
    noise(t0, BAR, { vol: 0.3, hp: 0.4, swell: true });
    tone(t0, BAR, (x) => 80 * Math.pow(12, x / BAR), { wave: 'saw', vol: 0.06, attack: 0.6, release: 0.02, drive: 2 });
    tone(t0, BAR, (x) => 82 * Math.pow(12, x / BAR), { wave: 'saw', vol: 0.05, attack: 0.6, release: 0.02, pan: 0.5 });
    return;
  }
  // the clock, always
  for (let s = 0; s < 16; s += 2) tone(t0 + s * STEP, 0.012, s % 4 ? 1700 : 2400, { wave: 'sine', vol: s % 4 ? 0.1 : 0.16, decay: 0.006, pan: s % 4 ? -0.3 : 0.3 });
  // sub: one long low note under everything
  tone(t0, BAR, midi(root - 12), { wave: 'sine', vol: lvl ? 0.2 : 0.34, attack: 0.02, release: 0.08, drive: 1.6 });
  if (lvl === 0) {
    for (const s of [0, 8]) { kick(t0 + s * STEP, 0.55); kick(t0 + s * STEP + 0.17, 0.32); }       // heartbeat
    tone(t0, BAR, midi(root + 24), { wave: 'saw', vol: 0.03, attack: 0.5, release: 0.2, vib: 0.006, pan: -0.4 });
    tone(t0, BAR, midi(root + 25), { wave: 'saw', vol: 0.025, attack: 0.7, release: 0.2, vib: 0.006, pan: 0.4 });  // a note one step up: uneasy
    if (style === 'slow') for (const [s, m] of [[4, 76], [12, 77]]) tone(t0 + s * STEP, 0.5, midi(m), { wave: 'sine', vol: 0.07, decay: 0.25, pan: s > 8 ? 0.5 : -0.5 });
    return;
  }
  for (let s = 0; s < 16; s++) {
    const t = t0 + s * STEP, onKick = lvl >= 2 ? s % 4 === 0 : s % 8 === 0;
    if (onKick) kick(t, 0.74);
    if (lvl >= 2 && s % 8 === 4) { snare(t, 0.3); clap(t, 0.16); }
    if (lvl === 1 && s === 8) snare(t, 0.26);
    hat(t, lvl >= 2 ? (s % 4 === 2 ? 0.14 : 0.06) : s % 2 ? 0 : 0.06, s % 2 ? 0.4 : -0.3, lvl >= 2 && s % 4 === 2);
    // bass: ducked on the kick so the two do not fight (this is what makes it "pump")
    const bv = (onKick ? 0.35 : 0.95) * (lvl === 1 ? 0.75 : 1);
    tone(t, STEP * 0.72, midi(root + BASS_B[s]), { wave: 'saw', vol: 0.15 * bv, release: 0.012, drive: 2.6 });
    tone(t, STEP * 0.72, midi(root + BASS_B[s]), { wave: 'tri', vol: 0.3 * bv, release: 0.012 });
    if (lvl >= 3) tone(t, STEP * 0.5, midi(root + BASS_B[s] + 12) * 1.007, { duty: 0.25, vol: 0.05 * bv, release: 0.01, pan: 0.3 });
    if (o.fill && s >= 12) { snare(t, 0.14 + (s - 12) * 0.06); if (s === 15) snare(t + STEP / 2, 0.3); }
  }
  // stabs: short hard chords off the beat
  // (they fall in the same two places in every bar, and use only the root and its fifth, so none can sound like a wrong note)
  if (lvl >= 2) for (const s of [6, 14]) [12, 19, 24].forEach((d, k) => tone(t0 + s * STEP, 0.09, midi(root + 12 + d), { wave: 'saw', vol: 0.05, release: 0.03, drive: 2, pan: k % 2 ? 0.45 : -0.45 }));
  // the alarm tune: eight quick notes, close together
  if (lvl >= 3 || o.tune) {
    const up = (root - 40) + UP, v = lvl >= 3 ? 0.11 : 0.075;
    ALARM_B.forEach((m, i) => {
      const t = t0 + i * 2 * STEP;
      tone(t, STEP * 1.5, midi(m + up), { duty: 0.25, vol: v, vib: 0.004, release: 0.03, pan: 0.15 });
      tone(t, STEP * 1.5, midi(m + up) * 1.007, { duty: 0.25, vol: v * 0.5, release: 0.03, pan: -0.3 });
      tone(t + 0.15, STEP, midi(m + up), { duty: 0.125, vol: v * 0.22, release: 0.03, pan: -0.6 });
      if (o.big) tone(t, STEP * 1.5, midi(m + up + 7), { duty: 0.5, vol: v * 0.55, release: 0.03, pan: 0.4 });
    });
  }
}

const bars = PLAN.length;
for (let b = 0; b < bars; b++) {
  const t0 = b * BAR, ci = b % 4, [style, o = {}] = PLAN[b];
  if (SONG === 'b') { songB(t0, b, style, o); continue; }
  if (style === 'full') full(t0, ci, o);
  else if (style === 'half') half(t0, ci, o);
  else if (style === 'slow') slow(t0, ci, o);
  else if (style === 'dark') dark(t0, ci, o);
  else if (style === 'build') build(t0, ci);
  else if (style === 'stop') {
    // the music drops out: one low note and two falling ones
    tone(t0, BAR, midi(28), { wave: 'sine', vol: 0.4, attack: 0.02, release: 0.2, drive: 1.6 });
    tone(t0 + 0.4, 0.35, midi(67), { duty: 0.25, vol: 0.09 }); tone(t0 + 0.8, 0.6, midi(63), { duty: 0.25, vol: 0.09, vib: 0.01 });
  }
}

// ---- sound effects -------------------------------------------------------------------
crash(0, 0.22);
CUES.titleWords.forEach((t, i) => { tone(t, 0.1, (x) => 90 + 200 * Math.exp(-x / 0.03), { wave: 'tri', vol: 0.3, decay: 0.05 }); if (i === 3) clap(t, 0.25); });
// chapter banners: boom, crash and a short falling figure
CUES.chapters.forEach((t, i) => { impact(t, SONG === 'a' ? 0.7 : 0.5); [12, 7, 3, 0].forEach((d, j) => tone(t + j * 0.05, 0.06, midi(76 + d), { duty: 0.25, vol: 0.08, pan: -0.3 })); });
CUES.bigHits.forEach((t) => impact(t, 1.15));
// (song B already has a kick on every beat, so the extra thump on each cut is left out there: it sounded like a stray beat)
CUES.cuts.forEach((t) => { noise(t - 0.22, 0.22, { vol: 0.16, hp: 0.5, swell: true }); if (SONG === 'a') tone(t, 0.12, (x) => 70 + 120 * Math.exp(-x / 0.03), { wave: 'sine', vol: 0.4, decay: 0.06, drive: 2 }); });
// radiation counter: random clicks, busier where the part file says so
for (const [a, b, busy] of CUES.geiger ?? []) for (let t = a; t < b; t += (0.03 + (rnd() * 0.5 + 0.5) * 0.22) / busy) { noise(t, 0.012, { vol: 0.2, decay: 0.003, hp: 0.6, pan: rnd() * 0.6 }); }
// phones buzzing: short low rattles
for (const t of CUES.buzz ?? []) for (let k = 0; k < 2; k++) tone(t + k * 0.28, 0.2, 150, { wave: 'square', duty: 0.5, vol: 0.13, attack: 0.005, release: 0.02, vib: 0.03, drive: 2 });
(CUES.buzz ?? []).slice(0, 1).forEach((t) => { tone(t, 0.16, midi(88), { wave: 'sine', vol: 0.14, decay: 0.1 }); tone(t + 0.17, 0.16, midi(88), { wave: 'sine', vol: 0.14, decay: 0.1 }); tone(t + 0.34, 0.3, midi(93), { wave: 'sine', vol: 0.14, decay: 0.18 }); });
// helicopter: a chopping low rumble
if (CUES.chopper) { const [a, b] = CUES.chopper; for (let t = a; t < b; t += 0.085) noise(t, 0.06, { vol: 0.13 * Math.min(1, (t - a) / 0.3, (b - t) / 0.3), decay: 0.02, lp: 0.12 }); }
// a far-off two-note siren
if (CUES.alarm) { const [a, b] = CUES.alarm; for (let t = a; t < Math.min(b, a + 3.2); t += 0.8) { tone(t, 0.38, 620, { wave: 'tri', vol: 0.035, attack: 0.03, release: 0.05, pan: -0.6 }); tone(t + 0.4, 0.38, 465, { wave: 'tri', vol: 0.035, attack: 0.03, release: 0.05, pan: -0.6 }); } }
// ticks in the lists, blips for labels, a ding for fact boxes
CUES.ticks.forEach(([t, ok]) => { if (ok) blip(t, 84, 0.12, 0.3); else { tone(t, 0.1, midi(55), { duty: 0.25, vol: 0.13 }); tone(t + 0.11, 0.16, midi(55), { duty: 0.25, vol: 0.13 }); } });
CUES.labels.forEach((t, i) => blip(t, 81 + (i % 4) * 2, 0.08, i % 2 ? 0.45 : -0.45));
CUES.facts.forEach((t) => { tone(t, 0.3, midi(83), { wave: 'tri', vol: 0.14, decay: 0.18 }); tone(t + 0.08, 0.4, midi(86), { wave: 'tri', vol: 0.14, decay: 0.22 }); });
// the end card: a held low note under it, so the ending feels unfinished
if (T.card !== undefined) tone(T.card, DURATION - T.card - 0.1, midi(28), { wave: 'sine', vol: 0.3, attack: 0.05, release: 0.1, drive: 1.6 });

// ---- balance: the slow-motion and quiet bars are lifted so they are not lost next to the loud ones ----
const rms = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += L[i] * L[i] + R[i] * R[i]; return Math.sqrt(s / (2 * (b - a))); };
const barN = Math.round(BAR * SR), level = [];
for (let b = 0; b < bars; b++) level.push(rms(b * barN, Math.min(N, (b + 1) * barN)));
const loud = level.filter((_, b) => PLAN[b][0] === 'full').reduce((a, x) => a + x, 0) / PLAN.filter((p) => p[0] === 'full').length;
const WANT = { full: 1, half: 0.84, build: 0.9, slow: 0.66, stop: 0.6, dark: 0.74 };
const gain = level.map((x, b) => Math.min(3.2, Math.max(0.7, (loud * WANT[PLAN[b][0]]) / x)));
const rampN = Math.round(0.06 * SR);
for (let i = 0; i < N; i++) {
  const b = Math.min(bars - 1, Math.floor(i / barN)), into = i - b * barN;
  const prev = gain[(b + bars - 1) % bars];
  const g = into < rampN ? prev + (gain[b] - prev) * (into / rampN) : gain[b];
  L[i] *= g; R[i] *= g;
}
if (process.env.LEVELS) console.log(gain.map((g, b) => `${b}:${PLAN[b][0]}:${g.toFixed(2)}`).join(' '));

// ---- finish: limiter (which also adds a little crunch), then write a 16-bit WAV ------------
const GAIN = Number(process.env.GAIN ?? 1.3);
let peak = 0;
for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * GAIN); R[i] = Math.tanh(R[i] * GAIN); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const norm = Number(process.env.PEAK ?? 0.72) / peak;
const fade = Math.round(0.004 * SR);
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const edge = Math.min(1, i / fade, (N - 1 - i) / fade);       // no click where the loop joins
  buf.writeInt16LE(Math.round(L[i] * norm * edge * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(R[i] * norm * edge * 32767), 46 + i * 4);
}
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), `../out/part${PARTNO}/music${SONG === 'a' ? '' : '-' + SONG}.wav`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, buf);
console.log(`wrote ${path.relative(path.resolve(path.dirname(out), '../..'), out)} (${DURATION} s)`);
