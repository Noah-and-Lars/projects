// What you see at any moment t: where your head is and looks, where each hand is and what it holds,
// what the house is doing (doors, the cat, the pan, the flickering light) and the lights.
// Everything is a function of t only, so any frame can be drawn on its own.
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, easeIn, easeOut, bump, vnoise, hash } from './kit.js';
import { sceneAt, LIDS, STEPS, CUES, flicker } from './timeline.js';
import { ROOM_AT, STAIR } from './flat.js';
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
function mixT(A, B, x, arc = 0.05) {
  const p = lerpV(A.p, B.p, x).addScaledVector(V(0, 1, 0), Math.sin(Math.PI * x) * Math.min(arc, A.p.distanceTo(B.p) * 0.3));
  return { p, f: nlerp(A.f, B.f, x), b: nlerp(A.b, B.b, x), curl: A.curl.map((v, k) => lerp(v, B.curl[k], x)) };
}
function track(t, keys) {
  let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const [t0, fa] = keys[i], [t1, fb] = keys[i + 1];
  const x = easeIO(seg(t, t0, t1));
  if (x <= 0) return fa(t); if (x >= 1) return fb(t);
  return mixT(fa(t), fb(t), x);
}
// a prop's pose: { pos, quat }. A grip says where the palm sits in the prop's own frame.
const GRIP = {
  phoneL: { p: V(-0.045, -0.062, -0.026), f: V(0.75, 0.66, 0), b: V(-0.1, 0, -1), curl: [0.55, 0.6, 0.65, 0.7, 0.2] },
  racket: { p: V(0.03, 0.11, -0.022), f: V(-1, 0.3, 0), b: V(0, 0, -1), curl: [1.35, 1.4, 1.45, 1.5, 0.95] },
};
function hold(pose, grip) {
  return { p: pose.pos.clone().add(grip.p.clone().applyQuaternion(pose.quat)), f: grip.f.clone().normalize().applyQuaternion(pose.quat), b: grip.b.clone().normalize().applyQuaternion(pose.quat), curl: grip.curl };
}
// in front of the face: camera-space point -> world
const cs = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).add(cam.pos);
const csDir = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).normalize();
const restR = (cam) => ({ p: cs(cam, 0.26, -0.64, -0.12), f: csDir(cam, 0, 0.2, -1), b: csDir(cam, 0.4, 1, 0), curl: CURL.relax });

// natural head motion: breathing and small drifts (amount a), faster when scared
function headMotion(cam, t, a = 0.008, speed = 1) {
  cam.yaw += a * vnoise(t * 0.7 * speed + 3) + 0.25 * a * vnoise(t * 2.3 * speed);
  cam.pitch += a * 0.7 * vnoise(t * 0.6 * speed + 11) + 0.004 * Math.sin(t * 1.7 * speed);
  cam.roll += 0.4 * a * vnoise(t * 0.5 + 21);
  cam.pos.y += 0.005 * Math.sin(t * 1.6 * speed);
  return cam;
}
// a walking bob: one dip per footstep (times in `steps`)
const bob = (t, steps, depth = 0.035) => steps.reduce((s, ts) => s + depth * Math.sin(Math.PI * seg(t, ts - 0.12, ts + 0.22)), 0);

// the phone in the left hand: low and on its way up, held up to read, or pointed ahead as a torch
function phoneRead(cam, x = 0) { return { pos: cs(cam, -0.05 - 0.02 * x, -0.115, -0.29), quat: camQ(cam).multiply(Q(-0.12, 0.1, -0.04)) }; }
function phoneTorch(cam, dx = 0, dy = 0) { return { pos: cs(cam, -0.165 + dx, -0.275 + dy, -0.38), quat: camQ(cam).multiply(Q(-0.12 + dy * 0.4, 0.12, -0.1)) }; }
// the phone held out as a torch, its back (the light) pointing at `target`
function phoneAim(cam, target, dx = 0, dy = 0) {
  const pos = cs(cam, -0.15 + dx, -0.245 + dy, -0.38);
  const m = new THREE.Matrix4().lookAt(pos, target, csDir(cam, 0, 1, 0));
  return { pos, quat: new THREE.Quaternion().setFromRotationMatrix(m) };
}
function phoneLow(cam) { return { pos: cs(cam, -0.12, -0.5, -0.3), quat: camQ(cam).multiply(Q(-0.7, 0.2, 0)) }; }
const mixPose = (A, B, x) => ({ pos: lerpV(A.pos, B.pos, x), quat: A.quat.clone().slerp(B.quat, x) });
// the racket held ready in the right hand (raised = 1: lifted high, about to swing)
function racketReady(cam, raised = 0, t = 0) {
  const shake = 0.004 * Math.sin(t * 31) * raised;
  return { pos: cs(cam, lerp(0.1, 0.15, raised) + shake, lerp(-0.33, -0.2, raised), lerp(-0.42, -0.42, raised)), quat: camQ(cam).multiply(Q(lerp(-0.45, -0.15, raised), lerp(-0.2, -0.15, raised), lerp(-0.36, -0.28, raised))) };
}

