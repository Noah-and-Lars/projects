// Single source of truth for timing. Picture and sound both read this file.
export const FPS = 30;
export const DURATION = 25;          // seconds; the last frames are the dark bedroom again, so the video loops

// Scenes. Hard cuts happen only where the set changes (bedroom -> stairs, prompt -> bedroom).
export const SCENES = [
  { id: 'bed', t: 0, end: 6.0, set: 'bed' },          // THUD, freeze, phone: home alone, 2:47 AM, a creak
  { id: 'getup', t: 6.0, end: 9.0, set: 'bed' },      // torch on, out of bed, grab the racket, open the door
  { id: 'down', t: 9.0, end: 18.0, set: 'house' },    // down the creaky stairs, the kitchen light flickers, a shadow behind the fridge door
  { id: 'reveal', t: 18.0, end: 23.0, set: 'house' }, // the cat on the counter, the pan on the floor, chewing your pizza
  { id: 'prompt', t: 23.0, end: 24.6, set: 'house' }, // "WHAT WOULD YOU HAVE GRABBED?"
  { id: 'loop', t: 24.6, end: DURATION, set: 'bed' }, // back in the dark bedroom (the first frame follows)
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t && t < s.end) ?? SCENES[SCENES.length - 1];

// Subtitles: your thoughts (white) and the sounds (yellow, in brackets) for people watching with the sound off.
// `rate`: words appear one after another at that many seconds a word.
export const SUBS = [
  { t: 0.0, end: 1.15, text: '[ THUD ]', sfx: true },
  { t: 2.35, end: 3.95, text: 'Home alone till 11 PM tomorrow.' },
  { t: 4.0, end: 4.75, text: '[ creeeak ]', sfx: true },
  { t: 4.8, end: 6.4, text: '…so who is downstairs?' },
  { t: 7.6, end: 8.95, text: 'Okay. I\'m armed.' },
  { t: 9.45, end: 11.6, text: '[\u00a0creak\u00a0]  [\u00a0creak\u00a0]  [\u00a0CREAK\u00a0]', sfx: true, rate: 0.55 },
  { t: 11.8, end: 13.9, text: 'Why is EVERY step so loud?!' },
  { t: 14.05, end: 15.9, text: 'Hello? I have a racket.' },
  { t: 16.35, end: 17.0, text: '[ CLANG ]', sfx: true },
  { t: 17.05, end: 17.98, text: 'On three. One… two…', rate: 0.24 },
  { t: 18.55, end: 19.95, text: '…BISCUIT?!' },
  { t: 20.1, end: 21.25, text: 'That was MY pizza.' },
  { t: 21.4, end: 22.95, text: '[ chewing continues ]', sfx: true },
];

// The follow tag (standing rule): about halfway, 2.5 s, top-left, while you are on the stairs
export const FOLLOW = { t: 10.2, end: 12.7, text: 'FOLLOW FOR MORE' };

// The comment prompt at the end
export const PROMPT = { t: 23.05, end: 24.6, lines: ['WHAT WOULD YOU', 'HAVE GRABBED? 👇'] };

// Eyelids: 1 = open. Keys [t, open]; eased between them. Only quick blinks here (you are wide awake).
export const LIDS = [
  [0, 1], [3.1, 1], [3.17, 0.15], [3.26, 1], [17.6, 1], [17.67, 0.25], [17.78, 1], [DURATION, 1],
];

// The stairs: you step down one step at each of these times (12 steps from the landing to the floor)
export const STEPS = Array.from({ length: 12 }, (_, i) => +(9.5 + i * 0.43).toFixed(3));

// Sound cues (tools/sound.js reads these)
export const CUES = {
  thud: 0.03,                       // the noise downstairs (frame 0)
  heart: [0.5, 6.2],                // heartbeat while you freeze
  phoneUp: 1.25,
  creak1: 4.0,                      // a floorboard downstairs
  torchTap: 5.85,                   // tap the torch button
  torchOn: 6.0,                     // click, light
  bedGetUp: 6.25,                   // duvet rustle, bed springs
  footsteps: [6.95, 7.4, 8.55, 8.95],
  racket: 7.62,                     // grab the racket off the drawers
  racketWhoosh: 8.0,
  door: 8.3,                        // the bedroom door creaks open
  stairs: STEPS,                    // one creak a step, louder further down
  flicker: [12.2, 15.6],            // the kitchen light buzzing and ticking
  fridgeHum: [9.0, 23.0],
  clang: 16.38,                     // the pan hits the floor
  heart2: [15.0, 18.0],
  swing: 18.05,                     // you jump round the door, racket up
  cat: 18.25,                       // the cat turns to look at you
  chew: [18.2, 25.0],
  mrrp: 21.3,
  promptPop: 23.05,
  loopCut: 24.6,
};

// the kitchen light: buzzes and flickers while you are on the stairs, then dies (picture and sound both use this)
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export function flicker(t) {
  if (t < 12.2 || t > 15.7) return 0;
  const k = Math.floor(t * 12);
  const on = hash(k * 1.7) > 0.45 ? 1 : 0;
  const burst = (t > 12.2 && t < 13.3) || (t > 14.0 && t < 14.9) || (t > 15.3 && t < 15.7);
  return burst ? 0.35 * on + 0.05 : 0.04 * (hash(k) > 0.5 ? 1 : 0);
}
