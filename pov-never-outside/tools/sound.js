// The sound, made from maths only (no samples, no voice, NO MUSIC: the song is added in Instagram).
// Birds and street noise that the curtains muffle, curtain rings, a flat that hums, a doorbell and a thud for every
// delivery in the time-lapse, typing and a clock at 3:40 AM, a low hit on the shocking number, a closing-in drone,
// then the latch, the door, and the outside (birds, wind, street) rushing in with a rising shimmer into the white.
// Timings come from src/timeline.js.
//   node tools/sound.js  ->  out/sound.wav (about -21 LUFS, so a song added in the app sits on top)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DURATION, CUES, LAPSE, dayAt, FACTS, SCENES } from '../src/timeline.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000, N = Math.round(DURATION * SR);
let seed = 24680;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const BUS = [new Float32Array(N), new Float32Array(N)];
const add = (i, v, pan = 0) => { if (i < 0 || i >= N) return; BUS[0][i] += v * (1 - Math.max(0, pan)); BUS[1][i] += v * (1 + Math.min(0, pan)); };
const lp = (fc) => { const k = 1 - Math.exp(-2 * Math.PI * fc / SR); let z = 0; return (x) => (z += k * (x - z)); };
const hp = (fc) => { const f = lp(fc); return (x) => x - f(x); };
const bp = (lo, hi) => { const a = hp(lo), b = lp(hi); return (x) => b(a(x)); };
// a two-pole resonator (a ringing body: wood, metal, a throat)
const reso = (f, q) => { const r = Math.exp(-Math.PI * f / (q * SR)), c = 2 * r * Math.cos(2 * Math.PI * f / SR); let y1 = 0, y2 = 0; return (x) => { const y = x * (1 - r) + c * y1 - r * r * y2; y2 = y1; y1 = y; return y; }; };
const S = (t) => Math.round(t * SR);

