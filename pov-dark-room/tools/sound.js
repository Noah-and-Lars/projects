// The sound, made from maths only (no samples, no music: the song is added in Instagram). A cave: a low room
// tone, water drips, the lamp switch and its hum, chalk scratching, soft ticks as the counters move, a rush in
// the time-lapses, a heartbeat while counting, a deep hit when the real count reaches 60, the bolt, the heavy
// steel door, air from outside, a muffled synthesised voice (no words, just its shape) and the reveal hits.
// Timings come from src/timeline.js.   node tools/sound.js  ->  out/sound.wav (about -21 LUFS)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DURATION, CUES, SLEEPS, LAMP_ON, marksAt, myDay, realDay, REVEAL } from '../src/timeline.js';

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

// ================= the sounds, in order =================
const T = DURATION;
const lampOn = (t) => t >= LAMP_ON && !SLEEPS.some(([s, d]) => t >= s && t < s + d);
// 1. room tone: low rumble and a faint 55 Hz drone, slowly growing; quieter while asleep
{ const f = lp(160), g = lp(90); for (let i = 0; i < N; i++) { const t = i / SR, grow = 0.6 + 0.8 * seg(t, 0, 15), sl = lampOn(t) || t < LAMP_ON ? 1 : 0.6; add(i, (f(rnd()) * 0.5 + g(rnd()) * 0.6 + 0.02 * Math.sin(2 * Math.PI * 55 * t) * seg(t, 3, 14)) * 0.35 * grow * sl); } }
// 2. lamp hum (100 Hz and harmonics, very quiet) while the bulb is on
{ for (let i = 0; i < N; i++) { const t = i / SR; if (!lampOn(t) || t > 15.2) continue; const x = 2 * Math.PI * 100 * t; add(i, (Math.sin(x) * 0.5 + Math.sin(2 * x) * 0.25 + Math.sin(3 * x) * 0.12) * 0.006 * (1 - seg(t, 14.9, 15.2))); } }
// 3. water drips: a falling "plink" with two faint echoes
function drip(t0, v, pan) { for (const [d, a] of [[0, 1], [0.13, 0.35], [0.29, 0.15]]) { const i0 = S(t0 + d); let ph = 0; for (let k = 0; k < S(0.12); k++) { const f = 1500 * Math.exp(-k / (SR * 0.03)) + 700; ph += f / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.exp(-k / (SR * 0.025)) * v * a, pan * (d ? -1 : 1)); } } }
for (let t = 0.6, k = 0; t < T - 0.6; k++) { drip(t, 0.09, ((k * 37) % 10) / 10 - 0.5); t += 0.9 + ((k * 53) % 7) * 0.17; }
// 4. the lamp switch
for (const t of CUES.clicks) { click(t, 0.55, 0.2); thump(t, 0.25, 120, 0.02, 1500, 0.2); }
// 5. chalk: a dry scratch for the first mark, a short one for each new mark after that
function scratch(t0, dur, v) { const f = bp(1800, 7000); let am = 0; noise(t0, dur, v, (x) => { am += 0.01 * (Math.abs(rnd()) - am); return f(x) * (0.2 + 6 * am * (0.5 + 0.5 * Math.sin(k0 += 0.004))); }, (x) => Math.sin(Math.PI * Math.min(1, x * 1.3)) ** 0.5, -0.15); }
let k0 = 0;
scratch(CUES.chalk[0][0], CUES.chalk[0][1] - CUES.chalk[0][0], 0.5);
{ let last = 1; for (let t = 2.9; t < 13.1; t += 1 / 120) { const m = marksAt(t); if (m > last) { const fast = t > 6.4; scratch(t, fast ? 0.05 : 0.12, fast ? 0.16 : 0.32); last = m; } } }
function blip(t0, f, v, dur = 0.06) { const i0 = S(t0); for (let k = 0; k < S(dur); k++) { const x = k / S(dur); add(i0 + k, Math.sin(2 * Math.PI * f * k / SR) * Math.sin(Math.PI * x) * v); } }
// 6. counter ticks: yours warm and low, the real one cold and high (quiet)
{ let a = 1, b = 1; for (let t = 1.6; t < REVEAL.t; t += 1 / 120) { const m = myDay(t), r = realDay(t); if (m !== a) { blip(t, 660, 0.07, 0.04); a = m; } if (r !== b) { blip(t, 1760, 0.035, 0.03); b = r; } } }
// 7. the time-lapses: a rising rush
for (const [a, b] of CUES.lapse) { const f = bp(200, 3000); noise(a - 0.1, b - a + 0.3, 0.12, f, (x) => Math.sin(Math.PI * x) ** 1.5); }
// 8. fact cards: a soft low pop
for (const t of CUES.cards) thump(t, 0.25, 90, 0.05, 700);
// 9. tired: a slow breath out while the head droops
{ const f = bp(300, 1800); noise(CUES.yawn, 1.1, 0.07, f, (x) => Math.sin(Math.PI * x) ** 2); }
// 10. counting: finger taps on rock, a heartbeat that speeds up, a deep hit when the real count hits 60
for (const t of CUES.taps) thump(t, 0.3, 180, 0.03, 2500);
{ let t = CUES.heart[0], per = 0.85; while (t < CUES.heart[1]) { for (const [d, a] of [[0, 1], [0.18, 0.6]]) { const i0 = S(t + d); let ph = 0; for (let k = 0; k < S(0.16); k++) { const f = 46 + 28 * Math.exp(-k / (SR * 0.02)); ph += f / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.exp(-k / (SR * 0.05)) * 0.5 * a * seg(t, CUES.heart[0], CUES.heart[0] + 1)); } } t += per; per = Math.max(0.5, per * 0.93); } }
{ const i0 = S(CUES.real60); let ph = 0; for (let k = 0; k < S(1.6); k++) { const f = 48 * (1 - 0.3 * k / S(1.6)); ph += f / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.exp(-k / (SR * 0.5)) * 0.55); } }
// 11. the bolt: a heavy metal clank, then the wheel grinding round
thump(CUES.clank, 1.0, 60, 0.12, 900, 0.45); metal(CUES.clank, 0.22, 0.55, 0.45, 1.4);
creak(CUES.clank + 0.06, 0.35, 70, 120, 0.12, { bodies: [260, 690, 1450], muffle: 3500, pan: 0.45 });
whoosh(CUES.turn, 0.4, 0.12, 0.3);
// 12. the door: a long low metal groan as it swings, and air rushing in from outside
creak(CUES.door[0], CUES.door[1] - CUES.door[0] + 0.1, 40, 18, 0.22, { bodies: [150, 410, 980], muffle: 2500, pan: 0.5 });
thump(CUES.door[1] + 0.05, 0.45, 55, 0.1, 600, 0.5);
{ const f = bp(250, 4000); noise(CUES.outside, T - CUES.outside, 0.2, f, (x) => Math.min(1, x * 4) * (1 - 0.5 * x)); }
// 13. the voice at the door: a muffled synthesised murmur with the shape of the two lines (no real words)
function murmur(t0, t1, f0, v) {
  const F = [[700, 1200], [400, 2000], [550, 900], [300, 2300], [650, 1700]];
  const r1 = [], r2 = []; for (const [a, b] of F) { r1.push(reso(a, 6)); r2.push(reso(b, 9)); }
  const out = lp(2200); let ph = 0;
  for (let i = S(t0); i < S(t1); i++) {
    const t = i / SR, x = (t - t0) / (t1 - t0), syl = (t - t0) * 5.2, si = Math.floor(syl) % F.length, sp = syl % 1;
    const env = Math.sin(Math.PI * Math.min(1, sp * 1.25)) ** 0.7 * Math.min(1, x * 12) * Math.min(1, (1 - x) * 8);
    const f = f0 * (1 + 0.12 * Math.sin(Math.PI * x) - 0.15 * x + 0.02 * rnd());
    ph += f / SR; const src = ((ph % 1) * 2 - 1) * 0.7 + rnd() * 0.08;
    const y = r1[si](src) * 1.0 + r2[si](src) * 0.5;
    add(i, out(y) * env * v * 2.2, 0.4);
  }
}
for (const [a, b] of CUES.voice) murmur(a, b, 118, 0.5);
// 14. the reveal: a deep hit, then the stamp
thump(CUES.reveal, 0.9, 50, 0.2, 500); whoosh(CUES.reveal - 0.12, 0.3, 0.1);
thump(CUES.stamp, 1.0, 70, 0.1, 1200); noise(CUES.stamp, 0.06, 0.35, bp(300, 3000), (x) => Math.exp(-x * 6));
// fade everything out under the closing eyes, so the loop starts in silence before the lamp click
for (let i = S(T - 0.4); i < N; i++) { const k = 1 - seg(i / SR, T - 0.4, T - 0.02); BUS[0][i] *= k; BUS[1][i] *= k; }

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
