// Single source of truth for the whole video: timing, speed, text and cues.
// Picture (shots.js, hud.js) and sound (tools/music.js) both read from here.
//
// 120 BPM, 30 fps  ->  one beat = 0.5 s = exactly 15 frames, one bar = 2 s.

export const FPS = 30;
export const BPM = 120;
export const BEAT = 60 / BPM;      // 0.5 s
export const BAR = BEAT * 4;       // 2 s
export const DURATION = 40;        // seconds (20 bars). The video loops.
export const W = 1080, H = 1920;   // output size
export const LOW_W = 270, LOW_H = 480; // 3D is drawn this small, then scaled 4x

// ---- The numbers the video is built around (typical, rounded; see the README) ----
export const COOK_TIME = 120;      // seconds on the timer
export const FROZEN = -18;         // degrees C: a home freezer
export const HOT = 75;             // degrees C: piping hot

// ---- Scene times (seconds) --------------------------------------------------
export const T = {
  hook: 0,        // real speed: the meal goes in. Title slams in during the first second
  slam: 1.5,      //   the door shuts
  start: 2.0,     //   light on, plate turning
  slowing: 4,     // time slows down, the camera pushes in and the case turns see-through
  inside: 5,      //   "LOOK INSIDE!"
  ch1: 6,         // 1 What makes the waves?
  power: 8,       //   transformer and capacitor
  waves: 10,      //   the magnetron's aerial sends them out
  ch2: 12,        // 2 How do they get in?
  bounce: 14,     //   they bounce round the metal box
  screen: 16,     //   close-up of the door's screen
  ch3: 18,        // 3 Why does food get hot?
  micro: 20,      //   inside the food: water molecules
  flip: 22,       //   the wave's push reverses and they twist to follow
  heat: 24,       //   faster: they bump their neighbours, and that is heat
  ch4: 26,        // 4 Why does it spin?
  turn: 28,       //   fast forward: the plate carries the food through the hot spots
  recap: 32,      // all the parts named in order
  outro: 36,      // back up to speed
  ding: 38.5,     //   DING! the door opens on a hot meal
  again: 39.5,    //   hard cut back to the opening shot (the end joins the start)
  end: 40,
};

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
/** Straight-line steps through a list of [time, value]. */
function keyed(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [t0, v0] = keys[i - 1], [t1, v1] = keys[i]; return v0 + (v1 - v0) * ((t - t0) / (t1 - t0)); }
  return keys[keys.length - 1][1];
}

/** How fast time is running: 1 = real speed, 0 = deep slow motion, 2 = fast forward. For the meter and the sound. */
export function speedAt(t) {
  if (t >= T.again) return 1;
  if (t < T.slowing) return 1;
  if (t < T.inside) return 1 - smooth(ramp(t, T.slowing, T.inside));
  if (t < T.turn) return 0;
  if (t < T.turn + 0.3) return 2 * smooth(ramp(t, T.turn, T.turn + 0.3));
  if (t < T.recap - 0.3) return 2;
  if (t < T.recap) return 2 * (1 - smooth(ramp(t, T.recap - 0.3, T.recap)));
  if (t < T.outro) return 0;
  return smooth(ramp(t, T.outro, T.outro + 0.5));
}
export function speedTag(t) {
  if (t >= T.again || t < T.slowing) return { text: 'REAL SPEED', mode: 'real' };
  if (t < T.inside) return { text: 'SLOWING...', mode: 'slowing' };
  if (t < T.turn) return { text: 'SLOW MOTION', mode: 'slow' };
  if (t < T.recap) return { text: 'FAST FORWARD', mode: 'fast' };
  if (t < T.outro) return { text: 'SLOW MOTION', mode: 'slow' };
  if (t < T.outro + 0.5) return { text: 'SPEEDING UP', mode: 'slowing' };
  return { text: 'REAL SPEED', mode: 'real' };
}

