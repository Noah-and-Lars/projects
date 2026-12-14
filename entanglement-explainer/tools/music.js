// Makes the soundtrack from nothing but maths (no samples, no existing song): a tense space track in
// D minor at 115.2 BPM (12 bars = exactly 25 s, so it loops with the picture). Wide pads, a pulsing bass,
// a glassy arpeggio, drums only where the story pushes. Sound effects sit on notes of the same key.
// It reads the same timeline as the picture, so every hit lines up.
//   node tools/music.js   ->   out/music.wav (music + effects) and out/fx.wav (effects only, quieter)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION, BEAT, BAR, T, CUES } from '../src/timeline.js';

const SR = 44100;
const N = Math.round(DURATION * SR);
const BUS = { mus: [new Float32Array(N), new Float32Array(N)], fx: [new Float32Array(N), new Float32Array(N)] };
let L = BUS.mus[0], R = BUS.mus[1];
const to = (name) => { [L, R] = BUS[name]; };
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
let seed = 24680;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };

function add(i, v, pan) { i = ((i % N) + N) % N; { L[i] += v * (1 - Math.max(0, pan)); R[i] += v * (1 + Math.min(0, pan)); } }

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
// One chord per bar, D minor: Dm, Bb, F, C (the last bar is C, which leads back to Dm at the loop).
const CHORDS = [[38, [62, 65, 69]], [34, [62, 65, 70]], [41, [60, 65, 69]], [36, [60, 64, 67]]];
const STEP = BEAT / 4;
const bars = Math.round(DURATION / BAR);

function bassNote(t, m, len, vol) {
  tone(t, len, midi(m), { wave: 'tri', vol: vol * 0.45, release: 0.02 });
  tone(t, len, midi(m + 12), { wave: 'saw', vol: vol * 0.1, release: 0.02, drive: 1.4 });
}
/** a slow, wide pad: three detuned voices per note, soft attack */
function pad(t0, chord, len, vol) {
  chord.forEach((m, k) => {
    for (const [d, p] of [[1, -0.6], [1.004, 0.6], [0.997, 0]]) tone(t0, len, midi(m - 12) * d, { wave: 'saw', vol: vol * 0.33, attack: 0.35, release: 0.4, pan: p * (k - 1 || 0.5) });
    tone(t0, len, midi(m), { wave: 'tri', vol: vol * 0.4, attack: 0.5, release: 0.4, vib: 0.004, pan: (k - 1) * 0.5 });
  });
}
const arp = (t, chord, s, vol = 0.05) => { const m = chord[[0, 1, 2, 1, 2, 0, 1, 2][s % 8]] + (s % 16 >= 8 ? 12 : 0);
  tone(t, STEP * 0.6, midi(m), { wave: 'sine', vol, pan: s % 2 ? 0.5 : -0.5, decay: 0.12, release: 0.05 });
  tone(t + 0.19, STEP * 0.5, midi(m), { wave: 'sine', vol: vol * 0.35, pan: s % 2 ? -0.5 : 0.5, decay: 0.1, release: 0.05 }); };

