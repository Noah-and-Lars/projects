// Single source of truth for the whole video: timing, text and cues.
// (First draft: only what the model stills need. The full running order comes next.)
export const FPS = 30;
export const BPM = 150;
export const BEAT = 60 / BPM;      // 0.4 s
export const BAR = BEAT * 4;       // 1.6 s
export const DURATION = 54.4;      // seconds (34 bars). The video loops.
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

export const TITLE = {
  lines: [
    { t: 0.1, text: 'A STAR', kind: 'plain' },
    { t: 0.4, text: 'IN A', kind: 'plain' },
    { t: 0.8, text: 'BOTTLE', kind: 'plate' },
    { t: 1.6, text: 'HOW A FUSION REACTOR WORKS', kind: 'sub' },
  ],
  out: 3.1,
};
export const HITS = [];
