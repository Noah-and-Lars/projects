// PART 2 of 3: THE NEIGHBOURS.  Timing, camera, every word on screen and the sound cues.
// Real countries are named here. Every line on a country card is marked FACT, TREATY DUTY or
// SCENARIO, and each one is listed with its source in the README. Checked 13 December 2026:
// re-check before posting. Leaders are shown by office only, never by name.
import { BAR, ROOM_AT } from '../timeline.js';

const R = (x, y, z) => [ROOM_AT[0] + x, ROOM_AT[1] + y, ROOM_AT[2] + z];

export const NUM = 2;
export const DURATION = 51.2;            // 32 bars

export const T = {
  hook: 0,          // the map, the cloud, the title
  then: 3.2,        // 1  1986: who warned the neighbours?
  sweden: 4.8,      //   the map: another country's alarms
  later: 6.4,
  ch2: 8.0,         // 2  today: who is told?  Ukraine
  ukraine: 9.6,
  belarus: 12.8,
  russia: 17.6,
  poland: 22.4,
  trio: 25.6,       // Slovakia, Hungary, Romania
  moldova: 28.8,
  ch3: 32.0,        // 3  how does help get in?
  convoy: 35.2,
  ch4: 38.4,        // 4  the army, then and now
  heli: 40.0,
  now: 41.6,
  zone: 43.2,
  hard: 44.8,       // the hard part
  card: 48.0,       // PART 3 COMING SOON
  end: 51.2,
};

export function eraAt(t) {
  if ((t >= T.then && t < T.ch2) || (t >= T.ch4 && t < T.now)) return { era: '1986', scenario: false };
  return { era: 'today', scenario: true };
}
export function clockAt(t) {
  if (t < T.then || t >= T.card) return { text: '--:--' };
  if (t < T.later) return { text: '+1 DAY' };
  if (t < T.ch2) return { text: '+2 DAYS' };
  if (t >= T.ch4 && t < T.now) return { text: '+5 MONTHS' };
  const keys = [[T.ch2, 20], [T.belarus, 40], [T.russia, 60], [T.poland, 90], [T.trio, 120], [T.moldova, 150], [T.ch3, 240], [T.now, 720], [T.hard, 1440]];
  let m = keys[0][1]; for (const [a, v] of keys) if (t >= a) m = v;
  return { text: m >= 1440 ? '+1 DAY' : `+${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` };
}

