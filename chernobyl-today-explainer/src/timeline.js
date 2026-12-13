// Shared numbers for every part of the series. Each part's own timing lives in parts/partN.js.
// 150 BPM, 30 fps  ->  one beat = 0.4 s = exactly 12 frames, one bar = 1.6 s.
export const FPS = 30;
export const BPM = 150;
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

// Where the indoor sets stand (far from the plant, so they never show up in its shots).
export const ROOM_AT = [6000, 0, 0];
export const PRESS_AT = [6000, 0, 400];
