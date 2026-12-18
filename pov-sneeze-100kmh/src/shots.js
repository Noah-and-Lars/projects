// What happens at video time t: your head (camera), your hands and legs, the eye effects, and where the
// teacher stands. Flying things (papers, books, the door) and the sneeze effects are worked out in
// stage.js from the same times. Everything is a function of t only.
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, easeOut, bump, vnoise } from './kit.js';
import { BLASTS, POWER, ROLL, TEACHER, BLINK, DURATION } from './timeline.js';
import { CURL } from './hands.js';
import { DESK_Y } from './room.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Q = (x, y, z, order = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
export const camQ = (c) => Q(c.pitch, c.yaw, c.roll);
export const EYE = V(-0.2, 1.24, 0.06);
export const VIS = 14;                       // how fast the drawn air front moves (m/s): slower than 100 km/h so you can see it

// eyelids: 1 = open; squinting with each "ah", shut for a moment at each CHOO, and the loop blink at the end
const LIDS = [[0, 1], [2.85, 1], [3.05, 0.75], [3.55, 0.85], [3.75, 0.55], [4.4, 0.6], [4.6, 0.35], [5.12, 0.3], [5.2, 0.05], [5.27, 0.05], [5.42, 1],
  [8.1, 1], [8.3, 0.6], [8.9, 0.4], [9.32, 0.3], [9.4, 0.05], [9.47, 0.05], [9.62, 1],
  [11.0, 1], [11.2, 0.6], [11.8, 0.4], [12.32, 0.3], [12.4, 0.05], [12.47, 0.05], [12.62, 1],
  [23.9, 1], [24.1, 0.7], [24.4, 0.6], [BLINK[0], 0.45], [BLINK[1], 0], [DURATION, 0]];
export function lidsAt(t) {
  let i = 0; while (i < LIDS.length - 2 && LIDS[i + 1][0] <= t) i++;
  const [t0, a] = LIDS[i], [t1, b] = LIDS[i + 1];
  if (t1 <= t0) return b;
  return lerp(a, b, easeIO(seg(t, t0, t1)));
}

// head tipping back with each breath in before a sneeze ([start of the "ah"s, CHOO])
export const BUILDS = [[2.8, 5.2], [8.1, 9.4], [11.0, 12.4], [23.9, 26.0]];
function headBack(t) {
  let p = 0;
  for (const [k, [a, b]] of BUILDS.entries()) {
    if (t < a || t > b + 0.9) continue;
    const x = seg(t, a, b);
    if (t < b) p += 0.06 * x + 0.025 * Math.sin(x * Math.PI * 3) * x;
    else p += -[0.09, 0.18, 0.26, 0][k] * easeOut(seg(t, b, b + 0.08)) * (1 - ease(seg(t, b + 0.25, b + 0.9)));   // the CHOO: snap forward, come back up
  }
  return p;
}
export const rollAt = (t) => ROLL.dist * Math.pow(easeOut(seg(t, ROLL.t, ROLL.end)), 0.9);

// ---------------- hands ----------------
const onDesk = (side, squeeze = 0) => ({ p: V(-0.2 + side * 0.21, DESK_Y + 0.03, -0.36), f: V(-side * 0.15, -0.05, -1).normalize(), b: V(0, 1, 0.05).normalize(), curl: CURL.relax.map((v, i) => lerp(v, CURL.grip[i], squeeze)) });
const deskEdge = (side) => ({ p: V(-0.2 + side * 0.34, DESK_Y + 0.01, -0.27), f: V(side * 0.15, -0.3, -1).normalize(), b: V(0, 1, 0.1).normalize(), curl: [1.1, 1.15, 1.2, 1.25, 0.6] });
function mixHand(A, B, x) {
  return { p: A.p.clone().lerp(B.p, x), f: A.f.clone().lerp(B.f, x).normalize(), b: A.b.clone().lerp(B.b, x).normalize(), curl: A.curl.map((v, i) => lerp(v, B.curl[i], x)) };
}

