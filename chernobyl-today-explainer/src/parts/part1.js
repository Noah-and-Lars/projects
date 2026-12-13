// PART 1 of 3: THE FIRST HOURS.  Timing, camera, every word on screen and the sound cues.
// Picture and music both read this file. One bar = 1.6 s; every time below sits on a beat.
import { BAR, ROOM_AT, PRESS_AT } from '../timeline.js';

const R = (x, y, z) => [ROOM_AT[0] + x, ROOM_AT[1] + y, ROOM_AT[2] + z];
const P = (x, y, z) => [PRESS_AT[0] + x, PRESS_AT[1] + y, PRESS_AT[2] + z];

export const NUM = 1;
export const DURATION = 44.8;            // 28 bars

export const T = {
  hook: 0,          // the wrecked reactor tonight; title
  before: 3.2,      // 1986: the plant that night
  blast: 4.8,       //   01:23, reactor 4
  ch1: 6.4,         // 1  1986: who was told?
  moved: 8.0,       //   36 hours: the town is moved
  told: 9.6,        //   almost 3 days: the first statement
  spoke: 11.2,      //   18 days: the leader on television
  ch2: 12.8,        // 2  the same night, today
  site: 14.4,       //   inspectors and sensors are already there
  phone: 16.0,      //   an alert on every phone
  minutes: 17.6,
  ch3: 19.2,        // 3  who decides? the decision room
  table: 22.4,
  yard: 25.6,       //   machines and radiation troops first
  drone: 27.2,
  address: 28.8,    //   the live address
  hours: 30.4,
  ch4: 32.0,        // 4  what would not change
  smoke: 35.2,
  wind: 38.4,       // the wind turns north
  map: 40.0,
  card: 41.6,       // PART 2 COMING SOON
  end: 44.8,
};

// ---- the clock in the top bar: TIME SINCE THE BLAST ----
// 1986 runs in hours and days, today in minutes and hours. [video time, elapsed minutes]
const CLOCK_1986 = [[T.blast, 0], [T.ch1, 60], [T.moved, 36 * 60], [T.told, 68 * 60], [T.spoke, 18 * 24 * 60], [T.ch2, 18 * 24 * 60]];
const CLOCK_TODAY = [[T.ch2, 0], [T.site, 4], [T.phone, 8], [T.minutes, 12], [T.ch3, 45], [T.yard, 120], [T.address, 180], [T.ch4, 240], [T.card, 360]];
const lerpKeys = (keys, t) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [a, va] = keys[i - 1], [b, vb] = keys[i]; const d = Math.min(0.7, b - a), u = Math.max(0, (t - (b - d)) / d); return va + (vb - va) * u * u * (3 - 2 * u); } return keys[keys.length - 1][1]; };
/** era: '1986' | 'today'. scenario: show the SCENARIO chip. */
export function eraAt(t) {
  if (t >= T.before && t < T.ch2) return { era: '1986', scenario: false };
  return { era: 'today', scenario: true };
}
export function clockAt(t) {
  if (t < T.before || t >= T.card) return { text: '--:--', live: false };
  if (t < T.blast) return { text: '01:23', pre: true };
  if (t < T.ch2) { const m = lerpKeys(CLOCK_1986, t), h = Math.floor(m / 60); return { text: h < 72 ? `+${h} H` : `+${Math.floor(h / 24)} DAYS` }; }
  const m = Math.floor(lerpKeys(CLOCK_TODAY, t)); return { text: `+${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` };
}

