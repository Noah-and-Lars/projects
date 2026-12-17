// Single source of truth for timing. Picture and sound both read this file.
export const FPS = 30;
export const DURATION = 25;          // seconds; the last 0.4 s fades back into frame 0, so the video loops

// Scenes (cuts between them). hour: what the corner counter shows; tired: 0 fresh .. 1 exhausted
export const SCENES = [
  { id: 'h1', t: 0, end: 1.0, hour: 1, room: 'bed', tired: 0 },
  { id: 'h12', t: 1.0, end: 6.0, hour: 12, room: 'kitchen', tired: 0.1 },
  { id: 'h24', t: 6.0, end: 11.0, hour: 24, room: 'kitchen', tired: 0.45 },
  { id: 'h48', t: 11.0, end: 16.0, hour: 48, room: 'bed', tired: 0.7 },
  { id: 'h72', t: 16.0, end: 20.9, hour: 72, room: 'bed', tired: 0.9 },
  { id: 'black', t: 20.9, end: DURATION, hour: 72, room: null, tired: 1 },
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t && t < s.end) ?? (t < 0 ? SCENES[0] : SCENES[SCENES.length - 1]);
export const LOOP_FADE = [24.6, DURATION];   // the end card cross-fades into the first shot (drawn at t - DURATION)

// Inner-thought subtitles (plain words). With `rate`, words appear one after another.
export const SUBS = [
  { t: 1.35, end: 3.45, text: 'Hour 12. I feel AMAZING.' },
  { t: 3.6, end: 5.9, text: 'My hands are shaking. It\'s fine.' },
  { t: 6.3, end: 7.35, text: 'Just… grab… the cup.', rate: 0.22 },
  { t: 7.45, end: 9.4, text: '…how did I miss the cup?' },
  { t: 10.55, end: 11.35, text: 'Wait… was I asleep?' },
  { t: 11.5, end: 13.8, text: 'Are the walls… breathing?' },
  { t: 14.0, end: 15.95, text: 'That shadow is looking at me.' },
  { t: 16.1, end: 17.75, text: 'Hey, lamp. Rough week?' },
  { t: 17.9, end: 20.4, text: 'Thanks for listening, buddy.' },
];

// Fact cards (general, checked facts; sources in the README)
export const FACTS = [
  { t: 7.6, end: 9.4, head: 'REAL FACT', lines: ['About 24 hours awake can', 'slow your reactions as much', 'as being drunk.'] },
  { t: 18.15, end: 20.4, head: 'REAL FACT', lines: ['After 2-3 days awake, many', 'people start seeing things', 'that aren\'t there.'] },
];
// the microsleep label, shown while the picture fades out
export const MICRO = { t: 9.5, end: 10.5 };

// "FOLLOW FOR MORE" (standing rule): about halfway, 2.5 s, top-left under the hour counter
export const FOLLOW = { t: 11.9, end: 14.4, text: 'FOLLOW FOR MORE' };

// The end lines on black
export const END = [
  { t: 21.15, text: 'DON\'T TRY THIS' },
  { t: 22.2, text: 'HOW LONG HAVE YOU STAYED UP?' },
];

// Eyelids: 1 = fully open. Keys [t, open]; eased between them.
export const LIDS = [
  [-1, 1], [6.0, 1], [9.2, 0.95], [9.85, 0.3], [10.4, 0.3], [10.55, 1], [11, 0.92],
  [16, 0.85], [20.3, 0.82], [20.9, 0.25], [DURATION, 0.25],
];
// Soft fade to black (0 = clear, 1 = black): the microsleep and the end. No flashes: every change is slow.
export const DIM = [[-1, 0], [9.45, 0], [9.85, 1], [10.4, 1], [10.8, 0], [15.98, 0], [16.0, 0.3], [16.4, 0], [20.35, 0], [20.9, 1], [DURATION, 1]];

// Sound cues (tools/sound.js reads these)
export const CUES = {
  jump: [0.3],                      // the phone counter flips to HOUR 1
  whoosh: [0.95, 5.95, 10.95, 15.95], // time jumps (the counter rolls up)
  grab: 1.3, canOpen: 1.68, gulps: [2.05, 2.4, 2.75], canDown: 3.3,
  drum: [3.5, 5.9],                 // jittery fingers drumming on the worktop
  heartFast: [1.0, 6.0],
  reach: 6.45, miss: 7.12,
  fade: [9.45, 9.85], wake: 10.42,
  breathe: [11.0, 16.0],            // the walls breathing in and out (period BREATH)
  melt: [11.2, 12.9],
  shadow: [13.4, 15.6],
  wave: 16.15, lampWake: 16.35, lampWave: [16.7, 18.4],
  end1: 21.15, end2: 22.2,
};
export const BREATH = 2.5;          // seconds per breath of the walls
