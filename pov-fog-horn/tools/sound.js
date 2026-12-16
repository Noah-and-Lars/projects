// The soundtrack: sound effects and the spoken lines only, NO music (a song is added on Instagram).
// Everything except the voices is made from maths (no samples). The voices come from tools/voices.py
// (out/voice/*.wav); if they are missing the effects are still written, with a warning.
//   node tools/sound.js   ->  out/sound.wav  (about -16 LUFS, peak under -1.5 dBFS)
// Timings come from src/timeline.js, so picture and sound cannot drift apart.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DURATION, LINES, PHONE, MONSTER, JUMP, FREEZE, CUES } from '../src/timeline.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SR = 48000, N = Math.round(DURATION * SR);
let seed = 24681;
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

// a small room / open-air echo for a mono signal: returns [left, right] wet only
function reverb(x, { decay = 0.6, damp = 3000, pre = 0.02 } = {}) {
  const outL = new Float32Array(x.length), outR = new Float32Array(x.length);
  const combs = [0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617].map((d, i) => ({ n: Math.round((d + pre) * SR * (1 + 0.013 * i)), buf: null, p: 0, f: lp(damp), pan: i % 2 ? 0.6 : -0.6 }));
  for (const c of combs) c.buf = new Float32Array(c.n);
  for (let i = 0; i < x.length; i++) {
    for (const c of combs) {
      const y = c.buf[c.p]; c.buf[c.p] = x[i] + c.f(y) * decay; c.p = (c.p + 1) % c.n;
      outL[i] += y * (1 - Math.max(0, c.pan)) * 0.2; outR[i] += y * (1 + Math.min(0, c.pan)) * 0.2;
    }
  }
  return [outL, outR];
}
function readWav(file) {
  if (!fs.existsSync(file)) return null;
  const b = fs.readFileSync(file); let o = 12, fmt = null, data = null;
  while (o < b.length - 8) { const id = b.toString('ascii', o, o + 4), sz = b.readUInt32LE(o + 4); if (id === 'fmt ') fmt = { ch: b.readUInt16LE(o + 10), sr: b.readUInt32LE(o + 12) }; if (id === 'data') data = b.subarray(o + 8, o + 8 + sz); o += 8 + sz + (sz & 1); }
  const x = new Float32Array(data.length / 2 / fmt.ch);
  for (let i = 0; i < x.length; i++) x[i] = data.readInt16LE(i * 2 * fmt.ch) / 32768;
  if (fmt.sr !== SR) throw new Error(`${file}: expected ${SR} Hz`);
  return x;
}
const mono = (len) => new Float32Array(Math.round(len * SR));
// put a mono buffer into the mix at time t (optionally with its echo)
function place(x, t, gain = 1, pan = 0, wet = 0, rv = {}) {
  const i0 = S(t);
  for (let i = 0; i < x.length; i++) add(i0 + i, x[i] * gain, pan);
  if (wet > 0) { const tail = mono(x.length / SR + 2.5); tail.set(x); const [wl, wr] = reverb(tail, rv); for (let i = 0; i < tail.length; i++) { if (i0 + i >= N) break; L[i0 + i] += wl[i] * gain * wet; R[i0 + i] += wr[i] * gain * wet; } }
}

