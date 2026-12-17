// The sound, made from maths only (no samples, NO MUSIC: the song is added in Instagram).
// Your stomach growling, tiptoes and five creaks (each louder), your heartbeat, the microwave (door, plate, keypad
// bips, the VERY loud hum, the turntable), the three BEEPs, the STOP button, the door popping open, three light
// switches upstairs, heavy footsteps and a muffled "WHO'S UP?!" (a simple formant voice, no recording), a pop for
// the comment prompt. Timings come from CUES in src/timeline.js.
//   node tools/sound.js  ->  out/sound.wav (about -21 LUFS, so a song added in the app sits on top)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DURATION, CUES, CREAKS } from '../src/timeline.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000, N = Math.round(DURATION * SR);
let seed = 13579;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const BUS = [new Float32Array(N), new Float32Array(N)];
const add = (i, v, pan = 0) => { i = ((i % N) + N) % N;               // wraps round: a sound that starts before the end runs on into frame 0
  if (!Number.isFinite(v)) return; BUS[0][i] += v * (1 - Math.max(0, pan)); BUS[1][i] += v * (1 + Math.min(0, pan)); };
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
// a stomach growl: a low wobbling voice-like tone through a "tummy" resonance, with bubbling gurgles on top
function growl(t0, dur, v) {
  const i0 = S(t0), R1 = reso(180, 3), R2 = reso(420, 4), out = lp(900), bub = bp(150, 700);
  let ph = 0, gur = 0;
  for (let k = 0; k < S(dur); k++) {
    const x = k / S(dur), tt = k / SR;
    const f0 = 72 + 22 * Math.sin(2 * Math.PI * 1.3 * tt) + 14 * Math.sin(2 * Math.PI * 3.1 * tt + 1) + 30 * x;
    ph += f0 / SR;
    let src = 0; for (let h = 1; h <= 10; h++) src += Math.sin(2 * Math.PI * ph * h) / h;
    gur += 0.004 * (rnd() - gur * 0.3);
    const am = 0.45 + 0.55 * Math.abs(Math.sin(2 * Math.PI * (9 + 5 * Math.sin(tt * 4)) * tt)) ;
    const env = Math.min(1, x * 6) * Math.pow(1 - x, 0.8) * (0.7 + 0.3 * Math.sin(Math.PI * x * 2.3));
    const s = out(R1(src) * 1.6 + R2(src) * 0.8) * am + bub(rnd()) * Math.max(0, gur) * 14;
    add(i0 + k, s * env * v);
  }
}
// a soft tiptoe: a dull low tap through a sock
const tiptoe = (t, v = 0.18) => { thump(t, v, 95, 0.035, 500); noise(t, 0.05, v * 0.12, bp(600, 2500), (x) => Math.exp(-x * 6)); };
// a short electronic bip (keypad) and the BEEP (a loud squarish tone, slightly buzzy)
function bip(t0, f, v, dur = 0.07) { const i0 = S(t0), o = lp(7000); for (let k = 0; k < S(dur); k++) { const x = k / S(dur), sq = Math.sin(2 * Math.PI * f * k / SR) > 0 ? 1 : -1; add(i0 + k, o(sq) * v * Math.min(1, k / 60) * (x > 0.85 ? (1 - x) / 0.15 : 1)); } }
function beepTone(t0, v) { const i0 = S(t0), dur = 0.34, o = lp(6000), f = 2050; for (let k = 0; k < S(dur); k++) { const x = k / S(dur), p = 2 * Math.PI * f * k / SR; const w = Math.tanh(Math.sin(p) * 3) + 0.15 * Math.sin(3 * p); add(i0 + k, o(w) * v * Math.min(1, k / 90) * (x > 0.92 ? (1 - x) / 0.08 : 1)); } }
// a time-varying two-pole resonator for the voice (formant frequency and bandwidth can glide)
function formant() { let y1 = 0, y2 = 0; return (x, f, bw) => { const r = Math.exp(-Math.PI * bw / SR), c = 2 * r * Math.cos(2 * Math.PI * f / SR); const y = x * (1 - r) + c * y1 - r * r * y2; y2 = y1; y1 = y; return y; }; }
// "WHO'S UP?!" shouted from upstairs: breath, /u:/, buzz /z/, /ʌ/ rising like a question, /p/; muffled and echoing
function voice(t0, v) {
  // [duration, f0 start, f0 end, F1, F2, F3, voiced level, noise level, noise band]
  const P = [
    [0.07, 0, 0, 500, 1500, 2500, 0, 0.9, [400, 3000]],        // h
    [0.24, 205, 235, 330, 880, 2300, 1, 0.05, [300, 2000]],      // oo
    [0.09, 230, 220, 280, 1500, 2600, 0.35, 0.5, [3500, 8000]],  // z
    [0.03, 0, 0, 500, 1200, 2500, 0, 0, [300, 1000]],            // gap
    [0.25, 235, 310, 720, 1230, 2650, 1, 0.04, [300, 2000]],     // uh (rising: a question)
    [0.06, 0, 0, 500, 1200, 2500, 0, 0, [300, 1000]],            // closure
    [0.03, 0, 0, 900, 1500, 2500, 0, 0.7, [500, 4000]],          // p burst
  ];
  const F1 = formant(), F2 = formant(), F3 = formant(), out = lp(2400), dry = new Float32Array(S(1.2));
  let k = 0, ph = 0, prev = P[0];
  for (const seg of P) {
    const [d, fa, fb, f1, f2, f3, vo, no, band] = seg, nb = bp(band[0], band[1]), n = S(d);
    for (let j = 0; j < n; j++, k++) {
      const x = j / n, glide = Math.min(1, j / S(0.04));
      const F = (a, b) => lerp(a, b, glide);
      const f0 = lerp(fa || 220, fb || 220, x) * (1 + 0.012 * Math.sin(2 * Math.PI * 6 * k / SR));
      ph += f0 / SR;
      let src = 0; for (let h = 1; h * f0 < 4500; h++) src += Math.sin(2 * Math.PI * ph * h) / h;
      const edge = Math.min(1, j / S(0.015), (n - j) / S(0.015));
      const exc = (src * vo * 0.5 + nb(rnd()) * no * 2.2) * edge;
      dry[k] = F1(exc, F(prev[3], f1), 90) * 1.0 + F2(exc, F(prev[4], f2), 120) * 0.7 + F3(exc, F(prev[5], f3), 170) * 0.35;
    }
    prev = seg;
  }
  // muffled through the ceiling, with a hallway echo
  const i0 = S(t0);
  for (let j = 0; j < dry.length; j++) {
    const s = out(dry[j]);
    add(i0 + j, s * v); add(i0 + j + S(0.031), s * v * 0.35); add(i0 + j + S(0.067), s * v * 0.22); add(i0 + j + S(0.12), s * v * 0.12);
  }
}
const lightClick = (t, v) => { tone(t, 1900, 0.02, v * 0.5, 0.004); thump(t, v * 0.6, 220, 0.015, 1400); tone(t + 0.035, 1400, 0.02, v * 0.3, 0.004); };

