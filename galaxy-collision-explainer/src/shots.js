// Turns a moment of the video into a state for scene.js. One small function per shot; stateAt(t)
// picks the shot. Model sheets (sheets.js) use the same functions with fixed numbers.
import { T, DURATION, clamp01, smooth, ramp } from './timeline.js';
import { heightAt } from './land.js';

const lerp = (a, b, u) => a + (b - a) * u;
const lerp3 = (a, b, u) => a.map((x, i) => lerp(x, b[i], u));
const logLerp = (a, b, u) => a * Math.pow(b / a, u);

// ---- the night sky over the hills: the viewer stands in the meadow and looks up ----
export const EYE = [0, heightAt(0, 0) + 1.7, 0];
const SKYDIR = (() => { const d = [0.1, 0.42, -1], n = Math.hypot(...d); return d.map((x) => x / n); })();
const SKYDIST = 5000;
const skyAt = (dir = SKYDIR) => dir.map((x, i) => EYE[i] + x * SKYDIST);

/** The night landscape, with whatever is in the sky (o.gal) */
function night(o = {}) {
  return {
    land: true, ambient: 0.6, light: [0.15, 0.9, -0.5],
    sky: { band: o.band ?? 1.9, bandAxis: [0.9, 0.25, 0.3], starFade: o.starFade ?? 1, glow: o.glow ?? 0, glowDir: SKYDIR },
    exposure: o.exposure ?? 1.0, dust: 1.4,
    cam: { pos: o.eye ?? EYE, look: o.look ?? [EYE[0] + 6, EYE[1] + (o.pitch ?? 46), EYE[2] - 100], fov: o.fov ?? 62, near: 0.5 },
    gal: o.gal, anchors: o.anchors,
  };
}
/** Andromeda in the night sky. size: its radius in metres at 5 km (2600 = filling the sky) */
export function skyState(o = {}) {
  const rad = o.size ?? 2600;
  return night({ ...o, gal: { mode: 'calm', B: { pos: skyAt(), rot: o.rot ?? [62, 18, -28], scale: rad / 22 }, gain: o.gain ?? 0.4, haze: 7, hazeGain: o.hazeGain ?? 0.05, dustRatio: 1.2 } });
}

// ---- the opening: Andromeda already growing (the loop's last half second runs into this) ----
function hook(t) {
  const u = t / 2.5;                                   // may be a little below 0 at the very end of the video
  return { ...skyState({ size: 2300 + 400 * u, pitch: 46 + 3 * u }) };
}

// ---- 1: how far, how fast. From close above the Milky Way, out until Andromeda shows, 2.5 Mly away ----
const M31_AT = [0, 780, 0];                            // 780 kiloparsecs = about 2.5 million light-years
function far(t) {
  const u = smooth(ramp(t, T.ch1 + 0.1, T.wide - 0.4));
  const d = logLerp(42, 2900, u);
  // the Milky Way stays in the lower third while the camera backs away, so Andromeda comes in from the top
  const ly = 0.116 * d * smooth(ramp(t, T.ch1 + 0.3, T.ch1 + 1.3));
  const k = clamp01(u * 1.15);
  return {
    // the wide shot fills up with background stars and the faint band of light, so it is not an empty dark frame
    sky: { band: lerp(0.5, 1.3, smooth(ramp(k, 0.4, 1))), starFade: lerp(0.5, 1, smooth(ramp(k, 0.4, 1))) }, tol: 5,
    gal: {
      mode: 'calm', A: { rot: [-62, 6 * t, 0] }, B: { pos: M31_AT, rot: [-13, 0, 20] },
      // far away, each galaxy gets a bigger, stronger soft glow so it still reads as a galaxy, not a speck
      gain: logLerp(0.32, 0.04, k), haze: Math.round(lerp(7, 20, k)), hazeGain: logLerp(0.04, 0.0016, k), dustRatio: lerp(1.1, 0.25, k),
    },
    exposure: lerp(1.0, 1.4, k), dust: lerp(1.2, 0, smooth(ramp(k, 0.3, 0.7))),      // dust only shows close up (far away it would pile up into a black hole in the picture)
    cam: { pos: [0, ly, d - 110 * Math.max(0, t - T.wide)], look: [0, ly, 0], fov: 40, far: 80000 },      // a slow push in
    anchors: { sun: [8, 0, 0], mw: [0, 0, 0], m31: M31_AT },
  };
}

