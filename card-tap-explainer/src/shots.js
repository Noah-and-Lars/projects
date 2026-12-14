// The running order: for any moment t (seconds) this says where the camera is and how everything
// is posed. scene.js draws that description. (Checkpoint 1: only the opening tap exists.)
import { T } from './timeline.js';

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };

/** the opening: the card comes down onto the reader; beep and tick at 0.5 s */
export function tapState(t) {
  const down = smooth(t / 0.45), h = 60 - 52 * down;
  const lit = t < 0.3 ? 0 : Math.min(4, Math.floor((t - 0.3) / 0.05) + 1);
  const screen = t < 0.3 ? { mode: 'pay', t } : t < 0.5 ? { mode: 'read', t: t - 0.3 } : { mode: 'ok', t: t - 0.5 };
  return {
    t, hold: true, card: { h, wob: [0, 0.12, 0.05] }, screen, lit,
    cam: { pos: [-640, 1380, 40], look: [-195, 1080, -190], fov: 36, near: 10 },
  };
}

export function stateAt(t) {
  return tapState(Math.min(t, 1.2));
}
