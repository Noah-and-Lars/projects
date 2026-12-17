// What you see at any moment t: where your head is and looks, your hands and the phone, what the monster
// is doing, the lights, the fog, the little phone screen and the reflection in it.
// Everything is a function of t only, so any frame can be drawn on its own.
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, easeIn, easeOut, bump, vnoise, hash } from './kit.js';
import { sceneAt, PHONE, MONSTER, HOUSE_NO, FPS, JUMP } from './timeline.js';
import { FARM_AT, TABLE, PHONE_BASE, DOOR, YARD_LIGHT, K } from './house.js';
import { CURL, HS } from './hands.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FA = V(...FARM_AT);
const Q = (x, y, z, order = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
const lerpV = (a, b, x) => a.clone().lerp(b, x);
const nlerp = (a, b, x) => a.clone().lerp(b, x).normalize();

function look(pos, at, roll = 0) {
  const d = at.clone().sub(pos);
  return { pos: pos.clone(), yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), roll };
}
export const camQ = (c) => Q(c.pitch, c.yaw, c.roll);
const cs = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).add(cam.pos);
const csDir = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).normalize();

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
// the hand holding the phone: palm behind the lower half, thumb on the front
const GRIP = { p: V(0.012, 0.1, -0.045), f: V(-0.35, 1, 0), b: V(0.15, 0, -1), curl: CURL.phone };
const hold = (pose, g = GRIP) => ({ p: pose.pos.clone().add(g.p.clone().applyQuaternion(pose.quat)), f: g.f.clone().normalize().applyQuaternion(pose.quat), b: g.b.clone().normalize().applyQuaternion(pose.quat), curl: g.curl });
// palms resting on the table either side of your plate
const onTable = (s, tense = 0) => ({ p: V(s * 0.25, TABLE.y + 0.035, -0.02 + (s > 0 ? 0.02 : 0)), f: V(s * -0.15, -0.05, -1).normalize(), b: V(0, 1, 0), curl: tense ? CURL.tense : CURL.table });
const hideHand = () => ({ hide: true, p: V(), f: V(0, 1, 0), b: V(0, 0, 1), curl: CURL.relax });

// natural head motion: breathing, small drifts; more when afraid
function headMotion(cam, t, fear, speed = 1) {
  const a = 0.006 + 0.014 * fear;
  cam.yaw += a * vnoise(t * 0.7 * speed + 3) + 0.003 * vnoise(t * 2.3 * speed);
  cam.pitch += a * 0.7 * vnoise(t * 0.6 * speed + 11) + 0.003 * Math.sin(t * 1.5 * speed);
  cam.pos.y += 0.005 * Math.sin(t * 1.4 * speed);
  // a fine tremble when scared
  if (fear > 0.5) { cam.yaw += 0.0015 * (fear - 0.5) * Math.sin(t * 37); cam.pitch += 0.0015 * (fear - 0.5) * Math.sin(t * 41 + 1); }
  return cam;
}

