// Single source of truth for the whole video: tempo, shot times, every word on screen and the
// sound cues. Picture (shots.js, hud.js, fx.js) and sound (tools/music.js) all read from here.
//
// 120 BPM at 30 fps: one beat = 0.5 s = 15 frames, one bar = 2 s. 45 s = 90 beats.
export const FPS = 30;
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;
export const BPM = 120, BEAT = 60 / BPM, BAR = BEAT * 4;
export const DURATION = 45;
export const B = (n) => Math.round(n * BEAT * FPS) / FPS;

// ---- the numbers on screen (rounded; sources in the README; RE-CHECK ON POSTING DAY) ----
// The counter starts from roughly where the probe is in mid-December 2026 and climbs at its real
// speed (about 17 km every second), so over 45 seconds only the last digits move.
export const FACTS = {
  startKm: 25_940_000_000,
  kmPerSec: 17,
  billionKm: '26 BILLION KM',
  signal: 'ABOUT 1 DAY',
  speed: '17 KM/S',
  languages: '55',
  musicMin: '90',
  instrumentsOn: 2, instrumentsAll: 10,
  wattsPerYear: '4',
  silent: '2030s',
  starYears: '40,000',
  star: 'GLIESE 445',
};

// ---- the running order. t0/t1 in seconds (on beats). sec: 0 hook, 1 launch, 2 planets, 3 far, 4 record, 5 power, 6 drift, 7 end ----
export const SHOTS = [
  { id: 'hook', t0: 0, t1: B(6), sec: 0 },
  { id: 'ignite', t0: B(6), t1: B(9), sec: 1, old: true },
  { id: 'liftoff', t0: B(9), t1: B(13), sec: 1, old: true },
  { id: 'climb', t0: B(13), t1: B(16), sec: 1, old: true },
  { id: 'jupiter', t0: B(16), t1: B(21), sec: 2 },
  { id: 'saturn', t0: B(21), t1: B(25), sec: 2 },
  { id: 'away', t0: B(25), t1: B(28), sec: 2 },
  { id: 'far', t0: B(28), t1: B(40), sec: 3 },
  { id: 'toRecord', t0: B(40), t1: B(44), sec: 4 },
  { id: 'record', t0: B(44), t1: B(54), sec: 4 },
  { id: 'power', t0: B(54), t1: B(66), sec: 5 },
  { id: 'drift', t0: B(66), t1: B(80), sec: 6 },
  { id: 'end', t0: B(80), t1: B(90), sec: 7 },
];
export function shotAt(t) {
  t = ((t % DURATION) + DURATION) % DURATION;
  for (const s of SHOTS) if (t >= s.t0 - 1e-6 && t < s.t1 - 1e-6) return s;
  return SHOTS[SHOTS.length - 1];
}

