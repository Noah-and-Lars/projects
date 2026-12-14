// Single source of truth for the whole video: timing, text and cues.
// Picture (shots.js, hud.js) and sound (tools/music.js) both read from here.
//
// 115.2 BPM, 30 fps -> one beat = 0.521 s, one bar = 2.083 s, and 25 s is exactly 12 bars,
// so the music loops with the picture.

export const FPS = 30;
export const BPM = 115.2;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const DURATION = 25;
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;
const at = (bars, beats = 0) => +((bars * 4 + beats) * BEAT).toFixed(4);

// ---- Scene times (seconds) ----
export const T = {
  hook: 0,              // the pair bursts apart and streaks across the galaxy (already moving at frame 0)
  ch1: at(1),           // 1 A LINKED PAIR: two photons; neither has a set direction until one is measured
  linked: at(1, 3),     //   tracker: LINKED
  unset: at(2, 2),      //   the "?" on both arrows
  ch2: at(4),           // 2 MEASURE ONE: split screen, Earth on the left, light-years away on the right
  measure: at(4, 3),    //   the Earth photon reaches its filter: vertical, it gets through. The far one is horizontal at that instant
  check: at(5, 3),      //   the far photon reaches its own filter: horizontal, blocked. Opposite, as promised
  ch3: at(7),           // 3 FASTER THAN LIGHT? the question
  no: at(7, 3),         //   NO.
  lists: at(8),         //   two lists of results: each looks random
  compare: at(9),       //   compared: always opposite
  end: at(10),          // PROVEN. NOBEL PRIZE 2022. STILL NO ONE KNOWS WHY.
  prompt: at(11),       // WHY DO YOU THINK THIS HAPPENS?
  rejoin: at(11, 3.1),  //   the two photons rush back together: the loop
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
    { t: 1.2, text: ['NO ONE HAS', 'WORKED OUT WHY'], kind: 'sub' },
  ],
  out: T.ch1 - 0.2,
};

export const BANNERS = [
  { t0: T.ch1, t1: T.ch2, num: 1, text: 'A LINKED PAIR' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'MEASURE ONE' },
  { t0: T.ch3, t1: T.end, num: 3, text: 'FASTER THAN LIGHT?' },
];

// ---- The tracker along the bottom ----
export const CHAIN = [
  { t: T.linked, name: 'LINKED' },
  { t: T.measure, name: 'MEASURE' },
  { t: T.check + 0.1, name: 'OPPOSITE' },
  { t: T.no, name: 'NO SIGNAL', state: 'no' },
];
export const CHAIN_OUT = T.end;

// ---- Labels with a leader line. anchor = a named point (see shots.js); at = where the plate sits.
// Keep x + width under 950 and the plates above y = 1380 (the tracker) ----
export const LABELS = [
  { t0: at(1, 1), t1: T.ch2, text: 'PHOTON', anchor: 'a', at: [500, 1100], tab: 'cool' },
  { t0: at(1, 1.5), t1: T.ch2, text: 'PHOTON', anchor: 'b', at: [80, 380], tab: 'warm' },
];

// ---- Name tags on the two halves of the split screen (chapter 2) ----
export const TAGS = [
  { t0: T.ch2 + 0.15, t1: T.ch3, text: 'ON EARTH', at: [36, 310], col: 'cool' },
  { t0: T.ch2 + 0.35, t1: T.ch3, text: 'LIGHT-YEARS AWAY', at: [566, 310], col: 'warm', small: true },
];

// ---- Fact boxes ----
export const FACTS = [
  { t0: at(1, 2.2), t1: T.unset - 0.05, lines: ['MADE TOGETHER,', 'SO THEY ARE LINKED'] },
  { t0: T.unset + 0.3, t1: T.ch2 - 0.05, lines: ['NEITHER HAS A DIRECTION', 'UNTIL ONE IS MEASURED'] },
  { t0: T.check + 0.5, t1: T.ch3 - 0.05, lines: ['ALWAYS OPPOSITE,', 'HOWEVER FAR APART'] },
  { t0: at(9, 2.6), t1: T.end - 0.05, lines: ['COMPARING NEEDS A NORMAL', 'SIGNAL: NOT FASTER THAN LIGHT'] },
];

// ---- Stamped words ----
export const POPS = [
  { t: T.unset, dur: 1.4, text: '?', anchor: 'a', off: [110, -200], style: 'cool', big: true },
  { t: T.unset + 0.12, dur: 1.3, text: '?', anchor: 'b', off: [-260, -60], style: 'warm', big: true },
  { t: T.measure, dur: 1.5, text: 'VERTICAL', at: [40, 1230], style: 'green', small: true },
  { t: T.measure + 0.05, dur: 1.45, text: 'HORIZONTAL', at: [566, 1230], style: 'orange', small: true },
  { t: T.check, dur: 1.4, text: 'BLOCKED', at: [590, 420], style: 'orange', small: true },
  { t: T.no, dur: at(0, 1.9), text: 'NO.', at: [250, 960], style: 'orange', big: true },
];
// the stamp across the split screen at the moment of measuring
export const INSTANT = { t0: T.measure + 0.08, t1: T.check - 0.2, text: 'INSTANTLY' };

// ---- Chapter 3: the question, then the two lists of results ----
export const QUESTION = { t0: T.ch3 + 0.25, t1: T.lists - 0.05, lines: ['SO CAN EARTH SEND', 'A MESSAGE FASTER', 'THAN LIGHT?'] };
// V = vertical (gets through), H = horizontal (blocked). Earth's list looks random; the far list is always the opposite
export const RESULTS = { t0: T.lists, t1: T.end - 0.05, earth: 'VHHVHVVH', compare: T.compare };

// ---- The ending: three lines that stack up, then the question ----
export const ENDING = {
  lines: [
    { t: T.end + 0.12, text: 'PROVEN.', kind: 'plain' },
    { t: at(10, 1.2), text: 'NOBEL PRIZE 2022', kind: 'plate' },
    { t: at(10, 2.4), text: ['STILL NO ONE', 'KNOWS WHY.'], kind: 'hook' },
  ],
  out: T.prompt - 0.15,
};
export const PROMPT = { t0: T.prompt, t1: T.rejoin, lines: ['WHY DO YOU THINK', 'THIS HAPPENS?'] };

// ---- Flash and speed-line punches: [time, strength 0..1]. 0.8 and up also flashes (a soft one) ----
export const HITS = [
  [T.ch1, 0.8], [T.ch2, 0.8], [T.measure, 0.65], [T.check, 0.6], [T.ch3, 0.8], [T.no, 0.7], [T.compare, 0.6], [T.end, 0.8],
];

// ---- Cues shared with the soundtrack ----
export const CUES = {
  chapters: BANNERS.map((b) => b.t0),
  labels: [...LABELS.map((l) => l.t0), ...TAGS.map((l) => l.t0)],
  facts: FACTS.map((f) => f.t0),
  titleWords: [0.07, 0.6, 1.2],
  endWords: ENDING.lines.map((l) => l.t),
  ticks: CHAIN.map((c) => c.t),
  measure: T.measure, check: T.check, no: T.no, compare: T.compare,
  results: [...[...RESULTS.earth].map((_, i) => T.lists + 0.25 + i * 0.13), ...[...RESULTS.earth].map((_, i) => T.lists + 1.0 + i * 0.13)],
  question: QUESTION.t0, prompt: PROMPT.t0, rejoin: T.rejoin, end: T.end,
};
