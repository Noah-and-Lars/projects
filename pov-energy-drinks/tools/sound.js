// The sound, made from maths only (no samples, no voice, NO MUSIC: the song is added in Instagram).
// The fridge, a ring-pull "pssht" and gulps for every can (a blur of them in the time-lapse), the counter
// ticking, the stamp, a hard fast heartbeat and a clock at 4 AM, brushing and a sharp tooth "zing", the last can
// clattering into the bin, a throbbing headache, birds and an apple crunch, thuds on the end card.
// Timings come from src/timeline.js.
//   node tools/sound.js  ->  out/sound.wav (about -21 LUFS, so a song added in the app sits on top)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DURATION, CUES, CANS, LAPSE, cansAt, FACTS, SCENES } from '../src/timeline.js';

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
const sceneT = (id) => SCENES.find((s) => s.id === id);
// room tone: a faint hiss (quieter on the end card)
{ const f = lp(300); for (let i = 0; i < N; i++) { const t = i / SR; add(i, f(rnd()) * (t > sceneT('black').t ? 0.025 : 0.05)); } }
// cuts: a small swish into each new scene
for (const s of SCENES.slice(1)) whoosh(s.t - 0.12, 0.26, 0.35);

// DAY 1: the fridge seal, its hum, and every can
noise(CUES.fridge, 0.12, 0.35, bp(200, 1500), (x) => Math.exp(-x * 5));
thump(CUES.fridge, 0.3, 90, 0.04, 800);
{ const f = lp(220); for (let i = 0; i < S(6.0); i++) { const t = i / SR; add(i, (Math.sin(2 * Math.PI * 50 * t) * 0.025 + Math.sin(2 * Math.PI * 100 * t) * 0.018 + f(rnd()) * 0.06) * (1 - seg(t, 5.8, 6.0)), 0.2); } }
CANS.forEach(([s, d], k) => {
  const fast = d < 0.3;
  rustle(s + 0.05 * d, Math.max(0.08, 0.25 * d), fast ? 0.15 : 0.25, 0.25);
  clink(s + 0.28 * d, fast ? 0.12 : 0.2, 0.2, 5000);                       // lifted off the glass shelf
  pssht(s + 0.36 * d, fast ? 0.45 : 0.75, 0.05);
  if (s + 0.55 * d < 6.0) { if (fast) gulp(s + 0.62 * d, 0.5); else for (let g = 0; g < 2; g++) gulp(s + (0.56 + g * 0.11) * d, 0.7); }
  if (s + 0.9 * d < 6.0) clink(s + 0.95 * d, fast ? 0.35 : 0.5, -0.4, 6000);   // tossed on the floor
});
// the counter ticks up, faster and higher in the time-lapse
{ let last = 0; for (let t = 0.2; t < 4.4; t += 1 / 120) { const n = cansAt(t); if (n > last) { blip(t, 700 + n * 45, 0.16); last = n; } } }
// the stamp: a heavy thud and a low buzz
for (const t of CUES.stamp) { thump(t, 1.0, 60, 0.12, 900); noise(t, 0.08, 0.3, bp(150, 1200), (x) => Math.exp(-x * 6)); tone(t, 110, 0.5, 0.18, 0.18); }

// WEEK 2: a hard, fast heartbeat (112 a minute, the same rhythm as the picture's pulse) and the bedroom clock
heartbeat(CUES.heart[0], CUES.heart[1], 60 / 112, 0.75, 0.3);
for (let t = CUES.tick[0] + 0.3; t < CUES.tick[1]; t += 1.0) { tone(t, 3200, 0.02, 0.05, 0.004); tone(t, 1600, 0.03, 0.04, 0.006); }
// cards slide in
for (const t of CUES.cards) whoosh(t, 0.3, 0.35, -0.2);

