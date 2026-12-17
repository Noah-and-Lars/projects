// What you see at any moment t: where your head is and looks, where each hand is, the microwave (door, keys,
// turntable, light), the plate, the upstairs lamps and the parent. Everything is a function of t only, so any
// frame can be drawn on its own.
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, easeIn, easeOut, bump, vnoise } from './kit.js';
import { sceneAt, LIDS, HALL_STEPS, STAIR_STEPS, CREAKS, KEYS, START, CUTS, LUNGE, BEEPS, PRESS_STOP, DOOR, LIGHTS, UP_STEPS, VOICE, running } from './timeline.js';
import { ROOM_AT, STAIR, MW } from './flat.js';
import { CURL } from './hands.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BD = V(...ROOM_AT.bed), HS = V(...ROOM_AT.house);
const Q = (x, y, z, order = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
const lerpV = (a, b, x) => a.clone().lerp(b, x);
const nlerp = (a, b, x) => a.clone().lerp(b, x).normalize();
const bd = (x, y, z) => BD.clone().add(V(x, y, z));
const hs = (x, y, z) => HS.clone().add(V(x, y, z));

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
// blend two look-at targets by angle (so a turn of the head sweeps smoothly)
function lookBlend(pos, a, b, x, roll = 0) {
  const A = look(pos, a), B = look(pos, b);
  let dy = B.yaw - A.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
  return { pos: pos.clone(), yaw: A.yaw + dy * x, pitch: lerp(A.pitch, B.pitch, x), roll };
}
// a path through keys [[t, value], ...] (value = Vector3), eased between neighbours
function path(t, keys, fn = easeIO) {
  let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1];
  return lerpV(a, b, fn(seg(t, t0, t1)));
}

// ---- hands: a target is { p (palm centre), f (finger direction), b (back of the hand direction), curl } ----
function mixT(A, B, x, arc = 0.04) {
  const p = lerpV(A.p, B.p, x).addScaledVector(V(0, 1, 0), Math.sin(Math.PI * x) * Math.min(arc, A.p.distanceTo(B.p) * 0.3));
  return { p, f: nlerp(A.f, B.f, x), b: nlerp(A.b, B.b, x), curl: A.curl.map((v, k) => lerp(v, B.curl[k], x)) };
}
// keys: [[t, fn(t) -> target], ...]; eased hand-over between neighbouring targets
function track(t, keys) {
  let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const [t0, fa] = keys[i], [t1, fb] = keys[i + 1];
  const x = easeIO(seg(t, t0, t1));
  if (x <= 0) return fa(t); if (x >= 1) return fb(t);
  return mixT(fa(t), fb(t), x);
}
// a prop's pose { pos, quat }; a grip says where the palm sits in the prop's own frame
const GRIP = {
  // hands at the sides of the plate: fingers under it pointing forward, thumbs over the rim (seen from above)
  plateL: { p: V(-0.125, -0.012, 0.035), f: V(0.25, -0.15, -1), b: V(-1, -0.35, 0), curl: [0.9, 0.95, 1.0, 1.05, 0.25] },
  plateR: { p: V(0.125, -0.012, 0.035), f: V(-0.25, -0.15, -1), b: V(1, -0.35, 0), curl: [0.9, 0.95, 1.0, 1.05, 0.25] },
};
function hold(pose, grip) {
  return { p: pose.pos.clone().add(grip.p.clone().applyQuaternion(pose.quat)), f: grip.f.clone().normalize().applyQuaternion(pose.quat), b: grip.b.clone().normalize().applyQuaternion(pose.quat), curl: grip.curl };
}
// in front of the face: camera-space point -> world
const cs = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).add(cam.pos);
const csDir = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).normalize();
const yawQ = (cam) => Q(0, cam.yaw, 0);
const mixPose = (A, B, x) => ({ pos: lerpV(A.pos, B.pos, x), quat: A.quat.clone().slerp(B.quat, x) });

