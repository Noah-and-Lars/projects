// The sound, made from maths only (no samples, no recorded voice, NO MUSIC: the song is added in Instagram).
// The road (engine hum, tyre roar, wind) all the way through, cars whooshing past, a sniff, three
// breaths in ("ah... ah... AHHH"), the AH-CHOO, a soft tick for every metre driven blind and a heartbeat,
// a gasp, the brakes and tyres, the truck's air brakes and rumble up close, soft hits for the words.
//   node tools/sound.js  ->  out/sound.wav (about -21 LUFS, so a song added in the app sits on top)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DURATION, CUES, tauOf, speedAt, gapAt, distAt, brakeAt, counterAt, T_SHUT, T_OPEN, C0, C1, LENGTHS } from '../src/timeline.js';
import { TRAFFIC, relOf } from '../src/world.js';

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

// ================= the road, all the way through =================
// speed (km/h) at every sample, from the same clocks as the picture
{
  const tyre = bp(120, 700), tyre2 = lp(180), wind = bp(700, 3500), wind2 = bp(2500, 7000), rumble = lp(90);
  const tL = [bp(120, 700), bp(700, 3500)];
  let ph = 0, gust = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR, tau = tauOf(t), v = speedAt(tau) * 3.6, k = v / 100;
    const blind = t > T_SHUT && t < T_OPEN ? 1 : 0;
    // engine: a low hum whose pitch follows the speed, a bit louder as you speed back up
    const rpm = 28 + 30 * k; ph += rpm / SR;
    const eng = (Math.sin(2 * Math.PI * ph) * 0.5 + Math.sin(4 * Math.PI * ph) * 0.3 + Math.sin(6 * Math.PI * ph + 0.5) * 0.15) * 0.05 * (0.6 + 0.5 * k);
    gust += 0.00003 * (rnd() - gust * 0.4);
    const r = rnd();
    const road = (tyre(r) * 0.22 + tyre2(r) * 0.5 + rumble(rnd()) * 0.35) * k * k;
    const air = (wind(rnd()) * (0.05 + Math.abs(gust) * 0.6) + wind2(rnd()) * 0.012) * k * k;
    // during the blind second the sound carries on, a touch closer and more muffled (you are inside your sneeze)
    const m = blind ? 0.85 : 1;
    add(i, (eng + road * m + air * (blind ? 0.5 : 1)) * 1.6, 0);
    add(i, tL[0](rnd()) * 0.04 * k, -0.6); add(i, tL[1](rnd()) * 0.012 * k, 0.6);   // a little width
  }
}
// cars passing close by: a whoosh as each one goes past your window (left lane on the left, right lane on the right)
{
  const dt = 1 / 120;
  for (const c of TRAFFIC) {
    if (c.lane === 0) continue;
    let prev = null;
    for (let t = 0; t < DURATION; t += dt) {
      if (t > T_SHUT && t < T_OPEN) { prev = null; continue; }
      const tau = tauOf(t), rel = relOf(c, distAt(tau), tau, gapAt(tau)) + (c.oncoming ? 0 : 2.4);
      if (prev !== null && Math.sign(prev) !== Math.sign(rel) && Math.abs(prev - rel) < 30) {
        const pan = c.lane === -1 ? -0.6 : c.lane === 1 ? 0.6 : -0.8, far = c.oncoming ? 0.35 : 1;
        const f1 = bp(250, 1800), f2 = lp(300);
        noise(t - 0.35, 0.8, 0.5 * far, (x) => f1(x) * 0.8 + f2(x) * 1.2, (x) => Math.pow(Math.sin(Math.PI * x), 3), pan);
      }
      prev = rel;
    }
  }
}

