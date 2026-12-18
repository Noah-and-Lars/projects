// What you see at any moment t: where your head is and looks, where each hand is and what it holds,
// what the rooms are doing (fridge door, which cans are gone), the lights, and the picture effects.
// Everything is a function of t only, so any frame can be drawn on its own.
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, easeIn, easeOut, bump, vnoise, hash } from './kit.js';
import { sceneAt, LIDS, CANS, LAPSE, cansAt, FPS } from './timeline.js';
import { ROOM_AT, fridgeCanPos, CAN_H } from './flat.js';
import { CURL } from './hands.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BD = V(...ROOM_AT.bed), K = V(...ROOM_AT.kitchen), BA = V(...ROOM_AT.bath);
const Q = (x, y, z, order = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
const lerpV = (a, b, x) => a.clone().lerp(b, x);
const nlerp = (a, b, x) => a.clone().lerp(b, x).normalize();

export function lidsAt(t) {
  let i = 0; while (i < LIDS.length - 2 && LIDS[i + 1][0] <= t) i++;
  const [t0, a] = LIDS[i], [t1, b] = LIDS[i + 1];
  if (t1 <= t0) return b;
  return lerp(a, b, easeIO(seg(t, t0, t1)));
}

// camera from a position and a point to look at; yaw 0 looks down -z
function look(pos, at, roll = 0) {
  const d = at.clone().sub(pos);
  return { pos: pos.clone(), yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), roll };
}
const camQ = (c) => Q(c.pitch, c.yaw, c.roll);

// ---- hands: a target is { p (palm centre), f (finger direction), b (back of the hand direction), curl } ----
function mixT(A, B, x, arc = 0.05) {
  const p = lerpV(A.p, B.p, x).addScaledVector(V(0, 1, 0), Math.sin(Math.PI * x) * Math.min(arc, A.p.distanceTo(B.p) * 0.3));
  return { p, f: nlerp(A.f, B.f, x), b: nlerp(A.b, B.b, x), curl: A.curl.map((v, k) => lerp(v, B.curl[k], x)) };
}
// keys: [[t, fn(t) -> target], ...]; eased between neighbours
function track(t, keys) {
  let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const [t0, fa] = keys[i], [t1, fb] = keys[i + 1];
  const x = easeIO(seg(t, t0, t1));
  if (x <= 0) return fa(t); if (x >= 1) return fb(t);
  return mixT(fa(t), fb(t), x);
}
// a prop's pose: { pos, quat }. A grip says where the palm sits in the prop's own frame.
const GRIP = {
  can: { p: V(0.041, 0.065, 0.004), f: V(0, 0, -1), b: V(1, 0, 0.05), curl: CURL.grip },
  canL: { p: V(-0.041, 0.065, 0.004), f: V(0, 0, -1), b: V(-1, 0, 0.05), curl: CURL.grip },
  phone: { p: V(0.045, -0.06, -0.028), f: V(-0.75, 0.66, 0), b: V(0.1, 0, -1), curl: [0.55, 0.6, 0.65, 0.7, 0.2] },
  brush: { p: V(0.01, 0.004, -0.026), f: V(0, 1, 0), b: V(0, 0, -1), curl: CURL.fist },
  apple: { p: V(0.0, -0.058, 0.0), f: V(1, 0.3, 0.3), b: V(0, -1, 0), curl: [0.75, 0.8, 0.85, 0.9, 0.6] },
};
function hold(pose, grip) {
  return { p: pose.pos.clone().add(grip.p.clone().applyQuaternion(pose.quat)), f: grip.f.clone().normalize().applyQuaternion(pose.quat), b: grip.b.clone().normalize().applyQuaternion(pose.quat), curl: grip.curl };
}

// in front of the face: camera-space point -> world
const cs = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).add(cam.pos);
const csDir = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).normalize();
// hands resting just out of view
const restR = (cam) => ({ p: cs(cam, 0.24, -0.62, -0.12), f: csDir(cam, 0, 0.2, -1), b: csDir(cam, 0.4, 1, 0), curl: CURL.relax });
const restL = (cam) => ({ p: cs(cam, -0.24, -0.62, -0.12), f: csDir(cam, 0, 0.2, -1), b: csDir(cam, -0.4, 1, 0), curl: CURL.relax });