// ---- camera ----
const HOOK = { pos: [150, 30, 225], look: [-18, 66, 0], fov: 46, block: 'wreck', kit: true };
const WALL = { pos: R(0, 3.2, 11), look: R(0, 2.6, -7), fov: 46 };
const WIDE = { pos: R(9.8, 5.3, 12.8), look: R(-2.5, 1.9, -5), fov: 50 };
const TABLE = { pos: R(-9.8, 3.5, 8.8), look: R(0.5, 1.1, 2.8), fov: 40 };
const HIGH = { pos: [330, 250, 440], look: [-40, 50, 0], fov: 44, block: 'wreck', kit: true };
export const KEYS = [
  // the opening: the plant from high above, smoke drifting away (its own shot, not part 1's)
  { t: 0, pos: [220, 200, 330], look: [-10, 158, 20], fov: 44, block: 'wreck', kit: true, dim: 0.3 },
  { t: 3.2, pos: [206, 192, 314], look: [-10, 152, 20], fov: 44, dim: 0.3, ease: 'lin' },
  // 1986
  { t: 3.2, cut: true, pos: [262, 22, 300], look: [-30, 62, 0], fov: 44, block: 'wreck', old: 1 },
  { t: 4.8, pos: [252, 24, 292], look: [-30, 62, 0], fov: 44, ease: 'lin' },
  { t: 4.8, cut: true, pos: [-216, 58, 262], look: [-60, 52, 0], fov: 44, block: 'wreck', old: 1, dim: 0.62 },
  { t: 8.0, pos: [-200, 62, 250], look: [-60, 52, 0], fov: 44, dim: 0.62, ease: 'lin' },
  // today: the decision room, then the cards
  { t: 8.0, cut: true, ...WIDE },
  { t: 9.6, ...WIDE, pos: R(9.2, 5.1, 12.2), ease: 'lin' },
  { t: 9.6, cut: true, ...TABLE, dim: 0.7 },
  { t: 12.8, ...TABLE, pos: R(-9.0, 3.3, 8.2), dim: 0.7, ease: 'lin' },
  { t: 12.8, cut: true, ...WALL, dim: 0.7 },
  { t: 17.6, ...WALL, pos: R(1.2, 3.2, 9.6), dim: 0.7, ease: 'lin' },
  { t: 17.6, cut: true, ...WIDE, dim: 0.7 },
  { t: 22.4, ...WIDE, pos: R(8.4, 5.0, 11.4), dim: 0.7, ease: 'lin' },
  { t: 22.4, cut: true, ...WALL, pos: R(-1.4, 3.2, 10), dim: 0.7 },
  { t: 25.6, ...WALL, pos: R(-0.6, 3.2, 9.2), dim: 0.7, ease: 'lin' },
  { t: 25.6, cut: true, ...TABLE, dim: 0.7 },
  { t: 28.8, ...TABLE, pos: R(-9.2, 3.4, 8.3), dim: 0.7, ease: 'lin' },
  { t: 28.8, cut: true, ...WIDE, dim: 0.7 },
  { t: 32.0, ...WIDE, pos: R(9.0, 5.1, 12.0), dim: 0.7, ease: 'lin' },
  // help
  { t: 32.0, cut: true, ...HIGH, dim: 0.66 },
  { t: 35.2, ...HIGH, pos: [322, 255, 433], dim: 0.66, ease: 'lin' },
  { t: 35.2, cut: true, pos: [396, 6, 180.5], look: [300, 7, 171], fov: 40, block: 'wreck', kit: true, convoyFrom: 35.2 },
  { t: 38.4, pos: [388, 6.5, 180.5], look: [292, 8, 171], fov: 40, ease: 'lin' },
  // the army
  { t: 38.4, cut: true, pos: [-73, 52.4, 39], look: [-52, 48, 25], fov: 34, block: 'wreck', old: 1, then: true },
  { t: 40.0, pos: [-71, 51.8, 37.4], look: [-52, 48, 25], fov: 34, ease: 'lin' },
  { t: 40.0, cut: true, pos: [124, 124, 154], look: [-10, 74, 0], fov: 40, block: 'wreck', old: 1, then: true },
  { t: 41.6, pos: [118, 121, 148], look: [-10, 74, 0], fov: 40, ease: 'lin' },
  { t: 41.6, cut: true, pos: [140, 3.4, 122], look: [124, 1.8, 109], fov: 40, block: 'wreck', kit: true },
  { t: 43.2, pos: [138.4, 3.4, 120.6], look: [124, 1.9, 109], fov: 40, ease: 'lin' },
  { t: 43.2, cut: true, pos: [574, 3.6, 318], look: [559, 1.6, 300], fov: 40, block: 'wreck', kit: true },
  { t: 44.8, pos: [572.6, 3.6, 316.6], look: [559, 1.6, 300], fov: 40, ease: 'lin' },
  // the hard part, and the card
  { t: 44.8, cut: true, ...HIGH, dim: 0.72 },
  { t: 48.0, ...HIGH, pos: [322, 255, 433], dim: 0.72, ease: 'lin' },
  { t: 48.0, cut: true, ...HOOK, dim: 0.74 },
  { t: 51.2, ...HOOK, dim: 0.74 },
];

