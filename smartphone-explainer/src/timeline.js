// Single source of truth for the whole video: timing, text and cues.
// Picture (scene.js, hud.js) and sound (tools/music.js) both read from here.
//
// 150 BPM, 30 fps  ->  one beat = 0.4 s = exactly 12 frames, one bar = 1.6 s.

export const FPS = 30;
export const BPM = 150;
export const BEAT = 60 / BPM;      // 0.4 s
export const BAR = BEAT * 4;       // 1.6 s
export const DURATION = 40;        // seconds (25 bars). The video loops.
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

// ---- The numbers the video is built around (typical, approximate) ----------
export const TOTAL_MS = 50;        // tap to "you see and feel it": about 0.05 s
export const SCAN_HZ = 240;        // touch grid checks: up to about 240 times a second
export const REFRESH_HZ = 120;     // screen redraws: up to about 120 times a second
export const BUZZ_HZ = 160;        // buzz motor weight: about 160 shakes a second

// ---- Scene times (seconds) --------------------------------------------------
export const T = {
  hook: 0,          // real speed: tap, tap, tap. Title slams in
  slowing: 3.2,     // the next tap comes down in slow motion
  explode: 4.0,     // the phone bursts into floating layers
  ch1: 4.8,         // 1 What feels it?   (touch grid)
  contact: 6.5,     //   finger touches the glass, just after a scan passed
  caught: 8.0,      //   the next scan catches it: +4 ms
  ch2: 11.2,        // 2 What decides?    (chip)
  chipHit: 12.4,    //   signal reaches the chip
  ch3: 17.6,        // 3 What lights up?  (screen)
  pixelHit: 20.8,   //   the redraw reaches the tapped icon
  ch4: 24.0,        // 4 What buzzes?     (buzz motor)
  buzzStart: 24.8,  //   the weight starts shaking
  recap: 30.4,      // tap to buzz: the whole chain again, fast
  stamp: 33.6,      //   "0.05 SECONDS"
  outro: 35.2,      // layers slam shut, back up to speed
  real: 37.6,
  end: 40,
};

// Where the finger taps (x, z on the screen, in cm from the middle of the phone)
export const TARGETS = [[-0.8, 1.1], [0.8, -0.8], [2.4, 1.1], [0.8, 3.0]];
export const SLOW_TARGET = [-0.8, -0.8];
// Real-speed taps. The one at t = 0 is also the one at t = 40: that is the loop point.
export const TAPS = [
  { t: -0.8, target: 3 }, { t: 0, target: 0 }, { t: 0.8, target: 1 }, { t: 1.6, target: 2 }, { t: 2.4, target: 3 },
  { t: T.contact, slow: true },
  { t: 36.4, target: 1 }, { t: 37.6, target: 2 }, { t: 38.4, target: 2 }, { t: 39.2, target: 3 }, { t: 40, target: 0 }, { t: 40.8, target: 1 },
];
export const tapPos = (tap) => (tap.slow ? SLOW_TARGET : TARGETS[tap.target]);

const smooth = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };

/** 1 = real speed, 0 = deep slow motion (used for the meter and the sound). */
export function speedAt(t) {
  if (t < T.slowing) return 1;
  if (t < T.explode) return 1 - smooth((t - T.slowing) / (T.explode - T.slowing));
  if (t < T.outro) return 0;
  if (t < T.real) return smooth((t - T.outro) / (T.real - T.outro));
  return 1;
}
export function speedTag(t) {
  if (t < T.slowing) return { text: 'REAL SPEED', mode: 'real' };
  if (t < T.explode) return { text: 'SLOWING...', mode: 'slowing' };
  if (t < T.outro) return { text: 'SUPER SLO-MO', mode: 'slow' };
  if (t < T.real) return { text: 'SPEEDING UP', mode: 'slowing' };
  return { text: 'REAL SPEED', mode: 'real' };
}

/** How far apart the phone's layers are: 0 = closed phone, 1 = fully burst open. */
export function explodeAt(t) {
  if (t < T.explode) return 0;
  if (t < T.outro) { const u = Math.min(1, (t - T.explode) / 0.4); const c = 2.2; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; }
  const u = Math.min(1, (t - T.outro) / 0.3);
  return 1 - u * u * u;
}