/** Seconds of cooking done so far (what the oven's timer counts). */
export const cookAt = (t) => (t >= T.again ? 0 : keyed([[T.start, 0], [T.slowing, 2], [T.inside, 2.6], [T.turn, 3], [T.recap, 116.4], [T.outro, 117.4], [T.outro + 0.5, 118], [T.ding, COOK_TIME]], t));
/** What the oven's display shows. */
export function displayAt(t) {
  if (t >= T.again || t < T.slam + 0.25) return '12:00';
  if (t >= T.ding) return ' End';
  const left = Math.max(0, Math.ceil(COOK_TIME - cookAt(t) - 1e-6));
  return `${String(Math.floor(left / 60)).padStart(2, ' ')}:${String(left % 60).padStart(2, '0')}`;
}
/** The turntable's angle. About 6 turns a minute at real speed; the fast-forward stretch shows four turns. */
export const spinAt = (t) => (t >= T.again ? 0 : keyed([[T.start, 0], [T.start + 0.3, 0.1], [T.slowing, 1.17], [T.inside, 1.5], [T.ch4, 2.3], [T.turn, 2.36], [T.turn + 0.4, 2.9], [T.recap - 0.3, 2.36 + Math.PI * 8 - 0.5], [T.recap, 2.36 + Math.PI * 8], [T.outro, 2.36 + Math.PI * 8 + 0.1], [T.outro + 0.5, 2.36 + Math.PI * 8 + 0.3], [T.ding, 2.36 + Math.PI * 8 + 1.5]], t));
/** A clock for things that whirr (the fan): crawls in slow motion. */
export const whirrAt = (t) => (t >= T.again ? 0 : keyed([[T.start, 0], [T.slowing, 2], [T.inside, 2.5], [T.turn, 4.2], [T.recap, 12], [T.outro, 12.4], [T.ding, 14.6]], t));
/** Is the oven cooking? */
export const cookingAt = (t) => t >= T.start && t < T.ding;

// ---- hot and cold spots ----
// Waves bouncing round the box add up in some places and cancel in others. The places sit about
// half a wave (6 cm) apart and stay put while the plate turns under them.
export const SPOT_GAP = 6.1;
/** How strongly a place heats: +1 = middle of a hot spot, -1 = middle of a cold spot. x, z measured from the plate's centre. */
export const spotAt = (x, z) => Math.cos((Math.PI * x) / SPOT_GAP) * Math.cos((Math.PI * z) / SPOT_GAP);
// the middles of the meal's 8 patches, measured from the middle of the tray (see food.js)
export const PATCH_AT = [[-5.3, -3.8], [-5.3, 0], [-5.3, 3.8], [0.1, -3.8], [0.1, 0], [0.1, 3.8], [5.6, -2.85], [5.6, 2.85]];
const patchSpot = (i, spin) => { const [x, z] = PATCH_AT[i]; return spotAt(x * Math.cos(spin) + z * Math.sin(spin), -x * Math.sin(spin) + z * Math.cos(spin)); };

/** Per patch of the meal (8 patches): how frosty and how hot it looks. */
export function mealAt(t) {
  if (t >= T.again || t < T.ch3) return { frost: 1, heat: 0, steam: 0 };
  const thaw = 1 - 0.15 * ramp(t, T.ch3, T.ch4);
  const frost = [], heat = [], HOT_PATCH = PATCH_AT.map((_, i) => patchSpot(i, spinAt(T.ch4 + 1)) > 0);      // which patches sit in a hot spot before the plate turns
  for (let i = 0; i < 8; i++) {
    if (HOT_PATCH[i]) { frost.push(thaw * (1 - ramp(t, T.ch4 + 0.3, T.ch4 + 1.5))); heat.push(0.75 * ramp(t, T.ch4 + 0.5, T.turn) - 0.5 * ramp(t, T.turn + 0.5, T.recap)); }
    else { frost.push(thaw * (1 - ramp(t, T.turn + 0.5, T.recap - 0.8))); heat.push(0.25 * ramp(t, T.turn + 1.5, T.recap)); }
  }
  return { frost, heat, steam: ramp(t, T.turn + 2, T.recap) };
}
/** The counter in the top bar: the food's temperature in degrees C (an average over the whole meal). */
export const tempAt = (t) => (t >= T.again ? FROZEN : keyed([[T.ch3, FROZEN], [T.micro, FROZEN], [T.ch4, -6], [T.turn, 8], [T.recap, 72], [T.outro, 72], [T.ding, HOT]], t));
export const COUNTER_LABEL = ['FOOD', 'DEG C'];