// trembling hands: a small fast wobble (camera space), stronger the more caffeine
const tremor = (cam, t, amp, k = 0) => csDir(cam, 1, 0, 0).multiplyScalar(amp * (vnoise(t * 21 + k) + 0.5 * vnoise(t * 37 + k + 9))).add(csDir(cam, 0, 1, 0).multiplyScalar(amp * (vnoise(t * 19 + k + 4) + 0.5 * vnoise(t * 41 + k + 2))));
const shaken = (pose, d) => ({ pos: pose.pos.clone().add(d), quat: pose.quat });

// natural head motion: breathing, small drifts
function headMotion(cam, t, amt = 0.01, speed = 1) {
  cam.yaw += amt * vnoise(t * 0.7 * speed + 3) + 0.004 * vnoise(t * 2.3 * speed);
  cam.pitch += amt * 0.7 * vnoise(t * 0.6 * speed + 11) + 0.004 * Math.sin(t * 1.7 * speed);
  cam.pos.y += 0.006 * Math.sin(t * 1.6 * speed);
  return cam;
}
// the heart pounding: a quick double beat ("lub-dub") at `bpm`, 0..1
export function beat(t, bpm, t0 = 0) {
  const ph = ((t - t0) * bpm / 60) % 1;
  return Math.exp(-ph * 14) + 0.6 * Math.exp(-Math.max(0, ph - 0.2) * 14) * (ph > 0.2 ? 1 : 0);
}

