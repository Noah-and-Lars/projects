// The running order: for any moment t (seconds) this says where the camera is and how
// everything is posed. scene.js then draws that description.
import { T, HITS, DURATION } from './timeline.js';
import { PHONE } from './phone.js';

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const lerp = (a, b, u) => a + (b - a) * u;
const mix = (a, b, u) => a.map((x, i) => lerp(x, b[i], u));
const X = PHONE.parts, PY = PHONE.pill.y, F = PHONE.D / 2;

// ---- cameras ----
const HOOK0 = { pos: [-0.8, 1.72, 2.4], look: [-0.37, 1.58, 0.6], fov: 42 };
const HOOK1 = { pos: [-0.76, 1.7, 2.12], look: [-0.37, 1.58, 0.6], fov: 42 };
const EDGE0 = { frame: 'phone', pos: [-4, PY - 30, F + 88], look: [0, PY - 4, F], fov: 40 };
const EDGE1 = { frame: 'phone', pos: [5, PY - 27, F + 80], look: [1, PY - 4, F], fov: 40 };
const IRCAM = (fov) => ({ frame: 'phone', pos: [X.ir, PY, F + 1], look: [X.ir, PY - 70, 400], fov });
const ORBIT = (u) => { const a = lerp(0.62, -0.55, u); return { frame: 'head', pos: [Math.sin(a) * 0.98, 0.1, 0.15 + Math.cos(a) * 0.98], look: [0, -0.02, 0.15], fov: 40 }; };
const INSIDE = { frame: 'phone', pos: [30, -40, 160], look: [0, 22, 0], fov: 46 };
const SIDE = { pos: [-1.3, 1.5, 0.3], look: [-0.45, 1.27, 0.9], fov: 44 };
const DIE0 = { frame: 'die', pos: [0.9, 2.1, 2.3], look: [0.2, 0, 0.1], fov: 40 };
const DIE1 = { frame: 'die', pos: [0.78, 1.35, 1.8], look: [0.45, 0.05, 0.5], fov: 40 };
const SCREEN = { frame: 'phone', pos: [18, -8, 215], look: [0, 4, 0], fov: 44 };
const PHOTO0 = { pos: [0.3, 1.55, 1.95], look: [-0.36, 1.35, 0.6], fov: 38 };
const PHOTO1 = { pos: [0.2, 1.52, 1.75], look: [-0.36, 1.37, 0.6], fov: 38 };
const TWIN0 = { pos: [-0.68, 1.58, 2.55], look: [-0.76, 1.32, 0.45], fov: 42 };
const TWIN1 = { pos: [-0.72, 1.56, 2.35], look: [-0.76, 1.33, 0.45], fov: 42 };
const TWIN_AT = { x: -1.12, z: 0.3, sit: true };

const glide = (a, b, u) => ({ ...a, pos: mix(a.pos, b.pos, u), look: mix(a.look, b.look, u), fov: lerp(a.fov, b.fov, u) });

/** The phone: 0.5 at the very start (already rising), 1 = held up to the face. Lowered and raised again at the end so it loops. */
function liftAt(t) {
  if (t < T.outro) return lerp(0.5, 1, smooth(ramp(t, 0, 0.55)));
  if (t < 23.4) return lerp(1, 0.32, smooth(ramp(t, T.outro + 0.1, 23.4)));
  return lerp(0.32, 0.5, smooth(ramp(t, 23.4, DURATION)) * 0.5 + ramp(t, 23.4, DURATION) * 0.5);
}

