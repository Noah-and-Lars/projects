// Single source of truth for the whole video: timing, text and cues.
// Picture (shots.js, hud.js) and sound (tools/music.js) both read from here.
//
// 115.2 BPM, 30 fps -> one bar = 2.083 s, and 25 s is exactly 12 bars, so the music loops with the picture.

export const FPS = 30;
export const BPM = 115.2;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const DURATION = 25;
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;
const bar = (n) => +(n * BAR).toFixed(4);

// ---- Scene times (seconds) ----
export const T = {
  hook: 0,          // the pair bursts apart and streaks across the galaxy (already moving at frame 0)
  ch1: bar(1),      // 1 A LINKED PAIR: two photons; neither has a set polarisation until one is measured
  ch2: bar(4),      // 2 MEASURE ONE: on Earth (vertical) -> the far one is instantly the opposite (horizontal)
  ch3: bar(7),      // 3 FASTER THAN LIGHT? NO: each list looks random until they are compared
  end: bar(10),     // PROVEN. NOBEL PRIZE 2022. STILL NO ONE KNOWS WHY. -> the question
  loop: DURATION,
};

export const clamp01 = (u) => Math.min(1, Math.max(0, u));
export const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
export const ramp = (t, a, b) => clamp01((t - a) / (b - a));

// ---- Title (hook): on screen inside the first second. The words were chosen by the person: keep them. ----
export const TITLE = {
  lines: [
    { t: 0.07, text: 'OPPOSITE ENDS', kind: 'plain' },
    { t: 0.07, text: 'OF THE UNIVERSE', kind: 'plate' },
    { t: 0.6, text: 'THEY STILL KNOW', kind: 'hook' },
    { t: 1.2, text: 'NO ONE HAS WORKED OUT WHY', kind: 'sub' },
  ],
  out: T.ch1 - 0.2,
};

export const BANNERS = [
  { t0: T.ch1, t1: T.ch2, num: 1, text: 'A LINKED PAIR' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'MEASURE ONE' },
  { t0: T.ch3, t1: T.end, num: 3, text: 'FASTER THAN LIGHT?' },
];
