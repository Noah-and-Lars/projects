// Makes the soundtrack from nothing but maths (no samples, no existing song): a heavy
// "drift phonk" beat - distorted sliding 808 bass, a cowbell riff, hard kick and clap, the
// whole mix pumping on every kick - plus the sound effects (jet roar, sonic boom, afterburner
// crackle, bay doors, the missile's whoosh, radar pings, the hit).
// It reads the same timeline as the picture, so every cut and hit lines up.
//   node tools/music.js   ->   out/music.wav  (music + effects)   and   out/sfx.wav  (effects only)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DURATION, BEAT, BAR, BARS, B, CUES, BIG, TAG } from '../src/timeline.js';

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

// ---- drums ----
function kick(t, vol = 1) {
  OUT = KICK;
  tone(t, 0.22, (x) => 48 + 200 * Math.exp(-x / 0.022), { vol: 0.62 * vol, decay: 0.12, release: 0.02, drive: 3.2 });
  noise(t, 0.014, { vol: 0.5 * vol, decay: 0.004 });
  OUT = MUSIC;
}
const clap = (t, vol = 0.3) => { for (const d of [0, 0.009, 0.019, 0.03]) noise(t + d, 0.11, { vol: vol * (d === 0.03 ? 1 : 0.7), decay: d === 0.03 ? 0.06 : 0.012, lp: 0.55, hp: 0.4, pan: d * 14 - 0.2 }); };
const snare = (t, vol = 0.3) => { noise(t, 0.16, { vol, decay: 0.05, lp: 0.8, hp: 0.3 }); tone(t, 0.06, (x) => 190 + 80 * Math.exp(-x / 0.02), { wave: 'tri', vol: vol * 0.6, decay: 0.03 }); };
const hat = (t, vol = 0.1, pan = 0.3, open = false) => noise(t, open ? 0.2 : 0.04, { vol, pan, decay: open ? 0.07 : 0.01, hp: 0.92 });
const crash = (t, vol = 0.3) => noise(t, 1.6, { vol, decay: 0.4, hp: 0.6 });
/** The cowbell: two detuned square waves through a hard clip, like the famous drum machine one. */
function cowbell(t, m, vol = 0.2, len = 0.16, pan = 0) {
  const f = midi(m);
  tone(t, len, f, { wave: 'square', vol: vol * 0.6, decay: len * 0.55, drive: 2, pan });
  tone(t, len, f * 1.482, { wave: 'square', vol: vol * 0.5, decay: len * 0.45, drive: 2, pan: -pan });
  noise(t, 0.008, { vol: vol * 0.5, decay: 0.003, hp: 0.7 });
}
/** 808 bass: a sine that slides between notes and is pushed hard into distortion. */
function bass(t, m, len, { from = null, vol = 0.8, slide = 0.07 } = {}) {
  const f1 = midi(m), f0 = from === null ? f1 : midi(from);
  const f = (x) => (x < slide ? f0 * Math.pow(f1 / f0, x / slide) : f1) * (1 + 0.6 * Math.exp(-x / 0.012));
  tone(t, len, f, { vol: vol * 0.36, decay: 0.55, release: 0.03, drive: 4.5, attack: 0.002 });
  // an octave and a fifth above, gritty: this is what small phone speakers actually play
  tone(t, len, (x) => f(x) * 2, { wave: 'saw', vol: vol * 0.24, decay: 0.32, release: 0.03, drive: 5, attack: 0.002 });
  tone(t, len, (x) => f(x) * 3, { vol: vol * 0.1, decay: 0.2, release: 0.03, drive: 5, attack: 0.002 });
}