// ---------- building blocks ----------
function tone(t0, f, dur, v, dec, pan = 0) { const i0 = S(t0); for (let k = 0; k < S(dur); k++) add(i0 + k, Math.sin(2 * Math.PI * f * k / SR) * Math.min(1, k / 80) * Math.exp(-k / (SR * dec)) * v, pan); }
function noise(t0, dur, v, filt, shape, pan = 0) { const i0 = S(t0); for (let k = 0; k < S(dur); k++) add(i0 + k, filt(rnd()) * shape(k / S(dur)) * v, pan); }
// a low thump (a body landing, a foot on the floor); muffle = lowpass for "downstairs"
function thump(t0, v, f0 = 70, dec = 0.09, muffle = 400, pan = 0) {
  const i0 = S(t0), f = lp(muffle), g = lp(muffle); let ph = 0;
  for (let k = 0; k < S(dec * 6); k++) { const fr = f0 * (0.65 + 0.6 * Math.exp(-k / (SR * 0.02))); ph += fr / SR; add(i0 + k, g(Math.sin(2 * Math.PI * ph) * 0.9 + f(rnd()) * 1.8 * Math.exp(-k / (SR * 0.015))) * Math.exp(-k / (SR * dec)) * v, pan); }
}
// a wooden creak: stick-slip pulses at a wandering rate, ringing through a few wooden resonances
function creak(t0, dur, r0, r1, v, { muffle = 6000, pan = 0, bodies = [380, 920, 1750] } = {}) {
  const i0 = S(t0), R = bodies.map((f, j) => reso(f, 9 + j * 4)), out = lp(muffle);
  let next = 0, ph = 0;
  for (let k = 0; k < S(dur) + S(0.15); k++) {
    const x = k / S(dur);
    let imp = 0;
    if (x < 1 && k >= next) {
      const rate = lerp(r0, r1, x) * (1 + 0.25 * Math.sin(ph += 0.0007) + 0.18 * rnd());
      next = k + Math.max(8, Math.round(SR / rate));
      imp = (0.6 + 0.4 * Math.abs(rnd())) * Math.sin(Math.PI * Math.min(1, x * 1.15)) ** 0.6;
    }
    const s = R.reduce((acc, r, j) => acc + r(imp) * [1, 0.7, 0.4][j], 0);
    add(i0 + k, out(s) * v * 3, pan);
  }
}
function heartbeat(t0, t1, period, v, grow = 0) {
  for (let t = t0; t < t1; t += period) {
    const vv = v * (1 + grow * seg(t, t0, t1));
    for (const [d, a] of [[0, 1], [0.19, 0.65]]) { const i0 = S(t + d); let ph = 0; for (let k = 0; k < S(0.16); k++) { const f = 46 + 28 * Math.exp(-k / (SR * 0.02)); ph += f / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.exp(-k / (SR * 0.05)) * vv * a); } }
  }
}
function whoosh(t0, dur, v, pan = 0) { const f1 = bp(300, 1400), f2 = bp(1200, 5000); noise(t0, dur, v, (x) => f1(x) * 0.8 + f2(x) * 0.6, (x) => Math.sin(Math.PI * x) ** 2, pan); }
function rustle(t0, dur, v, pan = 0) { const f = bp(600, 5000); let am = 0; noise(t0, dur, v, (x) => { am += 0.002 * (Math.abs(rnd()) - am); return f(x) * (0.3 + 3 * am); }, (x) => Math.sin(Math.PI * x), pan); }
function click(t0, v, pan = 0) { tone(t0, 2200, 0.02, v, 0.003, pan); tone(t0, 900, 0.04, v * 0.7, 0.008, pan); }
// a metal pan: inharmonic ringing partials plus the hit
function metal(t0, v, scale = 1, pan = 0, dur = 1.6) {
  const P = [[430, 1, 0.9], [1043, 0.65, 0.7], [1810, 0.5, 0.5], [2650, 0.32, 0.35], [3930, 0.22, 0.25], [5120, 0.12, 0.15]];
  for (const [f, a, d] of P) tone(t0, f * scale * (1 + 0.003 * rnd()), dur * d * 1.5, v * a, d * 0.35, pan);
  noise(t0, 0.05, v * 1.2, hp(2500), (x) => Math.exp(-x * 6), pan);
}
// a ring pull: a click, then the fizz rushing out
function pssht(t0, v, pan = 0) {
  click(t0, v * 0.6, pan); tone(t0, 2600, 0.03, v * 0.25, 0.006, pan);
  const f = bp(2500, 11000); noise(t0 + 0.01, 0.32, v * 0.9, f, (x) => Math.min(1, x * 25) * Math.exp(-x * 4.5), pan);
}
// a gulp: a low wet "glk"
function gulp(t0, v) {
  const i0 = S(t0), F = reso(380, 5); let ph = 0;
  for (let k = 0; k < S(0.12); k++) { const x = k / S(0.12); ph += (150 + 260 * x) / SR; add(i0 + k, (Math.sin(2 * Math.PI * ph) * 0.6 + F(rnd()) * 3) * Math.sin(Math.PI * x) * v); }
}
// an empty can hitting something: a hollow aluminium clink and rattle
function clink(t0, v, pan = 0, muffle = 9000) {
  const o = lp(muffle);
  for (const [f, a, d] of [[1180, 1, 0.05], [2890, 0.6, 0.035], [4410, 0.35, 0.025]]) tone(t0, f * (1 + 0.02 * rnd()), 0.2, v * a, d, pan);
  noise(t0, 0.04, v * 0.8, (x) => o(hp(1500)(x)), (x) => Math.exp(-x * 7), pan);
}
function blip(t0, f, v, dur = 0.06) { const i0 = S(t0); for (let k = 0; k < S(dur); k++) { const x = k / S(dur); add(i0 + k, Math.sin(2 * Math.PI * f * k / SR) * Math.sin(Math.PI * x) * v); } }

// ================= the sounds, in order =================
function chirp(t0, f0, v, pan) { const i0 = S(t0); let ph = 0; for (let k = 0; k < S(0.09); k++) { const x = k / S(0.09); ph += (f0 + 1400 * Math.sin(Math.PI * x)) / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.sin(Math.PI * x) * v, pan); } }
const D = CUES.door;
// room tone: a faint hiss
{ const f = lp(300); for (let i = 0; i < N; i++) add(i, f(rnd()) * 0.04); }
// cuts: a small swish into each new scene
for (const s of SCENES.slice(1)) whoosh(s.t - 0.12, 0.26, 0.3);

