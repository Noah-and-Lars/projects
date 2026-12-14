// The sound, made from nothing but maths (no samples, and NOT the real song: that is added in Instagram).
//   out/sfx.wav    the sound effects only (engine, gear shifts, tyre smoke, wind, brakes, wheel guns, crowd).
//                  This goes on the main video, final-no-music.mp4: the person adds the song in the app.
//   out/music.wav  the effects plus a STAND-IN beat at the song's tempo (174.8 BPM), only to check the timing.
//   out/click.wav  the effects plus a click on every beat (a high click on every bar, a bell where the
//                  song's sections change and a low tick on its heaviest hits), to check the cuts.
// It reads the same timeline as the picture, so every cut and hit lines up.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION, BEAT, BAR, B, CUES, BIG, TAG, SHOTS, SHIFTS, GEARS_T, REVS, BRAKE, TIMER, LIGHTS_ON, shotAt, speedAt } from '../src/timeline.js';
const SR = 44100;
const N = Math.round(DURATION * SR);
const bus = () => [new Float32Array(N), new Float32Array(N)];
const KICK = bus(), MUSIC = bus(), RISE = bus(), SFX = bus();      // RISE: builds and drops that slow motion does not muffle
let OUT = MUSIC;
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
let seed = 13579;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return ((seed >>> 0) / 4294967296) * 2 - 1; };
const STEP = BEAT / 4;

// sounds that run past the end wrap round to the start, so the loop joins without a gap
function add(i, v, pan) { i = ((i % N) + N) % N; OUT[0][i] += v * (1 - Math.max(0, pan)); OUT[1][i] += v * (1 + Math.min(0, pan)); }
function blep(ph, dt) {
  if (ph < dt) { const x = ph / dt; return x + x - x * x - 1; }
  if (ph > 1 - dt) { const x = (ph - 1) / dt; return x * x + x + x + 1; }
  return 0;
}
/** One note. freq and vol may be numbers or functions of time-since-start. */
function tone(t0, dur, freq, { wave = 'sine', duty = 0.5, vol = 0.2, pan = 0, attack = 0.003, release = 0.03, decay = 0, drive = 0, vib = 0 } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.round((dur + release) * SR);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let f = typeof freq === 'function' ? freq(t) : freq;
    if (vib) f *= 1 + vib * Math.sin(2 * Math.PI * 6 * t);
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
/** Filtered noise. lp / hp are one-pole amounts (0..1), or functions of time. env: 'decay' | 'swell' | function(t) */
function noise(t0, dur, { vol = 0.2, pan = 0, decay = 0.05, lp = 1, hp = 0, attack = 0.001, env = 'decay' } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.round(dur * SR);
  let a = 0, b = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const x = rnd();
    const l = typeof lp === 'function' ? lp(t) : lp, h = typeof hp === 'function' ? hp(t) : hp;
    a += l * (x - a);
    b += h * (a - b);
    const s = h > 0 ? a - b : a;
    const e = typeof env === 'function' ? env(t) : env === 'swell' ? Math.pow(t / dur, 2.5) : Math.min(1, t / attack) * Math.exp(-t / decay);
    add(i0 + i, s * e * vol, pan);
  }
}


// ---- drums (for the stand-in beat and the click) ----
function kick(t, vol = 1) {
  OUT = KICK;
  tone(t, 0.22, (x) => 48 + 200 * Math.exp(-x / 0.022), { vol: 0.62 * vol, decay: 0.12, release: 0.02, drive: 3.2 });
  noise(t, 0.014, { vol: 0.5 * vol, decay: 0.004 });
  OUT = MUSIC;
}
const clap = (t, vol = 0.3) => { for (const d of [0, 0.009, 0.019, 0.03]) noise(t + d, 0.11, { vol: vol * (d === 0.03 ? 1 : 0.7), decay: d === 0.03 ? 0.06 : 0.012, lp: 0.55, hp: 0.4, pan: d * 14 - 0.2 }); };
const hat = (t, vol = 0.1, pan = 0.3, open = false) => noise(t, open ? 0.2 : 0.04, { vol, pan, decay: open ? 0.07 : 0.01, hp: 0.92 });
const crash = (t, vol = 0.3) => noise(t, 1.6, { vol, decay: 0.4, hp: 0.6 });
function cowbell(t, m, vol = 0.2, len = 0.16, pan = 0) {
  const f = midi(m);
  tone(t, len, f, { wave: 'square', vol: vol * 0.6, decay: len * 0.55, drive: 2, pan });
  tone(t, len, f * 1.482, { wave: 'square', vol: vol * 0.5, decay: len * 0.45, drive: 2, pan: -pan });
}
function bass(t, m, len, { from = null, vol = 0.8, slide = 0.07 } = {}) {
  const f1 = midi(m), f0 = from === null ? f1 : midi(from);
  tone(t, len, (x) => (x < slide ? f0 * Math.pow(f1 / f0, x / slide) : f1), { vol, drive: 2.4, release: 0.05, decay: len * 1.2 });
}