// ================= the sounds, in order =================
// room tone: a faint hiss and the hum of a quiet house at night (all the way through)
{ const f = lp(260), w = bp(150, 900); for (let i = 0; i < N; i++) add(i, f(rnd()) * 0.05 + w(rnd()) * 0.012); }
// the stomach growl: starts 0.3 s before the end (the loop) and runs on into frame 0
growl(CUES.growl, 1.3, 0.13);
// the upstairs hallway and the stairs: tiptoes, then the creaks (each louder and longer), a heartbeat while frozen
for (const t of CUES.hall) tiptoe(t, 0.15);
for (const t of CUES.stairs) tiptoe(t + 0.02, 0.2);
CREAKS.forEach((c, j) => {
  const r0 = 45 + j * 6, r1 = r0 + 60 + j * 25;
  creak(c.t, 0.32 + c.loud * 0.55, r0, r1, 0.5 + 2.4 * c.loud, { bodies: [280 - j * 15, 720 - j * 40, 1500] });
});
heartbeat(CUES.heartFreeze[0], CUES.heartFreeze[1], 0.6, 0.22, 0.6);
// the microwave door opens (latch, a little squeak), the plate clinks onto the glass, the door shuts
thump(CUES.doorOpen, 0.35, 260, 0.02, 2500, 0.1); tone(CUES.doorOpen, 3100, 0.03, 0.12, 0.006, 0.1); creak(CUES.doorOpen + 0.05, 0.25, 140, 220, 0.25, { bodies: [900, 1800, 3200] });
tone(CUES.plate, 2750, 0.4, 0.18, 0.08, 0.05); tone(CUES.plate, 4130, 0.3, 0.1, 0.05, 0.05); tone(CUES.plate + 0.06, 2760, 0.3, 0.08, 0.06, 0.05);
thump(CUES.doorShut, 0.55, 150, 0.04, 1800, 0.1); tone(CUES.doorShut + 0.01, 2600, 0.03, 0.15, 0.006, 0.1);
// keypad bips (quiet, and you wince at each), START a two-tone bip
CUES.keys.forEach((t, j) => { if (j < 3) bip(t, 2350, 0.09); else { bip(t, 2350, 0.1, 0.06); bip(t + 0.07, 2800, 0.1, 0.08); } });
// THE HUM: mains hum, the magnetron's buzz, the fan and the turntable motor. Very loud for a sleeping house.
{
  const [h0, h1] = CUES.hum, fan = bp(250, 1800), mot = lp(90), buzz = bp(100, 3500);
  for (let i = S(h0); i < S(h1 + 0.35); i++) {
    const t = i / SR, on = Math.min(1, (t - h0) / 0.25) * (t < h1 ? 1 : Math.exp(-(t - h1) * 14));
    const fanOn = Math.min(1, (t - h0) / 0.4) * (t < h1 ? 1 : Math.exp(-(t - h1) * 6));
    const saw = ((t * 120) % 1) * 2 - 1;
    const mains = Math.sin(2 * Math.PI * 60 * t) * 0.5 + Math.sin(2 * Math.PI * 120 * t) * 0.35 + Math.sin(2 * Math.PI * 180 * t) * 0.12;
    const swell = 1 + 0.08 * Math.sin(2 * Math.PI * 0.7 * t) + 0.15 * Math.min(1, Math.max(0, (t - 10) / 6));
    add(i, (mains * 0.45 + buzz(saw) * 0.42) * on * swell + fan(rnd()) * 0.45 * fanOn * swell + mot(rnd()) * 0.7 * on * (1 + 0.5 * Math.sin(2 * Math.PI * 0.9 * t)));
  }
}
// a whoosh on each jump cut (time skipping ahead) and the heartbeat speeding up while you wait
for (const t of CUES.cuts) whoosh(t - 0.12, 0.28, 0.35);
heartbeat(CUES.heartWait[0], CUES.heartWait[1] - 0.6, 0.62, 0.3, 0.3);
heartbeat(CUES.heartWait[1] - 0.6, CUES.lunge + 0.4, 0.38, 0.4, 0.2);
// the lunge: your arm flies at the button
whoosh(CUES.lunge + 0.1, 0.6, 0.6, 0.1);
// BEEP. BEEP. BEEP. (and your finger clicking STOP a frame too late, every time)
for (const t of CUES.beeps) beepTone(t, 0.55);
for (const t of CUES.stop) { tone(t, 1700, 0.02, 0.18, 0.004, 0.1); thump(t, 0.2, 200, 0.012, 1600, 0.1); }
// the door pops open, the plate scrapes out
thump(CUES.doorPop, 0.45, 260, 0.02, 2500, 0.1); tone(CUES.doorPop, 3100, 0.03, 0.12, 0.006, 0.1);
noise(CUES.grab, 0.3, 0.12, bp(1500, 6000), (x) => Math.sin(Math.PI * x), 0.05);
// you whip round
whoosh(CUES.whip, 0.35, 0.5, -0.1);
// upstairs: three light switches (muffled, further away first), heavy footsteps, a floorboard, the voice
CUES.lights.forEach((t, j) => lightClick(t, 0.35 + 0.15 * j));
CUES.upSteps.forEach((t, j) => { thump(t, 0.5 + 0.12 * j, 70, 0.09, 380); if (j === 1) creak(t + 0.03, 0.4, 60, 120, 0.5, { muffle: 1400, bodies: [260, 610, 1150] }); });
voice(CUES.voice, 0.2);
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