// ---- Title (hook): on screen inside the first second -------------------------------
export const TITLE = {
  lines: [
    { t: 0.07, text: 'HOW DOES A', kind: 'plain' },
    { t: 0.3, text: 'MICROWAVE', kind: 'plate' },
    { t: 0.55, text: 'HEAT FOOD?', kind: 'plain' },
    { t: 1.0, text: '2,450 MILLION WAVES A SECOND', kind: 'sub' },
  ],
  out: 3.6,
};

// ---- Banners ----------------------------------------------------------------------
export const BANNERS = [
  { t0: T.inside, t1: T.ch1, text: 'LOOK INSIDE!' },
  { t0: T.ch1, t1: T.ch2, num: 1, text: 'WHAT MAKES THE WAVES?' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'HOW DO THEY GET IN?' },
  { t0: T.ch3, t1: T.ch4, num: 3, text: 'WHY DOES FOOD GET HOT?' },
  { t0: T.ch4, t1: T.recap, num: 4, text: 'WHY DOES IT SPIN?' },
  { t0: T.recap, t1: T.outro, text: 'ALL TOGETHER NOW' },
  { t0: T.outro, t1: T.ding, text: 'BACK UP TO SPEED' },
];

// ---- The tracker along the bottom ---------------------------------------------------
export const CHAIN = [
  { t: T.waves + 0.5, name: 'WAVES' },
  { t: T.screen + 1, name: 'TRAPPED' },
  { t: T.heat + 1, name: 'HEAT' },
  { t: T.turn + 2.5, name: 'SPIN' },
];
export const CHAIN_OUT = T.outro;

// ---- Part labels. anchor = a named point on the model (see scene.js); at = where the plate sits ----
export const LABELS = [
  { t0: 6.5, t1: T.power, text: 'MAGNETRON', anchor: 'magnetron', at: [80, 560], tab: 'cyan', bracket: 150 },
  { t0: 8.5, t1: T.waves, text: 'TRANSFORMER', anchor: 'transformer', at: [60, 1130], tab: 'orange' },
  { t0: 9.0, t1: T.waves, text: 'CAPACITOR', anchor: 'capacitor', at: [640, 1010], tab: 'yellow' },
  { t0: 10.5, t1: T.ch2, text: 'AERIAL', anchor: 'aerial', at: [620, 420], tab: 'cyan' },
  { t0: 11.0, t1: T.ch2, text: 'FAN KEEPS IT COOL', anchor: 'fan', at: [560, 1090], tab: 'white' },

  { t0: 12.5, t1: T.bounce, text: 'METAL TUNNEL', anchor: 'guide', at: [80, 520], tab: 'cyan' },
  { t0: 13.5, t1: T.bounce, text: 'INTO THE BOX', anchor: 'port', at: [70, 1100], tab: 'white' },
  { t0: 14.5, t1: T.screen, text: 'METAL WALLS', anchor: 'cavity', at: [60, 480], tab: 'white' },
  { t0: 16.3, t1: T.ch3, text: 'WAVE: 12 CM', anchor: 'bigWave', at: [60, 470], tab: 'cyan' },
  { t0: 16.6, t1: T.ch3, text: 'HOLES: 1-2 MM', anchor: 'hole', at: [80, 1110], tab: 'white' },
  { t0: 17.4, t1: T.ch3, text: 'LIGHT', anchor: 'light', at: [760, 640], tab: 'yellow' },

  { t0: 20.4, t1: T.flip, text: 'WATER MOLECULE', anchor: 'molecule', at: [300, 560], tab: 'white' },
  { t0: 20.9, t1: T.flip, text: '+ END', anchor: 'plusEnd', at: [760, 760], tab: 'yellow' },
  { t0: 21.3, t1: T.flip, text: '- END', anchor: 'minusEnd', at: [100, 1120], tab: 'cyan' },
  { t0: 22.3, t1: T.heat, text: "THE WAVE'S PUSH", anchor: 'arrow', at: [560, 1090], tab: 'cyan' },

  { t0: 26.6, t1: T.turn, text: 'HOT SPOT', anchor: 'hotSpot', at: [90, 520], tab: 'orange' },
  { t0: 27.1, t1: T.turn, text: 'COLD SPOT', anchor: 'coldSpot', at: [640, 1130], tab: 'cyan' },
  { t0: 28.6, t1: T.recap, text: 'TURNTABLE', anchor: 'plateRim', at: [640, 560], tab: 'white' },

  { t0: 32.3, t1: T.outro, text: 'TRANSFORMER', anchor: 'transformer', at: [600, 1250], tab: 'orange' },
  { t0: 32.8, t1: T.outro, text: 'MAGNETRON', anchor: 'magnetron', at: [760, 600], tab: 'cyan' },
  { t0: 33.3, t1: T.outro, text: 'TUNNEL', anchor: 'guide', at: [520, 380], tab: 'cyan' },
  { t0: 33.8, t1: T.outro, text: 'METAL BOX', anchor: 'cavity', at: [60, 470], tab: 'white' },
  { t0: 34.3, t1: T.outro, text: 'DOOR SCREEN', anchor: 'door', at: [40, 1110], tab: 'white' },
  { t0: 34.8, t1: T.outro, text: 'WATER', anchor: 'meal', at: [60, 760], tab: 'yellow' },
  { t0: 35.3, t1: T.outro, text: 'TURNTABLE', anchor: 'turntable', at: [300, 1250], tab: 'white' },
];