// ================= the sneeze =================
// two sniffs (the tickle)
for (const t of CUES.sniff) { const f = bp(900, 5000), n = reso(2600, 4); noise(t, 0.22, 0.35, (x) => f(x) + n(x) * 0.5, (x) => Math.sin(Math.PI * x) ** 2 * (1 - 0.4 * x)); }
// "ah... ah... AHHH": a breath in, then a rising voiced "ah", each bigger
CUES.ah.forEach((t, j) => {
  const big = [0.5, 0.75, 1.0][j];
  noise(t - 0.05, 0.35 + 0.1 * j, 0.25 * big, bp(500, 4000), (x) => Math.sin(Math.PI * x));          // breath in
  voice(t + 0.12, [0.55, 0.75, 0.8][j], 0.12 * big, { f0: [190 + 20 * j, 260 + 50 * j], F: [780, 1180, 2500], breath: 0.55 - 0.1 * j, attack: 0.4, release: 0.15 });
});
// AH-CHOO: a sharp "ch" burst, then a short loud "oo", the head jerking forward
{
  const t = CUES.choo;
  noise(t - 0.02, 0.12, 1.4, hp(2500), (x) => Math.exp(-x * 2.5));                                    // "ch"
  noise(t, 0.4, 0.5, bp(300, 3000), (x) => Math.exp(-x * 4));                                         // the blast of air
  voice(t + 0.06, 0.38, 0.32, { f0: [320, 210], F: [330, 900, 2300], breath: 0.4, attack: 0.05, release: 0.6 });   // "oo"
  thump(t + 0.03, 0.4, 90, 0.05, 900);
}
// eyes shut: a soft tick for every metre counted (rising a little), a heartbeat getting faster
{
  let last = 0;
  for (let t = C0; t < C1 + 0.01; t += 1 / 600) { const m = Math.floor(counterAt(t) * 27.8 + 1e-6); if (m > last) { last = m; tone(t, 1300 + m * 18, 0.03, 0.12, 0.008); tone(t, 2600 + m * 36, 0.02, 0.04, 0.004); } }
  tone(C1, 1900, 0.25, 0.22, 0.08); tone(C1, 2850, 0.25, 0.12, 0.06);                                 // the counter lands on 28 m
}
heartbeat(CUES.heart[0], CUES.heart[1], 0.72, 0.42, 0.7);
// the truck's air brakes far ahead (a quiet hiss when its lights come on)
noise(CUES.brakeLights, 0.5, 0.06, bp(2500, 8000), (x) => Math.sin(Math.PI * Math.min(1, x * 3)) * (1 - x));

// ================= eyes open: gasp, brakes, tyres =================
noise(CUES.gasp, 0.35, 0.5, bp(600, 5000), (x) => Math.sin(Math.PI * x) * (1 - 0.5 * x));               // a sharp breath in
voice(CUES.gasp + 0.05, 0.25, 0.06, { f0: [300, 420], F: [700, 1700, 2600], breath: 0.8, attack: 0.3, release: 0.4 });
thump(CUES.thunk, 0.55, 75, 0.06, 600);                                                                 // foot slams the pedal
tone(CUES.thunk + 0.08, 1700, 0.04, 0.15, 0.01); tone(CUES.thunk + 0.08, 700, 0.06, 0.12, 0.02);       // the seatbelt locks
// tyre squeal: a few narrow, wobbling resonances driven by noise, loudest while braking hardest; ABS pulses
{
  const [a, b] = CUES.squeal, R = [reso(1350, 60), reso(1720, 70), reso(2400, 50)];
  for (let i = S(a); i < S(b); i++) {
    const t = i / SR, br = brakeAt(tauOf(t)), env = seg(t, a, a + 0.08) * (1 - seg(t, b - 0.5, b)) * Math.min(1, br * 1.6);
    const abs = 0.75 + 0.25 * Math.sign(Math.sin(2 * Math.PI * 14 * t));
    const x = rnd();
    add(i, (R[0](x) + R[1](x) * 0.7 + R[2](x) * 0.4) * env * abs * 7, 0.05);
  }
}
// the truck up close: its engine and tyres rumble louder the nearer it is (from the front)
{
  const f = lp(140), g = bp(200, 900);
  for (let i = S(T_OPEN); i < S(21); i++) { const t = i / SR, gap = gapAt(tauOf(t)), near = clamp((24 - gap) / 18); add(i, (f(rnd()) * 0.9 + g(rnd()) * 0.15 + Math.sin(2 * Math.PI * 41 * t) * 0.04) * near * 0.8); }
}
noise(16.9, 0.6, 0.12, bp(2500, 8000), (x) => Math.sin(Math.PI * Math.min(1, x * 4)) * (1 - x));        // the truck's air brakes again, right in front
noise(17.7, 1.1, 0.12, bp(300, 2000), (x) => Math.sin(Math.PI * x));                                   // you breathe out

// ================= the words =================
hit(CUES.payoff + 0.25, 0.7); hit(CUES.payoff + 0.55, 0.5);
for (let i = 0; i < 6; i++) pop(LENGTHS.t + 0.25 + i * 0.12, 0.16, 560 + i * 60);
pop(CUES.ask, 0.28, 520);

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