// ===================== the scenes =====================
// DAY 1: at the open fridge, can after can. TAKE: which fridge slot each cycle's can comes from (the last one, held
// at the cut, is slot 4 near the middle of the top shelf). HIDE: the order the counter empties the shelves in.
const TAKE = [0, 1, 2, 3, 5, 6, 7, 8, 9, 4];
const HIDE = [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
function drink(t, S) {
  const pos = K.clone().add(V(1.3, 1.6, -0.4));
  const cam = look(pos, K.clone().add(V(1.37, 0.98, -1.32)));
  headMotion(cam, t, 0.012, 2.2);
  S.fridgeDoor = lerp(1.15, 1.95, easeOut(seg(t, 0, 0.45)));
  let k = CANS.findLastIndex(([s]) => t >= s); if (k < 0) k = 0;
  const [s, d] = CANS[k], u = clamp((t - s) / d);
  const fast = clamp(d / 0.7);                            // short cycles: smaller head moves
  cam.pitch += 0.2 * fast * bump(u, 0.45, 0.58, 0.78, 0.9);
  const sh = tremor(cam, t, 0.0015 + 0.004 * seg(t, 0, 5.5));
  // the can in this cycle: which fridge slot, and where it is
  const j = TAKE[k];
  const home = { pos: K.clone().add(V(...fridgeCanPos(j))), quat: Q(0, 0, 0) };
  const mouth0 = { pos: cs(cam, 0.04, -0.22, -0.3), quat: camQ(cam).multiply(Q(0.5, 0.2, -0.12)) };
  const mouth1 = { pos: cs(cam, 0.02, -0.13, -0.21), quat: camQ(cam).multiply(Q(1.15, 0.15, -0.08)) };
  const tossed = { pos: cs(cam, -0.35, -0.75, -0.3), quat: camQ(cam).multiply(Q(2.4, 1.5, 0.6)) };
  let pose = null, inHand = false;
  if (u >= 0.3 && u < 0.5) { const x = easeIO(seg(u, 0.3, 0.5)); pose = { pos: lerpV(home.pos, mouth0.pos, x).add(V(0, 0.08 * Math.sin(Math.PI * x), 0)), quat: home.quat.clone().slerp(mouth0.quat, x) }; inHand = true; }
  else if (u >= 0.5 && u < 0.85) { const x = easeIO(seg(u, 0.5, 0.8)); pose = { pos: lerpV(mouth0.pos, mouth1.pos, x), quat: mouth0.quat.clone().slerp(mouth1.quat, x) }; inHand = true; }
  else if (u >= 0.85 && u < 1) { const x = easeIn(seg(u, 0.85, 1)); pose = { pos: lerpV(mouth1.pos, tossed.pos, x), quat: mouth1.quat.clone().slerp(tossed.quat, x) }; inHand = u < 0.9; }
  if (pose) S.props.can = shaken(pose, sh);
  S.canStyle = j % 3;
  // cans gone from the fridge: the ones finished, plus the one in your hand
  const gone = new Set(); for (let i = 0; i < Math.min(cansAt(t), 18); i++) gone.add(HIDE[i]);
  if (u >= 0.3) gone.add(j);
  for (let i = 0; i < k; i++) gone.add(TAKE[i]);
  S.fridgeGone = gone;
  // right hand: ready -> grab the can on the shelf -> with the can -> let go -> ready
  const ready = () => ({ p: cs(cam, 0.16, -0.36, -0.5), f: csDir(cam, -0.1, 0.4, -1), b: csDir(cam, 0.8, 0.5, 0.2), curl: CURL.relax });
  const grab = hold(home, GRIP.can);
  const reach = { ...grab, p: grab.p.clone().add(V(0.03, 0.02, 0.12)), curl: CURL.relax };
  if (u < 0.3) S.R = mixT(ready(), u < 0.22 ? reach : { ...grab, curl: grab.curl.map((c, i) => lerp(CURL.relax[i], c, seg(u, 0.22, 0.3))) }, easeIO(seg(u, 0, 0.22)), 0.06);
  else if (inHand) S.R = hold(S.props.can, GRIP.can);
  else { const let_go = hold(shaken({ pos: lerpV(mouth1.pos, tossed.pos, 0.15), quat: mouth1.quat }, sh), GRIP.can); S.R = mixT({ ...let_go, curl: CURL.relax }, ready(), easeIO(seg(u, 0.9, 1))); }
  if (k === 0 && u < 0.22) S.R = mixT(restR(cam), reach, easeIO(seg(t, 0.0, s + 0.22 * d)));
  S.L = restL(cam);
  S.cam = cam; S.room = 'kitchen';
  S.light = { kitchen: { hemi: 1.15, sun: 3.0, fill: 0.85, fridge: 0.75 } };
}

// lying in bed (week 2 at 4 AM, and the days after you stop)
function lying(t, S, day) {
  const cam = look(BD.clone().add(V(-0.6, 0.9, -1.82)), BD.clone().add(V(-0.4, 0.5, 0.9)));
  return cam;
}

// WEEK 2: 4 AM, wide awake, heart pounding, hands shaking
function night(t, S) {
  const cam = lying(t, S);
  headMotion(cam, t, 0.012, 1.3);
  const b = beat(t, 112, 6.0);
  S.fov = 72 - 1.1 * b;
  const ph = shaken({ pos: cs(cam, 0.07, -0.015, -0.36), quat: camQ(cam).multiply(Q(-0.12, -0.15, 0.06)) }, tremor(cam, t, 0.006, 3));
  S.props.phone = ph; S.R = hold(ph, GRIP.phone);
  const can = shaken({ pos: cs(cam, -0.09, -0.2, -0.4), quat: camQ(cam).multiply(Q(-0.1, 0.4, 0.1)) }, tremor(cam, t, 0.007, 11));
  S.props.canL = can; S.L = hold(can, GRIP.canL);
  S.phoneUI = { time: '4:12', ampm: 'AM', day: 'Tuesday' };
  S.light = { bed: { hemi: 0.8, hemiSky: '#a6b2e0', hemiGround: '#4a3f55', moon: 0.6, lamp: 0, fill: 0 }, phone: 0.03 };
  S.bedDay = false;
  S.cam = cam; S.room = 'bed';
}

// MONTH 3: brushing, a wince, then a look at your thin arm
function teeth(t, S) {
  const ow = t - 12.05;
  const jolt = ow > 0 ? Math.exp(-ow * 7) * Math.sin(ow * 34) : 0;
  const toArm = easeIO(seg(t, 12.7, 13.4));
  const atMirror = BA.clone().add(V(0.0, 1.42, -1.46)), atArm = BA.clone().add(V(-0.12, 1.05, -1.1));
  const cam = look(BA.clone().add(V(0.0, 1.6, -0.56)), lerpV(atMirror, atArm, toArm), 0.03 * jolt);
  cam.pitch += 0.05 * jolt + 0.05 * bump(t, 12.05, 12.12, 12.4, 12.8);
  headMotion(cam, t, 0.008);
  // brushing quickly, then stop dead on the "ow", lower the brush
  const brushing = 1 - seg(t, 12.0, 12.08);
  const ph = (t - 11) * 26;
  const wig = 0.014 * Math.sin(ph) * brushing;
  const brushAt = { pos: cs(cam, 0.07 + wig, -0.16 + 0.03 * bump(t, 12.05, 12.12, 12.3, 12.6), -0.27 + 0.05 * seg(t, 12.05, 12.2)), quat: camQ(cam).multiply(new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), V(-0.25, 0.35, 0.9).normalize())) };
  const down = easeIO(seg(t, 12.6, 13.1));
  if (down < 1) {
    const pose = { pos: lerpV(brushAt.pos, cs(cam, 0.25, -0.6, -0.2), down), quat: brushAt.quat };
    S.props.brush = { ...shaken(pose, tremor(cam, t, 0.003, 5)), foam: true };
    S.R = hold(S.props.brush, GRIP.brush);
  } else S.R = restR(cam);
  // the left arm comes up and turns slowly: thin
  const turn = Math.sin((t - 13.2) * 1.6) * seg(t, 13.4, 14.0);
  const armT = () => ({ p: cs(cam, -0.04, -0.1, -0.5).add(tremor(cam, t, 0.003, 7)), f: csDir(cam, 0.2, 1, -0.05), b: csDir(cam, 0.55 * turn, 0, -1), curl: [0.25, 0.3, 0.35, 0.4, 0.75] });
  const sink = () => ({ p: BA.clone().add(V(-0.2, 0.92, -1.0)), f: V(0.2, -0.15, -1).normalize(), b: V(0, 1, 0.1).normalize(), curl: CURL.relax });
  S.L = track(t, [[11, sink], [12.75, sink], [13.35, armT], [16, armT]]);
  S.selfFoam = true; S.legs = null;
  S.cam = cam; S.room = 'bath';
  S.light = { bath: { hemi: 0.8, bar: 0.85, top: 0.65 } };
}