// The stopwatch: milliseconds since the finger touched the glass.
const MS_KEYS = [[T.contact, 0], [T.caught, 4], [T.ch2, 5], [T.chipHit, 6], [T.ch3, 21], [T.pixelHit, 29], [T.ch4, 33], [T.buzzStart, 35], [T.recap, TOTAL_MS], [T.outro, TOTAL_MS]];
/** Returns a number of milliseconds, or null when the stopwatch shows "---". */
export function msSinceTap(t) {
  if (t >= T.contact && t < T.outro) {
    for (let i = 0; i < MS_KEYS.length - 1; i++) {
      const [t0, m0] = MS_KEYS[i], [t1, m1] = MS_KEYS[i + 1];
      if (t >= t0 && t < t1) return m0 + (m1 - m0) * ((t - t0) / (t1 - t0));
    }
    return TOTAL_MS;
  }
  if (t >= T.slowing && t < T.contact) return null;
  let last = null;
  for (const tap of TAPS) if (!tap.slow && tap.t <= t) last = tap.t;
  if (t >= T.outro && (last === null || last < T.outro)) return null;
  return Math.min(999, (t - last) * 1000);
}
export const COUNTER_LABEL = ['MILLISEC', 'SINCE TAP'];

// ---- Title (hook) ---------------------------------------------------------------
export const TITLE = {
  lines: [
    { t: 0.4, text: 'WHAT HAPPENS', kind: 'plain' },
    { t: 0.8, text: 'WHEN YOU', kind: 'plain' },
    { t: 1.6, text: 'TAP?', kind: 'plate' },
    { t: 2.4, text: 'IT ALL TAKES 0.05 SECONDS', kind: 'sub' },
  ],
  out: 3.3,
};

// ---- Banners ----------------------------------------------------------------------
export const BANNERS = [
  { t0: T.ch1, t1: T.ch2, num: 1, text: 'WHAT FEELS IT?' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'WHAT DECIDES?' },
  { t0: T.ch3, t1: T.ch4, num: 3, text: 'WHAT LIGHTS UP?' },
  { t0: T.ch4, t1: T.recap, num: 4, text: 'WHAT BUZZES?' },
  { t0: T.recap, t1: T.outro, text: 'TAP TO BUZZ' },
  { t0: T.outro, t1: T.real, text: 'BACK UP TO SPEED' },
];

// ---- The chain along the bottom -----------------------------------------------------
export const CHAIN = [
  { t: T.contact, name: 'TAP', ms: 0 },
  { t: T.caught, name: 'GRID', ms: 4 },
  { t: T.chipHit, name: 'CHIP', ms: 6 },
  { t: T.pixelHit, name: 'SCREEN', ms: 29 },
  { t: T.buzzStart, name: 'BUZZ', ms: 35 },
];

// ---- Part labels --------------------------------------------------------------------
export const LABELS = [
  { t0: 5.2, t1: 6.5, text: 'GLASS', anchor: 'glass', at: [660, 640], tab: 'cyan' },
  { t0: 5.6, t1: 6.5, text: 'TOUCH GRID', anchor: 'grid', at: [80, 1180], tab: 'magenta' },
  { t0: 8.8, t1: 11.2, text: 'TO THE CHIP', anchor: 'pulse', at: [600, 620], tab: 'yellow' },

  { t0: 12.4, t1: 13.2, text: 'MAIN CHIP', anchor: 'chip', at: [560, 700], tab: 'yellow' },
  { t0: 14.0, t1: 17.6, text: 'MAIN CHIP', anchor: 'chip', at: [80, 640], tab: 'yellow' },

  { t0: 18.4, t1: 19.2, text: 'SCREEN', anchor: 'screen', at: [680, 760], tab: 'cyan' },
  { t0: 21.2, t1: 22.4, text: 'ONE DOT', anchor: 'pixel', at: [640, 660], tab: 'yellow' },

  { t0: 25.2, t1: 26.4, text: 'BUZZ MOTOR', anchor: 'motor', at: [560, 700], tab: 'yellow' },
  { t0: 26.8, t1: 30.4, text: 'WEIGHT', anchor: 'weight', at: [90, 700], tab: 'yellow' },
  { t0: 27.2, t1: 30.4, text: 'SPRING', anchor: 'spring', at: [760, 760], tab: 'cyan' },
  { t0: 27.6, t1: 30.4, text: 'MAGNET COIL', anchor: 'coil', at: [70, 1120], tab: 'magenta' },

  { t0: 30.8, t1: 35.2, text: 'TOUCH GRID', anchor: 'gridR', at: [650, 610], tab: 'magenta' },
  { t0: 31.2, t1: 35.2, text: 'CHIP', anchor: 'chip', at: [60, 900], tab: 'yellow' },
  { t0: 31.6, t1: 35.2, text: 'SCREEN', anchor: 'screenR', at: [760, 800], tab: 'cyan' },
  { t0: 32.0, t1: 35.2, text: 'BUZZ MOTOR', anchor: 'motor', at: [560, 1300], tab: 'yellow' },
  { t0: 32.4, t1: 35.2, text: 'BATTERY', anchor: 'battery', at: [60, 1240], tab: 'magenta' },
];

