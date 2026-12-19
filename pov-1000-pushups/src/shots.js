// What you see at any moment t: where your head is (low over your hands, going up and down with each
// push-up), where your shoulders and hands are, what the place is doing, the whale, and the picture effects.
// Everything is a function of t only, so any frame can be drawn on its own.
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, easeIn, easeOut, bump, vnoise } from './kit.js';
import { sceneAt, downAt, repPhase, ZAP, STAMP, WHALE } from './timeline.js';
import { PLACE_AT } from './world.js';
import { CURL } from './hands.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Q = (x, y, z, order = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
export const camQ = (c) => Q(c.pitch, c.yaw, c.roll);

// shoulder height: up (arms straight) .. down (chest near the floor)
const UP = 0.56, DOWN = 0.21;

// how far down you are; on day 365 the reps stop at the stamp, then the whale squashes you and you push it up
function depth(t, sc) {
  if (sc.id !== 'airport' || t < 15.15) return downAt(t);
  const d0 = downAt(15.15);
  if (t < WHALE.land) return lerp(d0, 0, easeIO(seg(t, 15.15, 15.5)));
  const squash = easeOut(seg(t, WHALE.land, WHALE.land + 0.12));                 // flattened to the floor
  const push = easeIO(seg(t, 16.75, 17.85));                                      // ...and slowly push it up anyway
  return clamp(lerp(0, 1.05, squash) - 0.85 * push);
}

export function shotAt(t) {
  const sc = sceneAt(t), u = t - sc.t;
  const O = V(...PLACE_AT[sc.id]);
  const S = { t, scene: sc, place: sc.id, look: { sleeve: sc.sleeve, grow: sc.grow, red: sc.red, tape: sc.tape } };
  // day 1 gets bigger arms? no: day 1 stays normal; arms shake at the end of day 1
  const d = depth(t, sc);
  const hS = lerp(UP, DOWN, d);
  const p = repPhase(t);
  // tremble: end of day 1 (tired arms), and under the whale
  const shake = sc.id === 'bed' ? 0.006 * seg(t, 2.9, 3.6) : sc.id === 'airport' ? 0.004 * seg(t, WHALE.land, WHALE.land + 0.1) + 0.003 * seg(t, 16.8, 17.2) : 0.0015;
  const tr = (k) => shake * (vnoise(t * 23 + k) + 0.5 * vnoise(t * 41 + k + 7));
  // the head: just above the shoulders, a little forward; looks down at the floor between your hands
  const sway = 0.012 * Math.sin(p * Math.PI * 2 + 0.6);
  const cam = { pos: O.clone().add(V(sway + tr(1), hS + 0.07 + tr(2), -0.04)), yaw: 0.02 * vnoise(t * 0.5 + 3) + tr(3) * 2, pitch: lerp(-0.80, -1.1, d), roll: 0.02 * Math.sin(p * Math.PI * 2) + tr(4) * 3 };
  // each place opens with a look up at where you are
  if (sc.id !== 'bed' || t < 1.6) {
    const lu = sc.id === 'bed' ? 0.5 * (1 - easeIO(seg(t, 0.9, 1.7))) : 0.55 * (1 - easeIO(seg(u, 0.2, 0.75)));
    cam.pitch += lu; cam.pos.y += 0.05 * lu;
  }
  // the hit when the whale lands
  if (sc.id === 'airport') { const hit = bump(t, WHALE.land, WHALE.land + 0.03, WHALE.land + 0.05, WHALE.land + 0.4); cam.roll += 0.06 * hit * Math.sin(t * 60); cam.pitch -= 0.12 * hit; }
  // day 365: after the stamp you look up... and the whale lands in front of you
  if (sc.id === 'airport') {
    const up = easeIO(seg(t, 15.4, 15.7)), back = easeOut(seg(t, WHALE.land - 0.05, WHALE.land + 0.06));
    cam.pitch = lerp(lerp(cam.pitch, 0.8, up), -0.5 - 0.2 * d, back);
  }
  S.cam = cam; S.fov = 86;
  // shoulders and hands (hands planted: fingers forward and a little out)
  for (const [side, m] of [['R', 1], ['L', -1]]) {
    S[side] = {
      sh: O.clone().add(V(m * 0.19 + sway, hS - 0.02, 0.05)),
      p: O.clone().add(V(m * 0.155, 0.002, -0.25)),
      f: V(m * 0.22, 0, -1), b: V(0, 1, 0), curl: CURL.splay,
      pole: V(m * 1, 0.1, 0.7),
    };
  }
  // the whale: falls out of nowhere and lands on your back; fins flop down either side
  if (sc.id === 'airport' && t >= WHALE.fall) {
    // it comes straight down the line you are looking along, so it stays in the middle of the view and grows
    const D = lerp(13, 0, easeIn(seg(t, WHALE.fall, WHALE.land)));
    const restY = hS + 0.1;
    S.whale = { y: restY + 0.72 * D, z: -0.69 * D, bounce: 0.04 * Math.sin((t - WHALE.land) * 18) * Math.exp(-(t - WHALE.land) * 6) * (t > WHALE.land ? 1 : 0), finOpen: easeOut(seg(t, WHALE.land - 0.05, WHALE.land + 0.2)), tail: Math.sin(t * 3) * 0.15, blink: (t > 17.2 && t < 17.32) };
  }
  // breath clouds in the snow
  if (sc.id === 'snow') S.breath = p % 1;
  // sweat drips on the beach and in the airport
  S.sweat = 0;
  // the pain flash at the left wrist
  S.zap = sc.id === 'beach' ? bump(t, ZAP.t, ZAP.t + 0.05, ZAP.t + 0.35, ZAP.t + 1.0) : 0;
  S.fx = {
    vignette: { bed: 0.25, rain: 0.5, snow: 0.18, beach: 0.32, airport: 0.2 }[sc.id],
    sat: { bed: 1.1, rain: 1.15, snow: 1.0, beach: 1.15, airport: 1.05 }[sc.id],
    hue: 0, blur: 0, wobble: 0,
    red: 0.22 * S.zap + (sc.id === 'airport' ? 0.12 * bump(t, WHALE.land, WHALE.land + 0.03, WHALE.land + 0.1, WHALE.land + 0.6) : 0),
    lids: 1,
  };
  return S;
}
