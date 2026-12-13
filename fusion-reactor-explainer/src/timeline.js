// Single source of truth for the whole video: timing, text and cues.
// Picture (scene.js, hud.js) and sound (tools/music.js) both read from here.
//
// 150 BPM, 30 fps  ->  one beat = 0.4 s = exactly 12 frames, one bar = 1.6 s.

export const FPS = 30;
export const BPM = 150;
export const BEAT = 60 / BPM;      // 0.4 s
export const BAR = BEAT * 4;       // 1.6 s
export const DURATION = 54.4;      // seconds (34 bars). The video loops.
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

// ---- The numbers the video is built around (typical, rounded; see the README) ----
export const PLASMA_TEMP = 150;    // million degrees C
export const MAGNET_TEMP = -269;   // degrees C

// ---- Scene times (seconds) --------------------------------------------------
export const T = {
  hook: 0,          // the machine opened up, plasma burning. Title slams in
  closed: 3.2,      // hard cut: the whole machine, shut
  burst: 4.8,       //   the front slices fly off
  ch1: 6.4,         // 1 What is the fuel?
  inject: 8.0,      //   frozen pellets are fired in
  gas: 8.8,         //   a thin, cold gas fills the ring
  micro1: 9.6,      //   slow motion: two nuclei... push each other away
  bounce: 11.2,
  cold: 12.8,       //   back at the machine: it needs heat
  ch2: 14.4,        // 2 How hot?
  beam: 16.0,       //   heater 2: the beam gun
  waves: 17.6,      //   heater 3: microwaves
  hot: 19.2,        //   150 million degrees
  micro2: 20.8,     //   slow motion: this time they fuse
  fuse: 22.4,
  ch3: 24.0,        // 3 What holds it?
  rings: 25.6,      //   ring magnets and the centre magnet
  gap: 27.2,        //   the plasma never touches the wall
  coldPlant: 28.8,  //   the cold plant
  extremes: 30.4,   //   coldest next to hottest
  ch4: 33.6,        // 4 Where does the energy go? (slow motion: neutrons hit the wall)
  boiler: 36.8,     //   heat boils water
  turbine: 38.4,    //   steam spins a turbine
  generator: 40.0,  //   the turbine spins a generator
  power: 41.6,      //   electricity
  ch5: 43.2,        // 5 Is it real yet?
  notYet: 46.4,     //   no fusion plant powers the grid yet
  why: 48.8,        //   why people keep trying
  recap: 51.2,      // the whole chain
  outro: 52.8,      // back to the opening shot (the end joins the start)
  end: 54.4,
};

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const ramp = (t, a, b) => clamp01((t - a) / (b - a));

// The three slow-motion stretches.
export const SLOW = [[T.micro1, T.cold], [T.micro2, T.ch3], [T.ch4, T.boiler]];
/** 1 = real speed, 0 = deep slow motion (used for the meter, the motion and the sound). */
export function speedAt(t) {
  for (const [a, b] of SLOW) {
    if (t >= a - 0.4 && t < a) return 1 - smooth((t - (a - 0.4)) / 0.4);
    if (t >= a && t < b - 0.3) return 0;
    if (t >= b - 0.3 && t < b) return smooth((t - (b - 0.3)) / 0.3);
  }
  return 1;
}
export function speedTag(t) {
  for (const [a, b] of SLOW) {
    if (t >= a - 0.4 && t < a) return { text: 'SLOWING...', mode: 'slowing' };
    if (t >= a && t < b - 0.3) return { text: 'SUPER SLO-MO', mode: 'slow' };
    if (t >= b - 0.3 && t < b) return { text: 'SPEEDING UP', mode: 'slowing' };
  }
  return { text: 'REAL SPEED', mode: 'real' };
}

/** Is the camera inside the plasma, looking at single nuclei? 0 = no, 1 = first visit, 2 = second. */
export const microAt = (t) => (t >= T.micro1 && t < T.cold ? 1 : t >= T.micro2 && t < T.ch3 ? 2 : 0);

