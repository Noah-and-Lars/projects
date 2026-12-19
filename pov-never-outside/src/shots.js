// What you see at any moment t: where your head is and looks, where each hand is and what it holds,
// what the flat is doing (curtains, how many boxes, the door), the lights, and the picture effects.
// Everything is a function of t only, so any frame can be drawn on its own.
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, easeIn, easeOut, bump, vnoise } from './kit.js';
import { sceneAt, LIDS, LAPSE, dayAt, boxesOnDay, DROPS, DOOR, CURTAIN, INTRO_WHITE } from './timeline.js';
import { WIN, ROOM, DOORW } from './flat.js';
import { CURL } from './hands.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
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
const GRIP = { phone: { p: V(0.045, -0.06, -0.028), f: V(-0.75, 0.66, 0), b: V(0.1, 0, -1), curl: [0.55, 0.6, 0.65, 0.7, 0.2] } };
function hold(pose, grip) {
  return { p: pose.pos.clone().add(grip.p.clone().applyQuaternion(pose.quat)), f: grip.f.clone().normalize().applyQuaternion(pose.quat), b: grip.b.clone().normalize().applyQuaternion(pose.quat), curl: grip.curl };
}
const cs = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).add(cam.pos);
const csDir = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).normalize();
const restR = (cam) => ({ p: cs(cam, 0.24, -0.62, -0.12), f: csDir(cam, 0, 0.2, -1), b: csDir(cam, 0.4, 1, 0), curl: CURL.relax });
const restL = (cam) => ({ p: cs(cam, -0.24, -0.62, -0.12), f: csDir(cam, 0, 0.2, -1), b: csDir(cam, -0.4, 1, 0), curl: CURL.relax });
function headMotion(cam, t, amt = 0.01, speed = 1) {
  cam.yaw += amt * vnoise(t * 0.7 * speed + 3) + 0.004 * vnoise(t * 2.3 * speed);
  cam.pitch += amt * 0.7 * vnoise(t * 0.6 * speed + 11) + 0.004 * Math.sin(t * 1.7 * speed);
  cam.pos.y += 0.006 * Math.sin(t * 1.6 * speed);
  return cam;
}
// lights: a dim, cool, screen-blue flat (gloom 0..1 makes it darker and greyer)
const blueRoom = (gloom, extra = {}) => ({ hemi: lerp(1.15, 0.7, gloom), sky: '#8fa6dc', ground: '#2e3450', sun: 0, monitor: lerp(1.0, 1.3, gloom), ceil: lerp(0.55, 0.3, gloom), ...extra });

// ===================== the scenes =====================
// DAY 1: a sunny morning at the window; you pull the curtains shut and the light goes cool and blue
function curtain(t, S) {
  const wx = (WIN.x0 + WIN.x1) / 2;
  const cam = look(V(wx, 1.62, -1.12), V(wx, 1.38, -2.4));
  headMotion(cam, t, 0.008);
  const shut = easeIO(seg(t, CURTAIN[0], CURTAIN[1]));
  S.curtain = lerp(0.14, 1, shut);
  S.fov = 80;
  cam.pitch -= 0.02 * shut;
  // the inner edge of each curtain, where your hand holds it
  const edge = (s, x) => { x = lerp(0.14, 1, x); return s < 0 ? lerp(WIN.x0 + 0.02, wx - 0.01, x) : lerp(WIN.x1 - 0.02, wx + 0.01, x); };
  const grabAt = (s, x) => ({ p: V(edge(s, x) + s * 0.035, 1.42 - 0.04 * s, ROOM.Z0 + 0.21), f: V(-0.15 * s, 1, 0.1).normalize(), b: V(0.55 * s, 0, 0.85).normalize(), curl: CURL.grip });
  const reachR = () => ({ ...grabAt(1, 0), p: grabAt(1, 0).p.add(V(0.05, -0.05, 0.12)), curl: CURL.relax });
  const reachL = () => ({ ...grabAt(-1, 0), p: grabAt(-1, 0).p.add(V(-0.05, -0.05, 0.12)), curl: CURL.relax });
  S.R = track(t, [[0, () => restR(cam)], [0.1, () => restR(cam)], [0.4, reachR], [0.55, () => grabAt(1, 0)], [CURTAIN[0], () => grabAt(1, shut)], [CURTAIN[1], () => grabAt(1, shut)], [1.95, () => ({ ...grabAt(1, 1), p: grabAt(1, 1).p.add(V(0.05, -0.12, 0.15)), curl: CURL.relax })], [2.2, () => restR(cam)]]);
  S.L = track(t, [[0, () => restL(cam)], [0.15, () => restL(cam)], [0.45, reachL], [0.58, () => grabAt(-1, 0)], [CURTAIN[0], () => grabAt(-1, shut)], [CURTAIN[1], () => grabAt(-1, shut)], [2.0, () => ({ ...grabAt(-1, 1), p: grabAt(-1, 1).p.add(V(-0.05, -0.12, 0.15)), curl: CURL.relax })], [2.2, () => restL(cam)]]);
  if (t >= CURTAIN[0] && t < CURTAIN[1]) { S.R = grabAt(1, shut); S.L = grabAt(-1, shut); }
  S.boxes = boxesOnDay(1); S.mess = 1;
  const day = 1 - shut;
  S.light = { hemi: lerp(1.0, 1.25, day), ceil: 0.45 * shut, sky: day > 0.5 ? '#fff4e0' : '#8fa6dc', ground: day > 0.5 ? '#8a7560' : '#262b40', sun: 3.4 * day + 0.12, monitor: 0.9 * shut };
  if (day > 0 && day < 1) { S.light.sky = '#' + new THREE.Color('#8fa6dc').lerp(new THREE.Color('#fff4e0'), day).getHexString(); S.light.ground = '#' + new THREE.Color('#262b40').lerp(new THREE.Color('#8a7560'), day).getHexString(); }
  S.cam = cam;
}

