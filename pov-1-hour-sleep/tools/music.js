// The soundtrack, made from maths only (no samples, no voice):
// a bouncy marimba tune that slows down and gets wobblier as you get more tired, stops for the microsleep,
// melts like a tape stopping as you fall into the pillow, then quiet. Sound effects follow the picture
// (timings from CUES in src/timeline.js).
//   node tools/music.js  ->  out/music.wav (tune + effects, about -12 LUFS)
//                            out/sfx.wav   (effects only, quieter: for posting with a trending song)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DURATION, CUES, COFFEE_CYCLES } from '../src/timeline.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000, N = Math.round(DURATION * SR);
let seed = 13579;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const smooth = (x) => x * x * (3 - 2 * x);
const bus = () => [new Float32Array(N), new Float32Array(N)];
const MUS = bus(), SFX = bus();
const add = (B, i, v, pan = 0) => { if (i < 0 || i >= N) return; B[0][i] += v * (1 - Math.max(0, pan)); B[1][i] += v * (1 + Math.min(0, pan)); };
const lp = (fc) => { const k = 1 - Math.exp(-2 * Math.PI * fc / SR); let z = 0; return (x) => (z += k * (x - z)); };
const hp = (fc) => { const f = lp(fc); return (x) => x - f(x); };
const bp = (lo, hi) => { const a = hp(lo), b = lp(hi); return (x) => b(a(x)); };
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const S = (t) => Math.round(t * SR);

// ================= the tune =================
const START = 1.45;                                        // the music starts when the alarm is stopped
const STOP = 21.62;                                        // ...and has melted away by the pillow thump
// tempo: fast and happy on day 1, slower each day, crawling at the end
function bpm(t) {
  const k = [[1.45, 128], [5.8, 128], [6.2, 112], [10.8, 112], [11.2, 98], [15.8, 98], [16.2, 86], [20.7, 86], [21.62, 22]];
  let i = 0; while (i < k.length - 2 && k[i + 1][0] <= t) i++;
  const [t0, a] = k[i], [t1, b] = k[i + 1];
  return lerp(a, b, smooth(seg(t, t0, t1)));
}
// pitch: a growing wobble (like a warped tape), then the tape-stop droop into the pillow
function pitchMul(t) {
  const cents = 6 * seg(t, 6, 11) * Math.sin(t * 2 * Math.PI * 0.6) + 22 * seg(t, 11, 16) * Math.sin(t * 2 * Math.PI * 0.8) + 45 * seg(t, 16, 18) * Math.sin(t * 2 * Math.PI * 0.55 + 1);
  const droop = lerp(1, 0.42, smooth(seg(t, 20.75, STOP)));
  return Math.pow(2, cents / 1200) * droop;
}
// loudness of the tune by section; silent while the eyes are shut
function musGain(t) {
  let g = t < 6 ? 1 : t < 11 ? 0.92 : t < 16 ? 0.86 : 0.8;
  g *= 1 - 0.85 * smooth(seg(t, 12.2, 13.12)) * (1 - seg(t, 13.66, 13.72));   // fades as the eyes close, back on the jolt
  g *= 1 - 0.7 * seg(t, 15.25, 15.5) * (1 - seg(t, 15.6, 15.66));               // the second little nod-off
  g *= 1 - 0.55 * seg(t, 19.6, 21.3);
  return t < START || t > STOP ? 0 : g * Math.min(1, (t - START) * 40);
}
// beat clock: integrate the tempo
const beatAt = new Float64Array(N);
{ let b = 0; for (let i = 0; i < N; i++) { const t = i / SR; if (t >= START) b += bpm(t) / 60 / SR; beatAt[i] = b; } }
const eighthStart = []; { let n = 0; for (let i = 0; i < N; i++) { while (beatAt[i] >= n / 2 && i / SR <= STOP) { eighthStart.push(i); n++; } } }

// C - G - Am - F, one bar each; melody in eighths (null = rest)
const MEL = [[72, null, 76, 79, 76, null, 72, 74], [74, null, 71, 74, 79, null, 74, null], [72, null, 76, 81, 79, null, 76, 74], [77, 76, 74, 72, 74, null, null, null]];
const ROOT = [48, 43, 45, 41];
const CHORD = [[60, 64, 67], [59, 62, 67], [60, 64, 69], [60, 65, 69]];

