// Makes the soundtrack from nothing but maths (no samples, no existing song).
// A big cinematic start in D minor at 120 BPM (drums, driving bass, a fast arpeggio, a wide pad),
// heard through an old radio during the 1977 flashback, at full size past the planets, and then
// quieter and quieter: fewer drums, then none, then only a soft pad and a few bell notes, ending
// close to silence (but still audible on a phone) before it loops back to the big start.
// The sound effects (rocket roar, whooshes, radio pings, the needle on the record, a heartbeat,
// relay clicks as instruments switch off) are on their own bus.
//   node tools/music.js   ->   out/music.wav (music + effects)   and   out/sfx.wav (effects only)
// LEVELS=1 prints the loudness of each 2-second bar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION, BEAT, BAR, B, CUES } from '../src/timeline.js';

const SR = 44100;
const N = Math.round(DURATION * SR);
const bus = () => [new Float32Array(N), new Float32Array(N)];
const MUSIC = bus(), DRUMS = bus(), SFX = bus();
let OUT = MUSIC;
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
let seed = 24680;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };
const STEP = BEAT / 4;

// sounds that run past the end wrap round to the start, so the loop joins without a gap
function add(i, v, pan) { i = ((i % N) + N) % N; OUT[0][i] += v * (1 - Math.max(0, pan)); OUT[1][i] += v * (1 + Math.min(0, pan)); }
function blep(ph, dt) {
  if (ph < dt) { const x = ph / dt; return x + x - x * x - 1; }
  if (ph > 1 - dt) { const x = (ph - 1) / dt; return x * x + x + x + 1; }
  return 0;
}
function tone(t0, dur, freq, { wave = 'sine', duty = 0.5, vol = 0.2, pan = 0, attack = 0.003, release = 0.03, decay = 0, drive = 0, vib = 0 } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.round((dur + release) * SR);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let f = typeof freq === 'function' ? freq(t) : freq;
    if (vib) f *= 1 + vib * Math.sin(2 * Math.PI * 5 * t);
    const dt = f / SR;
    ph += dt; if (ph >= 1) ph -= 1;
    let s;
    if (wave === 'square') { s = ph < duty ? 1 : -1; s += blep(ph, dt); s -= blep((ph + 1 - duty) % 1, dt); }
    else if (wave === 'saw') { s = 2 * ph - 1; s -= blep(ph, dt); }
    else if (wave === 'tri') s = 4 * Math.abs(ph - 0.5) - 1;
    else s = Math.sin(2 * Math.PI * ph);
    if (drive) s = Math.tanh(s * drive);
    let env = Math.min(1, t / attack);
    if (decay) env *= Math.exp(-t / decay);
    if (t > dur) env *= Math.max(0, 1 - (t - dur) / release);
    add(i0 + i, s * env * (typeof vol === 'function' ? vol(t) : vol), pan);
  }
}
function noise(t0, dur, { vol = 0.2, pan = 0, decay = 0.05, lp = 1, hp = 0, attack = 0.001, env = 'decay' } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.round(dur * SR);
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, x = rnd();
    const l = typeof lp === 'function' ? lp(t) : lp, h = typeof hp === 'function' ? hp(t) : hp;
    a += l * (x - a); b += h * (a - b);
    const s = h > 0 ? a - b : a;
    const e = typeof env === 'function' ? env(t) : env === 'swell' ? Math.pow(t / dur, 2.5) : Math.min(1, t / attack) * Math.exp(-t / decay);
    add(i0 + i, s * e * vol, pan);
  }
}

// ---- drums ----
const onDrums = (f) => { const o = OUT; OUT = DRUMS; f(); OUT = o; };
const kick = (t, vol = 1) => onDrums(() => { tone(t, 0.28, (x) => 45 + 150 * Math.exp(-x / 0.03), { vol: 0.75 * vol, decay: 0.16, drive: 2.2 }); noise(t, 0.012, { vol: 0.35 * vol, decay: 0.004 }); });
const snare = (t, vol = 0.35) => onDrums(() => { noise(t, 0.3, { vol, decay: 0.09, lp: 0.7, hp: 0.25 }); tone(t, 0.1, (x) => 200 + 60 * Math.exp(-x / 0.02), { wave: 'tri', vol: vol * 0.7, decay: 0.05 }); });
const hat = (t, vol = 0.08, pan = 0.3) => onDrums(() => noise(t, 0.05, { vol, pan, decay: 0.014, hp: 0.9 }));
const tom = (t, m, vol = 0.4) => onDrums(() => tone(t, 0.4, (x) => midi(m) * (1 + 0.5 * Math.exp(-x / 0.02)), { vol, decay: 0.18, drive: 1.6 }));
const crash = (t, vol = 0.25) => onDrums(() => noise(t, 2.2, { vol, decay: 0.6, hp: 0.55 }));