// ---- words ----
export const TITLE = { t0: 0.1, out: B(5.5), lines: ['THE FARTHEST', "THING WE'VE", 'EVER SENT'], name: 'VOYAGER 1', nameT: B(1.5) };
export const COUNTER = [[0, B(6)]];                       // the distance counter is on screen in these spans
export const CHAPTERS = [
  { n: 1, text: 'HOW FAR IS IT NOW?', t0: B(28), t1: B(40) },
  { n: 2, text: "WHAT'S IT CARRYING?", t0: B(40), t1: B(54) },
  { n: 3, text: 'WHAT HAPPENS NEXT?', t0: B(54), t1: B(66) },
];
/** captions: a short line in a box. y = top edge (1080x1920). style: film (1977 card), plain, gold, big */
export const CAPTIONS = [
  { t0: B(6.5), t1: B(12.5), lines: ['SEPTEMBER 5, 1977'], y: 300, style: 'film' },
  { t0: B(9), t1: B(15.5), lines: ['THE LAUNCH'], y: 380, style: 'filmSmall' },
  { t0: B(16.5), t1: B(20.8), lines: ['JUPITER', 'MARCH 1979'], y: 1560, style: 'planet' },
  { t0: B(21.4), t1: B(24.8), lines: ['SATURN', 'NOVEMBER 1980'], y: 1560, style: 'planet' },
  { t0: B(25.2), t1: B(28), lines: ['THEN OUT, FOREVER.', `${FACTS.speed}`], y: 1560, style: 'planet' },
  // chapter 1
  { t0: B(30), t1: B(40), lines: [FACTS.billionKm], y: 470, style: 'big' },
  { t0: B(31.5), t1: B(40), lines: ['FROM THE SUN'], y: 580, style: 'plain' },
  { t0: B(33.5), t1: B(40), lines: ['ITS RADIO MESSAGES TAKE', 'A FULL DAY TO REACH US'], y: 1260, style: 'plain' },
  // chapter 2
  { t0: B(41), t1: B(44), lines: ['THE GOLDEN RECORD'], y: 1300, style: 'gold' },
  { t0: B(44.5), t1: B(54), lines: ['A MESSAGE FOR', 'ANYONE WHO FINDS IT'], y: 300, style: 'plain' },
  // chapter 3
  { t0: B(55), t1: B(66), lines: ['ITS NUCLEAR BATTERY', `LOSES ${FACTS.wattsPerYear} WATTS A YEAR`], y: 300, style: 'plain' },
  { t0: B(61.5), t1: B(66), lines: [`THE ${FACTS.silent}:`, 'IT GOES SILENT'], y: 1240, style: 'big' },
  { t0: B(62.5), t1: B(66), lines: ['(EXPECTED)'], y: 1440, style: 'small' },
  // the slow drift
  { t0: B(67), t1: B(79), lines: ['BUT IT KEEPS GOING.'], y: 300, style: 'plain' },
  { t0: B(71), t1: B(79), lines: [`IN ABOUT ${FACTS.starYears} YEARS`], y: 700, style: 'plain' },
  { t0: B(73), t1: B(79), lines: ['IT DRIFTS PAST', 'ANOTHER STAR'], y: 780, style: 'plain' },
  { t0: B(75), t1: B(79), lines: [`(${FACTS.star}, A RED DWARF)`], y: 950, style: 'small' },
];
/** the ending: typed out one line after another */
export const ENDING = { t0: B(80.5), out: B(88), lines: [["LONG AFTER WE'RE GONE...", B(80.5)], ['IT WILL STILL BE', B(82.5)], ['OUT THERE,', B(83.5)], ['CARRYING OUR VOICES.', B(84.5)]] };

// chapter 1: the radio message crossing the gap (a dot along a line, and a clock counting to 24 hours)
export const SIGNAL = { t0: B(34.5), t1: B(39.5) };
// chapter 2: what is on the record, one icon after another
export const RECORD_ICONS = [
  { t: B(46.5), icon: 'hello', lines: [`HELLO IN ${FACTS.languages}`, 'LANGUAGES'] },
  { t: B(47.5), icon: 'music', lines: [`${FACTS.musicMin} MINUTES`, 'OF MUSIC'] },
  { t: B(48.5), icon: 'rain', lines: ['RAIN'] },
  { t: B(49.5), icon: 'laugh', lines: ['LAUGHTER'] },
  { t: B(50.5), icon: 'heart', lines: ['A HEARTBEAT'] },
];
export const RECORD_OPEN = [B(44.6), B(46.2)];
// chapter 3: ten instrument lights. Eight are already off; the last two switch off at these times (the future)
export const LAMPS = { t0: B(57), offAt: [B(59.5), B(60.75)], note: 'ON TODAY' };

// ---- picture effects ----
/** zoom punches: [time, strength]. Only in the loud first third. */
export const HITS = (() => {
  const l = [];
  for (let b = 0; b < 28; b++) l.push([B(b), b % 4 === 0 ? 0.9 : b % 2 === 0 ? 0.45 : 0.25]);
  return l.filter(([t]) => !(t > B(6) && t < B(16)) || Math.abs(t - B(6)) < 0.01 || Math.abs(t - B(9)) < 0.01);
})();
/** whip-pan smears into these cuts */
export const WHIPS = [B(16), B(21), B(25)];
/** soft "film burn" at the end of the 1977 part */
export const BURN = [B(15.2), B(16)];

// ---- sound cues for tools/music.js ----
export const CUES = {
  ignite: B(6.6), liftoff: B(9), jupiter: B(16), saturn: B(21), away: B(25),
  ping: [B(34.5), B(39.5)],
  needle: B(44.6), icons: RECORD_ICONS.map((i) => [i.t, i.icon]),
  offs: [B(59.5), B(60.75)],
  typing: ENDING.lines.map((l) => l[1]),
};
