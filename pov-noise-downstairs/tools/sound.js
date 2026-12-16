// The sound, made from maths only (no samples, no voice, NO MUSIC: the song is added in Instagram).
// A thud downstairs, your heartbeat, the phone, the torch click, the bed, footsteps, the racket, the door,
// a creak on every stair, the buzzing kitchen light, the fridge hum, the cat chewing, the pan's CLANG and
// rattle, the swing, a little "mrrp", a pop for the comment prompt. Timings come from CUES in src/timeline.js.
//   node tools/sound.js  ->  out/sound.wav (about -21 LUFS, so a song added in the app sits on top)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DURATION, CUES, STEPS, flicker } from '../src/timeline.js';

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
// chewing: a wet click and a crunch per bite
function chew(t0, v, muffle = 8000, pan = 0) {
  const f = bp(1200, 6000), o = lp(muffle);
  noise(t0, 0.09, v, (x) => o(f(x) * (Math.abs(rnd()) > 0.75 ? 2.5 : 0.6)), (x) => Math.exp(-x * 3.5), pan);
  thump(t0 + 0.01, v * 0.35, 140, 0.03, Math.min(muffle, 900), pan);
}
// a little cat trill: a voiced sound, pitch up and down, fluttering, through two "throat" resonances
function mrrp(t0, v, pan = 0.1) {
  const i0 = S(t0), dur = 0.48, F1 = reso(850, 6), F2 = reso(2300, 8), F3 = reso(3400, 10);
  let ph = 0;
  for (let k = 0; k < S(dur); k++) {
    const x = k / S(dur);
    const f0 = 380 + 180 * Math.sin(Math.PI * Math.min(1, x * 1.6)) - 60 * x;
    ph += f0 / SR;
    let src = 0; for (let h = 1; h <= 12; h++) src += Math.sin(2 * Math.PI * ph * h) / h;
    const trill = 0.35 + 0.65 * Math.abs(Math.sin(2 * Math.PI * 26 * x * dur)) * (x < 0.4 ? 1 : 0.3);
    const env = Math.min(1, x * 12) * Math.pow(1 - x, 1.4);
    add(i0 + k, (F1(src) * 1.2 + F2(src) * 0.9 + F3(src) * 0.4) * trill * env * v * 6, pan);
  }
}

