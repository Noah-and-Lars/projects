// Single source of truth for the whole video: timing, speed, text and cues.
// Picture (shots.js, hud.js) and sound (tools/music.js) both read from here.
//
// 120 BPM, 30 fps  ->  one beat = 0.5 s = 15 frames, one bar = 2 s. 24 s = 12 bars.

export const FPS = 30;
export const BPM = 120;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const DURATION = 24;
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

// ---- The numbers the video is built around (typical, rounded; see the README) ----
export const FACTS_N = {
  rpm: 7200,            // turns a minute (120 a second)
  flyNm: 3,             // nanometres between the head and the disk
  hairNm: 70000,        // a human hair: about 0.07 mm thick
  dustNm: 2500,         // a fine dust speck
  smokeNm: 500,         // a smoke particle
};

// ---- Scene times (seconds) --------------------------------------------------
export const T = {
  hook: 0,        // real speed: the drive running, arm flicking. Title in the first second
  slowing: 2,     // time slows, the camera moves in
  ch1: 2.5,       // 1 SPIN + READ: the platters
  arm: 5,         //   the arm jumps across
  ch2: 8,         // 2 HOW CLOSE? dive to the head
  gap: 9.5,       //   the 3 nm gap
  dust: 11.5,     //   pull back: smoke and dust
  hair: 13.5,     //   pull back: a hair
  ch3: 16,        // 3 WHERE'S THE DATA? back to the whole drive, a zoom box on the disk under the head
  bits: 16.9,     //   the magnetic bits
  write: 18,      //   the head rewrites the track
  recap: 21,      // the parts, quickly, and the comment prompt
  outro: 22.5,    // speeding back up
  again: 23,      // real speed again: the end joins the start
  end: 24,
};

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const ramp = (t, a, b) => clamp01((t - a) / (b - a));

/** 1 = real speed, 0 = deep slow motion. For the meter and the sound. */
export function speedAt(t) {
  if (t >= T.again || t < T.slowing) return 1;
  if (t < T.ch1) return 1 - smooth(ramp(t, T.slowing, T.ch1));
  if (t < T.outro) return 0;
  return smooth(ramp(t, T.outro, T.again));
}
export function speedTag(t) {
  if (t >= T.again || t < T.slowing) return { text: 'REAL SPEED', mode: 'real' };
  if (t < T.ch1) return { text: 'SLOWING...', mode: 'slowing' };
  if (t < T.outro) return { text: 'SLOW MOTION', mode: 'slow' };
  return { text: 'SPEEDING UP', mode: 'slowing' };
}

// ---- Title (hook): on screen inside the first second -------------------------------
export const TITLE = {
  lines: [
    { t: 0.07, text: 'HOW DOES A', kind: 'plain' },
    { t: 0.3, text: 'HARD DRIVE', kind: 'plate' },
    { t: 0.55, text: 'WORK?', kind: 'plain' },
    { t: 0.9, text: 'ITS HEAD FLIES 3 NANOMETRES UP', kind: 'sub' },
  ],
  out: 2.25,
};

// ---- Banners ----------------------------------------------------------------------
export const BANNERS = [
  { t0: T.ch1, t1: T.ch2, num: 1, text: 'SPIN + READ' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'HOW CLOSE?' },
  { t0: T.ch3, t1: T.recap, num: 3, text: "WHERE'S THE DATA?" },
];

// ---- The tracker along the bottom ---------------------------------------------------
export const CHAIN = [
  { t: 4.3, name: 'SPIN' },
  { t: 7.2, name: 'READ' },
  { t: 14.6, name: 'FLY' },
  { t: 19.6, name: 'BITS' },
];
export const CHAIN_OUT = T.recap;

// ---- Part labels. anchor = a named point (see scene.js); at = where the plate sits.
// Keep x + width under 950, and clear of the "you are here" map (top left, y 290 - 620). ----
export const LABELS = [
  { t0: 3.3, t1: T.arm, text: 'PLATTERS', anchor: 'platter', at: [60, 1120], tab: 'cyan' },
  { t0: 3.7, t1: T.arm, text: 'MOTOR', anchor: 'hub', at: [600, 680], tab: 'yellow' },
  { t0: 5.8, t1: T.ch2, text: 'ARM', anchor: 'arm', at: [60, 700], tab: 'white' },
  { t0: 6.1, t1: T.ch2, text: 'COIL + MAGNETS', anchor: 'coil', at: [60, 1120], tab: 'orange' },
  { t0: 6.4, t1: T.ch2, text: 'HEAD', anchor: 'head', at: [640, 700], tab: 'cyan', bracket: 40 },

  { t0: 8.6, t1: T.gap, text: 'HEAD', anchor: 'head', at: [640, 700], tab: 'white' },
  { t0: 8.8, t1: T.gap, text: 'DISK', anchor: 'belowHead', at: [600, 1120], tab: 'cyan' },
  { t0: T.gap + 0.1, t1: T.dust, text: 'HEAD', anchor: 'gapHead', at: [640, 700], tab: 'white' },
  { t0: T.gap + 0.1, t1: T.dust, text: 'DISK', anchor: 'gapDisk', at: [600, 1120], tab: 'cyan' },
  { t0: 10.4, t1: T.dust, text: 'GAP: 3 NM', anchor: 'gapGap', at: [60, 1000], tab: 'yellow' },
  { t0: 12.4, t1: T.hair, text: 'DUST', anchor: 'gapDust', at: [60, 700], tab: 'yellow' },
  { t0: 12.8, t1: T.hair, text: 'SMOKE', anchor: 'gapSmoke', at: [600, 700], tab: 'white' },
  { t0: 14.7, t1: T.ch3, text: 'A HAIR', anchor: 'gapHair', at: [60, 700], tab: 'orange' },
  { t0: 15.1, t1: T.ch3, text: 'THE HEAD', anchor: 'gapHeadFar', at: [600, 1060], tab: 'white', bracket: 30 },

  { t0: T.bits + 0.2, t1: T.recap, text: 'HEAD', anchor: 'bitsTip', at: [60, 700], tab: 'white' },
  { t0: T.bits + 0.5, t1: T.recap, text: 'DISK SURFACE', anchor: 'bitsDisk', at: [520, 1120], tab: 'cyan' },

  { t0: 21.05, t1: T.outro, text: 'PLATTERS', anchor: 'platter', at: [60, 1020], tab: 'cyan' },
  { t0: 21.2, t1: T.outro, text: 'MOTOR', anchor: 'hub', at: [620, 1000], tab: 'yellow' },
  { t0: 21.35, t1: T.outro, text: 'ARM', anchor: 'arm', at: [660, 600], tab: 'white' },
  { t0: 21.5, t1: T.outro, text: 'HEAD', anchor: 'head', at: [60, 640], tab: 'cyan' },
  { t0: 21.65, t1: T.outro, text: 'COIL', anchor: 'coil', at: [60, 420], tab: 'orange' },
  { t0: 21.8, t1: T.outro, text: 'RAMP', anchor: 'ramp', at: [700, 430], tab: 'white' },
];