// MONTH 3: brushing, then a sharp "zing" of tooth pain
{ const f = bp(1800, 9000); for (let i = S(CUES.brush[0]); i < S(CUES.brush[1]); i++) { const t = i / SR; const st = Math.abs(Math.sin((t - 11) * 13)); add(i, f(rnd()) * 0.12 * (0.3 + 0.7 * st) * (1 - seg(t, 11.9, 12.0))); } }
{ const i0 = S(CUES.ow); for (let k = 0; k < S(0.45); k++) { const x = k / S(0.45); add(i0 + k, Math.sin(2 * Math.PI * (2400 + 120 * Math.sin(k / SR * 60)) * k / SR) * Math.exp(-x * 5) * 0.22 + Math.sin(2 * Math.PI * 3530 * k / SR) * Math.exp(-x * 8) * 0.1); } }
thump(CUES.ow, 0.35, 120, 0.04, 1500);

// YOU STOP: the last can into the bin
rustle(16.05, 0.3, 0.25, 0.2);
clink(CUES.binDrop + 0.07, 0.7, 0, 7000); clink(CUES.binDrop + 0.13, 0.4, 0.1, 5000); clink(CUES.binDrop + 0.2, 0.25, -0.1, 4000);
thump(CUES.binDrop + 0.07, 0.3, 140, 0.03, 1200);

// DAY 1 after: a throbbing headache (72 a minute, in time with the picture) and a faint ringing
for (let t = CUES.throb[0]; t < CUES.throb[1]; t += 60 / 72) { thump(t, 0.55, 48, 0.14, 300); }
{ for (let i = S(CUES.throb[0]); i < S(CUES.throb[1]); i++) { const t = i / SR; add(i, Math.sin(2 * Math.PI * 5200 * t) * 0.008 * seg(t, 17.0, 17.6) * (1 - seg(t, 18.6, 18.8))); } }

// WEEK 1 + MONTH 1 after: birds outside; slow breathing while tired
function chirp(t0, f0, v, pan) { const i0 = S(t0); let ph = 0; for (let k = 0; k < S(0.09); k++) { const x = k / S(0.09); ph += (f0 + 1400 * Math.sin(Math.PI * x)) / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.sin(Math.PI * x) * v, pan); } }
for (let t = CUES.birds[0] + 0.2, j = 0; t < CUES.birds[1] - 0.2; j++) { const near = t > 20.3 ? 1 : 0.45; chirp(t, 2600 + (j % 4) * 300, 0.07 * near, -0.5); chirp(t + 0.12, 2900 + (j % 3) * 250, 0.06 * near, -0.5); t += 0.55 + 0.4 * Math.abs(Math.sin(j * 2.3)); }
{ const f = bp(300, 2500); for (let i = S(18.8); i < S(20.3); i++) { const t = i / SR, b = Math.sin(Math.PI * ((t - 18.8) / 1.5)) ** 2; add(i, f(rnd()) * 0.07 * b); } }
// the apple: a crunch on the bite
for (const c of CUES.crunch) for (const d of [0, 0.05, 0.11]) { const f = bp(900, 7000); noise(c + d, 0.07, 0.5 - d * 2, (x) => f(x) * (Math.abs(rnd()) > 0.6 ? 2.2 : 0.5), (x) => Math.exp(-x * 4)); }
// the "1 month later" list ticks in: a soft pop for each line (lower for the bad one)
{ const f = FACTS.find((x) => x.check); f.lines.forEach(([, k], i) => blip(f.t + 0.2 + i * 0.25, k === 'no' ? 330 : k === 'some' ? 520 : 780, 0.14, 0.09)); }

// THE END CARD: a soft low drone, a thud on DON'T TRY THIS, a pop for the question
{ const b = sceneT('black').t; for (let i = S(b); i < N; i++) { const t = i / SR; add(i, (Math.sin(2 * Math.PI * 55 * t) * 0.05 + Math.sin(2 * Math.PI * 82.5 * t) * 0.03) * seg(t, b, b + 0.6) * (1 - seg(t, DURATION - 0.6, DURATION))); } }
thump(CUES.warn, 0.3, 70, 0.08, 600);
thump(CUES.dont, 1.0, 55, 0.14, 800); noise(CUES.dont, 0.06, 0.3, bp(200, 2000), (x) => Math.exp(-x * 6));
{ const i0 = S(CUES.ask); let ph = 0; for (let k = 0; k < S(0.12); k++) { const x = k / S(0.12); ph += (520 + 500 * x) / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.sin(Math.PI * x) * 0.3); } }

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
