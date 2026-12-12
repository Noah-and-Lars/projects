// Single source of truth for the whole video: timing, speed, text and cues.
// Picture (scene.js, hud.js) and sound (tools/music.js) both read from here.
//
// 120 BPM, 30 fps  ->  one beat = 0.5 s = exactly 15 frames, one bar = 2 s.

export const FPS = 30;
export const BPM = 120;
export const BEAT = 60 / BPM;      // 0.5 s
export const BAR = BEAT * 4;       // 2 s
export const DURATION = 40;        // seconds (20 bars). The video loops.
export const W = 1080, H = 1920;   // output size
export const LOW_W = 270, LOW_H = 480; // 3D is drawn this small, then scaled 4x

// ---- The numbers the video is built around (typical, approximate) ----------
export const ROLLER_RPM = 960;     // roller brush: about 1,000 turns a minute
export const SIDE_RPM = 160;       // side brush: a few turns a second
export const LASER_HZ = 5;         // spinning laser: about 5 turns a second
export const ROBOT_SPEED = 30;     // cm per second at real speed
export const SLOW = 8;             // slow-motion factor. 960 / 8 = 120 = one roller turn per beat

// ---- Scene times (seconds) --------------------------------------------------
export const T = {
  hook: 0,        // real speed, title drops in
  slowing: 4,     // time slows down, camera dives under the floor
  reveal: 6,      // "SWEEPS, THEN SUCKS!" seen from underneath
  ch1: 8,         // 1 What grabs the dirt?
  ch2: 14,        // 2 Where does it go?
  ch3: 20,        // 3 How does it steer?
  ch4: 26,        // 4 How does it see?
  recap: 32,      // all the parts named in order
  outro: 36,      // back up to speed, then loops into the hook
  end: 40,
};

// Speed steps on the way back up: [time, slow-factor]
export const SPEEDUP = [[36, 8], [37, 4], [38, 2], [39, 1]];

const smooth = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };

/** How fast time is running at video time t. 1 = real speed, 1/8 = 8x slower. */
export function speedAt(t) {
  if (t < T.slowing) return 1;
  if (t < T.reveal) return Math.pow(SLOW, -smooth((t - T.slowing) / (T.reveal - T.slowing - 0.2)));
  if (t < T.outro) return 1 / SLOW;
  let f = SLOW;
  for (let i = 1; i < SPEEDUP.length; i++) {
    const [ts, to] = SPEEDUP[i];
    const from = SPEEDUP[i - 1][1];
    if (t >= ts - 0.12) f = from * Math.pow(to / from, smooth((t - (ts - 0.12)) / 0.24));
  }
  return 1 / f;
}

// "Sim time": how many real-world seconds have passed for the robot.
const STEP = 1 / 240;
const table = new Float64Array(Math.round(DURATION / STEP) + 2);
for (let i = 1; i < table.length; i++) table[i] = table[i - 1] + speedAt((i - 0.5) * STEP) * STEP;
export function simAt(t) {
  const x = Math.min(Math.max(t, 0), DURATION) / STEP;
  const i = Math.floor(x), f = x - i;
  return table[i] * (1 - f) + table[Math.min(i + 1, table.length - 1)] * f;
}
const SIM_END = simAt(DURATION);

/**
 * Distance the robot has driven along its path, in cm.
 * In the outro the world is "reset": distance runs up from negative numbers to
 * exactly 0 at t = 40, which is where it starts at t = 0. That is what makes
 * the loop seamless.
 */
export function distAt(t) {
  if (t >= T.outro) return ROBOT_SPEED * (simAt(t) - SIM_END);
  return ROBOT_SPEED * simAt(t);
}
/** Sim time that also runs backwards past zero in the outro (for spinning parts). */
export function spinTimeAt(t) {
  return t >= T.outro ? simAt(t) - SIM_END : simAt(t);
}

