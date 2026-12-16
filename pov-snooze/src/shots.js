// What you see at any moment t: where your head is and looks, where your right hand is, the phone on the
// bedside table, the view outside, the lights, and how sleepy the picture looks.
// Everything is a function of t only, so any frame can be drawn on its own.
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, easeIn, easeOut, bump, vnoise, hash } from './kit.js';
import { sceneAt, loopT, LIDS, SNOOZES, WAKE, LAPSE, LAPSE_SLAMS, HOLD_FROM, daysAt, FPS, REVEAL } from './timeline.js';
import { TABLE, PILLOW } from './flat.js';
import { CURL, PHONE } from './hands.js';
import { calendar } from './outside.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const Q = (x, y, z, order = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
const lerpV = (a, b, x) => a.clone().lerp(b, x);
const nlerp = (a, b, x) => a.clone().lerp(b, x).normalize();

export function lidsAt(u) {
  let i = 0; while (i < LIDS.length - 2 && LIDS[i + 1][0] <= u) i++;
  const [t0, a] = LIDS[i], [t1, b] = LIDS[i + 1];
  if (t1 <= t0) return b;
  return lerp(a, b, easeIO(seg(u, t0, t1)));
}

// camera from a position and a point to look at; yaw 0 looks down -z
function look(pos, at, roll = 0) {
  const d = at.clone().sub(pos);
  return { pos: pos.clone(), yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), roll };
}
const camQ = (c) => Q(c.pitch, c.yaw, c.roll);
const cs = (cam, x, y, z) => V(x, y, z).applyQuaternion(camQ(cam)).add(cam.pos);

// ---- hands: a target is { p (palm centre), f (finger direction), b (back of the hand direction), curl } ----
function mixT(A, B, x, arc = 0.05) {
  const p = lerpV(A.p, B.p, x).addScaledVector(V(0, 1, 0), Math.sin(Math.PI * x) * Math.min(arc, A.p.distanceTo(B.p) * 0.3));
  return { p, f: nlerp(A.f, B.f, x), b: nlerp(A.b, B.b, x), curl: A.curl.map((v, k) => lerp(v, B.curl[k], x)) };
}
// keys: [[t, fn(t) -> target, ease?], ...]; eased between neighbours (the ease of the key you are heading to)
function track(t, keys) {
  let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const [t0, fa] = keys[i], [t1, fb, ez] = keys[i + 1];
  const x = (ez ?? easeIO)(seg(t, t0, t1));
  if (x <= 0) return fa(t); if (x >= 1) return fb(t);
  return mixT(fa(t), fb(t), x, ez === easeIn ? 0 : 0.05);
}

// natural head motion: breathing and small drifts
function headMotion(cam, t, amt = 1) {
  cam.yaw += 0.012 * amt * vnoise(t * 0.6 + 3) + 0.003 * vnoise(t * 2.1);
  cam.pitch += 0.009 * amt * vnoise(t * 0.5 + 11) + 0.004 * Math.sin(t * 1.5);
  cam.roll += 0.008 * amt * vnoise(t * 0.4 + 21);
  cam.pos.y += 0.004 * Math.sin(t * 1.5);
  return cam;
}

// ===================== the places =====================
const EYE_LYING = V(PILLOW.x + 0.04, PILLOW.y + 0.2, PILLOW.z + 0.1);
const LOOK_PHONE = V(TABLE.x - 0.02, TABLE.top + 0.1, TABLE.z + 0.03);
const LOOK_WINDOW = V(TABLE.x - 0.4, TABLE.top + 0.75, TABLE.z + 0.02);
const ROLL_LYING = -0.24;
// the phone lies flat on the bedside table, screen up, its top pointing away from you
const PHONE_AT = V(TABLE.x + 0.13, TABLE.top + PHONE.d / 2 + 0.001, TABLE.z + 0.05);
const PHONE_YAW = (() => { const d = PHONE_AT.clone().sub(EYE_LYING); return Math.atan2(d.x, d.z) + Math.PI; })();
function phonePose(t, ringing) {
  const f = Math.round(t * FPS);
  const j = ringing ? 1 : 0;
  const pos = PHONE_AT.clone().add(V(0.0016 * j * (hash(f) - 0.5) * 2, 0, 0.0016 * j * (hash(f + 3) - 0.5) * 2));
  return { pos, quat: Q(-Math.PI / 2, PHONE_YAW + 0.025 * j * (hash(f + 9) - 0.5) * 2, 0) };
}
// points on the phone: (along its width, along its length from the centre towards its top)
const onPhone = (ph, x, y, up = 0) => ph.pos.clone().add(V(x, y, 0).applyQuaternion(ph.quat)).add(V(0, up, 0));
const phoneDir = (ph) => V(0, 1, 0).applyQuaternion(ph.quat).setY(0).normalize();       // towards the phone's top