// one voice: frequency follows the wobble and the droop, sample by sample
function voice(i0, len, f0, wave, env, v, pan, B = MUS) {
  let ph = 0;
  for (let k = 0; k < len; k++) {
    const i = i0 + k; if (i >= N) break;
    const t = i / SR, f = f0 * pitchMul(t);
    ph += f / SR;
    add(B, i, wave(ph, k) * env(k / SR) * v * musGain(t), pan);
  }
}
const marimba = (ph, k) => Math.sin(2 * Math.PI * ph) + 0.35 * Math.sin(2 * Math.PI * ph * 4) * Math.exp(-k / (SR * 0.03));
const pluck = (ph) => Math.sin(2 * Math.PI * ph) + 0.35 * Math.sin(4 * Math.PI * ph) + 0.12 * Math.sin(6 * Math.PI * ph);
const keys = (ph) => Math.sin(2 * Math.PI * ph) + 0.2 * Math.sin(4 * Math.PI * ph);
const envA = (a, d) => (s) => Math.min(1, s / a) * Math.exp(-s / d);

eighthStart.forEach((i0, n) => {
  const bar = Math.floor(n / 8) % 4, pos = n % 8, t = i0 / SR;
  const len8 = (eighthStart[n + 1] ?? i0 + S(0.25)) - i0;
  const tired = seg(t, 6, 20);
  // melody (marimba), a little lazier each day: notes drop out on later days
  const m = MEL[bar][pos];
  if (m !== null && !(tired > 0.6 && pos % 2 === 1)) voice(i0, S(0.6), mtof(m), marimba, envA(0.003, 0.22 + 0.1 * tired), 0.2, 0.12);
  // bass on 1, the "and" of 2, and 3: the bounce
  if (pos === 0 || pos === 3 || pos === 4) voice(i0, S(0.4), mtof(ROOT[bar] - (pos === 3 ? 0 : 0)), pluck, envA(0.004, 0.16), 0.24, 0);
  // offbeat chord stabs
  if (pos % 2 === 1 && tired < 0.85) for (const c of CHORD[bar]) voice(i0, S(0.25), mtof(c), keys, envA(0.004, 0.07), 0.045, -0.2);
  // drums: soft kick on 1 and 3, a snap on 2 and 4, ticks on the offbeats
  if (pos === 0 || pos === 4) { let ph = 0; for (let k = 0; k < S(0.16); k++) { const f = 50 + 70 * Math.exp(-k / (SR * 0.03)); ph += f / SR; add(MUS, i0 + k, Math.sin(2 * Math.PI * ph) * Math.exp(-k / (SR * 0.07)) * 0.42 * musGain((i0 + k) / SR)); } }
  if (pos === 2 || pos === 6) { const f = bp(900, 4000); for (let k = 0; k < S(0.09); k++) add(MUS, i0 + k, f(rnd()) * Math.exp(-k / (SR * 0.02)) * 0.5 * musGain((i0 + k) / SR), 0.05); }
  if (pos % 2 === 1) { const f = hp(6000); for (let k = 0; k < S(0.03); k++) add(MUS, i0 + k, f(rnd()) * Math.exp(-k / (SR * 0.008)) * 0.16 * musGain((i0 + k) / SR) * (1 - 0.5 * tired), 0.25); }
  void len8;
});

// ================= sound effects =================
const tone = (t0, f, dur, v, dec, pan = 0, B = SFX) => { const i0 = S(t0); for (let k = 0; k < S(dur); k++) add(B, i0 + k, Math.sin(2 * Math.PI * f * k / SR) * Math.min(1, k / 100) * Math.exp(-k / (SR * dec)) * v, pan); };
const noise = (t0, dur, v, filt, shape, pan = 0) => { const i0 = S(t0); for (let k = 0; k < S(dur); k++) add(SFX, i0 + k, filt(rnd()) * shape(k / S(dur)) * v, pan); };