// ---- camera. cut: true = hard cut. Other fields describe the world for that shot. ----
const HOOK = { pos: [150, 30, 225], look: [-18, 66, 0], fov: 46, block: 'wreck', kit: true };
export const KEYS = [
  { t: 0, ...HOOK },
  { t: 3.2, ...HOOK, pos: [144, 32, 218], ease: 'lin' },
  // 1986
  { t: 3.2, cut: true, pos: [236, 92, 336], look: [-90, 40, 0], fov: 42, block: 'whole', old: 1 },
  { t: 4.8, pos: [226, 90, 326], look: [-90, 40, 0], fov: 42, ease: 'lin' },
  { t: 4.8, cut: true, pos: [100, 94, 156], look: [-4, 44, 6], fov: 36, block: 'wreck', old: 1 },
  { t: 6.4, pos: [94, 91, 148], look: [-4, 44, 6], fov: 36, ease: 'lin' },
  { t: 6.4, cut: true, pos: [262, 22, 300], look: [-30, 62, 0], fov: 44, block: 'wreck', old: 1 },
  { t: 8.0, pos: [252, 24, 292], look: [-30, 62, 0], fov: 44, ease: 'lin' },
  { t: 8.0, cut: true, pos: [-216, 58, 262], look: [-60, 52, 0], fov: 44, block: 'wreck', old: 1 },
  { t: 9.6, pos: [-206, 60, 256], look: [-60, 52, 0], fov: 44, ease: 'lin' },
  { t: 9.6, cut: true, pos: [124, 124, 154], look: [-10, 74, 0], fov: 40, block: 'wreck', old: 1, then: true },
  { t: 11.2, pos: [118, 121, 148], look: [-10, 74, 0], fov: 40, ease: 'lin' },
  { t: 11.2, cut: true, pos: [-73, 52.4, 39], look: [-52, 48, 25], fov: 34, block: 'wreck', old: 1, then: true },
  { t: 12.8, pos: [-71, 51.8, 37.4], look: [-52, 48, 25], fov: 34, ease: 'lin' },
  // today
  { t: 12.8, cut: true, pos: [228, 10, 170], look: [16, 44, 16], fov: 50, block: 'wreck', kit: true },
  { t: 14.4, pos: [220, 11, 165], look: [16, 44, 16], fov: 50, ease: 'lin' },
  { t: 14.4, cut: true, pos: [140, 3.4, 122], look: [124, 1.8, 109], fov: 40, block: 'wreck', kit: true },
  { t: 16.0, pos: [138.4, 3.4, 120.6], look: [124, 1.9, 109], fov: 40, ease: 'lin' },
  { t: 16.0, cut: true, ...HOOK, dim: 0.62 },
  { t: 19.2, ...HOOK, pos: [146, 31, 221], dim: 0.62, ease: 'lin' },
  { t: 19.2, cut: true, pos: R(9.8, 5.3, 12.8), look: R(-2.5, 1.9, -5), fov: 50 },
  { t: 22.4, pos: R(8.8, 5.0, 11.6), look: R(-2.5, 1.9, -5), fov: 50, ease: 'lin' },
  { t: 22.4, cut: true, pos: R(-9.8, 3.5, 8.8), look: R(0.5, 1.1, 2.8), fov: 40 },
  { t: 25.6, pos: R(-9.0, 3.3, 8.2), look: R(0.5, 1.1, 2.8), fov: 40, ease: 'lin' },
  { t: 25.6, cut: true, pos: [178, 23, 152], look: [120, 2, 104], fov: 40, block: 'wreck', kit: true },
  { t: 27.2, pos: [174, 22, 149], look: [120, 2, 104], fov: 40, ease: 'lin' },
  { t: 27.2, cut: true, pos: [39, 87, 39.5], look: [30, 84.2, 30], fov: 40, block: 'wreck', kit: true },
  { t: 28.8, pos: [38, 86.6, 38.4], look: [30, 84.2, 30], fov: 40, ease: 'lin' },
  { t: 28.8, cut: true, pos: P(-1.25, 2.0, 10.8), look: P(0, 1.7, 0), fov: 36 },
  { t: 32.0, pos: P(-1.1, 2.0, 9.8), look: P(0, 1.7, 0), fov: 36, ease: 'lin' },
  // what would not change
  { t: 32.0, cut: true, pos: [100, 94, 156], look: [-4, 44, 6], fov: 36, block: 'wreck', kit: true },
  { t: 35.2, pos: [90, 88, 142], look: [-4, 46, 4], fov: 36, ease: 'lin' },
  { t: 35.2, cut: true, pos: [150, 36, 210], look: [-36, 150, 0], fov: 52, block: 'wreck', kit: true },
  { t: 38.4, pos: [146, 40, 204], look: [-40, 156, 4], fov: 52, ease: 'lin' },
  { t: 38.4, cut: true, pos: [330, 250, 440], look: [-40, 50, 0], fov: 44, block: 'wreck', kit: true },
  { t: 40.0, pos: [320, 256, 432], look: [-40, 50, 0], fov: 44, ease: 'lin' },
  { t: 40.0, cut: true, pos: [320, 256, 432], look: [-40, 50, 0], fov: 44, block: 'wreck', kit: true, dim: 0.72 },
  { t: 41.6, pos: [316, 258, 428], look: [-40, 50, 0], fov: 44, dim: 0.72, ease: 'lin' },
  { t: 41.6, cut: true, ...HOOK, dim: 0.74 },
  { t: 44.8, ...HOOK, dim: 0.74 },
];