// the three hand positions of a slam
function slamTargets(ph, cam) {
  const away = phoneDir(ph), side = V(-away.z, 0, away.x);
  const P = { p: onPhone(ph, 0, -0.012, PHONE.d / 2 + 0.012), f: away.clone().add(V(0, -0.06, 0)).normalize(), b: V(0, 1, 0).addScaledVector(away, -0.1).normalize(), curl: CURL.slap };
  const H = { p: onPhone(ph, 0, -0.08, 0.13).addScaledVector(side, 0.03), f: away.clone().add(V(0, -0.55, 0)).normalize(), b: V(0, 1, 0).addScaledVector(away, 0.5).normalize(), curl: CURL.relax };
  const Hs = { p: onPhone(ph, 0, -0.03, 0.075), f: away.clone().add(V(0, -0.3, 0)).normalize(), b: V(0, 1, 0).addScaledVector(away, 0.25).normalize(), curl: CURL.slap };
  const R = { p: cs(cam, 0.2, -0.4, -0.3), f: away.clone().add(V(0, -0.1, 0)).normalize(), b: V(0.15, 1, 0.1).normalize(), curl: CURL.relax };
  const hold = { ...P, p: P.p.clone().add(V(0, -0.003, 0)), curl: CURL.press };
  return { P, H, Hs, R, hold };
}

// ---------- the snooze take (0-8 s and 22-25 s) ----------
function snoozeTake(u, t, S) {
  // which alarm is on
  const ring = SNOOZES.find((s) => u >= s.ring && u < s.slam);
  const lastSlam = [...SNOOZES].reverse().find((s) => u >= s.slam);
  // camera: lying on your side, head on the pillow, looking at the phone
  const wake = ease(seg(u, WAKE.t, WAKE.t + 1.6));
  const cam = look(EYE_LYING.clone().add(V(-0.03 * wake, 0.02 * wake, 0)), lerpV(LOOK_PHONE, LOOK_PHONE.clone().add(V(0, -0.04, 0)), wake), ROLL_LYING);
  headMotion(cam, t);
  for (const s of SNOOZES) {
    const k = u - s.slam;
    if (k > 0 && k < 0.5) { const sh = Math.exp(-k * 14) * Math.sin(k * 70); cam.pitch += 0.012 * sh; cam.pos.y += 0.004 * sh; }   // the slam shakes the bed
    const o = u - (s.ring + 0.04);
    if (o > 0 && o < 0.4 && s.ring > 0) cam.pitch += 0.03 * Math.exp(-o * 9);                                      // jolted awake
  }
  // eyes closing: the head sinks a little into the pillow
  const lids = lidsAt(u);
  cam.pitch -= 0.04 * (1 - lids); cam.roll += 0.03 * (1 - lids);
  S.cam = cam;
  const ph = phonePose(t, !!ring);
  S.props.phone = ph;
  // the right hand: rests on the bed, lifts, slams the button, goes back
  const T = slamTargets(ph, cam);
  const keys = [[-3, () => T.R]];
  for (const s of SNOOZES) keys.push([s.lift, () => T.R], [s.lift + (s.slam - s.lift) * 0.62, () => T.H], [s.slam, () => T.P, easeIn], [s.slam + 0.22, () => T.P], [s.back, () => T.R]);
  keys.push([8.5, () => T.R]);
  S.R = track(u, keys);
  S.R.shoulder = cs(cam, 0.34, -0.42, 0.12);
  S.L = { hide: true };
  // phone screen
  const press = lastSlam ? bump(u, lastSlam.slam - 0.02, lastSlam.slam, lastSlam.slam + 0.25, lastSlam.slam + 0.4) : 0;
  if (ring) S.phoneUI = { mode: 'ring', time: ring.clock, t, press: 0 };
  else if (u >= WAKE.t) S.phoneUI = { mode: 'wake', time: WAKE.clock, t };
  else S.phoneUI = { mode: press > 0 ? 'ring' : 'snoozing', time: lastSlam ? lastSlam.clock : '7:00', next: lastSlam ? SNOOZES[SNOOZES.indexOf(lastSlam) + 1]?.clock ?? WAKE.clock : '7:05', t, press };
  // the view outside: the first morning, minutes passing
  const mins = u < 0 ? 0 : u >= WAKE.t ? 15 : lastSlam ? lastSlam.add - 5 + 5 * seg(u, lastSlam.slam, (SNOOZES[SNOOZES.indexOf(lastSlam) + 1]?.ring ?? WAKE.t)) : 0;
  S.outside = { d: mins / (24 * 60), span: 0 };
  S.light = { phone: ring ? 0.05 : 0.025 };
  S.fx = { lids, sat: 1.06, blur: 0, vignette: 0.32, hue: 0, wobble: 0, dim: 0 };
}