/** How far the machine is opened: 0 = shut, 1 = front slices gone. */
export function openAt(t) {
  if (t < T.closed) return 1;
  if (t < T.burst) return 0;
  const u = Math.min(1, (t - T.burst) / 0.45);
  return u * u * (3 - 2 * u);
}
/** Is there gas in the ring? 0..1 */
export function plasmaOnAt(t) {
  if (t < T.closed) return 1;
  if (t < T.gas) return 0;
  return ramp(t, T.gas, T.gas + 0.6);
}
/** How hot the plasma looks: 0 = thin violet gas, 1 = white-hot. */
export function hotAt(t) {
  if (t < T.closed) return 1;
  if (t < T.ch2) return 0;
  if (t < T.beam) return 0.22 * ramp(t, T.ch2 + 0.4, T.beam);
  if (t < T.waves) return 0.22 + 0.38 * ramp(t, T.beam + 0.3, T.waves);
  if (t < T.hot) return 0.6 + 0.4 * ramp(t, T.waves + 0.3, T.hot);
  return 1;
}
/** The counter in the top bar: plasma temperature in millions of degrees C. */
export function tempAt(t) {
  if (t < T.closed) return PLASMA_TEMP;
  if (t < T.ch2 + 0.4) return 0;
  if (t < T.beam) return 15 * ramp(t, T.ch2 + 0.4, T.beam);
  if (t < T.waves) return 15 + 65 * ramp(t, T.beam + 0.3, T.waves);
  if (t < T.hot) return 80 + 70 * ramp(t, T.waves + 0.3, T.hot);
  return PLASMA_TEMP;
}
/** How much the wall tiles glow with heat, 0..1. */
export function wallHeatAt(t) {
  if (t < T.closed) return 0.55;
  if (t < T.ch4) return 0.12 * hotAt(t);
  if (t < T.boiler) return 0.12 + 0.75 * ramp(t, T.ch4 + 0.4, T.boiler - 0.4);
  if (t < T.ch5) return 0.87;
  return 0.87 - 0.32 * ramp(t, T.ch5, T.ch5 + 1);
}
/** The power line is drawn as a see-through "plan" except while chapter 4 shows it working. 1 = solid. */
export function powerSolidAt(t) { return t >= T.boiler && t < T.notYet ? 1 : 0; }

export const COUNTER_LABEL = ['PLASMA', 'MILLION C'];

// ---- Title (hook) ---------------------------------------------------------------
export const TITLE = {
  lines: [
    { t: 0.1, text: 'A STAR', kind: 'plain' },
    { t: 0.4, text: 'IN A', kind: 'plain' },
    { t: 0.8, text: 'BOTTLE', kind: 'plate' },
    { t: 1.6, text: 'HOW A FUSION REACTOR WORKS', kind: 'sub' },
  ],
  out: 3.1,
};

// ---- Banners ----------------------------------------------------------------------
export const BANNERS = [
  { t0: T.ch1, t1: T.ch2, num: 1, text: 'WHAT IS THE FUEL?' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'HOW HOT?' },
  { t0: T.ch3, t1: T.ch4, num: 3, text: 'WHAT HOLDS IT?' },
  { t0: T.ch4, t1: T.ch5, num: 4, text: 'WHERE DOES THE ENERGY GO?' },
  { t0: T.ch5, t1: T.recap, num: 5, text: 'IS IT REAL YET?' },
  { t0: T.recap, t1: T.outro, text: 'THE WHOLE CHAIN' },
];

// ---- The tracker along the bottom ---------------------------------------------------
// state 'no' = a cross instead of a tick
export const CHAIN = [
  { t: T.inject, name: 'FUEL' },
  { t: T.hot, name: 'HEAT' },
  { t: T.extremes, name: 'MAGNETS' },
  { t: T.power, name: 'ENERGY' },
  { t: T.notYet, name: 'REAL?', state: 'no' },
];

// ---- Tick lists (chapter 5) -----------------------------------------------------------
export const LISTS = [
  {
    t0: T.ch5 + 0.4, t1: T.notYet, y: 330, title: 'MAGNET REACTORS SO FAR',
    lines: [
      { t: T.ch5 + 0.8, ok: true, text: 'FUSION: YES' },
      { t: T.ch5 + 1.6, ok: true, text: '150 MILLION C: YES' },
      { t: T.ch5 + 2.4, ok: false, text: 'MORE OUT THAN IN: NO' },
    ],
  },
  {
    t0: T.why, t1: T.recap, y: 330, title: 'WHY KEEP TRYING?',
    lines: [
      { t: T.why + 0.4, ok: true, text: 'NO CO2 FROM FUSION' },
      { t: T.why + 0.8, ok: true, text: 'CANNOT RUN AWAY' },
      { t: T.why + 1.2, ok: true, text: 'FUEL: WATER + LITHIUM' },
    ],
  },
];