// ---- the stand-in beat: kick on every beat, clap on 2 and 4, a sliding 808 and a cowbell riff in F minor.
// Fuller from the beats where the real song changes section (8, 40, 72). Slow motion muffles it.
const STAND = MUSIC;
const F1 = 29;
const RIFF = [[0, 77], [3, 76], [6, 72], [8, 77], [10, 80], [11, 79], [14, 72]];
const BASSL = [[0, 0, 3], [6, 0, 2], [10, 3, 2], [12, -2, 4]];
const nBars = Math.round(DURATION / BAR);
for (let b = 0; b < nBars; b++) {
  const t0 = b * BAR, beat0 = b * 4, full = beat0 >= 8;
  for (let k = 0; k < 4; k++) { kick(t0 + k * BEAT, k === 0 ? 1 : 0.85); if (k % 2) clap(t0 + k * BEAT, 0.28); }
  for (let s = 0; s < 16; s += 2) hat(t0 + s * STEP + (s % 4 === 2 ? 0 : 0), s % 4 === 2 ? 0.09 : 0.05, 0.3, s % 8 === 6);
  if (full) for (const [s, n, len] of BASSL) bass(t0 + s * STEP, F1 + n + 12, len * STEP, { vol: 0.55, from: F1 + n + 19 });
  for (const [s, m] of RIFF) cowbell(t0 + s * STEP, m - (b % 4 === 3 && s > 8 ? 2 : 0), full ? 0.12 : 0.08, 0.14, s % 2 ? 0.3 : -0.3);
  if ([8, 40, 72].includes(beat0)) crash(t0, 0.35);
}

// ---- the click track (its own bus) ----
const CLICK = bus();
OUT = CLICK;
for (let b = 0; B(b) < DURATION - 0.01; b++) {
  const t = b * BEAT;
  tone(t, 0.03, b % 4 === 0 ? 2000 : 1300, { vol: b % 4 === 0 ? 0.35 : 0.22, decay: 0.015 });
  if ([8, 40, 72].includes(b)) tone(t, 0.6, 880, { wave: 'tri', vol: 0.3, decay: 0.25 });          // the song changes section
  if ([68, 74].includes(b)) tone(t, 0.12, 160, { vol: 0.6, decay: 0.06, drive: 2 });             // its heaviest hits
}
OUT = MUSIC;

// ---- sound effects (their own bus, so they can be saved without the music) ----
OUT = SFX;
const whoosh = (t, dur, vol = 0.3, pan = 0) => noise(t, dur, { vol, pan, lp: (x) => 0.05 + 0.5 * Math.sin((Math.PI * x) / dur) ** 2, hp: 0.05, env: (x) => Math.sin((Math.PI * x) / dur) ** 1.5 });
const thud = (t, vol = 1) => { tone(t, 0.35, (x) => 45 + 90 * Math.exp(-x / 0.03), { vol: 0.7 * vol, decay: 0.14, drive: 3 }); noise(t, 0.05, { vol: 0.4 * vol, decay: 0.015, lp: 0.3 }); };
const clunk = (t, vol = 1) => { noise(t, 0.08, { vol: 0.5 * vol, decay: 0.02, lp: 0.6, hp: 0.1 }); tone(t, 0.25, (x) => 70 + 60 * Math.exp(-x / 0.03), { vol: 0.5 * vol, decay: 0.1, drive: 3 }); tone(t, 0.3, 622, { wave: 'tri', vol: 0.06 * vol, decay: 0.1 }); };
const pop = (t, vol = 1) => { noise(t, 0.05, { vol: 0.55 * vol, decay: 0.012, lp: 0.5 }); tone(t, 0.08, (x) => 140 * Math.exp(-x / 0.05) + 60, { vol: 0.35 * vol, decay: 0.04, drive: 4 }); };
/** a wheel gun: a fast metallic rattle */
const gun = (t, dur = 0.28, vol = 1, pan = 0) => { for (let x = 0; x < dur; x += 1 / 42) { noise(t + x, 0.02, { vol: 0.42 * vol * (1 - 0.5 * x / dur), pan, decay: 0.006, hp: 0.35 }); tone(t + x, 0.015, 1150 + 300 * (x / dur), { wave: 'square', vol: 0.05 * vol, decay: 0.008, pan }); } };
const air = (t, dur = 0.3, vol = 0.4) => noise(t, dur, { vol, hp: 0.5, decay: dur * 0.5 });
const screech = (t, dur, vol = 0.3) => { noise(t, dur, { vol, lp: 0.35, hp: 0.12, env: (x) => Math.min(1, x / 0.02) * Math.exp(-x / (dur * 0.5)) }); tone(t, dur, (x) => 1700 + 200 * Math.sin(x * 40), { wave: 'saw', vol: vol * 0.12, decay: dur * 0.4 }); };
const crowd = (t, dur, vol = 0.15) => noise(t, dur, { vol, lp: 0.22, hp: 0.02, env: (x) => Math.sin((Math.PI * x) / dur) ** 0.6 });

