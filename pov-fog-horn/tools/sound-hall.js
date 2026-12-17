// Sound for the "down the hall" test scene (one continuous shot): room air, the wall clock, the creature's low
// hum and slow clicks growing as the light finds it, a creak, a breath, then the NECK: one hard crack with a
// run of smaller pops, and a second, with the fingers. Made from maths only.
//   node tools/sound-hall.js  ->  out/test-hall.wav
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { HALL_TEST } from '../src/shots.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000, DUR = HALL_TEST.len, N = Math.round(DUR * SR);
let seed = 97531;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const smooth = (x) => x * x * (3 - 2 * x);
const L = new Float32Array(N), R = new Float32Array(N);
const add = (i, v, pan = 0) => { if (i < 0 || i >= N) return; L[i] += v * (1 - Math.max(0, pan)); R[i] += v * (1 + Math.min(0, pan)); };
const lp = (fc) => { const k = 1 - Math.exp(-2 * Math.PI * fc / SR); let z = 0; return (x) => (z += k * (x - z)); };
const lp2 = (fc) => { const a = lp(fc), b = lp(fc); return (x) => b(a(x)); };
const hp = (fc) => { const f = lp(fc); return (x) => x - f(x); };
const bp = (lo, hi) => { const a = hp(lo), b = lp2(hi); return (x) => b(a(x)); };
const S = (t) => Math.round(t * SR);
const fade = (t, a, b, f = 0.05) => seg(t, a, a + f) * (1 - seg(t, b - f, b));
const mono = (len) => new Float32Array(Math.round(len * SR));
function reverb(x, { decay = 0.6, damp = 3000, pre = 0.02 } = {}) {
  const outL = new Float32Array(x.length), outR = new Float32Array(x.length);
  const combs = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617].map((d, i) => ({ n: Math.round((d + pre) * SR * (1 + 0.013 * i)), buf: null, p: 0, f: lp(damp), pan: i % 2 ? 0.6 : -0.6 }));
  for (const c of combs) c.buf = new Float32Array(c.n);
  for (let i = 0; i < x.length; i++) for (const c of combs) { const y = c.buf[c.p]; c.buf[c.p] = x[i] + c.f(y) * decay; c.p = (c.p + 1) % c.n; outL[i] += y * (1 - Math.max(0, c.pan)) * 0.2; outR[i] += y * (1 + Math.min(0, c.pan)) * 0.2; }
  return [outL, outR];
}
function place(x, t, gain = 1, pan = 0, wet = 0, rv = {}) {
  const i0 = S(t);
  for (let i = 0; i < x.length; i++) add(i0 + i, x[i] * gain, pan);
  if (wet > 0) { const tail = mono(x.length / SR + 2.5); tail.set(x); const [wl, wr] = reverb(tail, rv); for (let i = 0; i < tail.length; i++) { if (i0 + i >= N) break; L[i0 + i] += wl[i] * gain * wet; R[i0 + i] += wr[i] * gain * wet; } }
}
function click(len, lo, hi, decay) { const x = mono(len), f = bp(lo, hi); for (let i = 0; i < x.length; i++) x[i] = f(rnd()) * Math.exp(-i / (SR * decay)); return x; }
function crack(size = 1) {
  const x = mono(0.16), snap = hp(2500), ring = bp(900 + 700 * Math.abs(rnd()), 3600), knock = bp(120, 420);
  const fr = 1700 + 900 * Math.abs(rnd());
  for (let i = 0; i < x.length; i++) { const t = i / SR, n = rnd(); x[i] = snap(n) * Math.exp(-t / 0.0012) * 1.6 + ring(n + 0.6 * Math.sin(2 * Math.PI * fr * t)) * Math.exp(-t / (0.009 + 0.006 * size)) * 0.9 + knock(n) * Math.exp(-t / 0.035) * 0.8 * size; }
  return x;
}
function creak(len) { const x = mono(len), f = bp(350, 1500); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; ph += lerp(12, 30, t / len) / SR; x[i] = f(rnd()) * Math.pow(Math.max(0, Math.sin(2 * Math.PI * ph)), 6) * fade(t, 0, len, 0.05) * 1.4; } return x; }
const HALLV = { decay: 0.72, damp: 2200, pre: 0.045 };       // the hall is long and bare: things ring in it