// natural head motion: breathing and small drifts (amount a)
function headMotion(cam, t, a = 0.008, speed = 1) {
  cam.yaw += a * vnoise(t * 0.7 * speed + 3) + 0.25 * a * vnoise(t * 2.3 * speed);
  cam.pitch += a * 0.7 * vnoise(t * 0.6 * speed + 11) + 0.004 * Math.sin(t * 1.7 * speed);
  cam.roll += 0.4 * a * vnoise(t * 0.5 + 21);
  cam.pos.y += 0.005 * Math.sin(t * 1.6 * speed);
  return cam;
}
// how "frozen" you are just after a creak (1 right after it, fading over ~0.4 s)
const freezeAt = (t) => CREAKS.reduce((m, c) => Math.max(m, bump(t, c.t, c.t + 0.04, c.t + 0.3, c.t + 0.42) * (0.6 + 0.4 * c.loud)), 0);
// a small wince (the head flinches) at each creak, bigger for louder creaks
function wince(cam, t) {
  for (const c of CREAKS) {
    const u = t - c.t; if (u < 0 || u > 0.5) continue;
    const e = Math.exp(-u * 9) * c.loud;
    cam.pitch -= 0.03 * e * Math.sin(u * 30); cam.roll += 0.03 * e * Math.sin(u * 23); cam.pos.y -= 0.03 * e;
  }
  return cam;
}

// ===================== the microwave (world positions of its parts) =====================
const MW_AT = hs(0.74, 0.948, -1.565);                      // its group's origin (bottom middle)
const mwp = (x, y, z) => MW_AT.clone().add(V(x, y, z));
const PX = MW.W / 2 - MW.PW / 2;                             // middle of the control panel (local x)
function keyLocal(lab) {
  if (lab === 'STOP') return V(PX - 0.035, 0.073, MW.D / 2 + 0.01);
  if (lab === 'START') return V(PX + 0.035, 0.073, MW.D / 2 + 0.01);
  const rows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['', '0', '']];
  for (let j = 0; j < 4; j++) { const i = rows[j].indexOf(lab); if (i >= 0) return V(PX + (i - 1) * 0.042, MW.H - 0.124 - j * 0.03, MW.D / 2 + 0.008); }
  return V(PX, 0.15, MW.D / 2);
}
const keyFront = (lab) => MW_AT.clone().add(keyLocal(lab));
export function doorAngle(t) {
  const open = 1.75;
  let a = open * easeOut(seg(t, DOOR.open[0], DOOR.open[1])) * (1 - easeIn(seg(t, DOOR.shut[0], DOOR.shut[1])));
  if (t >= DOOR.pop[0]) a = 1.6 * easeOut(seg(t, DOOR.pop[0], DOOR.pop[1]));
  return a;
}
// a point given in the door's hinge frame -> world
function doorPoint(t, p) {
  const a = -doorAngle(t);
  const r = V(p.x * Math.cos(a) + p.z * Math.sin(a), p.y, -p.x * Math.sin(a) + p.z * Math.cos(a));
  return mwp(-MW.W / 2, 0, MW.D / 2).add(r);
}
const doorDir = (t, d) => { const a = -doorAngle(t); return V(d.x * Math.cos(a) + d.z * Math.sin(a), d.y, -d.x * Math.sin(a) + d.z * Math.cos(a)).normalize(); };
const HANDLE = V(MW.W - MW.PW - 0.04, 0.165, 0.056);
// hand on the door handle (fingers wrap round behind it), or flat on the door front to push it shut
const handleGrip = (t) => ({ p: doorPoint(t, HANDLE.clone().add(V(0.03, 0, 0.04))), f: doorDir(t, V(-0.35, 0.05, -1)), b: doorDir(t, V(1, 0, -0.3)), curl: CURL.grip });
const doorPush = (t) => ({ p: doorPoint(t, V(0.27, 0.12, 0.085)), f: doorDir(t, V(0.1, 1, 0.15)), b: doorDir(t, V(0, -0.15, 1)), curl: CURL.flat });
// pointing finger at a key: tip on the key front (pressed = pushed in), or `gap` metres in front of it
const RIGHT_X = -0.031;                                      // index finger's sideways offset from the palm (right hand)
function pointAt(tip, gap = 0, press = 0) {
  const f = V(0.05, 0.22, -1).normalize(), b = V(0, 1, 0.22).normalize();
  const X = new THREE.Vector3().crossVectors(f, b.clone().addScaledVector(f, -b.dot(f)).normalize());
  const at = tip.clone().add(V(0, 0, gap - 0.005 * press));
  return { p: at.addScaledVector(f, -0.125).addScaledVector(X, -RIGHT_X).add(V(0, 0.012, 0)), f, b, curl: CURL.point };
}
export function keyPress(t) {        // { label: 0..1 } how far each key is pushed in
  const k = {};
  for (const e of KEYS) k[e.key] = Math.max(k[e.key] ?? 0, bump(t, e.t - 0.04, e.t, e.t + 0.06, e.t + 0.12));
  for (const s of PRESS_STOP) k.STOP = Math.max(k.STOP ?? 0, bump(t, s - 0.001, s, s + 0.1, s + 0.16));
  return k;
}
const TT = mwp(-MW.PW / 2 - 0.005, 0.041, 0.0);             // turntable top centre
// turntable angle (turns while running)
export const turnAngle = (t) => (t < START ? 0 : Math.min(t, BEEPS[0]) - START) * 0.9;