// phone alarm: the classic bright double beep, buzzing
for (let t = 0; t < CUES.alarm[1]; t += 0.5) for (const d of [0, 0.13]) {
  const i0 = S(t + d);
  for (let k = 0; k < S(0.09); k++) { const ph = 2093 * k / SR; const sq = Math.sin(2 * Math.PI * ph) + 0.3 * Math.sin(6 * Math.PI * ph); add(SFX, i0 + k, sq * 0.22 * Math.min(1, k / 60, (S(0.09) - k) / 60), 0.1); }
}
{ const f = lp(180); for (let i = 0; i < S(CUES.alarm[1]); i++) add(SFX, i, f(rnd()) * 1.4 * (Math.sin(i / SR * 2 * Math.PI * 30) > 0 ? 1 : 0.3) * Math.min(1, i / 400)); }   // the buzz of the vibration
for (const t of CUES.tap) { tone(t, 1500, 0.03, 0.25, 0.005, 0.1); tone(t + 0.01, 700, 0.05, 0.2, 0.01, 0.1); }
// little swishes on the cuts between days
for (const t of [2.0, 6.0, 11.0, 16.0]) noise(t - 0.12, 0.28, 0.35, bp(400, 3000), (x) => Math.sin(Math.PI * x) ** 2);
// coffee: button click, pump buzz and pour, slurp, clink on the worktop
for (const t of CUES.press) { tone(t, 1800, 0.03, 0.3, 0.004, 0.15); tone(t, 600, 0.05, 0.2, 0.01, 0.15); }
for (const t of CUES.coffee) {
  const i0 = S(t), f = bp(300, 2500), h = lp(400);
  for (let k = 0; k < S(0.28); k++) {
    const x = k / S(0.28), env = Math.sin(Math.PI * x) ** 0.5;
    const pump = Math.sign(Math.sin(2 * Math.PI * 100 * k / SR)) * 0.25;
    add(SFX, i0 + k, (h(pump) * 0.6 + f(rnd()) * 0.5 * (0.7 + 0.3 * Math.sin(k / SR * 2 * Math.PI * 23))) * env * 0.5, 0.1);
  }
}
for (const t of CUES.sip) {
  const i0 = S(t), f = bp(1500, 5000);
  for (let k = 0; k < S(0.26); k++) { const x = k / S(0.26); const flutter = 0.5 + 0.5 * Math.sin(k / SR * 2 * Math.PI * (38 + 30 * x)); add(SFX, i0 + k, f(rnd()) * flutter * Math.sin(Math.PI * x) * 0.55, 0); }
  tone(t + 0.27, 180, 0.12, 0.2, 0.04);                                   // the swallow
}
for (const t of CUES.clink) { tone(t, 2350, 0.25, 0.14, 0.05, 0.2); tone(t, 3620, 0.2, 0.08, 0.03, 0.2); tone(t, 400, 0.06, 0.2, 0.01, 0.2); }
// fridge: the seal popping open, its hum, the box sliding onto the shelf
noise(CUES.fridgeOpen - 0.1, 0.2, 0.7, lp(500), (x) => Math.exp(-x * 4) * Math.min(1, x * 20));
tone(CUES.fridgeOpen - 0.08, 90, 0.15, 0.35, 0.05);
{ const f = lp(300); for (let i = S(6.3); i < S(11.0); i++) { const t = i / SR, env = seg(t, 6.3, 6.7) * (1 - seg(t, 10.85, 11.0)); add(SFX, i, (Math.sin(2 * Math.PI * 100 * t) * 0.04 + Math.sin(2 * Math.PI * 200 * t) * 0.015 + f(rnd()) * 0.15) * env); } }
noise(CUES.boxIn - 0.22, 0.25, 0.5, bp(200, 1800), (x) => Math.sin(Math.PI * x));
tone(CUES.boxIn, 140, 0.08, 0.3, 0.02);
// brushing teeth: scrubs that slow down as the eyes close
{
  const f = bp(2000, 7000);
  for (let i = S(CUES.brush[0]); i < S(CUES.brush[1]); i++) {
    const t = i / SR, nod = clamp((t - 12.0) / 1.15);
    const ph = (t - 11) * 26 * (1 - 0.5 * nod * nod) / (2 * Math.PI);
    const scrub = Math.abs(Math.sin(Math.PI * ph * 2)) ** 3;
    add(SFX, i, f(rnd()) * scrub * 0.32 * (1 - 0.7 * nod) * seg(t, 11.0, 11.1), 0.05);
  }
}
// the jolt awake: a springy "boing" up; and a small one for the second nod-off
const boing = (t0, v) => { const i0 = S(t0); let ph = 0; for (let k = 0; k < S(0.35); k++) { const x = k / S(0.35); const f = 220 + 500 * x + 60 * Math.sin(2 * Math.PI * 14 * x); ph += f / SR; add(SFX, i0 + k, Math.sin(2 * Math.PI * ph) * Math.exp(-x * 4) * v); } };
boing(CUES.jolt, 0.4); boing(15.62, 0.22);
// the lamp waking up (a blip up) and creaking as it waves
{ let ph = 0; const i0 = S(16.72); for (let k = 0; k < S(0.25); k++) { const x = k / S(0.25); ph += (500 + 700 * x) / SR; add(SFX, i0 + k, Math.sin(2 * Math.PI * ph) * Math.sin(Math.PI * x) * 0.2, 0.3); } }
for (let t = 17.15 + 0.16; t < 19.25; t += 1 / (2 * 1.55)) {
  const i0 = S(t); let ph = 0;
  for (let k = 0; k < S(0.18); k++) { const x = k / S(0.18); const f = 750 + 250 * Math.sin(2 * Math.PI * 3 * x) + 80 * rnd(); ph += f / SR; add(SFX, i0 + k, (Math.sign(Math.sin(2 * Math.PI * ph)) * 0.5 + Math.sin(2 * Math.PI * ph) * 0.5) * Math.sin(Math.PI * x) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 60 * x)) * 0.06, 0.3); }
}
// heartbeat: getting louder towards the pillow
for (let t = CUES.heartbeat[0]; t < CUES.heartbeat[1]; t += 0.86) {
  const v = 0.35 + 0.45 * seg(t, 18, 21.5);
  for (const [d, a] of [[0, 1], [0.2, 0.7]]) { const i0 = S(t + d); let ph = 0; for (let k = 0; k < S(0.16); k++) { const f = 48 + 30 * Math.exp(-k / (SR * 0.02)); ph += f / SR; add(SFX, i0 + k, Math.sin(2 * Math.PI * ph) * Math.exp(-k / (SR * 0.05)) * v * a); } }
}
// face into the pillow: a big soft thump (and the falling whoosh before it)
noise(CUES.thump - 0.45, 0.45, 0.35, bp(200, 1500), (x) => x * x);
{ const i0 = S(CUES.thump), f = lp(300); let ph = 0; for (let k = 0; k < S(0.4); k++) { const fr = 45 + 60 * Math.exp(-k / (SR * 0.03)); ph += fr / SR; add(SFX, i0 + k, (Math.sin(2 * Math.PI * ph) * 0.9 + f(rnd()) * 2.5) * Math.exp(-k / (SR * 0.09)) * 0.8); } }
// the end lines: two soft chimes in the quiet
for (const [t, notes] of [[23.0, [72, 76, 79]], [24.15, [74, 79, 83]]]) notes.forEach((m, j) => tone(t + j * 0.07, mtof(m), 1.4, 0.09, 0.5, 0, SFX));

