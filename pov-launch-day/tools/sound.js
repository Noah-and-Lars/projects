// The sound, made from maths only (no samples, no music):
// a deep engine roar that builds, cabin rattle, radio crackle on every call, switch clicks on the hands,
// the caution chime and the master alarm, then a hard cut to total silence on the flash.
//   node tools/sound.js  ->  out/sound.wav (with radio chirps and a wordless radio murmur under each call)
//                            out/sound-no-beeps.wav (same, without the chirps and the murmur: crackle only)
// It aims at about -12 LUFS with true peak under -1 dBFS, measured with ffmpeg (ebur128) and adjusted.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DURATION, BOOM, RADIO, CLICKS, CAUTION_AT, CAUTION_RESET, ALARM_AT } from '../src/timeline.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000, N = Math.round(DURATION * SR), END = Math.round(BOOM * SR);
let seed = 24680;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const bus = () => [new Float32Array(N), new Float32Array(N)];
const BASE = bus(), CHIRP = bus(), ENG = bus();          // CHIRP holds what the no-beeps version leaves out
const add = (B, i, v, pan = 0) => { if (i < 0 || i >= END) return; B[0][i] += v * (1 - Math.max(0, pan)); B[1][i] += v * (1 + Math.min(0, pan)); };

// one-pole filters
const lp = (k) => { let z = 0; return (x) => (z += k * (x - z)); };
const hp = (k) => { let z = 0; return (x) => { z += k * (x - z); return x - z; }; };

