// Single source of truth for timing. Picture and sound both read this file.
// Everything here is made up: no real mission, crew, agency or real radio calls.
export const FPS = 30;
export const DURATION = 32;          // seconds; the video loops back to the start
export const BOOM = 22.0;            // the single flash, then instant black and silence
export const FLASH_LEN = 2 / FPS;    // the flash lasts two frames

// The mission clock runs 4x faster than the video so the sky can darken in 22 seconds.
export const MET = (t) => 6 + 4 * t;                                     // seconds after liftoff
export const ALT = (t) => 30 * Math.pow(MET(t) / 100, 2.2);              // km
export const VEL = (t) => 1100 * Math.pow(MET(t) / 100, 1.5);            // m/s

// Radio calls, shown as subtitles. who: 'GROUND' or 'CREW'.
export const RADIO = [
  { t: 0.15, end: 2.3, who: 'GROUND', text: 'Liftoff. Clock is running.' },
  { t: 2.5, end: 4.3, who: 'CREW', text: 'Copy liftoff. Good ride so far.' },
  { t: 4.5, end: 6.4, who: 'GROUND', text: 'Clear of the tower. Start your roll.' },
  { t: 6.6, end: 8.2, who: 'CREW', text: 'Rolling. Pitch looks right.' },
  { t: 8.4, end: 10.2, who: 'GROUND', text: 'Pressures nominal. All engines good.' },
  { t: 10.4, end: 12.4, who: 'CREW', text: 'Copy. Pump B on. Cooling loop two on.' },
  { t: 12.6, end: 14.7, who: 'GROUND', text: 'Hardest shaking is next. Hang on.' },
  { t: 15.9, end: 17.6, who: 'CREW', text: 'Ground, we have a pressure warning on engine two.' },
  { t: 17.75, end: 18.8, who: 'GROUND', text: 'We see it. Stand by.' },
  { t: 18.95, end: 20.2, who: 'CREW', text: 'Pressure is falling fast!' },
  { t: 20.35, end: BOOM, who: 'GROUND', text: 'Abort. Abort. Abort.' },
];

export const CAUTION_AT = 15.3;      // amber ENG 2 PRESS light + chime
export const CAUTION_RESET = 16.75;  // pilot presses MASTER CAUTION: chime stops, light stays
export const ALARM_AT = 18.55;       // red MASTER ALARM + alarm tone until the flash

// End card (on black)
export const END = {
  line1: { text: 'Every astronaut knows this can happen.', lines: ['Every astronaut knows', 'this can happen.'], t: 23.5, fade: 1.3 },
  line2: { text: 'They still climb in.', t: 26.0, fade: 1.3 },
  out: { t: 30.9, fade: 0.7 },
};

// Switch and button sounds, on the frames where the hands make contact (see hands3d.js and frame.js)
export const CLICKS = [
  { t: 1.3, kind: 'button' },                                            // EVENT TIMER start
  { t: 5.78, kind: 'detent' }, { t: 5.95, kind: 'detent' }, { t: 6.12, kind: 'detent' },   // DISPLAY knob to ASC
  { t: 9.46, kind: 'toggle' },                                           // O2 HTR on the side panel
  { t: 10.7, kind: 'toggle' }, { t: 11.555, kind: 'toggle' },             // PUMP B, COOL 2
  { t: 16.7, kind: 'button' },                                           // MASTER CAUTION
  { t: 20.32, kind: 'guard' }, { t: 20.86, kind: 'guardOpen' },           // ABORT cover lifted, hits its stop
];
