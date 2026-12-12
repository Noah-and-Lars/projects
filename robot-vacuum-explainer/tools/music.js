// Makes the soundtrack from nothing but maths: a chiptune, drums and sound
// effects, all lined up with the picture by reading the same timeline.
//   node tools/music.js   ->   out/music.wav
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION, BEAT, BAR, T, CUES, LABELS, speedAt, SLOW, LASER_HZ } from '../src/timeline.js';

const SR = 44100;
const N = Math.round(DURATION * SR);
const L = new Float32Array(N), R = new Float32Array(N);
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
let seed = 12345;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };

function add(i, v, pan) { if (i >= 0 && i < N) { L[i] += v * (1 - Math.max(0, pan)); R[i] += v * (1 + Math.min(0, pan)); } }

// band-limited step, so square waves do not sound harsh
function blep(ph, dt) {
  if (ph < dt) { const x = ph / dt; return x + x - x * x - 1; }
  if (ph > 1 - dt) { const x = (ph - 1) / dt; return x * x + x + x + 1; }
  return 0;
}
/** One note. freq may be a number or a function of time-since-start. */
function tone(t0, dur, freq, { wave = 'square', duty = 0.5, vol = 0.2, pan = 0, attack = 0.004, release = 0.03, decay = 0, vib = 0 } = {}) {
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
    a += lp * (x - a);                    // low-pass
    b += hp * (a - b);                    // b follows the lows; (a - b) removes them
    const s = hp > 0 ? a - b : a;
    const env = swell ? Math.pow(t / dur, 2) : Math.min(1, t / attack) * Math.exp(-t / decay);
    add(i0 + i, s * env * vol, pan);
  }
}
const kick = (t, vol = 0.55) => { tone(t, 0.16, (x) => 45 + 120 * Math.exp(-x / 0.035), { wave: 'sine', vol, decay: 0.09, release: 0.02 }); noise(t, 0.02, { vol: vol * 0.25, decay: 0.006 }); };
const snare = (t, vol = 0.32) => { noise(t, 0.16, { vol, decay: 0.05, lp: 0.7, hp: 0.25 }); tone(t, 0.06, (x) => 190 + 60 * Math.exp(-x / 0.02), { wave: 'tri', vol: vol * 0.6, decay: 0.03 }); };
const hat = (t, vol = 0.1, pan = 0.3) => noise(t, 0.05, { vol, pan, decay: 0.012, hp: 0.9 });
const crash = (t, vol = 0.3) => noise(t, 1.2, { vol, decay: 0.32, hp: 0.6 });
const blip = (t, m, vol = 0.14, pan = 0) => { tone(t, 0.045, midi(m), { duty: 0.25, vol, pan }); tone(t + 0.05, 0.07, midi(m + 5), { duty: 0.25, vol, pan }); };