// ---- the songs. All in F minor with a flat second (the dark "phrygian" sound), 16 steps a bar. ----
// Pick one with SONG=a|b|c|d (default a). They share the tempo, the drops and the sound effects,
// so every one of them fits the same picture.
//   a  drift phonk: cowbell riff, kick on every beat, sliding 808 bass (the first one made)
//   b  dark half-time phonk: slower, heavier drums, a low cowbell, long bass slides
//   c  rave: chord stabs, a hard kick with the bass bouncing between the beats
//   d  breakbeat: a broken drum pattern, a growling held bass, a fast arpeggio on top
//   e  smooth: far fewer notes. Long held melody notes, one long bass note a bar, plain steady drums,
//      gentle pumping, and none of the little servo blips in the effects
const SONG = (process.env.SONG ?? 'a').toLowerCase();
const F1 = 29;
/** A chord stab: three slightly detuned saw waves on each of three notes. */
function stab(t, m, vol = 0.2, len = 0.2, pan = 0) {
  for (const d of [0, 3, 7]) for (const k of [1, 1.007, 0.993]) tone(t, len, midi(m + d) * k, { wave: 'saw', vol: vol * 0.16, decay: len * 0.6, drive: 2.5, pan: pan * (k === 1 ? 0 : k > 1 ? 1 : -1) });
  tone(t, len, midi(m - 12), { wave: 'square', duty: 0.3, vol: vol * 0.2, decay: len * 0.5, pan });
}
/** A short bright pluck with one echo. */
function pluck(t, m, vol = 0.2, len = 0.1, pan = 0) {
  tone(t, len, midi(m), { wave: 'square', duty: 0.25, vol: vol * 0.6, decay: 0.07, pan });
  tone(t, len, midi(m) * 1.005, { wave: 'saw', vol: vol * 0.3, decay: 0.05, pan: -pan });
  tone(t + STEP * 1.5, len, midi(m), { wave: 'square', duty: 0.25, vol: vol * 0.18, decay: 0.06, pan: -pan });
}
/** A held, growling bass: two saw waves a hair apart, beating against each other. */
function reese(t, m, len, { from = null, vol = 0.8 } = {}) {
  const f1 = midi(m + 12), f0 = from === null ? f1 : midi(from + 12), f = (x) => (x < 0.06 ? f0 * Math.pow(f1 / f0, x / 0.06) : f1);
  tone(t, len, f, { wave: 'saw', vol: vol * 0.2, drive: 3, release: 0.03, pan: -0.3 });
  tone(t, len, (x) => f(x) * 1.012, { wave: 'saw', vol: vol * 0.2, drive: 3, release: 0.03, pan: 0.3 });
  tone(t, len, (x) => f(x) / 2, { vol: vol * 0.34, drive: 3, release: 0.03 });
}
/** A long, soft-edged held note for a slow melody. */
function pad(t, m, len, vol = 0.2, pan = 0) {
  tone(t, len, midi(m), { wave: 'tri', vol: vol * 0.7, attack: 0.02, release: 0.08, vib: 0.003, pan });
  tone(t, len, midi(m) * 1.004, { wave: 'saw', vol: vol * 0.22, attack: 0.03, release: 0.08, drive: 1.5, pan: -pan });
  tone(t, len, midi(m - 12), { wave: 'tri', vol: vol * 0.3, attack: 0.02, release: 0.08, pan: -pan });
}
const ARP = (notes) => Array.from({ length: 16 }, (_, s) => [s, notes[s % notes.length]]);
const SONGS = {
  a: {
    gain: 1.3, kick: [0, 4, 8, 12], clap: [4, 12], lead: 'cowbell', bassKind: '808',
    bass: [[[0, 0, 3], [3, 0, 2.6], [6, 0, 2], [8, 3, 3, 0], [11, 0, 2.6], [14, 1, 2, 0]], [[0, 0, 3], [3, 0, 3], [6, -2, 2], [8, 0, 3.6], [12, 3, 2, 0], [14, 5, 2, 3]]],
    riff: [
      [[0, 77], [2, 77], [3, 80], [5, 77], [6, 75], [8, 77], [10, 77], [11, 82], [13, 80], [14, 78], [15, 77]],
      [[0, 77], [2, 80], [3, 77], [5, 75], [6, 72], [8, 77], [10, 84], [11, 82], [13, 80], [14, 77], [15, 75]],
      [[0, 84], [1, 84], [3, 82], [4, 80], [6, 82], [8, 84], [9, 84], [11, 87], [12, 85], [14, 84], [15, 82]],
      [[0, 84], [1, 84], [3, 82], [4, 80], [6, 77], [8, 80], [9, 82], [11, 84], [12, 87], [14, 85], [15, 84]],
    ],
  },
  b: {
    gain: 1.55, kick: [0, 6, 10], clap: [8], lead: 'cowbell', bassKind: '808', hatRolls: true,
    bass: [[[0, 0, 6], [6, 0, 4], [10, 3, 4, 0], [14, 1, 2, 3]], [[0, 0, 6], [6, -2, 4, 0], [10, 0, 3, -2], [13, 5, 3, 0]]],
    riff: [
      [[0, 65], [3, 65], [6, 68], [8, 65], [11, 63], [14, 66]],
      [[0, 65], [3, 68], [6, 65], [8, 70], [11, 68], [14, 66]],
      [[0, 77], [3, 77], [6, 80], [8, 77], [10, 77], [11, 75], [14, 78]],
      [[0, 77], [3, 80], [6, 77], [8, 82], [10, 80], [11, 80], [14, 78], [15, 77]],
    ],
  },
  c: {
    gain: 1.6, kick: [0, 4, 8, 12], clap: [4, 12], lead: 'stab', bassKind: 'offbeat', kickVol: 1.15,
    bass: [[[2, 0, 1.6], [6, 0, 1.6], [10, 0, 1.6], [14, 3, 1.6]], [[2, 0, 1.6], [6, 0, 1.6], [10, -2, 1.6], [14, 1, 1.6]]],
    riff: [
      [[0, 65], [3, 65], [6, 65], [8, 68], [11, 68], [14, 63]],
      [[0, 65], [3, 65], [6, 65], [8, 70], [11, 68], [14, 66]],
      [[0, 65], [2, 65], [3, 65], [6, 68], [8, 72], [10, 72], [11, 70], [14, 68]],
      [[0, 65], [2, 65], [3, 65], [6, 70], [8, 73], [10, 72], [11, 70], [14, 66]],
    ],
  },
  d: {
    gain: 1.45, kick: [0, 7, 10], clap: [4, 12], lead: 'pluck', bassKind: 'reese', ghost: [9, 15],
    bass: [[[0, 0, 7], [7, 0, 3], [10, 3, 4, 0], [14, 1, 2, 3]], [[0, 0, 7], [7, -2, 3, 0], [10, 0, 4, -2], [14, 5, 2, 0]]],
    riff: [ARP([65, 68, 72, 77, 72, 68]), ARP([65, 68, 73, 77, 73, 68]), ARP([77, 80, 84, 89, 84, 80, 77, 72]), ARP([77, 80, 85, 89, 87, 84, 80, 78])],
  },
  e: {
    gain: 1.75, kick: [0, 8], clap: [4, 12], lead: 'pad', bassKind: '808', plainHats: true, duck: 0.35, calmFx: true,
    bass: [[[0, 0, 13], [14, 1, 2, 0]], [[0, 0, 8], [8, -2, 6, 0], [14, 3, 2, -2]]],
    riff: [
      [[0, 72, 7], [8, 68, 7]], [[0, 70, 7], [8, 66, 3.5], [12, 65, 3.5]],
      [[0, 77, 3.5], [4, 80, 3.5], [8, 84, 7]], [[0, 82, 7], [8, 78, 3.5], [12, 77, 3.5]],
    ],
  },
};
const S = SONGS[SONG] ?? SONGS.a;
const BASS = S.bass, RIFF = S.riff;
/**
 * One bar. o: kick (steps), clap, hats, bass (pattern index or null), riff (index or null),
 * big = the second, harder drop (riff doubled an octave down, louder bass), from/to = only play these steps
 */