export function shotAt(t) {
  const roll = rollAt(t);
  const rolling = t >= ROLL.t;
  // ----- camera -----
  const hb = headBack(t);
  const kicks = BLASTS.reduce((acc, b, k) => acc + (t >= b ? [0.4, 1, 1.6][k] * Math.exp(-(t - b) * 6) * Math.sin((t - b) * 38) : 0), 0);
  const spin = rolling ? 0.2 * Math.sin(seg(t, ROLL.t, ROLL.end) * Math.PI * 1.6) * (1 - seg(t, ROLL.end - 0.2, ROLL.end + 0.4)) : 0;
  const land = t >= ROLL.end ? Math.exp(-(t - ROLL.end) * 5) * Math.sin((t - ROLL.end) * 18) : 0;
  const sink = 0.12 * ease(seg(t, ROLL.end, ROLL.end + 0.5));
  const cam = {
    pos: EYE.clone().add(V(0.01 * vnoise(t * 0.4), 0.004 * Math.sin(t * 1.6) - 0.04 * Math.abs(hb) - sink + 0.03 * land, roll)),
    yaw: 0.02 * vnoise(t * 0.3 + 4) + spin,
    pitch: -0.17 + 0.012 * vnoise(t * 0.5 + 9) + hb + 0.03 * kicks + (rolling ? 0.1 * bump(t, ROLL.t, ROLL.t + 0.15, ROLL.end - 0.2, ROLL.end + 0.6) + 0.3 * sink - 0.06 * land : 0),
    roll: 0.008 * vnoise(t * 0.3 + 1) + 0.02 * kicks + 0.15 * spin,
  };
  // ----- your hands and legs -----
  let R, L;
  const build = BUILDS.find(([a, b]) => t >= a && t < b + 0.6);
  const sq = build ? seg(t, build[0], build[1]) : 0;
  if (!rolling) {
    R = sq > 0.55 ? deskEdge(1) : onDesk(1, sq * 1.5);
    L = sq > 0.55 ? deskEdge(-1) : onDesk(-1, sq * 1.5);
  } else {
    // flung back: arms up in the air, then they flop down onto your knees
    const cs = (x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).add(cam.pos);
    const up = bump(t, ROLL.t, ROLL.t + 0.2, ROLL.end + 0.1, ROLL.end + 0.6);
    const wav = Math.sin((t - ROLL.t) * 14) * 0.06;
    const air = (s) => ({ p: cs(s * 0.32 + wav * s, 0.02 + wav, -0.5), f: V(s * 0.3, 1, -0.3).normalize(), b: V(0, 0, 1), curl: CURL.wave });
    const knee = (s) => ({ p: cam.pos.clone().add(V(s * 0.2, -0.5, -0.42)), f: V(s * 0.1, -0.2, -1).normalize(), b: V(0, 1, 0.1).normalize(), curl: CURL.relax });
    const x = ease(up);
    R = mixHand(knee(1), air(1), x); L = mixHand(knee(-1), air(-1), x);
  }
  const legs = { hipY: -0.66, hipZ: 0.0, q: Q(0, 0, 0), thigh: V(0, -0.02, -0.42), shin: V(0, -0.44, -0.04), spread: 1 };
  const fx = { lids: lidsAt(t), vignette: 0.16 + 0.22 * clamp(sq), sat: 1.06, blur: 5 * clamp(sq) };
  return { t, cam, roll, rolling, R, L, legs, props: {}, body: { pos: cam.pos.clone(), quat: Q(0, cam.yaw * 0.5, 0) }, fx };
}

// ---------------- the teacher's path ----------------
export const TEACHER_PATH = [[0, 0.7, -7.0], [10.4, 0.9, -6.9], [12.2, 1.1, -4.0], [13.7, 1.1, -4.0], [16.3, -0.05, 1.3], [DURATION, -0.05, 1.3]];
export function teacherAt(t) {
  let i = 0; while (i < TEACHER_PATH.length - 2 && TEACHER_PATH[i + 1][0] <= t) i++;
  const [t0, x0, z0] = TEACHER_PATH[i], [t1, x1, z1] = TEACHER_PATH[i + 1];
  const k = easeIO(seg(t, t0, t1));
  const walking = [TEACHER.walk1, TEACHER.walk2].some(([a, b]) => t >= a && t < b);
  return { pos: V(lerp(x0, x1, k), 0, lerp(z0, z1, k)), walking };
}
