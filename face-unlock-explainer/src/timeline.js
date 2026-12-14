// Single source of truth for the whole video: timing, text and cues.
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

// ---- Scene times (seconds) --------------------------------------------------
export const T = {
  hook: 0,        // the phone comes up; the dots burst across the face. Title in the first second
  fire: 0.3,
  ch1: 2,         // 1 THE DOTS: fly to the top edge of the phone
  edge: 3.2,      //   the parts, named
  laser: 3.7,     //   the dot projector fires
  flood: 4.4,     //   the flood light glows
  irZoom: 4.95,   //   zoom box on the infrared camera
  ir: 5.6,        //   what the infrared camera sees (flood light on)
  dark: 6.7,      //   flood off: the dots alone, and you can still read the face
  ch2: 8,         // 2 THE 3D MAP: round the head, the dots bend over the nose
  depth: 10.2,    //   the depth map
  ch3: 13.5,      // 3 THE MATCH: numbers, into the phone
  chipZoom: 14.5, //   zoom box on the main chip
  die: 15,        //   inside the chip: the vault, compared row by row
  match: 16.3,    //   match: the padlock opens
  unlock: 16.9,   //   the phone screen: unlocked
  ch4: 18,        // 4 A PHOTO? held up in front of the face
  flat: 19.1,     //   its depth map: flat. Locked
  twin: 20.3,     //   the twin: unlocked?!
  outro: 22.2,    // the prompt; the phone goes down and comes back up: the loop
  end: 24,
};

// ---- Title (hook): on screen inside the first second -------------------------------
export const TITLE = {
  lines: [
    { t: 0.07, text: 'YOUR PHONE JUST', kind: 'plain' },
    { t: 0.3, text: 'FIRED 30,000', kind: 'plate' },
    { t: 0.55, text: 'DOTS AT YOUR FACE', kind: 'plain' },
  ],
  out: 1.8,
};

// ---- Banners ----------------------------------------------------------------------
export const BANNERS = [
  { t0: T.ch1, t1: T.ch2, num: 1, text: 'THE DOTS' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'THE 3D MAP' },
  { t0: T.ch3, t1: T.ch4, num: 3, text: 'THE MATCH' },
  { t0: T.ch4, t1: T.outro, num: 4, text: 'A PHOTO?' },
];

// ---- The tracker along the bottom ---------------------------------------------------
export const CHAIN = [
  { t: 7.0, name: 'DOTS' },
  { t: 11.0, name: '3D MAP' },
  { t: T.match, name: 'MATCH' },
];
export const CHAIN_OUT = T.ch4;

// ---- The bar along the top: is the phone locked, and what are we looking at ----------
export const LOCKSTATE = [
  { t: 0, state: 'locked' }, { t: T.match, state: 'open' }, { t: T.ch4, state: 'locked' }, { t: T.flat + 0.5, state: 'no' },
  { t: T.twin + 0.6, state: 'open' }, { t: T.outro + 0.4, state: 'locked' },
];
export const VIEWS = [
  { t0: T.ir, t1: T.ch2, text: 'INFRARED CAMERA VIEW' },
  { t0: T.depth, t1: T.ch3 + 0.5, text: 'DEPTH MAP' },
  { t0: T.die, t1: T.unlock, text: 'INSIDE THE MAIN CHIP' },
  { t0: T.flat, t1: T.twin, text: 'DEPTH MAP' },
];

// ---- Part labels. anchor = a named point (see scene.js); at = where the plate sits.
// Keep x + width under 950, below the banner (y > 300) and above the tracker (y < 1380). ----
export const LABELS = [
  { t0: 3.3, t1: T.irZoom, text: 'DOT PROJECTOR', anchor: 'dots', at: [500, 1120], tab: 'pink' },
  { t0: 3.55, t1: T.irZoom, text: 'INFRARED CAMERA', anchor: 'ir', at: [40, 640], tab: 'violet' },
  { t0: 3.8, t1: T.irZoom, text: 'FLOOD LIGHT', anchor: 'flood', at: [140, 1120], tab: 'yellow' },
  { t0: 4.05, t1: T.irZoom, text: 'FRONT CAMERA', anchor: 'cam', at: [520, 640], tab: 'cyan' },
  { t0: 8.7, t1: T.depth, text: 'NOSE', anchor: 'nose', at: [620, 1080], tab: 'pink', bracket: 36 },
  { t0: T.ch3 + 1.0, t1: T.chipZoom + 0.3, text: 'MAIN CHIP', anchor: 'chip', at: [540, 560], tab: 'yellow' },
  { t0: T.die + 0.3, t1: T.unlock, text: 'LOCKED VAULT', anchor: 'lock', at: [520, 1080], tab: 'yellow' },
];

