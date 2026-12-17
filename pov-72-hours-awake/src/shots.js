// What you see at any moment t: where your head is and looks, where each hand is and what it holds,
// what the room is doing (fridge door, lamp, coffee), the lights, and how tired the picture looks.
// Everything is a function of t only, so any frame can be drawn on its own.
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, easeIn, easeOut, bump, vnoise, hash } from './kit.js';
import { sceneAt, LIDS, DIM, BREATH, FPS } from './timeline.js';
import { ROOM_AT } from './flat.js';
import { CURL } from './hands.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BD = V(...ROOM_AT.bed), K = V(...ROOM_AT.kitchen), BA = V(...ROOM_AT.bath);
const Q = (x, y, z, order = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
const lerpV = (a, b, x) => a.clone().lerp(b, x);
const nlerp = (a, b, x) => a.clone().lerp(b, x).normalize();

function keyed(K, t) {
  let i = 0; while (i < K.length - 2 && K[i + 1][0] <= t) i++;
  const [t0, a] = K[i], [t1, b] = K[i + 1];
  if (t1 <= t0) return b;
  return lerp(a, b, easeIO(seg(t, t0, t1)));
}
export const lidsAt = (t) => keyed(LIDS, t);
export const dimAt = (t) => keyed(DIM, t);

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
// keys: [[t, fn(t) -> target], ...]; eased between neighbours, each side evaluated at the current time
function track(t, keys) {
  let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const [t0, fa] = keys[i], [t1, fb] = keys[i + 1];
  const x = easeIO(seg(t, t0, t1));
  if (x <= 0) return fa(t); if (x >= 1) return fb(t);
  return mixT(fa(t), fb(t), x);
}
// a prop's pose: { pos, quat }. A grip says where the palm sits in the prop's own frame.
const GRIP = {
  mug: { p: V(0.082, 0.05, 0), f: V(0, -0.15, -1), b: V(1, 0.1, 0), curl: CURL.grip },
  phone: { p: V(0.045, -0.06, -0.028), f: V(-0.75, 0.66, 0), b: V(0.1, 0, -1), curl: [0.55, 0.6, 0.65, 0.7, 0.2] },
  cereal: { p: V(0.105, 0.11, 0.0), f: V(0, 0.15, -1), b: V(1, 0, 0), curl: [1.0, 1.05, 1.1, 1.15, 0.5] },
  brush: { p: V(0.01, 0.004, -0.026), f: V(0, 1, 0), b: V(0, 0, -1), curl: CURL.fist },
  duck: { p: V(0, -0.075, 0.0), f: V(1, 0, 0.3), b: V(0, -1, 0), curl: [0.7, 0.75, 0.8, 0.85, 0.5] },
  can: { p: V(0.052, 0.06, 0.0), f: V(0, 0.05, -1), b: V(1, 0, 0), curl: [1.1, 1.15, 1.2, 1.25, 0.8] },
};
function hold(pose, grip) {
  return { p: pose.pos.clone().add(grip.p.clone().applyQuaternion(pose.quat)), f: grip.f.clone().normalize().applyQuaternion(pose.quat), b: grip.b.clone().normalize().applyQuaternion(pose.quat), curl: grip.curl };
}
// a fingertip on a point, finger pointing along f: palm = tip - f * 0.125
const touch = (tip, f, b, curl = CURL.point) => ({ p: tip.clone().addScaledVector(f.clone().normalize(), -0.125), f: f.clone().normalize(), b: b.clone().normalize(), curl });

// in front of the face: camera-space point -> world
const cs = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).add(cam.pos);
const csDir = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).normalize();
// hands resting just out of view
const restR = (cam) => ({ p: cs(cam, 0.24, -0.62, -0.12), f: csDir(cam, 0, 0.2, -1), b: csDir(cam, 0.4, 1, 0), curl: CURL.relax });
const restL = (cam) => ({ p: cs(cam, -0.24, -0.62, -0.12), f: csDir(cam, 0, 0.2, -1), b: csDir(cam, -0.4, 1, 0), curl: CURL.relax });