// ---- Part labels. bracket: a targeting box of that size round the thing --------------
export const LABELS = [
  { t0: 3.5, t1: T.burst, text: 'ABOUT 30 M TALL', anchor: 'lidEdge', at: [90, 560], tab: 'white' },
  { t0: 4.0, t1: T.burst, text: 'PERSON', anchor: 'person', at: [640, 1500], tab: 'yellow' },

  { t0: 6.8, t1: T.gas, text: 'DEUTERIUM', anchor: 'tankD', at: [60, 560], tab: 'yellow' },
  { t0: 7.2, t1: T.gas, text: 'TRITIUM', anchor: 'tankT', at: [700, 470], tab: 'green' },
  { t0: 8.0, t1: T.gas, text: 'PELLET GUN', anchor: 'gun', at: [60, 1120], tab: 'pink' },
  { t0: 10.0, t1: T.cold, text: 'DEUTERIUM', anchor: 'nucD', at: [620, 560], tab: 'yellow' },
  { t0: 10.4, t1: T.cold, text: 'TRITIUM', anchor: 'nucT', at: [90, 1100], tab: 'green' },
  { t0: 13.0, t1: T.ch2, text: 'COLD, THIN GAS', anchor: 'plasma', at: [90, 640], tab: 'violet' },

  { t0: 14.8, t1: T.beam, text: 'CENTRE MAGNET', anchor: 'solenoid', at: [80, 470], tab: 'cyan' },
  { t0: 16.4, t1: T.waves, text: 'BEAM GUN', anchor: 'nbi', at: [80, 560], tab: 'lime' },
  { t0: 18.0, t1: T.hot, text: 'MICROWAVE TUBES', anchor: 'tubes', at: [470, 1090], tab: 'yellow' },
  { t0: 22.8, t1: T.ch3, text: 'HELIUM', anchor: 'nucHe', at: [600, 1120], tab: 'white' },
  { t0: 22.6, t1: 23.5, text: 'NEUTRON', anchor: 'nucN', at: [560, 470], tab: 'cyan' },

  { t0: 24.4, t1: T.rings, text: '18 D-MAGNETS', anchor: 'dcoil', at: [70, 1180], tab: 'cyan' },
  { t0: 26.0, t1: T.gap, text: 'RING MAGNETS', anchor: 'ring', at: [560, 470], tab: 'cyan' },
  { t0: 26.4, t1: T.gap, text: 'CENTRE MAGNET', anchor: 'solenoid', at: [60, 560], tab: 'cyan' },
  { t0: 27.6, t1: T.coldPlant, text: 'PLASMA', anchor: 'plasmaCut', at: [60, 560], tab: 'pink' },
  { t0: 27.9, t1: T.coldPlant, text: 'GAP', anchor: 'gapCut', at: [470, 1180], tab: 'white' },
  { t0: 29.2, t1: T.extremes, text: 'LIQUID HELIUM', anchor: 'coldTanks', at: [80, 560], tab: 'cyan' },
  { t0: 30.8, t1: T.ch4, text: 'MAGNET: -269 C', anchor: 'coilCut', at: [520, 470], tab: 'cyan' },
  { t0: 31.2, t1: T.ch4, text: 'PLASMA: 150 MILLION C', anchor: 'plasmaCut', at: [60, 1160], tab: 'pink' },

  { t0: 34.2, t1: T.boiler, text: 'NEUTRONS', anchor: 'neutron', at: [60, 560], tab: 'white' },
  { t0: 34.8, t1: T.boiler, text: 'WALL TILES', anchor: 'tileCut', at: [620, 1180], tab: 'orange' },
  { t0: 37.2, t1: T.turbine, text: 'BOILER', anchor: 'boiler', at: [600, 560], tab: 'orange' },
  { t0: 38.8, t1: T.generator, text: 'TURBINE', anchor: 'turbine', at: [80, 560], tab: 'green' },
  { t0: 40.4, t1: T.power, text: 'GENERATOR', anchor: 'generator', at: [80, 560], tab: 'yellow' },

  { t0: 51.4, t1: T.outro, text: 'FUEL', anchor: 'tankD', at: [760, 470], tab: 'yellow' },
  { t0: 51.6, t1: T.outro, text: 'HEAT', anchor: 'nbi', at: [800, 760], tab: 'lime' },
  { t0: 51.8, t1: T.outro, text: 'MAGNETS', anchor: 'solenoid', at: [60, 470], tab: 'cyan' },
  { t0: 52.0, t1: T.outro, text: 'HOT WALL', anchor: 'plasma', at: [60, 760], tab: 'orange' },
  { t0: 52.2, t1: T.outro, text: 'STEAM', anchor: 'boiler', at: [60, 1240], tab: 'white' },
  { t0: 52.4, t1: T.outro, text: 'POWER', anchor: 'generator', at: [700, 1240], tab: 'yellow' },
];