// ---- the engine: one continuous voice whose revs follow the picture ----
const shotOf = (t) => shotAt(Math.min(DURATION - 1e-4, t));
function engineAt(t) {
  const s = shotOf(t), id = s.id, u = (t - s.t0) / (s.t1 - s.t0);
  const saw = (x) => x - Math.floor(x);
  if (s.sec === 0) { const shifts = [0.62, 1.3, 2.05], k = shifts.filter((x) => t >= x).length, a = [0, ...shifts][k], b = shifts[k] ?? 2.9; return { rpm: 9800 + 2700 * ((t - a) / (b - a)), vol: id === 'launch-rear' ? 0.9 : 1, open: 1 }; }
  if (s.sec === 1) {
    if (t < REVS.max) return { rpm: 4500 + 8000 * ((t - REVS.t0) / (REVS.max - REVS.t0)) ** 1.5, vol: 0.55, open: 0.35 };
    return { rpm: 12500, vol: saw(t * 16) < 0.5 ? 0.75 : 0.15, open: 0.7 };              // bouncing off the limiter
  }
  if (s.sec === 2) {
    let g = 0, last = GEARS_T[0]; for (const x of SHIFTS) if (t >= x) { g++; last = x; }
    const next = SHIFTS[g] ?? GEARS_T[1];
    return { rpm: 9200 + 3200 * Math.min(1, (t - last) / (next - last)), vol: id === 'onboard' || id.startsWith('wheel') ? 1 : 0.8, open: id === 'gearbox' ? 0.4 : 1 };
  }
  if (s.sec === 3) return { rpm: 11400 + 300 * Math.sin(t * 3), vol: 0.55, open: 0.8 };
  if (s.sec === 4) { const k = Math.min(1, Math.max(0, (t - BRAKE.t0) / (BRAKE.t1 - BRAKE.t0))); return { rpm: 12000 - 6000 * k + 1800 * (saw(k * 5) < 0.12 ? 1 : 0), vol: 0.8, open: 0.9 }; }
  if (id === 'pit-in') return { rpm: 5200, vol: 0.5, open: 0.8 };
  if (s.sec === 5 && id !== 'release') return { rpm: 3800, vol: 0.25, open: 0.6 };
  if (id === 'release') return { rpm: u < 0.3 ? 4000 : 6000 + 6000 * (u - 0.3), vol: 0.9, open: 1 };
  if (id === 'flat-pass') { const rel = -22 + 34 * u, dop = rel < 0 ? 1.35 : 0.8; return { rpm: 12500 * (rel < -2 ? 1.35 : rel > 2 ? 0.8 : 1.35 - 0.55 * (rel + 2) / 4), vol: 0.35 + 0.65 * Math.exp(-((rel / 9) ** 2)), open: 1 }; }
  if (id === 'lights') { let r = 6500; for (const x of LIGHTS_ON) if (t >= x) r = Math.max(r, 6500 + 4500 * Math.exp(-(t - x) / 0.12)); return { rpm: r, vol: 0.6, open: 0.9 }; }
  return { rpm: 0, vol: 0, open: 1 };
}
{
  let ph = 0, lpL = 0, e = engineAt(0), sm = { rpm: e.rpm, vol: e.vol, open: e.open };
  for (let i = 0; i < N; i++) {
    const t = i / SR;
    if (i % 32 === 0) { e = engineAt(t); }
    const sp = speedAt(Math.min(DURATION - 1e-4, t));
    const slow = sp < 0.95 ? Math.sqrt(Math.max(0.05, sp)) : 1;
    const k = 0.0025;
    sm.rpm += (e.rpm * slow - sm.rpm) * 0.0016; sm.vol += ((sp === 0 ? 0.05 : e.vol) - sm.vol) * k; sm.open += (e.open - sm.open) * k;
    const f = (sm.rpm / 60) * 3;                         // a V6 fires three times a turn
    ph += f / SR; ph -= Math.floor(ph);
    let x = 2 * ph - 1 + 0.6 * Math.sin(Math.PI * 4 * ph) + 0.5 * (((ph * 0.5) % 1) < 0.25 ? 1 : -1) + 0.25 * rnd();
    x = Math.tanh(x * 1.6);
    lpL += (0.05 + 0.6 * sm.open) * (x - lpL);
    add(i, lpL * 0.32 * sm.vol, 0);
  }
}
// launch: tyres spinning up, the bang of the clutch, the crowd
thud(0, 1.1); screech(0, 1.4, 0.32); crowd(0, 3.0, 0.12);
for (const x of [0.62, 1.3, 2.05]) pop(x, 0.8);
whoosh(B(2) - 0.15, 0.6, 0.35, -0.3);
// engine section: the skin goes see-through, a turbo whistle, an electric whine from the battery
for (const b of [8, 40, 72]) thud(B(b), 1);
whoosh(B(8), 0.5, 0.25);
tone(B(12), B(14) - B(12), (x) => 2600 + 1800 * (x / (B(14) - B(12))), { vol: 0.05, attack: 0.08, release: 0.1 });
tone(B(14), B(16) - B(14), (x) => 700 + 1100 * (x / (B(16) - B(14))), { wave: 'square', duty: 0.3, vol: 0.035, attack: 0.05, release: 0.1, vib: 0.01 });
// gears: every shift is a pop and a click
for (const t of SHIFTS) { pop(t, 1); noise(t - 0.02, 0.02, { vol: 0.3, decay: 0.005, hp: 0.6 }); }
whoosh(B(26), B(28) - B(26), 0.5);
// downforce: wind building, then the world turns over with a deep boom
noise(B(28), B(40) - B(28), { vol: 0.12, lp: 0.08, hp: 0.01, env: (x) => 0.5 + 0.5 * (x / (B(40) - B(28))) });
noise(B(38), B(40) - B(38), { vol: 0.35, lp: (x) => 0.02 + 0.3 * (x / (B(40) - B(38))), env: 'swell' });
thud(B(40), 1.4); tone(B(40), 1.2, (x) => 36 + 20 * Math.exp(-x / 0.3), { vol: 0.5, decay: 0.5 });
// braking: downshift pops, a roar of brakes, the 5 g thump
whoosh(B(44), 0.7, 0.3);
for (let k = 0; k < 4; k++) pop(BRAKE.t0 + 0.15 + k * 0.32, 0.7);
noise(B(46), B(51) - B(46), { vol: 0.16, lp: 0.05, env: (x) => Math.sin(Math.PI * x / (B(51) - B(46))) });
thud(B(49), 1.1);
// the pit stop
screech(B(55.3), 0.3, 0.15);
tone(B(56), 0.4, (x) => 900 * Math.pow(0.1, x / 0.4), { wave: 'saw', vol: 0.08, release: 0.04 });     // the freeze: a tape stop
air(B(58), 0.3, 0.35); clunk(B(58.1), 1); clunk(B(58.25), 0.8);                                       // jacks in, car up
for (const [b, p] of [[58.6, -0.5], [58.75, 0.5], [59, -0.3], [59.1, 0.3]]) gun(B(b), 0.26, 0.6, p);    // all four wheel guns loosen
for (const b of [62, 64, 66, 68]) { gun(B(b), 0.32, 1.1, 0); thud(B(b), 0.6); }                        // each wheel gun on its beat
clunk(B(69.3), 0.9); air(B(69.3), 0.25, 0.25);                                                       // jacks down
tone(TIMER.t1, 0.12, 1568, { wave: 'square', duty: 0.5, vol: 0.07, decay: 0.06 }); tone(TIMER.t1 + 0.13, 0.2, 2093, { wave: 'square', duty: 0.5, vol: 0.07, decay: 0.1 });
screech(B(70.6), 0.5, 0.2);
// flat out past the camera, crowd
whoosh(B(72) + 0.25, 0.7, 0.7); crowd(B(72), B(74) - B(72), 0.16);
// every cut gets a short rush of air
SHOTS.forEach((sh) => { if (sh.t0 > 0) whoosh(sh.t0 - 0.12, 0.22, 0.22, sh.b0 % 4 ? 0.3 : -0.3); });
// words: a soft swish for every stamp, a tick for every label
CUES.stamps.forEach((t) => whoosh(t - 0.04, 0.16, 0.18));
CUES.labels.forEach((t) => tone(t, 0.04, 2400, { wave: 'square', duty: 0.25, vol: 0.04, decay: 0.02 }));
OUT = MUSIC;