function bar(b, o) {
  const t0 = b * BAR, from = o.from ?? 0, to = o.to ?? 16;
  const on = (s) => s >= from && s < to;
  for (let s = 0; s < 16; s++) {
    if (!on(s)) continue;
    const t = t0 + s * STEP;
    if ((o.kick ?? S.kick).includes(s)) kick(t, o.kickVol ?? S.kickVol ?? 1);
    if ((o.clap ?? S.clap).includes(s)) { clap(t, 0.5); snare(t, S.lead === 'pluck' ? 0.4 : 0.22); }
    if (S.ghost && S.ghost.includes(s) && !o.clap) snare(t, 0.12);                  // quiet in-between snare hits (breakbeat)
    if (o.hats !== false && S.plainHats) { if (s % 4 === 2) hat(t, 0.16, 0.3, true); else if (s % 4 === 0) hat(t, 0.07, -0.3); }
    else if (o.hats !== false) {
      if (s % 4 === 2) hat(t, 0.22, 0.35, true);
      else hat(t, s % 2 ? 0.07 : 0.12, s % 2 ? -0.4 : 0.3);
      if ((o.roll || (S.hatRolls && b % 2)) && s >= 12) { hat(t + STEP / 3, 0.07, -0.3); hat(t + (2 * STEP) / 3, 0.07, 0.3); }
    }
  }
  if (o.bass !== null && o.bass !== undefined) for (const [s, d, len, slideFrom] of BASS[o.bass]) if (on(s)) {
    const t = t0 + s * STEP, from = slideFrom === undefined ? null : F1 + slideFrom, vol = o.big ? 0.95 : 0.8;
    if (S.bassKind === 'reese') reese(t, F1 + d, len * STEP, { from, vol });
    else if (S.bassKind === 'offbeat') { tone(t, len * STEP, midi(F1 + d + 12), { wave: 'saw', vol: vol * 0.3, drive: 4, decay: 0.12, release: 0.02 }); tone(t, len * STEP, midi(F1 + d), { vol: vol * 0.4, drive: 3, decay: 0.14, release: 0.02 }); }
    else bass(t, F1 + d, len * STEP, { from, vol });
  }
  if (o.riff !== null && o.riff !== undefined) for (const [s, m, hold] of RIFF[o.riff]) if (on(s)) {
    const t = t0 + s * STEP, pan = s % 2 ? 0.25 : -0.25;
    if (S.lead === 'pad') { pad(t, m, Math.min(hold, to - s) * STEP * 0.95, o.big ? 0.34 : 0.3, pan); if (o.big) pad(t, m + 12, Math.min(hold, to - s) * STEP * 0.95, 0.1, -pan); continue; }
    if (S.lead === 'stab') { stab(t, m, o.big ? 0.36 : 0.3, 0.22, pan); if (o.big) stab(t, m + 12, 0.14, 0.18, -pan); }
    else if (S.lead === 'pluck') { pluck(t, m, o.big ? 0.3 : 0.26, 0.1, pan * 2); if (o.big && s % 4 === 0) stab(t, m - 12, 0.2, 0.3, 0); }
    else { cowbell(t, m, o.big ? 0.36 : 0.38, 0.17, pan); if (o.big) cowbell(t, m - 12, 0.22, 0.2, -pan * 1.6); }
  }
}
/** A riser: noise and a tone sweeping up, with a snare roll that gets faster. */
function riser(t0, dur, vol = 1) {
  OUT = RISE;
  noise(t0, dur, { vol: 0.5 * vol, hp: (t) => 0.05 + 0.7 * (t / dur) ** 2, lp: 0.9, env: (t) => (t / dur) ** 1.6 });
  tone(t0, dur, (x) => 160 * Math.pow(9, x / dur), { wave: 'saw', vol: (x) => 0.14 * vol * (x / dur), attack: 0.05, release: 0.01 });
  for (let x = 0; x < dur;) { snare(t0 + x, 0.1 + 0.3 * (x / dur) * vol); x += STEP * (x < dur * 0.5 ? 1 : x < dur * 0.8 ? 0.5 : 0.25); }
  OUT = MUSIC;
}