// ---- Fact boxes ------------------------------------------------------------------
export const FACTS = [
  { t0: 7.6, t1: T.micro1, lines: ['TWO HEAVY KINDS OF HYDROGEN.', 'ONE COMES FROM SEAWATER'] },
  { t0: 11.6, t1: T.cold, lines: ['BOTH CARRY THE SAME CHARGE,', 'SO THEY PUSH APART'] },
  { t0: 15.2, t1: T.beam, lines: ['IT DRIVES A HUGE CURRENT', 'THROUGH THE GAS. THAT HEATS IT'] },
  { t0: 16.8, t1: T.waves, lines: ['FAST ATOMS FIRED INTO THE GAS', 'PASS ON THEIR ENERGY'] },
  { t0: 18.4, t1: T.hot, lines: ['LIKE A MICROWAVE OVEN,', 'TUNED TO THE GAS'] },
  { t0: 19.8, t1: T.micro2, lines: ['10x HOTTER THAN', 'THE CENTRE OF THE SUN'] },
  { t0: 23.0, t1: T.ch3, lines: ['HOT ENOUGH TO HIT HARD:', 'THEY FUSE AND GIVE OUT ENERGY'] },
  { t0: 24.8, t1: T.rings, lines: ['A CAGE OF MAGNETISM', 'HOLDS THE PLASMA IN A RING'] },
  { t0: 26.6, t1: T.gap, lines: ['RINGS SHAPE IT.', 'THE CENTRE ONE ADDS A TWIST'] },
  { t0: 28.0, t1: T.coldPlant, lines: ['NOTHING SOLID COULD', 'TOUCH IT AND SURVIVE'] },
  { t0: 29.4, t1: T.extremes, lines: ['THE MAGNETS ARE CHILLED', 'TO ABOUT -269 C'] },
  { t0: 31.8, t1: T.ch4, lines: ['ONE OF THE COLDEST THINGS ON', 'EARTH, METRES FROM THE HOTTEST'] },
  { t0: 34.6, t1: T.boiler, lines: ['NEUTRONS CARRY 80% OF THE', 'ENERGY. MAGNETS CANNOT HOLD THEM'] },
  { t0: 37.4, t1: T.turbine, lines: ['IN A POWER PLANT, THAT HEAT', 'WOULD BOIL WATER'] },
  { t0: 39.0, t1: T.generator, lines: ['STEAM SPINS THE BLADES'] },
  { t0: 40.6, t1: T.power, lines: ['SPINNING MAGNETS', 'MAKE ELECTRICITY'] },
  { t0: 47.0, t1: T.why, lines: ['NO FUSION PLANT POWERS HOMES.', 'FIRST ONES: PLANNED FOR THE 2030s'] },
];