// DAYS 1-30 in a time-lapse: you check the app, boxes land by the door one after another
function lapse(t, S) {
  const cam = look(V(0.9, 1.6, -0.1), V(0.85, 0.62, 2.2));
  S.fov = 82;
  headMotion(cam, t, 0.01, 1.4);
  const d = dayAt(t);
  S.boxes = boxesOnDay(d);
  S.boxLand = {};
  const first = boxesOnDay(1);
  DROPS.forEach((dt, j) => { if (t >= dt && t < dt + 0.14) S.boxLand[first + j] = easeIn(seg(t, dt, dt + 0.12)); });
  S.R = restR(cam); S.L = restL(cam);
  S.mess = 2;
  S.light = blueRoom(0.15);
  S.lapse = t >= LAPSE[0] && t < LAPSE[1];
  S.cam = cam;
}

// DAY 90: 3:40 AM at the desk, typing, lit only by the monitor
function night(t, S) {
  const cam = look(V(1.15, 1.42, -1.0), V(1.15, 0.98, -2.05));
  headMotion(cam, t, 0.008, 0.9);
  const typing = (side, k) => {
    const x = side > 0 ? 1.3 : 1.0, hop = 0.012 * Math.max(0, Math.sin(t * 17 + k)) * Math.max(0, Math.sin(t * 5.3 + k * 2));
    return { p: V(x + 0.01 * Math.sin(t * 3 + k), 0.86 + hop, -1.88), f: V(-0.15 * side, -0.35, -1).normalize(), b: V(0.1 * side, 1, -0.2).normalize(), curl: [0.55, 0.6, 0.65, 0.7, 0.35] };
  };
  S.R = typing(1, 0); S.L = typing(-1, 2.1);
  S.clock = '3:40 AM';
  S.boxes = boxesOnDay(90); S.mess = 5;
  S.light = { hemi: 0.7, sky: '#6f8cd0', ground: '#2a3048', sun: 0, monitor: 0.55, ceil: 0 };
  S.cam = cam;
}

// DAY 180: you look down at your arm, pale and thinner, over a floor of boxes
function pale(t, S) {
  const cam = look(V(0.4, 1.58, 0.8), V(0.15, 0.55, -0.55));
  headMotion(cam, t, 0.008);
  const turn = Math.sin((t - 9.6) * 1.4) * seg(t, 9.9, 10.6);
  const armT = () => ({ p: cs(cam, 0.0, -0.17, -0.44), f: csDir(cam, 0.55, 0.45, -0.7), b: csDir(cam, 0.5 * turn, 0.35, -0.8), curl: [0.25, 0.3, 0.35, 0.4, 0.75] });
  S.L = track(t, [[9.2, () => ({ ...armT(), p: cs(cam, -0.15, -0.5, -0.3) })], [9.75, armT], [13, armT]]);
  S.R = restR(cam);
  S.boxes = boxesOnDay(180); S.mess = 6;
  S.light = blueRoom(0.55, { ceil: 0.6 });
  S.clock = null;
  S.cam = cam;
}

