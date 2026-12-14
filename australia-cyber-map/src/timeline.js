// Single source of truth for timing. Picture and sound both read this.
export const FPS = 30;
export const DURATION = 40;
export const BPM = 120, BEAT = 60 / BPM, BAR = 4 * BEAT;   // 40 s = exactly 20 bars, so the music loops cleanly
export const SEC = {
  hook: [0, 2.2],
  replay: [2.2, 15.4],
  how: [15.4, 30.0],
  todo: [30.0, 38.0],
  outro: [38.0, 40.0],
};