// ---- the tune ---------------------------------------------------------------------
// One chord per bar: A minor, F, C, G, round and round. 16 steps to the bar.
const CHORDS = [[45, [57, 60, 64]], [41, [57, 60, 65]], [48, [60, 64, 67]], [43, [59, 62, 67]]];
const MELODY = [
  [[0, 76, 2], [2, 81, 2], [4, 79, 2], [6, 76, 2], [8, 72, 3], [11, 74, 1], [12, 76, 4]],
  [[0, 77, 2], [2, 81, 2], [4, 79, 2], [6, 77, 2], [8, 72, 3], [11, 74, 1], [12, 72, 4]],
  [[0, 76, 2], [2, 79, 2], [4, 84, 3], [7, 83, 1], [8, 79, 2], [10, 76, 2], [12, 79, 4]],
  [[0, 74, 2], [2, 79, 2], [4, 83, 2], [6, 81, 2], [8, 79, 2], [10, 74, 2], [12, 71, 2], [14, 74, 2]],
];
const STEP = BEAT / 4;
const bars = Math.round(DURATION / BAR);
for (let bar = 0; bar < bars; bar++) {
  const t0 = bar * BAR;
  const [root, chord] = CHORDS[bar % 4];
  const hook = bar < 2, slowing = bar === 2, reveal = bar === 3, recap = bar === 16 || bar === 17, outro = bar >= 18;
  if (slowing) continue;                         // the slow-down bar is all sound effects (below)
  const chapter = bar >= 4 && bar < 16;
  const energy = hook ? 1 : reveal ? 0.7 : chapter ? 0.72 : recap ? 0.8 : 0.9;

  // bass
  for (let s = 0; s < 16; s += 2) {
    if (reveal && s % 4 !== 0) continue;
    if (outro && bar === 19 && s < 8) continue;
    const oct = s % 8 === 6 ? 12 : 0;
    tone(t0 + s * STEP, STEP * 1.7, midi(root + oct), { wave: 'tri', vol: 0.34 * energy, release: 0.02 });
    tone(t0 + s * STEP, STEP * 1.2, midi(root + oct + 12), { duty: 0.25, vol: 0.05 * energy, release: 0.02 });
  }
  // twinkly chord notes
  for (let s = 0; s < 16; s += reveal ? 2 : 1) {
    const note = chord[[0, 1, 2, 1][s % 4]] + (s % 8 >= 4 ? 12 : 0);
    tone(t0 + s * STEP, STEP * 0.8, midi(note), { duty: 0.125, vol: 0.05 * energy, pan: s % 2 ? 0.5 : -0.5, release: 0.04 });
  }
  // melody (rests in bars where a chapter starts with a big hit, comes back with a different voice each chapter)
  if (!reveal && !(outro && bar === 18)) {
    const voice = hook || bar === 19 ? { duty: 0.5, vol: 0.15 } : [{ duty: 0.25, vol: 0.11 }, { duty: 0.5, vol: 0.10 }, { duty: 0.125, vol: 0.12 }, { duty: 0.25, vol: 0.11 }][Math.floor((bar - 4) / 3) % 4] ?? { duty: 0.25, vol: 0.11 };
    for (const [s, m, len] of MELODY[bar % 4]) {
      if (bar === 19 && s < 8) continue;
      tone(t0 + s * STEP, len * STEP * 0.9, midi(m), { ...voice, vib: 0.004, release: 0.05, pan: 0.15 });
      tone(t0 + s * STEP + 0.19, len * STEP * 0.7, midi(m), { ...voice, vol: voice.vol * 0.25, pan: -0.5, release: 0.05 });   // echo
    }
  }
  // drums
  for (let s = 0; s < 16; s++) {
    const t = t0 + s * STEP;
    if (reveal) { if (s === 0 || s === 8) kick(t, 0.5); if (s === 12) snare(t, 0.2); if (s % 2 === 0) hat(t, 0.06, s % 4 ? 0.3 : -0.2); continue; }
    if (outro) continue;                         // the outro has its own speeding-up drums (below)
    if (s % 4 === 0) kick(t, 0.5 * energy + 0.1);
    if (s % 8 === 4) snare(t, 0.3 * energy);
    if (s % 2 === 0) hat(t, (s % 4 === 2 ? 0.1 : 0.06) * energy, s % 4 === 2 ? 0.35 : -0.2);
    if (hook && s % 2 === 1) hat(t, 0.04, 0.2);
    if (s === 14 && bar % 4 === 3) { snare(t, 0.2); snare(t + STEP, 0.26); }
  }
}

