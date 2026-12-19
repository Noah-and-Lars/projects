// What you see at any moment t: where your head is and looks, where each hand is and what it holds, the
// lamp, the marks on the wall, the tins, the door, and the picture effects. A function of t only.
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, easeIn, easeOut, bump, vnoise } from './kit.js';
import { sceneAt, LIDS, SLEEPS, LAMP_ON, MARK1, LAPSE, LAPSE2, COUNT, DOOR_T, REVEAL, DURATION, myC, marksAt } from './timeline.js';
import { LAMP, SLAB_Z, DESK_Y, DOOR, markSpot } from './flat.js';
import { CURL } from './hands.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Q = (x, y, z, order = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
const lerpV = (a, b, x) => a.clone().lerp(b, x);
const nlerp = (a, b, x) => a.clone().lerp(b, x).normalize();

function keyed(keys, t) {
  let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const [t0, a] = keys[i], [t1, b] = keys[i + 1];
  if (t1 <= t0) return b;
  return lerp(a, b, easeIO(seg(t, t0, t1)));
}
// eyes: the LIDS keys, closed while asleep in the first time-lapse
export function lidsAt(t) {
  let o = keyed(LIDS, t);
  for (const [s, d] of SLEEPS) o = Math.min(o, 1 - bump(t, s - 0.07, s, s + d - 0.02, s + d + 0.06));
  return o;
}
// the lamp: 0 off, 1 on. Off before the first click and while asleep (two-frame fades).
export function lampAt(t) {
  let L = seg(t, LAMP_ON, LAMP_ON + 0.04);
  for (const [s, d] of SLEEPS) L = Math.min(L, 1 - bump(t, s, s + 0.066, s + d, s + d + 0.066));
  // a tired bulb near the end: a slow, shallow wobble (never a flash)
  L *= 1 - 0.1 * seg(t, 12.0, 13.0) * (0.5 + 0.5 * Math.sin(t * 9.0)) * (1 - seg(t, 14.9, 15.3));
  return L;
}

function look(pos, at, roll = 0) {
  const d = at.clone().sub(pos);
  return { pos: pos.clone(), yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), roll };
}
const camQ = (c) => Q(c.pitch, c.yaw, c.roll);
function mixCam(A, B, x) {
  let dy = B.yaw - A.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
  return { pos: lerpV(A.pos, B.pos, x), yaw: A.yaw + dy * x, pitch: lerp(A.pitch, B.pitch, x), roll: lerp(A.roll, B.roll, x) };
}
function headMotion(cam, t, amt = 0.01, speed = 1) {
  cam.yaw += amt * vnoise(t * 0.7 * speed + 3) + 0.003 * vnoise(t * 2.3 * speed);
  cam.pitch += amt * 0.7 * vnoise(t * 0.6 * speed + 11) + 0.003 * Math.sin(t * 1.7 * speed);
  cam.pos.y += 0.005 * Math.sin(t * 1.5 * speed);
  return cam;
}
const cs = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).add(cam.pos);
const csDir = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).normalize();
const restR = (cam) => ({ p: cs(cam, 0.26, -0.66, -0.1), f: csDir(cam, 0, 0.2, -1), b: csDir(cam, 0.4, 1, 0), curl: CURL.relax });
function mixT(A, B, x, arc = 0.05) {
  const p = lerpV(A.p, B.p, x).addScaledVector(V(0, 1, 0), Math.sin(Math.PI * x) * Math.min(arc, A.p.distanceTo(B.p) * 0.3));
  return { p, f: nlerp(A.f, B.f, x), b: nlerp(A.b, B.b, x), curl: A.curl.map((v, k) => lerp(v, B.curl[k], x)) };
}

// the seated view: the chalk wall, the desk and the lamp
const SEAT = () => look(V(-0.14, 1.22, 0.3), V(-0.05, 1.12, -0.72));
const LEAN = (at) => look(V(-0.2, 1.18, -0.08), at);
const WALL_MID = V(-0.04, 1.1, SLAB_Z);
const CHALK_CURL = [0.4, 0.95, 1.2, 1.35, 0.55], POINT = CURL.point;
// a hand target that puts the chalk tip (or the index fingertip) at T, reaching along f
function tipAt(T, f, b, reach, curl) { return { p: T.clone().addScaledVector(f, -reach), f: f.clone(), b: b.clone(), curl }; }

