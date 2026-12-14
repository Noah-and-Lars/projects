// The running order: for any moment t (seconds) this says where the camera is, where the card is
// and what the reader shows. scene.js draws that description. No cuts inside a chapter: the camera
// flies from shot to shot; hard cuts only where a chapter starts (the town) and ends (back to the café).
import * as THREE from 'three';
import { T, DURATION, clamp01, smooth, ramp } from './timeline.js';
import { CAFE } from './cafe.js';
import { RD, FIELD_AT } from './reader.js';
import { ROUTE_AT } from './route.js';

const lerp = (a, b, u) => a + (b - a) * u;
const mix3 = (a, b, u) => a.map((x, i) => lerp(x, b[i], u));

// ---- where things are: the reader's frame and the card's two poses (in the hand over the reader, held up to show) ----
const QR = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), RD.tilt);
const DEV = new THREE.Vector3(CAFE.reader[0], CAFE.reader[1] + 34 + Math.sin(RD.tilt) * RD.L / 2, CAFE.reader[2] + 68 - Math.cos(RD.tilt) * RD.L / 2);
/** a point in the reader's own frame -> world */
export const readerPt = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(QR).add(DEV).toArray();
const Q_TAP = new THREE.Quaternion().copy(QR).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2))
  .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.12, 0.05)));
const tapPos = (h, dz = 0) => readerPt(FIELD_AT[0], FIELD_AT[1] + 1.5 + h, FIELD_AT[2] + dz);
export const SHOW = [-150, 1262, -40];                         // held up in front of the customer, its front to the counter
const Q_SHOW = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.05, Math.PI + 0.06, 0.03, 'YXZ'));
const CHIP_W = [SHOW[0] + 26.8, SHOW[1] + 3, SHOW[2] - 0.5];  // the chip when the card is held up (worked out from card.js)
const SCREEN = readerPt(FIELD_AT[0], FIELD_AT[1], FIELD_AT[2]);
const R = (x, y, z) => [ROUTE_AT[0] + x, ROUTE_AT[1] + y, ROUTE_AT[2] + z];

/** the card's height over the reader's screen (mm) while it is over the reader */
export function heightAt(t) {
  if (t < T.ch1) return t < 0.6 ? lerp(60, 8, smooth(t / 0.45)) : lerp(8, 70, smooth(ramp(t, 0.65, 1.15)));
  if (t < T.lower) return 120;
  if (t < T.ch3) return lerp(120, 14, smooth(ramp(t, T.lower, T.powered)));
  if (t < T.read) return lerp(14, 9, smooth(ramp(t, T.ch3, T.ch3 + 0.6)));
  if (t < T.home) return lerp(9, 40, smooth(ramp(t, T.read, T.read + 0.6)));
  if (t < T.again) return lerp(40, 150, smooth(ramp(t, T.home, T.prompt)));
  return lerp(150, 60, smooth(ramp(t, T.again, T.end)));
}
/** how much power the chip gets at height h: none above ~5 cm, full below ~2.5 cm */
export const powerAt = (h) => smooth((50 - h) / 24);

function cardAt(t) {
  const wobble = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 1.3) * 0.02, Math.sin(t * 0.9) * 0.03, 0));
  const over = (h, dz = 0) => ({ pos: tapPos(h, dz), q: Q_TAP.clone() });
  const show = () => ({ pos: [SHOW[0] + Math.sin(t * 1.1) * 1.5, SHOW[1] + Math.sin(t * 1.7) * 1.2, SHOW[2]], q: Q_SHOW.clone().multiply(wobble) });
  let a;
  if (t >= T.ch1 && t < T.ch2 + 1) {
    // lift it off the reader and hold it up; then (chapter 2) back down over the reader, too high at first
    if (t < T.see) { const u = smooth(ramp(t, T.ch1, T.see)), A = over(70, 70), B = show(); a = { pos: mix3(A.pos, B.pos, u), q: A.q.slerp(B.q, u) }; a.pos[1] += Math.sin(u * Math.PI) * 60; }
    else if (t < T.ch2) a = show();
    else { const u = smooth(ramp(t, T.ch2, T.ch2 + 1)), A = show(), B = over(120); a = { pos: mix3(A.pos, B.pos, u), q: A.q.slerp(B.q, u) }; a.pos[1] += Math.sin(u * Math.PI) * 50; }
  } else a = over(heightAt(t), t < T.ch1 ? 70 * smooth(ramp(t, 0.65, 1.15)) : 0);
  return { pos: a.pos, quat: a.q.toArray() };
}

