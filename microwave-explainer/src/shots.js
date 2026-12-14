// The running order: for any moment t (seconds) this says where the camera is and how
// everything is posed. scene.js then draws that description.
import { T, HITS, DURATION, displayAt, spinAt, whirrAt, cookingAt, mealAt } from './timeline.js';
import { MICRO_AT, MESH_AT } from './micro.js';
import { WAVE_LEN, GUIDE_LEN } from './scene.js';
import { MW } from './microwave.js';

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const lerp = (a, b, u) => a + (b - a) * u;
const M = (x, y, z) => [MICRO_AT[0] + x, MICRO_AT[1] + y, MICRO_AT[2] + z];
const S = (x, y, z) => [MESH_AT[0] + x, MESH_AT[1] + y, MESH_AT[2] + z];

const HOOK = { pos: [32, 40, 146], look: [-3, 15, 6], fov: 40 };
const OVER = { pos: [60, 62, 132], look: [-1, 12, 0], fov: 36 };

// ---- the camera's moves. cut: true = jump straight there (a hard cut) ----
const KEYS = [
  { t: 0, ...HOOK },
  { t: 4, pos: [27, 37, 134], look: [-3, 15, 6], fov: 40, ease: 'io' },
  // time slows: push in to the door, then swing up and round as the case turns see-through
  { t: 4.9, pos: [8, 24, 86], look: [-4, 14, 8], fov: 38, ease: 'i' },
  { t: 6, ...OVER, ease: 'o' },
  // 1 the magnetron, the transformer, then the aerial
  { t: 6, cut: true, pos: [72, 46, 64], look: [15, 16, -1], fov: 34 },
  { t: 8, pos: [66, 42, 58], look: [15.5, 17, -1.5], fov: 34, ease: 'lin' },
  { t: 8, cut: true, pos: [86, 40, 64], look: [18, 3, 1], fov: 36 },
  { t: 10, pos: [82, 38, 60], look: [18, 3, 1], fov: 36, ease: 'lin' },
  { t: 10, cut: true, pos: [50, 44, 46], look: [14, 22, -3], fov: 34 },
  { t: 12, pos: [46, 46, 44], look: [12, 23, -3], fov: 34, ease: 'lin' },
  // 2 the tunnel from above, the box from the front, the door's screen close up
  { t: 12, cut: true, pos: [44, 72, 64], look: [3, 21, -2], fov: 36 },
  { t: 14, pos: [36, 74, 66], look: [0, 20, -2], fov: 36, ease: 'lin' },
  { t: 14, cut: true, pos: [2, 24, 96], look: [-6, 10, 0], fov: 36 },
  { t: 16, pos: [-2, 23, 90], look: [-6.5, 10, 0], fov: 36, ease: 'lin' },
  { t: 16, cut: true, pos: S(50, 128, 116), look: S(0, 2, -26), fov: 40 },
  { t: 18, pos: S(40, 126, 110), look: S(0, 2, -26), fov: 40, ease: 'lin' },
  // 3 the food, then right into it
  { t: 18, cut: true, pos: [18, 36, 70], look: [-6.5, 8, 2], fov: 32 },
  { t: 19.5, pos: [14, 32, 62], look: [-6.5, 8, 2], fov: 32, ease: 'lin' },
  { t: 20, pos: [-2, 14, 18], look: [-6.5, 7.5, 2], fov: 20, ease: 'i' },
  { t: 20, cut: true, pos: M(0, 0, 170), look: M(0, 0, 0), fov: 40 },
  { t: 26, pos: M(0, 0, 146), look: M(0, 0, 0), fov: 40, ease: 'lin' },
  // 4 hot and cold spots from above, then the plate turning
  { t: 26, cut: true, pos: [4, 76, 80], look: [-6, 8, 2], fov: 34 },
  { t: 28, pos: [2, 72, 76], look: [-6, 8, 2], fov: 34, ease: 'lin' },
  { t: 28.6, pos: [22, 58, 84], look: [-6, 8, 2], fov: 34, ease: 'io' },
  { t: 32, pos: [18, 56, 80], look: [-6, 8, 2], fov: 34, ease: 'lin' },
  // all the parts, then back out to the opening shot
  { t: 32, cut: true, pos: [62, 62, 112], look: [0, 7, 0], fov: 36 },
  { t: 36, pos: [52, 66, 118], look: [0, 7, 0], fov: 36, ease: 'lin' },
  { t: 37.4, ...HOOK, ease: 'io' },
  { t: DURATION, ...HOOK },
];
const EASE = { lin: (u) => u, io: smooth, i: (u) => u * u * u, o: (u) => 1 - (1 - u) * (1 - u) };

const INSIDE = ['case', 'panel', 'board', 'cavOut'];

