// Single source of truth for the whole video: tempo, shot times, every word on screen,
// hit times and sound cues. Picture (shots.js, fx.js, hud.js) and sound (tools/music.js)
// all read from here, so every cut and hit lands on a beat.
//
// The song (added in Instagram, never in this folder): "addiction (Slowed)", LONOWN and Asenssia,
// Instagram's default selection. Measured at about 174.8 beats a minute with a beat at its very start.
// Its 8-bar phrases change at about 2.7 s, 13.7 s and 24.7 s (beats 8, 40, 72 here); its heaviest bass
// hits are near 23.4 and 25.4 s (beats 68 and 74). Video t = 0 is song t = 0.
export const FPS = 30;
// The tempo can be changed without touching anything else:  BPM=175 npm run all
const askedBpm = (typeof process !== 'undefined' && process.env && process.env.BPM) || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('bpm'));
export const BPM = Number(askedBpm) || 174.8;
export const BEAT = 60 / BPM;
export const LAYOUT = '';
/** a beat count -> seconds, on the nearest frame so a cut is never late */
export const RB = (n) => Math.round(n * BEAT * FPS) / FPS;
export const B = RB;
/** added to output file names when the tempo is not the usual one */
export const TAG = BPM === 174.8 ? '' : `-${BPM}bpm`;
export const BAR = BEAT * 4;
export const TOTAL = 76;                 // 19 bars
export const DURATION = RB(TOTAL);       // about 26.1 s. The video loops.
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

// ---- The numbers the video uses (rounded, typical; sources are in the README) ----
export const FACTS = { zeroTo100: 2.6, hp: '1,000', gears: 8, brakeFrom: 300, brakeTo: 80, brakeC: '1,000', g: 5, crew: 20, stop: 2.0, top: 350 };

// ---- The running order. b0 / b1 are beat numbers. ----
// speed: 1 = real speed, lower = slow motion, 0 = frozen. sec: which section (index into SECTIONS).
export const SHOTS = [
  // launch: the lights go out and it is gone
  { id: 'launch-head', b0: 0, b1: 2, sec: 0 },
  { id: 'launch-front', b0: 2, b1: 4, sec: 0 },
  { id: 'launch-side', b0: 4, b1: 6, sec: 0 },
  { id: 'launch-top', b0: 6, b1: 8, sec: 0 },
  // the engine, sliced open (the song's first change)
  { id: 'engine-xray', b0: 8, b1: 10, sec: 1 },
  { id: 'pistons', b0: 10, b1: 12, sec: 1 },
  { id: 'turbo', b0: 12, b1: 14, sec: 1 },
  { id: 'battery', b0: 14, b1: 16, sec: 1 },
  { id: 'revs', b0: 16, b1: 18, sec: 1 },
  // gears: one shift a beat on the steering wheel
  { id: 'wheel-a', b0: 18, b1: 20, sec: 2 },
  { id: 'onboard', b0: 20, b1: 22, sec: 2 },
  { id: 'gearbox', b0: 22, b1: 24, sec: 2 },
  { id: 'wheel-b', b0: 24, b1: 26, sec: 2 },
  { id: 'pass-side', b0: 26, b1: 28, sec: 2 },
  // downforce, and the world turns over on the song's second change
  { id: 'air-front', b0: 28, b1: 30, sec: 3 },
  { id: 'wing-front', b0: 30, b1: 32, sec: 3 },
  { id: 'wing-rear', b0: 32, b1: 34, sec: 3 },
  { id: 'press', b0: 34, b1: 36, sec: 3 },
  { id: 'roll-over', b0: 36, b1: 40, sec: 3 },
  { id: 'upside', b0: 40, b1: 44, sec: 3 },
  // braking in slow motion
  { id: 'approach', b0: 44, b1: 46, sec: 4, slowFrom: 45.2 },
  { id: 'disc', b0: 46, b1: 49, sec: 4, speed: 0.2 },
  { id: 'g-force', b0: 49, b1: 51, sec: 4, speed: 0.2 },
  { id: 'brake-wide', b0: 51, b1: 54, sec: 4, fastFrom: 51 },
  // the pit stop
  { id: 'pit-in', b0: 54, b1: 56, sec: 5 },
  { id: 'pit-freeze', b0: 56, b1: 58, sec: 5, speed: 0 },
  { id: 'pit-go', b0: 58, b1: 62, sec: 5, speed: 0.5 },
  { id: 'tyre-1', b0: 62, b1: 64, sec: 5, speed: 0.5, wheel: 1 },
  { id: 'tyre-2', b0: 64, b1: 66, sec: 5, speed: 0.5, wheel: 0 },
  { id: 'tyre-3', b0: 66, b1: 68, sec: 5, speed: 0.5, wheel: 3 },
  { id: 'tyre-4', b0: 68, b1: 70, sec: 5, speed: 0.5, wheel: 2 },
  { id: 'release', b0: 70, b1: 72, sec: 5 },
  // flat out past the camera (the song's third change), then the lights come on again: loop
  { id: 'flat-pass', b0: 72, b1: 74, sec: 6 },
  { id: 'lights', b0: 74, b1: 76, sec: 6 },
].map((s) => ({ ...s, t0: B(s.b0), t1: B(s.b1) }));