// natural head motion: breathing, small drifts; more sway (and a droop) the more tired you are
function headMotion(cam, t, tired, speed = 1) {
  const a = 0.008 + 0.03 * tired;
  cam.yaw += a * vnoise(t * 0.7 * speed + 3) + 0.004 * vnoise(t * 2.3 * speed);
  cam.pitch += a * 0.7 * vnoise(t * 0.6 * speed + 11) - 0.03 * tired + 0.004 * Math.sin(t * 1.7 * speed);
  cam.roll += 0.02 * tired * vnoise(t * 0.5 + 21);
  cam.pos.y += 0.006 * Math.sin(t * 1.6 * speed);
  return cam;
}

// ===================== the scenes =====================
const BED_WARM = { hemi: 0.72, hemiSky: '#ffe0b8', hemiGround: '#5a4650', moon: 0.45, lamp: 0.42, fill: 0.45, shade: 0 };
// the standing spot by the bedside table (hour 1, 48 and 72 are all here)
const BED_EYE = () => BD.clone().add(V(0.42, 1.48, -0.95));
const LAMP_AT = () => BD.clone().add(V(0.8, 1.15, -2.0));
const phonePose = (cam, x, y, z, tilt = -0.35) => ({ pos: cs(cam, x, y, z), quat: camQ(cam).multiply(Q(tilt, -0.15, 0.05)) });

// HOUR 1 (also drawn at negative t for the loop fade): you look at the lamp, phone in hand, counter flips to HOUR 1
function h1(t, S) {
  const push = easeIO(seg(t, -0.4, 1.0));
  const cam = look(lerpV(BED_EYE().add(V(0.04, 0, 0.12)), BED_EYE(), push), LAMP_AT().add(V(-0.02, -0.12, 0)));
  headMotion(cam, t + 5, 0);
  S.cam = cam; S.room = 'bed';
  const ph = phonePose(cam, 0.06, -0.17, -0.31, -0.22);
  S.props.phone = ph; S.R = hold(ph, GRIP.phone);
  S.L = restL(cam); S.L.hide = true;
  S.phoneUI = { mode: 'counter', t, hour: t >= 0.3 ? 1 : 0, pop: t >= 0.3 ? 1 - easeOut(seg(t, 0.3, 0.6)) : 0, melt: 0 };
  S.light = { bed: BED_WARM, phone: 0.02 };
}

