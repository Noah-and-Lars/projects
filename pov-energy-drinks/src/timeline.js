// Single source of truth for timing. Picture and sound both read this file.
export const FPS = 30;
export const DURATION = 24.0;          // seconds; ends ~2.5 s after the punchline and cuts straight back to frame 0 (the fridge swinging open)

// Scenes (hard cuts between them). big / small: what the corner counter says. thin: how thin your forearms are (0..1).
// shake: how much your hands tremble.
export const SCENES = [
  { id: 'drink', t: 0, end: 6.0, big: 'DAY 1', small: 'cans', shake: 0.25, thin: 0 },
  { id: 'night', t: 6.0, end: 11.0, big: 'WEEK 2', small: '18 cans a day', shake: 1, thin: 0.35 },
  { id: 'teeth', t: 11.0, end: 16.0, big: 'MONTH 3', small: '18 cans a day', shake: 0.7, thin: 1 },
  { id: 'stop', t: 16.0, end: 17.0, big: 'YOU STOP', small: 'after 3 months', shake: 0.6, thin: 1, after: true },
  { id: 'headache', t: 17.0, end: 18.8, big: 'DAY 1', small: 'after stopping', shake: 0.3, thin: 1, after: true },
  { id: 'sleepy', t: 18.8, end: 20.3, big: 'WEEK 1', small: 'after stopping', shake: 0, thin: 0.9, after: true },
  { id: 'better', t: 20.3, end: DURATION, big: 'MONTH 1', small: 'after stopping', shake: 0, thin: 0.7, after: true },
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t && t < s.end) ?? SCENES[SCENES.length - 1];

// Day 1: grab a can from the fridge, drink it, drop it; faster and faster (a time-lapse) until 18 are gone.
// [start, length] of each can's cycle.
// Four real cycles, then a time-lapse (3.2-4.2 s: five blurry cycles while the counter races to 18), then can 19
// is grabbed and held, shaking, until the cut (it is never finished on screen).
export const CANS = (() => {
  const out = [[0.15, 1.1], [1.25, 0.85], [2.1, 0.65], [2.75, 0.45]];
  for (let i = 0; i < 5; i++) out.push([3.2 + i * 0.2, 0.2]);
  out.push([4.2, 2.4]);
  return out;
})();
export const LAPSE = [3.2, 4.2];
// cans finished: counted as each is tossed, then the time-lapse races to 18
export const cansAt = (t) => t < LAPSE[0] ? CANS.slice(0, 4).filter(([s, d]) => t >= s + d * 0.82).length : Math.min(18, 4 + Math.floor(15 * (t - LAPSE[0]) / (LAPSE[1] - LAPSE[0])));

// Inner-thought subtitles (plain words)
export const SUBS = [
  { t: 1.75, end: 3.9, text: 'Who needs food? I feel amazing!' },
  { t: 6.35, end: 10.9, text: '4 AM. Wide awake. Why is my heart pounding?' },
  { t: 11.25, end: 12.85, text: 'Ow! Why do my teeth hurt?' },
  { t: 13.0, end: 15.9, text: '…and why are my arms so thin?' },
  { t: 16.1, end: 16.95, text: 'That\'s it. I\'m done.' },
  { t: 17.15, end: 18.7, text: 'My head is POUNDING.' },
  { t: 18.95, end: 20.2, text: 'So tired… I sleep all day.' },
  { t: 20.45, end: 22.3, text: 'Finally feel normal again. Mostly.' },
];

// The stamp on day 1 when the count reaches 18
export const STAMP = { t: 4.25, end: 6.0, big: '18 CANS A DAY', small: 'just to get a day\'s 2,000 kcal' };

// Fact cards (checked numbers; sources in the README). lines: [text, style]
export const FACTS = [
  { t: 7.0, end: 10.9, head: 'THE MATHS', lines: [['1,440 mg caffeine a day', 'big'], ['3.6x the safe limit (400 mg)', 'red'], ['18 small cans x 80 mg each', 'note']] },
  { t: 13.3, end: 15.95, head: 'EVERY DAY', lines: [['490 g of sugar', 'big'], ['16x the daily max (30 g)', 'red'], ['0 g protein: your body', 'mid'], ['breaks down muscle', 'mid']] },
  { t: 17.35, end: 18.7, head: 'CAFFEINE WITHDRAWAL', lines: [['Headaches and tiredness', 'mid'], ['for about 2 to 9 days', 'mid']] },
  { t: 20.5, end: DURATION + 0.5, head: '1 MONTH LATER', check: true, lines: [['Sleep: back to normal', 'yes'], ['Energy: back', 'yes'], ['Muscle: slowly rebuilding', 'some'], ['Teeth: enamel never grows back', 'no']] },
];

// "FOLLOW FOR MORE" about halfway (standing rule), top-left, under the counter
export const FOLLOW = { t: 12.0, end: 14.6, text: 'FOLLOW FOR MORE' };

// The warning over the last scene (no separate end card: posted reels lost nearly everyone during end cards).
// The question "How many do you drink a day?" lives in the caption and the pinned comment.
export const WARN = { t: 22.35 };

// Eyelids: 1 = fully open. Keys [t, open]; eased between them.
export const LIDS = [
  [0, 1], [6.0, 1],
  [6.0, 1], [11.0, 1],                                                     // week 2: eyes wide open at 4 AM
  [11.0, 0.9], [12.0, 0.9], [12.08, 0.55], [12.3, 0.9], [16.0, 0.9],       // month 3: a wince
  [16.0, 0.85], [17.0, 0.85],
  [17.0, 0.8], [17.5, 0.9], [18.1, 0.78], [18.8, 0.85],                   // day 1 after: squinting through the headache
  [18.8, 0.7], [19.3, 0.62], [19.55, 0.05], [19.8, 0.05], [20.05, 0.6], [20.3, 0.6],   // week 1 after: heavy, a long blink
  [20.3, 1], [DURATION, 1],
];

// Sound cues (tools/sound.js reads these)
export const CUES = {
  fridge: 0.0,
  heart: [6.0, 11.0],               // fast, hard heartbeat
  tick: [6.0, 11.0],                // the clock
  brush: [11.0, 12.0],
  ow: 12.05,
  stamp: [STAMP.t],
  cards: FACTS.map((f) => f.t),
  follow: FOLLOW.t,
  binDrop: 16.55,
  throb: [17.0, 18.8],
  birds: [18.8, DURATION],
  crunch: [21.0, 23.05],
  warn: 22.35,
};