// ================= mix, level, write =================
const TAPS = 63, FC = 15000 / SR, KER = Array.from({ length: TAPS }, (_, i) => { const x = i - (TAPS - 1) / 2; const s = x === 0 ? 2 * FC : Math.sin(2 * Math.PI * FC * x) / (Math.PI * x); return s * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (TAPS - 1))); });
const KS = KER.reduce((a, b) => a + b, 0);
function render(withMusic, drive) {
  const out = [new Float32Array(N), new Float32Array(N)];
  for (let c = 0; c < 2; c++) {
    const x = new Float32Array(N);
    for (let i = 0; i < N; i++) x[i] = Math.tanh(((withMusic ? MUS[c][i] : 0) + SFX[c][i]) * drive);
    for (let i = 0; i < N; i++) { let s = 0; for (let k = 0; k < TAPS; k++) { const j = i + k - (TAPS - 1) / 2; if (j >= 0 && j < N) s += KER[k] * x[j]; } out[c][i] = s / KS; }
    for (let i = 0; i < SR * 0.04; i++) out[c][i] *= 0.6 + 0.4 * i / (SR * 0.04);   // the encoder overshoots when everything starts on frame 0
    for (let i = 0; i < SR * 0.01; i++) out[c][N - 1 - i] *= i / (SR * 0.01);
  }
  return out;
}
function writeWav(file, ch, gain) {
  const buf = Buffer.alloc(44 + N * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(ch[c][i] * gain * 32767))), 44 + i * 4 + c * 2);
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, buf);
}
function measure(file) {
  const e = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const s = e.slice(e.lastIndexOf('Summary:'));
  return { I: Number(/I:\s+(-?[\d.]+) LUFS/.exec(s)[1]), peak: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(s)[1]) };
}
for (const [name, withMusic, target] of [['music.wav', true, -12], ['sfx.wav', false, -20]]) {
  const file = path.join(root, 'out', name);
  const ch = render(withMusic, Number(process.env.DRIVE ?? 3.5));
  let pk = 0; for (const c of ch) for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(c[i]));
  let gain = Math.pow(10, -2.5 / 20) / pk;                     // sample peak at -2.5 dBFS at most
  writeWav(file, ch, gain);
  let m = measure(file);
  if (m.I > target) { gain *= Math.pow(10, (target - m.I) / 20); writeWav(file, ch, gain); m = measure(file); }
  console.log(`${name}: ${m.I} LUFS, true peak ${m.peak} dBFS (target ${target} LUFS)`);
}
void COFFEE_CYCLES;
