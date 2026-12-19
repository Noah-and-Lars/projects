// The sound, made from maths only (no samples, no voice, NO MUSIC: the song is added in Instagram).
// Each place has its own bed of sound (a quiet bedroom with birds, rain and a passing car, wind in the snow,
// waves and gulls, an airport hall with a chime and wheels), every push-up has a breath and a hand/floor sound,
// the counter ticks, the OVERUSE zap, the stamp, and the blue whale: a whistle down, a WHUMP and a whale moan.
// Timings come from src/timeline.js.
//   node tools/sound.js  ->  out/sound.wav (about -21 LUFS, so a song added in the app sits on top)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DURATION, CUES, SCENES, repPhase, sceneAt, totalAt, WHALE } from '../src/timeline.js';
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
const ALL = (fn) => { for (let i = 0; i < N; i++) fn(i, i / SR); };
const inScene = (id, t) => sceneAt(t).id === id;
const edge = (id, t) => { const s = SCENES.find((x) => x.id === id); return seg(t, s.t, s.t + 0.05) * (1 - seg(t, s.end - 0.05, s.end)); };
// room tone
{ const f = lp(300); ALL((i) => add(i, f(rnd()) * 0.04)); }
// cuts: a swish into each new place
for (const s of SCENES.slice(1)) whoosh(s.t - 0.12, 0.26, 0.4);

// ---- beds of sound ----
// bedroom: soft birds outside at dawn
function chirp(t0, f0, v, pan) { const i0 = S(t0); let ph = 0; for (let k = 0; k < S(0.09); k++) { const x = k / S(0.09); ph += (f0 + 1400 * Math.sin(Math.PI * x)) / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.sin(Math.PI * x) * v, pan); } }
for (let t = 0.3, j = 0; t < 3.9; j++) { chirp(t, 2600 + (j % 4) * 300, 0.05, -0.5); chirp(t + 0.12, 2900 + (j % 3) * 250, 0.04, -0.5); t += 0.6 + 0.4 * Math.abs(Math.sin(j * 2.3)); }
// rain: steady hiss with random drop ticks, and a car hissing past on the wet road
{ const f = bp(1500, 9000), g = bp(300, 1500); ALL((i, t) => { const e = edge('rain', t); if (e <= 0) return; add(i, (f(rnd()) * 0.22 + g(rnd()) * 0.08) * e, rnd() * 0.3); }); }
for (let t = 4.05; t < 7.0; t += 0.03 + 0.05 * Math.abs(rnd())) tone(t, 3000 + 2500 * Math.abs(rnd()), 0.02, 0.03, 0.004, rnd() * 0.8);
{ const f = bp(400, 3000); noise(4.9, 1.6, 0.35, f, (x) => Math.sin(Math.PI * x) ** 2, 0); }
// snow: wind, soft and gusty
{ const f = bp(200, 900); ALL((i, t) => { const e = edge('snow', t); if (e <= 0) return; add(i, f(rnd()) * (0.25 + 0.15 * Math.sin(t * 1.7)) * e, 0.3 * Math.sin(t * 0.8)); }); }
// beach: waves rolling in and a gull or two
{ const f = bp(150, 2500); ALL((i, t) => { const e = edge('beach', t); if (e <= 0) return; const w = Math.pow(Math.sin(Math.PI * (((t - 10) / 2.4) % 1)), 3); add(i, f(rnd()) * (0.06 + 0.35 * w) * e, -0.2); }); }
function gull(t0, v, pan) { const i0 = S(t0); let ph = 0; for (let k = 0; k < S(0.35); k++) { const x = k / S(0.35); ph += (1400 + 500 * Math.sin(Math.PI * x) - 600 * x) / SR; add(i0 + k, (Math.sin(2 * Math.PI * ph) + 0.3 * Math.sin(4 * Math.PI * ph)) * Math.sin(Math.PI * x) * v, pan); } }
gull(10.3, 0.06, 0.5); gull(10.75, 0.05, 0.5); gull(12.2, 0.04, -0.4);
// airport: a hall murmur, a chime, footsteps and a suitcase rumbling past
{ const f = bp(250, 1800); let am = 0; ALL((i, t) => { if (!inScene('airport', t) || t > WHALE.land) return; am += 0.0003 * (Math.abs(rnd()) - am); add(i, f(rnd()) * (0.1 + 0.6 * am) * seg(t, 13, 13.05), 0); }); }
tone(13.15, 784, 1.0, 0.07, 0.35, 0.2); tone(13.55, 523, 1.2, 0.07, 0.45, 0.2);
for (let t = 13.1; t < 15.3; t += 0.36) thump(t, 0.12, 110, 0.03, 1500, -0.3 + 0.25 * (t - 13));
{ const f = bp(80, 600); ALL((i, t) => { if (t < 13 || t > 15.6) return; const x = 3.2 - 1.15 * (t - 13) + 0.45; add(i, f(rnd()) * 0.22 * Math.exp(-x * x * 0.4) * (0.7 + 0.3 * Math.sin(t * 60)), clamp(x / 3, -1, 1)); }); }