// ---------------- the monster's poses ----------------
const FINGERS_FULL = [1, 1], FINGERS_SHORT = [0.42, 0];
function monsterShadow(t) {
  // on the porch outside the window, side-on to the yard light, stooped, eating
  const turn = 0.22 * ease(seg(t, 10.5, 11.6)) - 0.1 * ease(seg(t, 14.9, 15.8));
  const jaw = Math.max(ease(seg(t, MONSTER.jawOpen[0], MONSTER.jawOpen[1])) * (1 - ease(seg(t, MONSTER.bite[0], MONSTER.bite[0] + 0.5))),
    0.22 * bump(t, 12.9, 13.05, 13.15, 13.35) + 0.18 * bump(t, 13.35, 13.5, 13.6, 13.8));
  const P = { cardAt: V(-1.115, 1.98, 2.9), pos: V(-0.4, 0, 2.9), rotY: -Math.PI / 2, stoop: 0.3, neck: 0.25, turn: 0, nod: -0.55 + 0.1 * ease(seg(t, 11.0, 12.0)) - 0.06 * bump(t, 12.4, 12.9, 13.6, 14.0) + 0.5 * turn, tilt: 0, jaw, knee: 0.12 };   // head held level, so its profile reads
  // the arm: from hanging, up to the mouth, in, a long hold while it bites, then out (shorter)
  const up = easeIO(seg(t, MONSTER.handUp[0], MONSTER.handUp[1]));
  const inn = easeIO(seg(t, 12.0, 12.35));
  const out = easeIO(seg(t, MONSTER.handOut[0], MONSTER.handOut[1]));
  const down = easeIO(seg(t, 15.3, 15.95));
  const short = t >= MONSTER.handOut[0] + 0.1;
  const armR = up > 0 ? {
    // the wrist is placed relative to the mouth (worked out after the body is posed)
    wrist: (mouth) => {
      const near = mouth.clone().add(V(-0.5, -0.2, 0)), deep = mouth.clone().add(V(-0.28, -0.02, 0)), after = mouth.clone().add(V(-0.36, -0.03, 0));
      let w = lerpV(near, deep, inn);
      if (t >= MONSTER.handOut[0]) w = lerpV(deep, after, out);
      const rest = mouth.clone().add(V(0.25, -1.3, -0.12));
      return lerpV(rest, w, up).lerp(rest, down);
    },
    pole: V(0.2, -1, -0.1), fdir: nlerp(V(0, -1, 0), V(1, 0.18, 0), Math.min(up, 1 - down)), curl: lerp(0.15, short ? 0.05 : 0.12, up), fingers: short ? FINGERS_SHORT : FINGERS_FULL,
  } : {};
  return { P: { ...P, arms: { R: armR } } };
}
function monsterPeep(t) {
  // first: far off to one side, tilted, mostly out of the light (one socket, one pinprick) ... gone ... then
  // back much closer, off-centre the other way, tilted, creeping slowly forward
  const cxD = (DOOR.x0 + DOOR.x1) / 2;
  if (t < MONSTER.peepGone[1]) return { cardAt: V(cxD - 0.26, DOOR.peepY + 0.1, K.Z1 + 0.8), pos: V(1, 0, 4), rotY: Math.PI + 0.25, stoop: 0.4, neck: 0.1, turn: 0.1, tilt: 0.38, nod: -0.4, jaw: 0, knee: 0.2 };
  const c = easeOut(seg(t, MONSTER.peepGone[1], 21.0));
  // (kept near the middle of the lens, or its rim cuts the face off)
  return { cardAt: V(cxD + 0.02 - 0.01 * c, DOOR.peepY - 0.015, K.Z1 + lerp(0.68, 0.5, c)), pos: V(1.25, 0, 3.5), rotY: Math.PI - 0.12, stoop: 0.5, neck: 0.12, turn: -0.1, tilt: -0.2 - 0.05 * c, nod: -0.62, jaw: 0, knee: 0.2 };
}

// ===================== the scenes =====================
function farmShot(t, S) {
  const p = easeOut(seg(t, 0, 2.1));
  const pos = lerpV(FA.clone().add(V(2.4, 1.9, 27)), FA.clone().add(V(-0.6, 1.5, 13.2)), p);
  const cam = look(pos, FA.clone().add(V(-2.2, lerp(2.4, 1.4, p), 3.5)));
  headMotion(cam, t, 0.2);
  S.cam = cam; S.room = 'farm'; S.fog = { col: '#56606c', d: 0.05 };
  S.light = { farm: { hemi: 0.55, moon: 0.35, win: 1.2 } };
}

