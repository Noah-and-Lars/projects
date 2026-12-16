// Single source of truth for timing. Picture and sound both read this file.
export const FPS = 30;
export const DURATION = 25;          // seconds; the last 3 s run up to the slam on frame 0, so the video loops

// Scenes (hard cuts between them)
export const SCENES = [
  { id: 'snooze', t: 0, end: 8.0 },     // lying in bed: alarm, slam, eyes shut, alarm, slam... three times
  { id: 'lapse', t: 8.0, end: 16.0 },   // the same morning every day: a year, then 65 years, fly past the window
  { id: 'reveal', t: 16.0, end: 22.0 }, // the race stops: 8 MONTHS OF YOUR LIFE
  { id: 'again', t: 22.0, end: DURATION }, // next morning: the alarm rings again (= the run-up to frame 0)
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t && t < s.end) ?? SCENES[SCENES.length - 1];
// The snooze shot and the 'again' shot are one continuous take: 22..25 s is -3..0 s of it.
export const loopT = (t) => (t >= 22.0 ? t - DURATION : t);

// ---------------- the three snoozes (in loop time) ----------------
// Each: the alarm starts, the hand lifts and slams the big SNOOZE button. Each one quicker than the last.
export const SNOOZES = [
  { ring: -3.0, lift: -0.45, slam: 0.45, back: 1.05, add: 5, clock: '7:00' },
  { ring: 1.75, lift: 2.35, slam: 2.85, back: 3.3, add: 10, clock: '7:05' },
  { ring: 3.85, lift: 3.95, slam: 4.3, back: 4.65, add: 15, clock: '7:10' },
];
export const WAKE = { t: 5.3, clock: '7:15' };   // eyes open by themselves: 15 minutes gone

// Eyelids: 1 = fully open. Keys [loop time, open]; eased between them. Shut for half a second at most.
export const LIDS = [
  [-3.0, 1], [0.9, 1], [1.2, 0], [1.75, 0], [1.92, 1],                 // shut after snooze 1, snap open on alarm 2
  [3.15, 1], [3.4, 0], [3.85, 0], [4.0, 0.55], [4.55, 0.5], [4.72, 0], // shut after 2; only half open for 3
  [5.3, 0], [5.65, 0.8], [5.8, 0.62], [6.0, 1], [8.0, 1],
];

// ---------------- the time-lapse ----------------
// daysAt(t) = days gone since the first morning (16 Dec, 7:00). The first year races past in 3 s, speeding up
// all the time (you can still see the first mornings), then holds for a beat on "91 HOURS A YEAR", then the
// next 64 years race past in 3.5 s, and it stops dead at 65 years.
export const LAPSE = { t0: 8.0, yearEnd: 11.0, decT0: 12.2, end: 15.7, years: 65, k1: 2.1, r0: 300 };
const A1 = 365 / (Math.exp(LAPSE.k1 * (LAPSE.yearEnd - LAPSE.t0)) - 1);
const K2 = (() => {                                     // solve (r0/k)(e^(k*T) - 1) = the other 64 years
  const T = LAPSE.end - LAPSE.decT0, want = (LAPSE.years - 1) * 365;
  let lo = 0.01, hi = 5;
  for (let i = 0; i < 80; i++) { const k = (lo + hi) / 2; if ((LAPSE.r0 / k) * (Math.exp(k * T) - 1) > want) hi = k; else lo = k; }
  return (lo + hi) / 2;
})();
export function daysAt(t) {
  if (t <= LAPSE.t0) return 0;
  if (t <= LAPSE.yearEnd) return A1 * (Math.exp(LAPSE.k1 * (t - LAPSE.t0)) - 1);
  if (t <= LAPSE.decT0) return 365;
  if (t <= LAPSE.end) return 365 + (LAPSE.r0 / K2) * (Math.exp(K2 * (t - LAPSE.decT0)) - 1);
  return LAPSE.years * 365;
}
// Hand slams during the lapse (one per morning at first, quicker and quicker), then it just holds the button
export const LAPSE_SLAMS = [8.12, 8.55, 8.92, 9.24, 9.5, 9.72, 9.9];
export const HOLD_FROM = 10.05;

// Snoozed time: 15 minutes a day
export const MIN_PER_DAY = 15;
export const totalMinutes = (t) => MIN_PER_DAY * (1 + daysAt(t));

// Big call-outs in the middle of the screen
export const CALLOUTS = [
  { id: 'day', t: 8.05, end: 10.9, pre: '', hi: '15 MIN', post: ' A DAY', y: 560 },
  { id: 'year', t: 11.0, end: 12.25, pre: '', hi: '91 HOURS', post: ' A YEAR', y: 520 },
  { id: 'days', t: 11.45, end: 12.25, pre: '= nearly ', hi: '4 DAYS', post: '', y: 680, small: true },
  { id: 'life', t: 12.3, end: 14.0, pre: 'for ', hi: '65 YEARS', post: '', y: 560 },
];

// The reveal
export const REVEAL = { stop: 16.0, big: 16.35, sub: 16.8, tiles: 17.2, tileGap: 0.2 };

// The question at the end (over the alarm ringing again)
export const QUESTION = { t: 22.15 };

// Inner-thought subtitles (plain words, like the 1-hour-sleep video). Words appear one by one if `rate` is set.
export const SUBS = [
  { t: 0.12, end: 1.2, text: 'Five more minutes.' },
  { t: 2.0, end: 3.1, text: 'Five more…' },
  { t: 4.0, end: 4.62, text: '…five.' },
  { t: 5.9, end: 7.95, text: 'Only 15 minutes. No big deal.' },
  { t: 14.1, end: 15.95, text: '…wait. How much is that?' },
  { t: 18.2, end: 19.95, text: 'I could have done SO much.' },
  { t: 20.1, end: 21.9, text: 'Okay. Tomorrow I\'m getting up.' },
];

// Sound cues (tools/sound.js reads these)
export const CUES = {
  callouts: CALLOUTS.map((c) => c.t),
  fireworks: null,                     // worked out from the calendar in sound.js
};