// ---- instruments ----
const ROOT = [38, 34, 41, 36];            // D, B flat, F, C (one chord a bar): the classic "epic" minor turn
const CHORD = [[50, 53, 57], [46, 50, 53], [45, 48, 53], [43, 48, 52]];
function bassNote(t, m, len, vol = 0.5) {
  tone(t, len, midi(m), { vol: vol * 0.7, release: 0.04, drive: 1.8, attack: 0.004 });
  tone(t, len, midi(m + 12), { wave: 'saw', vol: vol * 0.18, release: 0.04, decay: 0.25, drive: 2 });     // for phone speakers
}
function pad(t, chord, len, vol = 0.12, attack = 0.4) {
  chord.forEach((m, i) => {
    for (const d of [1, 1.004]) tone(t, len, midi(m + 12) * d, { wave: 'saw', vol: vol * 0.22, attack, release: 0.6, pan: (i - 1) * 0.5 * (d > 1 ? -1 : 1) });
    tone(t, len, midi(m), { wave: 'tri', vol: vol * 0.5, attack, release: 0.6, pan: (i - 1) * 0.3 });
  });
}
const arpNote = (t, m, vol = 0.1, pan = 0) => { tone(t, STEP * 0.9, midi(m), { wave: 'square', duty: 0.3, vol, decay: 0.09, pan }); tone(t, STEP * 0.9, midi(m) * 1.003, { wave: 'saw', vol: vol * 0.4, decay: 0.07, pan: -pan }); };
const bell = (t, m, vol = 0.12, pan = 0) => { tone(t, 1.6, midi(m), { vol, decay: 0.7, pan, release: 0.3 }); tone(t, 1.0, midi(m) * 3.01, { vol: vol * 0.25, decay: 0.25, pan: -pan, release: 0.2 }); tone(t, 0.8, midi(m) * 5.4, { vol: vol * 0.08, decay: 0.12, pan, release: 0.1 }); };
const lead = (t, m, len, vol = 0.12) => { tone(t, len, midi(m), { wave: 'saw', vol: vol * 0.45, attack: 0.05, release: 0.15, vib: 0.004, drive: 1.3 }); tone(t, len, midi(m) * 1.005, { wave: 'tri', vol: vol * 0.6, attack: 0.05, release: 0.15, vib: 0.004 }); };

/** one bar of music. o: drums ('full'|'four'|'half'|'none'), bass ('eighths'|'held'|null), arp (vol or 0), pad (vol or 0), high (arp an octave up) */
function bar(n, o) {
  const t0 = n * BAR, c = Math.floor(n) % 4;
  const steps = o.len ?? 16;
  for (let s = 0; s < steps; s++) {
    const t = t0 + s * STEP;
    if (o.drums === 'full' || o.drums === 'four') { if (s % 4 === 0) kick(t, s === 0 ? 1 : 0.85); if (o.drums === 'full' && s % 8 === 4) snare(t); if (s % 2 === 0) hat(t, s % 4 === 2 ? 0.1 : 0.05, s % 4 === 2 ? 0.3 : -0.3); }
    if (o.drums === 'half' && s % 8 === 0) kick(t, 0.7);
    if (o.bass === 'eighths' && s % 2 === 0) bassNote(t, ROOT[c], STEP * 1.7, s % 4 === 0 ? 0.55 : 0.42);
    if (o.arp) { const ch = CHORD[c], pat = [0, 1, 2, 1, 2, 0, 1, 2]; arpNote(t, ch[pat[s % 8]] + (o.high ? 24 : 12) + (s >= 8 && o.lift ? 12 : 0), o.arp, s % 2 ? 0.3 : -0.3); }
  }
  if (o.bass === 'held') bassNote(t0, ROOT[c], BAR * 0.95, o.bassVol ?? 0.45);
  if (o.pad) pad(t0, CHORD[c], BAR * (steps / 16), o.pad, o.padAttack ?? 0.3);
}

