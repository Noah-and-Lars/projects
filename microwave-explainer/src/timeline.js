// Single source of truth for the whole video: timing, text and cues.
// Picture (scene.js, hud.js) and sound (tools/music.js) both read from here.
export const FPS = 30;
export const DURATION = 40;        // seconds. The video loops.
export const W = 1080, H = 1920;   // output size
export const LOW_W = 270, LOW_H = 480; // 3D is drawn this small, then scaled 4x