// ===================== the scenes =====================
// ---- bed (0-1 s, and again from 24.6 s as t - 25): lying back, hands on your tummy, the growl ----
const BED_POS = bd(-0.58, 1.13, -1.52);
function bed(t, S) {
  const down = easeIO(seg(t, -0.4, 0.55));
  const at = lerpV(bd(0.75, 0.95, 2.3), bd(0.2, 0.45, 0.8), down);
  const cam = look(BED_POS.clone(), at);
  // the growl rumbles through you (a fine shake while it lasts)
  const g = bump(t, -0.32, -0.25, 0.75, 0.95);
  cam.pitch += 0.006 * g * Math.sin(t * 47); cam.yaw += 0.004 * g * Math.sin(t * 39 + 1);
  headMotion(cam, t + 30, 0.004);
  S.cam = cam; S.room = 'bed';
  const rub = Math.sin(t * 9) * 0.02 * g;
  S.R = { p: cs(cam, 0.08 + rub, -0.27, -0.5), f: csDir(cam, -1, -0.25, -0.2), b: csDir(cam, -0.05, 0.45, 1), curl: CURL.relax };
  S.L = { p: cs(cam, -0.1 - rub * 0.6, -0.31, -0.48), f: csDir(cam, 1, -0.2, -0.35), b: csDir(cam, 0.05, 0.45, 1), curl: CURL.relax };
  S.light = { bed: { hemi: 1.35, moon: 0.95, night: 0.6 } };
  S.bedDoor = 0.32;
  S.fx.vignette = 0.4;
  S.body = { pos: cam.pos.clone(), quat: Q(-0.35, cam.yaw, 0) };
}

// sneaking hands: raised in front, palms down, fingers drooping; they flinch and splay at a creak
function sneakHands(cam, t, S) {
  const fr = freezeAt(t);
  const bobY = 0.012 * Math.sin(t * 7.5);
  for (const [side, m] of [['L', -1], ['R', 1]]) {
    const p = cs(cam, m * (0.12 + 0.02 * fr), -0.2 + 0.03 * fr + bobY * (m > 0 ? 1 : -1), -0.42);
    S[side] = { p, f: csDir(cam, -m * 0.15, -0.75 + 0.35 * fr, -0.6), b: csDir(cam, 0, 0.62, -0.78), curl: fr > 0.3 ? CURL.open : CURL.relax };
  }
}