// ---- words on screen ----
export const TITLE = {
  lines: [
    { t: 0, text: 'WHAT IF', kind: 'small' },
    { t: 0.2, text: 'CHERNOBYL', kind: 'plain' },
    { t: 0.5, text: 'HAPPENED', kind: 'small' },
    { t: 0.8, text: 'TODAY?', kind: 'plate' },
    { t: 1.6, text: 'PART 1: THE FIRST HOURS', kind: 'sub' },
  ],
  out: 3.1,
};
export const BANNERS = [
  { t0: T.before, t1: T.ch1, text: '26 APRIL 1986' },
  { t0: T.ch1, t1: T.ch2, num: 1, text: 'WHO WAS TOLD?' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'THE SAME NIGHT, TODAY' },
  { t0: T.ch3, t1: T.ch4, num: 3, text: 'WHO DECIDES?' },
  { t0: T.ch4, t1: T.wind, num: 4, text: 'WHAT WOULD NOT CHANGE' },
  { t0: T.wind, t1: T.card, text: 'THE WIND DECIDES' },
];
// the scoreboard along the bottom: 1986 against today (today's column is a scenario)
export const BOARD = {
  t0: T.ch1, t1: T.card,
  rows: [
    { label: 'PEOPLE MOVED', then: ['36 HOURS', T.moved], now: ['HOURS', T.table + 1.6] },
    { label: 'WORLD TOLD', then: ['3 DAYS', T.told], now: ['MINUTES', T.minutes] },
    { label: 'LEADER SPEAKS', then: ['18 DAYS', T.spoke], now: ['HOURS', T.hours] },
  ],
};
export const LISTS = [
  {
    t0: T.ch3 + 0.4, t1: T.table, y: 330, title: 'WOULD LIKELY DECIDE:',
    lines: [
      { t: T.ch3 + 0.8, ok: true, text: 'TELL THE WORLD' },
      { t: T.ch3 + 1.6, ok: true, text: 'SEND RADIATION TROOPS' },
      { t: T.ch3 + 2.0, ok: true, text: 'HAND OUT IODINE PILLS' },
      { t: T.ch3 + 2.4, ok: true, text: 'MOVE PEOPLE OUT' },
    ],
  },
  {
    t0: T.ch4 + 0.4, t1: T.wind, y: 330, title: 'STILL THE SAME:',
    lines: [
      { t: T.ch4 + 0.8, ok: false, text: 'SAME MATERIAL COMES OUT' },
      { t: T.ch4 + 1.6, ok: false, text: 'LAND STILL CONTAMINATED' },
      { t: T.smoke, ok: false, text: 'THE WIND DECIDES WHERE' },
      { t: T.smoke + 0.8, ok: false, text: 'RUMOURS AS FAST AS FACTS' },
    ],
  },
];
export const LABELS = [
  { t0: T.blast + 0.4, t1: T.ch1, text: 'REACTOR 4', anchor: 'core', at: [90, 620], tab: 'orange' },
  { t0: T.site + 0.3, t1: T.phone, text: 'RADIATION SURVEY TRUCK', anchor: 'survey', at: [60, 560], tab: 'cyan' },
  { t0: T.site + 0.7, t1: T.phone, text: 'DRONE', anchor: 'drone0', at: [700, 470], tab: 'yellow' },
  { t0: T.drone + 0.3, t1: T.address, text: 'SURVEY DRONE', anchor: 'drone2', at: [90, 560], tab: 'yellow' },
];
export const FACTS = [
  { t0: T.before + 0.4, t1: T.blast, lines: ['01:23 AT NIGHT. A SAFETY TEST', 'ON REACTOR 4 GOES WRONG'] },
  { t0: T.ch1 + 0.4, t1: T.moved, lines: ['THE TOWN 3 KM AWAY', 'IS NOT TOLD THAT NIGHT'] },
  { t0: T.moved + 0.4, t1: T.told, lines: ['49,000 PEOPLE ARE MOVED OUT', 'A DAY AND A HALF LATER'] },
  { t0: T.told + 0.4, t1: T.spoke, lines: ['ANOTHER COUNTRY\'S ALARMS', 'FOUND IT BEFORE ANY STATEMENT'] },
  { t0: T.spoke + 0.4, t1: T.ch2, lines: ['MEANWHILE SOLDIERS CLEAR', 'THE ROOFS BY HAND'] },
  { t0: T.site + 0.2, t1: T.phone, lines: ['FACT: UN NUCLEAR INSPECTORS', 'ARE STATIONED AT THIS SITE'] },
  { t0: T.minutes + 0.4, t1: T.ch3, lines: ['PHONES, SENSORS, SATELLITES:', 'NO ONE COULD KEEP IT QUIET'] },
  { t0: T.table + 0.4, t1: T.yard, lines: ['WARNING OTHER COUNTRIES IS A', 'TREATY DUTY, WRITTEN IN 1986'] },
  { t0: T.yard + 0.4, t1: T.drone, lines: ['RADIATION TROOPS AND MACHINES', 'MEASURE BEFORE PEOPLE GO IN'] },
  { t0: T.wind + 0.4, t1: T.map, lines: ['IN 1986 THE FIRST CLOUD', 'DRIFTED NORTH-WEST'] },
];
export const POPS = [
  { t: T.blast, dur: 1.5, text: 'REACTOR 4', at: [110, 420], style: 'white', big: true },
  { t: T.moved, dur: 1.5, text: '36 HOURS', at: [110, 420], style: 'yellow', big: true },
  { t: T.told, dur: 1.5, text: '3 DAYS', at: [110, 420], style: 'yellow', big: true },
  { t: T.told + 0.2, dur: 1.3, text: 'ALMOST', at: [120, 350], style: 'white', small: true },
  { t: T.spoke, dur: 1.5, text: '18 DAYS', at: [110, 420], style: 'yellow', big: true },
  { t: T.ch2, dur: 1.4, text: 'TODAY', at: [150, 420], style: 'cyan', big: true },
  { t: T.minutes, dur: 1.5, text: 'MINUTES', at: [110, 1020], style: 'cyan', big: true },
  { t: T.yard, dur: 1.3, text: 'MACHINES FIRST', at: [70, 420], style: 'cyan', mid: true },
  { t: T.hours, dur: 1.5, text: 'HOURS', at: [150, 420], style: 'cyan', big: true },
  { t: T.hours + 0.3, dur: 1.2, text: 'NOT 18 DAYS', at: [150, 580], style: 'white', mid: true },
  { t: T.wind, dur: 1.5, text: 'UNDER 20 KM', at: [70, 420], style: 'yellow', big: true },
  { t: T.wind + 0.3, dur: 1.2, text: 'TO THE NEAREST BORDER', at: [90, 580], style: 'white', small: true },
];
export const PHONE = { t0: T.phone, t1: T.ch3, alertAt: T.phone + 0.4 };
export const LOWER = { t0: T.address + 0.3, t1: T.ch4, title: 'PRESIDENT OF UKRAINE', sub: 'ADDRESS TO THE NATION' };
export const MAPS = [{
  t0: T.map, t1: T.card, tags: [['UA', 'UKRAINE'], ['BY', 'BELARUS'], ['RU', 'RUSSIA'], ['PL', 'POLAND']],
  cloud: (t) => ({ grow: (t - T.map) / 1.2 * 0.7, dir: [-270, -215] }), caption: ['AND THEN THE', 'NEIGHBOURS WAKE UP'],
}];
export const CARD = { t0: T.card, t1: T.end, part: 'PART 2', teaser: ['THE NEIGHBOURS:', 'WHO WOULD DO WHAT?'] };