// HOUR 12: kitchen, daylight. Grab the can, open it, drink, put it down; then a hand that will not stop shaking
const CAN_SPOT = () => K.clone().add(V(0.0, 0.94, -1.3));
const MUG_SPOT = () => K.clone().add(V(0.62, 0.94, -1.34));
const CANQ = Q(0, 0.4, 0);
function darts(t, amt) {            // quick eye darts: hold a direction, then snap to the next
  const k = Math.floor(t * 1.9), f = t * 1.9 - k, x = easeOut(clamp(f * 7));
  return [lerp(hash(k - 1) - 0.5, hash(k) - 0.5, x) * amt, lerp(hash(k + 40) - 0.5, hash(k + 41) - 0.5, x) * amt * 0.6];
}
function h12(t, S) {
  const cam = look(K.clone().add(V(0.25, 1.6, -0.74)), K.clone().add(V(0.25, 1.0, -1.42)));
  headMotion(cam, t, 0.1, 2.2);
  const jit = seg(t, 3.3, 3.8);
  const [dy, dp] = darts(t, 0.12 * jit);
  cam.yaw += dy; cam.pitch += dp;
  cam.yaw += 0.004 * jit * Math.sin(t * 71); cam.pitch += 0.003 * jit * Math.sin(t * 57 + 1);
  cam.pitch += 0.32 * bump(t, 1.88, 2.12, 2.85, 3.05);         // head back to drink
  S.cam = cam; S.room = 'kitchen';
  const spot = { pos: CAN_SPOT(), quat: CANQ };
  const front = { pos: cs(cam, 0.04, -0.15, -0.46), quat: camQ(cam).multiply(Q(0.3, 0.5, 0)) };
  const drink = { pos: cs(cam, 0.05, -0.2, -0.3), quat: camQ(cam).multiply(Q(0.75, 0.6, 0.3)) };
  let pose;
  if (t < 1.3) pose = spot;
  else if (t < 1.6) { const x = easeIO(seg(t, 1.3, 1.6)); pose = { pos: lerpV(spot.pos, front.pos, x).add(V(0, 0.05 * Math.sin(PI * x), 0)), quat: spot.quat.clone().slerp(front.quat, x) }; }
  else if (t < 1.86) pose = front;
  else if (t < 2.95) { const x = easeIO(seg(t, 1.86, 2.08)); pose = { pos: lerpV(front.pos, drink.pos, x), quat: front.quat.clone().slerp(drink.quat, x) }; }
  else { const x = easeIO(seg(t, 2.95, 3.3)); const from = drink; pose = { pos: lerpV(from.pos, spot.pos, x).add(V(0, 0.06 * Math.sin(PI * x), 0)), quat: from.quat.clone().slerp(spot.quat, x) }; }
  S.props.can = { ...pose, open: t >= 1.68 };
  // right hand: holds the can; then comes up in front of your face, shaking
  const shake = () => {
    const a = 0.006 * jit, n = t * 23;
    const p = cs(cam, 0.06 + a * vnoise(n), -0.13 + a * vnoise(n + 9), -0.4);
    return { p, f: csDir(cam, 0.05 + 0.05 * jit * vnoise(n + 3), 1, 0.15), b: csDir(cam, 0, 0.1, -1), curl: CURL.flat };
  };
  S.R = track(t, [[0.9, () => restR(cam)], [1.12, () => restR(cam)], [1.3, () => hold(pose, GRIP.can)], [3.3, () => hold(pose, GRIP.can)], [3.62, shake], [5.55, shake], [5.95, () => restR(cam)]]);
  // left hand: opens the tab, then drums its fingers on the worktop
  const restOnTop = { p: K.clone().add(V(-0.2, 0.99, -1.27)), f: V(0.25, -0.1, -1).normalize(), b: V(0, 1, 0.1).normalize(), curl: CURL.relax };
  const tabAt = () => { const up = V(0, 1, 0).applyQuaternion(pose.quat); return { tip: pose.pos.clone().addScaledVector(up, 0.135), up }; };
  const tap = () => { const { tip, up } = tabAt(); return touch(tip, up.clone().negate().add(csDir(cam, -0.4, 0, -0.6)), csDir(cam, -0.3, 0.6, 0.6)); };
  const drum = () => { const c = [0, 1, 2, 3].map((i) => 0.15 + 0.7 * Math.max(0, Math.sin(t * 17 - i * 0.9))); return { ...restOnTop, curl: [...c, 0.3] }; };
  S.L = track(t, [[1.0, () => restOnTop], [3.35, () => restOnTop], [3.6, drum], [6.0, drum]]);
  S.counterMugs = [{ pos: MUG_SPOT(), col: MUGS[1] }];
  S.light = { kitchen: { hemi: 1.25, sun: 3.4, fill: 0.9, fridge: 0 } };
  S.fridgeDoor = 0;
  S.props.cereal = { pos: K.clone().add(V(-0.38, 0.94, -1.56)), quat: Q(0, 0.35, 0) };
}

// HOUR 24: evening. The room wobbles, you reach for the cup and grab the air beside it; then a microsleep
function h24(t, S) {
  const nod = easeIn(seg(t, 9.2, 9.85)) * (1 - seg(t, 10.38, 10.45));
  const jolt = t > 10.42 ? Math.exp(-(t - 10.42) * 7) * Math.sin((t - 10.42) * 38) : 0;
  const cam = look(K.clone().add(V(0.5, 1.56, -0.78)), K.clone().add(V(0.6, 0.96, -1.42)), 0.05 * nod + 0.02 * jolt);
  headMotion(cam, t, 0.45);
  cam.pitch -= 0.3 * nod; cam.pitch += 0.05 * jolt;
  S.cam = cam; S.room = 'kitchen';
  const mug = { pos: MUG_SPOT(), quat: Q(0, 0.25, 0) };
  const g = hold(mug, GRIP.mug);
  const miss = { ...g, p: g.p.clone().add(V(0.03, 0.05, 0.14)), curl: CURL.relax };
  const shut = { ...miss, curl: CURL.fist };
  const lifted = { ...miss, p: miss.p.clone().add(V(0.0, 0.07, 0.06)), curl: CURL.relax };
  S.R = track(t, [[6.0, () => restR(cam)], [6.4, () => restR(cam)], [7.0, () => miss], [7.14, () => shut], [7.7, () => shut], [8.15, () => lifted], [8.9, () => lifted], [9.5, () => restR(cam)], [11, () => restR(cam)]]);
  S.L = restL(cam); S.L.hide = true;
  S.counterMugs = [{ pos: MUG_SPOT(), col: MUGS[1] }];
  S.props.can = { pos: CAN_SPOT(), quat: CANQ, open: true };
  S.props.cereal = { pos: K.clone().add(V(-0.38, 0.94, -1.56)), quat: Q(0, 0.35, 0) };
  S.light = { kitchen: { hemi: 0.8, sun: 1.3, fill: 1.05, fridge: 0 } };
  S.fridgeDoor = 0;
}

