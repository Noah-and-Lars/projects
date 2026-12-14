// Makes the soundtrack from nothing but maths (no samples, no existing song).
// Big, slow and spacious, in D minor at 96 BPM: a deep boom and a wide pad for the opening, a soft
// pulse while the camera pulls out, full drums for the crash, a hush for the two stars, a long build
// through the night sky into the reveal (the year counter ticks faster and faster), a huge hit on the
// answer, a deeper one on "...OR MAYBE NEVER", then a soft pad that runs back into the opening.
// The sound effects are on their own bus.
//   node tools/music.js   ->   out/music.wav (music + effects)   and   out/sfx.wav (effects only)
// LEVELS=1 prints the loudness of each 2.5-second bar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION, BEAT, BAR, T, CUES, LABELS, FACTS, POPS } from '../src/timeline.js';

const B = (n) => n * BEAT;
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
const ROOT = [38, 34, 41, 36];            // D, B flat, F, C (one chord a bar): a big, slow minor turn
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

// ---------------- the running order (bars of 2.5 s) ----------------
const boom = (t, vol = 0.7) => { tone(t, 2.2, (x) => 34 + 40 * Math.exp(-x / 0.08), { vol, decay: 0.9, drive: 1.8, release: 0.4 }); noise(t, 1.6, { vol: vol * 0.35, lp: 0.08, decay: 0.5 }); };
// 0-2.5 s: the opening. A deep boom on the first frame, the pad, a slow lead
boom(0.02, 0.6); crash(0.07, 0.22);
bar(0, { bass: 'held', bassVol: 0.4, pad: 0.15, padAttack: 0.05, arp: 0.05 });
lead(0.07, 74, BEAT * 1.5, 0.12); lead(B(2), 72, BEAT * 0.9, 0.11); lead(B(3), 69, BEAT * 1.2, 0.12);
// 2.5-7.5 s: chapter 1. A soft pulse, the arpeggio, a kick every half bar
bar(1, { drums: 'half', bass: 'eighths', arp: 0.07, pad: 0.12 });
bar(2, { drums: 'half', bass: 'eighths', arp: 0.08, pad: 0.12, high: true });
// 7.5-11.25 s: the crash. Full drums, the bass drives, a big crash on the first pass
crash(T.ch2, 0.3);
bar(3, { drums: 'full', bass: 'eighths', arp: 0.09, pad: 0.14 });
bar(4, { drums: 'full', bass: 'eighths', arp: 0.09, pad: 0.14, high: true, len: 8 });
crash(T.pass, 0.34); boom(T.pass, 0.45);
lead(T.ch2, 74, BEAT * 2.5, 0.13); lead(T.pass, 77, BEAT * 1.5, 0.13); lead(T.tails, 76, BEAT * 1.4, 0.12); lead(T.merged, 74, BEAT * 1.4, 0.13);
// 11.25-13.75 s: two stars. Hushed: the pad and a few bells
pad(T.stars, [50, 53, 57], T.ch3 - T.stars, 0.1, 0.2);
[[0, 74], [1, 77], [2, 81], [3, 79]].forEach(([b, m], i) => bell(T.stars + b * BEAT, m + 12, 0.08, i % 2 ? 0.3 : -0.3));
bell(T.none, 86, 0.08, 0); bell(T.none + BEAT, 81, 0.07, 0.2);
// 13.75-18.75 s: chapter 3. The build: the pulse comes back, the arpeggio climbs, a riser and a snare roll
for (const n of [5.5, 6.5]) bar(n, { drums: n > 6 ? 'four' : 'half', bass: 'eighths', arp: 0.08 + (n - 5.5) * 0.02, pad: 0.13, high: n > 6, lift: n > 6 });
noise(T.sky4, T.reveal - T.sky4, { vol: 0.3, hp: (t) => 0.05 + 0.6 * (t / 1.25) ** 2, lp: 0.9, env: (t) => (t / (T.reveal - T.sky4)) ** 1.8 });
for (let x = 0; x < T.reveal - T.sky4; x += BEAT / 4 * (x < 0.6 ? 1 : 0.5)) snare(T.sky4 + x, 0.06 + 0.18 * x);
// 18.75-20 s: the year counter spins. No drums; a rising drone under fast ticks
tone(T.reveal, T.answer - T.reveal, (x) => midi(50) * Math.pow(2, x / (T.answer - T.reveal)), { wave: 'saw', vol: 0.06, attack: 0.1, release: 0.05 });
pad(T.reveal, [50, 53, 57], T.answer - T.reveal, 0.1, 0.3);
// 20 s: the answer. A huge hit, the full band for a bar
boom(T.answer, 0.7); crash(T.answer, 0.34);
bar(8, { drums: 'four', bass: 'eighths', arp: 0.09, pad: 0.15, len: 8 });
// 21.25 s: "...OR MAYBE NEVER": everything stops on a deep, falling hit, then only the pad
boom(T.never, 0.8); tone(T.never, 1.2, (x) => 220 * Math.pow(0.25, x / 1.2), { wave: 'saw', vol: 0.08, decay: 0.6 });
pad(T.never + 0.1, [46, 50, 53], T.prompt - T.never, 0.13, 0.2);
// 22.5-25 s: the ending. Soft pad and bells, a swell back into the opening
pad(T.prompt, [50, 53, 57], DURATION - T.prompt - 0.2, 0.15, 0.3); tone(T.prompt, DURATION - T.prompt, midi(38), { wave: 'tri', vol: 0.12, attack: 0.3, release: 0.3 });
[[0, 74], [2, 72], [4, 69]].forEach(([b, m], i) => bell(T.prompt + b * BEAT, m + 12, 0.08, i % 2 ? 0.25 : -0.25));
noise(T.again - 0.6, DURATION - (T.again - 0.6), { vol: 0.14, hp: 0.3, lp: 0.5, env: 'swell' });

