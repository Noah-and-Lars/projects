// The sound, made from maths only (no samples, no voice, NO MUSIC: the song is added in Instagram).
// Phone blip, time-jump whooshes with racing clock ticks, the can (grab, crack, fizz, gulps, clink), a fast
// heartbeat, drumming fingers, a wobbly drone, the missed grab, the microsleep (everything sinks to silence,
// then a gasp), the walls breathing, dripping melt sounds, the lamp creaking awake and squeaking as it waves,
// a soft pop for the "don't try this" sticker. Timings come from CUES in src/timeline.js.
//   node tools/sound.js  ->  out/sound.wav (about -21 LUFS, so a song added in the app sits on top)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DURATION, CUES, BREATH, DIM } from '../src/timeline.js';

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
const PI2 = 2 * Math.PI;
function blip(t0, f0, f1, dur, v, pan = 0) { const i0 = S(t0); let ph = 0; for (let k = 0; k < S(dur); k++) { const x = k / S(dur); ph += lerp(f0, f1, x) / SR; add(i0 + k, Math.sin(PI2 * ph) * Math.sin(Math.PI * x) * v, pan); } }
function ticks(t0, dur, n, v) { for (let j = 0; j < n; j++) { const x = j / n; click(t0 + dur * (1 - (1 - x) * (1 - x)), v * (0.5 + 0.5 * x)); } }
function gulp(t0, v) { blip(t0, 210, 95, 0.13, v); thump(t0 + 0.02, v * 0.6, 90, 0.05, 500); noise(t0, 0.1, v * 0.15, bp(400, 1600), (x) => Math.sin(Math.PI * x)); }
// room tone all the way through (a faint hiss and hum)
{ const f = lp(260); for (let i = 0; i < N; i++) add(i, f(rnd()) * 0.05); }
// HOUR 1: a tick, then the counter flips with a bright blip
click(0.04, 0.25, 0.2);
blip(CUES.jump[0], 660, 1320, 0.12, 0.32, 0.2); tone(CUES.jump[0] + 0.1, 1760, 0.2, 0.08, 0.05, 0.2);
// every time jump: a whoosh and a burst of racing clock ticks
for (const t of CUES.whoosh) { whoosh(t - 0.1, 0.5, 1.1); ticks(t - 0.05, 0.45, 9, 0.22); }
// HOUR 12: a fast heartbeat under everything
heartbeat(CUES.heartFast[0] + 0.2, CUES.heartFast[1], 0.42, 0.22);
rustle(CUES.grab - 0.1, 0.3, 0.3, 0.2);
// the can: crack and hiss, then a fizz
tone(CUES.canOpen, 2600, 0.03, 0.35, 0.006, 0.1); thump(CUES.canOpen, 0.3, 220, 0.02, 3000, 0.1);
noise(CUES.canOpen + 0.01, 0.4, 0.5, hp(2500), (x) => Math.exp(-x * 4), 0.1);
{ const f = hp(3500); for (let i = S(CUES.canOpen + 0.3); i < S(3.4); i++) if (Math.abs(rnd()) > 0.985) { const t = i / SR; add(i, f(rnd()) * 0.25 * (1 - seg(t, 1.9, 3.4) * 0.7), 0.1); } }
for (const t of CUES.gulps) gulp(t, 0.55);
metal(CUES.canDown, 0.12, 2.4, 0.1, 0.35); thump(CUES.canDown, 0.35, 160, 0.03, 1500, 0.1);
// jittery fingers drumming on the worktop (taps land when each finger comes down in the picture)
for (let i = 0; i < 4; i++) for (let n = 0; n < 200; n++) { const t = (Math.PI / 2 + i * 0.9 + 2 * Math.PI * n) / 17 + 0.09; if (t < CUES.drum[0]) continue; if (t > CUES.drum[1]) break; thump(t, 0.16, 210 + i * 25, 0.025, 1800, -0.3); }
// HOUR 24: a slow, wobbly low drone (the room wobbling)
{ for (let i = S(6.0); i < S(11.0); i++) { const t = i / SR, env = seg(t, 6.0, 6.6) * (1 - seg(t, 10.8, 11.0)); add(i, (Math.sin(PI2 * 68 * t + 2 * Math.sin(PI2 * 0.7 * t)) * 0.05 + Math.sin(PI2 * 103 * t) * 0.025) * env * (0.7 + 0.3 * Math.sin(PI2 * 1.3 * t))); } }
rustle(CUES.reach, 0.5, 0.3, 0.2);
whoosh(CUES.miss - 0.12, 0.22, 0.7, 0.2); thump(CUES.miss, 0.25, 320, 0.02, 2500, 0.2);   // grabbing air: a soft clap of fingers on palm
blip(CUES.miss + 0.25, 520, 330, 0.18, 0.14, 0.1);                                        // a little "huh?" boop
// the microsleep: a slow heartbeat inside the silence, then a gasp and a jolt
heartbeat(CUES.fade[1] - 0.05, CUES.wake - 0.05, 0.55, 0.3);
noise(CUES.wake - 0.05, 0.32, 0.5, bp(500, 2600), (x) => Math.sin(Math.PI * Math.min(1, x * 1.4)) ** 2);
thump(CUES.wake, 0.5, 70, 0.1, 500);
// HOUR 48: the walls breathe (air in and out, louder while they move), a low drone, dripping digits, the shadow
{
  const f = bp(180, 900), g = lp(120);
  for (let i = S(CUES.breathe[0]); i < S(CUES.breathe[1]); i++) {
    const t = i / SR, ph = PI2 * (t - 11) / BREATH, move = Math.abs(Math.sin(ph)), inhale = Math.sin(ph) > 0;
    const env = seg(t, 11.0, 11.4) * (1 - seg(t, 15.8, 16.0));
    add(i, f(rnd()) * 0.5 * move * move * env * (inhale ? 1 : 0.8), inhale ? -0.15 : 0.15);
    add(i, (Math.sin(PI2 * 49 * t) * 0.05 + g(rnd()) * 0.2) * env);
  }
}
for (let j = 0; j < 9; j++) { const t = CUES.melt[0] + j * 0.19 + 0.05 * Math.sin(j * 3.1); blip(t, 1100 - j * 40, 280, 0.16, 0.13, Math.sin(j * 1.7) * 0.4); }
creak(CUES.shadow[0], 1.1, 40, 90, 0.35, { muffle: 1500, bodies: [420, 980, 1900] });
creak(CUES.shadow[0] + 1.3, 0.8, 50, 110, 0.3, { muffle: 1500, bodies: [420, 980, 1900] });
{ for (let i = S(CUES.shadow[0]); i < S(16.0); i++) { const t = i / SR, env = seg(t, 13.4, 15.0) * (1 - seg(t, 15.75, 16.0)); add(i, (Math.sin(PI2 * 440 * t) + Math.sin(PI2 * 447 * t)) * 0.025 * env, 0.1); } }
// HOUR 72: you wave, the lamp creaks awake, squeaks as it waves, gives a happy little blip; a calm heartbeat
rustle(CUES.wave - 0.05, 0.4, 0.3, 0.25);
creak(CUES.lampWake, 0.35, 90, 220, 0.5, { bodies: [900, 2100, 3500] });
for (let t = CUES.lampWave[0] + 0.08; t < CUES.lampWave[1]; t += 0.5 / 1.4) creak(t, 0.12, 180, 260, 0.22, { bodies: [1100, 2400, 3800] });
blip(CUES.lampWave[0] + 0.1, 700, 1050, 0.1, 0.16, 0.25); blip(CUES.lampWave[0] + 0.22, 900, 1400, 0.12, 0.16, 0.25);
heartbeat(16.2, DURATION - 0.3, 0.85, 0.2);
// fade everything with the picture: down into the microsleep and back, and down at the end
{ const dimAt = (t) => { let i = 0; while (i < DIM.length - 2 && DIM[i + 1][0] <= t) i++; const [t0, a] = DIM[i], [t1, b] = DIM[i + 1]; return t1 <= t0 ? b : lerp(a, b, seg(t, t0, t1)); };
  for (let i = 0; i < N; i++) { const t = i / SR; let g = 1 - 0.85 * (t > 15.9 && t < 16.6 ? 0 : dimAt(t)); if (t > 9.8 && t < 10.42) g = Math.max(g, 0.6); for (let c = 0; c < 2; c++) BUS[c][i] *= g; } }
// the "don't try this" sticker: one soft pop
blip(CUES.warn, 520, 1040, 0.12, 0.26, 0); tone(CUES.warn + 0.08, 1560, 0.25, 0.06, 0.07);
// the loop: fade out the last 0.3 s so the sound joins frame 0 without a click
for (let i = S(DURATION - 0.3); i < N; i++) { const g = 1 - seg(i / SR, DURATION - 0.3, DURATION) * 0.7; for (let c = 0; c < 2; c++) BUS[c][i] *= g; }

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
