// The sound: synthesised effects only, made from maths (no samples, no voice, NO music: the song is added
// in Instagram). Timings come from src/timeline.js, so sound and picture always agree.
//   node tools/sound.js  ->  out/sound.wav (about -19 LUFS, kept low so the Instagram song sits on top)
// The alarm is worked out in "loop time", so the end of the file runs straight into its start.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DURATION, SNOOZES, WAKE, LIDS, LAPSE, LAPSE_SLAMS, HOLD_FROM, CALLOUTS, REVEAL, QUESTION, daysAt, loopT } from '../src/timeline.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000, N = Math.round(DURATION * SR);
let seed = 24680;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const L = new Float32Array(N), R = new Float32Array(N);
const S = (t) => Math.round(t * SR);
const wrapI = (i) => ((i % N) + N) % N;                 // sounds that run past the end wrap round to the start (the loop)
const add = (i, v, pan = 0) => { i = wrapI(i); L[i] += v * (1 - Math.max(0, pan)); R[i] += v * (1 + Math.min(0, pan)); };
const lp = (fc) => { const k = 1 - Math.exp(-2 * Math.PI * fc / SR); let z = 0; return (x) => (z += k * (x - z)); };
const hp = (fc) => { const f = lp(fc); return (x) => x - f(x); };
const bp = (lo, hi) => { const a = hp(lo), b = lp(hi); return (x) => b(a(x)); };
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const tone = (t0, f, dur, v, dec, pan = 0) => { const i0 = S(t0); for (let k = 0; k < S(dur); k++) add(i0 + k, Math.sin(2 * Math.PI * f * k / SR) * Math.min(1, k / 80) * Math.exp(-k / (SR * dec)) * v, pan); };
const noise = (t0, dur, v, filt, shape, pan = 0) => { const i0 = S(t0); for (let k = 0; k < S(dur); k++) add(i0 + k, filt(rnd()) * shape(k / S(dur)) * v, pan); };
const sweep = (t0, dur, f0, f1, v, dec, pan = 0) => { const i0 = S(t0); let ph = 0; for (let k = 0; k < S(dur); k++) { const x = k / S(dur); ph += (f0 * Math.pow(f1 / f0, x)) / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.min(1, k / 60) * Math.exp(-k / (SR * dec)) * v, pan); } };

// ================= the alarm: beep-beep-beep-beep ... and the phone buzzing on the wooden table =================
{
  const buzzF = lp(220), rattle = bp(900, 3000);
  for (let i = 0; i < N; i++) {
    const t = i / SR, u = loopT(t);
    const s = SNOOZES.find((x) => u >= x.ring && u < x.slam);
    if (!s) continue;
    const k = u - s.ring, end = s.slam - u;
    const env = Math.min(1, k / 0.004, end / 0.004);
    const ph = (k % 1.0), b = Math.floor(ph / 0.12);
    if (b < 4 && ph % 0.12 < 0.075) {
      const x = ph % 0.12, sq = Math.tanh(4 * Math.sin(2 * Math.PI * 2850 * t)) * 0.7 + 0.3 * Math.sin(2 * Math.PI * 5700 * t);
      add(i, sq * 0.2 * Math.min(1, x / 0.003, (0.075 - x) / 0.003) * env, 0.12);
    }
    const on = (k % 0.8) < 0.5 ? 1 : 0;
    const hum = Math.sin(2 * Math.PI * 150 * t) * 0.5 + buzzF(rnd()) * 2.2;
    add(i, (hum * 0.22 + rattle(rnd()) * 0.08 * (Math.sin(2 * Math.PI * 37 * t) > 0.6 ? 1 : 0)) * on * env, 0.12);
  }
}

