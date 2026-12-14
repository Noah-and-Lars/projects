// Single source of truth for the whole video: timing, text and cues.
// Picture (shots.js, hud.js) and sound (tools/music.js) both read from here.
//
// 120 BPM, 30 fps  ->  one beat = 0.5 s = 15 frames, one bar = 2 s. 24 s = 12 bars.
// (First draft of the plan; the timing is tuned at checkpoint 2.)

export const FPS = 30;
export const BPM = 120;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const DURATION = 24;
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

// ---- Scene times (seconds) --------------------------------------------------
export const T = {
  hook: 0,        // the phone comes up, the burst of dots. Title in the first second
  ch1: 2,         // 1 THE DOTS: fly in to the top edge of the phone, the parts, the infrared view
  ir: 5,          //   what the infrared camera sees; the flood light
  ch2: 8,         // 2 THE 3D MAP: the dots bend over the face -> a depth map
  ch3: 13.5,      // 3 THE MATCH: into the chip, compared with the stored map: UNLOCKED
  unlock: 16.5,
  ch4: 18,        // 4 WHY A PHOTO FAILS: flat -> LOCKED. Then the twin
  twin: 20.5,
  outro: 22,      // the comment prompt; back to the opening
  end: 24,
};

export function speedAt() { return 1; }
export function speedTag() { return { text: '', mode: 'real' }; }

// ---- Title (hook): on screen inside the first second -------------------------------
export const TITLE = {
  lines: [
    { t: 0.07, text: 'YOUR PHONE JUST', kind: 'plain' },
    { t: 0.3, text: 'FIRED 30,000', kind: 'plate' },
    { t: 0.55, text: 'DOTS AT YOUR FACE', kind: 'plain' },
  ],
  out: 1.85,
};

export const BANNERS = [
  { t0: T.ch1, t1: T.ch2, num: 1, text: 'THE DOTS' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'THE 3D MAP' },
  { t0: T.ch3, t1: T.ch4, num: 3, text: 'THE MATCH' },
  { t0: T.ch4, t1: T.outro, num: 4, text: 'A PHOTO?' },
];
export const CHAIN = [
  { t: 4.5, name: 'DOTS' },
  { t: 11, name: 'MAP' },
  { t: 16.5, name: 'MATCH' },
];
export const CHAIN_OUT = T.ch4;
export const LABELS = [];
export const FACTS = [];
export const POPS = [];
export const ZOOMS = [];
export const MAPSPOTS = [];
export const PROMPT = { t0: 22, t1: 23.85, lines: ['FACE UNLOCK', 'OR PASSCODE?'] };
export const HITS = [];
export const CUES = { chapters: BANNERS.map((b) => b.t0), labels: [], facts: [], titleWords: TITLE.lines.map((l) => l.t), bigHits: [], zips: [], ticks: CHAIN.map((c) => c.t) };
