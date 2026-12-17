// Single source of truth for timing. Picture and sound both read this file.
export const FPS = 30;
export const DURATION = 25;          // seconds; the last 0.4 s are the bedroom again, so the video loops into frame 0

// Scenes. Hard cuts happen where the place changes, plus a few jump cuts while you wait for the microwave.
export const SCENES = [
  { id: 'bed', t: 0, end: 1.0, set: 'bed' },           // 3 AM, the stomach growls
  { id: 'hall', t: 1.0, end: 2.9, set: 'house' },      // tiptoe along the dark upstairs hallway (two creaks, two freezes)
  { id: 'stairs', t: 2.9, end: 6.0, set: 'house' },    // down the stairs (three creaks, each louder)
  { id: 'micro', t: 6.0, end: 10.0, set: 'house' },    // pizza in, 1:00, START, finger over STOP
  { id: 'wait', t: 10.0, end: 16.1, set: 'house' },    // the hum, the countdown (jump cuts), staring
  { id: 'beep', t: 16.1, end: 19.0, set: 'house' },    // lunge at 0:03 ... BEEP BEEP BEEP, grab the plate
  { id: 'lights', t: 19.0, end: 23.0, set: 'house' },  // turn round: the lights upstairs click on, footsteps, "WHO'S UP?"
  { id: 'prompt', t: 23.0, end: 24.6, set: 'house' },  // frozen with the plate: "WHAT WOULD YOU DO?"
  { id: 'loop', t: 24.6, end: DURATION, set: 'bed' },  // back in bed, the growl starts again (frame 0 follows)
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t && t < s.end) ?? SCENES[SCENES.length - 1];

// Plain subtitles: your thoughts (white). `voice`: someone else talking (drawn in another colour).
// `rate`: words appear one after another at that many seconds a word.
export const SUBS = [
  { t: 1.15, end: 2.85, text: 'Shhh… nobody wake up.' },
  { t: 3.0, end: 4.3, text: 'I am a ninja.' },
  { t: 4.45, end: 5.95, text: 'I am the wind.' },
  { t: 6.2, end: 7.9, text: 'Leftover pizza. One minute.' },
  { t: 8.45, end: 9.95, text: 'Stop it BEFORE it beeps.' },
  { t: 10.15, end: 11.85, text: 'Why is it SO LOUD?!' },
  { t: 12.0, end: 13.9, text: 'Shhh… shhh… SHHH…', rate: 0.5 },
  { t: 14.05, end: 16.05, text: 'Ready… ready…', rate: 0.6 },
  { t: 17.95, end: 18.95, text: 'No no no no no…', rate: 0.14 },
  { t: 21.8, end: 22.95, text: '"WHO\'S UP?!"', voice: true },
];

// Comic sound words that pop up where the sound comes from (for people watching with the sound off).
// x, y: centre on the 1080x1920 frame (kept left of x 950 and above y 1574); size in px; rot in radians.
export const POPS = [
  { t: -0.3, end: 0.95, text: 'GRRRUMBLE', x: 470, y: 1250, size: 84, rot: -0.06, wobble: 1 },
  { t: 1.55, end: 2.05, text: 'creak', x: 330, y: 1290, size: 50, rot: 0.08 },
  { t: 2.4, end: 2.85, text: 'creak', x: 620, y: 1310, size: 62, rot: -0.07 },
  { t: 3.55, end: 4.0, text: 'CREAK', x: 340, y: 1270, size: 78, rot: -0.08 },
  { t: 4.45, end: 4.9, text: 'CREAK!', x: 590, y: 1260, size: 96, rot: 0.07 },
  { t: 5.35, end: 5.95, text: 'CREEEAK!!', x: 470, y: 1230, size: 112, rot: -0.05, wobble: 1 },
  { t: 10.0, end: 11.15, text: 'HMMMMMMM', x: 465, y: 520, size: 90, rot: -0.04, wobble: 1 },
  { t: 12.7, end: 14.15, text: 'HMMMMMMM', x: 470, y: 470, size: 88, rot: 0.05, wobble: 1 },
  { t: 16.8, end: 18.6, text: 'BEEP!', x: 230, y: 900, size: 100, rot: -0.12 },
  { t: 17.25, end: 18.6, text: 'BEEP!', x: 680, y: 760, size: 110, rot: 0.1 },
  { t: 17.7, end: 18.6, text: 'BEEP!!', x: 450, y: 1200, size: 140, rot: -0.06 },
  { t: 19.45, end: 20.1, text: 'click', x: 600, y: 470, size: 54, rot: 0.08 },
  { t: 20.05, end: 20.65, text: 'click', x: 330, y: 560, size: 60, rot: -0.08 },
  { t: 20.6, end: 21.2, text: 'CLICK', x: 590, y: 650, size: 70, rot: 0.06 },
  { t: 20.85, end: 21.75, text: 'thump', x: 280, y: 360, size: 50, rot: -0.06 },
  { t: 21.2, end: 21.8, text: 'thump', x: 620, y: 420, size: 58, rot: 0.06 },
];