// what each of the 16 bars plays
bar(0, { bass: 0, riff: 0 }); bar(1, { bass: 1, riff: 1, roll: true });                       // hook: the drop is there from frame one
bar(2, { bass: 0, riff: 0 }); bar(3, { bass: 1, riff: 1, roll: true });                       // air in, squeeze, burn, blast
bar(4, { bass: null, riff: 0, kick: [0], clap: [], hats: false, to: 8 });                     // the engine slows down: the beat falls away...
riser(B(17), B(20) - B(17), 1);
bar(5, { bass: 0, riff: 2, big: true });                                                       // ...and the afterburner lights: first drop
bar(6, { bass: 1, riff: 1 }); bar(7, { bass: 0, riff: 0, roll: true });                       // controls
bar(8, { bass: 1, riff: 1, to: 8 });                                                           //   the roll, then down into slow motion
riser(B(34), B(36) - B(34), 0.7);
// bar 9: super slow motion. Almost nothing: one deep falling note per hit, a slow heartbeat
OUT = RISE;
tone(B(36), 1.5, (x) => 62 * Math.pow(0.55, x / 1.5), { vol: 0.3, decay: 0.9, drive: 4, release: 0.1 });
tone(B(36), 1.5, (x) => 186 * Math.pow(0.55, x / 1.5), { vol: 0.14, decay: 0.6, drive: 4, release: 0.1 });
tone(B(38), 0.8, (x) => 52 * Math.pow(0.7, x / 0.8), { vol: 0.24, decay: 0.5, drive: 4, release: 0.1 });
tone(B(38), 0.8, (x) => 156 * Math.pow(0.7, x / 0.8), { vol: 0.12, decay: 0.4, drive: 4, release: 0.1 });
// a thin, tense high note hangs over the slow motion
tone(B(36), B(40) - B(36), midi(89), { wave: 'tri', vol: (x) => 0.035 + 0.03 * (x / 1.6), attack: 0.3, release: 0.02, vib: 0.004, pan: 0.3 });
tone(B(36), B(40) - B(36), midi(90), { wave: 'tri', vol: (x) => 0.02 + 0.03 * (x / 1.6), attack: 0.3, release: 0.02, vib: 0.004, pan: -0.3 });
OUT = MUSIC;
for (const b of [37, 37.5, 39, 39.25]) { OUT = KICK; tone(B(b), 0.12, (x) => 40 + 60 * Math.exp(-x / 0.03), { vol: b % 1 ? 0.3 : 0.45, decay: 0.07, drive: 2 }); OUT = MUSIC; }
riser(B(38.5), B(40) - B(38.5), 1.25);
bar(10, { bass: 0, riff: 2, big: true }); bar(11, { bass: 1, riff: 3, big: true, roll: true });   // ignition: the big drop
bar(12, { bass: 0, riff: 2, big: true }); bar(13, { bass: 1, riff: 3, big: true, roll: true });
bar(14, { bass: 0, riff: 2, big: true, to: 8 });                                               // the drone, then time slows again
riser(B(58), B(60) - B(58), 1.1);
// bar 15: the hit, a held breath, then a fill that throws us back to the top
tone(B(60), 1.4, (x) => 70 * Math.pow(0.4, x / 1.4), { vol: 0.55, decay: 0.8, drive: 4.5, release: 0.1 });
tone(B(60), 1.4, (x) => 210 * Math.pow(0.4, x / 1.4), { vol: 0.15, decay: 0.5, drive: 4.5, release: 0.1 });
for (const s of [8, 10, 12, 13, 14, 15]) snare(B(60) + s * STEP, 0.14 + s * 0.016);
for (const s of [8, 11, 14]) kick(B(60) + s * STEP, 0.8);
noise(B(62), B(64) - B(62), { vol: 0.45, hp: 0.5, env: 'swell' });
// crashes on the drops and cymbal accents on section starts
OUT = MUSIC;
for (const b of [0, 8, 20, 24, 40, 48]) crash(B(b), b === 40 || b === 0 || b === 20 ? 0.4 : 0.22);
// every huge word lands with a low stab
if (!S.calmFx) CUES.stamps.forEach((t) => tone(t, 0.12, (x) => 110 + 160 * Math.exp(-x / 0.02), { wave: 'saw', vol: 0.13, decay: 0.06, drive: 3 }));

