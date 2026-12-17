// What you see at any moment t: where your head is and looks, where each hand is and what it holds, the
// bar, the lights, aches and blinks. Everything is a function of t only, so any frame can be drawn on its own.
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, easeIn, easeOut, bump, vnoise, hash } from './kit.js';
import { sceneAt, armAt, LIDS, REPS1, REPS3, REPS6, PULLS, CURLS, FPS, CUES } from './timeline.js';
import { ROOM_AT, BENCH, PULLBAR, BOARD, PAYOFF, GYM } from './flat.js';
import { CURL } from './hands.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BD = V(...ROOM_AT.bed), GY = V(...ROOM_AT.gym);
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
function mixT(A, B, x, arc = 0.05) {
  const p = lerpV(A.p, B.p, x).addScaledVector(V(0, 1, 0), Math.sin(Math.PI * x) * Math.min(arc, A.p.distanceTo(B.p) * 0.3));
  return { ...B, p, f: nlerp(A.f, B.f, x), b: nlerp(A.b, B.b, x), curl: A.curl.map((v, k) => lerp(v, B.curl[k], x)) };
}
function track(t, keys) {
  let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const [t0, fa] = keys[i], [t1, fb] = keys[i + 1];
  const x = easeIO(seg(t, t0, t1));
  if (x <= 0) return fa(t); if (x >= 1) return fb(t);
  return mixT(fa(t), fb(t), x);
}
const cs = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).add(cam.pos);
const csDir = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).normalize();
function headMotion(cam, t, amt = 1, speed = 1) {
  cam.yaw += 0.008 * amt * vnoise(t * 0.7 * speed + 3) + 0.003 * amt * vnoise(t * 2.3 * speed);
  cam.pitch += 0.006 * amt * vnoise(t * 0.6 * speed + 11) + 0.003 * amt * Math.sin(t * 1.7 * speed);
  return cam;
}
// a short shake (effort, a jolt)
function shake(cam, t, a, f = 31) { cam.yaw += a * vnoise(t * f + 5) * 0.6; cam.pitch += a * vnoise(t * f + 17); cam.roll += a * 0.5 * vnoise(t * f + 29); }

// ===================== the bench =====================
const RACK = () => GY.clone().add(V(0, BENCH.rackY + 0.014, BENCH.rackZ));
const TOP = () => GY.clone().add(V(0, 1.17, BENCH.pressZ));
const CHEST = () => GY.clone().add(V(0, 0.77, BENCH.pressZ + 0.04));
const GRIPX = 0.21;
// bar height along a rep: 0 = locked out, 1 = at the chest
function repDepth(t, reps, stall = 0) {
  for (const [a, b] of reps) {
    if (t < a || t > b) continue;
    const u = (t - a) / (b - a);
    if (u < 0.45) return easeIO(u / 0.45);
    let up = (u - 0.45) / 0.55;
    if (stall) up = up < 0.5 ? up * (1 - stall * 0.6) : lerp(0.5 * (1 - stall * 0.6), 1, (up - 0.5) / 0.5);  // grinding up
    return 1 - easeIO(up);
  }
  return 0;
}
// hand on the bar: fingers point up over the bar, back of the hand faces your face
function onBar(bar, side, k = 1) {
  const f = V(0, 1, 0.2).normalize(), b = V(0, 0.2, -1).normalize();
  const at = bar.clone().add(V(side * GRIPX * (1 + 0.08 * (k - 1)), 0, 0));
  return { p: at.addScaledVector(f, -0.045).addScaledVector(b, 0.024), f, b, curl: CURL.grip };
}
const benchCam = (t, amt = 1) => {
  const cam = look(GY.clone().add(V(0, 0.63, -0.36)), GY.clone().add(V(0, 1.5, 0.9)));
  headMotion(cam, t, amt);
  return cam;
};
const SG = { R: -1, L: 1 };                       // lying or hanging facing +z: your right hand is on the -x side
const shoulders = (k) => ({ R: GY.clone().add(V(-0.2 - 0.06 * (k - 1), 0.54, 0.05)), L: GY.clone().add(V(0.2 + 0.06 * (k - 1), 0.54, 0.05)) });
const LIE_POLE = (side) => V(side * 1, -0.6, 0.4);
// the arms reaching up towards the racked bar (frame 0 and the end of the loop)
function reachBar(side, x) {
  const on = onBar(RACK(), side);
  return { ...on, p: on.p.clone().add(V(side * 0.05, -0.2, 0.12).multiplyScalar(1 - x)), curl: CURL.relax.map((v, i) => lerp(v, CURL.grip[i], easeIn(x))) };
}

