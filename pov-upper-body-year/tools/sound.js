// The sound, made from maths only (no samples, no voice, NO MUSIC: the song is added in Instagram).
// Gym room tone and distant clanks, the bar off the hooks, breaths on every rep, the pull-up bar, dumbbell
// clinks, a throbbing ache, a ticking clock at night, the shoulder TWINGE, the bar slammed back, the marker
// squeaking, a flex "shing", a slide whistle as you look down, the stamp, pops for the end lines.
// Timings come from CUES and the rep lists in src/timeline.js.
//   node tools/sound.js  ->  out/sound.wav (about -21 LUFS, so a song added in the app sits on top)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DURATION, CUES, SCENES, REPS1, REPS3, REPS6, PULLS, CURLS } from '../src/timeline.js';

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
// a metal hit: inharmonic ringing partials plus the hit (plates, the bar, hooks)
function metal(t0, v, scale = 1, pan = 0, dur = 1.6) {
  const P = [[430, 1, 0.9], [1043, 0.65, 0.7], [1810, 0.5, 0.5], [2650, 0.32, 0.35], [3930, 0.22, 0.25], [5120, 0.12, 0.15]];
  for (const [f, a, d] of P) tone(t0, f * scale * (1 + 0.003 * rnd()), dur * d * 1.5, v * a, d * 0.35, pan);
  noise(t0, 0.05, v * 1.2, hp(2500), (x) => Math.exp(-x * 6), pan);
}
// a breath out through the teeth (effort), no voice: shaped noise
function breath(t0, dur, v, bright = 1, pan = 0) { const f = bp(500 * bright, 3200 * bright); noise(t0, dur, v, f, (x) => Math.sin(Math.PI * Math.min(1, x * 1.3)) ** 0.7 * (1 - 0.4 * x)); }
// a sweep (slide whistle): a sine whose pitch glides from f0 to f1, with a little vibrato
function sweep(t0, dur, f0, f1, v, pan = 0) { const i0 = S(t0); let ph = 0; for (let k = 0; k < S(dur); k++) { const x = k / S(dur); ph += (f0 * Math.pow(f1 / f0, x) * (1 + 0.012 * Math.sin(k / SR * 2 * Math.PI * 6))) / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.sin(Math.PI * Math.min(1, x * 6)) * (1 - 0.3 * x) * v, pan); } }
function pop(t0, v = 0.3) { const i0 = S(t0); let ph = 0; for (let k = 0; k < S(0.12); k++) { const x = k / S(0.12); ph += (520 + 500 * x) / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.sin(Math.PI * x) * v); } }

// ================= the sounds, in order =================
const sceneOf = (t) => SCENES.find((s) => t >= s.t && t < s.end) ?? SCENES[SCENES.length - 1];
// gym room tone (a fan, the lights' hum) everywhere except the bedroom, which gets a quieter night hush
{ const f = lp(300), w = bp(200, 1200); for (let i = 0; i < N; i++) { const t = i / SR, sc = sceneOf(t); const gym = sc.id !== 'bed';
  add(i, gym ? f(rnd()) * 0.07 + w(rnd()) * 0.018 + Math.sin(2 * Math.PI * 100 * t) * 0.006 : f(rnd()) * 0.035); } }
