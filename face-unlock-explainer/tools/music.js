// Makes the soundtrack from nothing but maths: a steady chiptune with drums and sound
// effects, calmer under the slow-motion close-ups (hard drive video). Patterns are kept regular and in key. It reads the same timeline as the picture, so every hit lines up.
//   node tools/music.js   ->   out/music.wav
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION, BEAT, BAR, T, CUES } from '../src/timeline.js';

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
// One chord per bar: E minor, C, G, D. 16 steps to the bar, 120 beats a minute.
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

// what each of the 12 bars plays
const PLAN = [];
const set = (b, style, opts = {}) => { PLAN[b] = [style, opts]; };
set(0, 'full');                                                             // hook: the phone comes up, the dots
set(1, 'half', { thin: true });                                             // 1 fly to the top edge
set(2, 'half', { tune: true });                                             //   the parts, the laser, the flood light
set(3, 'slow');                                                             //   the infrared view, the dots alone
set(4, 'half', { tune: true });                                             // 2 round the head
set(5, 'full', { big: true });                                              //   the depth map
set(6, 'half', { heavy: true, fill: true });                                // 3 the numbers, into the phone
set(7, 'build');                                                            //   inside the chip, row by row
set(8, 'full', { big: true });                                              //   match, unlocked
set(9, 'half', { heavy: true });                                            // 4 a photo: flat, locked
set(10, 'half', { tune: true, fill: true });                                //   the twin
set(11, 'full');                                                            // the prompt, and round again

for (let b = 0; b < bars; b++) {
  const t0 = b * BAR, ci = b % 4, [style, o] = PLAN[b];       // the last bar is D, which leads back to E minor at the loop
  if (style === 'full') full(t0, ci, o);
  else if (style === 'half') half(t0, ci, o);
  else if (style === 'slow') slow(t0, ci, o);
  else if (style === 'build') build(t0, ci);
}