// ---- words on screen ----
export const TITLE = {
  y: 190,
  lines: [
    { t: 0, text: 'WHAT IF', kind: 'small' },
    { t: 0.2, text: 'CHERNOBYL', kind: 'plain' },
    { t: 0.5, text: 'HAPPENED', kind: 'small' },
    { t: 0.8, text: 'TODAY?', kind: 'plate' },
    { t: 1.6, text: 'PART 2: THE NEIGHBOURS', kind: 'sub' },
  ],
  out: 3.1,
};
export const BANNERS = [
  { t0: T.then, t1: T.ch2, num: 1, text: 'WHO WARNED THEM?' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'TODAY: WHO DOES WHAT?' },
  { t0: T.ch3, t1: T.ch4, num: 3, text: 'HOW DOES HELP GET IN?' },
  { t0: T.ch4, t1: T.hard, num: 4, text: 'THE ARMY, THEN AND NOW' },
  { t0: T.hard, t1: T.card, text: 'THE HARD PART' },
];
const ALL = ['UA', 'BY', 'RU', 'PL', 'SK', 'HU', 'RO', 'MD'];
const WIND = [-300, -240];        // which way the example cloud drifts on the map (north-west, as in 1986)
const cloudFrom = (t0, rate, max = 1) => (t) => ({ grow: Math.min(max, Math.max(0, (t - t0) * rate)), dir: WIND });
const one = (code, t0, t1, extra = {}) => ({ t0, t1, y: 296, lit: [code].flat(), tags: [code].flat().map((c) => [c, '']), cloud: cloudFrom(T.ch2, 0.035, 0.95), note: 'EXAMPLE WIND', ...extra });
export const MAPS = [
  // the hook: flags pop up one by one while the cloud spreads
  { t0: 0, t1: T.then, y: 740, still: true, tags: (t) => ALL.filter((_, i) => t > 0.9 + i * 0.22).map((c) => [c, '']), cloud: cloudFrom(0.4, 0.32, 0.9) },
  // 1986: the cloud reaches the top of the map; nobody was warned
  { t0: T.sweden, t1: T.ch2, y: 330, tags: [['UA', ''], ['BY', ''], ['PL', '']], cloud: cloudFrom(T.sweden, 0.5, 1.5), links: [{ from: 'plant', to: [22.5, 57.3], color: 'sepia', dash: true, label: 'TO SWEDEN', dy: -150, dx: -120 }] },
  one('UA', T.ukraine, T.belarus),
  one('BY', T.belarus, T.russia, { links: [{ from: [30.1, 51.39], to: [30.1, 52.6], color: 'orange', dash: true }] }),
  one('RU', T.russia, T.poland),
  one('PL', T.poland, T.trio),
  one(['SK', 'HU', 'RO'], T.trio, T.moldova),
  one('MD', T.moldova, T.ch3),
  // help: closed from the north and by air; a route in from the west
  {
    t0: T.ch3 + 0.2, t1: T.convoy, y: 660, tags: [['UA', ''], ['BY', ''], ['PL', '']], note: 'EXAMPLE WIND', cloud: cloudFrom(T.ch2, 0.035, 0.95),
    links: (t) => [{ from: [30.1, 53.6], to: [30.1, 51.6], color: 'orange', dash: true, grow: (t - T.ch3 - 0.9) / 0.5 }, { from: [21.5, 51.2], to: [29.6, 51.1], color: 'cyan', grow: (t - T.ch3 - 2.0) / 0.9 }],
  },
  // the hard part
  { t0: T.hard, t1: T.card, y: 300, tags: ALL.map((c) => [c, '']), cloud: cloudFrom(T.hard - 2.4, 0.42, 1.25), note: 'EXAMPLE WIND', caption: ['NEIGHBOURS WHO ARE', 'NOT TALKING', 'STILL SHARE', 'THE SAME AIR'], capScale: 6, capStep: 0.4, capColors: ['white', 'white', 'yellow', 'yellow'] },
];
const item = (t, kind, ...lines) => ({ t, kind, lines });
export const CARDS = [
  { t0: T.ukraine, t1: T.belarus, codes: ['UA'], name: 'UKRAINE', office: 'PRESIDENT OF UKRAINE', items: [
    item(T.ukraine + 0.3, 'FACT', 'THE PLANT IS HERE, 100 KM', 'FROM THE CAPITAL'),
    item(T.ukraine + 1.0, 'DUTY', 'WARN EVERY NEIGHBOUR AT ONCE'),
    item(T.ukraine + 1.7, 'SCENARIO', 'ITS EMERGENCY SERVICE AND', 'RADIATION TROOPS WOULD', 'LIKELY LEAD THE RESPONSE'),
  ] },
  { t0: T.belarus, t1: T.russia, codes: ['BY'], name: 'BELARUS', office: 'PRESIDENT OF BELARUS', items: [
    item(T.belarus + 0.3, 'FACT', 'AMONG THE WORST HIT IN 1986'),
    item(T.belarus + 1.0, 'FACT', 'BORDER WITH UKRAINE CLOSED'),
    item(T.belarus + 1.7, 'FACT', 'DIRECT WARNING DEAL WITH', 'UKRAINE: BEING ENDED (2026)'),
    item(T.belarus + 2.6, 'SCENARIO', 'WOULD LIKELY RELY ON ITS OWN', 'SENSORS + UN NUCLEAR AGENCY'),
  ] },
  { t0: T.russia, t1: T.poland, codes: ['RU'], name: 'RUSSIA', office: 'PRESIDENT OF RUSSIA', items: [
    item(T.russia + 0.3, 'FACT', 'AT WAR WITH UKRAINE', 'SINCE 2022'),
    item(T.russia + 1.0, 'FACT', 'NO DIPLOMATIC TIES WITH IT'),
    item(T.russia + 1.7, 'FACT', 'IN THE SAME WARNING TREATY'),
    item(T.russia + 2.5, 'SCENARIO', 'CONTACT WOULD LIKELY GO VIA', 'THE UN NUCLEAR AGENCY'),
  ] },
  { t0: T.poland, t1: T.trio, codes: ['PL'], name: 'POLAND', office: 'PRIME MINISTER OF POLAND', items: [
    item(T.poland + 0.3, 'FACT', 'IN THE EU AND NATO'),
    item(T.poland + 0.8, 'FACT', 'MAIN AID ROUTE INTO UKRAINE'),
    item(T.poland + 1.4, 'SCENARIO', 'WOULD LIKELY PUBLISH', 'RADIATION READINGS IN HOURS', 'AND READY ITS IODINE PILLS'),
  ] },
  { t0: T.trio, t1: T.moldova, codes: ['SK', 'HU', 'RO'], name: '3 MORE NEIGHBOURS', office: 'SLOVAKIA, HUNGARY, ROMANIA', items: [
    item(T.trio + 0.3, 'FACT', 'ALL THREE: IN THE EU AND NATO'),
    item(T.trio + 0.8, 'FACT', 'BORDERS WITH UKRAINE OPEN'),
    item(T.trio + 1.4, 'SCENARIO', 'WOULD LIKELY PUBLISH', 'READINGS WITHIN HOURS:', 'EU LAW ASKS FOR FAST ALERTS'),
  ] },
  { t0: T.moldova, t1: T.ch3, codes: ['MD'], name: 'MOLDOVA', office: 'PRESIDENT OF MOLDOVA', items: [
    item(T.moldova + 0.3, 'FACT', 'EU CANDIDATE. BORDER OPEN'),
    item(T.moldova + 0.8, 'FACT', 'ROMANIA GAVE IT IODINE', 'PILLS IN 2022'),
    item(T.moldova + 1.4, 'SCENARIO', 'WOULD LIKELY ASK ITS', 'NEIGHBOURS FOR HELP AGAIN'),
  ] },
];
export const FLAGS = { t0: T.ch2, t1: T.card, list: [['UA', T.ukraine], ['BY', T.belarus], ['RU', T.russia], ['PL', T.poland], ['SK', T.trio], ['HU', T.trio + 0.2], ['RO', T.trio + 0.4], ['MD', T.moldova]] };
export const LISTS = [
  {
    t0: T.ch3 + 0.2, t1: T.convoy, y: 330, title: 'WAYS IN:',
    lines: [
      { t: T.ch3 + 0.5, ok: false, x: true, text: 'BY AIR: CLOSED SINCE 2022' },
      { t: T.ch3 + 1.1, ok: false, x: true, text: 'FROM THE NORTH: CLOSED' },
      { t: T.ch3 + 2.0, ok: true, text: 'FROM THE WEST: ROAD, RAIL' },
    ],
  },
  {
    t0: T.now + 0.2, t1: T.hard, y: 330, title: 'WOULD LIKELY SEND:',
    lines: [
      { t: T.now + 0.5, ok: true, text: 'RADIATION TROOPS' },
      { t: T.now + 1.1, ok: true, text: 'DRONES AND ROBOTS FIRST' },
      { t: T.zone + 0.2, ok: true, text: 'GUARDS FOR A CLOSED ZONE' },
    ],
  },
];
export const LABELS = [
  { t0: T.ch2 + 0.4, t1: T.ukraine, text: 'PRESIDENT OF UKRAINE', anchor: 'tableLeader', at: [90, 620], tab: 'yellow' },
  { t0: T.zone + 0.3, t1: T.hard, text: 'EDGE OF THE CLOSED ZONE', anchor: 'checkpoint', at: [90, 800], tab: 'cyan' },
];
export const FACTS = [
  { t0: T.then + 0.4, t1: T.sweden, lines: ['IN 1986 NO NEIGHBOUR', 'WAS WARNED'] },
  { t0: T.sweden + 0.5, t1: T.ch2, y: 1250, lines: ['A PLANT IN SWEDEN, OVER 1,000', 'KM AWAY, RAISED THE ALARM'] },
  { t0: T.convoy + 0.3, t1: T.ch4, lines: ['IN 2022 THE EU SENT UKRAINE', '5.5 MILLION IODINE TABLETS'] },
  { t0: T.ch4 + 0.4, t1: T.heli, lines: ['ABOUT 600,000 PEOPLE WERE', 'SENT TO CLEAN UP, MANY SOLDIERS'] },
  { t0: T.heli + 0.3, t1: T.now, lines: ['HELICOPTERS DROPPED', '5,000 TONNES ON THE REACTOR'] },
];
export const POPS = [
  { t: T.then, dur: 1.4, text: 'NOBODY', at: [150, 420], style: 'sepia', big: true },
  { t: T.later, dur: 1.5, text: '2 DAYS LATER', at: [70, 980], style: 'sepia', mid: true },
  { t: T.ch2, dur: 1.4, text: 'TODAY', at: [150, 420], style: 'cyan', big: true },
  { t: T.convoy, dur: 1.4, text: 'BY ROAD', at: [130, 420], style: 'cyan', big: true },
  { t: T.ch4, dur: 1.4, text: '600,000', at: [110, 420], style: 'sepia', big: true },
  { t: T.now, dur: 1.2, text: 'TODAY', at: [150, 1020], style: 'cyan', big: true },
];
export const CARD = { t0: T.card, t1: T.end, part: 'PART 3', teaser: ['THE COVER: CONCRETE', 'IN 1986. AND TODAY?'] };