// ---------- the time-lapse (8-16 s) ----------
function lapse(t, S) {
  const up = easeIO(seg(t, 8.3, 9.6));
  const cam = look(lerpV(EYE_LYING.clone().add(V(-0.03, 0.02, 0)), EYE_LYING.clone().add(V(0.22, 0.06, 0.12)), up), lerpV(LOOK_PHONE.clone().add(V(0, -0.04, 0)), LOOK_WINDOW, up), lerp(ROLL_LYING, ROLL_LYING * 0.6, up));
  headMotion(cam, t, 0.6);
  // the speed shakes the view a little more as the years race
  const speed = seg(t, 11, 15.6);
  cam.yaw += 0.006 * speed * vnoise(t * 9); cam.pitch += 0.006 * speed * vnoise(t * 9 + 5);
  S.cam = cam;
  const ph = phonePose(t, t < HOLD_FROM);
  S.props.phone = ph;
  const T = slamTargets(ph, cam);
  const keys = [[8.0, () => T.R]];
  LAPSE_SLAMS.forEach((s, i) => {
    const prev = i === 0 ? 8.0 : LAPSE_SLAMS[i - 1];
    keys.push([lerp(prev, s, i === 0 ? 0.55 : 0.5), () => (i === 0 ? T.H : T.Hs)], [s, () => T.P, easeIn]);
  });
  keys.push([HOLD_FROM, () => T.hold], [16.5, () => T.hold]);
  S.R = track(t, keys);
  S.R.shoulder = cs(cam, 0.34, -0.42, 0.12);
  if (t > HOLD_FROM) S.R.p.add(V(0, 0.0012 * Math.sin(t * 50) * speed, 0));          // trembling with the speed
  S.L = { hide: true };
  // days gone, and how many pass during this frame (for the shutter blur outside)
  // each frame blends a quarter of a second of days (a long shutter), so days and nights smear instead of flashing
  const d = daysAt(t), span = daysAt(t + 0.125) - daysAt(t - 0.125);
  S.outside = { d, span };
  S.phoneUI = { mode: 'lapse', time: '7:00', date: calendar(d).label, t, press: t > HOLD_FROM ? 1 : 0 };
  S.light = { phone: 0.03 };
  S.fx = { lids: 1, sat: 1.06 + 0.08 * speed, blur: 3 * speed, vignette: 0.32 + 0.2 * speed, hue: 0, wobble: 0, dim: 0 };
  S.years = d / 365;
  S.fov = lerp(66, 76, up);
}

// ---------- the reveal (16-22 s) ----------
function reveal(t, S) {
  const sit = easeIO(seg(t, 16.0, 16.9));
  const cam0 = { pos: EYE_LYING.clone().add(V(0.22, 0.06, 0.12)), at: LOOK_WINDOW };
  const pos = lerpV(cam0.pos, V(-0.95, 1.22, -1.3), sit), at = lerpV(cam0.at, V(-2.1, 1.38, -1.62), sit);
  const cam = look(pos, at, lerp(ROLL_LYING * 0.6, 0, sit));
  // the sudden stop: a jolt
  const k = t - 16.0; cam.pitch += 0.04 * Math.exp(-k * 8) * Math.sin(k * 30);
  headMotion(cam, t, 0.8);
  S.cam = cam;
  const ph = phonePose(t, false);
  S.props.phone = ph;
  const T = slamTargets(ph, cam);
  S.R = track(t, [[16.0, () => T.hold], [16.25, () => T.hold], [16.8, () => ({ ...T.R, p: T.R.p.clone().add(V(0.25, -0.15, 0.25)) })], [22, () => T.R]]);
  S.R.hide = t > 16.8;
  S.L = { hide: true };
  S.outside = { d: daysAt(LAPSE.end), span: 0 };
  S.phoneUI = { mode: 'lapse', time: '7:00', date: calendar(daysAt(LAPSE.end)).label, t, press: 0 };
  S.light = { phone: 0.025 };
  S.years = LAPSE.years;
  S.fov = lerp(76, 70, sit);
  S.fx = { lids: 1, sat: 1.0, blur: 7 * ease(seg(t, REVEAL.stop, REVEAL.big)), vignette: 0.4, hue: 0, wobble: 0, dim: 0.5 * ease(seg(t, REVEAL.stop + 0.1, REVEAL.big + 0.1)) };
}

export function shotAt(t) {
  const sc = sceneAt(t);
  const S = { t, scene: sc, props: {}, light: {} };
  if (sc.id === 'snooze' || sc.id === 'again') snoozeTake(loopT(t), t, S);
  else if (sc.id === 'lapse') lapse(t, S);
  else reveal(t, S);
  S.years = S.years ?? 0;
  S.body = { pos: S.cam.pos.clone(), quat: camQ(S.cam) };
  return S;
}
export { camQ };
