// Makes the soundtrack from nothing but maths (no samples, no existing song): an EERIE deep-space piece
// for "spooky action at a distance". D minor with unresolved, rubbing harmony, at 115.2 BPM (12 bars =
// exactly 25 s, so it loops with the picture). A low dark drone, a soft heartbeat instead of a drum kit,
// a cold high shimmer, sparse glassy plucks echoing far away, and two wavering theremin-like voices (one
// per photon: the cool one on the left, the warm one on the right) that answer each other.
// Sound effects sit on notes of the same key.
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

// ---- the music ---------------------------------------------------------------------
const STEP = BEAT / 4;
const bars = Math.round(DURATION / BAR);
// harmony, one chord per bar, never quite resolving: Dm(add9), Bbmaj7(#11), Gm6, A7(b9)
const CHORDS = [[38, [62, 65, 69, 76]], [34, [62, 65, 69, 76]], [31, [58, 62, 64, 70]], [33, [61, 64, 67, 70]]];

/** a theremin-like voice: one sine that slides between notes, with a slow vibrato that deepens on long notes.
 * notes: [[startBeat, midi, beats], ...] in beats from t0. Silent between phrases. */
function theremin(t0, notes, { pan = 0, vol = 0.1, glide = 0.14 } = {}) {
  const start = t0 + notes[0][0] * BEAT, end = t0 + (notes.at(-1)[0] + notes.at(-1)[2]) * BEAT;
  const i0 = Math.round(start * SR), n = Math.round((end - start + 0.35) * SR);
  let ph = 0, f = midi(notes[0][1]);
  for (let i = 0; i < n; i++) {
    const t = start + i / SR;
    let k = 0; while (k < notes.length - 1 && t >= t0 + notes[k + 1][0] * BEAT) k++;
    const [sb, m, len] = notes[k], ns = t0 + sb * BEAT, ne = ns + len * BEAT;
    const target = midi(m), age = t - ns;
    f += (target - f) * Math.min(1, (1 / SR) / glide * 3);                              // the slide
    const vib = 1 + (0.006 + 0.012 * Math.min(1, age / 0.8)) * Math.sin(2 * Math.PI * 5.3 * t);
    ph += (f * vib) / SR; if (ph >= 1) ph -= 1;
    const on = t < ne ? Math.min(1, age / 0.09) : Math.max(0, 1 - (t - ne) / 0.3);
    const gapNext = k < notes.length - 1 && t0 + notes[k + 1][0] * BEAT > ne + 0.05;         // a rest before the next note: fade, then swell back
    const env = gapNext || t >= ne ? on : Math.max(on, 0.6);
    const sgl = Math.sin(2 * Math.PI * ph) + 0.12 * Math.sin(4 * Math.PI * ph);
    add(i0 + i, sgl * env * vol, pan);
    add(i0 + i + Math.round(0.31 * SR), sgl * env * vol * 0.22, -pan);                          // a far-off echo on the other side
  }
}
/** the low drone: root and fifth, slightly detuned, breathing slowly; plus an optional dark rub a semitone up */
function drone(t0, len, root, { vol = 0.2, rub = 0 } = {}) {
  tone(t0, len, (x) => midi(root) * (1 + 0.002 * Math.sin(x * 1.3)), { wave: 'sine', vol, attack: 0.6, release: 0.6, drive: 1.3 });
  tone(t0, len, midi(root + 7) * 1.003, { wave: 'tri', vol: vol * 0.28, attack: 0.8, release: 0.6, pan: -0.3 });
  tone(t0, len, midi(root + 12) * 0.998, { wave: 'tri', vol: vol * 0.22, attack: 0.8, release: 0.6, pan: 0.3 });
  if (rub) tone(t0, len, midi(root + 13), { wave: 'sine', vol: vol * 0.35 * rub, attack: 1.0, release: 0.6, vib: 0.003 });
}
/** a soft pad of the chord, cold and thin */
function pad(t0, chord, len, vol) {
  chord.forEach((m, k) => {
    tone(t0, len, midi(m) * (k % 2 ? 1.003 : 0.997), { wave: 'tri', vol: vol * 0.3, attack: 0.7, release: 0.6, vib: 0.003, pan: (k - 1.5) * 0.5 });
  });
}
/** the cold high shimmer: three very high sines that drift in and out */
function shimmer(t0, len, vol = 0.03) {
  [86, 93, 100].forEach((m, k) => tone(t0, len, (x) => midi(m) * (1 + 0.003 * Math.sin(x * (2.1 + k))), { wave: 'sine', vol: vol * (k === 2 ? 0.5 : 1), attack: 0.5, release: 0.5, pan: [-0.7, 0.7, 0][k] }));
}
/** a glassy pluck with three echoes that move away from it */
function pluck(t, m, pan, vol = 0.07) {
  for (let e = 0; e < 4; e++) {
    const g = vol * Math.pow(0.42, e);
    tone(t + e * BEAT * 0.75, 0.02, midi(m), { wave: 'sine', vol: g, decay: 0.35, release: 0.4, pan: e % 2 ? -pan : pan });
    tone(t + e * BEAT * 0.75, 0.02, midi(m + 19), { wave: 'sine', vol: g * 0.25, decay: 0.12, release: 0.2, pan: e % 2 ? -pan : pan });
  }
}
/** the heartbeat: a soft low "lub-dub" */
const heart = (t, vol = 0.55) => { tone(t, 0.16, (x) => 48 + 40 * Math.exp(-x / 0.03), { wave: 'sine', vol, decay: 0.09, release: 0.03, drive: 1.4 }); tone(t + 0.19, 0.14, (x) => 44 + 30 * Math.exp(-x / 0.03), { wave: 'sine', vol: vol * 0.7, decay: 0.08, release: 0.03, drive: 1.4 }); };

