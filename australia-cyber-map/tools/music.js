// The soundtrack, made from maths only (no samples, no existing song).
// Tense and steady: D minor, 120 BPM, 20 bars = exactly 40 s so it loops. A muted eighth-note bass,
// a soft kick on every beat, a ticking clock (hi-hat sixteenths), a dark pad, and a quiet high
// "alarm" ostinato that comes in for the "how they got in" part.
// Sound effects on their own bus: a ping for every pin, a soft whoosh + blip for each card,
// a whoosh into the zoom, a page-turn for each diagram, a pen tick for each checklist box.
//   node tools/music.js   ->   out/music.wav (music + effects)   and   out/sfx.wav (effects only)
// LEVELS=1 prints the rough loudness of every 2 seconds.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION, BEAT, BAR, SEC } from '../src/timeline.js';
import { CUES } from '../src/frame.js';

const SR = 44100, N = Math.round(DURATION * SR);
const bus = () => [new Float32Array(N), new Float32Array(N)];
const MUSIC = bus(), SFX = bus();
let OUT = MUSIC;
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
let seed = 13579;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };
const STEP = BEAT / 4;

// anything that runs past the end wraps round to the start, so the loop joins without a gap
function add(i, v, pan) { i = ((i % N) + N) % N; OUT[0][i] += v * (1 - Math.max(0, pan)); OUT[1][i] += v * (1 + Math.min(0, pan)); }
function tone(t0, dur, freq, { wave = 'sine', vol = 0.2, pan = 0, attack = 0.003, release = 0.03, decay = 0, drive = 0, lp = 0 } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.round((dur + release) * SR);
  let ph = 0, z = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, f = typeof freq === 'function' ? freq(t) : freq;
    ph += f / SR; if (ph >= 1) ph -= 1;
    let s = wave === 'saw' ? 2 * ph - 1 : wave === 'tri' ? 4 * Math.abs(ph - 0.5) - 1 : wave === 'square' ? (ph < 0.5 ? 1 : -1) : Math.sin(2 * Math.PI * ph);
    if (lp) { z += lp * (s - z); s = z; }
    if (drive) s = Math.tanh(s * drive);
    let env = Math.min(1, t / attack);
    if (decay) env *= Math.exp(-t / decay);
    if (t > dur) env *= Math.max(0, 1 - (t - dur) / release);
    add(i0 + i, s * env * vol, pan);
  }
}
function noise(t0, dur, { vol = 0.2, pan = 0, decay = 0.05, lp = 1, hp = 0, env = null } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.round(dur * SR);
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, x = rnd(), l = typeof lp === 'function' ? lp(t / dur) : lp;
    a += l * (x - a); b += hp * (a - b);
    const s = hp > 0 ? a - b : a;
    add(i0 + i, s * (env ? env(t / dur) : Math.exp(-t / decay)) * vol, pan);
  }
}

// ---- music ----
const ROOTS = [38, 38, 34, 33];                     // D, D, B flat, A: one bar each, round and round
const CHORDS = [[50, 53, 57], [50, 53, 57], [46, 50, 53], [45, 49, 52]];
const kick = (t, v = 1) => { tone(t, 0.22, (x) => 48 + 110 * Math.exp(-x / 0.025), { vol: 0.6 * v, decay: 0.13, drive: 1.8 }); };
const hat = (t, v = 0.05, pan = 0.25) => noise(t, 0.04, { vol: v, pan, decay: 0.01, hp: 0.92 });
const bass = (t, m, len, v) => { tone(t, len, midi(m), { wave: 'saw', vol: v, lp: 0.05, release: 0.03, drive: 1.5 }); tone(t, len, midi(m), { vol: v * 0.8, release: 0.03 }); };
const pad = (t, ch, len, v) => ch.forEach((m, i) => { for (const d of [1, 1.005]) tone(t, len, midi(m) * d, { wave: 'saw', vol: v * 0.3, lp: 0.03, attack: 0.5, release: 0.5, pan: (i - 1) * 0.4 * (d > 1 ? -1 : 1) }); });
const pluck = (t, m, v, pan) => tone(t, STEP * 1.6, midi(m), { wave: 'tri', vol: v, decay: 0.12, pan, release: 0.05 });
const ALARM = [74, 72, 69, 72];                     // D5 C5 A4 C5: a small worried figure