// ================= the sounds, in order =================
// room tone: a faint hiss and the hum of a quiet house at night (all the way through, quieter on the black)
{ const f = lp(260), w = bp(150, 900); let gust = 0; for (let i = 0; i < N; i++) { const t = i / SR; gust += 0.00002 * (rnd() - gust * 0.5); add(i, (f(rnd()) * 0.05 + w(rnd()) * (0.012 + Math.abs(gust) * 0.4)) * (t > CUES.loopCut ? 0.7 : 1)); } }
// 0: THUD downstairs (the cat jumping down off something), muffled through the floor
thump(CUES.thud, 1.0, 58, 0.16, 260);
thump(CUES.thud + 0.11, 0.35, 75, 0.08, 300);
// heartbeat while you freeze (speeding up a little), and again before "three"
heartbeat(CUES.heart[0], CUES.heart[1], 0.74, 0.38, 0.4);
heartbeat(CUES.heart2[0], CUES.heart2[1], 0.52, 0.34, 0.6);
// the phone comes up (sleeve rustle), the creak downstairs, the torch
rustle(CUES.phoneUp - 0.1, 0.35, 0.25, -0.2);
creak(CUES.creak1, 0.75, 70, 140, 0.55, { muffle: 900, bodies: [260, 610, 1150] });
click(CUES.torchTap, 0.4, -0.15);
click(CUES.torchOn, 0.8, -0.15); tone(CUES.torchOn, 4200, 0.05, 0.12, 0.01, -0.15); thump(CUES.torchOn, 0.25, 160, 0.02, 2000, -0.15);
// out of bed: duvet rustle, the bed springs, footsteps, the racket, the bedroom door
rustle(CUES.bedGetUp, 0.75, 0.45, 0.1);
creak(CUES.bedGetUp + 0.2, 0.35, 160, 260, 0.18, { bodies: [520, 1300, 2600] });
for (const t of CUES.footsteps) { thump(t, 0.3, 90, 0.05, 600); noise(t, 0.08, 0.05, bp(800, 3000), (x) => Math.exp(-x * 5)); }
tone(CUES.racket, 1600, 0.05, 0.3, 0.012, 0.3); thump(CUES.racket, 0.45, 180, 0.03, 1500, 0.3); rustle(CUES.racket - 0.05, 0.25, 0.4, 0.3);
whoosh(CUES.racketWhoosh, 0.3, 0.7, 0.3);
creak(CUES.door, 0.85, 70, 170, 2.0, { bodies: [300, 760, 1500] });
// the stairs: a foot and a creak on every step, each a bit different and louder further down
STEPS.forEach((t, j) => {
  thump(t + 0.02, 0.34, 85, 0.05, 700);
  const loud = 0.28 + 0.28 * (j / 11) + (j === 2 ? 0.25 : 0) + (j === 9 ? 0.2 : 0);
  const r0 = 50 + ((j * 37) % 5) * 14, r1 = r0 + 40 + ((j * 13) % 4) * 25;
  creak(t + 0.04, 0.26 + ((j * 7) % 3) * 0.07, r0, r1, loud, { bodies: [300 + ((j * 53) % 4) * 40, 800 + ((j * 29) % 3) * 90, 1600] });
});
for (const t of [14.85, 17.15, 17.6]) { thump(t, 0.22, 95, 0.04, 600); }
// the fridge hum (you are in the house now), louder near the kitchen
{ const f = lp(200); for (let i = S(CUES.fridgeHum[0]); i < S(CUES.fridgeHum[1]); i++) { const t = i / SR, near = 0.35 + 0.65 * seg(t, 12, 15.2), env = seg(t, 9.0, 9.3) * (1 - seg(t, 22.8, 23.0) * 0.6); add(i, (Math.sin(2 * Math.PI * 50 * t) * 0.03 + Math.sin(2 * Math.PI * 100 * t) * 0.022 + f(rnd()) * 0.08) * near * env, 0.25); } }
// the kitchen light: a mains buzz while it is on, a tick each time it switches
{
  const f = bp(90, 2500); let last = 0;
  for (let i = S(CUES.flicker[0] - 0.05); i < S(CUES.flicker[1] + 0.05); i++) {
    const t = i / SR, on = flicker(t);
    const saw = ((t * 100) % 1) * 2 - 1;
    add(i, f(saw) * on * 0.38 * (0.4 + 0.6 * seg(t, 12, 15)), -0.1);
    if ((on > 0.1) !== (last > 0.1)) { tone(t, 3100, 0.015, 0.08, 0.003, -0.1); }
    last = on;
  }
}
// the cat eating behind the fridge door (muffled), the swipe, the CLANG, the pan rattling down
// bites land when the jaw closes in the picture: |sin(pi * rate * t)| = 0, i.e. at t = n / rate
for (let n = Math.ceil(14.6 * 3.2); n / 3.2 < 18.1; n++) { const t = n / 3.2; chew(t, 0.22 * (0.6 + 0.4 * seg(t, 14.6, 16)), 1800, 0.3); }
noise(CUES.clang - 0.33, 0.14, 0.2, bp(500, 3000), (x) => Math.sin(Math.PI * x), 0.25);          // the pan scrapes off the worktop
metal(CUES.clang, 0.62, 1, 0.2, 1.8);
thump(CUES.clang, 0.6, 110, 0.06, 1200, 0.2);
{ let t = CUES.clang + 0.2, gap = 0.17, a = 0.22; while (gap > 0.022 && t < CUES.clang + 1.7) { metal(t, a, 1.18, 0.2, 0.25); t += gap; gap *= 0.84; a *= 0.88; } }
// the jump round the door: a swish of the racket; then the cat
whoosh(CUES.swing, 0.32, 1.2, 0.35);
// the reveal sting: the chewing stops dead and a comic record-scratch lands as the cat turns to stare
{
  const i0 = S(CUES.cat + 0.05);
  for (const [d, len, up] of [[0, 0.11, 1], [0.13, 0.16, -1]]) {
    const j0 = i0 + S(d); let y1 = 0, y2 = 0;
    for (let k = 0; k < S(len); k++) {
      const x = k / S(len), f = up > 0 ? 450 + 2700 * x * x : 3000 - 2600 * Math.sqrt(x);          // a band that sweeps up, then down
      const r = Math.exp(-Math.PI * f / (5 * SR)), c = 2 * r * Math.cos(2 * Math.PI * f / SR);
      const y = rnd() * (1 - r) + c * y1 - r * r * y2; y2 = y1; y1 = y;
      add(j0 + k, y * Math.sin(Math.PI * x) * 2.4, 0.05);
    }
  }
}
for (let n = Math.ceil(20.9 * 2.2); n / 2.2 < CUES.loopCut - 0.1; n++) { const t = n / 2.2; if (t > CUES.mrrp - 0.1 && t < CUES.mrrp + 0.5) continue; chew(t, t > 23.0 ? 0.28 : 0.5, 9000, 0.1); }
mrrp(CUES.mrrp, 0.075);
// the comment prompt pops in
{ const i0 = S(CUES.promptPop); let ph = 0; for (let k = 0; k < S(0.12); k++) { const x = k / S(0.12); ph += (520 + 500 * x) / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.sin(Math.PI * x) * 0.3); } }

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