// ---- the upstairs hallway (1.0-2.9 s): tiptoe towards the top of the stairs ----
const HALL_Y = STAIR.top + 1.58;
function hall(t, S) {
  const moved = HALL_STEPS.reduce((s, ts) => s + easeIO(seg(t, ts - 0.17, ts + 0.12)), 0) + 0.4 * seg(t, 2.78, 2.9);
  const tip = HALL_STEPS.reduce((s, ts) => s + 0.03 * Math.sin(Math.PI * seg(t, ts - 0.17, ts + 0.12)), 0);
  const pos = hs(0.02, HALL_Y + tip, 9.2 - 0.36 * moved);
  const ahead = hs(0, 3.25, 5.2);
  const door = hs(-0.5, 3.85, 7.3);
  const glance = bump(t, 2.45, 2.6, 2.7, 2.85);
  const cam = lookBlend(pos, ahead, door, 0.75 * glance);
  headMotion(cam, t, 0.005, 1.4);
  wince(cam, t);
  S.cam = cam; S.room = 'house';
  sneakHands(cam, t, S);
  S.light = { house: { hemi: 0.75, moon: 0.0, hallMoon: 1.5, landing: 0.2, stair: 0.25, mw: 0, mwGlow: 0 } };
}

// ---- down the stairs (2.9-6.0 s): from the 7th step to the floor, a creak (louder each time) and a freeze ----
function stairs(t, S) {
  const n = STAIR_STEPS.reduce((s, ts) => s + easeIO(seg(t, ts - 0.17, ts + 0.15)), 0);   // steps gone down
  const k = 7 - n;
  const zStand = (kk) => (kk <= 0 ? STAIR.z0 - 0.3 : STAIR.z0 + (kk - 0.5) * STAIR.tread);
  const kf = Math.floor(k), kc = Math.ceil(k);
  const z = lerp(zStand(kf), zStand(kc), k - kf);
  const dip = STAIR_STEPS.reduce((s, ts) => s + 0.03 * Math.sin(Math.PI * seg(t, ts - 0.04, ts + 0.22)), 0);
  const pos = hs(0.03 * Math.sin(n * 0.9), k * STAIR.rise + 1.58 - dip, z);
  const at = hs(0.05, lerp(0.85, 1.05, seg(t, 2.9, 6)), 0.6);
  const cam = look(pos, at);
  headMotion(cam, t, 0.005, 1.4);
  wince(cam, t);
  S.cam = cam; S.room = 'house';
  sneakHands(cam, t, S);
  S.light = { house: { hemi: 0.65, moon: 0.35, hallMoon: 1.2, landing: 0.35, stair: 0.35, mw: 0, mwGlow: 0.004 } };
}