// DAY 364: sitting on the bed; the boxes tower up, the room feels smaller and smaller
function cramped(t, S) {
  const u = seg(t, 13.0, 16.2);
  const cam = look(V(-0.95 + 0.12 * u, 1.12, 0.95 - 0.1 * u), V(0.7, 0.95, -1.7), 0.02 * Math.sin(t * 0.8));
  headMotion(cam, t, 0.01, 0.7);
  S.fov = lerp(76, 60, easeIO(u));
  S.R = restR(cam); S.L = restL(cam);
  S.boxes = boxesOnDay(364); S.mess = 7; S.deadPlant = true;
  S.light = blueRoom(0.85);
  S.cam = cam;
}

// DAY 365: you open the front door. Light floods in, you shield your eyes, everything goes white.
function door(t, S) {
  const flinch = easeOut(seg(t, DOOR.open0 + 0.25, DOOR.open0 + 0.7));
  const cam = look(V(0.95, 1.62, 1.42 - 0.06 * flinch), V(0.95, 1.22, 2.4));
  headMotion(cam, t, 0.007);
  cam.pitch -= 0.07 * flinch; cam.yaw += 0.05 * flinch;
  const open = 1.15 * easeIO(seg(t, DOOR.open0, DOOR.open1));
  S.door = open;
  S.handleDown = bump(t, DOOR.unlock, DOOR.unlock + 0.12, DOOR.open0 + 0.35, DOOR.open0 + 0.55);
  // the handle, in the door's frame, turned with the door
  const hinge = V(DOORW.x1, 0, ROOM.Z1 - 0.02), phi = -open;
  const rot = (x, y, z) => V(x * Math.cos(phi) + z * Math.sin(phi), y, -x * Math.sin(phi) + z * Math.cos(phi));
  const lever = (k) => { const p = rot(-(DOORW.x1 - DOORW.x0) + 0.17, 1.0 - 0.035 * k, -0.11).add(hinge); return { p, f: rot(0, -0.35, 1).normalize(), b: rot(0.1, 1, 0.25).normalize(), curl: [0.9, 0.95, 1.0, 1.05, 0.7] }; };
  const onLever = () => lever(S.handleDown);
  const reach = () => ({ ...lever(0), p: lever(0).p.add(V(0.05, 0.06, -0.15)), curl: CURL.relax });
  S.R = track(t, [[16.2, () => restR(cam)], [DOOR.reach, () => restR(cam)], [DOOR.unlock - 0.2, reach], [DOOR.unlock, onLever], [DOOR.open1 - 0.1, onLever], [DOOR.open1 + 0.4, () => restR(cam)], [20, () => restR(cam)]]);
  if (t >= DOOR.unlock && t < DOOR.open1 - 0.1) S.R = onLever();
  const shield = () => ({ p: cs(cam, -0.03 + 0.006 * Math.sin(t * 7), 0.1, -0.36), f: csDir(cam, 1, 0.22, 0.05), b: csDir(cam, 0, 0.12, 1), curl: [0.1, 0.08, 0.1, 0.14, 0.35] });
  S.L = track(t, [[16.2, () => restL(cam)], [DOOR.shield0, () => restL(cam)], [DOOR.shield1, shield], [20, shield]]);
  S.boxes = boxesOnDay(364); S.mess = 7; S.deadPlant = true;
  const light = easeIn(seg(t, DOOR.open0 + 0.05, DOOR.open1));
  S.light = { ...blueRoom(0.4), ceil: 0.7, hemi: lerp(1.2, 1.9, light), sky: '#fffbe8', door: 9 * light };
  S.glare = light;
  S.cam = cam;
}

// ---- how the picture looks ----
function look2(t, sc, S) {
  const g = sc.id === 'door' ? 0.45 : sc.gloom ?? 0;
  const whiteIn = 1 - easeOut(seg(t, 0, INTRO_WHITE));
  const whiteOut = easeIO(seg(t, DOOR.white0, DOOR.white1));
  return {
    vignette: lerp(0.18, 0.7, g) * (1 - (S.glare ?? 0)),
    blur: 0,
    sat: lerp(1.12, 0.55, g) + 0.4 * (S.glare ?? 0),
    hue: 0,
    wobble: 0, red: 0,
    tint: 0.1 * g * (1 - (S.glare ?? 0)),
    glare: S.glare ?? 0,
    white: Math.max(whiteIn, whiteOut),
    lids: lidsAt(t),
  };
}

export function shotAt(t) {
  const sc = sceneAt(t);
  const S = { t, scene: sc, props: {}, light: {}, thin: sc.thin ?? 0, pale: sc.pale ?? 0, curtain: 1, door: 0 };
  ({ curtain, lapse, night, pale, cramped, door })[sc.id]?.(t, S);
  if (S.cam) S.body = { pos: S.cam.pos.clone(), quat: Q(0, S.cam.yaw, 0) };
  S.fx = look2(t, sc, S);
  return S;
}
export { camQ };