to('mus');
// what each bar plays. heart: beats with a heartbeat (per bar); voices: theremin phrases; plucks: how many
const PLAN = [
  { heart: [0, 2], shimmer: 1, voiceA: [[0.5, 69, 1.5], [2, 70, 1], [3, 69, 1]], pad: 0.1 },               // 0 hook
  { heart: [0], plucks: 3, voiceB: [[0, 74, 1.5], [1.5, 73, 0.5], [2, 74, 2]], pad: 0.1 },                   // 1 a linked pair
  { heart: [0], plucks: 3, shimmer: 1, voiceA: [[0, 67, 1.5], [1.5, 69, 2.5]], pad: 0.1 },                   // 2   no set direction
  { heart: [0, 2], plucks: 2, voiceB: [[0, 70, 2], [2, 69, 1], [3, 68, 1]], rub: 0.8, pad: 0.1 },            // 3   (into chapter 2)
  { heart: [0, 1, 2, 3], shimmer: 1, voiceA: [[0, 74, 2.5], [2.5, 76, 1.5]], rub: 0.6, pad: 0.09 },          // 4 measure one: tense, faster pulse
  { heart: [0, 2], shimmer: 1, voiceA: [[0, 77, 1.5], [1.5, 76, 0.5], [2, 74, 2]], voiceB: [[0, 62, 1.5], [1.5, 61, 0.5], [2, 62, 2]], pad: 0.1 },   // 5   both at once: high and low, opposite
  { heart: [0], plucks: 3, voiceB: [[0, 69, 2], [2, 70, 2]], pad: 0.1 },                                     // 6   always opposite
  { heart: [0], plucks: 2, shimmer: 1, rub: 1, pad: 0.08 },                                                  // 7 faster than light? no
  { heart: [0, 2], plucks: 4, voiceA: [[1, 74, 1], [2, 73, 2]], pad: 0.09 },                                 // 8   the two lists
  { heart: [0, 2], plucks: 2, shimmer: 1, voiceB: [[0, 76, 2], [2, 74, 2]], pad: 0.1 },                      // 9   compared
  { heart: [0, 2], shimmer: 1, voiceA: [[0, 81, 2], [2, 82, 2]], voiceB: [[0.5, 69, 1.5], [2, 70, 2]], pad: 0.11 },   // 10 proven. still no one knows why
  { heart: [0], plucks: 2, voiceA: [[0, 74, 2.5], [2.5, 73, 1.5]], rub: 0.5, pad: 0.1 },                    // 11 the question, back to the start
];
let pseed = 7; const prnd = () => { pseed = (pseed * 16807) % 2147483647; return pseed / 2147483647; };
PLAN.forEach((o, b) => {
  const t0 = b * BAR, [root, chord] = CHORDS[b % 4];
  drone(t0, BAR, root, { vol: 0.2, rub: o.rub ?? 0 });
  if (o.pad) pad(t0, chord, BAR, o.pad);
  if (o.shimmer) shimmer(t0, BAR);
  for (const beat of o.heart ?? []) heart(t0 + beat * BEAT, b === 4 ? 0.5 : 0.55);
  for (let k = 0; k < (o.plucks ?? 0); k++) { const s = Math.floor(prnd() * 14) + 1; pluck(t0 + s * STEP, chord[Math.floor(prnd() * chord.length)] + 12, prnd() < 0.5 ? -0.6 : 0.6); }
  if (o.voiceA) theremin(t0, o.voiceA, { pan: -0.45, vol: 0.1 });
  if (o.voiceB) theremin(t0, o.voiceB, { pan: 0.45, vol: 0.1 });
});

