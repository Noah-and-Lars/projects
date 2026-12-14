// Single source of truth for the whole video: timing, speed, text and cues.
// Picture (shots.js, hud.js) and sound (tools/music.js) both read from here.
// (Checkpoint 1: only the sizes and the facts. Timing comes with the full draft.)

export const FPS = 30;
export const BPM = 120;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const DURATION = 25;
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

// ---- The numbers the video is built around (typical, rounded; see the README) ----
export const FACTS = {
  rpm: 7200,            // turns a minute (120 a second)
  flyNm: 3,             // nanometres between the head and the disk
  hairNm: 70000,        // a human hair: about 0.07 mm thick
  dustNm: 2500,         // a fine dust speck: about 2.5 thousandths of a mm
  smokeNm: 500,         // a smoke particle
  seekMs: 10,           // a typical jump across the disk
  edgeKmh: 120,         // speed of the disk's edge under the head
};
