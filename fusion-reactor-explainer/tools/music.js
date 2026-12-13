// Makes the soundtrack from nothing but maths: a tense, cool heist-style beat with
// drums and sound effects, all lined up with the picture by reading the same timeline.
//   node tools/music.js   ->   out/music.wav
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION, BEAT, BAR, T, CUES, LABELS, SCORE } from '../src/timeline.js';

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
const key = (t, vol = 0.1, pan = 0) => { noise(t, 0.02, { vol, decay: 0.004, hp: 0.35, lp: 0.7, pan }); tone(t, 0.012, 1900 + 500 * rnd(), { wave: 'tri', vol: vol * 0.35, decay: 0.005, pan }); };

// ---- the tune ---------------------------------------------------------------------
// D minor. 16 steps to the bar, 120 beats a minute. Chords: Dm, Bb, C, Dm.
const CHORDS = [[38, [62, 65, 69]], [34, [62, 65, 70]], [36, [60, 64, 67]], [38, [62, 65, 69]]];
const RIFF = [
  [[0, 62, 2], [3, 65, 2], [6, 67, 2], [8, 69, 3], [11, 67, 2], [14, 65, 2]],
  [[0, 62, 2], [3, 65, 2], [6, 67, 2], [8, 70, 2], [10, 69, 2], [12, 67, 2], [14, 64, 2]],
  [[0, 67, 2], [3, 69, 2], [6, 72, 2], [8, 74, 4], [12, 72, 2], [14, 69, 2]],
  [[0, 74, 3], [3, 72, 3], [6, 69, 2], [8, 65, 2], [10, 67, 2], [12, 62, 4]],
];
const STEP = BEAT / 4;
const bars = Math.round(DURATION / BAR);

function lead(t0, ri, voice, oct = 12) {
  for (const [s, m, len] of RIFF[ri]) {
    tone(t0 + s * STEP, len * STEP * 0.8, midi(m + oct), { ...voice, vib: 0.004, release: 0.04, pan: 0.15 });
    tone(t0 + s * STEP, len * STEP * 0.8, midi(m + oct) * 1.006, { ...voice, vol: voice.vol * 0.5, release: 0.04, pan: -0.25 });
    tone(t0 + s * STEP + 0.19, len * STEP * 0.6, midi(m + oct), { ...voice, vol: voice.vol * 0.2, pan: -0.55, release: 0.04 });      // echo
  }
}
function bassNote(t, m, len, vol) {
  tone(t, len, midi(m), { wave: 'tri', vol: vol * 0.44, release: 0.015 });
  tone(t, len, midi(m + 12), { wave: 'saw', vol: vol * 0.12, release: 0.015, drive: 1.5 });
}
/** Full-power groove (opening, wrap-up, ending). */
function fullGroove(t0, ci, ri, leadVol = 0.12) {
  const [root, chord] = CHORDS[ci];
  for (let s = 0; s < 16; s++) {
    const t = t0 + s * STEP;
    if (s % 4 === 0) kick(t, 0.7);
    if (s % 8 === 4) { snare(t, 0.26); clap(t, 0.2); }
    if (s % 4 === 2) { hat(t, 0.12, 0.3, true); bassNote(t, root + 12, STEP * 1.6, 0.9); } else if (s % 2 === 1) hat(t, 0.045, -0.3);
    if (s === 0 || s === 7 || s === 11) bassNote(t, root, STEP * 1.5, 0.9);
    tone(t, STEP * 0.6, midi(chord[[0, 1, 2, 1][s % 4]]), { duty: 0.125, vol: 0.04, pan: s % 2 ? 0.55 : -0.55, release: 0.03 });
  }
  if (leadVol) lead(t0, ri, { duty: 0.5, vol: leadVol });
}
/** A cooler, sneakier groove for the chapters. level 0..2 = how much is going on. */
function sneakGroove(t0, ci, level, ri = -1) {
  const [root, chord] = CHORDS[ci];
  const BASS = [0, 3, 6, 10, 12];
  for (let s = 0; s < 16; s++) {
    const t = t0 + s * STEP;
    if (s === 0 || s === 10 || (level >= 2 && s === 6)) kick(t, 0.62);
    if (level >= 1 && s % 8 === 4) clap(t, 0.2);
    if (level >= 2 && s % 8 === 4) snare(t, 0.18);
    hat(t, s % 4 === 2 ? 0.085 : s % 2 ? 0.025 : 0.045, s % 2 ? 0.4 : -0.3, level >= 1 && s === 14);
    if (BASS.includes(s)) bassNote(t, root + (s === 6 ? 12 : s === 12 ? 7 : 0), STEP * 1.3, 0.85);
    if (level >= 1 && s % 2 === 0) tone(t, STEP * 0.5, midi(chord[[0, 2, 1, 2][(s / 2) % 4]] + 12), { duty: 0.125, vol: 0.035, pan: s % 4 ? 0.5 : -0.5, release: 0.03 });
  }
  if (ri >= 0) lead(t0, ri, { duty: 0.25, vol: 0.085 });
}
/** Almost nothing: a heartbeat and a ticking pulse. */
function stealthBar(t0, ci) {
  const [root] = CHORDS[ci];
  for (let s = 0; s < 16; s++) {
    const t = t0 + s * STEP;
    if (s === 0 || s === 3 || s === 8 || s === 11) tone(t, 0.14, (x) => 48 + 40 * Math.exp(-x / 0.03), { wave: 'sine', vol: s % 8 === 0 ? 0.6 : 0.42, decay: 0.08, drive: 2 });      // heartbeat
    if (s % 2 === 0) tone(t, STEP * 0.5, midi(root + 12), { wave: 'tri', vol: 0.16, release: 0.01 });
    if (s % 4 === 2) hat(t, 0.05, 0.3);
    if (s % 4 === 0) tone(t, 0.05, midi(86 + (s === 8 ? 3 : 0)), { duty: 0.125, vol: 0.035, pan: 0.5, decay: 0.03 });
  }
}