function benchScene(t, S, sc) {
  const k = S.arm;
  const cam = benchCam(t);
  let bar;
  if (sc.id === 'bench1') {
    const un = easeIO(seg(t, CUES.unrack, 0.95));
    const d = repDepth(t, REPS1);
    bar = lerpV(RACK(), TOP(), un).add(V(0, 0.04 * Math.sin(Math.PI * un), 0));
    bar = lerpV(bar, CHEST(), d);
    const grabbed = seg(t, 0, CUES.grab);
    for (const side of ['R', 'L']) {
      const s = SG[side];
      S[side] = t < CUES.grab ? reachBar(s, 0.55 + 0.45 * easeOut(grabbed)) : onBar(bar, s, k);
    }
    cam.pitch -= 0.06 * d;
  } else if (sc.id === 'bench3') {
    const d = repDepth(t, REPS3, 0.9);
    const wob = 0.012 * Math.sin(t * 23) * bump(t, 6.2, 6.4, 6.8, 6.85) + 0.014 * Math.sin(t * 27) * bump(t, 7.4, 7.6, 8.0, 8.1);
    bar = lerpV(TOP(), CHEST(), d).add(V(0, wob, 0));
    for (const side of ['R', 'L']) S[side] = onBar(bar.clone().add(V(0, side === 'R' ? wob * 0.8 : -wob * 0.6, 0)), SG[side], k);
    shake(cam, t, 0.006 * (bump(t, 6.1, 6.4, 6.8, 6.9) + bump(t, 7.3, 7.6, 8.0, 8.15)));
    cam.pitch -= 0.05 * d;
    const p = 0.5 + 0.5 * Math.sin(t * 7);
    S.ache = { R: [0.6 + 0.4 * p, 0.5 + 0.4 * p], L: [0.55 + 0.4 * p, 0.45 + 0.4 * p] };
  } else if (sc.id === 'bench6') {
    // one rep down; at the turn a sharp twinge in the right shoulder, the bar sags, then you rack it fast
    const tw = CUES.twinge;
    const d = t < tw ? repDepth(t, [[REPS6[0][0], tw + (tw - REPS6[0][0]) * 1.2]]) : 0;
    const down = t < tw ? lerpV(TOP(), CHEST(), d) : null;
    if (t < tw) bar = down;
    else {
      const atTw = lerpV(TOP(), CHEST(), repDepth(tw - 1e-3, [[REPS6[0][0], tw + (tw - REPS6[0][0]) * 1.2]]));
      const sag = atTw.clone().add(V(-0.05, -0.05, 0));
      const x = easeOut(seg(t, tw, tw + 0.08)), r = easeIO(seg(t, tw + 0.08, CUES.rackSlam));
      bar = lerpV(atTw, sag, x).lerp(RACK(), r);
      bar.y += 0.03 * Math.sin(Math.PI * r);
    }
    for (const side of ['R', 'L']) S[side] = onBar(bar, SG[side], k);
    // after racking, the right hand lets go and drops (it hurts)
    if (t > CUES.rackSlam + 0.1) S.R = mixT(onBar(RACK(), -1, k), { p: GY.clone().add(V(-0.32, 0.62, 0.38)), f: V(0.2, 0.2, 1).normalize(), b: V(0, 1, 0), curl: CURL.limp }, easeIO(seg(t, CUES.rackSlam + 0.1, CUES.rackSlam + 0.5)));
    const j = Math.exp(-Math.max(0, t - tw) * 7) * (t > tw ? 1 : 0);
    shake(cam, t, 0.03 * j, 40);
    cam.roll += 0.06 * j;
    S.ache = { R: [clamp(t > tw ? 1.6 * Math.exp(-(t - tw) * 1.2) + 0.6 : 0.3), 0.35], L: [0.3, 0.3] };
    S.ouchAt = 'R0';
  } else if (sc.id === 'reset') {
    // you lie back down; the huge arms come up to the bar (loops to frame 0)
    const x = easeIO(seg(t, CUES.lieBack, 26));
    const settle = 1 - easeOut(seg(t, CUES.lieBack, CUES.lieBack + 0.5));
    cam.pitch -= 0.25 * settle; cam.pos.y += 0.06 * settle;
    bar = RACK();
    for (const side of ['R', 'L']) S[side] = reachBar(SG[side], 0.55 * x);
  }
  S.cam = cam; S.room = 'gym';
  S.props.barbell = { pos: bar, quat: new THREE.Quaternion() };
  S.lying = true;
  S.plates = sc.plates ?? 2;
  const sh = shoulders(k);
  for (const side of ['R', 'L']) if (S[side] && !S[side].hide) { S[side].sh = sh[side]; S[side].pole = LIE_POLE(SG[side]); }
  S.light = { gym: { hemi: 0.95, sun: 2.0, fill: 0.55, spot: 0 } };
}

