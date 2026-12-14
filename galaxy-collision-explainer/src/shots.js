// Turns a moment of the video into a state for scene.js (see the shot list in the README).
import { T, clamp01, smooth, ramp } from './timeline.js';
import { heightAt } from './land.js';

const lerp = (a, b, u) => a + (b - a) * u;
const lerp3 = (a, b, u) => a.map((x, i) => lerp(x, b[i], u));

// ---- the night sky over the hills: the viewer stands in the clearing and looks up ----
export const EYE = [0, heightAt(0, 0) + 1.7, 0];
/** Where in the sky Andromeda sits (a direction), and how it is turned */
const SKYDIR = [0.1, 0.42, -1];
export function skyState(o = {}) {
  const n = Math.hypot(...SKYDIR), d = SKYDIR.map((x) => x / n);
  const dist = 5000, rad = o.size ?? 2600;           // rad: Andromeda's radius in the sky, in metres at 5 km
  const at = d.map((x, i) => EYE[i] + x * dist);
  return {
    land: true, ambient: 0.6, light: [0.15, 0.9, -0.5],
    sky: { band: o.band ?? 1.9, bandAxis: [0.9, 0.25, 0.3], starFade: 1 },
    gal: { mode: 'calm', B: { pos: at, rot: o.rot ?? [62, 18, -28], scale: rad / 22 }, gain: o.gain ?? 0.4, haze: 7, hazeGain: 0.05, dustRatio: 1.2 },
    exposure: o.exposure ?? 1.0, dust: 1.4,
    cam: { pos: o.eye ?? EYE, look: o.look ?? [EYE[0] + 6, EYE[1] + (o.pitch ?? 46), EYE[2] - 100], fov: o.fov ?? 62, near: 0.5 },
  };
}

export function stateAt(t) {
  // for now (checkpoint 1) the whole video is the opening shot; the chapters come in the full draft
  const u = clamp01(t / 2.5);
  return { ...skyState({ size: lerp(2300, 2650, u) }), t };
}
