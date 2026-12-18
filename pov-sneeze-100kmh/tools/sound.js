// The sound, made from maths only (no samples, no recorded voice, NO MUSIC: the song is added in Instagram).
// A quiet classroom (room hum, a clock, the teacher's marker), the tickle, "ah... ah... AHHH" (a made-up
// voice from a buzz and vowel filters), three AH-CHOOs with a whoomp of air, papers fluttering, books
// thudding, the door torn off and crashing in the corridor, your chair rolling back into the beanbags,
// car alarms outside, footsteps, the shaking tissue box, a news "dun-dun" and soft pops for the words.
//   node tools/sound.js  ->  out/sound.wav (about -21 LUFS, so a song added in the app sits on top)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DURATION, CUES, BLASTS, POWER, ROLL, TEACHER, BANNER } from '../src/timeline.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000, N = Math.round(DURATION * SR);
let seed = 13579;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const BUS = [new Float32Array(N), new Float32Array(N)];
const add = (i, v, pan = 0) => { i = ((i % N) + N) % N; BUS[0][i] += v * (1 - Math.max(0, pan)); BUS[1][i] += v * (1 + Math.min(0, pan)); };   // wraps: the end runs into the start
const lp = (fc) => { const k = 1 - Math.exp(-2 * Math.PI * fc / SR); let z = 0; return (x) => (z += k * (x - z)); };
const hp = (fc) => { const f = lp(fc); return (x) => x - f(x); };
const bp = (lo, hi) => { const a = hp(lo), b = lp(hi); return (x) => b(a(x)); };
const reso = (f, q) => { const r = Math.exp(-Math.PI * f / (q * SR)), c = 2 * r * Math.cos(2 * Math.PI * f / SR); let y1 = 0, y2 = 0; return (x) => { const y = x * (1 - r) + c * y1 - r * r * y2; y2 = y1; y1 = y; return y; }; };
const S = (t) => Math.round(t * SR);

function tone(t0, f, dur, v, dec, pan = 0) { const i0 = S(t0); for (let k = 0; k < S(dur); k++) add(i0 + k, Math.sin(2 * Math.PI * f * k / SR) * Math.min(1, k / 80) * Math.exp(-k / (SR * dec)) * v, pan); }
function noise(t0, dur, v, filt, shape, pan = 0) { const i0 = S(t0); for (let k = 0; k < S(dur); k++) add(i0 + k, filt(rnd()) * shape(k / S(dur)) * v, pan); }
function thump(t0, v, f0 = 70, dec = 0.09, muffle = 400, pan = 0) {
  const i0 = S(t0), f = lp(muffle), g = lp(muffle); let ph = 0;
  for (let k = 0; k < S(dec * 6); k++) { const fr = f0 * (0.65 + 0.6 * Math.exp(-k / (SR * 0.02))); ph += fr / SR; add(i0 + k, g(Math.sin(2 * Math.PI * ph) * 0.9 + f(rnd()) * 1.8 * Math.exp(-k / (SR * 0.015))) * Math.exp(-k / (SR * dec)) * v, pan); }
}
function heartbeat(t0, t1, period, v, grow = 0) {
  for (let t = t0; t < t1; t += period * (1 - 0.25 * seg(t, t0, t1))) {
    const vv = v * (1 + grow * seg(t, t0, t1));
    for (const [d, a] of [[0, 1], [0.19, 0.65]]) { const i0 = S(t + d); let ph = 0; for (let k = 0; k < S(0.16); k++) { const f = 46 + 28 * Math.exp(-k / (SR * 0.02)); ph += f / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.exp(-k / (SR * 0.05)) * vv * a); } }
  }
}
// a voice made of a buzzing source through vowel resonances (formants), with breath noise
function voice(t0, dur, v, { f0 = [170, 230], F = [800, 1200, 2500], breath = 0.5, attack = 0.25, release = 0.2, pan = 0 } = {}) {
  const i0 = S(t0), R = F.map((f, j) => reso(f, 6 + j * 3)), nb = bp(400, 4000);
  let ph = 0;
  for (let k = 0; k < S(dur); k++) {
    const x = k / S(dur), f = lerp(f0[0], f0[1], x) * (1 + 0.01 * Math.sin(k / SR * 2 * Math.PI * 5.5));
    ph += f / SR;
    let src = 0; for (let h = 1; h <= 14; h++) src += Math.sin(2 * Math.PI * ph * h) / h;
    src = src * (1 - breath) + nb(rnd()) * breath * 2.5;
    const env = Math.min(1, x / attack) * Math.min(1, (1 - x) / release);
    add(i0 + k, (R[0](src) * 1.3 + R[1](src) * 0.9 + R[2](src) * 0.4) * env * v * 5, pan);
  }
}
function pop(t0, v, f = 620) { const i0 = S(t0); let ph = 0; for (let k = 0; k < S(0.1); k++) { const x = k / S(0.1); ph += (f + 500 * x) / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.sin(Math.PI * x) * v); } }
function hit(t0, v) { let ph = 0; const i0 = S(t0); for (let k = 0; k < S(0.9); k++) { const fr = 38 + 70 * Math.exp(-k / (SR * 0.05)); ph += fr / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.exp(-k / (SR * 0.32)) * v); } noise(t0, 0.05, v * 0.3, lp(2500), (x) => Math.exp(-x * 5)); }