// ================= hands and bed =================
function slam(t0, v = 1) {
  // the arm swishing down, then the thud on the table, a wooden knock and the phone clattering
  noise(t0 - 0.16, 0.17, 0.25 * v, bp(300, 2500), (x) => x * x, 0.1);
  const i0 = S(t0), f = lp(900); let ph = 0;
  for (let k = 0; k < S(0.3); k++) { const fr = 48 + 70 * Math.exp(-k / (SR * 0.02)); ph += fr / SR; add(i0 + k, (Math.sin(2 * Math.PI * ph) * 1.1 + f(rnd()) * 2.2 * Math.exp(-k / (SR * 0.012))) * Math.exp(-k / (SR * 0.08)) * v, 0.08); }
  tone(t0, 230, 0.12, 0.35 * v, 0.03, 0.1); tone(t0, 410, 0.08, 0.18 * v, 0.02, 0.1);
  for (let j = 1; j < 4; j++) tone(t0 + j * 0.035, 1800 + 400 * j, 0.03, 0.08 * v / j, 0.006, 0.15);
}
for (const s of SNOOZES) {
  const t = s.slam < 0 ? s.slam + DURATION : s.slam;
  slam(t, 1);
  noise((s.lift < 0 ? s.lift + DURATION : s.lift), 0.35, 0.12, bp(250, 1800), (x) => Math.sin(Math.PI * x));   // the duvet as the arm comes out
  // a "+5 MIN" pling, a little higher each time
  const n = SNOOZES.indexOf(s);
  for (const [d, m] of [[0.06, 84 + 2 * n], [0.13, 91 + 2 * n]]) tone(t + d, mtof(m), 0.35, 0.07, 0.12, -0.1);
}
// eyes shutting: a rustle into the pillow, then a little snore; eyes snapping open: a quick swish
for (let i = 1; i < LIDS.length; i++) {
  const [t0, a] = LIDS[i - 1], [t1, b] = LIDS[i];
  if (a > 0.4 && b === 0 && t0 > -1) noise(t0, 0.45, 0.2, bp(200, 1500), (x) => Math.sin(Math.PI * x));
  if (a === 0 && b > 0.4) noise(t0 - 0.03, 0.2, 0.22, bp(600, 5000), (x) => Math.sin(Math.PI * x) ** 2);
  void t1;
}
function snore(t0, dur, v) {
  const f = bp(150, 900), i0 = S(t0);
  for (let k = 0; k < S(dur); k++) { const x = k / S(dur); add(i0 + k, f(rnd()) * (0.55 + 0.45 * Math.sin(2 * Math.PI * 28 * k / SR)) * Math.sin(Math.PI * x) ** 1.5 * v * 2.2); }
}
snore(1.25, 0.45, 0.5); snore(3.42, 0.4, 0.45); snore(4.75, 0.5, 0.5);
// awake at 7:15: the phone's little note
tone(WAKE.t + 0.4, mtof(88), 0.5, 0.08, 0.2, -0.1); tone(WAKE.t + 0.52, mtof(83), 0.6, 0.07, 0.25, -0.1);

// ================= the time-lapse =================
// a fast-forward whir that rises with the speed (first year, then the decades), cut dead at each stop
{
  const f1 = bp(300, 900), f2 = bp(900, 4000), sub = lp(120);
  for (let i = S(LAPSE.t0 - 0.1); i < S(LAPSE.end + 0.02); i++) {
    const t = i / SR;
    const inYear = t < LAPSE.yearEnd, inDec = t >= LAPSE.decT0;
    if (!inYear && !inDec) continue;
    const x = inYear ? seg(t, LAPSE.t0 - 0.1, LAPSE.yearEnd) : seg(t, LAPSE.decT0, LAPSE.end);
    const v = (inYear ? 0.25 : 0.38) * (0.25 + x * x) * Math.min(1, (inYear ? LAPSE.yearEnd : LAPSE.end) - t > 0 ? 1 : 0);
    const flutter = 0.7 + 0.3 * Math.sin(2 * Math.PI * (8 + 40 * x) * t);
    add(i, (f1(rnd()) * (1 - x) + f2(rnd()) * x * 1.4) * v * flutter + Math.sin(2 * Math.PI * (40 + 60 * x) * t) * 0.15 * x * (inDec ? 1 : 0.5) + sub(rnd()) * 0.5 * x, 0);
  }
}
// tape-stop "brakes" when the race stops
function brake(t0, v) { const i0 = S(t0); let ph = 0; for (let k = 0; k < S(0.35); k++) { const x = k / S(0.35); ph += (900 * Math.pow(0.08, x)) / SR; add(i0 + k, Math.tanh(3 * Math.sin(2 * Math.PI * ph)) * (1 - x) * v); } }
brake(LAPSE.yearEnd, 0.22); brake(LAPSE.end, 0.32);
// the hand slapping snooze morning after morning
for (const t of LAPSE_SLAMS) slam(t, 0.65);
tone(HOLD_FROM, 300, 0.06, 0.15, 0.02);
// counter ticks: one per morning at first, then a steady rattle
{
  let last = 0, lastD = 0;
  for (let t = LAPSE.t0; t < LAPSE.end; t += 1 / 600) {
    if (t > LAPSE.yearEnd && t < LAPSE.decT0) continue;
    const d = daysAt(t);
    if ((Math.floor(d) > Math.floor(lastD) && t - last > 1 / 22) || (t - last > 1 / 22 && d - lastD > 1)) { tone(t, 3400 + 400 * rnd(), 0.02, 0.05, 0.004, -0.2); last = t; lastD = d; }
  }
}
// sleigh bells round Christmas, pops at New Year
for (let k = 0; k < 10; k++) { const t = 9.05 + k * 0.045; tone(t, 5200 + 700 * (k % 3), 0.08, 0.035, 0.03, 0.3); tone(t + 0.01, 6900, 0.06, 0.02, 0.02, 0.3); }
for (const t of [9.62, 9.67, 9.73]) noise(t, 0.12, 0.25, bp(400, 3000), (x) => Math.exp(-x * 6));
// a whoosh at every new decade
for (let y = 10; y < LAPSE.years; y += 10) {
  let lo = LAPSE.decT0, hi = LAPSE.end;
  for (let n = 0; n < 40; n++) { const m = (lo + hi) / 2; if (daysAt(m) > y * 365) hi = m; else lo = m; }
  noise(lo - 0.12, 0.24, 0.22, bp(500, 4000), (x) => Math.sin(Math.PI * x) ** 2, (y / 10) % 2 ? 0.3 : -0.3);
}
// call-outs: a punchy low hit and a bright ding
function hit(t0, v, deep = 1) {
  const i0 = S(t0); let ph = 0;
  for (let k = 0; k < S(0.5); k++) { const fr = 42 + 90 * deep * Math.exp(-k / (SR * 0.04)); ph += fr / SR; add(i0 + k, Math.sin(2 * Math.PI * ph) * Math.exp(-k / (SR * 0.16)) * v); }
  noise(t0, 0.18, 0.35 * v, bp(200, 6000), (x) => Math.exp(-x * 9));
}
for (const c of CALLOUTS) { hit(c.t, c.small ? 0.35 : 0.55); for (const [d, m] of [[0, 88], [0.07, 95]]) tone(c.t + d, mtof(m - (c.small ? 5 : 0)), 0.5, 0.06, 0.18, -0.1); }