// DAY 1: birds and a little street noise outside, muffled more and more as the curtains shut
{
  const [c0, c1] = CUES.curtain;
  for (let t = 0.05, j = 0; t < 2.0; j++) { const v = 1 - seg(t, c0, c1) * 0.85; chirp(t, 2600 + (j % 4) * 300, 0.09 * v, -0.3); chirp(t + 0.12, 2900 + (j % 3) * 250, 0.07 * v, 0.3); t += 0.32 + 0.25 * Math.abs(Math.sin(j * 2.3)); }
  const f = bp(150, 1800); for (let i = 0; i < S(2.3); i++) { const t = i / SR; add(i, f(rnd()) * 0.09 * (1 - 0.85 * seg(t, c0, c1))); }
  // the curtains: fabric swish and the rings sliding along the rod
  rustle(c0, c1 - c0, 0.5, 0); whoosh(c0 + 0.1, c1 - c0, 0.35, 0);
  for (let t = c0; t < c1; t += 0.045) { tone(t, 3100 + 400 * Math.sin(t * 40), 0.03, 0.035, 0.006, 0.4); tone(t + 0.02, 2800, 0.03, 0.03, 0.006, -0.4); }
  thump(c1, 0.25, 140, 0.03, 1500);
}
// the flat hums from now on: a fridge / computer drone that grows heavier over the year
{ const f = lp(180); const [h0, h1] = CUES.hum; for (let i = S(h0); i < S(h1); i++) { const t = i / SR; const g = 0.6 + 0.8 * seg(t, 9, 16); add(i, (Math.sin(2 * Math.PI * 50 * t) * 0.02 + Math.sin(2 * Math.PI * 100 * t) * 0.012 + f(rnd()) * 0.05) * g * seg(t, h0, h0 + 0.3) * (1 - seg(t, h1 - 0.3, h1))); } }
// the time-lapse: every delivery lands by the door with a cardboard thud and a doorbell "ding" (short, fast)
CUES.drops.forEach((t, j) => {
  thump(t + 0.11, 0.55, 95, 0.05, 900, 0.2);
  noise(t + 0.11, 0.06, 0.25, bp(300, 2500), (x) => Math.exp(-x * 7), 0.2);
  tone(t, 1320, 0.25, 0.07, 0.08, 0.3); tone(t + 0.08, 990, 0.3, 0.06, 0.1, 0.3);
});
// the counter ticking up in the time-lapse
{ let last = 1; for (let t = LAPSE[0]; t < LAPSE[1]; t += 1 / 120) { const d = dayAt(t); if (d > last) { blip(t, 600 + d * 18, 0.08, 0.04); last = d; } } }

// DAY 90: typing at 3:40 AM and the clock ticking
{ const [k0, k1] = CUES.typing; for (let t = k0 + 0.15, j = 0; t < k1 - 0.1; j++) { click(t, 0.09 + 0.04 * Math.abs(rnd()), (j % 2 ? 0.15 : -0.15)); noise(t, 0.02, 0.08, bp(1500, 6000), (x) => Math.exp(-x * 8)); t += 0.07 + 0.09 * Math.abs(rnd()) + (j % 9 === 8 ? 0.35 : 0); } }
for (let t = CUES.tick[0] + 0.3; t < CUES.tick[1]; t += 1.0) { tone(t, 3200, 0.02, 0.05, 0.004); tone(t, 1600, 0.03, 0.04, 0.006); }
// cards slide in; the follow tag stays silent (standing rule)
for (const t of CUES.cards) whoosh(t, 0.3, 0.3, -0.2);
// the shocking number: a heavy low hit
thump(CUES.shock + 0.15, 0.9, 55, 0.14, 800); tone(CUES.shock + 0.15, 110, 0.5, 0.14, 0.18);
// DAY 364: a slow, low drone that closes in (the room feels smaller), and a heavy sigh
{ for (let i = S(13.0); i < S(16.2); i++) { const t = i / SR, u = seg(t, 13.0, 16.2); add(i, (Math.sin(2 * Math.PI * 55 * t) + 0.5 * Math.sin(2 * Math.PI * 58.5 * t)) * 0.05 * (0.3 + 0.7 * u) * (1 - seg(t, 16.0, 16.2))); } }
{ const f = bp(250, 2200); for (let i = S(14.4); i < S(15.4); i++) { const t = i / SR, b = Math.sin(Math.PI * seg(t, 14.4, 15.4)) ** 2; add(i, f(rnd()) * 0.1 * b); } }

