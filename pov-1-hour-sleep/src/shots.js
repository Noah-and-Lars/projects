// What you see at any moment t: where your head is and looks, where each hand is and what it holds,
// what the room is doing (fridge door, lamp, coffee), the lights, and how tired the picture looks.
// Everything is a function of t only, so any frame can be drawn on its own.
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, easeIn, easeOut, bump, vnoise, hash } from './kit.js';
import { sceneAt, LIDS, COFFEE_CYCLES, FPS } from './timeline.js';
import { ROOM_AT } from './flat.js';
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
function alarm(t, S) {
  const up = easeIO(seg(t, 1.5, 2.0));
  const pos = lerpV(BD.clone().add(V(-0.6, 0.86, -1.84)), BD.clone().add(V(-0.56, 1.2, -1.5)), up);
  const cam = look(pos, BD.clone().add(V(-0.42, lerp(0.45, 0.6, up), 0.9)));
  cam.pitch += 0.08 * (1 - easeOut(seg(t, 0, 0.3)));          // the jolt of waking
  headMotion(cam, t, 0);
  S.cam = cam; S.room = 'bed';
  const ring = t < 1.45;
  const buzz = ring ? 0.0025 : 0;
  const f = Math.round(t * FPS);
  const ph = {
    pos: cs(cam, lerp(0.035, 0.09, up) + buzz * (hash(f) - 0.5) * 2, lerp(-0.085, -0.28, up) + buzz * (hash(f + 7) - 0.5) * 2, lerp(-0.31, -0.34, up)),
    quat: camQ(cam).multiply(Q(lerp(-0.26, -0.6, up), -0.1, 0.05)),
  };
  S.props.phone = ph;
  S.R = hold(ph, GRIP.phone);
  const stop = cs(cam, 0.03, -0.06, -0.3);
  const tipAt = ph.pos.clone().add(V(0.0, -0.056, 0.006).applyQuaternion(ph.quat));   // the STOP button on the screen
  const fIn = csDir(cam, 0.35, 0.55, -1), bUp = csDir(cam, -0.3, 0.5, 0.6);
  S.L = track(t, [[0, restL], [1.05, () => restL(cam)], [1.34, () => touch(tipAt.clone().add(csDir(cam, 0, 0, 1).multiplyScalar(0.02)), fIn, bUp)], [1.45, () => touch(tipAt, fIn, bUp)], [1.75, () => restL(cam)]].map(([k, fn]) => [k, () => fn(cam)]));
  S.phoneUI = { ring, t, stopPress: bump(t, 1.38, 1.44, 1.5, 1.6) };
  S.light = { bed: { hemi: 0.6, hemiSky: '#a6b2e0', hemiGround: '#4a3f55', moon: 0.42, lamp: 0, fill: 0 }, phone: ring ? 0.035 + 0.01 * Math.sin(t * 25) : 0.025 };
  S.legs = null;
}