// ---------------- the running order (bars of 2 s) ----------------
// 0-3 s: the hook, straight in at full size
bar(0, { drums: 'full', bass: 'eighths', arp: 0.09, pad: 0.13 });
bar(1, { drums: 'full', bass: 'eighths', arp: 0.09, pad: 0.13, len: 8 });
crash(0, 0.32);
lead(0, 74, BEAT * 2, 0.13); lead(B(2), 72, BEAT, 0.12); lead(B(3), 69, BEAT * 2.8, 0.13);
// 3-8 s: 1977. The same tune through an old radio (muffled below), with rolling toms as the rocket lights
bar(1.5, { drums: 'none', bass: 'held', arp: 0.08, pad: 0.13, len: 8 });
bar(2, { drums: 'half', bass: 'held', arp: 0.08, pad: 0.13 });
bar(3, { drums: 'four', bass: 'eighths', arp: 0.08, pad: 0.13 });
for (let s = 0; s < 16; s++) tom(B(6.6) + s * STEP * (s > 9 ? 0.5 : 1), 45 - (s % 4) * 2, 0.18 + s * 0.015);
// the riser into the planets
noise(B(14), B(16) - B(14), { vol: 0.35, hp: (t) => 0.05 + 0.6 * (t / 1) ** 2, lp: 0.9, env: (t) => (t / (B(16) - B(14))) ** 1.8 });
for (let x = 0; x < B(16) - B(14); x += STEP * (x < 0.5 ? 1 : 0.5)) snare(B(14) + x, 0.08 + 0.25 * x);
// 8-14 s: past the planets, the biggest part, the arpeggio climbs an octave
for (const n of [4, 5, 6]) bar(n, { drums: 'full', bass: 'eighths', arp: 0.1, high: n >= 5, lift: n === 6, pad: 0.14 });
crash(B(16), 0.34); crash(B(21), 0.26); crash(B(25), 0.26);
lead(B(16), 74, BEAT * 3.5, 0.14); lead(B(20), 77, BEAT * 1.5, 0.14); lead(B(22), 76, BEAT * 1.5, 0.14); lead(B(24), 72, BEAT * 3.5, 0.14);
// 14-20 s: chapter 1. The snare goes, the bass holds, the arpeggio stays
for (const n of [7, 8, 9]) bar(n, { drums: 'half', bass: 'held', arp: 0.075, pad: 0.12 });
// 20-27 s: chapter 2. No drums; the arpeggio softens into music-box bells
for (const n of [10, 11, 12]) bar(n, { bass: 'held', bassVol: 0.32, pad: 0.1 });
bar(13, { bass: 'held', bassVol: 0.3, pad: 0.1, len: 8 });
{ const mel = [74, 72, 69, 72, 74, 77, 76, 72, 69, 67, 69, 72, 74, 72]; mel.forEach((m, i) => bell(B(40) + i * BEAT, m + 12, 0.08, i % 2 ? 0.3 : -0.3)); }
// 27-33 s: chapter 3. A slow pulse, the pad thinning out
for (const n of [13.5, 14.5, 15.5]) { pad(n * BAR, CHORD[Math.floor(n) % 4], BAR * 0.98, 0.09, 0.5); tone(n * BAR, 0.5, midi(38), { vol: 0.3, decay: 0.25, drive: 1.4 }); }
// 33-40 s: the slowest part. One long, quiet chord at a time
pad(B(66), [50, 53, 57], 3.4, 0.08, 1.2); pad(B(73), [46, 50, 53], 3.2, 0.07, 1.2);
tone(B(66), 6.8, midi(26 + 12), { wave: 'tri', vol: 0.12, attack: 1.5, release: 1 });
// 40-45 s: the ending. A few bell notes, very quiet; then a soft swell back into the loop
[[80.5, 74], [82.5, 72], [83.5, 69], [84.5, 74], [86, 62]].forEach(([b, m], i) => bell(B(b), m + 12, 0.07, i % 2 ? 0.25 : -0.25));
pad(B(80), [50, 53, 57], 4.6, 0.05, 1.5);
noise(B(87.5), B(90) - B(87.5), { vol: 0.12, hp: 0.3, lp: 0.5, env: 'swell' });