// ===================== pull-ups =====================
function pullScene(t, S) {
  const P = PULLBAR, k = S.arm;
  let up = 0;
  for (const [a, b] of PULLS) if (t >= a && t <= b) up = Math.sin(Math.PI * easeIO((t - a) / (b - a)));
  const eye = GY.clone().add(V(P.x, P.y - 0.64 + 0.52 * up, P.z - 0.36));
  const cam = look(eye, eye.clone().add(V(0, lerp(1.05, 0.3, up), 1)));
  headMotion(cam, t, 1.5, 1.6);
  S.cam = cam; S.room = 'gym';
  const bar = GY.clone().add(V(P.x, P.y, P.z));
  const f = V(0, 1, 0.25).normalize(), b = V(0, 0.25, -1).normalize();
  for (const side of ['R', 'L']) {
    const s = SG[side];
    const at = bar.clone().add(V(s * 0.22, 0, 0));
    S[side] = { p: at.addScaledVector(f, -0.045).addScaledVector(b, 0.024), f, b, curl: CURL.grip };
    S[side].sh = eye.clone().add(V(s * (0.2 + 0.06 * (k - 1)), -0.25, 0.02));
    S[side].pole = V(s, -0.8, -0.1);
  }
  S.body = { pos: eye, quat: Q(0, cam.yaw, 0) };
  S.light = { gym: { hemi: 0.95, sun: 2.0, fill: 0.55, spot: 0 } };
  S.squat = 0.5 - 0.5 * Math.cos((t - 2.3) * 2 * Math.PI / 1.3);
}

// ===================== curls (looking down at your right arm) =====================
function curlScene(t, S) {
  const k = S.arm;
  const eye = GY.clone().add(V(-2.85, 1.66, -0.55));
  const bq = Q(0, Math.PI / 2, 0);                       // facing the dumbbell rack (-x)
  const B = (x, y, z) => V(x, y, z).applyQuaternion(bq);
  const cam = look(eye, eye.clone().add(B(0.3, -1.3, -0.75)));
  headMotion(cam, t, 0.8);
  S.cam = cam; S.room = 'gym';
  let a = 0;
  for (const [s, e] of CURLS) if (t >= s && t <= e) a = Math.sin(Math.PI * easeIO((t - s) / (e - s)));
  const sh = eye.clone().add(B(0.2 + 0.06 * (k - 1), -0.32, 0.06));
  const elbow = sh.clone().add(B(0.02, -0.3, -0.02));
  const ang = lerp(0.45, 2.05, a);                      // forearm angle from straight down, swinging forward and up
  const fdir = B(0, -Math.cos(ang), -Math.sin(ang)).normalize();
  const side = B(1, 0, 0);
  const bdir = new THREE.Vector3().crossVectors(side, fdir).normalize();     // back of the hand faces down at the bottom
  const p = elbow.clone().addScaledVector(fdir, 0.39);
  S.R = { p, f: fdir, b: bdir.negate(), curl: CURL.grip, sh, pole: B(0.3, -0.4, 1) };
  S.L = { hide: true };
  S.props.dumbbell = { hand: 'R', off: [0, 0.0, -0.028], rot: [0, 0, 0] };
  S.light = { gym: { hemi: 0.95, sun: 2.0, fill: 0.55, spot: 0 } };
  S.squat = 0.5 - 0.5 * Math.cos((t - 2.3) * 2 * Math.PI / 1.3);
}

// ===================== month 3: awake at night =====================
function bedScene(t, S) {
  const cam = look(BD.clone().add(V(-0.56, 1.0, -1.62)), BD.clone().add(V(-0.42, 1.1, 0.6)));
  cam.pitch += 0.25;
  headMotion(cam, t, 1.2, 0.6);
  S.cam = cam; S.room = 'bed';
  const ph = { pos: cs(cam, 0.05, 0.0, -0.33), quat: camQ(cam).multiply(Q(-0.1, -0.12, 0.05)) };
  S.props.phone = ph;
  const g = { p: V(0.045, -0.06, -0.028), f: V(-0.75, 0.66, 0), b: V(0.1, 0, -1), curl: [0.55, 0.6, 0.65, 0.7, 0.2] };
  S.R = { p: ph.pos.clone().add(g.p.clone().applyQuaternion(ph.quat)), f: g.f.clone().normalize().applyQuaternion(ph.quat), b: g.b.clone().normalize().applyQuaternion(ph.quat), curl: g.curl };
  S.L = { p: cs(cam, -0.2, -0.42, -0.36), f: csDir(cam, 0.3, 0.4, -1), b: csDir(cam, -0.3, 1, 0.3), curl: CURL.relax };
  S.body = { pos: cam.pos.clone(), quat: Q(-0.5, cam.yaw, 0) };
  S.phoneUI = { time: '3:12', t };
  const p = 0.5 + 0.5 * Math.sin(t * 6);
  S.ache = { R: [0.5 + 0.4 * p, 0.45 + 0.4 * p], L: [0.5 + 0.4 * p, 0.45 + 0.35 * p] };
  S.light = { bed: { hemi: 0.55, hemiSky: '#a6b2e0', hemiGround: '#4a3f55', moon: 0.42, lamp: 0, fill: 0 }, phone: 0.03 };
}