// balance: lift quiet bars so nothing gets lost on a phone (as in the Voyager notes)
{ const barN = Math.round(BAR * SR), lv = [];
  const rms = (a, b2) => { let s = 0; for (let i = a; i < b2; i++) s += L[i] * L[i] + R[i] * R[i]; return Math.sqrt(s / (2 * (b2 - a))); };
  for (let b = 0; b < bars; b++) lv.push(rms(b * barN, Math.min(N, (b + 1) * barN)));
  const top = Math.max(...lv), gain = lv.map((x) => Math.min(2.5, (top * 0.9) / x)), rampN = Math.round(0.25 * SR);
  for (let i = 0; i < N; i++) { const b = Math.min(bars - 1, Math.floor(i / barN)), into = i - b * barN, prev = gain[(b + bars - 1) % bars];
    const g = into < rampN ? prev + (gain[b] - prev) * (into / rampN) : gain[b]; L[i] *= g; R[i] *= g; } }


// ---- sound effects (their own bus, so an effects-only copy can be made) ------------------------------
to('fx');
const D5 = 74, A5 = 81, F5 = 77;
// the birth flash at the very start (and, run backwards, the rush back together at the loop)
impact(0, 0.55);
noise(T.rejoin, DURATION - T.rejoin, { vol: 0.2, hp: 0.45, swell: true });
tone(T.rejoin, DURATION - T.rejoin, (x) => 200 * Math.pow(6, x / (DURATION - T.rejoin)), { wave: 'saw', vol: 0.05, attack: 0.2, release: 0.01 });
// the two photons streaking apart: a falling and a rising whoosh, left and right
zip(0, 1.3, 900, 220, 0.06, -0.6); zip(0, 1.3, 900, 1800, 0.04, 0.6);
noise(0.02, 1.2, { vol: 0.14, hp: 0.55, decay: 0.45, attack: 0.03 });
// title words
CUES.titleWords.forEach((t, i) => { tone(t, 0.1, (x) => 90 + 200 * Math.exp(-x / 0.03), { wave: 'tri', vol: 0.24, decay: 0.05 }); if (i === 1) clap(t, 0.2); });
// chapters: a big hit and a little rising flourish in key
CUES.chapters.forEach((t) => { impact(t, 0.35); [0, 3, 7, 12].forEach((d, j) => tone(t + j * 0.05, 0.06, midi(D5 + d), { duty: 0.25, vol: 0.08, pan: -0.3 })); });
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
write(path.join(dir, 'music.wav'), finish(mix, Number(process.env.GAIN ?? 1.6), Number(process.env.PEAK ?? 0.85)));
write(path.join(dir, 'fx.wav'), finish(fxOnly, 1.2, Number(process.env.FXPEAK ?? 0.5)));
console.log('wrote out/music.wav and out/fx.wav', `(${DURATION} s)`);