// ---- mix ----
const env = new Float32Array(N);
{ let e = 0; for (let i = 0; i < N * 2; i++) { const k = i % N; e = Math.max(Math.abs(KICK[0][k]), e * 0.99965); if (i >= N) env[k] = Math.min(1, e * 2.0); } }
const openAt = (t) => { for (const [a, b] of CUES.muffle) { if (t >= a - 0.25 && t < a) return 1 - 0.93 * ((t - (a - 0.25)) / 0.25); if (t >= a && t < b - 0.02) return 0.07; } return 1; };
const mixTo = (kind) => {
  const L = new Float32Array(N), R = new Float32Array(N);
  let a0 = 0, a1 = 0;
  for (let i = 0; i < N; i++) {
    let l = SFX[0][i], r = SFX[1][i];
    if (kind === 'music') {
      const duck = 1 - 0.6 * env[i], k = Math.min(1, openAt(i / SR) ** 1.5 + 0.03);
      const ml = MUSIC[0][i] * duck + KICK[0][i], mr = MUSIC[1][i] * duck + KICK[1][i];
      a0 += k * (ml - a0); a1 += k * (mr - a1);
      l = l * 0.6 * (1 - 0.3 * env[i]) + a0; r = r * 0.6 * (1 - 0.3 * env[i]) + a1;
    } else if (kind === 'click') { l = l * 0.6 + CLICK[0][i]; r = r * 0.6 + CLICK[1][i]; }
    L[i] = l; R[i] = r;
  }
  return [L, R];
};

