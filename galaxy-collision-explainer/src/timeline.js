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
  ch1: 2.5,       // 1 HOW FAR, HOW FAST: speed counter, the camera pulls out from the Milky Way ...
  wide: 5.0,      //   ... both galaxies in one picture: names and the 2.5 million light-year ruler
  ch2: 7.5,       // 2 THE CRASH: fast forward (time hidden): the simulation
  pass: 8.6,      //   the first pass
  tails: 9.4,     //   stars flung out in tidal tails
  merged: 10.4,   //   one giant galaxy
  stars: 11.25,   //   two stars glide past each other: the gap counter
  none: 12.5,     //   ALMOST NONE COLLIDE
  ch3: 13.75,     // 3 YOUR NIGHT SKY: the same hills, the sky changing (years hidden as ???)
  sky2: 15.0,     //   Andromeda huge
  sky3: 16.25,    //   the crash: the sky ablaze
  sky4: 17.5,     //   much later: one giant glow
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
    { t: 0.07, text: 'A GIANT GALAXY', kind: 'plain' },
    { t: 0.3, text: 'IS HEADING FOR', kind: 'plain' },
    { t: 0.45, text: 'US', kind: 'plate' },
    { t: 0.62, text: 'WILL IT HIT?', kind: 'hook' },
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
  { t: T.merged + 0.3, name: 'CRASH' },
  { t: 18.2, name: 'SKY' },
  { t: T.answer, name: 'WHEN?' },
];
export const CHAIN_OUT = T.prompt;

// ---- Flash and zoom punches: [time, strength 0..1]. 0.8 and up also flashes (never more than 3 a second) ----
export const HITS = [
  [0.07, 0.4], [0.45, 0.7],
  [T.ch1, 0.8], [T.ch2, 0.8], [T.stars, 0.6], [T.none, 0.6], [T.ch3, 0.8], [T.sky2, 0.6], [T.sky3, 0.6], [T.sky4, 0.6],
  [T.reveal, 0.6], [T.answer, 0.8], [T.never, 0.85], [T.prompt, 0.6],
];

// ---- Labels on things. anchor = a named point (see shots.js); at = where the plate sits.
// Keep x + width under 950 and the plates above y = 1380 (the tracker) ----
export const LABELS = [
  { t0: 2.75, t1: 3.9, text: 'YOU ARE HERE', anchor: 'sun', at: [500, 1240], tab: 'yellow', bracket: 18 },
  { t0: 4.0, t1: T.ch2 - 0.1, text: 'MILKY WAY', anchor: 'mw', at: [600, 1300], tab: 'cyan', bracket: 40 },
  { t0: 4.4, t1: T.ch2 - 0.1, text: 'ANDROMEDA', anchor: 'm31', at: [600, 500], tab: 'yellow', bracket: 52 },
  { t0: T.ch2 + 0.15, t1: T.pass, text: 'MILKY WAY', anchor: 'mw', at: [600, 480], tab: 'cyan' },
  { t0: T.ch2 + 0.3, t1: T.pass, text: 'ANDROMEDA', anchor: 'm31', at: [600, 1270], tab: 'yellow' },
  { t0: T.merged, t1: T.stars, text: 'ONE GIANT GALAXY', anchor: 'mid', at: [250, 1180], tab: 'yellow', bracket: 120 },
  { t0: T.ch3 + 0.25, t1: T.sky2, text: 'ANDROMEDA TODAY', anchor: 'skyM31', at: [380, 560], tab: 'yellow', bracket: 26 },
];

// ---- Fact boxes ----
export const FACTS = [
  { t0: T.tails, t1: T.merged - 0.05, lines: ['STARS GET FLUNG OUT', 'IN LONG TAILS'] },
  { t0: T.stars + 0.3, t1: T.ch3 - 0.05, lines: ['STARS ARE SO FAR APART', 'THEY ALMOST NEVER HIT'] },
  { t0: T.sky3 + 0.1, t1: T.sky4 - 0.05, lines: ['NEW STARS LIGHT UP', 'THE WHOLE SKY'] },
  { t0: T.never + 0.35, t1: T.prompt - 0.05, lines: ['CHANCE IT HITS WITHIN', '10 BILLION YEARS:', '2025 STUDY: 50/50', '2026 STUDIES: ABOUT 90%'] },
];

// ---- Stamped words ----
export const POPS = [
  { t: T.pass, dur: 0.8, text: 'CRASH!', at: [110, 1150], style: 'red', big: true },
  { t: T.none, dur: 1.15, text: 'ALMOST NONE COLLIDE', at: [60, 1240], style: 'green', mid: true },
];

// ---- Counters ----
export const SPEED = { t0: T.ch1 + 0.1, t1: T.ch2 - 0.05, go: T.ch1 + 0.2, full: T.ch1 + 1.3 };      // 0 -> 400,000 km/h
export const RULER = { t0: T.wide - 0.3, t1: T.ch2 - 0.1 };                                       // dotted line, 2.5 million light-years
export const FFWD = { t0: T.ch2 + 0.05, t1: T.stars - 0.05 };                                    // FAST FORWARD >> ??? YEARS
export const GAP = { t0: T.stars + 0.1, t1: T.ch3 - 0.05 };                                       // the gap between the two stars
export const SKYTAG = [                                                                              // which night sky we are looking at
  { t0: T.ch3, t1: T.sky2, text: 'TODAY' },
  { t0: T.sky2, t1: T.sky3, text: '??? YEARS LATER' },
  { t0: T.sky3, t1: T.sky4, text: 'THE CRASH' },
  { t0: T.sky4, t1: T.reveal, text: 'MUCH LATER' },
];
export const YEARS = { t0: T.reveal, spin: T.answer, t1: T.prompt - 0.05 };                       // the year counter in the reveal

// ---- The comment prompt, with a drawn arrow pointing down ----
export const PROMPT = { t0: T.prompt, t1: T.again - 0.1, lines: ['WOULD YOU WANT', 'TO SEE IT?'] };

export const CUES = {
  chapters: BANNERS.map((b) => b.t0),
  titleWords: TITLE.lines.map((l) => l.t),
  ticks: CHAIN.map((c) => c.t),
  labels: LABELS.map((l) => l.t0),
  facts: FACTS.map((f) => f.t0),
};