// ---- sound effects (their own bus, so they can also be saved without the music) ----
OUT = SFX;
/** A jet going past: a roar that swells and fades, its pitch dropping as it passes. peak = time of the pass. */
function jetPass(peak, vol = 1) {
  const t0 = peak - 0.8, dur = 2.2;
  const e = (t) => { const d = t - 0.8; return Math.exp(-Math.abs(d) / (d < 0 ? 0.22 : 0.5)); };
  noise(t0, dur, { vol: 0.75 * vol, lp: (t) => 0.02 + 0.2 * e(t), hp: 0.004, env: e, pan: -0.2 });
  noise(t0, dur, { vol: 0.3 * vol, lp: 0.9, hp: (t) => 0.25 + 0.3 * e(t), env: (t) => e(t) ** 2, pan: 0.3 });
  tone(t0, dur, (t) => 620 * Math.pow(0.42, Math.max(0, Math.min(1, (t - 0.6) / 0.5))), { wave: 'saw', vol: (t) => 0.05 * vol * e(t), release: 0.05, vib: 0.01 });
}
/** Sonic boom: two deep thumps close together, with a crack. */
function boom(t, vol = 1) {
  for (const d of [0, 0.085]) { tone(t + d, 0.3, (x) => 34 + 90 * Math.exp(-x / 0.03), { vol: 0.85 * vol, decay: 0.16, drive: 3, release: 0.05 }); noise(t + d, 0.05, { vol: 0.5 * vol, decay: 0.012, lp: 0.7 }); }
  noise(t, 1.2, { vol: 0.2 * vol, decay: 0.35, lp: 0.08 });
}
/** Afterburner: a low roar with a rapid, uneven crackle on top. */
function crackle(t0, dur, vol = 1) {
  noise(t0, dur, { vol: 0.9 * vol, lp: 0.06, env: (t) => Math.min(1, t / 0.03) * Math.min(1, (dur - t) / 0.2) });
  let g = 0, hold = 0;
  noise(t0, dur, { vol: 0.6 * vol, lp: 0.5, hp: 0.08, pan: 0.2, env: (t) => { if (--hold <= 0) { g = Math.abs(rnd()) ** 2; hold = 180 + Math.floor(Math.abs(rnd()) * 500); } return g * Math.min(1, t / 0.02) * Math.min(1, (dur - t) / 0.15); } });
}
/** Whoosh: air rushing past, rising then falling. */
const whoosh = (t, dur, vol = 0.3, pan = 0) => noise(t, dur, { vol, pan, lp: (x) => 0.05 + 0.5 * Math.sin((Math.PI * x) / dur) ** 2, hp: 0.05, env: (x) => Math.sin((Math.PI * x) / dur) ** 1.5 });
/** Time slowing down: everything winds down like a tape stopping. */
const tapeStop = (t, dur = 0.45) => { tone(t, dur, (x) => 900 * Math.pow(0.07, x / dur), { wave: 'saw', vol: 0.1, release: 0.04, drive: 2 }); tone(t, dur, (x) => 180 * Math.pow(0.2, x / dur), { vol: 0.25, release: 0.04, drive: 2 }); };