// a gentle low-pass at 15 kHz (windowed-sinc filter). The limiter squares waves off, and squared-off
// waves overshoot when the video's sound encoder rounds them again; smoothing first avoids that.
const TAPS = 63, FC = 15000 / SR, KERNEL = Array.from({ length: TAPS }, (_, i) => { const x = i - (TAPS - 1) / 2; const s = x === 0 ? 2 * FC : Math.sin(2 * Math.PI * FC * x) / (Math.PI * x); return s * (0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (TAPS - 1))); });
const KSUM = KERNEL.reduce((p, c) => p + c, 0);
function smoothTop(x) {
  const y = new Float32Array(N), h = (TAPS - 1) / 2;
  for (let i = 0; i < N; i++) { let s = 0; for (let k = 0; k < TAPS; k++) s += KERNEL[k] * x[(i + k - h + N) % N]; y[i] = s / KSUM; }
  return y;
}
function write(file, [L, R], gain, peakOut) {
  for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * gain); R[i] = Math.tanh(R[i] * gain); }
  L = smoothTop(L); R = smoothTop(R);
  let peak = 0;
  for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const norm = peakOut / peak;
  const buf = Buffer.alloc(44 + N * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(L[i] * norm * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(R[i] * norm * 32767), 46 + i * 4); }
  const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../out', file);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, buf);
  console.log('wrote out/' + file, `(${DURATION} s)`);
}
write(`music${TAG}.wav`, mixTo('music'), Number(process.env.GAIN ?? 1.6), 0.76);
// the effects-only copy sits under the song in Instagram: about 8 dB quieter than before (the owner found it covered the music)
write(`sfx${TAG}.wav`, mixTo('sfx'), Number(process.env.SFX_GAIN ?? 1.8), Number(process.env.SFX_PEAK ?? 0.3));
write(`click${TAG}.wav`, mixTo('click'), 1.5, 0.74);