// HOUR 48: night. Phone in hand, its digits melt; the walls breathe; the lamp's shadow turns to look at you
const TWIN_REST = { j1y: 0.5, j1x: -0.35, j1z: 0, j2x: 1.25, j2z: 0, j3x: 0.6, j3z: 0, look: 0, nod: 0, tilt: 0 };
function h48(t, S) {
  const up = easeIO(seg(t, 12.75, 13.5));
  const eye = BED_EYE().add(V(0.0, -0.02, 0.05));
  const atPhone = eye.clone().add(V(0.12, -0.75, -0.6));
  const atWall = BD.clone().add(V(0.9, 1.3, -2.3));
  const cam = look(eye, lerpV(atPhone, atWall, up));
  headMotion(cam, t, 0.7);
  S.cam = cam; S.room = 'bed';
  const ph = phonePose(cam, lerp(0.02, 0.1, up), lerp(-0.075, -0.42, up), lerp(-0.27, -0.34, up), lerp(-0.12, -0.5, up));
  S.props.phone = ph; S.R = hold(ph, GRIP.phone);
  S.L = restL(cam); S.L.hide = true;
  S.phoneUI = { mode: 'counter', t, hour: 48, pop: 0, melt: easeIO(seg(t, 11.25, 12.85)) };
  // the shadow twin wakes up while the real lamp stays still
  const w = easeIO(seg(t, 13.45, 15.3));
  const sway = Math.sin((t - 13.45) * 1.7) * seg(t, 14.6, 15.2);
  S.twinPose = {
    j1y: lerp(0.5, -0.1, w) + 0.06 * sway, j1x: lerp(-0.35, -0.08, w), j1z: 0.08 * sway,
    j2x: lerp(1.25, 0.45, w), j2z: 0, j3x: lerp(0.6, -0.45, w), j3z: 0,
    look: w, lookAt: cam.pos.clone(), nod: 0, tilt: 0.35 * seg(t, 15.0, 15.6),
  };
  S.shadowTwin = true;
  S.breath = 0.5 - 0.5 * Math.cos(2 * PI * (t - 11) / BREATH);
  S.light = { bed: { hemi: 0.42, hemiSky: '#8e9ad0', hemiGround: '#3a3048', moon: 0.3, lamp: 0, fill: 0.06, shade: 1.0 }, phone: 0.02 };
}