// ---- the camera: keys with eases; cut: true = a hard cut ----
const HOOK = { pos: [-640, 1420, 130], look: [-205, 1080, -178], fov: 34 };
const HOOK2 = { pos: [-610, 1400, 100], look: [-205, 1085, -178], fov: 33 };
const SHOWCAM = { pos: [SHOW[0] + 8, SHOW[1] + 10, SHOW[2] - 300], look: [SHOW[0] + 2, SHOW[1] - 6, SHOW[2]], fov: 36, near: 10 };
const CHIPCAM = { pos: [CHIP_W[0] - 6, CHIP_W[1] + 6, CHIP_W[2] - 95], look: [CHIP_W[0] - 4, CHIP_W[1] - 1, CHIP_W[2]], fov: 36, near: 4 };
const FAR = { pos: [-560, 1265, 40], look: [SCREEN[0], SCREEN[1] + 55, SCREEN[2]], fov: 34, near: 5 };
const NEAR = { pos: [-470, 1280, 60], look: [SCREEN[0], SCREEN[1] + 12, SCREEN[2]], fov: 31, near: 5 };
const CODECAM = { pos: [-400, 1255, 30], look: [SCREEN[0], SCREEN[1] + 8, SCREEN[2]], fov: 29, near: 5 };
const BACKOUT = { pos: [-760, 1430, 330], look: [SCREEN[0] - 30, SCREEN[1] - 10, SCREEN[2] + 20], fov: 36, near: 10 };
const TOWN = { pos: R(1400, 7400, 6600), look: R(0, 0, 350), fov: 40, near: 60, far: 40000 };
const TOWN2 = { pos: R(1250, 7150, 6350), look: R(0, 0, 320), fov: 40, near: 60, far: 40000 };
const SHOULDER = { pos: [-560, 1360, 60], look: [-205, 1095, -180], fov: 32, near: 10 };
const BARISTA = { pos: [-640, 1500, 800], look: [-660, 1420, -1150], fov: 46, near: 20 };
const KEYS = [
  { t: 0, ...HOOK },
  { t: T.ch1, ...HOOK2, ease: 'lin' },
  { t: T.see, ...SHOWCAM, ease: 'io' },
  { t: 5.9, ...SHOWCAM, pos: [SHOW[0] + 4, SHOW[1] + 6, SHOW[2] - 270], ease: 'lin' },
  { t: 7.0, ...CHIPCAM, ease: 'io' },
  { t: T.ch2, ...CHIPCAM, pos: [CHIP_W[0] - 4, CHIP_W[1] + 4, CHIP_W[2] - 110], ease: 'lin' },
  { t: 8.5, pos: [-330, 1560, -60], look: [-190, 1180, -190], fov: 40, near: 10, ease: 'io' },
  { t: T.ch2 + 1.1, ...FAR, ease: 'io' },
  { t: T.lower, ...FAR, pos: [-545, 1262, 30], ease: 'lin' },
  { t: T.powered, ...NEAR, ease: 'io' },
  { t: T.ch3, ...NEAR, pos: [-455, 1272, 50], ease: 'lin' },
  { t: 15, ...CODECAM, ease: 'io' },
  { t: 17.35, ...CODECAM, pos: [-385, 1250, 20], ease: 'lin' },
  { t: T.ch4, ...BACKOUT, ease: 'io' },
  { t: T.ch4, cut: true, ...TOWN },
  { t: T.home, ...TOWN2, ease: 'lin' },
  { t: T.home, cut: true, ...SHOULDER },
  { t: T.prompt, ...SHOULDER, pos: [-530, 1340, 30], ease: 'lin' },
  { t: T.prompt, cut: true, ...BARISTA },
  { t: T.again, ...BARISTA, pos: [-640, 1490, 760], ease: 'lin' },
  { t: DURATION, ...HOOK, ease: 'io' },
];
const EASE = { lin: (u) => u, io: smooth };
function camAt(t) {
  let i = 0;
  for (let k = 0; k < KEYS.length; k++) if (KEYS[k].t <= t) i = k;     // the last key at or before t (a cut key listed second wins)
  let ka = KEYS[i], kb = KEYS[Math.min(i + 1, KEYS.length - 1)];
  if (kb.cut || kb === ka) kb = ka;
  const u = kb === ka ? 0 : EASE[kb.ease ?? 'io'](clamp01((t - ka.t) / (kb.t - ka.t)));
  return { pos: mix3(ka.pos, kb.pos, u), look: mix3(ka.look, kb.look, u), fov: lerp(ka.fov, kb.fov, u), near: lerp(ka.near ?? 20, kb.near ?? 20, u), far: ka.far ?? kb.far ?? 20000 };
}