// ---- engine roar, heard through the capsule walls: everything above a few hundred hertz is muffled away ----
// sub-bass throb, a deep noisy roar with slow surges, low "pops" from the exhaust, and a boom of a resonance in
// the cabin structure. Loudest right at liftoff, settling a little, building again into the hardest shaking.
{
  const lpk = (fc) => 1 - Math.exp(-2 * Math.PI * fc / SR);
  const mk = () => ({ a: lp(lpk(60)), b: lp(lpk(180)), c: lp(lpk(420)), c2: lp(lpk(420)), m1: lp(lpk(520)), m2: lp(lpk(520)), pop: lp(lpk(260)), res: [0, 0] });
  const ch = [mk(), mk()];
  let ph = 0, ph2 = 0, surge = 0, popEnv = [0, 0];
  for (let i = 0; i < END; i++) {
    const t = i / SR;
    const liftoff = 1 + 0.35 * Math.exp(-t / 2.2);                       // the first seconds off the pad hit hardest
    const grow = (0.62 + 0.38 * seg(t, 0, 12) + 0.22 * seg(t, 11.5, 13.5) * (1 - seg(t, 15.5, 17.5))) * liftoff;
    const rag = t > CAUTION_AT ? 1 - 0.4 * Math.max(0, Math.sin(t * 23 + Math.sin(t * 7) * 3)) * seg(t, CAUTION_AT, BOOM) : 1;
    if (i % 480 === 0) surge = 0.8 * surge + 0.2 * rnd();                // slow random surges, ~100 updates a second
    ph += (31 + 4 * Math.sin(t * 1.1)) / SR; ph2 += 58 / SR;
    const sub = Math.sin(2 * Math.PI * ph) * 0.55 + Math.sin(2 * Math.PI * ph2 + 0.7) * 0.18;
    for (let c = 0; c < 2; c++) {
      const f = ch[c], n = rnd();
      const roar = f.a(n) * 7 + f.b(n) * 2.6 + f.c2(f.c(n)) * 1.1;
      // low pops: random kicks through a low filter
      if (Math.abs(rnd()) > 0.9993) popEnv[c] = 0.6 + 0.6 * Math.abs(rnd());
      popEnv[c] *= 0.9985;
      const pop = f.pop(rnd()) * popEnv[c] * 3.2;
      // the cabin structure ringing at about 85 Hz (a simple resonator)
      const w = 2 * Math.PI * 85 / SR, r = 0.995, x = roar * 0.05;
      const y = x * (1 - r) * 2 + 2 * r * Math.cos(w) * f.res[0] - r * r * f.res[1]; f.res[1] = f.res[0]; f.res[0] = y;
      let v = (roar * (1 + 0.45 * surge) + pop + sub * 0.9 + y * 0.6) * grow * rag;
      v = f.m2(f.m1(v));                                                 // the walls: a steep low-pass
      ENG[c][i] = v;
    }
  }
  // set the roar to a fixed loudness under everything else
  let ss = 0; for (let c = 0; c < 2; c++) for (let i = 0; i < END; i++) ss += ENG[c][i] ** 2;
  const k = 0.16 / Math.sqrt(ss / (2 * END));
  for (let c = 0; c < 2; c++) for (let i = 0; i < END; i++) BASE[c][i] += ENG[c][i] * k;
}
// ---- cabin rattle: dull knocks and thuds of panels, straps and the seat shaking, muffled like the roar ----
{
  const knock = (at, f, v, dec, pan) => {
    const l = lp(1 - Math.exp(-2 * Math.PI * 500 / SR));
    for (let k = 0; k < SR * 0.08; k++) { const e = Math.exp(-k / (SR * dec)); add(BASE, at + k, (Math.sin(2 * Math.PI * f * k / SR) * 0.7 + l(rnd()) * 1.6) * e * v, pan); }
  };
  for (let i = 0; i < END; i += Math.round(SR / 40)) {
    const t = i / SR, rate = 0.12 + 0.5 * seg(t, 2, 14) + 0.3 * seg(t, 18, 22);
    if (Math.abs(rnd()) > rate) continue;
    const at = i + Math.round(Math.abs(rnd()) * SR / 40);
    knock(at, 110 + Math.abs(rnd()) * 220, 0.05 + 0.07 * Math.abs(rnd()), 0.012 + 0.015 * Math.abs(rnd()), rnd() * 0.6);
  }
}
// ---- radio: crackle in and out of every call; chirps and a wordless murmur on the CHIRP bus ----
for (const r of RADIO) {
  const ground = r.who === 'GROUND', pan = ground ? -0.15 : 0.15;
  const crackle = (t0, len) => { const h = hp(0.2), l = lp(0.5); const i0 = Math.round(t0 * SR); for (let k = 0; k < len * SR; k++) { const n = rnd(); const v = l(h(n)) * (Math.abs(rnd()) > 0.9 ? 1 : 0.25) * 0.22 * (1 - k / (len * SR)); add(BASE, i0 + k, v, pan); } };
  crackle(r.t - 0.02, 0.12); crackle(r.end - 0.08, 0.09);
  // chirp: a short two-note radio tone at the start of each call
  const f0 = ground ? 2450 : 2150, i0 = Math.round((r.t - 0.02) * SR);
  for (let k = 0; k < SR * 0.16; k++) { const f = k < SR * 0.08 ? f0 : f0 * 0.84; add(CHIRP, i0 + k, Math.sin(2 * Math.PI * f * k / SR) * 0.055 * Math.min(1, k / 200, (SR * 0.16 - k) / 200), pan); }
  // murmur: band-limited noise with a syllable rhythm, like a voice too quiet to make out
  const b1 = hp(0.06), b2 = lp(0.18), a0 = Math.round((r.t + 0.12) * SR), a1 = Math.round((r.end - 0.12) * SR);
  for (let i = a0; i < a1; i++) { const t = i / SR, syl = Math.max(0, Math.sin(t * 2 * Math.PI * (4.3 + 1.3 * Math.sin(t * 1.7))) ) ** 1.5; add(CHIRP, i, b2(b1(rnd())) * syl * 0.18, pan); }
}
// ---- switch clicks ----
for (const c of CLICKS) {
  const i0 = Math.round(c.t * SR), pan = 0.2;
  const snap = (off, v, f, dec) => { for (let k = 0; k < SR * 0.04; k++) add(BASE, i0 + off + k, (Math.sin(2 * Math.PI * f * k / SR) * 0.6 + rnd() * 0.5) * Math.exp(-k / (SR * dec)) * v, pan); };
  if (c.kind === 'toggle') { snap(0, 0.5, 3200, 0.0025); snap(Math.round(SR * 0.012), 0.25, 1400, 0.004); }
  else if (c.kind === 'button') { snap(0, 0.35, 1900, 0.003); snap(Math.round(SR * 0.06), 0.22, 1700, 0.003); }
  else if (c.kind === 'detent') snap(0, 0.22, 2600, 0.002);
  else if (c.kind === 'guard') snap(0, 0.3, 900, 0.006);
  else if (c.kind === 'guardOpen') { snap(0, 0.55, 700, 0.01); snap(Math.round(SR * 0.02), 0.3, 2400, 0.003); }
}
// ---- caution chime (until it is reset) and master alarm (until the flash) ----
for (let t = CAUTION_AT; t < CAUTION_RESET; t += 0.5) {
  const i0 = Math.round(t * SR);
  for (const [f, d] of [[1046, 0], [784, 0.16]]) for (let k = 0; k < SR * 0.3; k++) add(BASE, i0 + Math.round(d * SR) + k, Math.sin(2 * Math.PI * f * k / SR) * Math.exp(-k / (SR * 0.09)) * 0.2, 0.1);
}
for (let i = Math.round(ALARM_AT * SR); i < END; i++) {
  const t = i / SR - ALARM_AT, on = ((t * 2.5) % 1) < 0.55, f = on ? 880 : 660;
  const sq = Math.sign(Math.sin(2 * Math.PI * f * t)) * 0.5 + Math.sin(2 * Math.PI * f * t) * 0.5;
  add(BASE, i, sq * 0.075 * Math.min(1, t * 30), 0.05);
}