// ---- Fact boxes ------------------------------------------------------------------
export const FACTS = [
  { t0: 7.0, t1: T.power, lines: ['IT TURNS ELECTRICITY', 'INTO MICROWAVES'] },
  { t0: 9.2, t1: T.waves, lines: ['THEY BOOST THE POWER', 'TO ABOUT 4,000 VOLTS'] },
  { t0: 11.2, t1: T.ch2, lines: ['RADIO WAVES, ABOUT 12 CM LONG.', 'ABOUT 1,000 WATTS OF THEM'] },
  { t0: 12.8, t1: T.bounce, lines: ['A METAL TUNNEL LEADS THEM', 'INTO THE COOKING BOX'] },
  { t0: 14.8, t1: T.screen, lines: ['METAL REFLECTS MICROWAVES', 'LIKE A MIRROR REFLECTS LIGHT'] },
  { t0: 17.2, t1: T.ch3, lines: ['WAVES: TOO BIG FOR THE HOLES.', 'LIGHT IS FAR SHORTER. IT FITS'] },
  { t0: 18.6, t1: T.micro, lines: ['FOOD IS FULL OF WATER'] },
  { t0: 21.0, t1: T.flip, lines: ['ONE END IS A LITTLE +,', 'THE OTHER A LITTLE -'] },
  { t0: 22.6, t1: T.heat, lines: ["THE WAVE'S PUSH KEEPS REVERSING.", 'THE WATER TWISTS TO FOLLOW'] },
  { t0: 24.6, t1: T.ch4, lines: ['THEY BUMP THEIR NEIGHBOURS.', 'ALL THAT JOSTLING IS HEAT'] },
  { t0: 26.9, t1: T.turn, lines: ['BOUNCING WAVES ADD UP IN SOME', 'PLACES AND CANCEL IN OTHERS'] },
  { t0: 29.0, t1: T.recap, lines: ['THE PLATE CARRIES THE FOOD', 'THROUGH THE HOT SPOTS'] },
];