/** one bar. drums: 'full' | 'half' | 'tick' | null; bass: 'pulse' | 'held' | null */
function bar(b, { drums = null, bass = 'pulse', arpVol = 0.05, padVol = 0.11, lead = false, rise = false } = {}) {
  const t0 = b * BAR, [root, chord] = CHORDS[b % 4];
  if (padVol) pad(t0, chord, BAR, padVol);
  for (let s = 0; s < 16; s++) {
    const t = t0 + s * STEP;
    if (arpVol) arp(t, chord, s, arpVol);
    if (bass === 'pulse' && s % 2 === 0) bassNote(t, root, STEP * 1.6, s % 8 === 0 ? 0.95 : 0.7);
    if (drums === 'full') { if (s % 4 === 0) kick(t, 0.7); if (s % 8 === 4) { snare(t, 0.32); clap(t, 0.16); } hat(t, s % 2 ? 0.035 : 0.07, s % 2 ? 0.35 : -0.3, s % 4 === 2); }
    if (drums === 'half') { if (s === 0 || s === 10) kick(t, 0.65); if (s === 8) snare(t, 0.34); if (s % 2 === 0) hat(t, 0.05, 0.3); }
    if (drums === 'tick') { hat(t, s % 4 === 0 ? 0.07 : 0.03, s % 2 ? 0.4 : -0.4); if (s === 0) kick(t, 0.5); }
  }
  if (bass === 'held') { tone(t0, BAR * 0.98, midi(root), { wave: 'sine', vol: 0.32, attack: 0.05, release: 0.1, drive: 1.5 }); }
  if (lead) {
    // a slow, sad four-note line on top, high and glassy
    const notes = [[0, chord[2] + 12, 6], [6, chord[1] + 12, 2], [8, chord[0] + 12, 4], [12, chord[1] + 12, 4]];
    for (const [s, m, len] of notes) { tone(t0 + s * STEP, len * STEP * 0.9, midi(m), { wave: 'tri', vol: 0.07, attack: 0.02, release: 0.15, vib: 0.006, pan: 0.2 }); tone(t0 + s * STEP + 0.26, len * STEP * 0.7, midi(m), { wave: 'tri', vol: 0.025, release: 0.15, pan: -0.4 }); }
  }
  if (rise) { noise(t0, BAR, { vol: 0.18, hp: 0.4, swell: true }); tone(t0, BAR, (x) => 110 * Math.pow(4, x / BAR), { wave: 'saw', vol: 0.035, attack: 0.8, release: 0.02 }); for (let s = 8; s < 16; s++) snare(t0 + s * STEP, 0.04 + (s - 8) * 0.02); }
}
const PLAN = [
  { drums: 'full', arpVol: 0.06, padVol: 0.12 },               // 0 hook: the burst, the title
  { drums: 'half', arpVol: 0.05, padVol: 0.12 },               // 1 a linked pair
  { drums: 'half', arpVol: 0.05, padVol: 0.12, lead: true },   // 2   no set direction
  { drums: 'tick', arpVol: 0.05, padVol: 0.12, rise: true },   // 3   (lead into chapter 2)
  { drums: 'full', arpVol: 0.06, padVol: 0.12 },               // 4 measure one: the Earth photon reaches its filter
  { drums: 'full', arpVol: 0.06, padVol: 0.12, lead: true },   // 5   the far one: blocked. opposite
  { drums: 'half', arpVol: 0.05, padVol: 0.12, rise: true },   // 6   always opposite, however far apart
  { drums: 'tick', bass: 'held', arpVol: 0.045, padVol: 0.12 },// 7 faster than light? NO.
  { drums: 'tick', bass: 'held', arpVol: 0.045, padVol: 0.12 },// 8   two lists that look random
  { drums: 'half', arpVol: 0.05, padVol: 0.12, rise: true },   // 9   compared: always opposite
  { drums: 'full', arpVol: 0.06, padVol: 0.13, lead: true },   // 10 proven. nobel prize. still no one knows why
  { drums: 'half', arpVol: 0.05, padVol: 0.12 },               // 11 the question, then back to the start
];
to('mus');
PLAN.forEach((o, b) => bar(b, o));

