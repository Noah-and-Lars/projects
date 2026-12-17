// What you see at video time t: where your head is and looks, where your hands are on the wheel,
// the road position, the truck's gap, your speed, and the eye effects. A function of t only.
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, easeOut, easeIn, bump, vnoise, hash } from './kit.js';
import { tauOf, distAt, gapAt, speedAt, brakeAt, BRAKE_LIGHTS, T_SHUT, T_OPEN } from './timeline.js';
import { EYE, WHEEL } from './world.js';
import { CURL } from './hands.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Q = (x, y, z, order = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
export const camQ = (c) => Q(c.pitch, c.yaw, c.roll);

// eyelids: 1 = open. Squinting more with each "ah", shut for the sneeze, snapping open at T_OPEN.
const LIDS = [[0, 1], [2.05, 1], [2.25, 0.8], [2.55, 0.96], [3.45, 0.96], [3.75, 0.72], [4.45, 0.78], [4.75, 0.52], [5.6, 0.56], [5.9, 0.34], [6.55, 0.3], [6.85, 0], [T_OPEN, 0], [T_OPEN + 0.1, 1.0], [DUR(), 1]];
function DUR() { return 25; }
export function lidsAt(t) {
  let i = 0; while (i < LIDS.length - 2 && LIDS[i + 1][0] <= t) i++;
  const [t0, a] = LIDS[i], [t1, b] = LIDS[i + 1];
  if (t1 <= t0) return b;
  return lerp(a, b, easeIO(seg(t, t0, t1)));
}

// the head tipping back with each breath in, then the snap forward of the sneeze
function sneezeHead(t) {
  const back = 0.035 * ease(seg(t, 3.5, 3.85)) + 0.05 * ease(seg(t, 4.55, 4.95)) + 0.07 * ease(seg(t, 5.7, 6.2))
    - 0.02 * ease(seg(t, 4.3, 4.5)) - 0.025 * ease(seg(t, 5.45, 5.65));
  const snap = t < T_OPEN ? easeOut(seg(t, 6.6, 6.75)) : 0;   // reset once the eyes are open again
  const tremble = 0.006 * seg(t, 5.7, 6.5) * Math.sin(t * 60);
  return { pitch: back * (1 - snap) - 0.28 * snap + tremble, fwd: 0.06 * snap, drop: 0.04 * snap };
}

// a hand round the rim of the wheel at angle a (radians from 3 o'clock, anticlockwise as you look at it)
function rimGrip(a, steer, squeeze = 0) {
  const q = Q(WHEEL.tilt, 0, 0, 'XYZ');
  const u = V(1, 0, 0).applyQuaternion(q), w = V(0, 1, 0).applyQuaternion(q), n = V(0, 0, 1).applyQuaternion(q);
  const th = a + steer;
  const r = u.clone().multiplyScalar(Math.cos(th)).addScaledVector(w, Math.sin(th));
  const P = WHEEL.c.clone().addScaledVector(r, WHEEL.R);
  // back of the hand towards you, the wrist outside the rim, fingers reaching in over it and curling round behind it
  const up = w.clone().multiplyScalar(0.35);
  const b = n.clone().add(up).addScaledVector(r, -r.dot(n.clone().add(up))).normalize();
  const f = r.clone().negate();
  const curl = CURL.grip.map((v, i) => lerp(v, CURL.fist[i], squeeze));
  return { p: P.clone().addScaledVector(f, -0.08).addScaledVector(b, 0.032), f, b, curl };
}

export function shotAt(t) {
  const tau = tauOf(t);
  const blind = t >= T_SHUT && t < T_OPEN;
  const s = distAt(tau), gap = gapAt(tau), v = speedAt(tau), brake = brakeAt(tau);
  // head: steady driving with road vibration, the sneeze, the jolt of braking
  const sh = sneezeHead(t);
  const vib = 0.0016 * vnoise(t * 23) + 0.0009 * Math.sin(t * 71);
  const jolt = t >= T_OPEN ? Math.exp(-(t - T_OPEN) * 5) * Math.sin((t - T_OPEN) * 22) : 0;
  const lean = brake;                               // you get thrown forward into the belt
  const judder = t > T_OPEN && t < 17.3 ? 0.004 * Math.sin(t * 95) * seg(t, T_OPEN, T_OPEN + 0.2) * (1 - seg(t, 16.8, 17.3)) : 0;
  const cam = {
    pos: EYE.clone().add(V(0.004 * vnoise(t * 0.4 + 5), vib * 2 - sh.drop - 0.02 * lean, -sh.fwd - 0.06 * lean)),
    yaw: 0.012 * vnoise(t * 0.35 + 2) + 0.01 * jolt,
    pitch: -0.1 + 0.006 * vnoise(t * 0.5 + 9) + sh.pitch + vib + judder - 0.05 * lean + 0.03 * jolt,
    roll: 0.006 * vnoise(t * 0.3 + 1) + 0.012 * jolt,
  };
  // steering: tiny corrections, a twitch when the eyes open
  const steer = 0.025 * vnoise(tau * 0.6 + 4) + 0.06 * jolt;
  const squeeze = clamp(seg(t, 5.6, 6.6) * 0.6 + brake * 1.2 + (t >= T_OPEN && t < 18.5 ? 0.6 * (1 - seg(t, 17.5, 18.5)) : 0));
  const R = rimGrip(0.72, steer, squeeze), L = rimGrip(Math.PI - 0.72, steer, squeeze);
  const brakeOn = tau >= BRAKE_LIGHTS[0] && tau < BRAKE_LIGHTS[1];
  return {
    t, tau, blind, s, gap, v, brake, brakeOn, steer, cam, R, L, props: {},
    body: { pos: cam.pos.clone().add(V(0, 0, -0.26)), quat: Q(0, 0, 0) },   // shoulders stay where they are in the seat
    fx: {
      lids: lidsAt(t),
      // watery eyes before the sneeze, a little blur
      blur: 7 * seg(t, 3.4, 6.4),
      vignette: 0.22 + 0.25 * seg(t, 3.4, 6.6) + 0.25 * (t >= T_OPEN ? 1 - seg(t, 16.5, 19) : 0),
      sat: 1.06,
    },
  };
}
