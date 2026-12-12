// Makes the soundtrack from nothing but maths: a fast, punchy chiptune with drums
// and sound effects, all lined up with the picture by reading the same timeline.
//   node tools/music.js   ->   out/music.wav
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION, BEAT, BAR, T, CUES, LABELS, POPS } from '../src/timeline.js';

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
/** The phone's own buzz: a rough 160-a-second rattle. */
const buzz = (t, dur, vol = 0.2) => { tone(t, dur, 160, { duty: 0.3, vol, release: 0.02, attack: 0.004 }); tone(t, dur, 322, { wave: 'saw', vol: vol * 0.35, release: 0.02 }); };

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

function lead(t0, ci, voice, from = 0) {
  for (const [s, m, len] of MELODY[ci]) {
    if (s < from) continue;
    tone(t0 + s * STEP, len * STEP * 0.86, midi(m), { ...voice, vib: 0.004, release: 0.04, pan: 0.15 });
    tone(t0 + s * STEP, len * STEP * 0.86, midi(m) * 1.006, { ...voice, vol: voice.vol * 0.5, release: 0.04, pan: -0.25 });      // a second, slightly detuned voice makes it fatter
    tone(t0 + s * STEP + 0.15, len * STEP * 0.6, midi(m), { ...voice, vol: voice.vol * 0.22, pan: -0.55, release: 0.04 });         // echo
  }
}
function bassNote(t, m, len, vol) {
  tone(t, len, midi(m), { wave: 'tri', vol: vol * 0.42, release: 0.015 });
  tone(t, len, midi(m + 12), { wave: 'saw', vol: vol * 0.13, release: 0.015, drive: 1.5 });
  tone(t, len * 0.8, midi(m + 12) * 1.008, { duty: 0.25, vol: vol * 0.07, release: 0.015 });
}
/** Full-power groove: kick on every beat, bass bouncing between them. Used at real speed. */
function fullGroove(t0, ci, fromStep = 0, withLead = true) {
  const [root, chord] = CHORDS[ci];
  for (let s = fromStep; s < 16; s++) {
    const t = t0 + s * STEP;
    if (s % 4 === 0) kick(t, 0.7);
    if (s % 8 === 4) { snare(t, 0.3); clap(t, 0.2); }
    if (s % 4 === 2) { hat(t, 0.13, 0.3, true); bassNote(t, root + 12, STEP * 1.6, 0.9); }
    else if (s % 2 === 1) { hat(t, 0.05, -0.3); if (s % 4 === 3) bassNote(t, root, STEP * 0.8, 0.7); }
    tone(t, STEP * 0.7, midi(chord[[0, 1, 2, 1][s % 4]] + (s % 8 >= 4 ? 12 : 0)), { duty: 0.125, vol: 0.05, pan: s % 2 ? 0.55 : -0.55, release: 0.03 });
  }
  if (withLead) lead(t0, ci, { duty: 0.5, vol: 0.13 }, fromStep);
}