// ---- 2: the crash (the simulation, fast forward) ----
/** screen time -> simulation time (more time where things happen) */
const SIMKEYS = [[T.ch2, 32], [T.pass, 72], [T.tails, 110], [T.merged, 210], [T.stars, 330]];
function simTime(t) {
  for (let i = 1; i < SIMKEYS.length; i++) {
    const [a, x] = SIMKEYS[i - 1], [b, y] = SIMKEYS[i];
    if (t <= b) return lerp(x, y, (t - a) / (b - a));
  }
  return SIMKEYS[SIMKEYS.length - 1][1];
}
// where the camera looks, following the middle of the two galaxies (from the simulation's centres)
const MIDS = [[30, [0.3, 2.0, 0.15]], [70, [2.1, 1.1, 0.9]], [100, [4.2, 0.3, 2.1]], [130, [2.3, -0.6, 2.8]], [150, [-0.4, -1.4, 2.9]], [210, [-1.8, -3.2, 3.05]], [330, [-5.5, -6.6, 3.7]]];
function midAt(st) {
  for (let i = 1; i < MIDS.length; i++) {
    const [a, x] = MIDS[i - 1], [b, y] = MIDS[i];
    if (st <= b) return lerp3(x, y, smooth((st - a) / (b - a)));
  }
  return MIDS[MIDS.length - 1][1];
}
export function crashState(t) {
  const st = simTime(t), m = midAt(st);
  // the camera: an angled view from above the orbit, circling slowly; it comes in closer for the merged galaxy
  const a = lerp(-0.35, 0.35, (t - T.ch2) / (T.stars - T.ch2));
  const dist = lerp(180, 150, smooth(ramp(t, T.ch2, T.stars)));
  const pos = [m[0] + Math.sin(a) * dist * 0.55, m[1] + dist * 0.8, m[2] + Math.cos(a) * dist * 0.55];
  const age = smooth(ramp(st, 200, 330));
  return {
    sky: { band: 0.5, starFade: 0.5 }, tol: 5,
    gal: { mode: 'crash', t: st, gain: lerp(0.22, 0.1, age), haze: Math.round(lerp(7, 9, age)), hazeGain: lerp(0.03, 0.022, age), dustRatio: 0.6, age },
    exposure: 1.0, dust: 1.0,
    cam: { pos, look: m, fov: 40, roll: 90 },
    anchors: { crash: true },
  };
}

// ---- two stars glide past each other (not to scale: really about 4 light-years apart) ----
export function starsState(t) {
  const u = (t - T.stars) / (T.ch3 - T.stars);
  return {
    sky: { band: 1.2, starFade: 1 }, tol: 0.2, clock: t,
    stars: { a: [-2.6, lerp(-4.2, 2.4, u), 0], b: [2.8, lerp(3.6, -3.2, u), -1], ra: 1, rb: 0.75 },
    cam: { pos: [0, 0, 30], look: [0, 0, 0], fov: 40 },
  };
}

// ---- 3: your night sky, changing ----
function sky(t) {
  const push = (t - T.ch3) * 0.6;
  if (t < T.sky2) {
    // today: Andromeda is a small faint smudge (about six full moons wide, but dim)
    return { ...skyState({ size: 230, gain: 0.004, hazeGain: 0.00012, pitch: 46 + push, anchors: { skyM31: skyAt() } }), dust: 0 };
  }
  if (t < T.sky3) return skyState({ size: lerp(2500, 2700, (t - T.sky2) / 1.25), pitch: 46 + push });
  if (t < T.sky4) {
    // the crash: both galaxies torn up across the sky, new stars everywhere
    const u = (t - T.sky3) / 1.25;
    return night({ pitch: 46 + push, band: 1.4, gal: { mode: 'crash', t: lerp(104, 112, u), pos: skyAt(), rot: [70, 10, -20], scale: 75, gain: 0.32, haze: 8, hazeGain: 0.06, dustRatio: 0.8 } });
  }
  // much later: one giant, smooth glow filling the sky
  return night({ pitch: 46 + push, band: 0.6, glow: 0.9, gal: { mode: 'crash', t: 330, pos: skyAt(), rot: [60, 0, 0], scale: 95, gain: 0.28, haze: 9, hazeGain: 0.07, dustRatio: 0.5, age: 1 } });
}

// ---- the reveal and the ending: back to the hills with Andromeda big; then the loop ----
function reveal(t) {
  const u = (t - T.reveal) / (T.again - T.reveal);
  return skyState({ size: lerp(2700, 2250, smooth(u)), pitch: lerp(52, 46, smooth(u)) });
}

export function stateAt(t) {
  let s;
  if (t < T.ch1) s = hook(t);
  else if (t < T.ch2) s = far(t);
  else if (t < T.stars) s = crashState(t);
  else if (t < T.ch3) s = starsState(t);
  else if (t < T.reveal) s = sky(t);
  else if (t < T.again) s = reveal(t);
  else s = hook(t - DURATION);                         // the loop: the last moments lead straight into frame 0
  return { ...s, t };
}