// ================= the fog horn =================
// a big low two-note horn with a rough edge, swelling in and dropping in pitch as it dies ("the grunt")
function horn(len, far) {
  const x = mono(len), f0 = 87.3, lpf = lp2(far ? 420 : 1100);
  let ph1 = 0, ph2 = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR, u = t / len;
    const env = smooth(seg(t, 0, 0.35)) * (1 - smooth(seg(t, len - 0.7, len)));
    const droop = Math.pow(2, (-2.2 * smooth(seg(t, len - 0.8, len)) + 0.06 * Math.sin(t * 2 * Math.PI * 4.5)) / 12);
    ph1 += f0 * droop / SR; ph2 += f0 * 1.498 * droop / SR;
    let v = 0;
    for (let h = 1; h <= 9; h++) v += Math.sin(2 * Math.PI * ph1 * h) / Math.pow(h, 1.05) + 0.5 * Math.sin(2 * Math.PI * ph2 * h + h) / Math.pow(h, 1.2);
    v = Math.tanh(v * 1.3) + 0.05 * rnd() * env;
    x[i] = lpf(v) * env * (0.9 + 0.1 * Math.sin(t * 2 * Math.PI * 27));
  }
  return x;
}
place(horn(2.7, false), CUES.horn[0], 0.33, 0, 0.9, { decay: 0.8, damp: 1800, pre: 0.05 });
place(horn(2.6, true), CUES.horn[1], 0.2, 0, 1.6, { decay: 0.86, damp: 900, pre: 0.09 });

// ================= air: fog and wind outside, the quiet of the kitchen =================
{
  const w1 = bp(120, 500), w2 = lp2(140);
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    const out = (1 - seg(t, 1.8, 2.1)) * 0.05 * (0.7 + 0.3 * Math.sin(t * 1.3));
    const quiet = 1 - smooth(seg(t, CUES.silence[0] - 0.1, CUES.silence[0] + 0.1)) * (1 - smooth(seg(t, CUES.silence[1] - 0.05, CUES.silence[1] + 0.05))) * 0.85;
    const dead = t >= FREEZE[0] ? 0 : 1;
    const n = rnd();
    const v = (w1(n) * out + w2(n) * 0.035 * seg(t, 1.9, 2.2) * quiet) * dead;
    add(i, v, 0.2 * Math.sin(t * 0.7));
  }
}

// ================= the wall clock =================
for (let s = Math.ceil(CUES.tick[0]); s < CUES.silence[0]; s++) {
  const tock = s % 2, x = mono(0.05), f = bp(tock ? 1100 : 1900, tock ? 2600 : 4200);
  for (let i = 0; i < x.length; i++) x[i] = f(rnd()) * Math.exp(-i / (SR * 0.006)) * 1.6;
  const g = 0.32 * (1 - 0.5 * seg(s, 6, 10));               // a little quieter under the phone call
  place(x, s, g, 0.35, 0.5, { decay: 0.35, damp: 2500 });
}

// ================= the cordless phone =================
function trill(len, hand) {
  const x = mono(len), f = bp(900, 3800);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR, hi = Math.floor(t * 22) % 2;
    const v = Math.sign(Math.sin(2 * Math.PI * (hi ? 1780 : 1420) * t)) * 0.5 + 0.3 * Math.sin(2 * Math.PI * (hi ? 3560 : 2840) * t);
    x[i] = f(v) * fade(t, 0, len, 0.008);
  }
  return x;
}
place(trill(0.42, false), PHONE.ring1[0], 0.36, 0.3, 0.35, { decay: 0.4 });
place(trill(0.42, true), PHONE.ring2[0], 0.4, 0.1, 0.2, { decay: 0.3 });
place(trill(0.42, true), PHONE.ring2[0] + 0.62, 0.4, 0.1, 0.2, { decay: 0.3 });
function click(len, lo, hi, decay) { const x = mono(len), f = bp(lo, hi); for (let i = 0; i < x.length; i++) x[i] = f(rnd()) * Math.exp(-i / (SR * decay)); return x; }
place(click(0.04, 500, 2500, 0.004), CUES.answer[0], 0.5, 0.3);
place(click(0.04, 300, 1500, 0.006), CUES.answer[0] + 0.09, 0.4, 0.3);
{ const x = mono(0.09); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = Math.sin(2 * Math.PI * 1050 * t) * fade(t, 0, 0.09, 0.006) * 0.5; } place(x, CUES.answer[1], 0.2, 0.1); place(click(0.03, 600, 3000, 0.003), CUES.answer[1], 0.35, 0.1); }

