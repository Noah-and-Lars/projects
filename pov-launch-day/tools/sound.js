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
const BASE = bus(), CHIRP = bus();          // CHIRP holds what the no-beeps version leaves out
const add = (B, i, v, pan = 0) => { if (i < 0 || i >= END) return; B[0][i] += v * (1 - Math.max(0, pan)); B[1][i] += v * (1 + Math.min(0, pan)); };

// one-pole filters
const lp = (k) => { let z = 0; return (x) => (z += k * (x - z)); };
const hp = (k) => { let z = 0; return (x) => { z += k * (x - z); return x - z; }; };

// ---- engine roar: brown-ish noise and a low throb, growing; harsher in the hardest shaking; ragged in the failure ----
{
  const l1 = [lp(0.004), lp(0.004)], l2 = [lp(0.02), lp(0.02)], l3 = [lp(0.12), lp(0.12)], h3 = [hp(0.01), hp(0.01)];
  let ph = 0;
  for (let i = 0; i < END; i++) {
    const t = i / SR;
    const grow = 0.55 + 0.45 * seg(t, 0, 13) + 0.2 * seg(t, 11.5, 13.5) * (1 - seg(t, 15.5, 17.5));
    const rag = t > CAUTION_AT ? 1 - 0.35 * Math.max(0, Math.sin(t * 23 + Math.sin(t * 7) * 3)) * seg(t, CAUTION_AT, BOOM) : 1;
    ph += (32 + 6 * Math.sin(t * 1.3)) / SR;
    const throb = Math.sin(2 * Math.PI * ph) * 0.35 + Math.sin(4 * Math.PI * ph + 1) * 0.12;
    for (let c = 0; c < 2; c++) {
      const n = rnd();
      const deep = l1[c](n) * 9, mid = l2[c](n) * 2.2, crack = h3[c](l3[c](n)) * (0.25 + 0.5 * Math.max(0, rnd()) ** 6);
      const v = (deep + mid * 0.8 + crack * 0.6 + throb * 0.5) * grow * rag;
      (c ? BASE[1] : BASE[0])[i] += v * 0.5;
    }
  }
}
// ---- cabin rattle: little metal ticks, more of them as it shakes harder ----
for (let i = 0; i < END; i += Math.round(SR / 60)) {
  const t = i / SR, rate = 0.15 + 0.6 * seg(t, 2, 14) + 0.3 * seg(t, 18, 22);
  if (Math.abs(rnd()) > rate) continue;
  const at = i + Math.round(Math.abs(rnd()) * SR / 60), f = 1800 + Math.abs(rnd()) * 2600, pan = rnd() * 0.7, v = 0.03 + 0.05 * Math.abs(rnd());
  for (let k = 0; k < SR * 0.025; k++) add(BASE, at + k, Math.sin(2 * Math.PI * f * k / SR) * Math.exp(-k / (SR * 0.004)) * v, pan);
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
  let drive = 1.2, best = null;
  for (let it = 0; it < 6; it++) {
    const ch = render(withChirp, drive);
    let pk = 0; for (const c of ch) for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(c[i]));
    const gain = Math.pow(10, -1.8 / 20) / pk;               // sample peak at -1.8 dBFS
    writeWav(file, ch, gain);
    const m = measure(file); best = m;
    console.log(`${name}: drive ${drive.toFixed(2)} -> ${m.I} LUFS, true peak ${m.peak} dBFS`);
    if (Math.abs(m.I + 12) < 0.6) break;
    drive *= Math.pow(10, (-12 - m.I) / 20 * 0.9);            // more drive = denser, louder after peak-normalising
  }
}