export function shotAt(t) {
  t = ((t % DURATION) + DURATION) % DURATION;
  for (const s of SHOTS) if (t >= s.t0 - 1e-6 && t < s.t1 - 1e-6) return s;
  return SHOTS[SHOTS.length - 1];
}
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
/** 1 = real speed .. 0 = frozen. */
export function speedAt(t) {
  const s = shotAt(t);
  if (s.slowFrom !== undefined) { const a = B(s.slowFrom); return t < a ? 1 : 1 - 0.8 * smooth((t - a) / (s.t1 - a)); }
  if (s.fastFrom !== undefined) return 0.2 + 0.8 * smooth((t - s.t0) / 0.5);
  return s.speed ?? 1;
}
export function speedTag(t) {
  const s = shotAt(t), v = speedAt(t);
  if (v === 0) return { text: 'FREEZE FRAME', mode: 'slow' };
  if (s.slowFrom !== undefined && t >= B(s.slowFrom)) return { text: 'SLOWING...', mode: 'slowing' };
  if (s.fastFrom !== undefined && v < 0.95) return { text: 'SPEEDING UP', mode: 'slowing' };
  if (v < 0.95) return { text: 'SLOW MOTION', mode: 'slow' };
  return { text: 'REAL SPEED', mode: 'real' };
}

// ---- Title: on screen inside the first second, readable with the sound off ----
export const TITLE = { t0: 0, out: B(7), y: 250, lines: [{ text: 'MACHINES AT FULL POWER #2', kind: 'tag', t: 0 }, { text: '0-100 KM/H', kind: 'huge', t: 0 }, { text: 'IN 2.6 SECONDS', kind: 'plate', t: B(1) }] };

// ---- Sections (one box in the top bar names the current one) ----
export const SECTIONS = ['LAUNCH', 'ENGINE', 'GEARS', 'DOWNFORCE', 'BRAKES', 'PIT STOP', 'FLAT OUT'].map((name, i) => ({ name, t: SHOTS.find((s) => s.sec === i).t0 }));