// DAY 365: steps to the door, the latch, the door opening, and the outside rushing in
for (const t of [16.25, 16.6]) thump(t, 0.35, 75, 0.05, 500, t < 16.4 ? -0.1 : 0.1);
click(D.unlock, 0.35, 0.1); thump(D.unlock + 0.02, 0.2, 200, 0.02, 2500, 0.1); click(D.unlock + 0.14, 0.25, 0.1);
creak(D.open0, 0.8, 30, 14, 0.06, { muffle: 4000, bodies: [300, 760, 1500] });
noise(D.open0, 0.25, 0.25, bp(100, 900), (x) => Math.sin(Math.PI * x));   // the seal letting go
// the world outside: birds, wind, a busy street, then a bright rising shimmer as everything goes white
{
  const w = bp(200, 3000), st = bp(80, 900);
  for (let i = S(D.open0); i < N; i++) { const t = i / SR, o = seg(t, D.open0, D.open1 - 0.2); const tail = 1 - seg(t, DURATION - 0.35, DURATION); add(i, (w(rnd()) * 0.16 + st(rnd()) * 0.12) * o * tail); }
  for (let t = D.open0 + 0.15, j = 0; t < DURATION - 0.3; j++) { const v = seg(t, D.open0, D.open1); chirp(t, 2500 + (j % 5) * 260, 0.12 * v, (j % 2 ? 0.4 : -0.4)); t += 0.16 + 0.18 * Math.abs(Math.sin(j * 1.9)); }
  for (const f of [880, 1320, 1760, 2640]) { const i0 = S(D.white0); for (let k = 0; k < S(DURATION - D.white0); k++) { const t = D.white0 + k / SR; const e = seg(t, D.white0, D.white1) ** 1.5 * (1 - seg(t, DURATION - 0.4, DURATION)); add(i0 + k, Math.sin(2 * Math.PI * f * (1 + 0.002 * Math.sin(t * 5)) * k / SR) * 0.03 * e); } }
}

// ================= level and write =================
const TAPS = 63, FC = 15000 / SR, KER = Array.from({ length: TAPS }, (_, i) => { const x = i - (TAPS - 1) / 2; const s = x === 0 ? 2 * FC : Math.sin(2 * Math.PI * FC * x) / (Math.PI * x); return s * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (TAPS - 1))); });
const KS = KER.reduce((a, b) => a + b, 0);
function render(drive) {
  const out = [new Float32Array(N), new Float32Array(N)];
  for (let c = 0; c < 2; c++) {
    const x = new Float32Array(N);
    for (let i = 0; i < N; i++) x[i] = Math.tanh(BUS[c][i] * drive);
    for (let i = 0; i < N; i++) { let s = 0; for (let k = 0; k < TAPS; k++) { const j = i + k - (TAPS - 1) / 2; if (j >= 0 && j < N) s += KER[k] * x[j]; } out[c][i] = s / KS; }
    for (let i = 0; i < SR * 0.01; i++) { out[c][i] *= i / (SR * 0.01); out[c][N - 1 - i] *= i / (SR * 0.01); }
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
const TARGET = Number(process.env.TARGET ?? -21);
const file = path.join(root, 'out', 'sound.wav');
const ch = render(Number(process.env.DRIVE ?? 1.6));
let pk = 0; for (const c of ch) for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(c[i]));
let gain = Math.pow(10, -2.5 / 20) / pk;                     // sample peak at -2.5 dBFS at most
writeWav(file, ch, gain);
let m = measure(file);
if (m.I > TARGET) { gain *= Math.pow(10, (TARGET - m.I) / 20); writeWav(file, ch, gain); m = measure(file); }
console.log(`sound.wav: ${m.I} LUFS, true peak ${m.peak} dBFS (target ${TARGET} LUFS)`);
