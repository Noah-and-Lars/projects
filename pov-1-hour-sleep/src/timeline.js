// Single source of truth for timing. Picture and music both read this file.
export const FPS = 30;
export const DURATION = 26;          // seconds; the last frames are black and the video loops to the eyes opening

// Scenes (hard cuts between them). day: what the corner counter shows; tired: 0 fresh .. 1 exhausted
export const SCENES = [
  { id: 'alarm', t: 0, end: 2.0, day: 1, clock: [3, 0], tired: 0 },
  { id: 'coffee', t: 2.0, end: 6.0, day: 1, clock: [7, 2], tired: 0.05 },
  { id: 'fridge', t: 6.0, end: 11.0, day: 3, clock: [7, 41], tired: 0.35 },
  { id: 'mirror', t: 11.0, end: 16.0, day: 5, clock: [7, 38], tired: 0.6 },
  { id: 'lamp', t: 16.0, end: 20.7, day: 7, clock: [21, 14], tired: 0.85 },
  { id: 'pillow', t: 20.7, end: 22.8, day: 7, clock: [21, 15], tired: 1 },
  { id: 'black', t: 22.8, end: DURATION, day: 7, clock: null, tired: 1 },
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t && t < s.end) ?? SCENES[SCENES.length - 1];

// Inner-thought subtitles (plain words). Words appear one after another at `rate` seconds a word.
export const SUBS = [
  { t: 0.25, end: 2.0, text: 'One hour is enough. I\'ll be fine.' },
  { t: 2.35, end: 5.9, text: 'Honestly? I feel amazing.' },
  { t: 8.55, end: 10.95, text: '…why is the cereal in here?' },
  { t: 13.95, end: 15.95, text: 'Wait… when did I sit down?' },
  { t: 17.3, end: 20.6, text: 'Did that lamp just… wave at me?' },
  { t: 21.0, end: 22.75, text: 'Just… five… more… minutes…', rate: 0.32 },
];

// Fact cards (general, checked facts; sources in the README)
export const FACTS = [
  { t: 7.3, end: 10.95, head: 'REAL FACT', lines: ['About 24 hours without sleep', 'can slow your reactions as', 'much as being drunk.'] },
  { t: 18.0, end: 20.6, head: 'REAL FACT', lines: ['After a few days with almost', 'no sleep, people can start', 'seeing things that aren\'t there.'] },
];

// The end lines on black
export const END = [
  { t: 23.0, text: 'Adults need about 7-9 hours.' },
  { t: 24.15, text: 'How many do YOU get?', arrow: true },
];

// Eyelids: 1 = fully open. Keys [t, open]; eased between them.
export const LIDS = [
  [0, 0.12], [0.14, 1], [1.2, 1], [1.3, 0.8], [1.4, 1],              // eyes snap open (frame 0 is a slit, so the loop joins)
  [2.0, 1], [6.0, 1],
  [6.0, 0.92], [9.6, 0.88], [9.75, 0.55], [9.95, 0.9], [11.0, 0.86],   // day 3: a slow heavy blink while staring
  [11.0, 0.8], [11.9, 0.78], [13.15, 0], [13.65, 0], [13.78, 1], [14.4, 0.82], [15.2, 0.75], [15.55, 0.25], [15.65, 0.95], [16.0, 0.75], // day 5: microsleep, jolt awake
  [16.0, 0.72], [20.7, 0.7],
  [20.7, 0.7], [21.7, 0.6], [22.7, 0], [DURATION, 0],
];

// Day 1 coffee: each cycle grabs a mug, brews, drinks, puts it down (see shots.js for the steps inside a cycle)
export const COFFEE_CYCLES = [2.0, 3.3, 4.6];

// Sound cues (the music script reads these)
export const CUES = {
  alarm: [0, 1.45],                 // phone alarm ringing until the thumb taps stop
  tap: [1.45],
  press: [2.36, 3.66, 4.96],        // button on the machine
  coffee: [2.42, 3.72, 5.02],       // machine pours
  sip: [2.92, 4.22, 5.52],          // slurps
  clink: [3.15, 4.45, 5.75],        // mug put down on the counter
  fridgeOpen: 6.45, fridgeShut: null,
  boxIn: 7.75,                      // the cereal box slides onto the shelf
  brush: [11.0, 12.7],              // toothbrushing
  microsleep: [13.15, 13.65],       // silence while the eyes are shut
  jolt: 13.7,
  lampWave: [17.0, 19.2],
  heartbeat: [18.0, 22.7],
  thump: 21.62,                     // face into the pillow
};
