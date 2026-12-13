// Makes the soundtrack from nothing but maths: a fast, driving chiptune with drums and
// sound effects, calmer under the slow-motion parts, with builds and drops that land on
// the big moments. It reads the same timeline as the picture, so every hit lines up.
//   node tools/music.js   ->   out/music.wav
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION, BEAT, BAR, T, CUES, SLOW } from '../src/timeline.js';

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
// One chord per bar: E minor, C, G, D. 16 steps to the bar, 150 beats a minute.
const CHORDS = [[40, [64, 67, 71]], [36, [64, 67, 72]], [43, [62, 67, 71]], [38, [62, 66, 69]]];
const MELODY = [
  [[0, 76, 2], [2, 76, 1], [3, 79, 2], [6, 76, 2], [8, 83, 2], [10, 81, 2], [12, 79, 2], [14, 76, 2]],
  [[0, 76, 2], [2, 76, 1], [3, 79, 2], [6, 76, 2], [8, 84, 3], [11, 83, 1], [12, 79, 4]],
  [[0, 74, 2], [2, 74, 1], [3, 79, 2], [6, 74, 2], [8, 83, 2], [10, 79, 2], [12, 86, 4]],
  [[0, 74, 2], [2, 78, 2], [4, 81, 2], [6, 78, 2], [8, 86, 2], [10, 85, 1], [11, 86, 1], [12, 81, 2], [14, 78, 2]],
];
const STEP = BEAT / 4;
const bars = Math.round(DURATION / BAR);

