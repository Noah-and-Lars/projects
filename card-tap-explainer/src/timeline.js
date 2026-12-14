// Single source of truth for the whole video: timing, text and cues.
// Picture (shots.js, hud.js) and sound (tools/music.js) both read from here.
// (Checkpoint 1: only the title and the model sheets use this so far; the timings follow the plan.)

export const FPS = 30;
export const BPM = 120;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const DURATION = 25;
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

// ---- Scene times (seconds), from the approved plan ----
export const T = {
  hook: 0,        // a hand taps a card on the reader: beep, green tick. Title + "IT HAS NO BATTERY"
  ch1: 2,         // 1 THE HIDDEN ANTENNA: x-ray the card
  ch2: 8,         // 2 POWER FROM THIN AIR: the reader's field powers the chip
  ch3: 14,        // 3 A ONE-TIME CODE
  ch4: 19,        // 4 THERE AND BACK: shop -> network -> bank -> APPROVED
  prompt: 23,     // CARD, PHONE OR CASH?
  end: 25,
};

export const TITLE = {
  lines: [
    { t: 0.07, text: 'WHAT HAPPENS WHEN', kind: 'plain' },
    { t: 0.3, text: 'YOU TAP', kind: 'plate' },
    { t: 0.55, text: 'YOUR CARD?', kind: 'plain' },
    { t: 0.9, text: 'IT HAS NO BATTERY', kind: 'sub' },
  ],
  out: 1.85,
};

export const BANNERS = [
  { t0: T.ch1, t1: T.ch2, num: 1, text: 'THE HIDDEN ANTENNA' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'POWER FROM THIN AIR' },
  { t0: T.ch3, t1: T.ch4, num: 3, text: 'A ONE-TIME CODE' },
  { t0: T.ch4, t1: T.prompt, num: 4, text: 'THERE AND BACK' },
];
export const CHAIN = [], CHAIN_OUT = T.prompt;
export const LABELS = [], FACTS = [], POPS = [], ZOOMS = [], MAPSPOTS = [];
export const PROMPT = { t0: T.prompt, t1: T.end - 0.15, lines: ['CARD, PHONE', 'OR CASH?'] };
export const HITS = [[0.07, 0.4], [0.3, 0.7], [0.55, 0.4]];
export function speedAt() { return 1; }
export function speedTag() { return { text: 'REAL SPEED', mode: 'real' }; }
export const CUES = { chapters: BANNERS.map((b) => b.t0), labels: [], facts: [], titleWords: TITLE.lines.map((l) => l.t), ticks: [] };