function coffee(t, S) {
  const cam = look(K.clone().add(V(0.22, 1.62, -0.78)), K.clone().add(V(0.28, 1.02, -1.42)));
  // hyper: quick little head moves, a glance at each new mug
  headMotion(cam, t, 0, 2.2);
  const slot = (k) => K.clone().add(V(0.6 + k * 0.14, 0.94, -1.43));
  const rack = (k) => K.clone().add(V(0.08 - k * 0.13, 0.94, -1.34));
  const under = K.clone().add(V(0.3, 0.98, -1.38));
  const mugQ = Q(0, 0.25, 0);
  let k = COFFEE_CYCLES.findLastIndex((c) => t >= c); if (k < 0) k = 0;
  const c = COFFEE_CYCLES[k], u = t - c;
  // where the mug in hand is during cycle k
  let pose;
  const drinkPose = () => ({ pos: cs(cam, -0.02, -0.2, -0.3), quat: camQ(cam).multiply(Q(0.55, 0.5, 0)) });
  if (u < 0.12) pose = { pos: rack(k), quat: mugQ };
  else if (u < 0.3) pose = { pos: lerpV(rack(k), under, easeIO(seg(u, 0.12, 0.3))).add(V(0, 0.05 * Math.sin(Math.PI * seg(u, 0.12, 0.3)), 0)), quat: mugQ };
  else if (u < 0.7) pose = { pos: under.clone(), quat: mugQ };
  else if (u < 1.0) {
    const D = drinkPose(), x = easeIO(seg(u, 0.7, 0.85));
    pose = { pos: lerpV(under, D.pos, x), quat: mugQ.clone().slerp(D.quat, x) };
  } else {
    const D = drinkPose(), x = easeIO(seg(u, 1.0, 1.15));
    pose = { pos: lerpV(D.pos, slot(k), x).add(V(0, 0.06 * Math.sin(Math.PI * x), 0)), quat: D.quat.clone().slerp(mugQ, x) };
  }
  const placed = u >= 1.15;
  if (!placed) S.props.mug = pose;
  S.mugCol = S.MUGS[k];
  S.counterMugs = COFFEE_CYCLES.map((cc, j) => (t >= cc + 1.15 || j < k ? { pos: slot(j), col: S.MUGS[j] } : null)).filter(Boolean);
  S.rackMugs = COFFEE_CYCLES.map((cc, j) => (j > k ? { pos: rack(j), col: S.MUGS[j] } : null)).filter(Boolean);
  // drinking tips the head back a little
  cam.pitch += 0.18 * bump(u, 0.72, 0.85, 0.95, 1.05);
  S.cam = cam; S.room = 'kitchen';
  const holdNow = () => hold(pose, GRIP.mug);
  const nextRack = () => hold({ pos: rack(Math.min(k + 1, 2)), quat: mugQ }, GRIP.mug);
  const end = k === COFFEE_CYCLES.length - 1;
  if (!placed) S.R = holdNow();
  else if (!end) S.R = mixT(hold({ pos: slot(k), quat: mugQ }, GRIP.mug), nextRack(), easeIO(seg(u, 1.15, 1.3)), 0.08);
  else S.R = mixT(hold({ pos: slot(k), quat: mugQ }, GRIP.mug), { ...restR(cam), curl: CURL.relax }, easeIO(seg(u, 1.15, 1.35)), 0.04);
  // left hand: resting on the worktop edge, presses the machine's button each cycle
  const btn = K.clone().add(V(0.39, 1.355, -1.312));
  const restOnTop = { p: K.clone().add(V(-0.12, 0.985, -1.02)), f: V(0.3, -0.1, -1).normalize(), b: V(0, 1, 0.1).normalize(), curl: CURL.relax };
  const fIn = V(-0.1, 0.2, -1), bUp = V(-0.2, 1, 0.2);
  S.L = track(u, [[0, () => restOnTop], [0.2, () => restOnTop], [0.31, () => touch(btn.clone().add(V(0, 0, 0.03)), fIn, bUp)], [0.36, () => touch(btn, fIn, bUp)], [0.5, () => restOnTop], [2, () => restOnTop]]);
  const pour = bump(u, 0.42, 0.44, 0.66, 0.7);
  S.coffee = { stream: pour, btn: bump(u, 0.33, 0.36, 0.38, 0.42) };
  S.light = { kitchen: { hemi: 1.25, sun: 3.4, fill: 0.9, fridge: 0 } };
  S.fridgeDoor = 0;
  S.props.cereal = { pos: K.clone().add(V(-0.38, 0.94, -1.56)), quat: Q(0, 0.35, 0) };
}