// ===================== the scenes =====================
const BED_POS = bd(-0.58, 1.13, -1.52), BED_AT = bd(0.75, 0.92, 2.3);
function bedCam(t, still = false) {
  const lean = easeIO(seg(t, 0.8, 6.0));
  const pos = lerpV(BED_POS, bd(-0.5, 1.16, -1.35), lean);
  const cam = look(pos, lerpV(BED_AT, bd(0.95, 1.0, 2.3), lean));
  if (!still) {
    // the jolt of the THUD: the head snaps up and towards the door, already moving on frame 0
    const j = Math.exp(-t * 4.5);
    cam.pitch += 0.07 * j * Math.sin(t * 13);         // sin: zero offset on frame 0 (so the loop joins), already moving
    cam.yaw += 0.035 * j * Math.sin(t * 11);
    cam.pos.y += 0.03 * j * Math.sin(t * 13);
  }
  return cam;
}
function bed(t, S) {
  const cam = bedCam(t);
  headMotion(cam, t, 0.004);
  // a small flinch at the creak
  cam.yaw += 0.025 * Math.sin(Math.PI * seg(t, CUES.creak1, CUES.creak1 + 0.5));
  S.cam = cam; S.room = 'bed';
  // the phone comes up into view in your left hand
  const up = easeOut(seg(t, 1.1, 1.6));
  const ph = mixPose(phoneLow(cam), phoneRead(cam), up);
  S.props.phone = ph;
  S.L = hold(ph, GRIP.phoneL);
  S.R = restR(cam);
  S.phoneUI = { mode: t < 5.55 ? 'lock' : 'torchBtn', t, press: bump(t, 5.8, 5.85, 5.95, 6.0), notif: easeOut(seg(t, 1.55, 1.85)) };
  S.light = { bed: { hemi: 1.3, moon: 0.9, night: 0.55 }, phone: 0.03 };
  S.torch = 0; S.bedDoor = 0.32;
  S.fx.vignette = 0.42 + 0.06 * seg(t, 0.5, 0.8) * Math.max(0, Math.sin((t - 0.5) * 2 * Math.PI / 0.75));
}

function getup(t, S) {
  // stand up beside the bed, walk to the drawers, take the racket, go to the door and open it
  const P = [[6.1, bd(-0.5, 1.16, -1.35)], [6.95, bd(0.45, 1.6, -0.75)], [7.45, bd(0.15, 1.6, 1.32)], [8.1, bd(0.32, 1.6, 1.45)], [8.55, bd(0.75, 1.6, 1.62)], [9.0, bd(1.0, 1.6, 2.05)]];
  const pos = path(t, P);
  pos.y -= bob(t, CUES.footsteps, 0.03);
  const A = [[6.0, bd(0.95, 1.0, 2.3)], [6.95, bd(0.8, 1.05, 2.3)], [7.45, bd(0.12, 0.95, 2.25)], [7.95, bd(0.3, 1.25, 2.3)], [8.4, bd(1.1, 1.25, 2.4)], [9.0, bd(1.12, 1.3, 3.4)]];
  const at = path(t, A);
  const cam = look(pos, at);
  headMotion(cam, t, 0.007, 1.6);
  S.cam = cam; S.room = 'bed';
  // torch on at 6.0: the phone swings from reading position to pointing ahead
  const ph = mixPose(phoneRead(cam), phoneAim(cam, at.clone().add(V(0, -0.25, 0))), easeIO(seg(t, 6.0, 6.35)));
  S.props.phone = ph;
  S.L = hold(ph, GRIP.phoneL);
  // the racket: leaning against the wall on the drawers until you take it
  const lean = { pos: bd(0.16, 0.795, 2.17), quat: Q(-0.24, 0.0, 0.08, 'XYZ') };
  const ready = racketReady(cam, 0, t);
  let rk;
  if (t < 7.62) rk = lean;
  else rk = mixPose(lean, ready, easeIO(seg(t, 7.62, 8.1)));
  S.props.racket = rk;
  const grab = hold(lean, GRIP.racket);
  S.R = track(t, [[6.0, () => restR(cam)], [7.2, () => restR(cam)], [7.55, () => ({ ...grab, p: grab.p.clone().add(V(0, 0.03, -0.06)), curl: CURL.open })], [7.62, () => grab], [7.63, () => hold(rk, GRIP.racket)], [9, () => hold(rk, GRIP.racket)]]);
  if (t >= 7.62) S.R = hold(rk, GRIP.racket);
  S.phoneUI = { mode: t < 6.0 ? 'torchBtn' : 'torchOn', t, press: 0 };
  S.torch = easeOut(seg(t, 6.0, 6.06)) * (1 - 0.6 * bump(t, 6.9, 7.25, 8.0, 8.4)) * (1 - 0.3 * seg(t, 8.4, 8.9));      // dimmer when the wall is close
  S.light = { bed: { hemi: 1.3, moon: 0.9, night: 0.55 }, phone: 0.02 };
  S.bedDoor = 0.32 + 1.15 * easeOut(seg(t, CUES.door, CUES.door + 0.7));
}