const SEAT = V(0.03, 1.21, 0.5);
function seatCam(t, at, fear) {
  const cam = look(SEAT.clone(), at);
  return headMotion(cam, t, fear);
}
function dinner(t, S) {
  const at = lerpV(V(-0.1, 0.88, -2.2), V(-0.2, 0.92, -2.2), seg(t, 2, 6));
  S.cam = seatCam(t, at, 0.2); S.room = 'kitchen';
  S.R = onTable(1); S.L = onTable(-1);
  // for rewatches: the pinpricks and the smile, faint, high in the dark corner (the face only, no body)
  S.monster = { cardOnly: true, cardAt: V(-0.98, 2.02, -2.05), pos: V(-1, 0, -2), rotY: 0.15, stoop: 0, neck: 0, turn: 0, tilt: -0.12, nod: 0, jaw: 0 };
  S.face = { k: 0.8, skin: 0.1, amb: 0.02, open: 0.25, smile: 0.9, vhs: 0, seed: Math.floor(t * 6) };       // two staring eyes, the rest barely there
  S.phonePose = baseCradle();
  S.lcd = { lit: 0, lines: null };
  kitchenLight(S, t, 0);
}
function baseCradle() {
  return { pos: V(PHONE_BASE[0], PHONE_BASE[1] + 0.032, PHONE_BASE[2] + 0.02), quat: Q(-Math.PI / 2, 0, 0, 'XYZ').premultiply(Q(0, 0.12, 0)) };
}
function call(t, S) {
  // the phone rings; glance down at it, pick it up, put it to your ear, look back up
  const glance = bump(t, 6.1, 6.45, 7.05, 7.55);
  const at = lerpV(V(-0.2, 0.92, -2.2), V(PHONE_BASE[0] + 0.05, PHONE_BASE[1], PHONE_BASE[2] - 0.1), easeIO(glance));
  at.lerp(V(-0.5, 1.05, -2.2), easeIO(seg(t, 7.55, 9.5)) * 0.6);
  const cam = seatCam(t, at, 0.3 + 0.3 * seg(t, 8, 10));
  S.cam = cam; S.room = 'kitchen';
  const ring = t >= PHONE.ring1[0] && t < PHONE.ring1[1];
  // the phone: in the cradle, then in the hand, then up at your ear (out of view)
  const cradle = baseCradle();
  const lifted = { pos: cs(cam, 0.16, -0.16, -0.42), quat: camQ(cam).multiply(Q(0.35, -0.25, 0.15)) };
  const ear = { pos: cs(cam, 0.24, 0.0, 0.05), quat: camQ(cam).multiply(Q(0, -1.3, 0)) };
  let ph;
  if (t < PHONE.pick) ph = cradle;
  else if (t < 7.0) { const x = easeIO(seg(t, PHONE.pick, 7.0)); ph = { pos: lerpV(cradle.pos, lifted.pos, x).add(V(0, 0.06 * Math.sin(Math.PI * x), 0)), quat: cradle.quat.clone().slerp(lifted.quat, x) }; }
  else { const x = easeIO(seg(t, 7.0, PHONE.ear)); ph = { pos: lerpV(lifted.pos, ear.pos, x), quat: lifted.quat.clone().slerp(ear.quat, x) }; }
  S.phonePose = ph;
  const reach = { ...hold(cradle), p: hold(cradle).p.add(V(0.02, 0.08, 0.06)), curl: CURL.relax };
  S.R = t < 6.2 ? onTable(1) : t < PHONE.pick ? mixT(onTable(1), reach, easeIO(seg(t, 6.2, PHONE.pick))) : hold(ph);
  if (t >= PHONE.ear) S.R = hideHand();
  S.L = onTable(-1, t > 8);
  S.lcd = { lit: t >= PHONE.ring1[0] ? (ring ? 0.85 + 0.15 * Math.sin(t * 12) : 0.8) : 0, ring, t, lines: t >= PHONE.ring1[0] ? (ring ? ['CALL FROM', 'MOM'] : ['MOM', `00:0${Math.max(0, Math.floor(t - PHONE.pick))}`]) : null };
  kitchenLight(S, t, 0);
}
function shadow(t, S) {
  // the porch light comes on behind you; the shadow on the wall. Lean in a little.
  const lean = easeIO(seg(t, 10.4, 15.5));
  const at = lerpV(V(-0.55, 1.12, -2.2), V(-0.85, 1.35, -2.2), easeIO(seg(t, 10.2, 11.4))).lerp(V(-1.0, 1.35, -2.2), easeIO(seg(t, 13.8, 14.8)));
  const cam = look(SEAT.clone().add(V(-0.03, 0.02, -0.06).multiplyScalar(lean)), at);
  headMotion(cam, t, 0.6 + 0.4 * seg(t, 12, 13));
  S.cam = cam; S.fov = lerp(72, 62, easeIO(seg(t, 10.3, 15.5))); S.room = 'kitchen';
  S.R = hideHand(); S.L = onTable(-1, 1);
  S.phonePose = null;
  const m = monsterShadow(t);
  S.monster = m.P; S.face = { smile: 0, k: 0 };
  kitchenLight(S, t, 1);
}
function peep(t, S) {
  // through the peephole: a fish-eye circle, the porch, the face
  const cam = look(V((DOOR.x0 + DOOR.x1) / 2, DOOR.peepY, K.Z1 + 0.06), V((DOOR.x0 + DOOR.x1) / 2, DOOR.peepY - 0.02, 6));
  headMotion(cam, t, 0.9, 0.6);
  S.cam = cam; S.fov = 100; S.room = 'kitchen'; S.peep = true;
  S.R = hideHand(); S.L = hideHand(); S.phonePose = null;
  S.monster = monsterPeep(t);
  const st = easeIO(seg(t, MONSTER.smile[0], MONSTER.smile[1])) * (1 - easeIO(seg(t, MONSTER.smileClose[0], MONSTER.smileClose[1])));
  const first = t < MONSTER.peepGone[1];
  const vis = first ? 1 - easeIO(seg(t, MONSTER.peepGone[0], MONSTER.peepGone[1])) : easeIO(seg(t, MONSTER.peepGone[1] + 0.1, MONSTER.peepGone[1] + 0.6));
  // (the first glimpse is far off and side-lit: one eye and a cheek; the second is close)
  S.face = first ? { smile: 0.5, open: 0.3, k: 1.0 * vis, skin: 0.75, amb: 0, yaw: 0.45, light: [-0.9, 0.35, 0.4], seed: Math.floor(t * 10) }
    : { smile: 0.35 + 0.65 * st, open: 0.3 + 0.55 * st, k: 1.0 * vis, seed: Math.floor(t * 10) };       // the approved look, as is
  S.mono = true;
  S.fog = { col: '#000000', d: 0.42 };
  S.light = { kitchen: { hemi: 0.02, candle: 0, yard: 0.5, porch: 0.35, radio: 0, phone: 0 } };
  S.glitch = bump(t, 19.85, 19.88, 20.0, 20.05);
}
function back(t, S) {
  // backing away from the door into the dark kitchen, then looking down at the phone in your hand
  const p = easeOut(seg(t, 21.0, 23.6));
  const dx = (DOOR.x0 + DOOR.x1) / 2;
  const pos = lerpV(V(dx, 1.58, K.Z1 - 0.3), V(dx - 0.2, 1.55, 0.95), p);
  const down = easeIO(seg(t, 24.0, 24.8));
  const at = lerpV(V(dx, 1.45, K.Z1), V(dx - 0.05, 0.9, 1.6), down);
  const cam = look(pos, at);
  headMotion(cam, t, 0.95);
  S.cam = cam; S.room = 'kitchen';
  const ph = { pos: cs(cam, 0.05, lerp(-0.34, -0.2, down), lerp(-0.4, -0.36, down)), quat: camQ(cam).multiply(Q(lerp(-0.25, 0.25, down), -0.15, 0.1)) };
  S.phonePose = ph; S.R = hold(ph); S.L = hideHand();
  const ring = t >= PHONE.ring2[0];
  S.lcd = { lit: ring ? 0.85 + 0.15 * Math.sin(t * 12) : 0.0, ring, t, lines: ring ? ['CALL FROM', 'HOME'] : ['', ''] };
  kitchenLight(S, t, 2);
}
function reflect(t, S) {
  // answer: the screen lights up (dimly); zoom in on the dark window; a face behind your shoulder.
  // On "I'm already inside" the face jumps to fill the screen for half a second (frame.js), then black.
  const dx = (DOOR.x0 + DOOR.x1) / 2;
  const pos = V(dx - 0.2, 1.55, 0.95);
  const cam0 = look(pos, pos.clone().add(V(-0.04, -0.32, 1)));
  const scr = cs(cam0, 0.0, -0.02, -0.4);                     // the phone raised in front of your eyes, a little low
  const cam = look(pos, scr);
  headMotion(cam, t, 1);
  const push = easeIO(seg(t, 25.3, 26.7));
  S.cam = cam; S.room = 'kitchen'; S.fov = lerp(64, 34, push);
  // the phone faces your eyes, held upright
  const n = pos.clone().sub(scr).normalize();
  const upv = V(0, 1, 0).addScaledVector(n, -n.y).normalize();
  const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(upv, n), upv, n));
  const ph = { pos: scr.clone().addScaledVector(upv, -0.215).addScaledVector(n, -0.026), quat };
  S.phonePose = ph; S.R = hold(ph); S.L = hideHand();
  S.thumbPress = bump(t, 25.05, 25.15, 25.25, 25.4);
  const lit = easeOut(seg(t, PHONE.lit, PHONE.lit + 0.45));
  S.lcd = { lit: 0.25 + 0.35 * lit, ring: false, t, lines: ['HOME', HOUSE_NO] };
  // the reflection: your hood (no face: a black opening) and, half hidden behind your right shoulder, the face
  S.self = { pos: pos.clone().add(V(0, -0.02, 0)), quat: Q(0, cam.yaw, 0) };
  const back = V(0, 0, 1).applyQuaternion(Q(0, cam.yaw, 0)), side = V(1, 0, 0).applyQuaternion(Q(0, cam.yaw, 0));   // behind you, to your right
  const creep = easeIO(seg(t, 25.6, 27.2));
  const face = pos.clone().addScaledVector(back, 0.42).addScaledVector(side, lerp(0.5, 0.44, creep)).add(V(0, 0.06, 0));   // only a sliver shows past your hood   // half hidden behind your hood
  S.monster = { cardAt: face, pos: face.clone(), rotY: cam.yaw + Math.PI + 0.25, stoop: 0.2, neck: 0.1, turn: 0.05, tilt: -0.12, nod: 0.15, jaw: 0, knee: 0.05 };
  S.face = { smile: 0.7, open: 0.6, k: 0.95, amb: 0.04, light: [-0.4, -0.75, 0.55], seed: Math.floor(t * 10) };      // lit from below by the phone
  S.refl = { k: 1.0 * easeIO(seg(t, 25.5, 26.5)) };          // fades in over a second
  S.light = { kitchen: { hemi: 0.12, candle: 0.22, yard: 0, porch: 0, radio: 0.25, phone: 0.05 * lit, spill: 2.2 * (1 - easeIO(seg(t, 25.0, 25.6))) } };
  S.flame = true;
  S.fog = { col: '#000000', d: 0.25 };
  S.jump = t >= JUMP[0] && t < JUMP[1] ? (t - JUMP[0]) / (JUMP[1] - JUMP[0]) : -1;
}