jetPass(0, 1);                                            // it starts before the loop point: the approach is heard at the very end
boom(CUES.sonicBoom, 1);
whoosh(B(2) - 0.12, 0.4, 0.22, -0.4); whoosh(B(4) - 0.12, 0.4, 0.22, 0.4);
// diving into the nozzle: a roar that swallows everything
noise(CUES.punchIn, 0.8, { vol: 0.55, lp: (t) => 0.03 + 0.4 * (t / 0.8) ** 2, env: 'swell' });
// engine stages: a breath of air, a rising whine, a soft "whump" of flame, a blast
whoosh(B(8), 0.5, 0.3); tone(B(10), 0.7, (x) => 500 * Math.pow(2.6, x / 0.7), { wave: 'saw', vol: 0.05, attack: 0.05, release: 0.05, vib: 0.01, pan: 0.3 });
noise(B(12), 0.6, { vol: 0.4, lp: 0.1, decay: 0.2 }); noise(B(14), 0.8, { vol: 0.45, lp: (t) => 0.3 - 0.25 * t, decay: 0.3, hp: 0.01 });
tapeStop(B(17));
// fuel spraying in slow motion: a hiss; then the light-up
noise(B(18), 0.8, { vol: 0.12, hp: 0.85, env: (t) => Math.min(1, t / 0.1) * Math.min(1, (0.8 - t) / 0.05) });
boom(CUES.afterburner, 0.9);
crackle(CUES.crackle[0], CUES.crackle[1] - CUES.crackle[0], 1);
if (!S.calmFx) for (const b of [22, 22.5, 23, 23.5]) tone(B(b), 0.1, (x) => 300 + 500 * Math.exp(-x / 0.03), { wave: 'saw', vol: 0.06, decay: 0.05, pan: b % 1 ? 0.5 : -0.5 });   // nozzle servos
// cockpit: switch clicks, a tone as the screens come up; control surfaces: quick servo zips
for (const b of [24, 25, 26]) noise(B(b), 0.03, { vol: 0.3, decay: 0.006, hp: 0.6 });
tone(B(27), 0.25, midi(96), { wave: 'square', duty: 0.25, vol: 0.05, decay: 0.12 });
if (!S.calmFx) for (let b = 28; b < 32; b += 0.5) tone(B(b), 0.09, (x) => 400 + 700 * Math.exp(-x / 0.025), { wave: 'saw', vol: 0.055, decay: 0.045, pan: (b * 2) % 2 ? 0.5 : -0.5 });
whoosh(B(32), 0.8, 0.4); jetPass(B(33), 0.35);
tapeStop(B(34), 0.6);
// bay doors: a heavy metal clunk; the launcher: a burst of compressed air and a thud
const clunk = (t, vol = 1) => { noise(t, 0.08, { vol: 0.6 * vol, decay: 0.02, lp: 0.6, hp: 0.1 }); tone(t, 0.3, (x) => 60 + 70 * Math.exp(-x / 0.03), { vol: 0.7 * vol, decay: 0.12, drive: 3 }); tone(t, 0.4, 311, { wave: 'tri', vol: 0.07 * vol, decay: 0.15 }); tone(t, 0.4, 466, { wave: 'tri', vol: 0.05 * vol, decay: 0.1 }); };
clunk(CUES.doors, 0.75); clunk(CUES.doors + 0.12, 0.4);
noise(CUES.eject, 0.5, { vol: 0.5, hp: 0.6, decay: 0.12 }); clunk(CUES.eject, 0.55);
// ignition and the rocket: a crack, then a long tearing roar that fades as we ride it
boom(CUES.ignite, 1);
noise(CUES.ignite, 1.6, { vol: 0.6, lp: (t) => 0.5 - 0.25 * Math.min(1, t), hp: 0.03, env: (t) => Math.min(1, t / 0.01) * Math.exp(-t / 0.7) });
{ let g = 1, hold = 0; const d = CUES.rocket[1] - CUES.rocket[0]; noise(CUES.rocket[0], d, { vol: 0.5, lp: 0.2, hp: 0.02, pan: -0.1, env: (t) => { if (--hold <= 0) { g = 0.55 + 0.45 * Math.abs(rnd()); hold = 300; } return g * Math.min(1, t / 0.05) * Math.min(1, (d - t) / 0.3); } }); }
tapeStop(CUES.freeze, 0.2);
if (!S.calmFx) for (let b = 42.2; b < 44; b += 0.3) tone(B(b), 0.05, midi(88 + Math.round((b - 42.2) / 0.3) * 2), { wave: 'square', duty: 0.25, vol: 0.06, decay: 0.03 });   // labels ticking in
// radar: pings going out, an answer coming back, then the steady tone of a lock
for (let t = CUES.radar[0]; t < CUES.radar[1] - 0.05; t += 0.2) { tone(t, 0.05, 2100, { vol: 0.07, decay: 0.03, pan: -0.4 }); if (t > B(46.6)) tone(t + 0.1, 0.05, 1580, { vol: 0.05, decay: 0.03, pan: 0.5 }); }
if (!S.calmFx) for (const b of [48, 48.5, 49, 49.5]) tone(B(b), 0.08, (x) => 500 + 800 * Math.exp(-x / 0.02), { wave: 'saw', vol: 0.05, decay: 0.04, pan: b % 1 ? 0.5 : -0.5 });
whoosh(B(50), 0.8, 0.4, 0.3); whoosh(B(54), 0.8, 0.4, -0.3);
for (let t = B(56); t < CUES.lock; t += 0.2) tone(t, 0.07, 1400, { wave: 'square', duty: 0.5, vol: 0.05, decay: 0.05 });
tone(CUES.lock, B(60) - CUES.lock, 1400, { wave: 'square', vol: 0.05, attack: 0.005, release: 0.01 });
tapeStop(B(58), 0.6);
// the hit: a huge deep boom and a long rumble
boom(CUES.impact, 1.2);
noise(CUES.impact, 2.0, { vol: 0.8, lp: (t) => 0.4 * Math.exp(-t / 0.3) + 0.03, env: (t) => Math.min(1, t / 0.005) * Math.exp(-t / 0.55) });
noise(CUES.impact, 0.8, { vol: 0.35, hp: 0.5, decay: 0.2 });