const howOn = (t) => t >= SEC.how[0] + 0.9 && t < SEC.how[1];
const todoOn = (t) => t >= SEC.todo[0] && t < SEC.todo[1];
for (let n = 0; n < DURATION / BAR; n++) {
  const t0 = n * BAR, c = n % 4;
  pad(t0, CHORDS[c], BAR, 0.09);
  for (let s = 0; s < 16; s++) {
    const t = t0 + s * STEP;
    if (s % 4 === 0) kick(t, todoOn(t) ? 0.75 : 1);
    if (s % 2 === 0) bass(t, ROOTS[c] + (s % 8 === 6 ? 12 : 0), STEP * 1.6, s % 4 === 0 ? 0.22 : 0.15);
    hat(t, s % 4 === 2 ? 0.07 : 0.035, s % 2 ? -0.25 : 0.25);
    if (s === 12) noise(t, 0.18, { vol: 0.09, decay: 0.05, lp: 0.5, hp: 0.2 });  // a soft clap on beat 4
    if (howOn(t) && s % 2 === 0) pluck(t, ALARM[(s / 2) % 4] + (c === 3 ? -1 : 0) + (c === 2 ? -2 : 0), 0.07, s % 4 ? -0.4 : 0.4);
    if (todoOn(t) && s % 4 === 0) pluck(t, CHORDS[c][(s / 4) % 3] + 24, 0.045, 0.3);
  }
}
// a low swell into the dive, and a deep hit as the map comes back
noise(CUES.dive - 0.6, 1.4, { vol: 0.35, lp: (x) => 0.02 + 0.2 * x, env: (x) => Math.sin(Math.PI * x) ** 2 });
tone(CUES.outro, 1.4, (x) => 55 * (1 + 0.3 * Math.exp(-x / 0.05)), { vol: 0.4, decay: 0.6, drive: 1.4 });

// ---- sound effects ----
OUT = SFX;
const PING = [81, 86, 84, 88, 81, 86, 89, 84, 88, 86, 93];  // A5 D6 ... notes of D minor
const ping = (t, m, v = 0.16, pan = 0) => { tone(t, 0.25, midi(m), { vol: v, decay: 0.09, pan, release: 0.05 }); tone(t, 0.1, midi(m) * 2, { vol: v * 0.25, decay: 0.03, pan, release: 0.02 }); noise(t, 0.01, { vol: v * 0.5, decay: 0.002, hp: 0.6 }); };
const whoosh = (t, len, v = 0.12) => noise(t - len * 0.6, len, { vol: v, lp: (x) => 0.04 + 0.3 * Math.sin(Math.PI * x), env: (x) => Math.sin(Math.PI * x) ** 2 });
CUES.hookPins.forEach((t, i) => ping(t, PING[i % PING.length], 0.15, ((i % 3) - 1) * 0.3));
CUES.cards.forEach((t, i) => { whoosh(t, 0.3, 0.07); ping(t + 0.02, i % 2 ? 74 : 81, 0.13); });
whoosh(CUES.dive + 0.45, 0.9, 0.16);
CUES.diagrams.forEach((t) => { whoosh(t, 0.35, 0.09); ping(t + 0.05, 62, 0.1); });
CUES.rows.forEach((t) => whoosh(t + 0.2, 0.25, 0.05));
CUES.ticks.forEach((t, i) => { noise(t, 0.12, { vol: 0.12, decay: 0.03, lp: 0.4, hp: 0.1 }); ping(t + 0.25, [74, 77, 81, 86][i], 0.12); });
whoosh(CUES.outro + 0.3, 0.6, 0.1);
whoosh(CUES.reset + 0.2, 0.4, 0.06);

// ---- mix and write ----
const TAPS = 63, FC = 15000 / SR, KERNEL = Array.from({ length: TAPS }, (_, i) => { const x = i - (TAPS - 1) / 2; const s = x === 0 ? 2 * FC : Math.sin(2 * Math.PI * FC * x) / (Math.PI * x); return s * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (TAPS - 1))); });
const KSUM = KERNEL.reduce((p, c) => p + c, 0);
function smoothTop(x) { const y = new Float32Array(N), h = (TAPS - 1) / 2; for (let i = 0; i < N; i++) { let s = 0; for (let k = 0; k < TAPS; k++) s += KERNEL[k] * x[(i + k - h + N) % N]; y[i] = s / KSUM; } return y; }
function write(file, withMusic, gain, peakOut) {
  let L = new Float32Array(N), R = new Float32Array(N);
  for (let i = 0; i < N; i++) { L[i] = Math.tanh((SFX[0][i] + (withMusic ? MUSIC[0][i] : 0)) * gain); R[i] = Math.tanh((SFX[1][i] + (withMusic ? MUSIC[1][i] : 0)) * gain); }
  L = smoothTop(L); R = smoothTop(R);
  let peak = 0; for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const norm = peakOut / peak;
  if (process.env.LEVELS) {
    const out = [];
    for (let b = 0; b < DURATION / 2; b++) { let s = 0, n = 0; for (let i = Math.round(b * 2 * SR); i < Math.min(N, Math.round((b + 1) * 2 * SR)); i++) { s += (L[i] * norm) ** 2 + (R[i] * norm) ** 2; n += 2; } out.push(`${b * 2}s:${(10 * Math.log10(s / n + 1e-12)).toFixed(0)}`); }
    console.log(file, 'rough level (dB) per 2 s:', out.join(' '));
  }
  const buf = Buffer.alloc(44 + N * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(L[i] * norm * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(R[i] * norm * 32767), 46 + i * 4); }
  const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../out', file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, buf);
  console.log('wrote out/' + file);
}
write('music.wav', true, Number(process.env.GAIN ?? 1.9), Number(process.env.PEAK ?? 0.8));
write('sfx.wav', false, Number(process.env.SFX_GAIN ?? 3.0), Number(process.env.SFX_PEAK ?? 0.75));