// ---- Pop words. big: a huge stamp across the screen; mid / small: smaller ---------------
export const POPS = [
  { t: T.slam, dur: 0.9, text: 'SLAM!', at: [120, 1010], style: 'yellow', big: true },
  { t: T.start, dur: 1.2, text: 'BZZZZZ', at: [300, 1290], style: 'cyan', mid: true },
  { t: T.slowing, dur: 1.0, text: 'SLOW DOWN', at: [90, 330], style: 'cyan', big: true },
  { t: T.power, dur: 1.0, text: 'POWER UP', at: [100, 330], style: 'yellow', big: true },
  { t: T.waves, dur: 1.2, text: 'WAVES!', at: [110, 760], style: 'cyan', big: true },
  { t: T.ch2 + 1, dur: 0.9, text: 'SEE INSIDE', at: [100, 330], style: 'cyan', big: true },
  { t: T.bounce, dur: 1.0, text: 'BOUNCE!', at: [110, 1010], style: 'cyan', big: true },
  { t: T.screen + 1, dur: 1.0, text: 'BOUNCED BACK', at: [80, 330], style: 'yellow', mid: true },
  { t: T.micro, dur: 1.0, text: 'ZOOM IN', at: [130, 330], style: 'white', big: true },
  { t: T.flip, dur: 0.45, text: 'FLIP!', at: [140, 330], style: 'yellow', big: true },
  { t: T.flip + 0.5, dur: 0.45, text: 'FLOP!', at: [470, 330], style: 'cyan', big: true },
  { t: T.flip + 1.0, dur: 0.45, text: 'FLIP!', at: [140, 330], style: 'yellow', big: true },
  { t: T.flip + 1.5, dur: 0.45, text: 'FLOP!', at: [470, 330], style: 'cyan', big: true },
  { t: T.heat, dur: 2.0, text: 'BILLIONS OF TIMES', at: [70, 330], style: 'yellow', mid: true },
  { t: T.heat + 0.25, dur: 1.75, text: 'A SECOND', at: [330, 420], style: 'white', mid: true },
  { t: T.heat + 1, dur: 1.0, text: 'HEAT!', at: [520, 760], style: 'orange', big: true },
  { t: T.ch4 + 1, dur: 1.0, text: 'UNEVEN!', at: [110, 330], style: 'orange', big: true },
  { t: T.turn, dur: 1.0, text: 'SPIN IT', at: [130, 330], style: 'white', big: true },
  { t: T.turn + 2.5, dur: 1.3, text: 'HOT ALL OVER', at: [90, 330], style: 'orange', mid: true },
  { t: T.outro + 1, dur: 1.3, text: 'ALMOST DONE...', at: [110, 330], style: 'white', mid: true },
  { t: T.ding, dur: 0.95, text: 'DING!', at: [150, 330], style: 'yellow', big: true },
];

// ---- Screen shake, flash and zoom punches: [time, strength 0..1]. 0.8 and up also flashes ----
export const HITS = [
  [0.07, 0.4], [0.3, 0.7], [0.55, 0.4],
  [T.slam, 1], [T.start, 0.4], [T.slowing, 0.6], [T.inside, 0.7],
  [T.ch1, 0.8], [T.power, 0.7], [T.waves, 0.9],
  [T.ch2, 0.8], [T.ch2 + 1, 0.5], [T.bounce, 0.7], [T.screen, 0.7], [T.screen + 1, 0.6],
  [T.ch3, 0.8], [T.micro, 0.9], [T.flip, 0.5], [T.flip + 0.5, 0.5], [T.flip + 1, 0.5], [T.flip + 1.5, 0.5], [T.heat, 0.7],
  [T.ch4, 0.8], [T.turn, 0.7], [T.recap, 0.8], [T.outro, 0.7], [T.ding, 1], [T.again, 0.6],
];

// ---- Cues shared with the soundtrack ----------------------------------------------------
export const CUES = {
  chapters: [T.ch1, T.ch2, T.ch3, T.ch4, T.recap],
  labels: LABELS.map((l) => l.t0),
  facts: FACTS.map((f) => f.t0),
  titleWords: TITLE.lines.map((l) => l.t),
  bigHits: [T.slam, T.waves, T.micro, T.ding],
  flips: [T.flip, T.flip + 0.5, T.flip + 1, T.flip + 1.5],
  ticks: CHAIN.map((c) => c.t),
};