export function stateAt(t) {
  // ---- camera ----
  let ka = KEYS[0], kb = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length; i++) if (KEYS[i].t <= t) { ka = KEYS[i]; kb = KEYS[Math.min(i + 1, KEYS.length - 1)]; }
  if (kb.cut) kb = ka;
  const u = kb === ka || kb.t === ka.t ? 0 : EASE[kb.ease ?? 'io'](clamp01((t - ka.t) / (kb.t - ka.t)));
  const mix = (a, b) => a.map((x, i) => lerp(x, b[i], u));
  let shake = 0, punch = 0;
  for (const [ht, s] of HITS) { const age = t - ht; if (age < 0 || age > 0.5) continue; shake += s * Math.exp(-age * 11); punch += s * Math.exp(-age * 8); }
  const st = {
    t, shake,
    cam: { pos: mix(ka.pos, kb.pos), look: mix(ka.look, kb.look), fov: lerp(ka.fov, kb.fov, u) * (1 - 0.06 * Math.min(1.2, punch)) },
    display: displayAt(t), spin: spinAt(t), fan: whirrAt(t) * 30,
  };

  // ---- the opening: the meal goes in, the door shuts. tau runs through the loop point (t = 40 is t = 0) ----
  const tau = t >= T.again ? t - DURATION : t;
  const opening = tau < T.slowing;
  const m = mealAt(t);
  if (opening && tau < 0.55) {
    const k = smooth(ramp(tau, -0.5, 0.55));
    const pos = [lerp(-5, MW.tt.x, k), lerp(10.5, MW.tt.y + 0.02, k * k), lerp(46, MW.tt.z, k)];
    st.meal = { on: 'free', pos, ry: lerp(0.15, 0, k), ...m };
    st.arm = { pos: [pos[0] + 5, pos[1] + 0.8, pos[2] + 6.5], ry: -0.5, rx: -0.1 };
  } else {
    st.meal = { on: 'plate', ...m };
    if (opening && tau < 1.15) { const k = smooth(ramp(tau, 0.55, 1.15)); st.arm = { pos: [MW.tt.x + 5 + k * 22, MW.tt.y + 0.8 + k * 3, MW.tt.z + 6.5 + k * 44], ry: -0.5, rx: -0.1 }; }
  }
  // the door: open at the start, slams at 1.5, pops open again at the ding
  st.door = opening ? 1 - ramp(tau, 1.1, T.slam) ** 2 : t >= T.ding ? smooth(ramp(t, T.ding + 0.1, T.ding + 0.55)) : 0;
  if (t >= T.ding && t < T.again) st.meal.steam = 1;
  st.lamp = st.door > 0.02 || cookingAt(t) ? 1 : 0;

  // ---- what is see-through ----
  if (t >= T.slowing + 0.3 && t < T.outro + 1.2) {
    st.ghost = [...INSIDE];
    // the tunnel's walls fade to see-through (its frame stays) whenever the waves inside it need to be seen
    st.guideSee = t < T.ch1 ? smooth(ramp(t, T.slowing + 0.5, T.inside + 0.3)) : t < T.waves ? 0 : t < T.ch2 ? smooth(ramp(t, T.waves, T.waves + 0.4))
      : t < T.screen ? smooth(ramp(t, T.ch2 + 1, T.ch2 + 1.5)) : t < T.outro ? 1 : 1 - smooth(ramp(t, T.outro + 0.2, T.outro + 1));
    if (t < T.ch1 || t >= T.bounce) st.ghost.push('door');
    st.xray = t < T.ch1 ? smooth(ramp(t, T.slowing + 0.3, T.inside + 0.1)) : t >= T.outro ? 1 - smooth(ramp(t, T.outro + 0.2, T.outro + 1.2)) : 1;
  }

  // ---- the magnetron, the electricity feeding it, and the waves ----
  const seeIn = t >= T.inside && t < T.outro;
  st.magnetron = seeIn && t >= T.ch1 ? 1 : 0;
  if (t >= T.power - 0.5 && t < T.ch2) st.power = (t - T.power) * 1.4;
  const flow = t * 1.3;                         // the wave pattern slides along at this many wavelengths a second (slow motion)
  if (t >= T.waves && t < T.ch2) st.wave = { from: 0, to: GUIDE_LEN * ramp(t, T.waves + 0.2, T.waves + 1.6), phase: flow };
  else if (t >= T.ch2 && t < T.screen) st.wave = { from: 0, to: lerp(0, WAVE_LEN, ramp(t, T.ch2 + 1, T.bounce + 1.4)), phase: flow };
  else if (t >= T.ch3 && t < T.micro) st.wave = { from: 0, to: WAVE_LEN, phase: flow };
  else if (t >= T.recap && t < T.outro) st.wave = { from: 0, to: WAVE_LEN * ramp(t, T.recap + 0.3, T.recap + 3), phase: flow };

  // ---- close-up worlds ----
  if (t >= T.screen && t < T.ch3) st.mesh = { time: t - T.screen };
  if (t >= T.micro && t < T.ch4) {
    const phase = t < T.flip ? 0.35 * Math.sin((t - T.micro) * 2.2) : t < T.heat ? Math.PI * 2 * (t - T.flip) : Math.PI * 4 + Math.PI * 4 * (t - T.heat);
    st.micro = { phase, heat: ramp(t, T.heat - 0.4, T.ch4 - 0.3) };
  }
  // ---- hot and cold spots ----
  if (t >= T.ch4 && t < T.recap) st.spots = smooth(ramp(t, T.ch4 + 0.2, T.ch4 + 0.7)) * (1 - ramp(t, T.recap - 0.3, T.recap));
  return st;
}