// ---- downstairs: the stairs, the doorway, the shadow, the pan ----
const STEP_LEN = 0.32;
function stairLevel(t) {          // how many steps down you have gone (fractional while stepping), 0..12
  let n = 0; for (const s of STEPS) n += easeIO(seg(t, s - STEP_LEN * 0.5, s + STEP_LEN * 0.5));
  return n;
}
function downCam(t) {
  const n = stairLevel(t);                         // 0 at the top .. 12 at the floor
  const k = 12 - n;                                 // step you stand on (12 = landing level)
  const zStand = (kk) => (kk >= 12 ? STAIR.landing[0] + 0.1 : kk <= 0 ? STAIR.z0 - 0.35 : STAIR.z0 + (kk - 0.5) * STAIR.tread);
  const kf = Math.floor(k), kc = Math.ceil(k), fr = k - kf;
  let z = lerp(zStand(kf), zStand(kc), fr);
  if (t < STEPS[0]) z = lerp(STAIR.landing[0] + 0.55, zStand(12), easeIO(seg(t, 9.0, 9.4)));
  // a small dip while each foot lands
  const dip = STEPS.reduce((s, ts) => s + 0.03 * Math.sin(Math.PI * seg(t, ts - 0.05, ts + 0.25)), 0);
  let pos = hs(0.04 * Math.sin(n * 0.9), k * STAIR.rise + 1.58 - dip, z);
  // at the bottom: creep into the opening, wait, then edge forward towards the fridge door
  const P2 = [[14.55, hs(0.0, 1.58, STAIR.z0 - 0.35)], [15.05, hs(-0.02, 1.57, 2.15)], [16.8, hs(-0.02, 1.57, 2.1)], [17.95, hs(-0.12, 1.56, 0.55)]];
  if (t >= 14.55) { pos = path(t, P2); pos.y -= bob(t, [14.85, 17.15, 17.6], 0.02); }
  // where you look: down the stairs, then the open fridge door, the shadow on the left wall, the pan, the door edge
  const aStair = hs(0.0, lerp(1.0, 1.15, seg(t, 9, 14)), 1.0);
  const aDoor = hs(0.85, 1.05, -1.0), aWall = hs(-1.7, 1.45, -0.75), aPan = hs(0.55, 0.35, -0.7), aEdge = hs(0.55, 1.05, -1.1);
  let cam;
  const wallAim = bump(t, 15.5, 15.85, 16.35, 16.6);
  downCam.aim = t < 14.3 ? aStair.clone().add(V(0, -0.3, 0)) : t < 15.55 ? lerpV(aStair, aDoor, easeIO(seg(t, 14.3, 15.0))).add(V(0, -0.2, 0)) : t < 16.85 ? lerpV(aDoor.clone().add(V(0, -0.5, 0)), hs(-0.6, 0.0, -0.2), wallAim) : lerpV(aPan, aEdge, easeIO(seg(t, 16.85, 17.4)));
  if (t < 14.3) cam = look(pos, aStair);
  else if (t < 15.55) cam = lookBlend(pos, aStair, aDoor, easeIO(seg(t, 14.3, 15.0)));
  else if (t < 16.4) cam = lookBlend(pos, aDoor, aWall, easeIO(seg(t, 15.55, 16.0)));
  else if (t < 16.85) cam = lookBlend(pos, aWall, aPan, easeOut(seg(t, 16.4, 16.62)));
  else cam = lookBlend(pos, aPan, aEdge, easeIO(seg(t, 16.85, 17.4)));
  headMotion(cam, t, 0.006, 1.8);
  cam.pitch += 0.012 * Math.sin(Math.PI * seg(t, CUES.clang, CUES.clang + 0.25)) * Math.sin((t - CUES.clang) * 40);   // flinch at the clang
  return cam;
}
function down(t, S) {
  const cam = downCam(t); S.aim = downCam.aim;
  S.cam = cam; S.room = 'house';
  const ph = phoneAim(cam, S.aim, 0, 0.012 * Math.sin(t * 2.1));
  S.props.phone = ph; S.L = hold(ph, GRIP.phoneL);
  const raised = 0.35 * seg(t, 11.0, 12.0) + 0.65 * easeOut(seg(t, 16.4, 16.7));
  const rk = racketReady(cam, raised, t);
  S.props.racket = rk; S.R = hold(rk, GRIP.racket);
  S.phoneUI = { mode: 'torchOn', t };
  S.torch = 1 - 0.45 * bump(t, 15.4, 15.7, 16.3, 16.6);
  S.light = { house: { hemi: 0.5, moon: 0.3, fridge: 2.0, fridgeIn: 0.5, pend: flicker(t), stair: 0.22 } };
  kitchenState(t, S);
}