export const HITS = [
  [0, 0.5], [0.2, 0.5], [0.8, 0.9], [1.6, 0.35],
  [T.then, 0.9], [T.sweden, 0.5], [T.later, 0.7], [T.ch2, 1], [T.ukraine, 0.6], [T.belarus, 0.8], [T.russia, 0.8], [T.poland, 0.7], [T.trio, 0.7], [T.moldova, 0.7],
  [T.ch3, 0.8], [T.convoy, 0.9], [T.ch4, 0.9], [T.heli, 0.6], [T.now, 0.9], [T.zone, 0.5], [T.hard, 0.9], [T.card, 0.9],
];

export const CUES = {
  chapters: [T.then, T.ch2, T.ch3, T.ch4],
  cuts: [T.sweden, T.ukraine, T.belarus, T.russia, T.poland, T.trio, T.moldova, T.convoy, T.heli, T.zone],
  labels: LABELS.map((l) => l.t0), facts: [...FACTS.map((f) => f.t0), ...CARDS.flatMap((c) => c.items.map((i) => i.t))],
  ticks: LISTS.flatMap((l) => l.lines.map((x) => [x.t, x.ok])),
  titleWords: TITLE.lines.map((l) => l.t),
  bigHits: [T.then, T.ch2, T.convoy, T.now, T.hard, T.card],
  geiger: [[0, T.then, 0.6], [T.hard, T.card, 0.8]],
  chopper: [T.heli, T.now],
  alarm: [0.0, T.ch2],
};
export const PLAN = [
  ['full'], ['full'],                                               // hook
  ['dark', { heavy: true }], ['dark'], ['build'],                   // 1986
  ['full', { tune: false }], ['full'], ['half', { fill: true }],    // today: Ukraine
  ['half', { tune: true }], ['half', { tune: true }], ['half', { tune: true, fill: true }],   // Belarus
  ['half', { thin: true }], ['half'], ['half', { fill: true }],     // Russia
  ['full', { tune: false }], ['full', { tune: false }],             // Poland
  ['full'], ['full'],                                               // Slovakia, Hungary, Romania
  ['half', { tune: true }], ['build'],                              // Moldova
  ['half', { thin: true }], ['half', { fill: true }], ['full'], ['full'],   // help
  ['dark', { heavy: true }], ['dark', { heavy: true }],             // the army in 1986
  ['full', { tune: false }], ['full', { big: true }],               // the army today
  ['slow'], ['build'],                                              // the hard part
  ['stop'], ['half', { thin: true, fill: true }],                   // the card
];
if (PLAN.length !== Math.round(DURATION / BAR)) throw new Error('PLAN needs one entry per bar, has ' + PLAN.length);