// room air
{ const w = lp2(150); for (let i = 0; i < N; i++) add(i, w(rnd()) * 0.04, 0.2 * Math.sin(i / SR * 0.7)); }
// the wall clock (beside you, dry)
for (let s = 1; s < DUR; s++) { const tock = s % 2, x = mono(0.05), f = bp(tock ? 1100 : 1900, tock ? 2600 : 4200); for (let i = 0; i < x.length; i++) x[i] = f(rnd()) * Math.exp(-i / (SR * 0.006)) * 1.6; place(x, s, 0.26 * (1 - 0.6 * seg(s, 4, 9)), 0.45, 0.4, { decay: 0.35, damp: 2500 }); }
// its hum and slow clicks, growing as the light finds it
{
  const hf = lp2(700), g0 = (t) => smooth(seg(t, HALL_TEST.lightIn[0] - 0.6, HALL_TEST.lightIn[1] + 1.5)) * (1 - seg(t, DUR - 0.08, DUR));
  for (let i = 0; i < N; i++) { const t = i / SR, g = g0(t); if (g < 0.001) continue; const beat = 0.6 + 0.4 * Math.sin(2 * Math.PI * 0.9 * t); const v = Math.sin(2 * Math.PI * 55 * t) * 0.6 + Math.sin(2 * Math.PI * 58.2 * t) * 0.5 + Math.sin(2 * Math.PI * 110.5 * t) * 0.32 * beat + Math.sin(2 * Math.PI * 165 * t + 1) * 0.16 * beat + Math.sin(2 * Math.PI * 221 * t) * 0.07; add(i, hf(v) * 0.1 * g, 0); }
  let t = 2.6; while (t < DUR - 0.3) { const g = g0(t); if (g > 0.05 && Math.abs(t - HALL_TEST.snap1) > 0.5 && Math.abs(t - HALL_TEST.snap2) > 0.5) place(click(0.03, 700, 1900, 0.0035), t, 0.4 * g, 0.2 * rnd(), 0.8, HALLV); t += 0.7 + 0.55 * Math.abs(rnd()); }
}
// it shifts its weight: a long creak; then a slow breath in through that open mouth
place(creak(0.7), 5.6, 0.3, 0, 0.8, HALLV);
{ const len = 1.5, x = mono(len), f = bp(300, 1400), f2 = bp(1800, 3800); for (let i = 0; i < x.length; i++) { const t = i / SR, n = rnd(); x[i] = (f(n) * 0.8 + f2(n) * 0.25) * Math.pow(Math.sin(Math.PI * t / len), 1.6) * (0.85 + 0.15 * Math.sin(t * 46)); } place(x, 7.5, 0.34, 0, 0.9, HALLV); }
// THE NECK: a creak under load, one hard crack with a low thud, a run of pops as it settles
place(creak(0.3), HALL_TEST.snap1 - 0.34, 0.4, 0, 0.6, HALLV);
place(crack(1.8), HALL_TEST.snap1, 1.0, 0, 0.7, HALLV); place(crack(1.3), HALL_TEST.snap1 + 0.012, 0.7, 0.1, 0.5, HALLV);
{ const x = mono(0.3), f = lp2(140); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; ph += lerp(95, 45, seg(t, 0, 0.2)) / SR; x[i] = f(Math.sin(2 * Math.PI * ph)) * Math.exp(-t / 0.09) * 2; } place(x, HALL_TEST.snap1, 0.5); }
{ let t = HALL_TEST.snap1 + 0.13, gap = 0.15; for (let k = 0; k < 4; k++) { place(crack(0.6 + 0.4 * Math.abs(rnd())), t, 0.42 * (0.6 + 0.4 * Math.abs(rnd())), 0.15 * rnd(), 0.7, HALLV); t += gap * (0.7 + 0.5 * Math.abs(rnd())); gap *= 0.8; } }
// again, further over; then the fingers
place(crack(1.6), HALL_TEST.snap2, 0.85, 0, 0.7, HALLV);
{ let t = HALL_TEST.snap2 + 0.2, gap = 0.12; for (let k = 0; k < 6; k++) { place(crack(0.5 + 0.3 * Math.abs(rnd())), t, 0.3 * (0.6 + 0.4 * Math.abs(rnd())), 0.3 * rnd(), 0.7, HALLV); t += gap * (0.7 + 0.5 * Math.abs(rnd())); gap *= 0.9; } }

// level and write
{ const fl = lp2(15000), fr = lp2(15000); for (let i = 0; i < N; i++) { L[i] = fl(Math.tanh(L[i] * 1.2)); R[i] = fr(Math.tanh(R[i] * 1.2)); } }
function write(file, gain) {
  const b = Buffer.alloc(44 + N * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { b.writeInt16LE(Math.round(clamp(L[i] * gain, -1, 1) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(clamp(R[i] * gain, -1, 1) * 32767), 46 + i * 4); }
  fs.writeFileSync(file, b);
}
const out = path.join(root, 'out/test-hall.wav');
write(out, 1);
const measure = () => { const e = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', out, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr; const s = e.slice(e.lastIndexOf('Summary:')); return { I: Number(/I:\s+(-?[\d.]+) LUFS/.exec(s)[1]), peak: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(s)[1]) }; };
let m = measure();
const g = Math.pow(10, Math.min(-18 - m.I, -1.8 - m.peak) / 20);
write(out, g); m = measure();
console.log(`wrote out/test-hall.wav  ${m.I} LUFS, true peak ${m.peak} dBFS`);