for (let bar = 0; bar < bars; bar++) {
  const t0 = bar * BAR;
  if (bar <= 1) fullGroove(t0, 0, bar);
  else if (bar === 2) continue;                                  // the rewind: sound effects only
  else if (bar <= 5) sneakGroove(t0, bar - 3, bar === 3 ? 0 : 1, bar === 5 ? 1 : -1);          // 1 the deal
  else if (bar <= 8) sneakGroove(t0, bar - 6, 1, bar === 8 ? 0 : -1);                        // 2 stakeout
  else if (bar <= 11) sneakGroove(t0, bar - 9, 2, bar - 9);                                  // 3 getting in
  else if (bar <= 13) stealthBar(t0, bar - 12);                                              // 4 stealth...
  else if (bar === 14) { if (true) { stealthBar(t0, 2); } }                                  //   ...until spotted (effects below take over)
  else if (bar <= 17) fullGroove(t0, [0, 1, 2][bar - 15], [2, 3, 2][bar - 15], 0.11);          // wrap-up
  else fullGroove(t0, bar === 18 ? 2 : 3, bar === 18 ? 0 : 1);   // ending: C, then Dm leading back to the start
}

// ---- sound effects -------------------------------------------------------------------
crash(0, 0.2);
CUES.titleWords.forEach((t, i) => { tone(t, 0.1, (x) => 90 + 200 * Math.exp(-x / 0.03), { wave: 'tri', vol: 0.3, decay: 0.05 }); if (i === 2) impact(t, 0.6); });
// the door lock: two rising beeps = access granted
const granted = (t) => { tone(t, 0.07, midi(88), { wave: 'sine', vol: 0.16 }); tone(t + 0.1, 0.16, midi(93), { wave: 'sine', vol: 0.16, decay: 0.12 }); };
granted(T.granted); granted(T.door + 1.05);
noise(3.3, 0.4, { vol: 0.08, hp: 0.3, lp: 0.3, decay: 0.2 });                               // doors slide open
// rewind: a tape spinning backwards, then a hit as we land on day 1
impact(T.rewind, 0.9);
tone(T.rewind + 0.05, 0.9, (x) => 300 * Math.pow(6, x / 0.9) * (1 + 0.08 * Math.sin(x * 90)), { wave: 'saw', vol: 0.1, release: 0.02 });
for (let i = 0; i < 14; i++) noise(T.rewind + 0.06 + i * 0.065 * (1 - i * 0.02), 0.03, { vol: 0.12, decay: 0.008, hp: 0.6, pan: i % 2 ? 0.5 : -0.5 });
impact(T.hq, 1.0);
// every chapter banner: boom, crash and a quick flourish
CUES.chapters.forEach((t, i) => {
  impact(t, i === 0 ? 0.7 : 0.65);
  [0, 3, 7, 12].forEach((d, j) => tone(t + j * 0.05, 0.06, midi(74 + d + (i % 2) * 2), { duty: 0.25, vol: 0.08, pan: -0.3 }));
});
// hard cuts get a short radio crackle
CUES.cuts.forEach((t) => noise(t - 0.06, 0.1, { vol: 0.14, decay: 0.03, hp: 0.5, lp: 0.6 }));
// the permission letter is typed line by line, then stamped
CUES.typed.forEach((t) => { for (let i = 0; i < 6; i++) key(t + i * 0.04, 0.09, i % 2 ? 0.3 : -0.3); });
impact(T.approved, 1.0);
tone(T.approved, 0.12, (x) => 70 + 80 * Math.exp(-x / 0.02), { wave: 'sine', vol: 0.7, decay: 0.06, drive: 2.5 });
// stakeout: a sonar ping each bar, then real keyboard clatter as the command is typed
for (const t of [12.5, 14.5]) { tone(t, 0.5, midi(93), { wave: 'sine', vol: 0.09, decay: 0.2, pan: 0.4 }); tone(t + 0.25, 0.4, midi(93), { wave: 'sine', vol: 0.03, decay: 0.2, pan: -0.5 }); }
CUES.keys.forEach(([t, dur, n]) => { for (let i = 0; i < n; i++) key(t + (i / n) * dur + rnd() * 0.008, 0.11, rnd() * 0.5); key(t + dur + 0.08, 0.16, 0); });
CUES.termLines.forEach((t) => noise(t, 0.012, { vol: 0.05, decay: 0.004, hp: 0.7 }));
[62, 65, 69, 74].forEach((m, j) => tone(17.0 + j * 0.03, 0.5, midi(m + 12), { duty: 0.5, vol: 0.06, decay: 0.2, pan: j % 2 ? 0.4 : -0.4 }));
// the fake email arrives (ding), and the click
tone(18.5, 0.3, midi(88), { wave: 'sine', vol: 0.13, decay: 0.14 }); tone(18.62, 0.4, midi(93), { wave: 'sine', vol: 0.13, decay: 0.18 });
key(T.click - 0.02, 0.3, 0); impact(T.click, 1.0);
tone(T.click, 0.5, (x) => 700 * Math.pow(0.2, x / 0.5), { wave: 'saw', vol: 0.1, release: 0.03 });
impact(T.inside, 0.8);
// the flag, then the alarm
tone(T.flag, 0.08, midi(81), { duty: 0.25, vol: 0.12 }); tone(T.flag + 0.08, 0.2, midi(88), { duty: 0.25, vol: 0.12, decay: 0.12 });
impact(T.spotted, 1.1);
for (let i = 0; i < 5; i++) tone(T.spotted + i * 0.26, 0.24, i % 2 ? 660 : 880, { duty: 0.5, vol: 0.11, release: 0.01, pan: i % 2 ? 0.4 : -0.4 });
for (let s = 0; s < 10; s++) { const t = T.spotted + 0.15 + s * STEP; if (s % 2 === 0) kick(t, 0.6); snare(t + STEP / 2, 0.08 + s * 0.025); }
// wrap-up: the counters tick up, then "all fixed"
for (const sc of [SCORE.found, SCORE.fixed]) for (let i = 0; i < sc.n; i++) tone(sc.t + (i / sc.n) * 0.7, 0.03, midi(76 + i), { duty: 0.25, vol: 0.07, pan: i % 2 ? 0.4 : -0.4 });
impact(T.fixed, 1.1);
[65, 69, 72, 77].forEach((m, j) => tone(T.fixed + j * 0.02, 1.0, midi(m), { wave: 'saw', vol: 0.05, decay: 0.5, pan: j % 2 ? 0.5 : -0.5 }));
impact(T.outro, 0.9);
// labels lock on with a blip; fact boxes with a ding
LABELS.forEach((l, i) => { if (l.bracket) { tone(l.t0, 0.03, midi(96), { wave: 'sine', vol: 0.09 }); tone(l.t0 + 0.09, 0.03, midi(96), { wave: 'sine', vol: 0.09 }); tone(l.t0 + 0.18, 0.1, midi(101), { wave: 'sine', vol: 0.1, decay: 0.06 }); } else blip(l.t0, 79 + (i % 4) * 2, 0.07, i % 2 ? 0.45 : -0.45); });
CUES.facts.forEach((t) => { tone(t, 0.3, midi(81), { wave: 'tri', vol: 0.17, decay: 0.18 }); tone(t + 0.08, 0.4, midi(86), { wave: 'tri', vol: 0.17, decay: 0.22 }); });

// ---- balance: the quiet, sneaky chapters are lifted so they are not lost next to the loud parts ----
const LEVELS = [[0, 1], [3.95, 1], [4.0, 1.7], [5.95, 1.7], [6.0, 2.0], [17.95, 2.0], [18.0, 1.7], [23.95, 1.7], [24.0, 2.7], [28.55, 2.7], [28.6, 1.4], [29.95, 1.4], [30, 1], [40, 1]];
for (let i = 0, k = 0; i < N; i++) {
  const t = i / SR;
  while (k < LEVELS.length - 2 && t >= LEVELS[k + 1][0]) k++;
  const [t0, g0] = LEVELS[k], [t1, g1] = LEVELS[k + 1];
  const g = g0 + (g1 - g0) * Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  L[i] *= g; R[i] *= g;
}

// ---- finish: limiter (which also adds a little crunch), then write a 16-bit WAV ------------
const GAIN = Number(process.env.GAIN ?? 1.3);
let peak = 0;
for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * GAIN); R[i] = Math.tanh(R[i] * GAIN); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const norm = Number(process.env.PEAK ?? 0.6) / peak;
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
