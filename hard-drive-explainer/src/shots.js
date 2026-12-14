// The running order: for any moment t (seconds) this says where the camera is and how
// everything is posed. scene.js then draws that description.
import { T, HITS, DURATION, speedAt } from './timeline.js';
import { GAP_AT, BITS_AT } from './micro.js';

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const lerp = (a, b, u) => a + (b - a) * u;
const A = (x, y, z) => [GAP_AT[0] + x, GAP_AT[1] + y, GAP_AT[2] + z];
const B = (x, y, z) => [BITS_AT[0] + x, BITS_AT[1] + y, BITS_AT[2] + z];

const HOOK = { pos: [60, 235, 280], look: [-2, 8, 40], fov: 40 };

// ---- the camera's moves in the room (mm). cut: true = a hard cut ----
const KEYS = [
  { t: 0, ...HOOK },
  { t: T.slowing, pos: [55, 225, 266], look: [-2, 8, 40], fov: 40, ease: 'lin' },
  { t: T.ch1, pos: [30, 140, 200], look: [0, 10, 52], fov: 38, ease: 'i' },
  // 1 the platters from the side (the wall see-through), then the arm from above
  { t: T.ch1, cut: true, pos: [100, 34, 180], look: [0, 10, 62], fov: 36 },
  { t: T.arm, pos: [86, 30, 166], look: [0, 10, 62], fov: 36, ease: 'lin' },
  { t: T.arm, cut: true, pos: [50, 150, 110], look: [-10, 14, 20], fov: 36 },
  { t: T.ch2, pos: [45, 140, 100], look: [-10, 14, 20], fov: 36, ease: 'lin' },
  // (8 - 9.5 the dive to the head and 9.5 - 21 the close-ups are worked out below)
  { t: T.recap, cut: true, pos: [0, 300, 150], look: [0, 10, 38], fov: 40 },
  { t: T.outro, pos: [8, 292, 158], look: [0, 10, 38], fov: 40, ease: 'lin' },
  { t: T.again, ...HOOK, ease: 'io' },
  { t: DURATION, ...HOOK },
];
const EASE = { lin: (u) => u, io: smooth, i: (u) => u * u * u, o: (u) => 1 - (1 - u) * (1 - u) };

// ---- the disk's angle: about 3 turns a second as drawn at "real speed" (the true 120 a second
// would just look still at 30 frames a second), a slow crawl in slow motion ----
const REAL = 20, SLOW = 0.8, DT = 1 / 600;
const SPIN = [0];
for (let i = 1; i <= DURATION / DT + 1; i++) { const t = (i - 0.5) * DT; SPIN.push(SPIN[i - 1] + DT * (SLOW + (REAL - SLOW) * speedAt(t))); }
function spinAt(t) {
  if (t >= T.again) return REAL * (t - DURATION);           // the end runs straight into the start
  return SPIN[Math.min(SPIN.length - 1, Math.round(t / DT))];
}

// ---- the arm: at real speed it flicks between tracks; in slow motion it glides ----
const hash = (n) => { const x = Math.sin(n * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x); };
function armReal(tau) {
  const P = 0.32, k = Math.floor(tau / P), u = tau / P - k;
  const r = (n) => 20 + 24 * hash(n + 9);
  return lerp(r(k), r(k + 1), smooth(u / 0.22));            // a quick snap, then a hold
}
function armAt(t) {
  if (t < T.slowing) return armReal(t);
  if (t >= T.again) return armReal(t - DURATION);
  const r0 = armReal(T.slowing);
  if (t < T.arm) return lerp(r0, 22, smooth(ramp(t, T.slowing, T.ch1)));
  if (t < T.ch2) return t < T.arm + 0.7 ? 22 : t < T.arm + 1.7 ? lerp(22, 44, smooth(ramp(t, T.arm + 0.7, T.arm + 1.05))) : lerp(44, 26, smooth(ramp(t, T.arm + 1.7, T.arm + 2.05)));
  if (t < T.outro) return 26 + 8 * smooth(ramp(t, T.recap, T.outro));
  return lerp(34, armReal(T.again - DURATION), smooth(ramp(t, T.outro, T.again)));
}

