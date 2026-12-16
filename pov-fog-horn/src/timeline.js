// Single source of truth for timing. Picture and sound both read this file.
// "The Fog Horn": Hollow Creek County, 1989. A POV horror short, 30 s, loops back to the farmhouse.
export const FPS = 30;
export const DURATION = 32.5;       // 30 s story + a 1.5 s frozen stare + 1 s of eyes after the end card

// Shots (hard cuts between them)
export const SCENES = [
  { id: 'farm', t: 0, end: 2.0 },          // push towards the lit farmhouse window in the fog, title
  { id: 'dinner', t: 2.0, end: 6.0 },      // seated at a dinner for four, three empty chairs, clock ticking
  { id: 'call', t: 6.0, end: 10.0 },       // the phone rings, you answer: Mom
  { id: 'shadow', t: 10.0, end: 16.0 },    // porch light: the shadow on the wall, a hand goes into its mouth
  { id: 'peep', t: 16.0, end: 21.0 },      // the peephole: the drawn face, the smile stretches
  { id: 'back', t: 21.0, end: 25.0 },      // backing away from the door, the radio switches itself on, the phone rings: HOME
  { id: 'reflect', t: 25.0, end: 29.5 },   // answer: the face behind your shoulder in its reflection; the jump scare; the frozen stare (JUMP, FREEZE)
  { id: 'black', t: 29.5, end: DURATION }, // the end card (END below), then the eyes in the black (EYES)
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t && t < s.end) ?? SCENES[SCENES.length - 1];

// Spoken lines (synthesised in tools/sound.js) and their subtitles. who: a small tag above the words.
export const LINES = [
  { id: 'radio1', who: 'RADIO', t: 0.35, end: 4.6, text: 'BrightHarvest reminds you: after the horn, nobody is outside.' },
  { id: 'mom', who: 'MOM', t: 7.6, end: 10.3, text: 'Honey, I\'m outside. Open the door. It\'s cold.' },
  { id: 'door', who: 'AT THE DOOR', t: 18.7, end: 20.9, text: 'You never let me in anymore.' },
  { id: 'radio2', who: 'RADIO', t: 21.35, end: 24.75, text: 'If a loved one knocks after the horn, remember: you have already said goodbye.' },
  { id: 'whisper', who: 'YOUR VOICE', t: 26.05, end: 27.4, text: 'I\'m already inside.' },
];

// The end card on black (the person's wording, 16 Dec): white text, each line fading in slowly,
// the distant fog horn underneath (CUES.horn[1]).
export const END = [
  { t: 29.6, fade: 0.6, text: 'It ate the thing you loved most.' },
  { t: 30.35, fade: 0.6, text: 'Then it learned to love you back.' },
];
export const END_OUT = [31.25, 31.5];     // the words fade away
export const EYES = [31.5, DURATION];      // two pinpricks (and the smile, faintly) slowly appear in the black, then cut

// The phone's little screen
export const PHONE = {
  ring1: [6.15, 7.15],      // rings on the table until you pick it up
  pick: 6.55,               // your hand reaches it
  ear: 7.35,                // at your ear
  ring2: [24.05, 25.25],    // rings in your hand: your own number
  answer: 25.2,             // thumb on TALK
  lit: 25.3,                // the screen lights up
};
export const HOUSE_NO = '555-0147';

// The monster
export const MONSTER = {
  lightOn: 10.15,           // the porch light comes on (fades in, no flash)
  handUp: [11.0, 12.0],     // hand rises to the mouth
  jawOpen: [11.6, 12.2],
  bite: [12.35, 13.75],     // slow, soft crunch while the jaw works
  handOut: [14.0, 14.9],    // the hand comes out ... shorter
  peepGone: [17.15, 17.55],  // the face is there (one socket, one pinprick) ... gone ... back, closer
  smile: [18.0, 19.2],      // stretches past the edge of the face
  smileClose: [19.7, 20.8],
};
// the one jump scare: on "I'm already inside" the face fills the screen for about half a second, then black
export const JUMP = [27.42, 27.98];
// then the face freezes, completely still and silent, staring straight at you, before the cut to black
export const FREEZE = [27.98, 29.5];
// for rewatches: the two pinpricks and the smile hidden in the dark top corner of the kitchen, barely visible
export const CORNER = [2.0, 6.0];

// Sound cues (tools/sound.js reads these)
export const CUES = {
  horn: [0, 29.6],          // the fog horn at the start, a distant one under the end card
  tick: [2.0, 10.15],       // the wall clock
  lightClick: 10.1,
  crunch: [12.4, 12.95, 13.45],
  silence: [14.0, 16.0],
  glitch: [19.85],           // a gentle tape glitch (picture and sound)
  jump: 27.42,              // the jump scare's sting
  radioOn: 21.25,
  answer: [6.6, 25.2],
  // its signature: a low hum with soft slow clicks whenever it is near (silent in the freeze)
  presence: [[2.0, 6.0, 0.25], [10.15, 16.0, 0.8], [16.0, 21.0, 1], [25.5, 27.42, 0.9], [31.5, 32.5, 0.6]],
};