// ---- Huge words that slam in. at = left edge x and top y (1080x1920). ----
export const STAMPS = [
  { b: 14, len: 1.5, text: 'BOOST', style: 'green', at: [250, 330] },
  { b: 26, len: 2, text: 'FLAT OUT', style: 'white', at: [110, 330] },
  { b: 44, len: 1.2, text: 'BRAKE!', style: 'orange', at: [200, 1290] },
  { b: 70, len: 1, text: 'GO GO GO', style: 'green', at: [120, 330] },
  { b: 8, len: 2, text: '1,000 HP', style: 'yellow', at: [120, 1280] },
  { b: 16, len: 2, text: 'MAX REVS', style: 'orange', at: [90, 330] },
  { b: 18, len: 1, text: '8 GEARS', style: 'white', at: [130, 1290] },
  { b: 28, len: 2, text: 'DOWNFORCE', style: 'cyan', at: [70, 1290] },
  { b: 40, len: 2, text: 'UPSIDE', style: 'white', at: [150, 300] },
  { b: 41, len: 1, text: 'DOWN?!', style: 'yellow', at: [210, 480] },
  { b: 49, len: 2, text: '5 G', style: 'orange', at: [330, 1270] },
  { b: 62, len: 1, text: '1', style: 'white', at: [470, 1250] },
  { b: 64, len: 1, text: '2', style: 'white', at: [470, 1250] },
  { b: 66, len: 1, text: '3', style: 'white', at: [470, 1250] },
  { b: 68, len: 1, text: '4', style: 'yellow', at: [470, 1250] },
  { b: 72, len: 2, text: '350 KM/H', style: 'yellow', at: [110, 1280] },
].map((s) => ({ ...s, t: B(s.b), dur: B(s.b + s.len) - B(s.b) }));

// ---- Banners: a slanted strip under the top bar that names what we are looking at ----
export const BANNERS = [
  { b0: 8, b1: 10, text: 'SLICED OPEN' },
  { b0: 44, b1: 46, text: 'HARDEST BRAKING' },
  { b0: 54, b1: 56, text: 'THE PIT STOP' },
].map((s) => ({ ...s, t0: B(s.b0), t1: B(s.b1) }));

// ---- Labels with a leader line to a thing in the picture. anchor names come from shots.js ----
export const LABELS = [
  { b0: 8.6, b1: 10, text: 'ENGINE', anchor: 'engine', at: [600, 560], tab: 'white' },
  { b0: 10.3, b1: 12, text: 'PISTONS', anchor: 'pistons', at: [90, 560], tab: 'white' },
  { b0: 12.3, b1: 14, text: 'TURBO', anchor: 'turbo', at: [600, 560], tab: 'orange' },
  { b0: 14.3, b1: 16, text: 'BATTERY BOOST', anchor: 'battery', at: [110, 560], tab: 'green' },
  { b0: 14.6, b1: 16, text: 'ELECTRIC MOTOR', anchor: 'mguk', at: [420, 1180], tab: 'cyan' },
  { b0: 18.3, b1: 20, text: 'SHIFT LIGHTS', anchor: 'leds', at: [120, 560], tab: 'green' },
  { b0: 22.3, b1: 24, text: '8 GEARS INSIDE', anchor: 'gears', at: [110, 560], tab: 'white' },
  { b0: 30.3, b1: 32, text: 'FRONT WING', anchor: 'fw', at: [110, 560], tab: 'cyan' },
  { b0: 32.3, b1: 34, text: 'REAR WING', anchor: 'rw', at: [500, 560], tab: 'cyan' },
  { b0: 46.4, b1: 49, text: 'OVER 1,000 °C', anchor: 'disc', at: [100, 560], tab: 'orange' },
  { b0: 56.1, b1: 58, text: 'WHEEL GUN', anchor: 'gun', at: [560, 1250], tab: 'yellow' },
  { b0: 56.3, b1: 58, text: 'JACK', anchor: 'jack', at: [600, 560], tab: 'white' },
  { b0: 56.5, b1: 58, text: 'NEW TYRE', anchor: 'tyre', at: [90, 1450], tab: 'cyan' },
].map((s) => ({ ...s, t0: B(s.b0), t1: B(s.b1) }));

