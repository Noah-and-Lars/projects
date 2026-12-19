// Single source of truth for timing. Picture and sound both read this file.
// Based on a real 1962 cave experiment (sources in the README): in on 16 July for two months; when the team
// called "it's over" on 14 September (day 60), his own count said 20 August (day 35). 25 days had vanished.
export const FPS = 30;
export const DURATION = 18.8;          // ends ~2.4 s after the reveal: eyes close, then the loop starts on the black frame and the lamp click

// Scenes (hard cuts between some of them)
export const SCENES = [
  { id: 'start', t: 0, end: 3.5 },     // lamp clicks on, the first chalk mark
  { id: 'lapse', t: 3.5, end: 8.5 },   // sleep, wake, mark... faster and faster
  { id: 'awake', t: 8.5, end: 12.0 },  // a very long "day"
  { id: 'lapse2', t: 12.0, end: 13.1 },// the weeks blur
  { id: 'count', t: 13.1, end: 14.9 }, // counting the marks on the wall
  { id: 'door', t: 14.9, end: DURATION }, // the bolt, the door, the real date
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t && t < s.end) ?? SCENES[SCENES.length - 1];

export const LAMP_ON = 0.12;
// sleeps in the first time-lapse: [lamp off at, length]. At most 2 a second (flash rule), soft 2-frame fades.
export const SLEEPS = [[3.75, 0.32], [4.5, 0.28], [5.15, 0.24], [5.7, 0.22], [6.15, 0.2]];
// first mark drawn by hand
export const MARK1 = [1.75, 2.85];
export const LAPSE = [6.45, 8.4];      // lamp stays on, the marks race (my count 6 -> 20)
export const LAPSE2 = [12.0, 13.05];   // my count 20 -> 35
export const COUNT = [13.25, 14.55];   // the finger taps the 7 groups of five
export const REAL60 = 14.25;           // the hidden real count reaches 60
export const DOOR_T = { clank: 14.95, turn: [14.98, 15.38], open: [15.3, 16.0] };
export const REVEAL = { t: 16.75, stamp: 17.15, note: 17.5 };

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
// my count, as a smooth number (marks on the wall = floor of it)
export function myC(t) {
  if (t < MARK1[1]) return 0 + seg(t, MARK1[0], MARK1[1]);
  if (t < SLEEPS[0][0] + SLEEPS[0][1]) return 1;
  if (t < LAPSE[0]) { let n = 1; for (const [s, d] of SLEEPS) if (t >= s + d) n++; return n; }   // 6 after the 5 sleeps
  if (t < 12.0) return 6 + 14 * Math.pow(seg(t, LAPSE[0], LAPSE[1]), 1.3);
  return 20 + 15 * Math.pow(seg(t, LAPSE2[0], LAPSE2[1]), 1.15);
}
export const myDay = (t) => Math.max(1, Math.floor(myC(t) + 1e-6));
export const marksAt = (t) => Math.floor(myC(t) + 1e-6);
// the real day: runs ~1.7x faster than yours, plus the long "day" in the awake scene
export function realDay(t) {
  if (t < LAPSE[1]) return Math.max(1, 1 + Math.floor((myC(t) - 1) * 1.72));
  if (t < 12.0) return 33 + (t >= 9.7 ? 1 : 0) + (t >= 11.0 ? 1 : 0);
  if (t < REAL60) return Math.min(59, 35 + Math.floor(24 * Math.pow(seg(t, LAPSE2[0], LAPSE2[1] + 0.4), 0.9)));
  return 60;
}

// Inner-thought subtitles (plain words); `voice` = someone else speaking
export const SUBS = [
  { t: 1.7, end: 3.45, text: 'July 16. No clocks, no sun. I\'ll count the days myself.' },
  { t: 3.6, end: 6.3, text: 'Sleep. Wake up. One more mark.' },
  { t: 8.6, end: 11.9, text: 'Slept a bit. Just a normal day…' },
  { t: 13.2, end: 14.85, text: '35 marks. So it\'s August 20. Over halfway!' },
  { t: 15.75, end: 16.45, text: '"It\'s over. Time to come out."', voice: true },
  { t: 16.45, end: 17.4, text: '"Today is September 14."', voice: true },
];

// Fact cards (checked; sources in the README). lines: [text, style]
export const FACTS = [
  { t: 6.4, end: 8.45, head: 'NO SUN = NO RESET', lines: [['Daylight resets your body clock', 'mid'], ['every day. Without it, it drifts.', 'mid']] },
  { t: 9.0, end: 11.9, head: 'REAL CAVE STUDY, 1972', lines: [['36 hours awake, 12 asleep…', 'big'], ['and it felt like one normal day.', 'mid']] },
];

// "FOLLOW FOR MORE" about halfway (standing rule), top-left under the counter
export const FOLLOW = { t: 7.9, end: 10.4, text: 'FOLLOW FOR MORE' };

// Eyelids: 1 = open. Keys [t, open]. Sleeps close the eyes too (added in shots.js).
export const LIDS = [
  [0, 1], [8.5, 1], [9.6, 0.82], [10.4, 0.72], [10.7, 0.45], [10.95, 0.75], [11.6, 0.62], [12.0, 1],
  [DURATION - 0.38, 1], [DURATION - 0.05, 0], [DURATION, 0],
];

// Sound cues (tools/sound.js reads these)
export const CUES = {
  clicks: [LAMP_ON, ...SLEEPS.flatMap(([s, d]) => [s, s + d])],
  chalk: [MARK1, ...SLEEPS.map(([s, d]) => [s + d + 0.02, s + d + 0.12])],
  lapse: [LAPSE, LAPSE2],
  taps: Array.from({ length: 7 }, (_, i) => COUNT[0] + i * (COUNT[1] - COUNT[0]) / 6),
  real60: REAL60,
  heart: [12.9, 14.95],
  clank: DOOR_T.clank,
  turn: DOOR_T.turn[0],
  door: DOOR_T.open,
  outside: DOOR_T.open[0] + 0.1,
  voice: SUBS.filter((s) => s.voice).map((s) => [s.t + 0.05, s.end - 0.15]),
  reveal: REVEAL.t, stamp: REVEAL.stamp,
  cards: FACTS.map((f) => f.t),
  yawn: 10.6,
};