for (let bar = 0; bar < bars; bar++) {
  const t0 = bar * BAR;
  if (bar <= 1) { fullGroove(t0, bar); continue; }
  if (bar === 2) continue;                                   // slowing + the burst: all sound effects (below)
  if (bar === 24) { fullGroove(t0, 3); continue; }           // last bar: D, which leads back to E minor at the loop
  if (bar === 23) { fullGroove(t0, 2, 8, true); continue; }  // second half only: real speed returns on beat 3
  if (bar === 21 || bar === 22) continue;                    // "0.05 SEC" stamp and the slam shut (below)

  // ---- slow-motion chapters: half-time drums (big and heavy), busy hi-hats, growling bass ----
  const chapter = Math.floor((bar - 3) / 4);                 // 0..3, then 4 = recap
  const ci = (bar - 3) % 4;
  const [root, chord] = CHORDS[ci];
  const first = (bar - 3) % 4 === 0, last = (bar - 3) % 4 === 3;
  const recap = bar >= 19;
  for (let s = 0; s < 16; s++) {
    const t = t0 + s * STEP;
    // drums
    if (recap) { if (s % 4 === 0) kick(t, 0.66); if (s % 8 === 4) { snare(t, 0.3); clap(t, 0.18); } if (s % 2 === 1 || s % 4 === 2) hat(t, s % 4 === 2 ? 0.12 : 0.05, s % 4 === 2 ? 0.3 : -0.3, s % 4 === 2); }
    else {
      if (s === 0 || s === 10 || (chapter >= 2 && s === 7)) kick(t, 0.68);
      if (s === 8) { snare(t, 0.4); clap(t, 0.22); }
      if (!(chapter === 0 && first)) hat(t, s % 4 === 2 ? 0.1 : s % 2 ? 0.035 : 0.06, s % 2 ? 0.4 : -0.3, s % 8 === 6);
      if (last && s >= 12) snare(t, 0.14 + (s - 12) * 0.05);
      if (last && s === 15) snare(t + STEP / 2, 0.3);
    }
    // bass: steady eighth notes, jumping up an octave now and then
    if (s % 2 === 0) bassNote(t, root + (s === 6 || s === 14 ? 12 : 0), STEP * (recap ? 1.2 : 1.7), recap ? 0.9 : 0.8);
    // twinkling chord notes, higher and busier in later chapters
    if (chapter >= 1 || s % 2 === 0) tone(t, STEP * 0.7, midi(chord[[0, 1, 2, 1][s % 4]] + (chapter >= 2 && s % 8 >= 4 ? 12 : 0)), { duty: 0.125, vol: 0.045, pan: s % 2 ? 0.55 : -0.55, release: 0.03 });
  }
  // the tune comes in from chapter 2, with a different voice each chapter (rests in the bar where each chapter starts)
  if (chapter >= 1 && !first) lead(t0, ci, [{ duty: 0.25, vol: 0.09 }, { duty: 0.25, vol: 0.09 }, { duty: 0.5, vol: 0.085 }, { duty: 0.125, vol: 0.1 }, { duty: 0.5, vol: 0.11 }][chapter]);
  if (recap) lead(t0, ci, { duty: 0.5, vol: 0.11 });
}