// ===================== month 6: the bench graph on the whiteboard =====================
export const GRAPH = [50, 60, 65, 67, 64, 55];                 // kg per month (made up; shape is the point)
export const boardUV = (m, kg) => [0.17 + (m - 1) * 0.142, 0.84 - (kg - 40) / 35 * 0.66];
const boardW = (u, v) => GY.clone().add(V(BOARD.x - BOARD.w / 2 + u * BOARD.w, BOARD.y + BOARD.h / 2 - v * BOARD.h, GYM.Z0 + 0.06));
function boardScene(t, S) {
  const step = easeIO(seg(t, 12.15, 12.6)), back = easeIO(seg(t, 14.0, 14.6));
  const far = GY.clone().add(V(BOARD.x, 1.62, GYM.Z0 + 1.75)), near = GY.clone().add(V(BOARD.x + 0.2, 1.64, GYM.Z0 + 0.95));
  const pos = lerpV(lerpV(far, near, step), far.clone().add(V(0, 0, -0.1)), back);
  const cam = look(pos, lerpV(GY.clone().add(V(BOARD.x, BOARD.y - 0.02, GYM.Z0)), GY.clone().add(V(BOARD.x + 0.18, BOARD.y - 0.06, GYM.Z0)), step * (1 - back)));
  headMotion(cam, t, 0.8);
  cam.pitch -= 0.03 * bump(t, 13.6, 13.8, 14.3, 14.6);
  S.cam = cam; S.room = 'gym';
  // the marker draws month 5 -> month 6 (down, in red), then circles the last point
  const draw = seg(t, 12.7, CUES.pointDown);
  const circ = seg(t, CUES.pointDown + 0.05, CUES.pointDown + 0.4);
  S.graph = { draw, circ };
  const [u5, v5] = boardUV(5, GRAPH[4]), [u6, v6] = boardUV(6, GRAPH[5]);
  let u = lerp(u5, u6, easeIO(draw)), v = lerp(v5, v6, easeIO(draw));
  if (circ > 0) { const a = circ * Math.PI * 2; u = u6 + 0.04 * Math.sin(a); v = v6 - 0.055 * Math.cos(a) + 0.055; }
  const tip = boardW(u, v);
  const lift = 1 - bump(t, 12.6, 12.7, 13.95, 14.05);
  const tipAt = tip.clone().add(V(0, 0, 0.012 + 0.06 * lift));
  // pen in the right hand, held like a pen: tip forward into the board
  const pq = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(-0.15, -0.2, -1).normalize());
  const pen = { pos: tipAt.clone().addScaledVector(V(0, 1, 0).applyQuaternion(pq), -0.062), quat: pq };
  S.props.marker = pen;
  const f = V(-0.25, 0.1, -1).normalize(), b = V(0.25, 1, 0.1).normalize();
  const draws = t > 12.55 && t < 14.15;
  const rest = { p: cs(cam, 0.24, -0.6, -0.15), f: csDir(cam, 0, 0.2, -1), b: csDir(cam, 0.4, 1, 0), curl: CURL.fist };
  const penHold = { p: tipAt.clone().add(V(0.035, -0.03, 0.105)), f, b, curl: CURL.pinch };
  S.R = track(t, [[12.0, () => rest], [12.25, () => rest], [12.6, () => penHold], [14.1, () => penHold], [14.5, () => rest], [15, () => rest]]);
  if (!draws) S.props.marker = { hand: 'R', off: [0, 0.03, -0.02], rot: [-1.2, 0, 0] };
  S.L = { hide: true };
  S.light = { gym: { hemi: 0.95, sun: 2.0, fill: 0.55, spot: 0 } };
  S.ache = { R: [0.35 + 0.15 * Math.sin(t * 6), 0.2], L: [0, 0] };
}