// ---- sound effects -------------------------------------------------------------------
// the vacuum's own whir, only at real speed; its pitch drops as time slows
{
  let a = 0, b = 0, ph = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR, k = speedAt(t);
    const amt = Math.max(0, (k - 0.2) / 0.8);
    if (amt <= 0) continue;
    const x = rnd(); a += 0.25 * (x - a); b += 0.02 * (a - b);
    ph += (95 * Math.pow(k, 0.7)) / SR; if (ph >= 1) ph -= 1;
    const fadeIn = t > 36 ? 1 : Math.min(1, t / 0.02 + 0.6);
    const s = ((a - b) * 0.5 + (2 * ph - 1) * 0.05) * amt * amt * 0.5 * fadeIn;
    add(i, s, 0);
  }
}
crash(0, 0.2);
// title words land with a thump
CUES.titleWords.forEach((t, i) => { tone(t, 0.09, (x) => 110 + 160 * Math.exp(-x / 0.03), { wave: 'tri', vol: 0.3, decay: 0.05 }); blip(t, 76 + [0, 3, 7, 10, 12][i], 0.1, i % 2 ? 0.3 : -0.3); });
// slowing down: a long falling whistle, and drum hits that get further apart
tone(T.slowing, 1.7, (x) => 1200 * Math.pow(0.11, x / 1.7), { duty: 0.25, vol: 0.13, vib: 0.01, release: 0.2 });
tone(T.slowing, 1.9, (x) => 160 * Math.pow(0.35, x / 1.9), { wave: 'tri', vol: 0.3, release: 0.1 });
[4.0, 4.28, 4.64, 5.1, 5.66].forEach((t, i) => { kick(t, 0.5 - i * 0.05); if (i % 2) snare(t, 0.2); });
noise(T.reveal - 0.5, 0.5, { vol: 0.16, hp: 0.5, swell: true });
// every chapter banner: boom, crash and a quick three-note flourish
CUES.chapters.forEach((t, i) => {
  kick(t, 0.6); crash(t, i === 0 ? 0.3 : 0.2);
  noise(t - 0.25, 0.25, { vol: 0.1, hp: 0.6, swell: true });
  if (t !== T.outro) [0, 4, 7].forEach((d, j) => tone(t + j * 0.06, 0.07, midi(84 + d + (i % 2) * 2), { duty: 0.25, vol: 0.1, pan: -0.3 }));
});
// a soft tick for every turn of the roller while in slow motion (one per beat)
for (let t = T.reveal; t < T.outro - 0.01; t += BEAT) noise(t, 0.02, { vol: 0.09, decay: 0.004, hp: 0.8, pan: -0.4 });
CUES.flicks.forEach((t) => { tone(t, 0.09, (x) => 300 + 1500 * (x / 0.09), { duty: 0.25, vol: 0.14, pan: 0.3 }); noise(t, 0.08, { vol: 0.12, decay: 0.03, hp: 0.5 }); });
// labels pop with a two-note blip; in the recap they climb a scale
LABELS.forEach((l, i) => {
  const recapIndex = l.t0 >= T.recap ? LABELS.filter((x) => x.t0 >= T.recap).indexOf(l) : -1;
  blip(l.t0, recapIndex >= 0 ? 72 + [0, 2, 4, 7, 9, 12, 14][recapIndex] : 79 + (i % 3) * 2, 0.12, i % 2 ? 0.4 : -0.4);
});
CUES.facts.forEach((t) => { tone(t, 0.3, midi(81), { wave: 'tri', vol: 0.2, decay: 0.18 }); tone(t + 0.09, 0.4, midi(88), { wave: 'tri', vol: 0.2, decay: 0.22 }); });
// the laser "pings" once per turn in chapter 4
for (let t = 27.0; t < T.recap - 0.2; t += SLOW / LASER_HZ) tone(t, 0.12, midi(96), { wave: 'sine', vol: 0.07, decay: 0.07, pan: 0.5 });
// outro: drums double up as the speed doubles, with a rising whoosh
for (let t = 36; t < 37; t += BEAT) kick(t, 0.5);
for (let t = 37; t < 38; t += BEAT / 2) { kick(t, 0.45); hat(t + BEAT / 4, 0.07); }
for (let t = 38; t < 39; t += BEAT / 4) { kick(t, 0.3 + (t - 38) * 0.2); snare(t, 0.12 + (t - 38) * 0.2); }
tone(36, 3, (x) => 110 * Math.pow(8, x / 3), { wave: 'saw', vol: 0.05, attack: 1.5, release: 0.02 });
noise(36.5, 2.5, { vol: 0.2, hp: 0.4, swell: true });
CUES.doubles.forEach((t, i) => [0, 5, 12].forEach((d, j) => tone(t + j * 0.05, 0.06, midi(76 + i * 5 + d), { duty: 0.25, vol: 0.14 })));
crash(CUES.realSpeed, 0.34); kick(CUES.realSpeed, 0.7);
for (let s = 0; s < 8; s++) { const t = 39 + s * STEP; if (s % 4 === 0) kick(t, 0.6); if (s === 4) snare(t, 0.3); if (s % 2 === 0) hat(t, 0.08); }

// ---- finish: gentle limiter, then write a 16-bit WAV ------------------------------------
const GAIN = Number(process.env.GAIN ?? 1.5);
let peak = 0;
for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * GAIN); R[i] = Math.tanh(R[i] * GAIN); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
const norm = 0.70 / peak;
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
