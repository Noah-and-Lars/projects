// The running order: for any moment t (seconds) this gives a state for scene.js.
import { T, DURATION, clamp01, smooth, ramp } from './timeline.js';

const lerp = (a, b, u) => a + (b - a) * u;
const mix3 = (a, b, u) => a.map((x, i) => lerp(x, b[i], u));
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };

// ---------------------------------------------------------------- the hook
// The pair is born in one flash at the origin a moment before the video starts, and the two fly
// apart in exactly opposite directions: A (cool) towards the lower left and the camera, B (warm)
// up and away into the galaxy.
export const DIR = norm([-0.4, -0.55, 0.73]);
const BORN = -0.14;
/** how far each particle is from the birth point at time t */
export const apart = (t) => 46 * (1 - Math.exp(-(t - BORN) / 0.9));
const at = (t, sgn) => DIR.map((d) => d * apart(t) * sgn);
const trail = (t, sgn) => Array.from({ length: 18 }, (_, i) => at(Math.max(BORN, t - (i + 1) * 0.03), sgn));

export const GALAXY = { pos: [60, -40, -1500], rot: [62, 0, -32], scale: 0.5 };

export function hookState(t) {
  const u = smooth(ramp(t, 0, T.ch1));
  return {
    clock: t,
    cam: { pos: [lerp(2, 5, u), lerp(4, 7, u), lerp(92, 104, u)], look: [0, 6, 0], fov: 50 },
    galaxy: GALAXY,
    burst: { pos: [0, 0, 0], age: t - BORN, scale: 1 },
    pA: { pos: at(t, 1), scale: 1.1, trail: trail(t, 1) },
    pB: { pos: at(t, -1), scale: 1.1, trail: trail(t, -1) },
    link: { a: at(t, 1), b: at(t, -1), pulse: 0.5 + 0.5 * Math.cos(t * Math.PI * 2 * 1.92), gap: 2.4, size: 0.32, trim: 2.6 },
    space: { band: 1 },
    anchors: { a: at(t, 1), b: at(t, -1), burst: [0, 0, 0] },
  };
}

export function stateAt(t) {
  return hookState(Math.min(t, T.ch1 - 0.01));
}