// ---- Fact chips: one or two short lines ----
export const CHIPS = [
  { b0: 10, b1: 14, lines: ['SMALL TURBO ENGINE', '+ A BATTERY BOOST'], y: 1250 },
  { b0: 24, b1: 26, lines: ['EACH SHIFT: A BLINK'], y: 1320 },
  { b0: 30, b1: 34, lines: ['AIR PUSHES IT', 'INTO THE TRACK'], y: 1300 },
  { b0: 41, b1: 44, lines: ['IN THEORY, IT COULD', 'DRIVE ON A CEILING'], y: 1310 },
  { b0: 51, b1: 54, lines: ['300 TO 80 KM/H', 'IN UNDER 3 SECONDS'], y: 1320 },
  { b0: 56, b1: 58, lines: ['ABOUT 20 CREW'], y: 1020 },
].map((s) => ({ ...s, t0: B(s.b0), t1: B(s.b1) }));

// ---- Readouts drawn by the HUD ----
// the 0-100 counter over the launch (its own clock: the car left 0.15 s before the first frame)
export const LAUNCH = { t0: 0, t1: B(8), lead: 0.15 };
// the rev counter in the engine section: climbs and maxes out at beat 16
export const REVS = { t0: B(8), max: B(16), t1: B(18) };
// gear shifts, one a beat
export const SHIFTS = Array.from({ length: 7 }, (_, i) => B(19 + i));         // into gears 2..8
export const GEARS_T = [B(18), B(28)];
// braking: the speed readout falls from 300 to 80
export const BRAKE = { t0: B(45.2), t1: B(53), from: 300, to: 80 };
// the pit stop timer: starts when the jacks go in, stops at 2.0 s as the car is let go
export const TIMER = { t0: B(58), t1: B(70), show: [B(58), B(69)] };
// the comment prompt, before the top speed is shown
export const GUESS = { t0: B(69), t1: B(72) };
// the follow card over the last bar (the loop is not broken: the lights keep coming on behind it)
export const ENDCARD = { t0: B(74), t1: B(76) };
// the start lights: one more unit lights on each of these beats; all go out at the loop
export const LIGHTS_ON = [74, 74.4, 74.8, 75.2, 75.6].map(B);

// ---- Hits. Every beat gets a punch (zoom + shake); these are the special ones. ----
// BIG = an impact frame (one frame in dark black and white). Only two, far apart, never on frame 1, never red.
export const BIG = [40, 72].map(B);
export const HITS = (() => {
  const list = [];
  const QUIET = [[45.2, 51], [56, 58], [74, 76]].map(([x, y]) => [B(x), B(y)]);
  for (let b = 0; b < TOTAL; b++) {
    const t = RB(b);
    const big = BIG.some((x) => Math.abs(x - t) < 0.01) || [8, 62, 64, 66, 68].includes(b);
    const quiet = QUIET.some(([x, y]) => t >= x - 0.01 && t < y - 0.01);
    list.push([t, big ? 1 : quiet ? 0.15 : b % 2 === 0 ? 0.7 : 0.45]);
  }
  for (const b of [0.5, 1.5, 2.5, 3.5, 19.5, 20.5, 21.5, 22.5, 23.5, 24.5, 25.5, 28.5, 29.5, 72.5, 73.5]) { const t = B(b); if (!list.some((h) => Math.abs(h[0] - t) < 0.05)) list.push([t, 0.32]); }
  return list.sort((a, b) => a[0] - b[0]);
})();
/** Colour-split glitch bursts: [time, length]. */
export const GLITCH = [[B(8), 0.1], [B(18), 0.08], [B(28), 0.1], [B(40), 0.16], [B(44), 0.08], [B(54), 0.1], [B(72), 0.14]];
/** Freeze frames: the picture holds still and gets a white border. */
export const FREEZES = [[B(56), B(58)]];
/** Speed lines round the edge of the frame: [t0, t1, strength] */
export const STREAKS = [[0, B(8), 0.8], [B(20), B(22), 0.7], [B(26), B(30), 0.9], [B(36), B(44), 0.7], [B(44), B(45.2), 0.9], [B(70), B(74), 1]];

// ---- Sound cues for tools/music.js ----
export const CUES = {
  muffle: [[B(45.2), B(51)], [B(56), B(58)]],
  stamps: STAMPS.map((s) => s.t), labels: LABELS.map((l) => l.t0),
};