// ---------------- sound effects ----------------
OUT = SFX;
const whoosh = (t, dur, vol = 0.3, pan = 0) => noise(t, dur, { vol, pan, lp: (x) => 0.05 + 0.5 * Math.sin((Math.PI * x) / dur) ** 2, hp: 0.05, env: (x) => Math.sin((Math.PI * x) / dur) ** 1.5 });
// film: a projector clatter and crackle under the whole flashback
{ const a = B(6), d = B(16) - B(6); for (let x = 0; x < d; x += 1 / 24) noise(a + x, 0.01, { vol: 0.05, decay: 0.003, hp: 0.6 }); let g = 0; noise(a, d, { vol: 0.22, hp: 0.7, env: (t) => { if (Math.abs(rnd()) > 0.9993) g = 1; g *= 0.996; return g * Math.min(1, t / 0.1) * Math.min(1, (d - t) / 0.2); } }); }
// the rocket: a deep crack, then a rough roar that grows, then falls away into the film burn
noise(CUES.ignite, 0.6, { vol: 0.7, lp: 0.2, decay: 0.2 });
tone(CUES.ignite, 0.8, (x) => 40 + 50 * Math.exp(-x / 0.05), { vol: 0.6, decay: 0.3, drive: 2.5 });
{ const d = B(16) - CUES.ignite; let g = 1, hold = 0; noise(CUES.ignite, d, { vol: 0.8, lp: 0.07, hp: 0.004, env: (t) => { if (--hold <= 0) { g = 0.6 + 0.4 * Math.abs(rnd()); hold = 400; } return g * Math.min(1, t / 0.4) * Math.min(1, (d - t) / 0.8); } }); }
// the planets: a big whoosh at each pass
whoosh(CUES.jupiter - 0.2, 1.2, 0.55, -0.3); whoosh(CUES.saturn - 0.2, 1.0, 0.55, 0.3); whoosh(CUES.away - 0.15, 1.4, 0.6, 0);
tone(CUES.away, 1.4, (x) => 300 * Math.pow(0.3, x / 1.4), { wave: 'saw', vol: 0.05, decay: 0.8 });
// chapter 1: a radio ping leaves the probe, and an answering chirp when it arrives a "day" later
tone(CUES.ping[0], 0.25, 1760, { vol: 0.12, decay: 0.1, pan: -0.5 }); tone(CUES.ping[0] + 0.12, 0.25, 1760, { vol: 0.05, decay: 0.1, pan: -0.5 });
for (let x = 0.5; x < CUES.ping[1] - CUES.ping[0]; x += 0.5) tone(CUES.ping[0] + x, 0.04, 2600, { vol: 0.03, decay: 0.02, pan: -0.5 + x / 5 });
tone(CUES.ping[1], 0.15, 1320, { vol: 0.12, decay: 0.08, pan: 0.5 }); tone(CUES.ping[1] + 0.15, 0.25, 1760, { vol: 0.12, decay: 0.12, pan: 0.5 });
// chapter 2: the needle drops (a soft thump and crackle), then a sound for each icon
noise(CUES.needle, 0.1, { vol: 0.3, decay: 0.03, lp: 0.3 });
{ const d = B(54) - CUES.needle; noise(CUES.needle, d, { vol: 0.05, hp: 0.5, env: (t) => (Math.abs(rnd()) > 0.997 ? 6 : 0.4) * Math.min(1, (d - t) / 0.3) }); }
for (const [t, kind] of CUES.icons) {
  if (kind === 'hello') { tone(t, 0.12, 440, { wave: 'tri', vol: 0.1, decay: 0.08 }); tone(t + 0.13, 0.18, 587, { wave: 'tri', vol: 0.1, decay: 0.1 }); }
  if (kind === 'music') [74, 78, 81].forEach((m, i) => bell(t + i * 0.08, m, 0.06));
  if (kind === 'rain') noise(t, 0.9, { vol: 0.16, hp: 0.6, lp: 0.8, env: (x) => Math.sin(Math.PI * x / 0.9) * (Math.abs(rnd()) > 0.6 ? 1 : 0.3) });
  if (kind === 'laugh') for (let i = 0; i < 4; i++) tone(t + i * 0.12, 0.08, (x) => 520 - i * 25 + 80 * Math.sin(x * 60), { wave: 'tri', vol: 0.07, decay: 0.05 });
  if (kind === 'heart') for (const d of [0, 0.18, 0.8, 0.98]) tone(t + d, 0.12, (x) => 55 + 30 * Math.exp(-x / 0.02), { vol: d % 0.8 ? 0.35 : 0.5, decay: 0.07, drive: 1.5 });
}
// chapter 3: a relay click as each instrument switches off, and a falling hum
for (const [i, t] of CUES.offs.entries()) { noise(t, 0.03, { vol: 0.4, decay: 0.006, hp: 0.4 }); tone(t, 0.7, (x) => 220 * Math.pow(0.5, x / 0.7) / (i + 1), { wave: 'saw', vol: 0.06, decay: 0.3 }); }
// the ending: soft type-writer taps as each line appears
for (const t of CUES.typing) for (let k = 0; k < 6; k++) noise(t + k * 0.09, 0.02, { vol: 0.04, decay: 0.005, hp: 0.7 });