// The follow tag (standing rule): about halfway (11-13.5 s), top-left, while you stare at the microwave
export const FOLLOW = { t: 11.0, end: 13.5, text: 'FOLLOW FOR MORE' };

// The comment prompt at the end
export const PROMPT = { t: 23.05, end: 24.6, lines: ['WHAT WOULD', 'YOU DO? 👇'] };

// Eyelids: 1 = open. Keys [t, open]; eased between them. (Wide awake all the way: half-shut lids read as a porthole,
// so the winces at the creaks and beeps are head flinches instead.)
export const LIDS = [[0, 1], [DURATION, 1]];

// Walking: the hallway tiptoes and the stair steps (one creak where `creak` is set; louder each time)
export const HALL_STEPS = [1.2, 1.55, 2.1, 2.4];
export const STAIR_STEPS = [3.15, 3.55, 4.1, 4.45, 5.0, 5.35, 5.85];       // 7 steps from the 7th step to the floor
export const CREAKS = [
  { t: 1.55, loud: 0.3 }, { t: 2.4, loud: 0.42 }, { t: 3.55, loud: 0.58 }, { t: 4.45, loud: 0.78 }, { t: 5.35, loud: 1.0 },
];

// The microwave: key presses, start, the countdown with jump cuts, the lunge, the beeps
export const KEYS = [{ t: 7.5, key: '1' }, { t: 7.75, key: '0' }, { t: 8.0, key: '0' }, { t: 8.3, key: 'START' }];
export const START = 8.3;
export const CUTS = [11.2, 12.7, 14.2, 15.1];          // jump cuts while waiting (time skips ahead on the display)
const SEGS = [[START, 60], [11.2, 41], [12.7, 22], [14.2, 9], [15.1, 4]];
export const LUNGE = [16.1, 16.8];                     // 0:03 -> 0:00 while your finger flies at the button
export const BEEPS = [16.8, 17.25, 17.7];
export const PRESS_STOP = [16.834, 17.28, 17.73];      // your finger lands one frame after each beep
export const DOOR = { open: [6.05, 6.4], shut: [7.05, 7.35], pop: [17.95, 18.25] };
// seconds left on the display (null before START), as a whole number shown with ceil
export function remaining(t) {
  if (t < START) return null;
  if (t >= LUNGE[0]) return Math.max(0, 3 - (t - LUNGE[0]) * 3 / (LUNGE[1] - LUNGE[0]));
  let s = SEGS[0]; for (const x of SEGS) if (t >= x[0]) s = x;
  return Math.max(0, s[1] - (t - s[0]));
}
export const running = (t) => t >= START && t < BEEPS[0];
// what the display shows
export function display(t) {
  if (t < KEYS[0].t) return { text: '3:02', clock: true };
  if (t < KEYS[1].t) return { text: '1' };
  if (t < KEYS[2].t) return { text: '10' };
  if (t < START) return { text: '1:00' };
  if (t >= BEEPS[0] - 0.001) return { text: 'End' };
  const s = Math.ceil(remaining(t) - 1e-6);
  return { text: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` };
}

// Upstairs: the lights click on one by one, then footsteps and the voice
export const LIGHTS = [19.45, 20.05, 20.6];             // far hallway lamp, landing lamp, stairwell lamp
export const UP_STEPS = [20.85, 21.2, 21.5];
export const VOICE = 21.85;

// Sound cues (tools/sound.js reads these)
export const CUES = {
  growl: -0.3,                      // starts in the last frames (loop) and runs into frame 0
  growl2: 0.45,
  hall: HALL_STEPS, stairs: STAIR_STEPS, creaks: CREAKS,
  heartFreeze: [1.55, 6.0],
  doorOpen: DOOR.open[0], plate: 6.95, doorShut: DOOR.shut[1],
  keys: KEYS.map((k) => k.t),
  hum: [START, BEEPS[0]],
  cuts: CUTS,
  heartWait: [12.7, 16.8],
  lunge: LUNGE[0],
  beeps: BEEPS, stop: PRESS_STOP,
  doorPop: DOOR.pop[0], grab: 18.45,
  whip: 19.05,
  lights: LIGHTS, upSteps: UP_STEPS, voice: VOICE,
  promptPop: 23.05,
  loopCut: 24.6,
};