// the kitchen's light by phase: 0 candle only; 1 porch light on; 2 after the peephole (candle out, radio on)
function kitchenLight(S, t, phase) {
  const flick = 1 + 0.06 * vnoise(t * 7) + 0.03 * vnoise(t * 19);
  const yard = phase === 1 ? easeIO(seg(t, 10.15, 10.65)) : phase === 2 ? 0.25 : 0;
  const radio = phase === 2 ? easeOut(seg(t, 21.25, 21.6)) : 0;
  // cold blue-grey night in the room; the candle is the only warm light (it stays lit all the way through)
  S.light = { kitchen: { hemi: phase === 2 ? 0.8 : 0.2, candle: 0.3 * flick, yard: 2.4 * yard, porch: 0, radio: 0.35 * radio, phone: (S.lcd?.lit ?? 0) * 0.12, spill: phase === 2 ? 2.2 : 0 } };
  S.flame = true;
  S.fog = { col: '#050506', d: 0.05 };
}

// ===================== TEST: "down the hall" (one continuous shot, no cuts) =====================
// You sit at the table. The door in the far wall stands open on a dark hall. As cold light creeps in from the
// side, the tall thin figure is already standing there: stooped under the ceiling, lit only in bands (the rest
// of it lost in the dark), its long fingers hanging by its knees, its face on you. Then its neck snaps over.
export const HALL_TEST = { len: 13, lightIn: [2.2, 5.2], snap1: 9.5, snap2: 11.3 };
export function hallShot(t) {
  const H = HALL_TEST;
  const S = { t, scene: { id: 'hall' }, monster: null, face: null, phonePose: null, self: null, refl: null, fov: 72, glitch: 0, hall: true, room: 'kitchen' };
  // the camera hardly moves: you are frozen in your chair; a very slow lean and stare (no glances, no cuts)
  const push = easeIO(seg(t, 1.5, 10.5));
  const cam = look(SEAT.clone().add(V(0, 0.01, -0.05).multiplyScalar(push)), lerpV(V(0.02, 1.0, -2.2), V(0.12, 1.42, -5.0), easeIO(seg(t, 0.3, 4.5))));
  cam.yaw += 0.0025 * vnoise(t * 0.5 + 3); cam.pitch += 0.002 * vnoise(t * 0.45 + 11) + 0.0015 * Math.sin(t * 1.3);
  // a flinch when the neck goes
  for (const ts of [H.snap1, H.snap2]) if (t >= ts) { const u = t - ts; cam.pitch += 0.012 * Math.exp(-u * 7) * Math.sin(u * 26); cam.pos.z += 0.012 * (1 - Math.exp(-u * 9)) * Math.exp(-u * 1.2); }
  S.cam = cam; S.fov = lerp(72, 28, push);
  S.R = onTable(1, 1); S.L = onTable(-1, 1);
  S.phonePose = baseCradle(); S.lcd = { lit: 0, lines: null };
  // the light in the hall
  const lit = easeIO(seg(t, H.lightIn[0], H.lightIn[1])) * (1 + 0.05 * vnoise(t * 5));
  const flick = 1 + 0.06 * vnoise(t * 7) + 0.03 * vnoise(t * 19);
  S.light = { kitchen: { hemi: 0.07, candle: 0.3 * flick, yard: 0, porch: 0, radio: 0, phone: 0, spill: 0, hall: 3.0 * lit } };
  S.flame = true; S.fog = { col: '#030305', d: 0.045 };
  // the figure
  const s1 = t >= H.snap1 ? 1 - Math.exp(-(t - H.snap1) * 38) + 0.22 * Math.exp(-(t - H.snap1) * 9) * Math.sin((t - H.snap1) * 34) : 0;      // snaps over, rings
  const s2 = t >= H.snap2 ? 1 - Math.exp(-(t - H.snap2) * 38) + 0.18 * Math.exp(-(t - H.snap2) * 9) * Math.sin((t - H.snap2) * 30) : 0;
  const sway = 0.012 * Math.sin(t * 0.6);
  const twitch = bump(t, H.snap1, H.snap1 + 0.06, H.snap1 + 0.2, H.snap1 + 0.7) + bump(t, H.snap2 + 0.15, H.snap2 + 0.22, H.snap2 + 0.5, H.snap2 + 1.2);
  S.monster = {
    pale: true, hideHead: true,
    // (placed by its face: the head has to clear the hall ceiling, so it crouches into the floor's dark)
    cardAt: V(0.14 + sway, 1.86, -4.7), pos: V(0.14, 0, -5.0), rotY: 0.06, stoop: 0.42 + 0.03 * s2, neck: 0.35, knee: 0.55,
    // the snap: the NECK bends over sideways from the shoulders (first sharply, then further), the head hanging
    // off it towards the shoulder at a wrong angle, still facing you
    turn: 0.04 + 0.06 * s1 - 0.08 * s2, tilt: 0.06, nod: -0.72 + 0.1 * s2, jaw: 0,
    neckRoll: -(0.62 * s1 + 0.28 * s2), headRoll: -(0.22 * s1 + 0.12 * s2),
    // arms hang a little bent and uneven, fingers long and loose; they clench when the neck goes
    arms: { L: { wrist: (m) => m.clone().add(V(0.33, -1.22, -0.2)), fdir: V(0.05, -1, 0.18), curl: 0.1 + 0.5 * twitch, fingers: [1, 1] },
            R: { wrist: (m) => m.clone().add(V(-0.3, -1.38, -0.1)), fdir: V(-0.08, -1, 0.1), curl: 0.14 + 0.35 * twitch, fingers: [1, 1] } },
  };
  S.face = { noNeck: 1, k: 1.15 * Math.round(lit * 20) / 20, amb: 0.03, light: [-0.8, 0.35, 0.5], open: 0.35 + 0.4 * s1 + 0.15 * s2, smile: 0.7, seed: Math.floor(t * 10) };
  S.body = { pos: cam.pos.clone(), quat: Q(0, cam.yaw, 0) };
  const secs = 47 * 60 + 12 + Math.floor(t);
  S.clock = [21, secs / 60, secs % 60];
  return S;
}

export function shotAt(t) {
  const sc = sceneAt(t);
  const S = { t, scene: sc, monster: null, face: null, phonePose: null, self: null, refl: null, fov: 72, glitch: 0 };
  ({ farm: farmShot, dinner, call, shadow, peep, back, reflect })[sc.id]?.(t, S);
  if (sc.id === 'black') S.room = null;
  if (S.cam) S.body = { pos: S.cam.pos.clone(), quat: Q(0, S.cam.yaw, 0) };
  // the clock on the wall: 9:47 pm, ticking once a second
  const secs = 47 * 60 + 12 + Math.floor(t);
  S.clock = [21, secs / 60, secs % 60];
  return S;
}