// ---- The path the robot drives ----------------------------------------------
// Straight along +z, then one gentle left curve in chapter 3 (to show steering),
// then straight again.
export const TURN_RADIUS = 20;
export const TRACK = 24.8;                 // distance between the two drive wheels
const D_ARC0 = distAt(T.ch3 + 0.5);
const D_ARC1 = distAt(T.ch4 - 0.25);
const ARC_ANGLE = (D_ARC1 - D_ARC0) / TURN_RADIUS;

/** Robot position and heading after driving d cm. heading 0 = facing +z. */
export function poseAt(d) {
  if (d <= D_ARC0) return { x: 0, z: d, heading: 0 };
  if (d <= D_ARC1) {
    const a = (d - D_ARC0) / TURN_RADIUS;
    return { x: TURN_RADIUS * (1 - Math.cos(a)), z: D_ARC0 + TURN_RADIUS * Math.sin(a), heading: a };
  }
  const a = ARC_ANGLE, r = d - D_ARC1;
  return {
    x: TURN_RADIUS * (1 - Math.cos(a)) + Math.sin(a) * r,
    z: D_ARC0 + TURN_RADIUS * Math.sin(a) + Math.cos(a) * r,
    heading: a,
  };
}
export const PATH = { D_ARC0, D_ARC1, ARC_ANGLE, D_START: distAt(T.outro), D_END: distAt(T.outro - 0.001) };

// ---- Top bar ------------------------------------------------------------------
export function speedTag(t) {
  if (t < T.slowing) return { text: 'REAL SPEED', mode: 'real' };
  if (t < T.reveal - 0.25) return { text: 'SLOWING...', mode: 'slowing' };
  if (t < T.outro) return { text: `${SLOW}x SLOWER`, mode: 'slow' };
  let f = SLOW;
  for (const [ts, to] of SPEEDUP) if (t >= ts) f = to;
  return f === 1 ? { text: 'REAL SPEED', mode: 'real' } : { text: `${f}x SLOWER`, mode: 'slow' };
}
export const COUNTER_LABEL = ['BRUSH', 'SPINS/MIN'];

// ---- Title (hook) ---------------------------------------------------------------
export const TITLE = {
  lines: [
    { t: 0.5, text: 'HOW DOES A', kind: 'plain' },
    { t: 1.0, text: 'ROBOT', kind: 'plate' },
    { t: 1.5, text: 'VACUUM', kind: 'plate' },
    { t: 2.0, text: 'WORK?', kind: 'plain' },
    { t: 2.5, text: '16 BRUSH SPINS A SECOND', kind: 'sub' },
  ],
  out: 3.7,
};

// ---- Banners ----------------------------------------------------------------------
export const BANNERS = [
  { t0: T.reveal, t1: T.ch1, text: 'SWEEPS, THEN SUCKS!' },
  { t0: T.ch1, t1: T.ch2, num: 1, text: 'WHAT GRABS THE DIRT?' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'WHERE DOES IT GO?' },
  { t0: T.ch3, t1: T.ch4, num: 3, text: 'HOW DOES IT STEER?' },
  { t0: T.ch4, t1: T.recap, num: 4, text: 'HOW DOES IT SEE?' },
  { t0: T.recap, t1: T.outro, text: 'ALL TOGETHER NOW' },
  { t0: T.outro, t1: 39.0, text: 'BACK UP TO SPEED' },
];