function fridge(t, S) {
  const push = easeIO(seg(t, 8.1, 11.0));
  const pos = lerpV(K.clone().add(V(1.32, 1.38, -0.5)), K.clone().add(V(1.42, 1.18, -0.74)), push);
  const cam = look(pos, K.clone().add(V(lerp(1.38, 1.44, push), lerp(0.72, 0.6, push), -1.45)), 0.1 * ease(seg(t, 8.4, 9.4)) - 0.04 * ease(seg(t, 9.9, 10.6)));
  headMotion(cam, t, 0.35);
  S.cam = cam; S.room = 'kitchen';
  const ang = 1.95 * easeOut(seg(t, 6.15, 6.8));
  S.fridgeDoor = ang;
  // the handle on the door, in the world
  const hinge = K.clone().add(V(1.78, 0, -1.12));
  const qd = Q(0, ang, 0);
  const handle = hinge.clone().add(V(-0.7, 1.07, 0.11).applyQuaternion(qd));
  const grab = { p: handle.clone().add(V(0.02, 0, 0.035).applyQuaternion(qd)), f: V(-1, 0, -0.15).applyQuaternion(qd).normalize(), b: V(0, 0, 1).applyQuaternion(qd), curl: CURL.grip };
  S.L = track(t, [[6.0, () => ({ ...grab, p: grab.p.clone().add(V(-0.05, -0.08, 0.1)), curl: CURL.relax })], [6.12, () => grab], [6.62, () => grab], [6.95, () => restL(cam)], [11, () => restL(cam)]]);
  // the cereal box: in your hand, then onto the shelf
  const shelf = { pos: K.clone().add(V(1.44, 0.435, -1.47)), quat: Q(0, -0.08, 0) };
  const inHand = { pos: cs(cam, 0.12, -0.36, -0.44), quat: camQ(cam).multiply(Q(0.1, -0.35, -0.05)) };
  const above = { pos: shelf.pos.clone().add(V(0, 0.05, 0.22)), quat: shelf.quat };
  let box;
  if (t < 7.1) box = inHand;
  else if (t < 7.5) { const x = easeIO(seg(t, 7.1, 7.5)); box = { pos: lerpV(inHand.pos, above.pos, x), quat: inHand.quat.clone().slerp(above.quat, x) }; }
  else { const x = easeIO(seg(t, 7.5, 7.75)); box = { pos: lerpV(above.pos, shelf.pos, x), quat: above.quat }; }
  S.props.cereal = box;
  const let_go = { ...hold(shelf, GRIP.cereal), p: hold(shelf, GRIP.cereal).p.add(V(0.05, 0.02, 0.18)), curl: CURL.relax };
  S.R = track(t, [[6.0, () => hold(box, GRIP.cereal)], [7.75, () => hold(box, GRIP.cereal)], [7.95, () => let_go], [8.3, () => restR(cam)], [11, () => restR(cam)]]);
  S.cereal = 'fridge';
  S.light = { kitchen: { hemi: 1.0, sun: 2.0, fill: 0.75, fridge: 0.6 * seg(ang, 0, 1) } };
}

function mirror(t, S) {
  const sat = t >= 13.65;
  let cam;
  if (!sat) {
    const nod = easeIn(seg(t, 12.0, 13.15));
    cam = look(BA.clone().add(V(0.0, 1.6 - 0.05 * nod, -0.56)), BA.clone().add(V(0.0, 1.52 - 0.25 * nod, -1.46)), 0.06 * nod);
    headMotion(cam, t, 0.55);
    // brushing: quick side to side, slowing down as the eyes close
    const slow = 1 - nod;
    const ph = (t - 11) * 26 * (1 - 0.5 * nod * nod);
    const wig = 0.014 * Math.sin(ph) * (0.3 + 0.7 * slow);
    const brush = { pos: cs(cam, 0.06 + wig, -0.2 - 0.06 * nod, -0.16), quat: camQ(cam).multiply(Q(0, 0, 0)).multiply(new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), V(-0.42, 0.5, 0.76).normalize())) };
    S.props.brush = { ...brush, foam: true };
    S.R = hold(brush, GRIP.brush);
    S.L = { p: BA.clone().add(V(-0.2, 0.92, -1.0)), f: V(0.2, -0.15, -1).normalize(), b: V(0, 1, 0.1).normalize(), curl: CURL.relax };
    S.selfFoam = true;
    S.legs = null;
  } else {
    // you wake up sitting on the edge of the bath, holding the rubber duck
    const jolt = Math.exp(-(t - 13.65) * 6) * Math.sin((t - 13.65) * 40);
    const drop = bump(t, 15.0, 15.5, 15.6, 15.7);
    cam = look(BA.clone().add(V(-0.6, 1.16 + 0.01 * jolt - 0.04 * drop, -0.2)), BA.clone().add(V(0.2, 0.42 - 0.3 * drop, -1.15)), -0.04 + 0.03 * jolt);
    cam.yaw += 0.03 * jolt;
    headMotion(cam, t, 0.6);
    const duck = { pos: cs(cam, 0.07, -0.17, -0.32), quat: camQ(cam).multiply(Q(0.2, 2.0, 0)) };
    S.props.duck = duck;
    S.R = hold(duck, GRIP.duck);
    S.L = { p: cs(cam, -0.2, -0.5, -0.3), f: csDir(cam, 0.1, -0.4, -1), b: csDir(cam, -0.2, 1, 0.3), curl: CURL.relax };
    // the toothbrush now lies on the bath rim, where the duck was
    S.props.brush = { pos: BA.clone().add(V(-0.6, 0.575, 0.12)), quat: Q(0, 0.6, Math.PI / 2, 'XYZ'), foam: false };
    S.duckOnBath = false;
    // legs: sitting, thighs forward, shins down to the floor
    const by = cam.yaw;
    S.legs = { hipY: -0.6, hipZ: 0.02, q: Q(0, by, 0), thigh: V(0, -0.04, -0.42), shin: V(0, -0.5, -0.05), spread: 1 };
    S.selfFoam = false;
  }
  S.cam = cam; S.room = 'bath';
  S.light = { bath: { hemi: 0.9, bar: 1.5, top: 0.7 } };
}