// the plate: where it is at time t
const plateHeld = (cam, x = -0.04) => ({ pos: cs(cam, x, -0.23, -0.5), quat: yawQ(cam).multiply(Q(0.25 + 0.8 * Math.max(0, cam.pitch), 0, 0)) });
const plateIn = (t) => ({ pos: TT.clone().add(V(0, 0.002, 0)), quat: Q(0, turnAngle(t), 0) });
function microCam(t) {
  // standing at the microwave; leaning in for the keys; hovering
  const P = [[6.0, hs(0.8, 1.6, -0.56)], [7.35, hs(0.8, 1.6, -0.56)], [7.55, hs(0.9, 1.53, -0.72)], [8.45, hs(0.9, 1.53, -0.72)], [9.2, hs(0.86, 1.5, -0.76)], [10, hs(0.85, 1.49, -0.78)]];
  const A = [[6.0, mwp(0.0, 0.14, 0.2)], [6.5, mwp(-0.05, 0.1, 0.1)], [7.35, mwp(0.0, 0.14, 0.2)], [7.55, mwp(PX, 0.16, 0.2)], [8.45, mwp(PX, 0.16, 0.2)], [9.2, mwp(0.08, 0.15, 0.2)], [10, mwp(0.08, 0.15, 0.2)]];
  return look(path(t, P), path(t, A));
}
function micro(t, S) {
  const cam = microCam(t);
  headMotion(cam, t, 0.004);
  S.cam = cam; S.room = 'house';
  // left hand: holds the plate, puts it on the turntable, lets go
  const put = easeIO(seg(t, 6.45, 6.95));
  const inside = plateIn(t);
  let plate;
  if (t < 6.45) plate = plateHeld(cam);
  else {
    const a = plateHeld(cam), mid = { pos: mwp(-0.08, 0.12, 0.38), quat: Q(0, 0, 0) };
    plate = put < 0.5 ? mixPose(a, mid, put * 2) : mixPose(mid, inside, (put - 0.5) * 2);
  }
  S.plate = plate;
  const lHold = hold(plate, GRIP.plateL);
  const lRest = { p: cs(cam, -0.3, -0.62, -0.25), f: csDir(cam, 0.2, 0.3, -1), b: csDir(cam, -0.3, 1, 0.2), curl: CURL.relax };
  S.L = t < 6.95 ? lHold : track(t, [[6.95, () => hold(inside, GRIP.plateL)], [7.4, () => lRest], [10, () => lRest]]);
  // right hand: opens the door, shuts it, presses 1, 0, 0, START, then hovers over STOP
  const press = keyPress(t);
  const hover = (tt) => { const h = pointAt(keyFront('STOP'), 0.055 + 0.004 * Math.sin(tt * 23), 0); h.p.y += 0.003 * Math.sin(tt * 17); return h; };
  const rRest = { p: cs(cam, 0.3, -0.6, -0.28), f: csDir(cam, -0.2, 0.3, -1), b: csDir(cam, 0.3, 1, 0.2), curl: CURL.relax };
  const keyT = (lab) => () => pointAt(keyFront(lab), 0, press[lab] ?? 0);
  const R = track(t, [
    [6.0, () => ({ ...handleGrip(6.05), p: handleGrip(6.05).p.add(V(0.03, -0.02, 0.06)), curl: CURL.open })], [6.05, handleGrip], [6.4, handleGrip],
    [6.7, () => rRest], [6.95, () => rRest], [7.15, doorPush], [7.35, doorPush],
    [7.42, keyT('1')], [7.62, keyT('1')], [7.68, keyT('0')], [8.04, keyT('0')], [8.24, keyT('START')], [8.36, keyT('START')], [8.75, hover], [10, hover],
  ]);
  S.R = R;
  S.door = doorAngle(t);
  S.keys = press;
  S.light = { house: kitchenLight(t) };
}
function kitchenLight(t) {
  const on = doorAngle(t) > 0.05 || running(t);
  return { hemi: 0.62, moon: 0.45, hallMoon: 0, landing: 0.3, stair: 0.3, mw: on ? 0.03 : 0, mwGlow: 0.004, up: [0, 0, 0] };
}

// ---- waiting (10-16.1 s): jump cuts closer and closer, the finger hovering over STOP ----
const FRAMES = [
  { t: 10.0, pos: [0.85, 1.49, -0.78], at: [0.08, 0.15, 0.2], push: 0.05 },
  { t: CUTS[0], pos: [0.62, 1.3, -0.9], at: [-0.06, 0.13, 0.1], push: 0.05 },
  { t: CUTS[1], pos: [0.99, 1.37, -1.0], at: [PX, 0.2, 0.2], push: 0.04 },
  { t: CUTS[2], pos: [1.02, 1.5, -0.9], at: [0.14, 0.12, 0.24], push: 0.04 },
  { t: CUTS[3], pos: [0.96, 1.34, -0.99], at: [PX - 0.01, 0.14, 0.2], push: 0.05 },
];
function waitCam(t) {
  let f = FRAMES[0]; for (const x of FRAMES) if (t >= x.t) f = x;
  const next = FRAMES[FRAMES.indexOf(f) + 1]?.t ?? 16.1;
  const u = seg(t, f.t, next);
  const pos = hs(...f.pos), at = mwp(...f.at);
  pos.lerp(at, f.push * u);
  return look(pos, at);
}
function hoverHand(t) { const h = pointAt(keyFront('STOP'), 0.055 + 0.004 * Math.sin(t * 23) + 0.004 * seg(t, 14, 16), 0); h.p.y += 0.003 * Math.sin(t * 17); return h; }
function wait(t, S) {
  const cam = waitCam(t);
  headMotion(cam, t, 0.003);
  S.cam = cam; S.room = 'house';
  S.plate = plateIn(t);
  S.R = hoverHand(t);
  S.L = { hide: true };
  S.door = 0; S.keys = {};
  S.light = { house: kitchenLight(t) };
  S.fx.vignette = 0.45 + 0.15 * seg(t, 10, 16);
}