// the cat, the pan and the fridge door at time t (also used for the reveal)
function kitchenState(t, S) {
  S.fridgeDoor = 1.62;
  // the pan: on the worktop, then pushed off at 16.3, clangs on the floor, rocks and spins down
  const top = 0.94;
  const onTop = { pos: hs(0.72, top, -1.2), quat: Q(0, -Math.PI / 2 + 0.2, 0) };
  const fallT = CUES.clang - 0.32;
  let pan = onTop;
  if (t >= fallT) {
    const u = t - fallT;
    if (t < CUES.clang) {
      const x = seg(t, fallT, CUES.clang);
      const p = lerpV(onTop.pos, hs(0.64, 0.0, -0.72), x); p.y = lerp(top, 0, x * x) + 0.05 * Math.sin(Math.PI * x);
      pan = { pos: p, quat: Q(-1.3 * x, -Math.PI / 2 + 0.2 + 0.8 * x, 0.6 * x) };
    } else {
      const v = t - CUES.clang, rock = Math.exp(-v * 2.4);
      const spin = -Math.PI / 2 + 1.0 + 2.2 * (1 - Math.exp(-v * 1.6));
      pan = { pos: hs(0.64, 0.004 + 0.01 * rock * Math.abs(Math.sin(v * 22)), -0.72), quat: Q(0.12 * rock * Math.sin(v * 22), spin, 0.12 * rock * Math.cos(v * 22)) };
    }
    void u;
  }
  S.pan = pan;
  // the cat
  const C = {};
  const caught = t >= 18.1;
  const chewOn = !caught || t > 20.9;
  const chewRate = t > 20.9 ? 2.2 : 3.2;
  C.jaw = chewOn ? 0.16 * Math.abs(Math.sin(t * Math.PI * chewRate)) : 0.03;
  if (t > CUES.mrrp && t < CUES.mrrp + 0.45) C.jaw = 0.32 * Math.sin(Math.PI * seg(t, CUES.mrrp, CUES.mrrp + 0.45));
  // eating (head bobbing towards the pizza), stretching up, swiping at the pan
  const eat = caught ? 0 : 1;
  C.headPitch = eat * (0.35 + 0.12 * Math.sin(t * 3.1));
  C.headYaw = eat * (-0.2 + 0.08 * vnoise(t * 0.8));
  C.stretch = bump(t, 15.4, 15.8, 16.0, 16.4) * 0.6;
  C.swipe = bump(t, CUES.clang - 0.42, CUES.clang - 0.32, CUES.clang - 0.2, CUES.clang + 0.15);
  C.tail = 0.5 * Math.sin(t * 2.3) + 0.25 * Math.sin(t * 5.1 + 1);
  // the reveal: the head turns to stare at you, eyes wide; a slow blink; a head tilt
  C.look = caught ? easeOut(seg(t, 18.1, 18.45)) : 0;
  C.lookAt = S.cam ? S.cam.pos.clone() : null;
  C.blink = bump(t, 20.45, 20.6, 20.75, 20.95) + bump(t, 23.6, 23.7, 23.8, 23.95);
  C.tilt = 0.28 * easeIO(seg(t, 21.9, 22.3)) * (1 - easeIO(seg(t, 23.2, 23.6)));
  C.wide = caught ? 1 + 0.15 * bump(t, 18.2, 18.4, 19.6, 20.3) : 1;
  C.ears = caught ? 1 : 0;
  S.cat = C;
}

