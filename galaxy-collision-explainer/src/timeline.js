// Single source of truth for the whole video: timing, text and cues.
// Picture (shots.js, hud.js) and sound (tools/music.js) both read from here.
//
// 96 BPM, 30 fps  ->  one beat = 0.625 s, one bar = 2.5 s. 25 s = 10 bars.
// Big, slow and spacious; the music builds through chapter 3 towards the reveal.

export const FPS = 30;
export const BPM = 96;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const DURATION = 25;
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

// ---- Scene times (seconds) ----
export const T = {
  hook: 0,        // Andromeda fills the night sky over the hills, already growing. Title + hook line (no time given!)
  ch1: 2.5,       // 1 HOW FAR, HOW FAST: speed counter, the camera pulls out from the Milky Way to show both
  wide: 5.0,      //   both galaxies in one picture: the 2.5 million light-year ruler
  ch2: 7.5,       // 2 THE CRASH: fast forward (time hidden), they pass through each other, tidal tails
  stars: 11.25,   //   two stars glide past each other: the gap counter
  ch3: 13.75,     // 3 YOUR NIGHT SKY: the sky over the same hills, changing (years hidden as ???)
  reveal: 18.75,  // THE REVEAL: the year counter spins up ...
  answer: 20.0,   //   ... IN ABOUT 4.5 BILLION YEARS
  never: 21.25,   //   ... OR MAYBE NEVER (50/50, 2025 study)
  prompt: 22.5,   // WOULD YOU WANT TO SEE IT?
  again: 24.4,    //   back to the opening (the loop)
  end: 25,
};

export const clamp01 = (u) => Math.min(1, Math.max(0, u));
export const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
export const ramp = (t, a, b) => clamp01((t - a) / (b - a));

// ---- The facts (see the README for sources; re-check on posting day) ----
export const FACTS_ = {
  distanceLy: 2_500_000,      // about 2.5 million light-years
  speedKmH: 400_000,          // about 110 km/s (NASA: ~250,000 mph) = ~400,000 km/h
  oldAnswerYears: 4_500_000_000,
};

// ---- Title (hook): on screen inside the first second. It never says WHEN. ----
export const TITLE = {
  lines: [
    { t: 0.07, text: 'THE MILKY WAY', kind: 'plain' },
    { t: 0.3, text: 'IS GOING TO', kind: 'plain' },
    { t: 0.45, text: 'CRASH', kind: 'plate' },
    { t: 0.62, text: "IT'S ALREADY ON ITS WAY", kind: 'hook' },
  ],
  out: 2.3,
};

export const BANNERS = [
  { t0: T.ch1, t1: T.ch2, num: 1, text: 'HOW FAR, HOW FAST?' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'THE CRASH' },
  { t0: T.ch3, t1: T.reveal, num: 3, text: 'YOUR NIGHT SKY' },
];

// ---- The tracker along the bottom ----
export const CHAIN = [
  { t: 6.4, name: 'FAR' },
  { t: 12.9, name: 'CRASH' },
  { t: 18.2, name: 'SKY' },
  { t: T.answer, name: 'WHEN?' },
];
export const CHAIN_OUT = T.prompt;

// ---- Flash and zoom punches: [time, strength 0..1]. 0.8 and up also flashes ----
export const HITS = [
  [0.07, 0.4], [0.45, 0.7],
  [T.ch1, 0.8], [T.ch2, 0.8], [T.ch3, 0.8], [T.answer, 0.6], [T.never, 0.85], [T.prompt, 0.6],
];

// ---- The comment prompt, with a drawn arrow pointing down ----
export const PROMPT = { t0: T.prompt, t1: T.again, lines: ['WOULD YOU WANT', 'TO SEE IT?'] };

export const CUES = {
  chapters: BANNERS.map((b) => b.t0),
  titleWords: TITLE.lines.map((l) => l.t),
  ticks: CHAIN.map((c) => c.t),
};