// ---- the lunge, the beeps, grabbing the plate (16.1-19 s) ----
function beep(t, S) {
  const E = FRAMES[4];
  const pos0 = hs(...E.pos).lerp(mwp(...E.at), E.push);
  const lunge = easeIn(seg(t, LUNGE[0], PRESS_STOP[0]));
  const back = easeIO(seg(t, 17.85, 18.35));
  const pos = lerpV(lerpV(pos0, hs(0.92, 1.31, -1.07), lunge), hs(0.8, 1.58, -0.6), back);
  const at = lerpV(mwp(PX - 0.01, 0.14, 0.2), mwp(-0.06, 0.1, 0.12), back);
  const cam = look(pos, at);
  // a jolt at every beep (your whole body flinches); no flash, sound only
  for (const b of BEEPS) { const u = t - b; if (u >= 0 && u < 0.4) { const e = Math.exp(-u * 10); cam.pitch += 0.025 * e * Math.sin(u * 50); cam.roll += 0.02 * e * Math.sin(u * 37); } }
  headMotion(cam, t, 0.004, 2);
  S.cam = cam; S.room = 'house';
  const press = keyPress(t);
  const lungeHand = () => { const h0 = pointAt(keyFront('STOP'), 0.075, 0); const h1 = pointAt(keyFront('STOP'), 0, 0); return { ...h0, p: lerpV(h0.p, h1.p, lunge) }; };
  const stopT = () => pointAt(keyFront('STOP'), 0, press.STOP ?? 0);
  const up = () => pointAt(keyFront('STOP'), 0.04, 0);
  const R = t < PRESS_STOP[0] ? lungeHand() : track(t, [
    [PRESS_STOP[0], stopT], [PRESS_STOP[0] + 0.16, stopT], [17.1, up], [PRESS_STOP[1] - 0.02, stopT], [PRESS_STOP[1] + 0.16, stopT], [17.55, up], [PRESS_STOP[2] - 0.02, stopT], [17.85, stopT],
    [17.95, handleGrip], [18.25, handleGrip], [18.6, () => ({ p: cs(cam, 0.3, -0.62, -0.25), f: csDir(cam, -0.2, 0.3, -1), b: csDir(cam, 0.3, 1, 0.2), curl: CURL.relax })], [19, () => hold(plateHeld(cam, 0.0), GRIP.plateR)],
  ]);
  S.R = R;
  // the plate: on the turntable until the left hand pulls it out
  const grab = easeIO(seg(t, 18.4, 18.85));
  const inside = plateIn(t);
  const plate = grab <= 0 ? inside : mixPose(inside, plateHeld(cam), grab);
  S.plate = plate;
  const lRest = { p: cs(cam, -0.32, -0.62, -0.25), f: csDir(cam, 0.2, 0.3, -1), b: csDir(cam, -0.3, 1, 0.2), curl: CURL.relax };
  S.L = t < 18.0 ? { hide: true } : track(t, [[18.0, () => lRest], [18.4, () => hold(inside, GRIP.plateL)], [18.85, () => hold(plate, GRIP.plateL)], [19, () => hold(plate, GRIP.plateL)]]);
  if (t >= 18.85) S.L = hold(plate, GRIP.plateL);
  S.door = doorAngle(t); S.keys = press;
  S.light = { house: kitchenLight(t) };
  S.fx.vignette = 0.55;
}

