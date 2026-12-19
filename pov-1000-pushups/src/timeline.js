// Single source of truth for timing. Picture and sound both read this file.
export const FPS = 30;
export const DURATION = 18.4;          // ends ~2 s after the whale punchline and cuts straight back to frame 0 (day 1, bedroom)

// Places (hard cuts between them). big: the counter's pill. from/to: the running total during the scene.
// grow: how much bigger your arms are (0..1). sleeve: what you wear. red: sore red hands. tape: wrists taped.
export const SCENES = [
  { id: 'bed', t: 0, end: 4.0, big: 'DAY 1', from: 0, to: 1000, grow: 0, sleeve: 'tee', red: 0, tape: false, accent: '#ff9a6b' },
  { id: 'rain', t: 4.0, end: 7.0, big: 'WEEK 3', from: 20000, to: 21000, grow: 0.35, sleeve: 'rain', red: 0.1, tape: false, accent: '#4fd8ff' },
  { id: 'snow', t: 7.0, end: 10.0, big: 'MONTH 3', from: 90000, to: 91000, grow: 0.6, sleeve: 'puffer', red: 0.75, tape: false, accent: '#9ad0ff' },
  { id: 'beach', t: 10.0, end: 13.0, big: 'MONTH 6', from: 181000, to: 182000, grow: 0.8, sleeve: 'bare', red: 0.35, tape: true, accent: '#ffb23f' },
  { id: 'airport', t: 13.0, end: DURATION, big: 'DAY 365', from: 364000, to: 365000, grow: 1, sleeve: 'hoodie', red: 0.45, tape: true, accent: '#45e0a8' },
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t && t < s.end) ?? SCENES[SCENES.length - 1];

// ---- push-up rhythm (what you see; the counter races separately, a time-lapse) ----
// reps per second at time t (the first few on day 1 are real speed)
function rate(t) {
  const sc = sceneAt(t), u = t - sc.t;
  if (sc.id === 'bed') return 0.95 + 1.05 * Math.min(1, Math.max(0, (t - 1.4) / 1.6)) - 0.5 * Math.min(1, Math.max(0, (t - 3.2) / 0.6));
  if (sc.id === 'airport') return t < 15.3 ? 2.0 : 0;                // the last rep ends at the stamp
  return u < 0.35 ? 0.6 : 2.0;                                       // each place opens with a slow look up, then a blur of reps
}
// phase: number of reps done since the scene started (fraction = where in the rep). 0 = top (arms straight).
export function repPhase(t) {
  const sc = sceneAt(t);
  let ph = sc.id === 'bed' ? 0 : 0.0, x = sc.t; const dt = 1 / 240;
  for (; x + dt <= t; x += dt) ph += rate(x) * dt;
  return ph + rate(x) * (t - x);
}
// how far down you are: 0 = arms straight, 1 = chest near the floor
export const downAt = (t) => { const p = repPhase(t) % 1; return 0.5 - 0.5 * Math.cos(2 * Math.PI * p); };

// the running total shown in the counter
export function totalAt(t) {
  const sc = sceneAt(t);
  if (sc.id === 'bed') {
    const real = Math.floor(repPhase(Math.min(t, 1.6)) + 0.5);           // 1, 2: counted for real
    if (t < 1.6) return real;
    const x = Math.min(1, (t - 1.6) / 2.0);
    return Math.max(real, Math.min(1000, Math.round(real + (1000 - real) * Math.pow(x, 1.6))));
  }
  if (sc.id === 'airport') {
    const x = Math.min(1, Math.max(0, (t - 13.1) / 2.3));
    return Math.round(sc.from + (sc.to - sc.from) * (1 - Math.pow(1 - x, 1.8)));
  }
  const x = Math.min(1, Math.max(0, (t - sc.t - 0.3) / (sc.end - sc.t - 0.5)));
  return Math.round(sc.from + (sc.to - sc.from) * x);
}

// Inner-thought subtitles (plain words)
export const SUBS = [
  { t: 1.75, end: 2.75, text: '1,000 a day? Easy.' },
  { t: 3.05, end: 3.95, text: '…my arms are shaking.' },
  { t: 4.35, end: 6.9, text: 'Week 3. My arms are GROWING.' },
  { t: 7.3, end: 8.6, text: 'My hands are raw…' },
  { t: 8.75, end: 9.9, text: '…and I\'m ALWAYS hungry.' },
  { t: 10.9, end: 12.9, text: 'OW. My wrists. My elbows.' },
  { t: 13.3, end: 15.2, text: 'Day 365. The last one…' },
];

// Fact cards (checked numbers; sources in the README). lines: [text, style]
export const FACTS = [
  { t: 2.8, end: 3.95, head: 'EVERY SINGLE DAY', lines: [['1,000 push-ups', 'big'], ['= about 1 to 2 hours', 'red']] },
  { t: 11.25, end: 12.95, head: 'NO REST DAYS', lines: [['Overuse injuries:', 'mid'], ['wrists, elbows, shoulders', 'red']] },
];

// "OVERUSE": a pain flash at your left wrist
export const ZAP = { t: 10.75, end: 12.9 };

// The payoff: the total slams in, then a blue whale lands on your back.
export const STAMP = { t: 15.35 };
export const WHALE = { fall: 15.5, land: 16.15, line: 16.25 };

// "FOLLOW FOR MORE" about halfway (standing rule), top-left, under the counter
export const FOLLOW = { t: 8.0, end: 10.6, text: 'FOLLOW FOR MORE' };

// Sound cues (tools/sound.js reads these)
export const CUES = {
  cards: FACTS.map((f) => f.t),
  follow: FOLLOW.t,
  zap: ZAP.t,
  stamp: STAMP.t,
  whaleFall: WHALE.fall,
  whaleLand: WHALE.land,
  line: WHALE.line,
};