function lampScene(t, S) {
  const cam = look(BD.clone().add(V(0.42, 1.5, -0.95)), BD.clone().add(V(0.8, 1.2, -2.0)), 0);
  headMotion(cam, t, 0.85);
  S.cam = cam; S.room = 'bed';
  // the lamp wakes up, looks at you and waves
  const wake = easeIO(seg(t, 16.7, 17.15));
  const wave = seg(t, 17.15, 17.35) * (1 - seg(t, 19.2, 19.45));
  const w = Math.sin((t - 17.15) * 2 * Math.PI * 1.55) * wave;
  S.lampPose = {
    j1y: lerp(0.5, -0.25, wake) + 0.06 * w, j1x: lerp(-0.35, -0.12, wake), j1z: 0.32 * w,
    j2x: lerp(1.25, 0.55, wake), j2z: -0.25 * w,
    j3x: lerp(0.6, -0.55, wake) + 0.12 * Math.abs(w), j3z: 0.35 * w + 0.25 * ease(seg(t, 19.4, 19.9)) * (1 - seg(t, 20.3, 20.7)),
    look: wake, lookAt: cam.pos.clone(), nod: 0.35 * w, tilt: 0.3 * ease(seg(t, 19.4, 19.9)),
  };
  // you wave back, slowly and unsure
  const wv = seg(t, 18.95, 19.2) * (1 - seg(t, 20.25, 20.5));
  const back = Math.sin((t - 18.95) * 2 * Math.PI * 0.9) * wv;
  const waveT = () => {
    const rot = Q(0, 0, -0.28 * back);
    return { p: cs(cam, 0.13, -0.15, -0.5), f: csDir(cam, 0, 1, 0).applyQuaternion(rot), b: csDir(cam, 0, 0, 1), curl: CURL.wave };
  };
  S.R = track(t, [[16, () => restR(cam)], [18.5, () => restR(cam)], [18.95, waveT], [20.25, waveT], [20.7, () => restR(cam)]]);
  S.L = restL(cam); S.L.hide = true;
  S.light = { bed: { hemi: 0.75, hemiSky: '#ffe0b8', hemiGround: '#5a4650', moon: 0.5, lamp: 0.55, fill: 0.45 }, phone: 0 };
}