// ---- every push-up: an effort breath on the way up and a floor sound at the bottom ----
// (in the time-lapse places the reps are a blur, so they are quieter)
{
  let lastRep = 0, lastScene = '';
  for (let t = 0; t < 15.3; t += 1 / 400) {
    const sc = sceneAt(t);
    if (sc.id !== lastScene) { lastScene = sc.id; lastRep = 0; }
    const ph = repPhase(t), rep = Math.floor(ph + 0.5);          // half way = the bottom
    if (rep > lastRep) {
      lastRep = rep;
      const v = sc.id === 'bed' && t < 1.8 ? 1 : 0.55;
      // the bottom: palms pressing / the floor
      if (sc.id === 'rain') noise(t, 0.08, 0.25 * v, bp(800, 6000), (x) => Math.exp(-x * 5));
      else if (sc.id === 'snow') { const f = bp(900, 6000); noise(t, 0.12, 0.3 * v, (x) => f(x) * (Math.abs(rnd()) > 0.7 ? 2 : 0.4), (x) => Math.exp(-x * 3)); }
      else if (sc.id === 'beach') noise(t, 0.12, 0.2 * v, bp(1500, 7000), (x) => Math.sin(Math.PI * x));
      else if (sc.id === 'airport') tone(t, 2400, 0.06, 0.03 * v, 0.02);
      else creak(t, 0.12, 400, 900, 0.06 * v, { muffle: 3000 });
      // the push back up: a short, hard breath out
      noise(t + 0.08, 0.16, (sc.id === 'bed' && t > 2.8 ? 0.4 : 0.28) * v, bp(400, 2500), (x) => Math.sin(Math.PI * Math.min(1, x * 1.6)) * Math.exp(-x * 2));
    }
  }
}
// the counter ticks up (faster and higher in the time-lapses)
{ let last = 0, lt = -1; for (let t = 0.2; t < 15.4; t += 1 / 120) { const n = totalAt(t); if (n !== last && t - lt > 0.045) { blip(t, 900 + 400 * ((n % 1000) / 1000), 0.06); last = n; lt = t; } } }
// fact cards slide in
for (const t of CUES.cards) whoosh(t, 0.3, 0.3, -0.2);
// OVERUSE: a sharp crack and a sting
click(CUES.zap, 0.7); thump(CUES.zap, 0.5, 140, 0.03, 2500);
{ const i0 = S(CUES.zap); for (let k = 0; k < S(0.6); k++) { const x = k / S(0.6); add(i0 + k, Math.sin(2 * Math.PI * (1900 + 90 * Math.sin(k / SR * 50)) * k / SR) * Math.exp(-x * 5) * 0.16); } }
// THE STAMP: 365,000
thump(CUES.stamp, 1.0, 60, 0.12, 900); noise(CUES.stamp, 0.08, 0.3, bp(150, 1200), (x) => Math.exp(-x * 6)); tone(CUES.stamp, 110, 0.5, 0.18, 0.18);
// THE WHALE: a falling whistle, the WHUMP, then a long whale moan
{ const i0 = S(CUES.whaleFall), n = S(CUES.whaleLand - CUES.whaleFall); let ph = 0; for (let k = 0; k < n; k++) { const x = k / n; ph += (1800 - 1300 * x) / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * 0.1 * Math.min(1, x * 4)); } }
whoosh(CUES.whaleLand - 0.25, 0.3, 0.6);
thump(CUES.whaleLand, 1.4, 42, 0.25, 600); thump(CUES.whaleLand + 0.02, 0.8, 75, 0.1, 1200);
noise(CUES.whaleLand, 0.25, 0.5, bp(100, 900), (x) => Math.exp(-x * 5));
{ const i0 = S(CUES.whaleLand + 0.35), n = S(1.7); let ph = 0; const F = reso(600, 4);
  for (let k = 0; k < n; k++) { const x = k / n; ph += (240 - 90 * x + 20 * Math.sin(x * 9)) / SR; const s = Math.sin(2 * Math.PI * ph) + 0.4 * Math.sin(4 * Math.PI * ph); add(i0 + k, (s * 0.12 + F(s) * 0.05) * Math.sin(Math.PI * x) ** 0.7, 0.1); } }
// the final push: a long strained breath while you lift it
noise(16.75, 1.1, 0.3, bp(300, 2000), (x) => Math.sin(Math.PI * x) * (0.6 + 0.4 * Math.sin(x * 40)));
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