// ===================== day 365: the payoff =====================
function payoffScene(t, S) {
  const k = S.arm, eye = GY.clone().add(V(...PAYOFF.cam));
  const bodyYaw = Math.PI;                                      // facing +z (the front wall)
  const bq = Q(0, bodyYaw, 0), B = (x, y, z) => V(x, y, z).applyQuaternion(bq);
  // where you look: the right biceps, then DOWN, then the wall with your shadow
  const lookArm = eye.clone().add(B(0.8, 0.02, -0.28));
  const lookDown = eye.clone().add(B(0.02, -1.72, 0.05));
  const lookWall = GY.clone().add(V(PAYOFF.cam[0] + 0.05, 1.32, PAYOFF.wallZ));
  const toDown = easeIO(seg(t, 16.1, 16.5)), toWall = easeIO(seg(t, 18.05, 18.55));
  let at = lerpV(lerpV(lookArm, lookDown, toDown), lookWall, toWall);
  const lean = 0.44 * toDown * (1 - toWall);
  const pos = eye.clone().add(B(0.03 * toDown * (1 - toWall), -0.12 * toDown * (1 - toWall), -lean));
  const cam = look(pos, at);
  headMotion(cam, t, 0.7);
  shake(cam, t, 0.004 * bump(t, CUES.flex, CUES.flex + 0.05, 15.4, 15.6));
  S.cam = cam; S.room = 'gym';
  S.body = { pos: eye.clone(), quat: bq };
  S.me = { pos: eye.clone().add(B(0, 0, 0.02)), yaw: bodyYaw, wobble: bump(t, 16.6, 16.8, 17.7, 18.0) };
  S.sleeve = false;
  // arms: double-biceps flex (pumping), then hanging while you look down, then flexing for the shadow
  const flexAmt = 1 - bump(t, 16.0, 16.35, 18.0, 18.4);
  const pump = 0.5 + 0.5 * Math.sin((t - 15) * 7.5);
  const shW = 0.2 + 0.06 * (k - 1) + 0.12;
  for (const side of ['R', 'L']) {
    const s = side === 'R' ? 1 : -1;
    const sh = eye.clone().add(B(s * shW, -0.3, 0.02));
    const elbow = sh.clone().add(B(s * 0.29, 0.03 + 0.03 * pump, -0.1));
    const flex = { p: elbow.clone().add(B(-s * 0.07 * (1 + 0.5 * pump), 0.37, 0.03)), f: B(-s * 0.3, 1, 0).normalize(), b: B(s, 0.3, -0.25).normalize(), curl: CURL.fist };
    const hang = { p: sh.clone().add(B(s * 0.1, -0.62, -0.08)), f: B(0, -1, -0.05).normalize(), b: B(s, 0, 0).normalize(), curl: CURL.relax };
    S[side] = mixT(hang, flex, flexAmt, 0.02);
    S[side].sh = sh; S[side].pole = flexAmt > 0.5 ? B(s, -0.15, -0.1) : B(s, -0.5, 0.4);
  }
  S.light = { gym: { hemi: 0.85, sun: 0.9, fill: 0.5, spot: 5.5 } };
  S.dimEnd = ease(seg(t, 20.4, 20.7));
  const zoom = easeOut(seg(t, 16.45, 16.75)) * (1 - easeIO(seg(t, 18.0, 18.4)));
  S.fov = lerp(82, 68, zoom);
}

// ---- how the picture looks ----
function look2(t, sc) {
  return {
    vignette: sc.id === 'bed' ? 0.65 : sc.id === 'payoff' ? 0.45 : 0.3,
    sat: sc.id === 'bed' ? 0.85 : 1.08,
    lids: lidsAt(t),
  };
}

export function shotAt(t) {
  const sc = sceneAt(t);
  const S = { t, scene: sc, props: {}, light: {}, arm: armAt(t), squat: 0.6 };
  if (sc.id.startsWith('bench') || sc.id === 'reset') benchScene(t, S, sc);
  else if (sc.id === 'pull') pullScene(t, S);
  else if (sc.id === 'curl') curlScene(t, S);
  else if (sc.id === 'bed') bedScene(t, S);
  else if (sc.id === 'board') boardScene(t, S);
  else if (sc.id === 'payoff') payoffScene(t, S);
  if (S.cam && !S.body) S.body = { pos: S.cam.pos.clone(), quat: camQ(S.cam) };
  if (!S.graph) S.graph = { draw: 1, circ: 1 };
  S.fx = look2(t, sc);
  return S;
}
export { camQ };