// ---- sound effects (notes from the song's key, E minor) ----------------------------------
crash(0, 0.2);
CUES.titleWords.forEach((t, i) => { tone(t, 0.1, (x) => 90 + 200 * Math.exp(-x / 0.03), { wave: 'tri', vol: 0.26, decay: 0.05 }); if (i === 1) clap(t, 0.22); });
CUES.chapters.forEach((t) => {
  impact(t, 0.7);
  [0, 3, 7, 12].forEach((d, j) => tone(t + j * 0.05, 0.06, midi(76 + d), { duty: 0.25, vol: 0.09, pan: -0.3 }));
});
// the dots firing: a quick glittering spray, many tiny high blips scattered left and right
const spray = (t0, n = 26) => { for (let i = 0; i < n; i++) { const t = t0 + i * 0.016, m = [88, 91, 95, 100, 93][i % 5]; tone(t, 0.03, midi(m), { duty: 0.125, vol: 0.045, pan: Math.sin(i * 2.1) * 0.8 }); } noise(t0, 0.45, { vol: 0.09, hp: 0.85, decay: 0.12 }); };
CUES.fire.forEach((t) => spray(t));
spray(T.ch4 + 0.4, 18); spray(T.twin + 0.3, 18);
// the laser: a short bright zap down
tone(CUES.laser, 0.22, (x) => 2400 * Math.pow(0.25, x / 0.22), { duty: 0.25, vol: 0.12, release: 0.02 }); spray(CUES.laser + 0.05, 14);
// the flood light: a soft swelling hum
tone(CUES.flood, 0.9, midi(52), { wave: 'sine', vol: 0.12, attack: 0.25, release: 0.3 }); tone(CUES.flood, 0.9, midi(59), { wave: 'tri', vol: 0.05, attack: 0.3, release: 0.3 });
// switching to the infrared camera: a click, and a low buzz under the view
noise(CUES.ir, 0.03, { vol: 0.3, decay: 0.008, hp: 0.5 }); tone(CUES.ir, 1.0, midi(40), { wave: 'saw', vol: 0.05, attack: 0.05, release: 0.2 });
// the flood light goes off: a falling tone
tone(CUES.dark, 0.5, (x) => 600 * Math.pow(0.3, x / 0.5), { wave: 'tri', vol: 0.09, release: 0.05 });
// the depth map appearing: a rising arpeggio
CUES.depth.forEach((t) => [64, 67, 71, 76, 79, 83].forEach((m, j) => tone(t + j * 0.045, 0.12, midi(m), { duty: 0.25, vol: 0.08, pan: j % 2 ? 0.4 : -0.4 })));
// whooshes on the fly-ins and zoom boxes
CUES.whooshes.forEach((t) => { noise(t, 0.55, { vol: 0.2, hp: 0.45, swell: true }); zip(t, 0.5, 300, 1600, 0.05); });
// the numbers streaming, then compared row by row
for (let i = 0; i < 14; i++) tone(T.ch3 + 0.05 + i * 0.07, 0.04, midi([76, 79, 83, 88][i % 4]), { duty: 0.125, vol: 0.05, pan: (i % 2) * 0.6 - 0.3 });
CUES.rows.forEach((t, i) => blip(t + 0.12, [79, 83, 86, 88][i], 0.1, 0.2));
// match: a bright major chime; unlocked: a soft click and a sparkle
[71, 76, 79, 83, 88].forEach((m, j) => tone(CUES.match + j * 0.06, 0.4, midi(m), { wave: 'tri', vol: 0.12, decay: 0.25, pan: j % 2 ? 0.3 : -0.3 }));
noise(CUES.unlock, 0.03, { vol: 0.28, decay: 0.008, hp: 0.6 }); tone(CUES.unlock + 0.03, 0.3, midi(88), { wave: 'tri', vol: 0.1, decay: 0.2 }); tone(CUES.unlock + 0.1, 0.4, midi(95), { wave: 'tri', vol: 0.08, decay: 0.25 });
// not you: two low buzzes, a "no" (notes from the key)
for (const [d, m] of [[0, 52], [0.16, 47]]) tone(CUES.fail + d, 0.14, midi(m), { wave: 'saw', vol: 0.16, release: 0.02, drive: 1.6 });
// the twin unlocks it: a rising "huh?" blip
tone(CUES.twin, 0.35, (x) => midi(71) * Math.pow(1.5, x / 0.35), { duty: 0.25, vol: 0.1, release: 0.03 }); blip(CUES.twin + 0.38, 83, 0.1);
// the prompt
blip(CUES.prompt, 76, 0.12, 0); blip(CUES.prompt + 0.12, 83, 0.12, 0);
// the tracker's ticks, labels and fact boxes
CUES.ticks.forEach((t) => blip(t, 84, 0.12, 0.3));
CUES.labels.forEach((t, i) => blip(t, [79, 81, 83, 86][i % 4], 0.07, i % 2 ? 0.45 : -0.45));
CUES.facts.forEach((t) => { tone(t, 0.3, midi(83), { wave: 'tri', vol: 0.13, decay: 0.18 }); tone(t + 0.08, 0.4, midi(88), { wave: 'tri', vol: 0.13, decay: 0.22 }); });

// ---- balance: the slow-motion and quiet bars are lifted so they are not lost next to the loud ones ----
const rms = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += L[i] * L[i] + R[i] * R[i]; return Math.sqrt(s / (2 * (b - a))); };
const barN = Math.round(BAR * SR), level = [];
for (let b = 0; b < bars; b++) level.push(rms(b * barN, Math.min(N, (b + 1) * barN)));
const loud = level.filter((_, b) => PLAN[b][0] === 'full').reduce((a, x) => a + x, 0) / PLAN.filter((p) => p[0] === 'full').length;
const WANT = { full: 1, half: 0.86, build: 0.9, slow: 0.7 };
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
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../out/music.wav');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, buf);
console.log('wrote out/music.wav', `(${DURATION} s)`);