// HOUR 72: the lamp is your friend now. You wave, it wakes up and waves back; you chat, it listens
function h72(t, S) {
  const cam = look(BED_EYE(), LAMP_AT());
  headMotion(cam, t, 0.85);
  S.cam = cam; S.room = 'bed';
  // the lamp wakes up (16.25-16.75), then waves like an arm: base and lower arm still, the upper arm swings
  // side to side and the shade tips with it. It looks at you a little from the side, so the tipping shows.
  const wake = easeIO(seg(t, 16.25, 16.75));
  const wave = easeIO(seg(t, 16.7, 16.95)) * (1 - easeIO(seg(t, 18.05, 18.4)));
  const w = Math.sin((t - 16.7) * 2 * PI * 1.4) * wave;
  const listen = seg(t, 18.4, 18.8);
  const nodL = 0.2 * Math.sin((t - 18.4) * 2 * PI * 0.8) * listen;
  S.lampPose = {
    j1y: lerp(0.5, -0.1, wake), j1x: lerp(-0.35, -0.1, wake), j1z: 0.04 * w,
    j2x: lerp(1.25, 0.5, wake), j2z: 0.55 * w,
    j3x: lerp(0.6, -0.5, wake) + 0.06 * nodL, j3z: 0.15 * w,
    look: 0.8 * easeIO(seg(t, 16.15, 16.4)), lookAt: cam.pos.clone().add(V(-0.35, 0.05, 0)), nod: 0.1 * Math.abs(w) + nodL, tilt: 0.6 * w + 0.25 * listen,
  };
  // you wave first (a small, calm "hi"), then talk with your hand
  const wv = seg(t, 16.05, 16.2) * (1 - seg(t, 16.75, 16.95));
  const back = Math.sin((t - 16.05) * 2 * PI * 1.1) * wv;
  const waveT = () => ({ p: cs(cam, 0.09, -0.14, -0.5), f: csDir(cam, 0, 1, 0).applyQuaternion(Q(0, 0, -0.3 * back)), b: csDir(cam, 0, 0, 1), curl: CURL.wave });
  const talk = () => {
    const g = Math.sin((t - 17.9) * 3.1), g2 = Math.sin((t - 17.9) * 1.7 + 1);
    return { p: cs(cam, 0.08 + 0.03 * g2, -0.25 + 0.025 * g, -0.48), f: csDir(cam, -0.35 + 0.15 * g2, 0.75, -0.6), b: csDir(cam, 0.2, -0.75, 0.1), curl: CURL.relax };
  };
  S.R = track(t, [[16, () => restR(cam)], [16.05, waveT], [16.95, waveT], [17.4, () => restR(cam)], [17.85, () => restR(cam)], [18.2, talk], [20.1, talk], [20.6, () => restR(cam)]]);
  S.L = restL(cam); S.L.hide = true;
  S.light = { bed: BED_WARM, phone: 0 };
}

// ---- how tired the picture looks ----
function look2(t, sc) {
  const tired = sc.tired, id = sc.id;
  return {
    tired,
    vignette: 0.25 + 0.55 * tired,
    blur: id === 'h1' || id === 'h12' ? 0 : 3 + 9 * tired,
    sat: id === 'h12' ? 1.2 : id === 'h1' ? 1.08 : lerp(1.05, 0.8, tired),
    hue: id === 'h72' ? 22 * Math.sin((t - 16) * 1.2) * seg(t, 16.3, 17.2) : id === 'h48' ? -10 * seg(t, 11, 12) : 0,
    wobble: id === 'h24' ? 8 * seg(t, 6.1, 6.9) : id === 'h48' ? 3 : id === 'h72' ? 6 * seg(t, 16.3, 17.2) : 0,
    ghost: id === 'h24' ? 0.28 * seg(t, 6.2, 6.9) * (1 - seg(t, 9.3, 9.6)) : 0,
    breathe: id === 'h48' ? 0.5 - 0.5 * Math.cos(2 * PI * (t - 11) / BREATH) : 0,
    shake: id === 'h12' ? seg(t, 3.3, 3.8) : 0,
    lids: lidsAt(t),
    dim: dimAt(t),
  };
}

export const MUGS = ['#f4efe4', '#5c8ecb', '#e56b6f', '#7cc6a4'];
const PI = Math.PI;
export function shotAt(t) {
  const sc = t < 0 ? SCENES0 : sceneAt(t);
  const S = { t, scene: sc, props: {}, MUGS, light: {}, cereal: 'counter', fridgeDoor: 0, duckOnBath: true };
  if (sc.id === 'h1') h1(t, S);
  else if (sc.id === 'h12') h12(t, S);
  else if (sc.id === 'h24') h24(t, S);
  else if (sc.id === 'h48') h48(t, S);
  else if (sc.id === 'h72') h72(t, S);
  else S.room = null;
  if (S.cam) S.body = { pos: S.cam.pos.clone(), quat: Q(0, S.cam.yaw, 0) };
  S.fx = look2(t, sc);
  return S;
}
const SCENES0 = sceneAt(0);
export { camQ };