// ===================== scenes =====================
function start(t, S) {
  // 0 - 0.55: looking down at the lamp switch as your finger presses it; then up to the wall
  const down = look(V(-0.12, 1.16, 0.04), V(0.18, 0.7, -0.42));
  let cam = mixCam(down, SEAT(), easeIO(seg(t, 0.5, 1.25)));
  const m0 = V(...markSpot(0), SLAB_Z);
  if (t > 1.3) cam = mixCam(cam, LEAN(m0.clone().add(V(0.05, -0.04, 0))), easeIO(seg(t, 1.3, 1.72)) * (1 - easeIO(seg(t, 2.9, 3.4))));
  headMotion(cam, t, 0.008);
  // right hand: press the switch, then away; then the chalk for the first mark
  const B = V(...LAMP.button);
  const press = tipAt(B.clone().add(V(0, 0.004 - 0.008 * bump(t, 0.06, 0.1, 0.16, 0.22), 0)), V(-0.15, -0.75, -0.65).normalize(), V(0.1, 0.6, -0.75), 0.125, POINT);
  const restT = restR(cam);
  const f = V(0.1, 0.3, -1).normalize(), b = V(0.6, 0.8, 0.2);
  const p = seg(t, MARK1[0], MARK1[1]);
  const tip = m0.clone().add(V(0, 0.07 - 0.14 * easeIO(p), 0.012));
  const draw = tipAt(tip, f, b, 0.095, CHALK_CURL);
  if (t < 0.7) S.R = mixT(press, restT, easeIO(seg(t, 0.3, 0.7)));
  else if (t < MARK1[0]) S.R = mixT(restT, tipAt(tip.clone().add(V(0, 0, 0.05)), f, b, 0.095, CHALK_CURL), easeIO(seg(t, 1.25, MARK1[0])));
  else if (t < MARK1[1] + 0.05) S.R = draw;
  else S.R = mixT(draw, restT, easeIO(seg(t, MARK1[1] + 0.05, 3.35)));
  if (t > 1.0 && t < 3.3) S.props.chalk = { hand: 'R', off: [0, 0.07, 0], rot: [0, 0, 0] };
  S.cam = cam;
}
function lapse(t, S) {
  const cam = headMotion(SEAT(), t, 0.012, 1.6);
  cam.pitch -= 0.03 * seg(t, 3.5, 8.5);
  S.cam = cam; S.R = { hide: true };
  S.fast = seg(t, LAPSE[0], LAPSE[0] + 0.2) * (1 - seg(t, LAPSE[1], LAPSE[1] + 0.1));
}
function awake(t, S) {
  // a very long "day": your head starts to droop; your hand rests on the desk by the notebook
  const cam = headMotion(SEAT(), t, 0.016, 0.8);
  const droop = ease(seg(t, 9.4, 10.7)) * (1 - ease(seg(t, 10.7, 11.05))) + 0.6 * ease(seg(t, 11.05, 11.8));
  cam.pitch -= 0.25 * droop; cam.roll += 0.06 * droop; cam.pos.y -= 0.05 * droop;
  S.cam = cam;
  S.R = { p: V(0.0, DESK_Y + 0.035, -0.36), f: V(-0.2, 0, -1).normalize(), b: V(0, 1, 0), curl: [0.3, 0.35, 0.4, 0.45, 0.25] };
  S.R.p.x += 0.006 * Math.sin(t * 7) * bump(t, 8.6, 8.8, 9.6, 9.8);       // fingers drumming at first
}
function lapse2(t, S) {
  const cam = headMotion(SEAT(), t, 0.02, 2.4);
  cam.pos.add(V(0, 0, -0.06 * seg(t, 12.0, 13.1)));
  S.cam = cam; S.R = { hide: true };
  S.fast = seg(t, LAPSE2[0], LAPSE2[0] + 0.15) * (1 - seg(t, LAPSE2[1] - 0.05, LAPSE2[1] + 0.05));
}
function count(t, S) {
  const cam = mixCam(SEAT(), LEAN(WALL_MID.clone().add(V(-0.02, 0.06, 0))), easeIO(seg(t, 13.1, 13.4)));
  headMotion(cam, t, 0.01, 1.4);
  // index finger taps each group of five, left to right, top row then the next
  const dt = (COUNT[1] - COUNT[0]) / 6;
  const g = clamp(Math.floor((t - COUNT[0]) / dt + 0.5), 0, 6);
  const gs = (k) => { const [x, y] = markSpot(k * 5 + 2); return V(x, y, SLAB_Z); };
  const f = V(0.05, 0.42, -1).normalize(), b = V(0.25, 0.9, 0.35);
  const at = (k, tap) => tipAt(gs(k).add(V(0, 0, 0.01 + 0.03 * (1 - tap))), f, b, 0.125, POINT);
  const u = (t - COUNT[0]) / dt - g + 0.5;                                   // 0..1 within this group's time
  const tap = 1 - bump(u, 0.55, 0.85, 1.0, 1.2);
  let T = at(g, tap);
  if (g < 6 && u > 0.6) T = mixT(T, at(g + 1, 0), easeIO(seg(u, 0.6, 1.0)), 0.02);
  const restT = restR(cam);
  S.R = t < COUNT[0] - 0.05 ? mixT(restT, at(0, 0), easeIO(seg(t, 13.1, COUNT[0] - 0.05))) : t > 14.6 ? mixT(at(6, 1), restT, easeIO(seg(t, 14.6, 14.9))) : T;
  S.cam = cam;
}
function door(t, S) {
  const from = LEAN(WALL_MID.clone().add(V(-0.02, 0.06, 0)));
  const toDoor = look(V(-0.18, 1.2, 0.12), V(DOOR.x, 1.08, DOOR.z + 0.02));
  const turn = easeIO(seg(t, ...DOOR_T.turn));
  const cam = mixCam(from, toDoor, turn);
  // the bolt: a jolt; then a slow push toward the light, squinting
  cam.pitch += 0.025 * Math.exp(-Math.max(0, t - DOOR_T.clank) * 18) * (t > DOOR_T.clank ? 1 : 0);
  cam.pos.add(V(0.12, 0, 0).multiplyScalar(ease(seg(t, 15.6, DURATION))));
  headMotion(cam, t, 0.006);
  S.cam = cam; S.R = { hide: true };
  S.doorOpen = easeInOutBack(seg(t, ...DOOR_T.open));
  S.wheel = -6 * easeIO(seg(t, DOOR_T.clank, DOOR_T.open[0] + 0.05));
  S.doorLight = ease(seg(t, DOOR_T.open[0] + 0.05, DOOR_T.open[1] + 0.2));
  S.man = { x: lerp(DOOR.x + 0.35, DOOR.x - 0.12, easeOut(seg(t, 15.45, 16.3))) };
}
const easeInOutBack = (x) => easeIO(x);