// ---- the lights upstairs (19-23 s): whip round to the doorway, plate in both hands ----
function lightsCam(t) {
  const whip = easeIO(seg(t, 19.0, 19.5));
  const pos = lerpV(hs(0.8, 1.58, -0.6), hs(0.35, 1.56, -0.25), easeIO(seg(t, 19.0, 19.6)));
  pos.lerp(hs(0.05, 1.52, 1.4), easeIO(seg(t, 19.75, 21.2)));                // creep to the doorway and peek up the stairs
  pos.y -= [19.95, 20.4, 20.85].reduce((s, ts) => s + 0.02 * Math.sin(Math.PI * seg(t, ts - 0.1, ts + 0.2)), 0);
  const mwAt = mwp(-0.06, 0.1, 0.12);
  const up = lerpV(hs(0.0, 1.45, 3.0), hs(0.0, 3.55, 6.0), easeIO(seg(t, 19.6, 21.3)));
  const cam = lookBlend(pos, mwAt, up, whip);
  return cam;
}
function lights(t, S) {
  const cam = lightsCam(t);
  headMotion(cam, t, 0.004, 1.5);
  // flinch at each click and footstep
  for (const c of [...LIGHTS, ...UP_STEPS]) { const u = t - c; if (u >= 0 && u < 0.35) { const e = Math.exp(-u * 12); cam.pitch += 0.012 * e * Math.sin(u * 40); } }
  if (t > VOICE) { const u = t - VOICE, e = Math.exp(-u * 6); cam.pitch += 0.02 * e * Math.sin(u * 30); cam.pos.y -= 0.02 * e; }
  S.cam = cam; S.room = 'house';
  const plate = plateHeld(cam, 0.0);
  plate.pos.add(csDir(cam, 0, 1, 0).multiplyScalar(0.012 * Math.sin(t * 13) * seg(t, 21.8, 22.2)));
  S.plate = plate;
  S.L = hold(plate, GRIP.plateL); S.R = hold(plate, GRIP.plateR);
  S.door = doorAngle(t); S.keys = {};
  const up = LIGHTS.map((lt) => (t >= lt ? 1 : 0));
  S.light = { house: { ...kitchenLight(t), up, mw: 0.55 } };
  S.lampsOn = up;
  // the parent: out of their door and to the top of the stairs
  const walk = seg(t, UP_STEPS[0] - 0.35, UP_STEPS[2] + 0.1);
  S.parent = { pos: hs(lerp(-0.25, 0.0, walk), STAIR.top, lerp(7.65, 6.0, easeOut(walk))), yaw: lerp(-0.9, 0, easeOut(seg(walk, 0, 0.5))), swing: walk > 0 && walk < 1 ? Math.sin(walk * Math.PI * 3) : 0, visible: t > UP_STEPS[0] - 0.4 };
  S.fx.vignette = 0.45;
}
function prompt(t, S) {
  lights(Math.min(t, 23.0), S);
  headMotion(S.cam, t, 0.002, 3);
  S.fx.dim = 0.45 * easeOut(seg(t, 23.0, 23.3));
}

// ---- the picture effects ----
export function shotAt(t) {
  const sc = sceneAt(t);
  const S = { t, scene: sc, light: {}, door: 0, keys: {}, bedDoor: 0.32, fx: { vignette: 0.45, sat: 1.06, lids: lidsAt(t), dim: 0 } };
  if (sc.id === 'bed') bed(t, S);
  else if (sc.id === 'hall') hall(t, S);
  else if (sc.id === 'stairs') stairs(t, S);
  else if (sc.id === 'micro') micro(t, S);
  else if (sc.id === 'wait') wait(t, S);
  else if (sc.id === 'beep') beep(t, S);
  else if (sc.id === 'lights') lights(t, S);
  else if (sc.id === 'prompt') prompt(t, S);
  else { bed(t - 25, S); S.fx.lids = 1; }
  if (!S.body) S.body = { pos: S.cam.pos.clone(), quat: Q(0, S.cam.yaw, 0) };
  return S;
}
export { camQ, ease, clamp };