// ---- mix, level, write ----
const TAPS = 63, FC = 15000 / SR, KER = Array.from({ length: TAPS }, (_, i) => { const x = i - (TAPS - 1) / 2; const s = x === 0 ? 2 * FC : Math.sin(2 * Math.PI * FC * x) / (Math.PI * x); return s * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (TAPS - 1))); });
const KS = KER.reduce((a, b) => a + b, 0);
function render(withChirp, drive) {
  const out = [new Float32Array(N), new Float32Array(N)];
  for (let c = 0; c < 2; c++) {
    const x = new Float32Array(N);
    for (let i = 0; i < END; i++) x[i] = Math.tanh((BASE[c][i] + (withChirp ? CHIRP[c][i] : 0)) * drive);
    for (let i = 0; i < END; i++) { let s = 0; for (let k = 0; k < TAPS; k++) { const j = i + k - (TAPS - 1) / 2; if (j >= 0 && j < END) s += KER[k] * x[j]; } out[c][i] = s / KS; }
    // the first few milliseconds fade in (the encoder overshoots when everything starts on frame 0)
    for (let i = 0; i < SR * 0.01; i++) out[c][i] *= i / (SR * 0.01);
    // after the flash: nothing at all
    for (let i = END; i < N; i++) out[c][i] = 0;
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
for (const [name, withChirp] of [['sound.wav', true], ['sound-no-beeps.wav', false]]) {
  const file = path.join(root, 'out', name);
  const ch = render(withChirp, Number(process.env.DRIVE ?? 3.2));
  let pk = 0; for (const c of ch) for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(c[i]));
  let gain = Math.pow(10, -2.5 / 20) / pk;                     // sample peak at -2.5 dBFS
  writeWav(file, ch, gain);
  let m = measure(file);
  if (m.I > -12) { gain *= Math.pow(10, (-12 - m.I) / 20); writeWav(file, ch, gain); m = measure(file); }
  console.log(`${name}: ${m.I} LUFS, true peak ${m.peak} dBFS`);
}