export function stateAt(t) {
  let punch = 0;
  for (const [ht, s] of HITS) { const age = t - ht; if (age < 0 || age > 0.5) continue; punch += s * Math.exp(-age * 8); }
  const st = { t, me: { lift: liftAt(t) }, glow: 1, night: 1, screen: 'lock' };

  if (t < T.ch1) {
    st.cam = glide(HOOK0, HOOK1, smooth(t / T.ch1));
    st.dots = { on: t >= T.fire ? 1 : 0, spread: (t - T.fire) * 3.2 };
    st.laser = t >= T.fire;
  } else if (t < T.edge) {
    // no cut: fly from the person to the top edge of the phone
    // two legs: up and over the top of the phone (clear of the arm), then down to its top edge
    const OVER = { frame: 'phone', pos: [-210, 50, 30], look: [0, 25, 0], fov: 40 }, mid = T.ch1 + 0.6;
    st.cam = t < mid ? { a: HOOK1, b: OVER, u: ramp(t, T.ch1, mid) ** 1.6 } : { a: OVER, b: EDGE0, u: 1 - (1 - ramp(t, mid, T.edge)) ** 1.6 };
    st.night = lerp(1, 0.4, ramp(t, T.ch1 + 0.6, T.edge)); st.screenFade = lerp(1, 0.45, ramp(t, T.ch1 + 0.6, T.edge));
  } else if (t < T.ir) {
    st.cam = glide(EDGE0, EDGE1, smooth(ramp(t, T.edge, T.ir)));
    st.night = 0.4; st.glow = 0.7; st.screenFade = 0.45;
    st.laser = t >= T.laser; st.flood = t >= T.flood ? 1 : 0;
  } else if (t < T.ch2) {
    // what the infrared camera sees: the flood light first, then the dots alone
    st.cam = IRCAM(lerp(64, 56, smooth(ramp(t, T.ir, T.ch2))));
    st.ir = 1; st.flood = t < T.dark ? 1 : lerp(1, 0, ramp(t, T.dark, T.dark + 0.25));
    st.dots = { on: 1, dark: smooth(ramp(t, T.dark, T.dark + 0.3)) };
  } else if (t < T.ch3) {
    // round the head: the dots bend over the nose, then the depth map
    st.cam = ORBIT(smooth(ramp(t, T.ch2, T.ch3 + 0.3)));
    st.night = 0.6;
    st.dots = { on: 1, depth: smooth(ramp(t, T.depth, T.depth + 0.5)) };
  } else if (t < T.die) {
    // a new angle from beside them: the map turns into numbers that fly into the phone, then fly in, the screen turns see-through
    st.cam = t < T.ch3 + 0.5 ? glide(HOOK1, { ...HOOK1, pos: [-0.72, 1.68, 1.95] }, smooth(ramp(t, T.ch3, T.ch3 + 0.5))) : { a: { ...HOOK1, pos: [-0.72, 1.68, 1.95] }, b: INSIDE, u: smooth(ramp(t, T.ch3 + 0.5, T.chipZoom - 0.05)) };
    st.night = lerp(1, 0.6, ramp(t, T.ch3 + 0.4, T.chipZoom)); st.glow = 0.7;
    st.dots = { on: 1 - ramp(t, T.ch3 + 0.3, T.ch3 + 0.5), depth: 1 - ramp(t, T.ch3 + 0.3, T.ch3 + 0.5) };
    st.xray = smooth(ramp(t, T.ch3 + 0.6, T.chipZoom));
  } else if (t < T.unlock) {
    st.show = 'die'; st.night = 0;
    st.cam = glide(DIE0, DIE1, smooth(ramp(t, T.die, T.unlock)));
    st.lock = smooth(ramp(t, T.match, T.match + 0.4));
  } else if (t < T.ch4) {
    st.cam = glide(SCREEN, { ...SCREEN, pos: [10, -6, 200] }, ramp(t, T.unlock, T.ch4));
    st.night = 0.6; st.screen = t < T.unlock + 0.5 ? 'open' : 'home';
  } else if (t < T.twin) {
    // a printed photo held up to the phone
    st.cam = glide(PHOTO0, PHOTO1, smooth(ramp(t, T.ch4, T.twin)));
    st.me.photo = smooth(ramp(t, T.ch4, T.ch4 + 0.5));
    st.dots = { on: t >= T.ch4 + 0.4 ? 1 : 0, spread: (t - T.ch4 - 0.4) * 3, depth: smooth(ramp(t, T.flat, T.flat + 0.3)) };
    st.screen = t >= T.flat + 0.5 ? 'fail' : 'lock';
  } else if (t < T.outro) {
    // the identical twin sits down beside them; the phone turns to the twin's face
    st.cam = glide(TWIN0, TWIN1, smooth(ramp(t, T.twin, T.outro)));
    st.twin = { ...TWIN_AT, headTurn: 0.35 };
    const u = smooth(ramp(t, T.twin, T.twin + 0.45));
    st.me = { lift: 1, headTurn: -0.45 * u, phoneAt: mix([-0.06, 1.5, 0.72], [-0.42, 1.5, 0.7], u), aim: u > 0.02 ? 'twinFace' : 'face' };
    st.dots = { on: t >= T.twin + 0.3 ? 1 : 0, spread: Math.min(0.62, (t - T.twin - 0.3) * 3) };
    st.screen = t >= T.twin + 0.6 ? 'open' : 'lock';
  } else {
    st.cam = { ...HOOK0 };
  }
  st.cam.fov = (st.cam.fov ?? 40) * (1 - 0.05 * Math.min(1.2, punch));      // a small zoom punch on each hit
  if (st.cam.a) { st.cam.a = { ...st.cam.a, fov: (st.cam.a.fov ?? 40) * (1 - 0.05 * Math.min(1.2, punch)) }; st.cam.b = { ...st.cam.b, fov: (st.cam.b.fov ?? 40) * (1 - 0.05 * Math.min(1.2, punch)) }; }
  return st;
}