// ================= the voices =================
const voice = (id) => { const x = readWav(path.join(root, 'out/voice', id + '.wav')); if (!x) console.warn(`(no out/voice/${id}.wav: run tools/voices.py for the spoken lines)`); return x; };
const lineT = (id) => LINES.find((l) => l.id === id).t;
// the radio: a small speaker, a bit of crackle and hiss around the words
function radio(id, gain) {
  const v = voice(id), len = (v ? v.length / SR : 3) + 0.5, x = mono(len), f = bp(380, 2900), hiss = bp(1500, 5000), cr = hp(2000);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR, s = v && i - S(0.12) >= 0 && i - S(0.12) < v.length ? v[i - S(0.12)] : 0;
    const crackle = Math.abs(rnd()) > 0.9993 ? rnd() * 2.5 : 0;
    x[i] = (Math.tanh(f(s) * 3.2) * 0.75 + hiss(rnd()) * 0.045 + cr(crackle) * 0.12) * fade(t, 0, len, 0.05);
  }
  place(x, lineT(id) - 0.12, gain, id === 'radio1' ? 0 : -0.45, 0.25, { decay: 0.4, damp: 2200 });
}
radio('radio1', 0.85); radio('radio2', 0.85);
place(click(0.05, 400, 2500, 0.005), CUES.radioOn, 0.5, -0.45);                       // the radio switches itself on
// Mom, on the phone: thin, close to your ear
{ const v = voice('mom'); if (v) { const f = bp(420, 3100), x = mono(v.length / SR); const hum = bp(200, 900); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(f(v[i]) * 3.5) * 0.7 + hum(rnd()) * 0.012; place(x, lineT('mom'), 0.62, 0.5); } }
// the voice at the door: the same voice, lower and slower, muffled by the wood
{ const v = voice('door'); if (v) { const f = lp2(1250), x = mono(v.length / SR); for (let i = 0; i < x.length; i++) x[i] = f(v[i]) * 1.5; place(x, lineT('door'), 0.42, 0, 0.5, { decay: 0.55, damp: 1400, pre: 0.01 }); } }
// your own voice, whispering, right behind your ear (a touch of spread between the ears)
{ const v = voice('whisper'); if (v) { const i0 = S(lineT('whisper')); for (let i = 0; i < v.length; i++) { add(i0 + i, v[i] * 0.85, -0.5); add(i0 + i + 90, v[i] * 0.7, 0.6); } } }

// ================= the porch light =================
place(click(0.06, 150, 1200, 0.01), CUES.lightClick, 0.5, -0.3, 0.3, { decay: 0.4 });
for (let i = S(MONSTER.lightOn); i < S(CUES.silence[0] + 0.2); i++) { const t = i / SR; const v = (Math.sin(2 * Math.PI * 100 * t) * 0.5 + Math.sin(2 * Math.PI * 200 * t) * 0.35 + Math.sin(2 * Math.PI * 400 * t + 1) * 0.12) * 0.03 * fade(t, MONSTER.lightOn, CUES.silence[0] + 0.2, 0.25); add(i, v, -0.3); }

// ================= the crunch: soft, slow, three times =================
for (const [k, t0] of CUES.crunch.entries()) {
  const x = mono(0.5), f = bp(260, 2200), th = lp2(160);
  let next = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    if (i >= next) { next = i + Math.round(SR * (0.012 + 0.03 * Math.abs(rnd()))); x[i] += rnd() * 2 * (1 - t / 0.5); }
    x[i] = f(x[i] * 6 + rnd() * 0.25 * Math.exp(-t / 0.12)) * smooth(seg(t, 0, 0.05)) * (1 - seg(t, 0.25, 0.5)) + th(Math.sin(2 * Math.PI * 70 * t) * Math.exp(-t / 0.08)) * 0.5;
  }
  place(x, t0, 0.6 - 0.07 * k, -0.25, 0.35, { decay: 0.4, damp: 1500 });
}

