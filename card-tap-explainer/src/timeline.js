// Single source of truth for the whole video: timing, text and cues.
// Picture (shots.js, hud.js) and sound (tools/music.js) both read from here.
//
// 120 BPM, 30 fps  ->  one beat = 0.5 s, one bar = 2 s. 24 s = 12 bars.

export const FPS = 30;
export const BPM = 120;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const DURATION = 24;
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

// ---- Scene times (seconds) ----
export const T = {
  hook: 0,        // real speed: the card comes down on the reader: lights, beep, APPROVED. Title + hook line
  beep: 0.5,      //   the reader's beep and the green tick
  ch1: 2,         // 1 THE HIDDEN ANTENNA: the card is held up and turns see-through
  see: 3,         //   x-ray on
  chip: 6.2,      //   fly in to the chip
  ch2: 8,         // 2 POWER FROM THIN AIR: back over the reader, the field
  field: 8.6,     //   the field appears
  lower: 9.6,     //   the card comes down into it
  powered: 10.5,  //   close enough: the coil lights up, the chip wakes
  ch3: 14,        // 3 A ONE-TIME CODE
  read: 17,     //   the read is done: four lights and a beep
  ch4: 18,        // 4 THERE AND BACK: the little town
  bank: 19.5,     //   the request reaches the bank
  home: 21,       //   back at the café: APPROVED
  prompt: 22,     // CARD, PHONE OR CASH?
  again: 23,      //   the card comes back for the next tap (the loop)
  end: 24,
};

export const clamp01 = (u) => Math.min(1, Math.max(0, u));
export const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
export const ramp = (t, a, b) => clamp01((t - a) / (b - a));

/** For the tag in the top corner: the chapters are slowed down; the hook and the ending are real speed. */
export function speedTag(t) {
  if (t < T.ch1 || t >= T.home) return { text: 'REAL SPEED', mode: 'real' };
  if (t >= T.ch4) return null;                 // the stopwatch shows the real time instead
  return { text: 'SLOWED DOWN', mode: 'slow' };
}

// ---- Title (hook): on screen inside the first second ----
export const TITLE = {
  lines: [
    { t: 0.07, text: 'WHAT HAPPENS WHEN', kind: 'plain' },
    { t: 0.3, text: 'YOU TAP', kind: 'plate' },
    { t: 0.55, text: 'YOUR CARD?', kind: 'plain' },
    { t: 0.8, text: 'IT HAS NO BATTERY', kind: 'hook' },
  ],
  out: 1.8,
};

export const BANNERS = [
  { t0: T.ch1, t1: T.ch2, num: 1, text: 'THE HIDDEN ANTENNA' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'POWER FROM THIN AIR' },
  { t0: T.ch3, t1: T.ch4, num: 3, text: 'A ONE-TIME CODE' },
  { t0: T.ch4, t1: T.home, num: 4, text: 'THERE AND BACK' },
];

// ---- The tracker along the bottom ----
export const CHAIN = [
  { t: 4.4, name: 'ANTENNA' },
  { t: 11.2, name: 'POWER' },
  { t: 17, name: 'CODE' },
  { t: 20.9, name: 'BANK' },
];
export const CHAIN_OUT = T.prompt;

// ---- Part labels. anchor = a named point (see scene.js); at = where the plate sits.
// Keep x + width under 950 and the plates above y = 1380 (the tracker) ----
export const LABELS = [
  { t0: 3.6, t1: T.chip, text: 'ANTENNA COIL', anchor: 'coilCorner', at: [60, 1150], tab: 'orange' },
  { t0: 4.1, t1: T.chip, text: 'CHIP', anchor: 'chip', at: [620, 560], tab: 'yellow', bracket: 44 },
  { t0: 6.9, t1: T.ch2 - 0.2, text: 'THE CHIP', anchor: 'chip', at: [600, 520], tab: 'yellow' },
  { t0: 7.2, t1: T.ch2 - 0.2, text: 'COIL ENDS', anchor: 'coilEnd', at: [60, 1120], tab: 'orange' },

  { t0: T.field + 0.2, t1: T.lower + 0.4, text: 'MAGNETIC FIELD', anchor: 'fieldTop', at: [60, 640], tab: 'cyan' },
  { t0: T.powered + 0.3, t1: T.ch3, text: 'CHIP: ON', anchor: 'chip', at: [600, 560], tab: 'green' },

  { t0: T.ch4 + 0.2, t1: T.home, text: 'SHOP', anchor: 'shop', at: [80, 1180], tab: 'white' },
  { t0: T.ch4 + 0.7, t1: T.home, text: 'PAYMENT NETWORK', anchor: 'net', at: [60, 470], tab: 'cyan' },
  { t0: T.ch4 + 1.2, t1: T.home, text: 'YOUR BANK', anchor: 'bank', at: [560, 330], tab: 'yellow' },
];