/** what the reader's screen shows, and how many of its four lights are on */
function screenAt(t) {
  if (t < T.ch1) return t < 0.3 ? [{ mode: 'pay', t }, 1] : t < T.beep ? [{ mode: 'read', t: t - 0.3 }, 1 + Math.min(3, Math.floor((t - 0.3) / 0.06) + 1)] : [{ mode: 'ok', t: t - T.beep }, 4];
  if (t < T.powered) return [{ mode: 'pay', t: t - T.ch1 }, 1];
  if (t < T.read) { const k = (t - T.powered) / (T.read - T.powered); return [{ mode: 'read', t: 0.4 * k }, 1 + Math.min(3, Math.floor(k * 3) + 1) - (k < 0.05 ? 1 : 0)]; }
  if (t < T.home) return [{ mode: 'wait', t: t - T.read }, 4];
  if (t < T.again) return [{ mode: 'ok', t: t - T.home }, 4];
  return [{ mode: 'pay', t: t - T.again }, 1];
}

/** the opening frames on their own (also used by the model sheets) */
export function tapState(t) { return stateAt(t); }

export function stateAt(t) {
  const [screen, lit] = screenAt(t);
  const h = heightAt(t);
  const over = t < T.ch1 || t >= T.ch2 + 1;
  const see = t < T.see ? 0 : t < T.ch4 ? smooth(ramp(t, T.see, T.see + 0.6)) * (1 - smooth(ramp(t, 17.35, T.ch4))) : 0;
  const st = {
    t, hold: true, screen, lit,
    card: { ...cardAt(t), see, power: over ? powerAt(h) : 0 },
    field: t >= T.field && t < T.ch4 ? smooth(ramp(t, T.field, T.field + 0.5)) * (t < T.ch3 ? 1 : 1 - 0.5 * smooth(ramp(t, T.ch3, T.ch3 + 1))) : 0,
    code: t >= 14.3 && t < T.read ? smooth(ramp(t, 14.3, 14.6)) : 0,
    cam: camAt(t),
    barista: { smile: t >= T.home + 0.1 || t < 0 },
    customer: { smile: t >= T.home + 0.3 && t < T.again + 0.5 },
  };
  if (t >= T.ch4 && t < T.home) {
    // the town: out to the bank (yellow), then the answer home (green)
    const go = 18.3, at = T.bank, back = 20.85;
    st.route = t < at ? { u: smooth(ramp(t, go, at)), show: t >= go } : { u: 1 - smooth(ramp(t, at + 0.2, back)), back: true, show: true };
  }
  return st;
}