// ================= its signature: a low hum and soft slow clicks whenever it is near =================
{
  const hf = lp2(700);
  const gainAt = (t) => { let g = 0; for (const [a, b, k] of CUES.presence) g = Math.max(g, k * fade(t, a, b, 0.45)); return g * (1 - smooth(seg(t, CUES.silence[0] - 0.3, CUES.silence[0])) * (1 - seg(t, CUES.silence[1] - 0.1, CUES.silence[1] + 0.3))); };
  for (let i = 0; i < N; i++) {
    const t = i / SR, g = gainAt(t); if (g <= 0.0005) continue;
    const beat = 0.6 + 0.4 * Math.sin(2 * Math.PI * 0.9 * t);
    const v = Math.sin(2 * Math.PI * 55 * t) * 0.6 + Math.sin(2 * Math.PI * 58.2 * t) * 0.5 + Math.sin(2 * Math.PI * 110.5 * t) * 0.32 * beat + Math.sin(2 * Math.PI * 165 * t + 1) * 0.16 * beat + Math.sin(2 * Math.PI * 221 * t) * 0.07;
    add(i, hf(v) * 0.085 * g, 0.25 * Math.sin(t * 0.8));
  }
  // the clicks: dry, wooden, never quite regular
  let t = 2.3;
  while (t < DURATION) {
    const g = gainAt(t);
    if (g > 0.05) { const x = click(0.03, 700, 1900, 0.0035); place(x, t, 0.34 * g, 0.5 * rnd(), 0.5, { decay: 0.45, damp: 2000 }); if (Math.abs(rnd()) > 0.55) place(x, t + 0.11, 0.2 * g, 0.5 * rnd()); }
    t += 0.62 + 0.5 * Math.abs(rnd());
  }
}

// ================= bones: dry cracks and knuckle-pop runs whenever it moves =================
// one crack = a sharp snap, a short woody ring, a small low knock; a run = several pops closing up
function crack(size = 1) {
  const x = mono(0.14), snap = hp(2500), ring = bp(900 + 700 * Math.abs(rnd()), 3600), knock = bp(140, 420);
  const fr = 1700 + 900 * Math.abs(rnd());
  for (let i = 0; i < x.length; i++) {
    const t = i / SR, n = rnd();
    x[i] = snap(n) * Math.exp(-t / 0.0012) * 1.6 + ring(n + 0.6 * Math.sin(2 * Math.PI * fr * t)) * Math.exp(-t / (0.009 + 0.006 * size)) * 0.9 + knock(n) * Math.exp(-t / 0.03) * 0.8 * size;
  }
  return x;
}
// a slow creak before a big one: a joint under load, sticking and slipping
function creak(len) {
  const x = mono(len), f = bp(350, 1500); let ph = 0;
  for (let i = 0; i < x.length; i++) { const t = i / SR; ph += lerp(14, 34, t / len) / SR; const grip = Math.pow(Math.max(0, Math.sin(2 * Math.PI * ph)), 6); x[i] = f(rnd()) * grip * fade(t, 0, len, 0.04) * 1.4; }
  return x;
}
const BONES = [
  // [time, kind, gain, pan]   kind: 1 = single crack, n > 1 = a run of n pops, 'c' = creak then crack
  [10.75, 'c', 0.5, -0.3], [11.1, 5, 0.42, -0.3], [12.05, 1, 0.6, -0.3], [12.75, 2, 0.3, -0.3], [13.55, 1, 0.34, -0.3],
  [16.4, 1, 0.22, 0.2], [17.72, 4, 0.5, 0.1], [18.35, 'c', 0.42, 0], [19.0, 1, 0.4, -0.1], [20.3, 3, 0.45, 0.1],
  [25.85, 1, 0.3, 0.5], [26.85, 2, 0.34, 0.5], [JUMP[0], 1, 0.9, 0], [JUMP[0] + 0.2, 3, 0.5, 0.2],
  [31.85, 'c', 0.3, 0], [32.25, 1, 0.3, 0.1],
];
for (const [t0, kind, g, pan] of BONES) {
  const rv = { decay: 0.4, damp: 2600 };
  if (kind === 'c') { place(creak(0.42), t0, g * 0.5, pan, 0.3, rv); place(crack(1.3), t0 + 0.44, g, pan, 0.45, rv); }
  else if (kind === 1) place(crack(1.2), t0, g, pan, 0.45, rv);
  else { let t = t0, gap = 0.17; for (let k = 0; k < kind; k++) { place(crack(0.6 + 0.5 * Math.abs(rnd())), t, g * (0.6 + 0.4 * Math.abs(rnd())), pan + 0.15 * rnd(), 0.4, rv); t += gap * (0.7 + 0.5 * Math.abs(rnd())); gap *= 0.8; } }
}