// ---- Fact boxes ------------------------------------------------------------------
export const FACTS = [
  { t0: T.laser + 0.1, t1: T.irZoom, lines: ['A TINY LASER, SPLIT', 'INTO 30,000 DOTS'] },
  { t0: T.ir + 0.15, t1: T.dark, lines: ['INFRARED: INVISIBLE', 'TO YOU, NOT TO IT'] },
  { t0: T.dark + 0.9, t1: T.ch2, lines: ['THE FLOOD LIGHT HELPS', 'IT SEE IN THE DARK'] },
  { t0: 9.0, t1: T.depth, lines: ['BUMPS SHIFT THE DOTS:', 'THAT GIVES THE DEPTH'] },
  { t0: T.depth + 0.6, t1: T.ch3, lines: ['A 3D MAP OF YOUR FACE'] },
  { t0: T.ch3 + 0.1, t1: T.chipZoom, lines: ['THE MAP BECOMES NUMBERS'] },
  { t0: T.die + 0.2, t1: T.match, lines: ['COMPARED IN A LOCKED VAULT', 'IT NEVER LEAVES THE PHONE'] },
  { t0: T.unlock + 0.2, t1: T.ch4, lines: ["A STRANGER'S CHANCE:", 'UNDER 1 IN A MILLION'] },
  { t0: T.flat + 0.5, t1: T.twin, lines: ['A PHOTO IS FLAT:', 'NO DEPTH, NO ENTRY'] },
  { t0: T.twin + 0.9, t1: T.outro, lines: ['BUT AN IDENTICAL TWIN', 'SOMETIMES CAN!'], big: true },
];

// ---- Pop words. big: a huge stamp; mid: smaller ---------------
export const POPS = [
  { t: T.laser, dur: 0.6, text: 'ZAP!', at: [560, 300], style: 'pink', big: true },
  { t: T.dark + 0.1, dur: 0.8, text: "THAT'S YOU!", at: [120, 1080], style: 'cyan', mid: true },
  { t: 9.0 - 0.45, dur: 0.6, text: 'BEND!', at: [140, 330], style: 'yellow', big: true },
  { t: T.depth, dur: 0.8, text: '3D MAP!', at: [150, 330], style: 'orange', big: true },
  { t: T.match, dur: 0.6, text: 'MATCH!', at: [190, 880], style: 'green', big: true },
  { t: T.unlock, dur: 0.9, text: 'UNLOCKED', at: [110, 330], style: 'green', mid: true },
  { t: T.flat, dur: 0.5, text: 'FLAT!', at: [250, 330], style: 'yellow', big: true },
  { t: T.flat + 0.5, dur: 0.6, text: 'LOCKED', at: [200, 330], style: 'pink', big: true },
  { t: T.twin + 0.6, dur: 0.6, text: 'UNLOCKED?!', at: [90, 330], style: 'yellow', mid: true },
];

// ---- Zoom boxes: a box closes round the spot we are about to see close up, then grows to fill the screen ----
export const ZOOMS = [
  { t0: T.irZoom, t1: T.ir, anchor: 'ir', r: 48, text: 'WHAT DOES IT SEE?' },
  { t0: T.chipZoom, t1: T.die, anchor: 'chip', r: 70, text: 'ZOOM INTO THE CHIP' },
];
export const MAPSPOTS = [];

// ---- The numbers the face map turns into, and the comparison in the vault ----
export const STREAM = { t0: T.ch3, t1: T.chipZoom, from: 'face', to: 'chip' };
export const COMPARE = { t0: T.die + 0.25, t1: T.unlock, rows: [['0.82', '0.81'], ['1.37', '1.37'], ['0.46', '0.47'], ['2.09', '2.08']], step: 0.25 };
export const LEGEND = [{ t0: T.depth + 0.3, t1: T.ch3 + 0.5 }, { t0: T.flat + 0.2, t1: T.twin }];

// ---- The comment prompt, with a drawn arrow pointing down at the comments ----
export const PROMPT = { t0: T.outro, t1: 23.85, lines: ['FACE UNLOCK', 'OR PASSCODE?'] };

// ---- Screen flash, speed lines and zoom punches: [time, strength 0..1]. 0.8 and up also flashes ----
export const HITS = [
  [0.07, 0.4], [0.3, 0.7], [0.55, 0.4],
  [T.ch1, 0.8], [T.laser, 0.6], [T.ir, 0.6], [T.ch2, 0.8], [T.depth, 0.6], [T.ch3, 0.8], [T.die, 0.6],
  [T.match, 0.7], [T.ch4, 0.8], [T.flat, 0.6], [T.twin + 0.6, 0.7],
];

// ---- Cues shared with the soundtrack ----------------------------------------------------
export const CUES = {
  chapters: BANNERS.map((b) => b.t0),
  labels: LABELS.map((l) => l.t0),
  facts: FACTS.map((f) => f.t0),
  titleWords: TITLE.lines.map((l) => l.t),
  ticks: CHAIN.map((c) => c.t),
  fire: [T.fire],
  laser: T.laser, flood: T.flood, ir: T.ir, dark: T.dark,
  depth: [T.depth, T.flat],
  whooshes: [T.ch1, T.ch3, T.irZoom + 0.35, T.chipZoom + 0.2],
  rows: COMPARE.rows.map((_, i) => COMPARE.t0 + i * COMPARE.step),
  match: T.match, unlock: T.unlock, fail: T.flat + 0.5, twin: T.twin + 0.6,
  prompt: PROMPT.t0,
};