function rustle(t0, dur, v, pan = 0) { const f = bp(600, 5000); let am = 0; noise(t0, dur, v, (x) => { am += 0.002 * (Math.abs(rnd()) - am); return f(x) * (0.3 + 3 * am); }, (x) => Math.sin(Math.PI * x), pan); }
function whoosh(t0, dur, v, pan = 0) { const f1 = bp(300, 1400), f2 = bp(1200, 5000); noise(t0, dur, v, (x) => f1(x) * 0.8 + f2(x) * 0.6, (x) => Math.sin(Math.PI * x) ** 2, pan); }
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ================= the room =================
// a quiet room hum and air, a ticking clock (until the door goes), then the outside comes in a bit louder
{
  const f = lp(220), w = bp(200, 1200);
  for (let i = 0; i < N; i++) { const t = i / SR; add(i, f(rnd()) * 0.16 + w(rnd()) * 0.04 * (t > CUES.door ? 1.8 : 1) + Math.sin(2 * Math.PI * 100 * t) * 0.012); }
  for (let t = 0.3; t < DURATION; t += 1) { if (t > CUES.door - 0.5 && t < 16) continue; tone(t, 3200, 0.02, 0.12, 0.004, -0.3); tone(t, 1500, 0.03, 0.1, 0.006, -0.3); }
}
// the teacher's marker squeaking on the board
{
  const R = reso(2900, 25), R2 = reso(4100, 30);
  for (const [a, b] of [[0.0, 0.7], [0.95, 1.8], [2.1, 2.7], [3.0, 3.6]]) for (let i = S(a); i < S(b); i++) {
    const t = i / SR, x = seg(t, a, b), env = Math.sin(Math.PI * x) * (0.6 + 0.4 * Math.sin(t * 23));
    const r = rnd(); add(i, (R(r) + R2(r) * 0.6) * env * 1.3, 0.25);
  }
}
// ================= you =================
// the tickle: two little sniffs
for (const t of CUES.tickle) { const f = bp(900, 5000), n = reso(2600, 4); noise(t, 0.2, 0.32, (x) => f(x) + n(x) * 0.5, (x) => Math.sin(Math.PI * x) ** 2 * (1 - 0.4 * x)); }
// "ah... ah... AHHH": a breath in, then a rising voiced "ah"; bigger each time within a build-up
{
  const groups = [[2.85, 3.65, 4.5], [8.15, 8.8], [11.05, 11.7], [23.95, 24.4]];
  for (const g of groups) g.forEach((t, j) => {
    const big = 0.5 + 0.5 * (j / Math.max(1, g.length - 1));
    noise(t - 0.05, 0.3 + 0.1 * j, 0.22 * big, bp(500, 4000), (x) => Math.sin(Math.PI * x));
    voice(t + 0.1, 0.5 + 0.12 * j, 0.11 * big, { f0: [190 + 25 * j, 255 + 45 * j], F: [780, 1180, 2500], breath: 0.55 - 0.1 * j, attack: 0.4, release: 0.15 });
  });
}
// the three AH-CHOOs: "ch", "OO", and a whoomp of air rushing away: a small one, a bigger one, a huge one
BLASTS.forEach((t, k) => {
  const big = [0.4, 0.9, 1.5][k], voc = [0.55, 1, 1.25][k];
  noise(t - 0.03, 0.12, 1.3 * big, hp(2500), (x) => Math.exp(-x * 2.5));                                  // "ch"
  voice(t + 0.05, 0.3 + 0.08 * k, 0.3 * voc, { f0: [330, 210], F: [330, 900, 2300], breath: 0.4, attack: 0.05, release: 0.6 });
  { let ph = 0; const i0 = S(t); for (let j = 0; j < S(0.9); j++) { const f = 34 + 60 * Math.exp(-j / (SR * 0.06)); ph += f / SR; add(i0 + j, Math.sin(2 * Math.PI * ph) * Math.exp(-j / (SR * 0.25)) * 0.9 * big); } }   // the boom
  const w1 = bp(150, 1600), w2 = bp(1500, 6000);
  noise(t + 0.02, 1.4 + 0.3 * k, 0.9 * big, (x) => w1(x) + w2(x) * 0.4, (x) => Math.pow(1 - x, 2) * Math.min(1, x * 30));   // the wind
  // papers fluttering everywhere for a few seconds after
  for (let j = 0; j < [5, 24, 34][k]; j++) { const tt = t + 0.1 + [0.8, 2.6, 3][k] * hash(j * 3.7 + k) ** 1.6, pan = hash(j * 9.1 + k) * 1.4 - 0.7; rustle(tt, 0.25 + 0.3 * hash(j + k * 5), 0.26 * (1 - 0.5 * seg(tt, t, t + 3)), pan); }
  // the class gasps (a soft breathy "oh" from many voices)
  for (let j = 0; j < [2, 5, 5][k]; j++) voice(t + 0.25 + 0.05 * j, 0.45, [0.015, 0.025, 0.03][k], { f0: [210 + 40 * j, 180 + 30 * j], F: [600, 1000, 2500], breath: 0.7, attack: 0.2, release: 0.4, pan: j * 0.35 - 0.7 });
});
// books landing on the floor after sneezes 2 and 3
for (const [t0, nb] of [[BLASTS[1], 4], [BLASTS[2], 11]]) for (let j = 0; j < nb; j++) { const t = t0 + 0.55 + 1.1 * hash(j * 2.2 + t0); thump(t, 0.32, 120 + 60 * hash(j), 0.04, 1500, hash(j * 5.5) * 1.2 - 0.6); noise(t, 0.05, 0.12, bp(1000, 5000), (x) => Math.exp(-x * 6), hash(j * 5.5) * 1.2 - 0.6); }
// the door: hinges snap, it flies and crashes in the corridor, a clatter
{
  const t = CUES.door;
  for (const d of [0, 0.05]) { noise(t + d, 0.06, 0.8, bp(1500, 7000), (x) => Math.exp(-x * 5), 0.6); tone(t + d, 2400, 0.08, 0.2, 0.02, 0.6); }
  thump(t + 0.62, 1.0, 70, 0.12, 900, 0.7); noise(t + 0.62, 0.5, 0.5, bp(200, 3000), (x) => Math.exp(-x * 5), 0.7);
  for (let j = 0; j < 5; j++) thump(t + 0.75 + j * 0.11 * (1 - j * 0.1), 0.35 * (1 - j * 0.15), 110, 0.04, 1200, 0.7);
}
// your chair rolling back on its wheels, then the soft FLOOMP into the beanbags
{
  const [a, b] = CUES.roll, f = bp(80, 600), rat = bp(1500, 5000);
  for (let i = S(a); i < S(b); i++) { const t = i / SR, x = seg(t, a, b), v = 1 - x * x; add(i, (f(rnd()) * 1.2 + rat(rnd()) * 0.15 * (Math.sin(t * 120) > 0.6 ? 1 : 0.2)) * v * 0.9); }
  whoosh(a, 0.9, 0.9);
  thump(CUES.beanbag, 0.9, 55, 0.12, 350); noise(CUES.beanbag, 0.5, 0.35, bp(300, 3000), (x) => Math.exp(-x * 4));       // floomp
  noise(CUES.beanbag + 0.1, 0.8, 0.12, bp(2000, 8000), (x) => Math.sin(Math.PI * x) * (1 - x));                         // beans settling
}
// car alarms outside (muffled by the windows): a two-tone wail and a whoop, fading before the facts
{
  const t0 = CUES.alarms, t1 = 19.4, f = lp(1800);
  let ph1 = 0, ph2 = 0;
  for (let i = S(t0); i < S(t1); i++) {
    const t = i / SR, u = t - t0, env = seg(t, t0, t0 + 0.1) * (1 - seg(t, t1 - 1.2, t1));
    const f1 = Math.floor(u * 2.2) % 2 ? 960 : 780; ph1 += f1 / SR;
    const f2 = 600 + 500 * ((u * 1.6) % 1); ph2 += f2 / SR;
    const sq = (p) => (p % 1 < 0.5 ? 1 : -1);
    add(i, f(sq(ph1) * 0.6 + Math.sin(2 * Math.PI * ph2) * 0.5 * (u > 0.7 ? 1 : 0)) * 0.05 * env, -0.75);
  }
}
// the teacher's footsteps
for (const [a, b] of [TEACHER.walk1, TEACHER.walk2]) for (let t = a + 0.15; t < b; t += Math.PI / 9) { thump(t, 0.36, 95, 0.035, 900, 0.1); noise(t, 0.05, 0.09, bp(800, 3000), (x) => Math.exp(-x * 5), 0.1); }
// the tissue box shaking in the teacher's hand
for (let t = TEACHER.offer; t < 23.9; t += 0.075) noise(t, 0.05, 0.16 * (0.6 + 0.4 * hash(t)), bp(1500, 6000), (x) => Math.sin(Math.PI * x), 0.15);
// ================= the words =================
for (const [d, f] of [[0, 523], [0.16, 392], [0.32, 659]]) { tone(BANNER.t + d, f, 0.35, 0.16, 0.12); tone(BANNER.t + d, f * 2, 0.3, 0.05, 0.08); }   // a news "dun-dun-DUN"
pop(CUES.fact, 0.22, 600); pop(CUES.ask, 0.26, 520);

// ================= level and write (same as the other POV videos) =================
const TAPS = 63, FC = 15000 / SR, KER = Array.from({ length: TAPS }, (_, i) => { const x = i - (TAPS - 1) / 2; const s = x === 0 ? 2 * FC : Math.sin(2 * Math.PI * FC * x) / (Math.PI * x); return s * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (TAPS - 1))); });
const KS = KER.reduce((a, b) => a + b, 0);
function render(drive) {
  const out = [new Float32Array(N), new Float32Array(N)];
  for (let c = 0; c < 2; c++) {
    const x = new Float32Array(N);
    for (let i = 0; i < N; i++) x[i] = Math.tanh(BUS[c][i] * drive);
    for (let i = 0; i < N; i++) { let s = 0; for (let k = 0; k < TAPS; k++) { const j = (i + k - (TAPS - 1) / 2 + N) % N; s += KER[k] * x[j]; } out[c][i] = s / KS; }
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