// distant clanks of other people's weights in the gym
for (let t = 0.7, j = 0; t < DURATION; t += 1.1 + ((j * 37) % 7) * 0.13, j++) { const sc = sceneOf(t); if (sc.id === 'bed' || (t > 16 && t < 18)) continue; metal(t, 0.035, 0.7 + ((j * 13) % 5) * 0.08, ((j * 29) % 9) / 9 - 0.5, 0.6); }
// cuts between scenes: a small swish
for (const sc of SCENES.slice(1)) if (sc.id !== 'payoff') whoosh(sc.t - 0.12, 0.22, 0.28);
// ---- day 1 bench: grab, unrack, one rep ----
rustle(CUES.grab - 0.1, 0.2, 0.25); click(CUES.grab, 0.25);
metal(CUES.unrack, 0.22, 1.25, 0, 0.6); thump(CUES.unrack, 0.25, 120, 0.04, 900);
for (const [a, b] of REPS1) breath(a + (b - a) * 0.5, (b - a) * 0.5, 0.12);
// the day counter ticks while it races (month 1 montage)
{ let last = -1; for (let t = CUES.ticks[0]; t < CUES.ticks[1]; t += 1 / 30) { const sc = sceneOf(t); const d = Array.isArray(sc.day) ? Math.round(sc.day[0] + (sc.day[1] - sc.day[0]) * (t - sc.t) / (sc.end - sc.t)) : sc.day; if (d !== last) { tone(t, 2600, 0.02, 0.05, 0.004, -0.3); last = d; } } }
// ---- pull-ups ----
for (const [a, b] of PULLS) { creak(a + 0.05, 0.3, 90, 160, 0.12, { bodies: [900, 2100, 3400] }); breath(a + 0.08, (b - a) * 0.6, 0.1); }
// ---- curls ----
metal(CUES.dumbbell, 0.12, 1.6, 0.3, 0.4);
for (const [a, b] of CURLS) breath(a + 0.05, (b - a) * 0.6, 0.08, 1.1);
// ---- month 3: grinding reps, long strained breaths, a throb on the aches ----
for (const [a, b] of REPS3) { breath(a + (b - a) * 0.45, (b - a) * 0.55, 0.17, 0.8); }
heartbeat(CUES.ache[0], CUES.ache[1], 0.92, 0.22, 0.2);
// ---- night: a ticking clock, the phone lighting up ----
for (let t = CUES.clock[0] + 0.15; t < CUES.clock[1]; t += 0.5) { tone(t, 3200, 0.01, 0.045, 0.003, 0.4); thump(t, 0.04, 400, 0.01, 3000, 0.4); }
tone(CUES.phone, 1400, 0.08, 0.06, 0.03, 0.1);
// ---- month 6: the rep, the TWINGE, the bar slammed back on the hooks ----
for (const [a] of REPS6) breath(a + 0.1, 0.4, 0.1);
{ // a twang: a low plucked string bending down, and a crunch
  const i0 = S(CUES.twinge); let ph = 0;
  for (let k = 0; k < S(0.5); k++) { const x = k / S(0.5); ph += (190 * (1 - 0.45 * x)) / SR; const s = Math.sin(2 * Math.PI * ph) + 0.5 * Math.sin(4 * Math.PI * ph) + 0.25 * Math.sin(6 * Math.PI * ph); add(i0 + k, s * Math.exp(-x * 5) * 0.32); }
  noise(CUES.twinge, 0.08, 0.35, bp(900, 5000), (x) => Math.exp(-x * 4));
  thump(CUES.twinge, 0.35, 70, 0.05, 600);
}
metal(CUES.rackSlam, 0.4, 1.1, 0, 1.0); thump(CUES.rackSlam, 0.5, 90, 0.06, 1000);
// ---- the whiteboard: marker squeaks (drawing the line down, then the circle) ----
{ const f = bp(2500, 6500); let ph = 0; for (let i = S(12.72); i < S(CUES.pointDown + 0.4); i++) { const t = i / SR; const on = (t < CUES.pointDown ? 1 : (t > CUES.pointDown + 0.05 ? 1 : 0)) * (0.5 + 0.5 * Math.sin(t * 37)); ph += (2900 + 500 * Math.sin(t * 11)) / SR; add(i, (f(rnd()) * 0.6 + Math.sin(2 * Math.PI * ph) * 0.25) * on * 0.09, 0.15); } }
click(CUES.pointDown + 0.5, 0.15, 0.15);
// ---- day 365 ----
whoosh(CUES.flex - 0.15, 0.3, 0.5);
for (const f of [2093, 2637, 3136]) tone(CUES.flex + 0.05, f, 0.6, 0.06, 0.18);          // a bright "shing" on the flex
sweep(CUES.slide, 0.42, 1700, 260, 0.22);                                                  // looking down: slide whistle
thump(CUES.stamp, 0.6, 60, 0.08, 700); noise(CUES.stamp, 0.05, 0.2, bp(300, 2000), (x) => Math.exp(-x * 5));
for (let t = 16.65; t < 17.95; t += 0.11) { tone(t, 900 + 200 * Math.sin(t * 7), 0.03, 0.04, 0.008, 0.05); }   // knees knocking
whoosh(CUES.shadowFlex - 0.1, 0.3, 0.4);
for (const f of [1568, 2093, 2637]) tone(CUES.shadowFlex + 0.05, f, 0.5, 0.05, 0.15);
for (const t of CUES.promptPop) pop(t, 0.28);
// ---- reset: lie back down on the bench, reach for the bar (loops into the grab at frame 0) ----
thump(CUES.lieBack, 0.3, 80, 0.06, 700); creak(CUES.lieBack + 0.05, 0.25, 120, 200, 0.08, { bodies: [500, 1200, 2400] });
rustle(25.6, 0.35, 0.2);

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