// YOU STOP: the last can goes in the bin
function stop(t, S) {
  const cam = look(K.clone().add(V(0.74, 1.55, -0.36)), K.clone().add(V(0.68, 0.38, -0.98)));
  headMotion(cam, t, 0.006);
  const over = K.clone().add(V(0.66, 0.86, -0.97));
  const drop = easeIn(seg(t, 16.45, 16.62));
  const pose = { pos: over.clone().add(V(0, -0.42 * drop, 0)).add(tremor(cam, t, 0.003, 2).multiplyScalar(1 - drop)), quat: Q(0.15 + 0.9 * drop, 0.3, 0.2 * drop) };
  if (t < 16.7) S.props.can = pose;
  S.canStyle = 2;
  const holdIt = hold({ pos: over, quat: Q(0.15, 0.3, 0) }, GRIP.can);
  const comeIn = { ...holdIt, p: holdIt.p.clone().add(V(0.12, -0.12, 0.25)) };
  const open = { ...holdIt, p: holdIt.p.clone().add(V(0.02, 0.03, 0.02)), curl: CURL.flat };
  S.R = track(t, [[16.0, () => comeIn], [16.2, () => hold({ pos: pose.pos, quat: Q(0.15, 0.3, 0) }, GRIP.can)], [16.42, () => hold({ pos: over, quat: Q(0.15, 0.3, 0) }, GRIP.can)], [16.52, () => open], [17, () => open]]);
  S.L = restL(cam);
  S.fridgeDoor = 0;
  S.cam = cam; S.room = 'kitchen';
  S.light = { kitchen: { hemi: 0.95, sun: 2.0, fill: 0.75, fridge: 0 } };
}