function pillow(t, S) {
  const turn = easeIO(seg(t, 20.7, 21.15));
  const fall = easeIn(seg(t, 21.1, 21.62));
  const p0 = BD.clone().add(V(0.42, 1.5, -0.95)), p1 = BD.clone().add(V(0.15, 1.45, -1.0)), p2 = BD.clone().add(V(-0.14, 0.92, -1.72));
  let pos = lerpV(p0, p1, turn); pos = lerpV(pos, p2, fall);
  const bounce = t > 21.62 ? 0.025 * Math.exp(-(t - 21.62) * 9) * Math.sin((t - 21.62) * 30) : 0;
  pos.y += bounce;
  const lookA = lerpV(BD.clone().add(V(0.8, 1.2, -2.0)), BD.clone().add(V(-0.15, 0.7, -1.95)), turn);
  const cam = look(pos, lookA, 0.25 * fall);
  cam.pitch = lerp(cam.pitch, -1.2, fall);
  if (fall < 1) headMotion(cam, t, 0.9);
  S.cam = cam; S.room = 'bed';
  // arms flop down onto the bed either side
  const flopR = { p: BD.clone().add(V(0.22, 0.7, -1.62)), f: V(0.1, 0, -1).normalize(), b: V(0, 1, 0), curl: CURL.limp };
  const flopL = { p: BD.clone().add(V(-0.5, 0.7, -1.58)), f: V(-0.1, 0, -1).normalize(), b: V(0, 1, 0), curl: CURL.limp };
  S.R = track(t, [[20.7, () => restR(cam)], [21.3, () => restR(cam)], [21.62, () => flopR], [23, () => flopR]]);
  S.L = track(t, [[20.7, () => restL(cam)], [21.3, () => restL(cam)], [21.62, () => flopL], [23, () => flopL]]);
  S.lampPose = { j1y: -0.25, j1x: -0.12, j1z: 0, j2x: 0.55, j2z: 0, j3x: -0.55, j3z: 0, look: 1 - turn, lookAt: cam.pos.clone(), nod: 0, tilt: 0.3 };
  S.light = { bed: { hemi: 0.75, hemiSky: '#ffe0b8', hemiGround: '#5a4650', moon: 0.5, lamp: 0.55, fill: 0.45 }, phone: 0 };
}

// ---- how tired the picture looks ----
function look2(t, sc) {
  const tired = sc.tired;
  return {
    tired,
    vignette: 0.25 + 0.55 * tired,
    blur: sc.id === 'alarm' || sc.id === 'coffee' ? 0 : 3 + 9 * tired,
    sat: sc.id === 'coffee' ? 1.18 : lerp(1.05, 0.78, tired),
    hue: sc.id === 'lamp' ? 28 * Math.sin((t - 16) * 1.3) * seg(t, 16.6, 17.4) : 0,
    wobble: sc.id === 'lamp' ? 10 * seg(t, 16.5, 17.5) : sc.id === 'pillow' ? 10 * (1 - seg(t, 20.7, 21.4)) : 0,
    lids: lidsAt(t),
  };
}

export const MUGS = ['#f4efe4', '#5c8ecb', '#e56b6f', '#7cc6a4'];
export function shotAt(t) {
  const sc = sceneAt(t);
  const S = { t, scene: sc, props: {}, MUGS, light: {}, cereal: 'counter', fridgeDoor: 0, duckOnBath: true };
  if (sc.id === 'alarm') alarm(t, S);
  else if (sc.id === 'coffee') coffee(t, S);
  else if (sc.id === 'fridge') fridge(t, S);
  else if (sc.id === 'mirror') mirror(t, S);
  else if (sc.id === 'lamp') lampScene(t, S);
  else if (sc.id === 'pillow') pillow(t, S);
  else S.room = null;
  if (S.cam) S.body = { pos: S.cam.pos.clone(), quat: Q(0, S.cam.yaw, 0) };
  if (sc.id === 'alarm' && S.cam) S.body.quat = Q(-0.5, S.cam.yaw, 0);
  if (sc.id === 'pillow' && S.cam) S.body.quat = Q(Math.min(0, S.cam.pitch * 0.7), S.cam.yaw, 0);
  if (!S.cereal) S.cereal = 'counter';
  S.fx = look2(t, sc);
  return S;
}
export { camQ };