export const HITS = [
  [0, 0.5], [0.2, 0.5], [0.8, 0.9], [1.6, 0.35],
  [T.before, 0.6], [T.blast, 1], [T.ch1, 0.7], [T.moved, 0.8], [T.told, 0.8], [T.spoke, 0.9],
  [T.ch2, 1], [T.site, 0.5], [T.phone, 0.6], [T.minutes, 0.9], [T.ch3, 0.7], [T.table, 0.5], [T.yard, 0.7], [T.drone, 0.5],
  [T.address, 0.6], [T.hours, 0.9], [T.ch4, 0.8], [T.smoke, 0.5], [T.wind, 0.9], [T.map, 0.6], [T.card, 0.9],
];

// ---- sound ----
export const CUES = {
  chapters: [T.ch1, T.ch2, T.ch3, T.ch4],
  cuts: [T.before, T.moved, T.told, T.spoke, T.site, T.phone, T.table, T.yard, T.drone, T.address, T.smoke, T.wind, T.map],
  labels: LABELS.map((l) => l.t0), facts: FACTS.map((f) => f.t0),
  ticks: LISTS.flatMap((l) => l.lines.map((x) => [x.t, x.ok])),
  titleWords: TITLE.lines.map((l) => l.t),
  bigHits: [T.blast, T.ch2, T.minutes, T.hours, T.wind, T.card],
  clockTicks: [T.ch1, T.ch2],            // a ticking clock between these times
  geiger: [[T.blast, T.ch1, 0.5], [T.ch4, T.wind, 1]],   // radiation-counter clicks [from, to, how busy]
  buzz: [T.phone + 0.4, T.phone + 1.0],  // phones buzzing
  chopper: [T.told, T.spoke],
  alarm: [0.0, T.ch2],                   // a far-off siren starts here
};
// what each bar of music plays (see tools/music.js)
export const PLAN = [
  ['full'], ['full'],                                              // hook
  ['dark'], ['stop'],                                              // 1986: the plant, the blast
  ['dark', { tick: true }], ['dark', { tick: true }], ['dark', { tick: true, heavy: true }], ['build'],   // who was told?
  ['full', { tune: false }], ['full'], ['half', { thin: true }], ['half', { heavy: true, fill: true }],   // today
  ['half', { tune: true }], ['half', { tune: true }], ['half', { tune: true, heavy: true }], ['half', { tune: true, heavy: true, fill: true }],   // the decision room
  ['full', { tune: false }], ['full'],                             // machines first
  ['half', { tune: true, voice: 0.5 }], ['half', { tune: true, voice: 0.5, fill: true }],   // the address
  ['slow'], ['slow'], ['dark', { tick: true }], ['build'],        // what would not change
  ['full', { big: true }], ['full'],                               // the wind
  ['stop'], ['half', { thin: true, fill: true }],                  // the card
];
if (PLAN.length !== Math.round(DURATION / BAR)) throw new Error('PLAN needs one entry per bar');
