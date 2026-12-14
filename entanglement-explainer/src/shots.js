// The running order: for any moment t (seconds) this gives a state for scene.js.
// Chapter 2 is a split screen: stateAt returns { split: [left, right] } and main.js draws each half.
import { T, DURATION, clamp01, smooth, ramp } from './timeline.js';

const lerp = (a, b, u) => a + (b - a) * u;
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };

// ---------------------------------------------------------------- the hook (and the wide shots after it)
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
const PSIZE = 1.7;                     // the photons' size in the wide shots: big enough to read as "two particles"

export function hookState(t, { trails = true } = {}) {
  const u = smooth(ramp(t, 0, T.ch1));
  return {
    clock: t,
    cam: { pos: [lerp(2, 5, u), lerp(4, 7, u), lerp(92, 104, u)], look: [0, 6, 0], fov: 50 },
    galaxy: GALAXY,
    burst: { pos: [0, 0, 0], age: t - BORN, scale: 1 },
    pA: { pos: at(t, 1), scale: PSIZE, trail: trails ? trail(t, 1) : [] },
    pB: { pos: at(t, -1), scale: PSIZE, trail: trails ? trail(t, -1) : [] },
    link: { a: at(t, 1), b: at(t, -1), pulse: 1, gap: 2.4, size: 0.32, trim: 4 },
    space: { band: 1 },
    anchors: { a: at(t, 1), b: at(t, -1), burst: [0, 0, 0] },
  };
}

/** Chapter 3 and the ending: the wide shot again, both photons now measured (solid arrows). At the very
 * end the film runs backwards: the two rush back together into the flash, which is where the video starts. */
const WIDE = { pos: [4, 4, 150], look: [0, -2, 0], fov: 50 };
function wideState(t) {
  if (t >= T.rejoin) {
    const u = (t - T.rejoin) / (DURATION - T.rejoin);
    const e = u * u * (3 - 2 * u) * 0.5 + u * u * 0.5;
    const tt = lerp(2.0, 0, e);
    const s = hookState(tt, { trails: false });
    const c = s.cam, k = smooth(u);
    s.cam = { pos: WIDE.pos.map((x, i) => lerp(x, c.pos[i], k)), look: WIDE.look.map((x, i) => lerp(x, c.look[i], k)), fov: lerp(WIDE.fov - 3, c.fov, k) };
    s.clock = t;
    const show = u < 0.35;
    s.pA.pol = { show, angle: 0 }; s.pB.pol = { show, angle: 90 };
    return s;
  }
  const s = hookState(2.0, { trails: false });
  s.clock = t;
  s.cam = { ...WIDE, fov: WIDE.fov - 3 };          // held still: a slow zoom made the galaxy's dots shimmer
  s.pA.pol = { angle: 0 }; s.pB.pol = { angle: 90 };
  return s;
}

// ---------------------------------------------------------------- chapter 1: the pair, close
function pairState(t) {
  const k = t - T.ch1, sw = Math.sin(k * 0.25) * 1.5;
  const A = [-3, -1.4, 0], B = [3, 6.6, 0];
  return {
    clock: t,
    cam: { pos: [sw, 1.2, 33 - k * 0.6], look: [0, 0.6, 0], fov: 40 },
    galaxy: { ...GALAXY, fade: 0.6 },
    pA: { pos: A, pol: { angle: 40 + 55 * k, blur: 1 } },
    pB: { pos: B, pol: { angle: 130 - 45 * k, blur: 1 } },
    link: { a: A, b: B, pulse: 1, gap: 1.2, size: 0.25, trim: 3 },
    anchors: { a: A, b: B },
  };
}

// ---------------------------------------------------------------- chapter 2: split screen
// Left half: Earth. Right half: light-years away. Each half is a full render with the camera slid
// main.js keeps only the middle half of each render, so the filter sits in the middle of its half.
const D = 26;
const EARTH_SUN = [-0.9, 0.4, 0.15];
const camHalf = (side, t) => { const k = smooth(ramp(t, T.ch2, T.ch3)), d = D - 3 * k; return { pos: [0.8 * side, 2.4, d], look: [0, -0.8, 0], fov: 40 }; };
const bump = (t) => 1 + 0.45 * Math.exp(-Math.max(0, t - T.measure) / 0.12) * (t >= T.measure ? 1 : 0);
function earthHalf(t) {
  const z = t < T.measure ? lerp(-9, 0, (t - T.ch2) / (T.measure - T.ch2)) : 2.4 * (1 - Math.exp(-(t - T.measure) / 0.15));
  const done = t >= T.measure;
  return {
    clock: t, cam: camHalf(1, t), light: EARTH_SUN,
    detA: { pos: [0, 0, 0], result: done ? 'pass' : null },
    pA: { pos: [0, 0, z], scale: 0.55 * bump(t), pol: done ? { angle: 0 } : { angle: 40 + 70 * (t - T.ch2), blur: 1 } },
    earth: { pos: [10, -70, -90], rot: [-40, 0, 15], scale: 58, spin: 2.1, sun: EARTH_SUN },
  };
}
function farHalf(t) {
  const z = t < T.check ? lerp(-18, -0.9, (t - T.ch2) / (T.check - T.ch2)) : -0.9;
  const set = t >= T.measure;
  return {
    clock: t, cam: camHalf(-1, t), light: [0.1, 0.75, -0.1],
    detB: { pos: [0, 0, 0], result: t >= T.check ? 'block' : null },
    pB: { pos: [0, 0, z], scale: 0.55 * bump(t), pol: set ? { angle: 90 } : { angle: 130 - 60 * (t - T.ch2), blur: 1 } },
    far: { pos: [9, -40, -70], scale: 26, spin: 0.5, sun: [-0.3, 0.75, -0.6] },
    star: { pos: [-75, 62, -330], scale: 8 },
  };
}

export function stateAt(t) {
  if (t < T.ch1) return hookState(t);
  if (t < T.ch2) return pairState(t);
  if (t < T.ch3) return { clock: t, split: [earthHalf(t), farHalf(t)] };
  return wideState(t);
}