// ================= the reveal =================
hit(REVEAL.big, 1.1, 1.3);
{ const i0 = S(REVEAL.big); const f = lp(70); for (let k = 0; k < S(2.2); k++) add(i0 + k, f(rnd()) * 3 * Math.exp(-k / (SR * 0.7))); }   // the rumble after it
for (const m of [52, 59, 64]) tone(REVEAL.big, mtof(m), 2.4, 0.06, 0.9);
hit(REVEAL.sub, 0.45);
// eight calendar pages: a paper flick and a pling each, going up
[72, 74, 76, 77, 79, 81, 83, 84].forEach((m, i) => {
  const t = REVEAL.tiles + i * REVEAL.tileGap;
  noise(t - 0.04, 0.08, 0.3, bp(1500, 7000), (x) => Math.sin(Math.PI * x));
  tone(t, mtof(m), 0.4, 0.06, 0.15, (i % 4 - 1.5) * 0.15);
});
// a slow clock ticking in the quiet
for (let t = 17.0; t < 21.9; t += 1.0) { tone(t, 2100, 0.03, 0.08, 0.006, 0.2); tone(t + 0.5, 1700, 0.03, 0.07, 0.006, -0.2); }

// ================= the question: a swoosh up as the card lands =================
noise(QUESTION.t - 0.18, 0.22, 0.25, bp(800, 6000), (x) => x * x);
tone(QUESTION.t + 0.04, mtof(86), 0.4, 0.05, 0.15);

// ================= level and write =================
function render(drive) {
  const out = [new Float32Array(N), new Float32Array(N)];
  [L, R].forEach((ch, c) => { for (let i = 0; i < N; i++) out[c][i] = Math.tanh(ch[i] * drive) / drive; });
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
const TARGET = Number(process.env.LUFS ?? -19);
const file = path.join(root, 'out', 'sound.wav');
const ch = render(Number(process.env.DRIVE ?? 1.6));
let pk = 0; for (const c of ch) for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(c[i]));
let gain = Math.pow(10, -3 / 20) / pk;
writeWav(file, ch, gain);
let m = measure(file);
if (m.I > TARGET) { gain *= Math.pow(10, (TARGET - m.I) / 20); writeWav(file, ch, gain); m = measure(file); }
console.log(`sound.wav: ${m.I} LUFS, true peak ${m.peak} dBFS (target ${TARGET} LUFS)`);