function reveal(t, S) {
  // jump round the door edge, racket high, torch on the cat
  const jump = easeOut(seg(t, 18.0, 18.35));
  const pos = lerpV(hs(-0.12, 1.56, 0.55), hs(-0.06, 1.45, -0.72), jump);
  pos.lerp(hs(0.0, 1.41, -0.86), easeIO(seg(t, 20.0, 21.2)));                 // a step closer, peering
  const catAt = hs(0.84, 1.13, -1.47);
  const cam = lookBlend(pos, hs(0.55, 1.05, -1.1), catAt, jump);
  S.fov = lerp(72, 62, easeOut(seg(t, 18.05, 18.5)));
  const sh = Math.exp(-(t - 18.0) * 7) * (t > 18.0 ? 1 : 0);
  cam.yaw += 0.03 * sh * Math.sin((t - 18) * 45); cam.pitch += 0.02 * sh * Math.cos((t - 18) * 39);
  headMotion(cam, t, 0.005, 1.2);
  cam.roll += 0.05 * easeIO(seg(t, 21.9, 22.3)) * (1 - easeIO(seg(t, 23.0, 23.6)));       // you tilt your head too
  S.cam = cam; S.room = 'house';
  const ph = phoneAim(cam, catAt.clone().add(V(0, -0.06, 0)), 0.01, 0.02);
  S.props.phone = ph; S.L = hold(ph, GRIP.phoneL);
  const raised = lerp(1, 0.15, easeIO(seg(t, 19.2, 20.0)));
  const rk = racketReady(cam, raised, t);
  S.props.racket = rk; S.R = hold(rk, GRIP.racket);
  S.phoneUI = { mode: 'torchOn', t };
  S.torch = 0.6; S.beam = 0.05;
  S.light = { house: { hemi: 0.5, moon: 0.3, fridge: 2.0, fridgeIn: 0.55, pend: 0, stair: 0.22 } };
  kitchenState(t, S);
}

function prompt(t, S) {
  reveal(t, S);
  S.fx.dim = 0.45 * easeOut(seg(t, 23.0, 23.3));
}

function loop(t, S) {
  const cam = bedCam(t, true);
  const ref = bedCam(0, true);
  cam.pitch = ref.pitch; cam.yaw = ref.yaw; cam.pos.copy(ref.pos);
  headMotion(cam, t - 25, 0.004);
  S.cam = cam; S.room = 'bed';
  S.R = restR(cam);
  const ph = phoneLow(cam); S.props.phone = ph; S.L = hold(ph, GRIP.phoneL);          // same as frame 0
  S.phoneUI = { mode: 'lock', t, press: 0, notif: 0 };
  S.light = { bed: { hemi: 1.3, moon: 0.9, night: 0.55 }, phone: 0.03 };
  S.torch = 0; S.bedDoor = 0.32;
  S.fx.vignette = 0.42;
}

// ---- the picture effects ----
export function shotAt(t) {
  const sc = sceneAt(t);
  const S = { t, scene: sc, props: {}, light: {}, fridgeDoor: 1.62, bedDoor: 0.32, torch: 0, fx: { vignette: 0.45, sat: 1.06, lids: lidsAt(t), dim: 0 } };
  if (sc.id === 'bed') bed(t, S);
  else if (sc.id === 'getup') getup(t, S);
  else if (sc.id === 'down') down(t, S);
  else if (sc.id === 'reveal') reveal(t, S);
  else if (sc.id === 'prompt') prompt(t, S);
  else loop(t, S);
  if (S.cam) S.body = { pos: S.cam.pos.clone(), quat: Q(0, S.cam.yaw, 0) };
  if (sc.id === 'bed' || sc.id === 'loop') S.body.quat = Q(-0.35, S.cam.yaw, 0);
  return S;
}
export { camQ, ease, easeIn, clamp };