// ---- Fact boxes ----
export const FACTS = [
  { t0: 4.7, t1: T.chip, lines: ['A FEW LOOPS OF WIRE,', 'HIDDEN IN THE PLASTIC'] },
  { t0: 6.9, t1: T.ch2 - 0.1, lines: ['THE CHIP IS A TINY', 'COMPUTER'] },
  { t0: T.powered + 0.4, t1: 12.6, lines: ["THE READER'S FIELD", 'POWERS THE CHIP'] },
  { t0: 12.6, t1: T.ch3 - 0.05, lines: ['ONLY WITHIN', 'A FEW CENTIMETRES'] },
  { t0: 19.9, t1: T.home - 0.05, lines: ['THERE AND BACK IN', 'UNDER 2 SECONDS'] },
];

// ---- Pop words ----
export const POPS = [
  { t: T.beep, dur: 0.6, text: 'BEEP!', at: [560, 1180], style: 'green', mid: true },
  { t: 9, dur: 0.6, text: 'TOO FAR', at: [100, 1150], style: 'orange', mid: true },
  { t: T.powered, dur: 0.8, text: 'POWER!', at: [150, 1120], style: 'yellow', big: true },
  { t: T.read, dur: 0.7, text: 'BEEP!', at: [560, 860], style: 'green', mid: true },
  { t: T.bank, dur: 0.6, text: 'OK?', at: [600, 820], style: 'white', mid: true },
  { t: T.home, dur: 0.9, text: 'APPROVED!', at: [80, 1230], style: 'green', big: true },
];

// ---- Zoom boxes: a box closes round the spot, then grows to fill the screen before we move in ----
export const ZOOMS = [
  { t0: 5.7, t1: T.chip + 0.25, anchor: 'chip', r: 70, text: 'ZOOM INTO THE CHIP' },
  { t0: 17.35, t1: T.ch4, anchor: 'reader', r: 150, text: 'WHERE DOES IT GO?' },
];

// ---- The one-time code panel ----
export const CODE = { t0: 14.5, t1: 17.3 };
// ---- The gauges in chapter 2: how far the card is, how much power the chip gets ----
export const GAUGE = { t0: T.field, t1: T.ch3 };
// ---- The stopwatch in chapter 4 (real time, not screen time) ----
export const WATCH = { t0: T.ch4 + 0.1, t1: T.home + 0.6, go: 18.3, stop: 20.85, reads: 1.4 };

// ---- The comment prompt, with a drawn arrow pointing down ----
export const PROMPT = { t0: T.prompt, t1: T.end - 0.12, lines: ['CARD, PHONE', 'OR CASH?'] };

// ---- Flash and zoom punches: [time, strength 0..1]. 0.8 and up also flashes ----
export const HITS = [
  [0.07, 0.4], [0.3, 0.7], [T.beep, 0.6],
  [T.ch1, 0.8], [T.see, 0.6], [T.ch2, 0.8], [T.powered, 0.85], [T.ch3, 0.8], [T.read, 0.6],
  [T.ch4, 0.8], [T.bank, 0.6], [T.home, 0.85], [T.prompt, 0.6],
];

// ---- Cues shared with the soundtrack ----
export const CUES = {
  chapters: BANNERS.map((b) => b.t0),
  labels: LABELS.map((l) => l.t0),
  facts: FACTS.map((f) => f.t0),
  titleWords: TITLE.lines.map((l) => l.t),
  ticks: CHAIN.map((c) => c.t),
  beeps: [T.beep, T.read],
  approved: [T.beep, T.home],
};