// ---------------- mix ----------------
// how loud the music is in each part: big, then quieter and quieter (the plan), ending near silence
const MUSIC_LEVEL = [[0, 1], [B(28), 1], [B(29), 0.85], [B(40), 0.85], [B(41), 0.85], [B(54), 0.85], [B(55), 1.6], [B(66), 1.6], [B(67), 1.15], [B(80), 1.15], [B(81), 2.0], [DURATION, 2.0]];
const levelAt = (t) => { for (let i = 1; i < MUSIC_LEVEL.length; i++) { const [a, x] = MUSIC_LEVEL[i - 1], [b, y] = MUSIC_LEVEL[i]; if (t <= b) return x + (y - x) * ((t - a) / Math.max(1e-6, b - a)); } return 1; };
// 1977: the music sounds like an old radio (band-limited) under the rocket
const radio = (t) => (t >= B(6) - 0.05 && t < B(15.5) ? 1 : 0);
const mixTo = (withMusic) => {
  const L = new Float32Array(N), R = new Float32Array(N);
  let l1 = 0, r1 = 0, l2 = 0, r2 = 0;
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    let l = SFX[0][i], r = SFX[1][i];
    if (withMusic) {
      const g = levelAt(t);
      let ml = MUSIC[0][i] + DRUMS[0][i], mr = MUSIC[1][i] + DRUMS[1][i];
      // band-pass: a low-pass then remove the lows
      const k = radio(t) ? 0.18 : 1;
      l1 += k * (ml - l1); r1 += k * (mr - r1);
      l2 += (radio(t) ? 0.06 : 0) * (l1 - l2); r2 += (radio(t) ? 0.06 : 0) * (r1 - r2);
      ml = radio(t) ? (l1 - l2) * 1.6 : ml; mr = radio(t) ? (r1 - r2) * 1.6 : mr;
      if (!radio(t)) { l2 = 0; r2 = 0; }
      l += ml * g; r += mr * g;
    }
    L[i] = l; R[i] = r;
  }
  return [L, R];
};
// a gentle low-pass at 15 kHz before the level is set (stops the video's sound encoder overshooting)
const TAPS = 63, FC = 15000 / SR, KERNEL = Array.from({ length: TAPS }, (_, i) => { const x = i - (TAPS - 1) / 2; const s = x === 0 ? 2 * FC : Math.sin(2 * Math.PI * FC * x) / (Math.PI * x); return s * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (TAPS - 1))); });
const KSUM = KERNEL.reduce((p, c) => p + c, 0);
function smoothTop(x) { const y = new Float32Array(N), h = (TAPS - 1) / 2; for (let i = 0; i < N; i++) { let s = 0; for (let k = 0; k < TAPS; k++) s += KERNEL[k] * x[(i + k - h + N) % N]; y[i] = s / KSUM; } return y; }
function write(file, [L, R], gain, peakOut) {
  for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * gain); R[i] = Math.tanh(R[i] * gain); }
  L = smoothTop(L); R = smoothTop(R);
  // a 6 ms fade at each end: the video's sound encoder overshoots badly on a loud first sample
  const F = Math.round(0.006 * SR); for (let i = 0; i < F; i++) { const g = i / F; L[i] *= g; R[i] *= g; L[N - 1 - i] *= g; R[N - 1 - i] *= g; }
  // and the very first hit (everything starts at once) is held a little lower for 40 ms
  for (let i = 0; i < Math.round(0.06 * SR); i++) { const g = 0.6 + 0.4 * Math.max(0, (i / SR - 0.04) / 0.02); L[i] *= g; R[i] *= g; }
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
  console.log('wrote out/' + file, `(${DURATION} s)`);
}
write('music.wav', mixTo(true), Number(process.env.GAIN ?? 1.5), Number(process.env.PEAK ?? 0.78));
write('sfx.wav', mixTo(false), Number(process.env.SFX_GAIN ?? 2.0), Number(process.env.SFX_PEAK ?? 0.74));