// ---- mix: the music ducks under every kick ("pumping"), slow motion muffles it, then a limiter ----
const env = new Float32Array(N);                      // how hard the kick is hitting right now
{ let e = 0; for (let i = 0; i < N * 2; i++) { const k = i % N; e = Math.max(Math.abs(KICK[0][k]), e * 0.99965); if (i >= N) env[k] = Math.min(1, e * 2.0); } }
// slow motion: the music goes dull, as if heard through a wall. cut[i] = how open the filter is
const openAt = (t) => { for (const [a, b] of CUES.muffle) { if (t >= a - 0.25 && t < a) return 1 - 0.93 * ((t - (a - 0.25)) / 0.25); if (t >= a && t < b - 0.02) return 0.07; } return 1; };
const mixTo = (withMusic) => {
  const L = new Float32Array(N), R = new Float32Array(N);
  let a0 = 0, a1 = 0;
  for (let i = 0; i < N; i++) {
    let l = SFX[0][i] * 0.9, r = SFX[1][i] * 0.9;
    if (withMusic) {
      const duck = 1 - (S.duck ?? 0.72) * env[i];
      const k = Math.min(1, openAt(i / SR) ** 1.5 + 0.03);
      const ml = MUSIC[0][i] * duck + KICK[0][i], mr = MUSIC[1][i] * duck + KICK[1][i];
      a0 += k * (ml - a0); a1 += k * (mr - a1);
      l = l * (1 - 0.3 * env[i]) + a0 + RISE[0][i] * duck; r = r * (1 - 0.3 * env[i]) + a1 + RISE[1][i] * duck;
    }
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
// GAIN pushes the mix into the limiter (louder and crunchier); PEAK leaves headroom for the video's sound encoder
write(SONG === 'a' ? `music${TAG}.wav` : `music-${SONG}${TAG}.wav`, mixTo(true), Number(process.env.GAIN ?? S.gain), Number(process.env.PEAK ?? 0.76));
// the effects-only copy is pushed harder into the limiter, so the quiet effects are not lost between the booms
if (SONG === 'a' || S.calmFx) write(SONG === 'a' ? `sfx${TAG}.wav` : `sfx-${SONG}${TAG}.wav`, mixTo(false), Number(process.env.SFX_GAIN ?? 2.0), Number(process.env.SFX_PEAK ?? 0.74));