// ================= a gentle tape glitch =================
for (const t0 of CUES.glitch) { const x = mono(0.16), f = bp(500, 6000); for (let i = 0; i < x.length; i++) { const t = i / SR; x[i] = f(rnd()) * (Math.floor(t * 70) % 2 ? 1 : 0.2) * fade(t, 0, 0.16, 0.01); } place(x, t0, 0.14); }

// ================= the jump scare: one hit, a shriek of wrong notes, cut dead into silence =================
{
  const len = JUMP[1] - JUMP[0], x = mono(len), f = bp(180, 5200);
  let ph = 0; const fs = [311, 329, 466, 493, 932, 1397];
  const pp = fs.map(() => 0);
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    ph += lerp(130, 38, smooth(seg(t, 0, 0.3))) / SR;
    let v = Math.sin(2 * Math.PI * ph) * Math.exp(-t / 0.2) * 1.4;
    let sc = 0; fs.forEach((fq, k) => { pp[k] += fq * (1 + 0.012 * Math.sin(t * 31 + k)) / SR; sc += (2 * (pp[k] % 1) - 1) / (1 + k * 0.3); });
    v += f(sc * 0.4 + rnd() * 0.35) * smooth(seg(t, 0, 0.03)) * (0.75 + 0.25 * seg(t, 0, len));
    x[i] = Math.tanh(v * 1.2) * (1 - seg(t, len - 0.004, len));
  }
  place(x, JUMP[0], 0.62);
}

// ================= silence where the picture is silent =================
for (let i = S(FREEZE[0]); i < S(FREEZE[1]); i++) { L[i] = 0; R[i] = 0; }                     // the frozen stare: nothing at all
for (let i = S(DURATION - 0.01); i < N; i++) { L[i] = 0; R[i] = 0; }

// ================= level and write =================
{ const fl = lp2(15000), fr = lp2(15000); for (let i = 0; i < N; i++) { L[i] = fl(Math.tanh(L[i] * 1.2)); R[i] = fr(Math.tanh(R[i] * 1.2)); } }
function write(file, gain) {
  const b = Buffer.alloc(44 + N * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + N * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { b.writeInt16LE(Math.round(clamp(L[i] * gain, -1, 1) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(clamp(R[i] * gain, -1, 1) * 32767), 46 + i * 4); }
  fs.writeFileSync(file, b);
}
const out = path.join(root, 'out/sound.wav');
fs.mkdirSync(path.dirname(out), { recursive: true });
write(out, 1);
const measure = () => { const e = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', out, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr; const s = e.slice(e.lastIndexOf('Summary:')); return { I: Number(/I:\s+(-?[\d.]+) LUFS/.exec(s)[1]), peak: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(s)[1]) }; };
let m = measure();
const TARGET = -16, PEAK = -1.8;
const g = Math.pow(10, Math.min(TARGET - m.I, PEAK - m.peak) / 20);
write(out, g); m = measure();
console.log(`wrote out/sound.wav  ${m.I} LUFS, true peak ${m.peak} dBFS (gain ${(20 * Math.log10(g)).toFixed(1)} dB)`);
