// Single source of truth for timing. Picture and sound both read this file.
export const FPS = 30;
export const DURATION = 26;          // seconds; the last shot (lying back on the bench) loops into frame 0

// Scenes (hard cuts between them). day: the corner counter; arm: arm size (1 = day 1); plates: a side on the bar
export const SCENES = [
  { id: 'bench1', t: 0, end: 2.3, day: 1, arm: 1.0, plates: 1 },
  { id: 'pull', t: 2.3, end: 3.75, day: [6, 14], arm: [1.05, 1.13] },
  { id: 'curl', t: 3.75, end: 5.4, day: [16, 30], arm: [1.15, 1.32] },
  { id: 'bench3', t: 5.4, end: 8.2, day: 90, arm: 1.5, plates: 3 },
  { id: 'bed', t: 8.2, end: 10.0, day: 91, arm: 1.52 },
  { id: 'bench6', t: 10.0, end: 12.0, day: 180, arm: 1.62, plates: 3 },
  { id: 'board', t: 12.0, end: 15.0, day: 183, arm: 1.62 },
  { id: 'payoff', t: 15.0, end: 24.6, day: 365, arm: 2.25 },
  { id: 'reset', t: 24.6, end: DURATION, day: 365, arm: 2.25, plates: 3 },
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t && t < s.end) ?? SCENES[SCENES.length - 1];
const lerpRange = (v, sc, t) => (Array.isArray(v) ? v[0] + (v[1] - v[0]) * Math.min(1, Math.max(0, (t - sc.t) / (sc.end - sc.t))) : v);
export const dayAt = (t) => { const sc = sceneAt(t); return Math.round(lerpRange(sc.day, sc, t)); };
export const armAt = (t) => { const sc = sceneAt(t); return lerpRange(sc.arm, sc, t); };

// Plain inner-thought subtitles. rate: words appear one by one.
export const SUBS = [
  { t: 0.35, end: 2.25, text: 'No rest days. No leg day. Let\'s GO.' },
  { t: 3.85, end: 5.35, text: 'Month 1… I\'m getting HUGE.' },
  { t: 5.75, end: 8.15, text: 'Why does everything ache? All the time?' },
  { t: 8.5, end: 9.95, text: '…and why can\'t I sleep?' },
  { t: 10.95, end: 11.95, text: 'OW. My shoulder.' },
  { t: 12.3, end: 14.95, text: 'Wait… I\'m getting WEAKER?' },
  { t: 15.25, end: 16.25, text: 'Day 365. Look at these ARMS.' },
  { t: 16.95, end: 17.95, text: '…oh no.' },
  { t: 18.3, end: 20.3, text: 'My legs never grew. Everything else did.', top: true },
];

// Fact cards (checked facts; sources in the README)
export const FACTS = [
  { t: 6.0, end: 8.15, y: 300, head: 'REAL FACT', lines: ['Muscles grow while', 'you REST, not while', 'you lift.'] },
  { t: 12.55, end: 14.95, y: 420, head: 'REAL FACT', lines: ['Train hard with no', 'recovery for months and', 'you can get WEAKER.'] },
];
// a label that points at the sore shoulder
export const OUCH = { t: 10.62, end: 11.95, text: 'OVERUSE' };
// the comic stamp when you look down
export const STAMP = { t: 16.55, end: 18.1, text: 'CHICKEN LEGS', small: '(exaggerated, obviously)' };
// "FOLLOW FOR MORE" about halfway (42-52% of the video), top-left under the day counter
export const FOLLOW = { t: 11.0, end: 13.6, text: 'FOLLOW FOR MORE' };
// end lines over the dimmed shot of your shadow
export const END = { t: 20.5, end: 24.6, lines: [{ t: 20.55, text: ['REST DAYS ARE', 'PART OF TRAINING.'] }, { t: 21.9, text: ['DO YOU SKIP', 'LEG DAY? 👇'] }] };

// Blinks / eyes: 1 = open. Keys [t, open]
export const LIDS = [
  [0, 1], [8.2, 1], [8.2, 0.7], [8.6, 0.85], [9.2, 0.85], [9.4, 0.4], [9.6, 0.85], [10.0, 0.85], [10.0, 1],
  [10.62, 1], [10.66, 0.55], [10.85, 1], [DURATION, 1],
];

// Bench reps: [down-start, up-end] times (bar at the chest at the middle)
export const REPS1 = [[0.95, 1.95]];
export const REPS3 = [[5.55, 6.85], [6.95, 8.15]];        // month 3: slow grinding reps
export const REPS6 = [[10.05, 10.62]];                     // month 6: the twinge at the bottom-to-up turn
export const PULLS = [[2.45, 3.05], [3.1, 3.7]];
export const CURLS = [[3.85, 4.35], [4.4, 4.9], [4.95, 5.4]];

// Sound cues (tools/sound.js reads these)
export const CUES = {
  grab: 0.18, unrack: 0.6, rack1: 2.05,
  pullCreak: [2.5, 3.15], dumbbell: 3.8, curlClink: [4.33, 4.88],
  bench3Grunt: [6.2, 7.5], ache: [5.6, 10.0], rack3: null,
  clock: [8.2, 10.0], phone: 8.3,
  twinge: 10.62, rackSlam: 10.95,
  marker: [12.4, 14.8], pointDown: 13.55,
  flex: 15.05, slide: 16.25, stamp: 16.55, scratch: 17.0,
  shadowFlex: 18.2, promptPop: [20.55, 21.9],
  lieBack: 24.65, loopGrab: 25.9,
  ticks: [2.3, 5.4],
};