// ---- how the picture looks ----
function fxAt(t, S) {
  const prog = clamp(myC(t) / 35);                       // darker and greyer as the weeks go by
  const doorL = S.doorLight ?? 0;
  return {
    vignette: lerp(0.45, 0.78, prog) * (1 - 0.35 * doorL),
    blur: 5 * (S.fast ?? 0),
    sat: lerp(1.08, 0.82, prog) + 0.15 * doorL,
    hue: 0,
    wobble: 0,
    red: 0,
    grain: lerp(0.05, 0.12, prog),
    lids: Math.min(lidsAt(t), 1 - 0.3 * doorL * (1 - seg(t, 16.0, 16.7))),   // squinting at the light
  };
}

export function shotAt(t) {
  const sc = sceneAt(t);
  const S = { t, scene: sc, props: {}, room: 'cave' };
  ({ start, lapse, awake, lapse2, count, door })[sc.id]?.(t, S);
  S.lamp = lampAt(t);
  S.marks = marksAt(t);
  S.markPart = sc.id === 'start' ? seg(t, MARK1[0], MARK1[1]) : 0;
  if (sc.id === 'start' && t < MARK1[1]) S.marks = 0;
  S.tins = Math.min(14, Math.floor(myC(t) / 2.4));
  S.doorOpen ??= 0; S.doorLight ??= 0; S.wheel ??= 0;
  S.body = { pos: S.cam.pos.clone(), quat: Q(0, S.cam.yaw, 0) };
  S.fx = fxAt(t, S);
  return S;
}
export { camQ };