// ---- Part labels --------------------------------------------------------------------
// anchor = a named point on the model (see scene.js). at = where the label plate
// sits on the 1080x1920 screen. tab = colour of the little tab on the plate.
export const LABELS = [
  { t0: 9.0, t1: 11.2, text: 'SIDE BRUSH', anchor: 'sideBrush', at: [600, 1330], tab: 'yellow' },
  { t0: 11.5, t1: 14.0, text: 'ROLLER BRUSH', anchor: 'roller', at: [90, 1250], tab: 'blue' },

  { t0: 15.0, t1: 20.0, text: 'DUST BIN', anchor: 'bin', at: [40, 1010], tab: 'blue' },
  { t0: 16.0, t1: 20.0, text: 'FILTER', anchor: 'filter', at: [800, 1010], tab: 'yellow' },
  { t0: 17.0, t1: 20.0, text: 'FAN', anchor: 'fan', at: [110, 1340], tab: 'red' },

  { t0: 21.0, t1: 26.0, text: 'DRIVE WHEEL', anchor: 'wheelL', at: [50, 600], tab: 'blue' },
  { t0: 22.0, t1: 26.0, text: 'WHEEL MOTOR', anchor: 'motorR', at: [690, 1340], tab: 'red' },

  { t0: 27.5, t1: 32.0, text: 'SPINNING LASER', anchor: 'laser', at: [600, 1300], tab: 'red' },
  { t0: 29.0, t1: 32.0, text: 'ROOM MAP', anchor: 'mapDot', at: [90, 480], tab: 'yellow' },

  { t0: 32.5, t1: 36.0, text: 'SIDE BRUSH', anchor: 'sideBrush', at: [60, 600], tab: 'yellow' },
  { t0: 33.0, t1: 36.0, text: 'ROLLER', anchor: 'roller', at: [40, 850], tab: 'blue' },
  { t0: 33.5, t1: 36.0, text: 'DUST BIN', anchor: 'binR', at: [720, 1330], tab: 'blue' },
  { t0: 34.0, t1: 36.0, text: 'FAN', anchor: 'fan', at: [110, 1330], tab: 'red' },
  { t0: 34.5, t1: 36.0, text: 'WHEELS', anchor: 'wheelR', at: [840, 1100], tab: 'blue' },
  { t0: 35.0, t1: 36.0, text: 'LASER', anchor: 'laser', at: [760, 600], tab: 'red' },
  { t0: 35.5, t1: 36.0, text: 'BATTERY', anchor: 'battery', at: [820, 800], tab: 'yellow' },
];

// ---- Yellow fact boxes ------------------------------------------------------------------
export const FACTS = [
  { t0: 12.5, t1: 14.0, lines: ['SIDE BRUSH FLICKS IT IN,', 'ROLLER LIFTS IT UP'], at: [210, 1560] },
  { t0: 18.0, t1: 20.0, lines: ['FAN PULLS AIR THROUGH,', 'FILTER KEEPS THE DUST'], at: [230, 1560] },
  { t0: 23.5, t1: 26.0, lines: ['ONE WHEEL FASTER', '= IT TURNS'], at: [330, 1560] },
  { t0: 29.5, t1: 32.0, lines: ['LASER MEASURES THE ROOM', '5 TIMES A SECOND'], at: [200, 1560] },
];

// ---- Comic "pop" words --------------------------------------------------------------------
export const POPS = [
  { t: 7.0, dur: 0.8, text: 'FLICK!', anchor: 'sideBrush', off: [-560, -330], style: 'yellow' },
  { t: 10.0, dur: 0.8, text: 'FLICK!', anchor: 'sideBrush', off: [-560, -420], style: 'yellow' },
  { t: 23.0, dur: 3.0, text: 'FAST', anchor: 'wheelR', off: [-60, -330], style: 'yellow' },
  { t: 23.5, dur: 2.5, text: 'SLOW', anchor: 'wheelL', off: [-300, 150], style: 'blue' },
  { t: 37.0, dur: 0.9, text: 'x2!', at: [110, 640], style: 'yellow' },
  { t: 38.0, dur: 0.9, text: 'x2!', at: [110, 640], style: 'yellow' },
  { t: 39.0, dur: 0.9, text: 'REAL SPEED!', at: [150, 640], style: 'red' },
];

// ---- Cues shared with the soundtrack ----------------------------------------------------------
export const CUES = {
  chapters: [T.reveal, T.ch1, T.ch2, T.ch3, T.ch4, T.recap, T.outro],
  labels: LABELS.map((l) => l.t0),
  facts: FACTS.map((f) => f.t0),
  titleWords: TITLE.lines.map((l) => l.t),
  flicks: POPS.filter((p) => p.text === 'FLICK!').map((p) => p.t),
  doubles: [37, 38],
  realSpeed: 39,
};