// ---- sound effects -------------------------------------------------------------------
crash(0, 0.22);
// every real tap: a click, a tiny buzz from the phone, and a bright blip
CUES.taps.forEach((t, i) => { noise(t, 0.012, { vol: 0.3, decay: 0.003, hp: 0.5 }); buzz(t + 0.01, 0.07, 0.13); blip(t, 88 + [0, 3, 7, 10, 0, 3, 7, 10][i % 8], 0.09, i % 2 ? 0.4 : -0.4); });
// title words land with a thump
CUES.titleWords.forEach((t, i) => { tone(t, 0.1, (x) => 90 + 200 * Math.exp(-x / 0.03), { wave: 'tri', vol: 0.3, decay: 0.05 }); if (i === 2) clap(t, 0.25); });
// slowing down: everything winds down like a tape stopping...
tone(T.slowing, 0.8, (x) => 1400 * Math.pow(0.06, x / 0.8), { duty: 0.25, vol: 0.13, vib: 0.01, release: 0.05 });
tone(T.slowing, 0.8, (x) => 200 * Math.pow(0.25, x / 0.8), { wave: 'saw', vol: 0.16, release: 0.05, drive: 2 });
[3.2, 3.42, 3.7].forEach((t, i) => kick(t, 0.6 - i * 0.08));
// ...then the phone bursts open
impact(T.explode, 1.1);
[0, 0.05, 0.11, 0.18, 0.27, 0.38].forEach((d, i) => tone(T.explode + d, 0.3, midi(88 + [0, 7, 3, 10, 12, 15][i]), { wave: 'sine', vol: 0.09, decay: 0.12, pan: i % 2 ? 0.6 : -0.6 }));
noise(T.ch1 - 0.5, 0.5, { vol: 0.2, hp: 0.5, swell: true });
zip(T.ch1 - 0.4, 0.4, 200, 1600, 0.07);
// every chapter banner: boom, crash and a quick flourish
CUES.chapters.forEach((t, i) => {
  impact(t, i === 0 ? 0.75 : 0.65);
  [0, 3, 7, 12].forEach((d, j) => tone(t + j * 0.05, 0.06, midi(76 + d + (i % 2) * 2), { duty: 0.25, vol: 0.09, pan: -0.3 }));
});
// the touch grid's scan sweeping past (a soft zip every bar of chapter 1), then the touch itself
for (const t of [4.8, 6.4, 8.0, 9.6]) zip(t - 0.3, 0.3, 500, 2400, 0.035, 0.5);
tone(T.contact, 0.5, (x) => 60 + 60 * Math.exp(-x / 0.08), { wave: 'sine', vol: 0.5, decay: 0.2, drive: 2 });
noise(T.contact, 0.05, { vol: 0.22, decay: 0.012, lp: 0.5 });
tone(7.2, 0.1, midi(64), { duty: 0.25, vol: 0.08 }); tone(7.32, 0.16, midi(59), { duty: 0.25, vol: 0.08 });        // "missed it"
impact(T.caught, 0.9);
[0, 4, 7, 12, 16].forEach((d, j) => tone(T.caught + j * 0.045, 0.07, midi(76 + d), { duty: 0.25, vol: 0.12 }));   // "got it!"
// the signal racing along its wires
zip(T.caught + 0.2, 2.6, 300, 1500, 0.03, -0.4);
zip(11.0, 1.4, 1800, 260, 0.05, 0.4);
zip(T.ch3, 1.0, 300, 2200, 0.05, -0.4);
zip(T.ch4, 0.8, 1800, 200, 0.05, 0.4);
// the chip "thinking": a patter of random bleeps
impact(T.chipHit, 0.7);
for (let t = T.chipHit + 0.1; t < T.ch3 - 0.05; t += STEP) if (rnd() > -0.3) tone(t, 0.03, midi(84 + Math.floor((rnd() * 0.5 + 0.5) * 5) * 3), { duty: 0.125, vol: 0.035, pan: rnd() * 0.8 });
// the screen lights up
impact(T.pixelHit, 0.9);
[76, 79, 83, 88].forEach((m, j) => tone(T.pixelHit + j * 0.02, 0.6, midi(m), { duty: 0.5, vol: 0.07, decay: 0.25, pan: j % 2 ? 0.4 : -0.4 }));
// the buzz motor: three big "BZZ"s, then a steady slow-motion throb
impact(T.buzzStart, 0.8);
POPS.filter((p) => p.text === 'BZZ').forEach((p) => buzz(p.t, 0.28, 0.2));
for (let t = 27.2; t < T.recap - 0.1; t += BEAT) buzz(t, 0.12, 0.07);
// recap: the chain replays as a rising run of blips, then the stamp
[30.8, 31.15, 31.5, 32.0].forEach((t, i) => blip(t, 76 + i * 5, 0.13, i % 2 ? 0.4 : -0.4));
buzz(32.0, 0.3, 0.12);
impact(T.stamp, 1.2);
[64, 71, 76, 79, 83].forEach((m, j) => tone(T.stamp + j * 0.015, 1.3, midi(m), { wave: 'saw', vol: 0.055, decay: 0.6, pan: j % 2 ? 0.5 : -0.5 }));
for (let s = 0; s < 8; s++) snare(T.stamp + 0.8 + s * STEP, 0.08 + s * 0.035);      // drum roll into the slam
// outro: slam shut, then a rising charge back to real speed
impact(T.outro, 1.2);
for (let t = T.outro; t < 36.75; t += BEAT) { kick(t, 0.6); bassNote(t, 38, BEAT * 0.8, 0.8); }
for (let t = 36.8; t < T.real - 0.01; t += BEAT / 2) { kick(t, 0.55); snare(t + BEAT / 4, 0.1 + (t - 36.8) * 0.3); }
tone(T.outro, 2.4, (x) => 110 * Math.pow(8, x / 2.4), { wave: 'saw', vol: 0.05, attack: 1.2, release: 0.02 });
noise(T.outro + 0.4, 2.0, { vol: 0.26, hp: 0.4, swell: true });
impact(T.real, 1.0);
// labels pop with a two-note blip; fact boxes with a ding
LABELS.forEach((l, i) => blip(l.t0, 81 + (i % 4) * 2, 0.08, i % 2 ? 0.45 : -0.45));
CUES.facts.forEach((t) => { tone(t, 0.3, midi(83), { wave: 'tri', vol: 0.18, decay: 0.18 }); tone(t + 0.08, 0.4, midi(88), { wave: 'tri', vol: 0.18, decay: 0.22 }); });

// ---- finish: limiter (which also adds a little crunch), then write a 16-bit WAV ------------
const GAIN = Number(process.env.GAIN ?? 1.3);
let peak = 0;
for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * GAIN); R[i] = Math.tanh(R[i] * GAIN); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const norm = Number(process.env.PEAK ?? 0.66) / peak;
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