function lead(t0, ci, voice, up = 0) {
  for (const [s, m, len] of MELODY[ci]) {
    tone(t0 + s * STEP, len * STEP * 0.86, midi(m + up), { ...voice, vib: 0.004, release: 0.04, pan: 0.15 });
    tone(t0 + s * STEP, len * STEP * 0.86, midi(m + up) * 1.006, { ...voice, vol: voice.vol * 0.5, release: 0.04, pan: -0.25 });   // a second, slightly detuned voice makes it fatter
    tone(t0 + s * STEP + 0.15, len * STEP * 0.6, midi(m + up), { ...voice, vol: voice.vol * 0.22, pan: -0.55, release: 0.04 });      // echo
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

// what each of the 34 bars plays
const PLAN = [];
const set = (b, style, opts = {}) => { PLAN[b] = [style, opts]; };
set(0, 'full'); set(1, 'full');                                             // hook
set(2, 'half', { thin: true, fill: true }); set(3, 'full', { tune: false });  // the bottle, then it bursts open
set(4, 'half'); set(5, 'half', { tune: true });                             // 1 fuel
set(6, 'slow'); set(7, 'slow');                                             //   slow motion: they push apart
set(8, 'build');
set(9, 'half', { heavy: true }); set(10, 'full', { tune: false }); set(11, 'full');   // 2 heat: three heaters, each louder
set(12, 'full', { big: true });                                             //   150 million degrees
set(13, 'slow', { rise: true }); set(14, 'slow');                           //   slow motion: fusion
set(15, 'half'); set(16, 'half', { tune: true }); set(17, 'half', { tune: true }); set(18, 'half', { tune: true, fill: true });   // 3 magnets
set(19, 'half', { heavy: true, tune: true, voice: 0.5 }); set(20, 'half', { heavy: true, tune: true, voice: 0.5, fill: true });
set(21, 'slow'); set(22, 'slow', { rise: true });                           // 4 slow motion: neutrons
set(23, 'full', { tune: false }); set(24, 'full'); set(25, 'full'); set(26, 'full', { big: true });   //   boiler, turbine, generator, power
set(27, 'half', { thin: true }); set(28, 'half', { thin: true, fill: true });   // 5 is it real yet?
set(29, 'stop');                                                            //   not yet
set(30, 'half', { tune: true }); set(31, 'half', { tune: true, heavy: true, fill: true });   //   why keep trying
set(32, 'full'); set(33, 'full');                                           // the whole chain, and round again

for (let b = 0; b < bars; b++) {
  const t0 = b * BAR, ci = b === bars - 1 ? 3 : b % 4, [style, o] = PLAN[b];       // the last bar is D, which leads back to E minor at the loop
  if (style === 'full') full(t0, ci, o);
  else if (style === 'half') half(t0, ci, o);
  else if (style === 'slow') slow(t0, ci, o);
  else if (style === 'build') build(t0, ci);
  else if (style === 'stop') {
    // the music drops out: one low note and two falling ones
    tone(t0, BAR, midi(28), { wave: 'sine', vol: 0.4, attack: 0.02, release: 0.2, drive: 1.6 });
    tone(t0 + 0.4, 0.35, midi(67), { duty: 0.25, vol: 0.11 }); tone(t0 + 0.8, 0.6, midi(64), { duty: 0.25, vol: 0.11, vib: 0.01 });
    for (const s of [8, 12, 14, 15]) snare(t0 + s * STEP, 0.1 + s * 0.012);
  }
}

// ---- sound effects -------------------------------------------------------------------
crash(0, 0.22);
// title words land with a thump
CUES.titleWords.forEach((t, i) => { tone(t, 0.1, (x) => 90 + 200 * Math.exp(-x / 0.03), { wave: 'tri', vol: 0.3, decay: 0.05 }); if (i === 2) clap(t, 0.25); });
// every chapter banner: boom, crash and a quick flourish
CUES.chapters.forEach((t, i) => {
  impact(t, 0.7);
  [0, 3, 7, 12].forEach((d, j) => tone(t + j * 0.05, 0.06, midi(76 + d + (i % 2) * 2), { duty: 0.25, vol: 0.09, pan: -0.3 }));
});
// the biggest moments
CUES.bigHits.forEach((t) => impact(t, 1.15));
// hard cuts: a quick breath of noise into a thump
CUES.cuts.forEach((t) => { noise(t - 0.22, 0.22, { vol: 0.16, hp: 0.5, swell: true }); tone(t, 0.12, (x) => 70 + 120 * Math.exp(-x / 0.03), { wave: 'sine', vol: 0.4, decay: 0.06, drive: 2 }); });
// whip pans
for (const t of [25.4, 38.1, 39.7, 52.8]) { noise(t, 0.7, { vol: 0.2, hp: 0.3, lp: 0.5, decay: 0.25, attack: 0.25 }); zip(t, 0.6, 300, 1800, 0.05); }
// slow motion: everything winds down like a tape stopping, and spins back up at the end
SLOW.forEach(([a, b]) => {
  tone(a - 0.4, 0.5, (x) => 1400 * Math.pow(0.06, x / 0.5), { duty: 0.25, vol: 0.12, vib: 0.01, release: 0.05 });
  tone(a - 0.4, 0.5, (x) => 200 * Math.pow(0.25, x / 0.5), { wave: 'saw', vol: 0.15, release: 0.05, drive: 2 });
  tone(b - 0.35, 0.35, (x) => 180 * Math.pow(9, x / 0.35), { duty: 0.25, vol: 0.1, release: 0.02 });
  noise(b - 0.5, 0.5, { vol: 0.2, hp: 0.5, swell: true });
});
// the machine bursts open: a spray of chimes
[0, 0.05, 0.11, 0.18, 0.27, 0.38].forEach((d, i) => tone(T.burst + d, 0.3, midi(88 + [0, 7, 3, 10, 12, 15][i]), { wave: 'sine', vol: 0.09, decay: 0.12, pan: i % 2 ? 0.6 : -0.6 }));
// the pellet gun: four quick shots
[0, 0.2, 0.4, 0.6].forEach((d) => { noise(T.inject + d, 0.05, { vol: 0.3, decay: 0.012, hp: 0.3 }); zip(T.inject + d, 0.12, 1800, 400, 0.09, 0.3); });
// gas fills the ring: a soft rising breath
noise(T.gas, 0.8, { vol: 0.16, lp: 0.3, hp: 0.2, decay: 0.4, attack: 0.3 });
// the two nuclei push apart: a rubbery "boing"
tone(T.bounce, 0.5, (x) => 220 * (1 + 0.9 * Math.exp(-x / 0.08) * Math.cos(x * 60)), { wave: 'tri', vol: 0.3, decay: 0.2 });
impact(T.bounce, 0.6);
// heating: the temperature climbs (a rising tone), the beam gun buzzes, the microwave tubes hum
tone(T.ch2 + 0.4, T.hot - T.ch2 - 0.4, (x) => 160 * Math.pow(6, x / (T.hot - T.ch2 - 0.4)), { wave: 'tri', vol: 0.05, attack: 0.3, release: 0.02, vib: 0.01 });
for (let t = T.ch2 + 0.4; t < T.beam - 0.05; t += STEP * 2) tone(t, 0.05, midi(52), { wave: 'saw', vol: 0.1, drive: 2, pan: -0.3 });
tone(T.beam, T.waves - T.beam, 98, { wave: 'saw', vol: 0.09, drive: 3, attack: 0.02, release: 0.05, vib: 0.02, pan: 0.4 });
zip(T.beam, 0.3, 200, 2400, 0.1, 0.4);
tone(T.waves, T.hot - T.waves, 330, { duty: 0.125, vol: 0.05, vib: 0.03, attack: 0.05, release: 0.05, pan: -0.4 });
tone(T.waves, T.hot - T.waves, 495, { wave: 'sine', vol: 0.05, vib: 0.03, attack: 0.05, release: 0.05, pan: -0.4 });
[64, 71, 76, 79, 83].forEach((m, j) => tone(T.hot + j * 0.015, 1.3, midi(m), { wave: 'saw', vol: 0.055, decay: 0.6, pan: j % 2 ? 0.5 : -0.5 }));
// fusion: a bright chord blooms out of the hit, and the neutron zips away
[76, 79, 83, 88, 91].forEach((m, j) => tone(T.fuse + j * 0.03, 1.4, midi(m), { duty: 0.5, vol: 0.075, decay: 0.6, pan: j % 2 ? 0.4 : -0.4 }));
zip(T.fuse + 0.05, 0.7, 500, 4000, 0.08, 0.5);
// magnets: a hum as each kind is shown, then an icy shimmer at the cold plant
for (const t of [T.ch3, T.ch3 + 0.8, T.rings + 0.4]) tone(t, 0.5, 55, { wave: 'saw', vol: 0.16, drive: 2.5, decay: 0.3 });
[0, 0.07, 0.14, 0.21, 0.28].forEach((d, i) => tone(T.coldPlant + d, 0.5, midi(95 - i * 2), { wave: 'sine', vol: 0.07, decay: 0.25, pan: i % 2 ? 0.6 : -0.6 }));
tone(T.extremes, 1.2, midi(100), { wave: 'sine', vol: 0.05, decay: 0.6, pan: 0.6 }); tone(T.extremes, 1.2, midi(33), { wave: 'saw', vol: 0.12, decay: 0.6, drive: 2, pan: -0.5 });
// neutrons hitting the wall: soft ticks, getting busier
for (let t = T.ch4 + 0.5; t < T.boiler; t += 0.2 - (t - T.ch4) * 0.03) tone(t, 0.03, midi(90 + Math.floor((rnd() * 0.5 + 0.5) * 4) * 3), { wave: 'sine', vol: 0.05, pan: rnd() * 0.8 });
// boiler hiss, turbine spinning up, the generator's hum, and the lights coming on
noise(T.boiler, 1.4, { vol: 0.14, hp: 0.7, decay: 0.6, attack: 0.1 });
tone(T.turbine - 0.4, T.notYet - T.turbine + 0.4, (x) => 90 + 330 * (1 - Math.exp(-x / 1.2)), { wave: 'tri', vol: 0.045, attack: 0.3, release: 0.4, vib: 0.004, pan: -0.3 });
tone(T.generator, T.notYet - T.generator, 100, { wave: 'saw', vol: 0.04, attack: 0.3, release: 0.4, drive: 2, pan: 0.3 });
[64, 68, 71, 76, 80, 83].forEach((m, j) => tone(T.power + j * 0.04, 1.2, midi(m), { duty: 0.5, vol: 0.07, decay: 0.5, pan: j % 2 ? 0.5 : -0.5 }));
// "not yet": the machines wind down
tone(T.notYet, 1.2, (x) => 420 * Math.pow(0.15, x / 1.2), { wave: 'tri', vol: 0.12, release: 0.1 });
// ticks and crosses in the lists
CUES.ticks.forEach(([t, ok]) => { if (ok) blip(t, 84, 0.12, 0.3); else { tone(t, 0.12, midi(52), { duty: 0.25, vol: 0.14 }); tone(t + 0.13, 0.22, midi(47), { duty: 0.25, vol: 0.14 }); } });
// labels pop with a two-note blip; fact boxes with a ding
CUES.labels.forEach((t, i) => blip(t, 81 + (i % 4) * 2, 0.08, i % 2 ? 0.45 : -0.45));
CUES.facts.forEach((t) => { tone(t, 0.3, midi(83), { wave: 'tri', vol: 0.16, decay: 0.18 }); tone(t + 0.08, 0.4, midi(88), { wave: 'tri', vol: 0.16, decay: 0.22 }); });
// outro: a rising charge into the loop
noise(T.outro + 0.4, 1.2, { vol: 0.22, hp: 0.4, swell: true });

// ---- balance: the slow-motion and quiet bars are lifted so they are not lost next to the loud ones ----
const rms = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += L[i] * L[i] + R[i] * R[i]; return Math.sqrt(s / (2 * (b - a))); };
const barN = Math.round(BAR * SR), level = [];
for (let b = 0; b < bars; b++) level.push(rms(b * barN, Math.min(N, (b + 1) * barN)));
const loud = level.filter((_, b) => PLAN[b][0] === 'full').reduce((a, x) => a + x, 0) / PLAN.filter((p) => p[0] === 'full').length;
const WANT = { full: 1, half: 0.84, build: 0.9, slow: 0.66, stop: 0.6 };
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
const norm = Number(process.env.PEAK ?? 0.61) / peak;
const fade = Math.round(0.004 * SR);
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const edge = Math.min(1, i / fade, (N - 1 - i) / fade);       // no click where the loop joins
  buf.writeInt16LE(Math.round(L[i] * norm * edge * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(R[i] * norm * edge * 32767), 46 + i * 4);
}
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../out/music.wav');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, buf);
console.log('wrote out/music.wav', `(${DURATION} s)`);
