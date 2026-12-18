// Single source of truth for timing. Picture and sound both read this file.
// "What if your sneeze was 100 km/h?" A quiet classroom, a tickle, three sneezes that wreck the room,
// the teacher offering tissues with shaking hands, the real numbers, and a new tickle (the teacher ducks)
// that loops back to the start.
export const FPS = 30;
export const DURATION = 25;

// the three sneezes (the "CHOO" moment)
export const BLASTS = [5.2, 9.4, 12.4];
export const blastIndex = (t) => BLASTS.findLastIndex((b) => t >= b);
// they start small and get stronger: how hard each one blows, and what the speed sign says
export const POWER = [0.35, 0.8, 1.5];
export const SPEEDS = [25, 60, 100];

// your chair rolls backwards after sneeze 3, from the desk to the beanbags at the back
export const ROLL = { t: 12.45, end: 13.55, dist: 4.0 };
// the teacher: writing, turns round, walks down the aisle, offers the tissues
export const TEACHER = { turn: 3.8, walk1: [10.4, 12.2], walk2: [13.7, 16.3], offer: 16.3 };   // offers the tissues with shaking hands

// inner-thought subtitles (plain); `size` for the louder ones
export const SUBS = [
  { t: 1.95, end: 2.75, text: 'Oh no… not now…' },
  { t: 2.8, end: 3.55, text: 'ah…', size: 54 },
  { t: 3.6, end: 4.4, text: 'ah… AH…', size: 64 },
  { t: 4.45, end: 5.15, text: 'AHHH…', size: 80 },
  { t: 6.7, end: 8.0, text: '…that was a small one.' },
  { t: 8.1, end: 9.3, text: 'ah… AH—', size: 64 },
  { t: 11.0, end: 12.3, text: 'AH— no no no—', size: 60 },
  { t: 13.75, end: 15.3, text: '…bless me?' },
  { t: 23.9, end: 24.7, text: 'ah… ah…', size: 54 },
];
export const CHOOS = BLASTS.map((t, i) => ({ t: t - 0.04, end: t + 1.0, n: i + 1 }));   // the big AH-CHOO! words
export const READOUT = BLASTS.map((t, i) => ({ t: t + 0.08, end: t + (i < 2 ? 2.4 : 1.6), n: i + 1 }));  // "SNEEZE SPEED 100 KM/H"
export const FOLLOW = { t: 11.0, end: 13.6, text: 'FOLLOW FOR MORE' };      // 44-54% of the video, top-left
export const BANNER = { t: 16.0, end: 19.4 };                                // BREAKING: LOCAL STUDENT SNEEZES...
export const FACT = { t: 19.5, end: 23.85 };                                 // REAL SNEEZES: ABOUT 15-60 KM/H
export const ASK = { t: 21.2, end: 23.85 };                                  // WHAT WOULD YOU BLOW AWAY FIRST?
export const BLINK = [24.55, 24.97];                                         // eyes shut, then the loop opens them on frame 0

// sound cues
export const CUES = {
  tickle: [1.9, 2.4],
  ah: [2.85, 3.65, 4.5, 8.15, 8.8, 11.05, 11.7, 23.95, 24.4],
  choo: BLASTS,
  door: BLASTS[2] + 0.53,                // the air front reaches the door
  roll: [ROLL.t, ROLL.end],
  beanbag: ROLL.end,
  alarms: 12.75,
  steps: [TEACHER.walk1, TEACHER.walk2],
  banner: BANNER.t,
  fact: FACT.t,
  ask: ASK.t,
};