// ---- sound effects (their own bus, so an effects-only copy can be made) ------------------------------
to('fx');
const D5 = 74, A5 = 81, F5 = 77;
// the birth flash at the very start (and, run backwards, the rush back together at the loop)
impact(0, 0.8);
noise(T.rejoin, DURATION - T.rejoin, { vol: 0.2, hp: 0.45, swell: true });
tone(T.rejoin, DURATION - T.rejoin, (x) => 200 * Math.pow(6, x / (DURATION - T.rejoin)), { wave: 'saw', vol: 0.05, attack: 0.2, release: 0.01 });
// the two photons streaking apart: a falling and a rising whoosh, left and right
zip(0, 1.3, 900, 220, 0.06, -0.6); zip(0, 1.3, 900, 1800, 0.04, 0.6);
noise(0.02, 1.2, { vol: 0.14, hp: 0.55, decay: 0.45, attack: 0.03 });
// title words
CUES.titleWords.forEach((t, i) => { tone(t, 0.1, (x) => 90 + 200 * Math.exp(-x / 0.03), { wave: 'tri', vol: 0.24, decay: 0.05 }); if (i === 1) clap(t, 0.2); });
// chapters: a big hit and a little rising flourish in key
CUES.chapters.forEach((t) => { impact(t, 0.65); [0, 3, 7, 12].forEach((d, j) => tone(t + j * 0.05, 0.06, midi(D5 + d), { duty: 0.25, vol: 0.08, pan: -0.3 })); });
// labels, tags, fact boxes, tracker ticks
CUES.labels.forEach((t, i) => blip(t, [D5, F5, A5, 86][i % 4], 0.07, i % 2 ? 0.45 : -0.45));
CUES.facts.forEach((t) => { tone(t, 0.3, midi(A5), { wave: 'tri', vol: 0.12, decay: 0.18 }); tone(t + 0.08, 0.4, midi(86), { wave: 'tri', vol: 0.12, decay: 0.22 }); });
CUES.ticks.forEach((t) => blip(t, 86, 0.1, 0.3));
// the "?" on both photons: two soft questioning notes
tone(T.unset, 0.18, midi(A5), { wave: 'tri', vol: 0.1, decay: 0.15 }); tone(T.unset + 0.14, 0.3, midi(82), { wave: 'tri', vol: 0.1, decay: 0.2 });
// chapter 2: both photons fly in (a soft rising hum), then the measurement: a bright click and a chime on
// both sides at once (left ear Earth, right ear far away), and the far one's thud when it is blocked
tone(T.ch2 + 0.2, T.measure - T.ch2 - 0.2, (x) => midi(50) * (1 + x * 0.12), { wave: 'tri', vol: 0.06, attack: 0.3, release: 0.03 });
noise(T.measure, 0.03, { vol: 0.3, decay: 0.01, hp: 0.6, pan: -0.5 }); noise(T.measure, 0.03, { vol: 0.3, decay: 0.01, hp: 0.6, pan: 0.5 });
tone(T.measure, 0.6, midi(86), { wave: 'sine', vol: 0.16, decay: 0.35, pan: -0.6 }); tone(T.measure, 0.6, midi(81), { wave: 'sine', vol: 0.16, decay: 0.35, pan: 0.6 });
tone(T.measure + 0.02, 0.5, midi(D5), { wave: 'tri', vol: 0.12, decay: 0.3 });
tone(T.check, 0.2, (x) => 120 * Math.exp(-x / 0.08) + 50, { wave: 'sine', vol: 0.35, decay: 0.12, pan: 0.5, drive: 1.6 }); noise(T.check, 0.08, { vol: 0.15, decay: 0.03, lp: 0.4, pan: 0.5 });
tone(T.check + 0.1, 0.12, midi(62), { duty: 0.25, vol: 0.08, pan: 0.5 }); tone(T.check + 0.25, 0.2, midi(57), { duty: 0.25, vol: 0.08, pan: 0.5 });
// chapter 3: the question (a held note), NO. (a low double stamp), the results ticking in, the comparison
tone(CUES.question, 1.2, midi(69), { wave: 'tri', vol: 0.06, attack: 0.2, release: 0.3 });
tone(CUES.no, 0.25, (x) => 70 + 120 * Math.exp(-x / 0.04), { wave: 'sine', vol: 0.5, decay: 0.16, drive: 2 }); noise(CUES.no, 0.1, { vol: 0.2, decay: 0.03 });
CUES.results.forEach((t, i) => tone(t, 0.035, midi([D5, F5, A5, 86][i % 4] + (i >= 8 ? -12 : 0)), { duty: 0.125, vol: 0.06, pan: i >= 8 ? 0.4 : -0.4 }));
[0, 4, 7, 12, 16].forEach((d, j) => tone(CUES.compare + j * 0.06, 0.2, midi(D5 + d), { wave: 'tri', vol: 0.08, decay: 0.15, pan: j % 2 ? 0.4 : -0.4 }));
// the ending words and the question
CUES.endWords.forEach((t, i) => { tone(t, 0.12, (x) => 80 + 220 * Math.exp(-x / 0.03), { wave: 'tri', vol: 0.24, decay: 0.06 }); if (i === 2) crash(t, 0.18); });
blip(CUES.prompt, 86, 0.1, 0);

// ---- mix and finish ------------------------------------------------------------------
// The music bus is lifted so the quiet bars are not lost; the effects sit on top. The finished mix is
// soft-limited, gently low-passed at about 15 kHz (stops the sound encoder overshooting), then set to a
// fixed peak. tools/check.js measures the finished video: aim about -12 LUFS, peak under -1 dBFS.
function lowpass(x, a) { let y = 0; for (let i = 0; i < x.length; i++) { y += a * (x[i] - y); x[i] = y; } }
function finish(chs, drive, peakOut) {
  for (const x of chs) { for (let i = 0; i < N; i++) x[i] = Math.tanh(x[i] * drive); lowpass(x, 0.88); }
  let peak = 0; for (const x of chs) for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(x[i]));
  const g = peakOut / peak; for (const x of chs) for (let i = 0; i < N; i++) x[i] *= g;
  return chs;
}
function write(file, [l, r]) {
  const buf = Buffer.alloc(44 + N * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
  const head = Math.round(0.04 * SR);
  for (let i = 0; i < N; i++) {
    const k = i < head ? 0.8 + 0.2 * (i / head) : 1;      // the very start is held a touch lower: the encoder overshoots when everything starts at once
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l[i] * k)) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r[i] * k)) * 32767), 46 + i * 4);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
}
const MUS = Number(process.env.MUS ?? 1.0), FX = Number(process.env.FX ?? 0.9);
const mix = [0, 1].map((c) => { const x = new Float32Array(N); for (let i = 0; i < N; i++) x[i] = BUS.mus[c][i] * MUS + BUS.fx[c][i] * FX; return x; });
const fxOnly = [0, 1].map((c) => Float32Array.from(BUS.fx[c]));
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../out');
write(path.join(dir, 'music.wav'), finish(mix, Number(process.env.GAIN ?? 1.6), Number(process.env.PEAK ?? 0.7)));
write(path.join(dir, 'fx.wav'), finish(fxOnly, 1.2, Number(process.env.FXPEAK ?? 0.5)));
console.log('wrote out/music.wav and out/fx.wav', `(${DURATION} s)`);