// ---- Pop words. big: true = a huge stamp across the screen -------------------------
export const POPS = [
  { t: T.closed, dur: 1.2, text: 'THE BOTTLE', at: [110, 330], style: 'white', big: true },
  { t: T.burst, dur: 1.2, text: 'OPEN IT!', at: [130, 330], style: 'yellow', big: true },
  { t: T.inject, dur: 0.7, text: 'FIRE!', at: [540, 900], style: 'pink', big: true },
  { t: T.gas, dur: 0.8, text: 'FUEL IN', at: [150, 330], style: 'violet', big: true },
  { t: T.micro1, dur: 0.9, text: 'SLO-MO!', at: [150, 330], style: 'cyan', big: true },
  { t: T.bounce, dur: 1.2, text: 'TOO SLOW!', at: [110, 330], style: 'yellow', big: true },
  { t: T.cold, dur: 1.4, text: 'IT NEEDS HEAT', at: [80, 1180], style: 'yellow', mid: true },
  { t: T.ch2 + 0.4, dur: 1.0, text: 'HEATER 1', at: [470, 1040], style: 'cyan', mid: true },
  { t: T.beam, dur: 1.0, text: 'HEATER 2', at: [470, 1040], style: 'lime', mid: true },
  { t: T.waves, dur: 1.0, text: 'HEATER 3', at: [110, 560], style: 'yellow', mid: true },
  { t: T.hot, dur: 1.5, text: '150 MILLION C', at: [60, 330], style: 'pink', big: true },
  { t: T.micro2, dur: 0.9, text: 'SLO-MO!', at: [150, 330], style: 'cyan', big: true },
  { t: T.fuse, dur: 1.4, text: 'FUSION!', at: [120, 330], style: 'yellow', big: true },
  { t: T.fuse + 0.4, dur: 1.0, text: '+ ENERGY', at: [520, 800], style: 'pink', mid: true },
  { t: T.gap, dur: 1.2, text: 'NEVER TOUCHES', at: [90, 330], style: 'white', mid: true },
  { t: T.coldPlant, dur: 1.2, text: 'DEEP COLD', at: [130, 330], style: 'cyan', big: true },
  { t: T.extremes, dur: 1.4, text: 'COLD vs HOT', at: [100, 330], style: 'cyan', big: true },
  { t: T.ch4, dur: 0.9, text: 'SLO-MO!', at: [150, 330], style: 'cyan', big: true },
  { t: 36.0, dur: 0.8, text: 'THE WALL HEATS UP', at: [100, 1010], style: 'orange', small: true },
  { t: T.boiler, dur: 1.0, text: 'HEAT', at: [110, 330], style: 'orange', big: true },
  { t: T.turbine, dur: 1.0, text: 'STEAM', at: [560, 330], style: 'white', big: true },
  { t: T.generator, dur: 1.0, text: 'SPIN', at: [560, 330], style: 'green', big: true },
  { t: T.power, dur: 1.4, text: 'POWER!', at: [130, 330], style: 'yellow', big: true },
  { t: T.notYet, dur: 2.2, text: 'NOT YET', at: [130, 330], style: 'pink', big: true },
  { t: T.notYet + 0.4, dur: 1.8, text: 'POWER TO THE GRID?', at: [150, 520], style: 'white', small: true },
  { t: 53.4, dur: 0.9, text: 'ONE DAY...', at: [600, 1240], style: 'white', small: true },
];

// ---- Screen shake, flash and zoom punches: [time, strength 0..1] -----------------------
export const HITS = [
  [0, 0.6], [0.4, 0.3], [0.8, 0.8], [1.6, 0.35],
  [T.closed, 0.8], [T.burst, 1], [T.ch1, 0.7], [T.inject, 0.8], [T.gas, 0.5], [T.micro1, 0.6], [T.bounce, 0.8], [T.cold, 0.5],
  [T.ch2, 0.7], [T.beam, 0.8], [T.waves, 0.7], [T.hot, 1], [T.micro2, 0.6], [T.fuse, 1],
  [T.ch3, 0.7], [T.rings, 0.5], [T.gap, 0.6], [T.coldPlant, 0.7], [T.extremes, 0.9],
  [T.ch4, 0.7], [T.boiler, 0.7], [T.turbine, 0.6], [T.generator, 0.6], [T.power, 1],
  [T.ch5, 0.7], [T.notYet, 1], [T.why, 0.6], [T.recap, 0.8], [T.outro, 0.9], [DURATION, 0.6],
];

// ---- Cues shared with the soundtrack ----------------------------------------------------
export const CUES = {
  chapters: [T.ch1, T.ch2, T.ch3, T.ch4, T.ch5],
  cuts: [T.closed, T.gas, T.cold, T.beam, T.waves, T.rings, T.gap, T.coldPlant, T.boiler, T.turbine, T.generator, T.why, T.recap],
  labels: LABELS.map((l) => l.t0),
  facts: FACTS.map((f) => f.t0),
  ticks: LISTS.flatMap((l) => l.lines.map((x) => [x.t, x.ok])),
  titleWords: TITLE.lines.map((l) => l.t),
  bigHits: [T.burst, T.hot, T.fuse, T.extremes, T.power, T.notYet],
};