// ---- Fact boxes ------------------------------------------------------------------
export const FACTS = [
  { t0: 3.6, t1: T.arm, lines: ['120 TURNS A SECOND'] },
  { t0: 6.0, t1: T.ch2, lines: ['ONE JUMP ACROSS:', 'A HUNDREDTH OF A SECOND'] },
  { t0: 10.0, t1: T.dust, lines: ['IT FLOATS ON AIR,', '3 MILLIONTHS OF A MM UP'] },
  { t0: 12.2, t1: T.hair, lines: ['ONE SPECK OF DUST', 'WOULD WRECK IT'] },
  { t0: 14.2, t1: T.ch3, lines: ['A HAIR IS OVER 20,000', 'TIMES THICKER THAN THE GAP'] },
  { t0: T.bits + 0.3, t1: T.write + 1.3, lines: ['TINY MAGNETS IN THE DISK:', 'UP = 1, DOWN = 0'] },
  { t0: T.write + 1.5, t1: T.recap, lines: ['THE HEAD FLIPS THEM TO WRITE', 'AND FEELS THEM TO READ'] },
];

// ---- Pop words. big: a huge stamp; mid: smaller ---------------
export const POPS = [
  { t: T.slowing, dur: 0.9, text: 'SLOW DOWN', at: [90, 960], style: 'cyan', big: true },
  { t: T.arm + 0.7, dur: 0.5, text: 'ZIP!', at: [560, 960], style: 'yellow', big: true },
  { t: T.arm + 1.7, dur: 0.5, text: 'ZIP!', at: [140, 960], style: 'yellow', big: true },
  { t: T.gap + 0.1, dur: 1.0, text: '3 NM!', at: [300, 820], style: 'cyan', big: true },
  { t: T.dust + 0.6, dur: 1.0, text: 'BOULDER!', at: [130, 960], style: 'yellow', big: true },
  { t: T.hair + 1.0, dur: 1.2, text: 'A GIANT LOG', at: [90, 960], style: 'orange', mid: true },
  { t: T.write, dur: 0.9, text: 'WRITE!', at: [200, 960], style: 'orange', big: true },
  { t: T.write + 1.5, dur: 0.9, text: 'FLIP!', at: [500, 960], style: 'yellow', big: true },
];

// ---- Zoom boxes: a box closes round the spot we are about to zoom into, then grows to fill the
// screen just before the cut, so you can see where the close-up is ----
export const ZOOMS = [
  { t0: 8.7, t1: T.gap, anchor: 'head', r: 70, text: 'ZOOM IN' },
  { t0: T.ch3 + 0.15, t1: T.bits, anchor: 'head', r: 60, text: 'ZOOM IN' },
];
// ---- "You are here": a small picture of the whole drive with a dot on the spot being shown ----
export const MAPSPOTS = [
  { t0: 3.2, t1: T.arm, anchor: 'platter' },
  { t0: 5.6, t1: T.ch2, anchor: 'arm' },
  { t0: 8.6, t1: T.ch3, anchor: 'head' },
  { t0: T.bits, t1: T.recap, anchor: 'head' },
];

// ---- The comment prompt, with a drawn arrow pointing down at the comments ----
export const PROMPT = { t0: 21.2, t1: 23.85, lines: ['OLD DRIVE', 'OR SSD?'] };

// ---- Screen shake, flash and zoom punches: [time, strength 0..1]. 0.8 and up also flashes ----
export const HITS = [
  [0.07, 0.4], [0.3, 0.7], [0.55, 0.4],
  [T.slowing, 0.6], [T.ch1, 0.8], [T.arm, 0.6], [T.arm + 0.7, 0.4], [T.arm + 1.7, 0.4],
  [T.ch2, 0.8], [T.gap, 0.9], [T.dust + 0.6, 0.6], [T.hair + 1.0, 0.6],
  [T.ch3, 0.8], [T.bits, 0.6], [T.write, 0.6], [T.recap, 0.7], [T.again, 0.6],
];

// ---- Cues shared with the soundtrack ----------------------------------------------------
export const CUES = {
  chapters: BANNERS.map((b) => b.t0),
  labels: LABELS.map((l) => l.t0),
  facts: FACTS.map((f) => f.t0),
  titleWords: TITLE.lines.map((l) => l.t),
  bigHits: [T.gap],
  zips: [T.arm + 0.7, T.arm + 1.7],
  ticks: CHAIN.map((c) => c.t),
};