// ---- Fact boxes ------------------------------------------------------------------
export const FACTS = [
  { t0: 9.2, t1: 11.2, lines: ['FINGER STEALS A TINY CHARGE.', 'GRID CHECKS 240x A SECOND'] },
  { t0: 15.2, t1: 17.6, lines: ['THE CHIP DOES BILLIONS', 'OF STEPS EVERY SECOND'] },
  { t0: 21.6, t1: 24.0, lines: ['EVERY DOT = 3 TINY LIGHTS.', 'REDRAWN UP TO 120x A SECOND'] },
  { t0: 27.2, t1: 30.4, lines: ['A MAGNET SHAKES A WEIGHT', 'ABOUT 160x A SECOND'] },
];

// ---- Pop words. big: true = a huge stamp across the screen -------------------------
export const POPS = [
  { t: 0.0, dur: 0.35, text: 'TAP!', at: [640, 1420], style: 'yellow' },
  { t: 0.8, dur: 0.35, text: 'TAP!', at: [700, 1560], style: 'yellow' },
  { t: 1.6, dur: 0.35, text: 'TAP!', at: [140, 1340], style: 'yellow' },
  { t: 2.4, dur: 0.35, text: 'TAP!', at: [120, 1220], style: 'yellow' },
  { t: 4.0, dur: 0.8, text: 'SLO-MO!', at: [150, 520], style: 'cyan', big: true },
  { t: 6.5, dur: 0.9, text: 'TOUCH!', at: [140, 600], style: 'yellow', big: true },
  { t: 7.2, dur: 0.8, text: 'SCAN JUST MISSED IT', at: [150, 1240], style: 'cyan', small: true },
  { t: 8.0, dur: 1.1, text: 'GOT IT!', at: [130, 520], style: 'yellow', big: true },
  { t: 8.0, dur: 1.1, text: '+4 MS', at: [560, 720], style: 'magenta', big: true },
  { t: 13.2, dur: 1.1, text: 'WHERE?', at: [540, 620], style: 'cyan' },
  { t: 14.4, dur: 1.1, text: 'WHICH APP?', at: [80, 1260], style: 'magenta' },
  { t: 15.6, dur: 1.2, text: 'DRAW IT!', at: [500, 620], style: 'yellow' },
  { t: 20.8, dur: 1.2, text: 'ALL 3 ON = WHITE', at: [110, 1150], style: 'yellow', small: true },
  { t: 20.8, dur: 1.0, text: '+29 MS', at: [100, 520], style: 'magenta', big: true },
  { t: 24.8, dur: 0.7, text: 'BZZ', at: [110, 560], style: 'yellow', big: true },
  { t: 25.6, dur: 0.6, text: 'BZZ', at: [640, 1260], style: 'cyan' },
  { t: 26.4, dur: 0.6, text: 'BZZ', at: [120, 1240], style: 'yellow' },
  { t: 33.6, dur: 1.6, text: '0.05 SEC', at: [70, 420], style: 'yellow', big: true },
  { t: 34.0, dur: 1.2, text: 'FASTER THAN A BLINK!', at: [190, 590], style: 'cyan', small: true },
  { t: 37.6, dur: 0.8, text: 'REAL SPEED!', at: [90, 560], style: 'magenta', big: true },
  { t: 38.4, dur: 0.35, text: 'TAP!', at: [140, 1340], style: 'yellow' },
  { t: 39.2, dur: 0.35, text: 'TAP!', at: [120, 1220], style: 'yellow' },
];

// ---- Screen shake, flash and zoom punches --------------------------------------------
// [time, strength 0..1]
export const HITS = [
  [0, 0.5], [0.8, 0.35], [1.6, 0.6], [2.4, 0.35],
  [T.explode, 1], [T.ch1, 0.5], [T.contact, 0.7], [T.caught, 1],
  [T.ch2, 0.6], [T.chipHit, 0.8], [13.2, 0.4], [14.4, 0.4], [15.6, 0.4],
  [T.ch3, 0.6], [19.2, 0.4], [T.pixelHit, 1], [22.4, 0.4],
  [T.ch4, 0.6], [T.buzzStart, 0.9], [26.4, 0.5],
  [T.recap, 0.7], [T.stamp, 1], [T.outro, 1], [36.4, 0.4], [T.real, 0.8], [38.4, 0.35], [39.2, 0.35], [40, 0.5],
];

// ---- Cues shared with the soundtrack ----------------------------------------------------
export const CUES = {
  chapters: [T.ch1, T.ch2, T.ch3, T.ch4, T.recap],
  taps: TAPS.filter((x) => !x.slow && x.t >= 0 && x.t < DURATION).map((x) => x.t),
  labels: LABELS.map((l) => l.t0),
  facts: FACTS.map((f) => f.t0),
  titleWords: TITLE.lines.map((l) => l.t),
  bigHits: [T.explode, T.caught, T.pixelHit, T.stamp, T.outro],
};