// ---------------- sound effects ----------------
OUT = SFX;
const whoosh = (t, dur, vol = 0.3, pan = 0) => noise(t, dur, { vol, pan, lp: (x) => 0.05 + 0.5 * Math.sin((Math.PI * x) / dur) ** 2, hp: 0.05, env: (x) => Math.sin((Math.PI * x) / dur) ** 1.5 });
const blip = (t, m, vol = 0.07) => { tone(t, 0.06, midi(m), { wave: 'square', duty: 0.25, vol, decay: 0.04 }); tone(t + 0.06, 0.08, midi(m + 7), { wave: 'square', duty: 0.25, vol: vol * 0.8, decay: 0.05 }); };
const thud = (t, vol = 0.5) => { tone(t, 0.3, (x) => 60 + 80 * Math.exp(-x / 0.03), { vol, decay: 0.12, drive: 1.6 }); noise(t, 0.05, { vol: vol * 0.4, decay: 0.015, lp: 0.4 }); };
// title words slam in
for (const t of CUES.titleWords) thud(t, 0.35);
// a whoosh into every chapter
for (const t of [T.ch1, T.ch2, T.stars, T.ch3, T.reveal]) whoosh(t - 0.3, 0.7, 0.4);
// the camera pulls back from the Milky Way: a long, falling whoosh
whoosh(T.ch1 + 0.1, 2.4, 0.25, 0); tone(T.ch1 + 0.1, 2.2, (x) => 400 * Math.pow(0.4, x / 2.2), { wave: 'tri', vol: 0.03, decay: 1.5 });
// the speed counter: fast ticks that stop when it reaches 400,000
for (let x = 0; x < 1.1; x += 0.045) tone(T.ch1 + 0.2 + x, 0.02, 2200 + x * 400, { wave: 'square', duty: 0.3, vol: 0.025, decay: 0.012 });
blip(T.ch1 + 1.32, 79, 0.06);
// labels and fact boxes: soft blips in key
for (const t of CUES.labels) blip(t, 74, 0.05);
for (const t of CUES.facts) blip(t, 81, 0.045);
// the crash: a long, low rumble from the first pass until the galaxies merge
noise(T.pass - 0.2, T.stars - T.pass + 0.2, { vol: 0.45, lp: 0.04, hp: 0.002, env: (x) => Math.min(1, x / 0.3) * Math.min(1, (T.stars - T.pass - x) / 0.6) * (0.7 + 0.3 * Math.sin(x * 9)) });
thud(T.pass, 0.6);
// the stars glide past: a soft swoosh each, and the gap counter ticking
whoosh(T.stars + 0.2, 1.6, 0.18, -0.4); whoosh(T.stars + 0.5, 1.6, 0.18, 0.4);
for (let x = 0; x < 0.9; x += 0.05) tone(T.stars + 0.25 + x, 0.02, 1800, { wave: 'square', duty: 0.3, vol: 0.02, decay: 0.01 });
thud(T.none, 0.4);
// the year counter: ticks that get faster, then a bell when it stops
{ let x = 0, gapT = 0.12; while (x < T.answer - T.reveal) { tone(T.reveal + x, 0.02, 1500 + x * 500, { wave: 'square', duty: 0.3, vol: 0.03, decay: 0.012 }); x += gapT; gapT = Math.max(0.03, gapT * 0.9); } }
thud(T.answer, 0.6); thud(T.never, 0.7);
// the comment prompt
blip(T.prompt, 74, 0.06);

// ---------------- mix ----------------
// how loud the music is in each part: big, then quieter and quieter (the plan), ending near silence
const MUSIC_LEVEL = [[0, 1], [T.stars, 1], [T.stars + 0.3, 1.5], [T.ch3 - 0.2, 1.5], [T.ch3, 1.1], [T.never + 0.2, 1.1], [T.never + 0.6, 1.5], [T.prompt, 1.5], [T.prompt + 0.4, 2.2], [DURATION, 2.2]];
const levelAt = (t) => { for (let i = 1; i < MUSIC_LEVEL.length; i++) { const [a, x] = MUSIC_LEVEL[i - 1], [b, y] = MUSIC_LEVEL[i]; if (t <= b) return x + (y - x) * ((t - a) / Math.max(1e-6, b - a)); } return 1; };
const radio = () => 0;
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
    for (let b = 0; b < DURATION / BAR; b++) { let s = 0, n = 0; for (let i = Math.round(b * BAR * SR); i < Math.min(N, Math.round((b + 1) * BAR * SR)); i++) { s += (L[i] * norm) ** 2 + (R[i] * norm) ** 2; n += 2; } out.push(`${b * BAR}s:${(10 * Math.log10(s / n + 1e-12)).toFixed(0)}`); }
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
write('music.wav', mixTo(true), Number(process.env.GAIN ?? 1.5), Number(process.env.PEAK ?? 0.62));
write('sfx.wav', mixTo(false), Number(process.env.SFX_GAIN ?? 2.0), Number(process.env.SFX_PEAK ?? 0.39));