// ---- the close-up of the gap: the camera pulls back on a log scale (each second covers the same zoom factor) ----
const GAPK = [
  { t: T.gap, pos: A(-700, 3, 45), look: A(-590, 2, 0) },
  { t: T.dust - 0.2, pos: A(-740, 5, 62), look: A(-600, 2, 0) },
  { t: T.dust + 0.8, pos: A(-3700, 1300, 9500), look: A(-4400, 1100, -1000) },
  { t: T.hair - 0.1, pos: A(-3600, 1250, 9100), look: A(-4300, 1080, -1000) },
  { t: T.hair + 1.0, pos: A(-42000, 80000, 400000), look: A(-52000, 40000, -20000) },
  { t: T.ch3, pos: A(-41000, 78000, 385000), look: A(-51000, 39000, -20000) },
];
function gapCam(t) {
  let i = 0; while (i < GAPK.length - 2 && t >= GAPK[i + 1].t) i++;
  const a = GAPK[i], b = GAPK[i + 1], u = smooth(ramp(t, a.t, b.t));
  const off = (k) => k.pos.map((x, j) => x - k.look[j]);
  const oa = off(a), ob = off(b), la = Math.hypot(...oa), lb = Math.hypot(...ob);
  const len = Math.exp(lerp(Math.log(la), Math.log(lb), u));
  const w = la === lb ? u : (len - la) / (lb - la);         // the aim moves in step with the distance
  const dir = oa.map((x, j) => lerp(x / la, ob[j] / lb, w));
  const dl = Math.hypot(...dir);
  const look = a.look.map((x, j) => lerp(x, b.look[j], w));
  return { pos: look.map((x, j) => x + (dir[j] / dl) * len), look, fov: 30 + 10 * smooth(ramp(t, T.dust - 0.2, T.dust + 0.8)), near: len * 0.02, far: len * 15 };      // a short far limit: the head and disk run back a long way, and their far ends fought for pixels
}

export function stateAt(t) {
  let punch = 0;
  for (const [ht, s] of HITS) { const age = t - ht; if (age < 0 || age > 0.5) continue; punch += s * Math.exp(-age * 8); }
  const st = { t, spin: spinAt(t), arm: armAt(t) };

  if (t >= T.ch2 && t < T.gap) {
    // dive in to the head at the arm's tip
    const u = EASE.i(ramp(t, T.ch2, T.gap));
    st.cam = { look: 'head', rel: [lerp(40, -3, u), lerp(70, 3, u), lerp(90, 6, u)], fov: 34, near: lerp(2, 0.3, u) };
  } else if (t >= T.gap && t < T.ch3) {
    st.cam = gapCam(t);
    st.gap = { air: t * 0.04 };
  } else if (t >= T.ch3 && t < T.recap) {
    const u = ramp(t, T.ch3, T.recap);
    st.cam = { pos: B(lerp(-30, 0, u), lerp(230, 215, u), lerp(250, 230, u)), look: B(-10, -10, 0), fov: 40, near: 20, far: 5000 };
    const slide = (t - T.ch3) * 2.2;
    st.bits = { slide, from: t >= T.write ? (T.write - T.ch3) * 2.2 : null, tipX: -42 };
  } else {
    let ka = KEYS[0], kb = KEYS[KEYS.length - 1];
    for (let i = 0; i < KEYS.length; i++) if (KEYS[i].t <= t) { ka = KEYS[i]; kb = KEYS[Math.min(i + 1, KEYS.length - 1)]; }
    if (kb.cut) kb = ka;
    const u = kb === ka || kb.t === ka.t ? 0 : EASE[kb.ease ?? 'io'](clamp01((t - ka.t) / (kb.t - ka.t)));
    const mix = (a, b) => a.map((x, i) => lerp(x, b[i], u));
    st.cam = { pos: mix(ka.pos, kb.pos), look: mix(ka.look, kb.look), fov: lerp(ka.fov, kb.fov, u) };
  }
  st.cam.fov *= 1 - 0.05 * Math.min(1.2, punch);              // a small zoom punch on each hit
  if (t >= T.ch1 && t < T.arm) st.ghost = ['base'];
  return st;
}