// DAY 1 after: a crushing headache, hand on your forehead
function headache(t, S) {
  const cam = lying(t, S);
  headMotion(cam, t, 0.01, 0.8);
  const th = beat(t, 72, 17.0);
  cam.pitch -= 0.012 * th;
  S.fov = 72 + 1.0 * th;
  const brow = () => ({ p: cs(cam, 0.05, 0.07, -0.26), f: csDir(cam, -1, 0.35, 0.1), b: csDir(cam, 0, 0.2, -1), curl: [0.25, 0.3, 0.35, 0.4, 0.3] });
  S.R = track(t, [[17.0, () => restR(cam)], [17.1, () => restR(cam)], [17.5, brow], [18.8, brow]]);
  S.L = restL(cam);
  S.light = { bed: { hemi: 1.0, hemiSky: '#eef3ff', hemiGround: '#8a7a72', moon: 1.6, moonCol: '#fff0d0', lamp: 0, fill: 0.7 }, phone: 0 };
  S.bedDay = true; S.throb = th;
  S.cam = cam; S.room = 'bed';
}

// WEEK 1 after: so tired, 2:47 PM and still in bed
function sleepy(t, S) {
  const cam = lying(t, S);
  headMotion(cam, t, 0.02, 0.5);
  cam.pitch -= 0.04 * seg(t, 19.3, 19.7);
  const ph = { pos: cs(cam, 0.07, -0.03 - 0.05 * seg(t, 19.3, 19.7), -0.36), quat: camQ(cam).multiply(Q(-0.15 - 0.2 * seg(t, 19.3, 19.7), -0.15, 0.06)) };
  S.props.phone = ph; S.R = hold(ph, GRIP.phone);
  S.L = restL(cam);
  S.phoneUI = { time: '2:47', ampm: 'PM', day: 'Saturday' };
  S.light = { bed: { hemi: 1.0, hemiSky: '#eef3ff', hemiGround: '#8a7a72', moon: 1.8, moonCol: '#fff0d0', lamp: 0, fill: 0.7 }, phone: 0.015 };
  S.bedDay = true;
  S.cam = cam; S.room = 'bed';
}

// MONTH 1 after: morning sun, an apple instead of a can
function better(t, S) {
  const cam = look(K.clone().add(V(-0.75, 1.62, -0.55)), K.clone().add(V(-1.15, 1.05, -1.75)));
  headMotion(cam, t, 0.01);
  const bite = bump(t, 20.75, 20.95, 21.05, 21.3) + bump(t, 22.8, 23.0, 23.1, 23.35);
  cam.pitch -= 0.04 * bite;
  const apple = { pos: cs(cam, 0.1 - 0.07 * bite, -0.25 + 0.12 * bite, -0.46 + 0.24 * bite), quat: camQ(cam).multiply(Q(0, -0.9, 0)) };
  S.props.apple = apple; S.R = hold(apple, GRIP.apple);
  S.L = restL(cam);
  S.fridgeDoor = 0;
  S.cam = cam; S.room = 'kitchen';
  S.light = { kitchen: { hemi: 1.35, sun: 3.8, fill: 0.9, fridge: 0 } };
}

// ---- how the picture looks ----
function look2(t, sc, S) {
  const id = sc.id, th = S.throb ?? 0;
  return {
    vignette: { drink: 0.22, night: 0.5, teeth: 0.35, stop: 0.35, headache: 0.45 + 0.25 * th, sleepy: 0.45, better: 0.15 }[id] ?? 0.3,
    blur: id === 'headache' ? 4 + 8 * th : id === 'sleepy' ? 6 : 0,
    sat: { drink: 1.15, night: 0.95, teeth: 0.85, stop: 0.85, headache: 0.82, sleepy: 0.88, better: 1.12 }[id] ?? 1,
    hue: 0,
    wobble: id === 'headache' ? 4 * th : 0,
    red: id === 'headache' ? 0.18 * th : 0,
    lids: lidsAt(t),
  };
}

export function shotAt(t) {
  const sc = sceneAt(t);
  const S = { t, scene: sc, props: {}, light: {}, fridgeDoor: 0, thin: sc.thin ?? 0 };
  ({ drink, night, teeth, stop, headache, sleepy, better })[sc.id]?.(t, S);
  if (!S.room) S.room = null;
  if (S.cam) S.body = { pos: S.cam.pos.clone(), quat: Q(0, S.cam.yaw, 0) };
  if (S.room === 'bed' && S.cam) S.body.quat = Q(-0.5, S.cam.yaw, 0);
  S.fx = look2(t, sc, S);
  return S;
}
export { camQ };
