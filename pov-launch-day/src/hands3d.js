// The pilot's arms and gloved hands as blocks. Each fingertip follows timed waypoints; a two-bone
// solver places the elbow, and each finger curls by pose (point, grip, flat, pinch).
import * as THREE from 'three';
import { C, clamp, lerp, seg, easeIO, vnoise } from './draw.js';
import { M, box } from './scene3d.js';
import { L } from './cockpit.js';
import { BOOM } from './timeline.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CURL = { // [index, middle, ring, little, thumb] curl in radians (two joints each)
  point: [0.05, 1.5, 1.55, 1.6, 0.9], grip: [1.45, 1.5, 1.55, 1.6, 1.0], flat: [0.15, 0.2, 0.25, 0.3, 0.3], pinch: [0.7, 1.4, 1.5, 1.55, 0.6],
};

const SUIT = '#c3cad3', GL = '#f4f2ec', GLS = '#c9c6bc';
function limb(len, w, mat) { const g = new THREE.BoxGeometry(w, w * 0.92, len); g.translate(0, 0, len / 2); return new THREE.Mesh(g, M(mat)); }

function buildHand(side) {
  const m = side === 'R' ? 1 : -1;
  const root = new THREE.Group();
  const upper = limb(0.38, 0.1, SUIT), fore = limb(0.31, 0.09, SUIT);
  const fstripe = box(0.096, 0.086, 0.03, C.cuffLo); fore.add(fstripe); fstripe.position.z = 0.24;
  const ustripe = box(0.106, 0.096, 0.02, '#8e959e'); upper.add(ustripe); ustripe.position.z = 0.08;
  root.add(upper, fore);
  // the glove: local +y = fingers, +z = back of the hand, +x = little finger side for the right hand
  const hand = new THREE.Group(); root.add(hand);
  box(0.104, 0.04, 0.1, C.cuffLo, 0, -0.036, 0, hand);                 // bearing ring at the wrist
  box(0.112, 0.022, 0.108, C.cuff, 0, -0.01, 0, hand);
  box(0.114, 0.008, 0.11, C.cuffHi, 0, -0.001, 0, hand);
  box(0.09, 0.1, 0.04, GL, 0, 0.05, 0, hand);                           // back of the hand
  box(0.064, 0.056, 0.008, GLS, 0, 0.056, 0.021, hand);                 // padded back plate
  box(0.092, 0.014, 0.042, GLS, 0, 0.018, 0, hand);                     // wrist strap
  box(0.02, 0.026, 0.008, '#8f969e', 0.026, 0.018, 0.024, hand);        // strap buckle
  const fingers = [];
  const xs = [-0.032, -0.011, 0.01, 0.031], lens = [0.046, 0.05, 0.047, 0.037];
  for (let i = 0; i < 4; i++) {
    const j1 = new THREE.Group(); j1.position.set(m * xs[i], 0.098, 0); hand.add(j1);
    box(0.02, lens[i], 0.024, GL, 0, lens[i] / 2, 0, j1);
    box(0.021, 0.012, 0.025, GLS, 0, lens[i] * 0.25, 0.002, j1);         // knuckle pad
    const j2 = new THREE.Group(); j2.position.y = lens[i]; j1.add(j2);
    box(0.019, lens[i] * 0.85, 0.022, GL, 0, lens[i] * 0.42, 0, j2);
    box(0.0195, 0.008, 0.0225, GLS, 0, lens[i] * 0.85, 0, j2);            // fingertip
    fingers.push([j1, j2]);
  }
  const t1 = new THREE.Group(); t1.position.set(m * -0.05, 0.03, -0.006); hand.add(t1);
  box(0.024, 0.044, 0.024, GL, 0, 0.022, 0, t1);
  const t2 = new THREE.Group(); t2.position.y = 0.044; t1.add(t2);
  box(0.022, 0.036, 0.022, GLS, 0, 0.018, 0, t2);
  return { root, upper, fore, hand, fingers, thumb: [t1, t2], m };
}

function pose(h, curl) {
  h.fingers.forEach(([a, b], i) => { a.rotation.x = -curl[i] * 0.6; b.rotation.x = -curl[i] * 0.75; });
  h.thumb[0].rotation.set(-curl[4] * 0.3, 0, h.m * (0.5 - curl[4] * 0.6)); h.thumb[1].rotation.x = -curl[4] * 0.5;
}

// ---- waypoints: { t, px:[x,y] (a layout point), up: lift off the panel in metres } or { t, p: Vector3 } ----
const TG = L.toggles.items.reduce((o, it) => ((o[it.id] = it.x), o), {});
const TY = L.toggles.y;
const RREST = { p: null, rest: 'R', pose: 'grip' };
const LREST = { px: [L.clip.x + 70, L.clip.y + 150], up: 0.03, pose: 'flat' };
const LBRACE = { p: V(-0.2, -0.3, -0.26), pose: 'grip' };       // holding the shoulder strap
const tog = (x, dy, up = 0.022) => ({ px: [x, TY + dy], up, pose: 'point', aim: 1 });
const R = [
  { t: 0, ...RREST }, { t: 0.55, ...RREST },
  { t: 1.15, px: [L.evtBtn.x, L.evtBtn.y + 8], up: 0.02, pose: 'point' }, { t: 1.3, px: [L.evtBtn.x, L.evtBtn.y + 8], up: 0.006, pose: 'point' }, { t: 1.5, px: [L.evtBtn.x, L.evtBtn.y + 8], up: 0.02, pose: 'point' },
  { t: 2.3, ...RREST }, { t: 9.9, ...RREST },
  { t: 10.55, ...tog(TG.pumpB, 34) }, { t: 10.62, ...tog(TG.pumpB, 32) }, { t: 10.82, ...tog(TG.pumpB, -26) },
  { t: 11.4, ...tog(TG.cool2, 34) }, { t: 11.47, ...tog(TG.cool2, 32) }, { t: 11.67, ...tog(TG.cool2, -26) },
  { t: 12.5, ...RREST }, { t: 15.95, ...RREST },
  { t: 16.55, px: [L.mCaution.x, L.mCaution.y + 22], up: 0.02, pose: 'point' }, { t: 16.7, px: [L.mCaution.x, L.mCaution.y + 22], up: 0.004, pose: 'point' }, { t: 16.9, px: [L.mCaution.x, L.mCaution.y + 22], up: 0.02, pose: 'point' },
  { t: 17.6, ...RREST }, { t: 19.05, ...RREST },
  // ABORT: finger under the cover's tab, lift it up and over, then onto the switch
  { t: 19.85, px: [L.abort.x, L.abort.y + 56], up: 0.03, pose: 'point', aim: 1 }, { t: 20.25, px: [L.abort.x, L.abort.y + 54], up: 0.036, pose: 'point', aim: 1 },
  { t: 20.85, px: [L.abort.x, L.abort.y - 30], up: 0.1, pose: 'point', aim: 1 }, { t: 21.0, px: [L.abort.x, L.abort.y - 34], up: 0.1, pose: 'point', aim: 1 },
  { t: 21.45, px: [L.abort.x, L.abort.y + 40], up: 0.034, pose: 'point', aim: 1 }, { t: 21.6, px: [L.abort.x, L.abort.y + 36], up: 0.032, pose: 'point', aim: 1 },
  { t: BOOM, px: [L.abort.x, L.abort.y + 18], up: 0.034, pose: 'point', aim: 1 },
];
const Lw = [
  { t: 0, ...LREST }, { t: 4.9, ...LREST },
  { t: 5.5, px: [L.display.x + 4, L.display.y + 6], up: 0.03, pose: 'pinch' }, { t: 5.65, px: [L.display.x + 4, L.display.y + 6], up: 0.03, pose: 'pinch' },
  { t: 6.2, px: [L.display.x + 4, L.display.y + 6], up: 0.03, pose: 'pinch', twist: 0.6 }, { t: 6.35, px: [L.display.x + 4, L.display.y + 6], up: 0.03, pose: 'pinch', twist: 0.6 },
  { t: 7.0, ...LREST }, { t: 8.75, ...LREST },
  // a glance to the left side panel: flick O2 HTR up
  { t: 9.3, obj: 'side', dy: -0.02, up: 0.012, pose: 'point', aim: 1 }, { t: 9.38, obj: 'side', dy: -0.018, up: 0.012, pose: 'point', aim: 1 }, { t: 9.55, obj: 'side', dy: 0.03, up: 0.014, pose: 'point', aim: 1 },
  { t: 10.3, ...LREST }, { t: 13.0, ...LREST },
  { t: 13.5, ...LBRACE }, { t: 99, ...LBRACE },
];

export function buildHands(scene, frameAt, rhcGrip, sideTarget) {
  const hands = { R: buildHand('R'), L: buildHand('L') };
  scene.add(hands.R.root, hands.L.root);
  const SH = { R: V(0.27, -0.5, 0.1), L: V(-0.27, -0.5, 0.1) };
  const resolve = (w) => {
    if (w.rest === 'R') { const p = new THREE.Vector3(); rhcGrip.getWorldPosition(p); return { p, n: V(0, 0.3, 1).normalize(), u: V(0, 1, 0), surf: true }; }
    if (w.obj === 'side') { const p = new THREE.Vector3(); sideTarget.getWorldPosition(p); const n = V(0, 0, 1).applyQuaternion(sideTarget.getWorldQuaternion(new THREE.Quaternion())); const u = V(0, 1, 0).applyQuaternion(sideTarget.getWorldQuaternion(new THREE.Quaternion())); return { p: p.addScaledVector(u, w.dy ?? 0).addScaledVector(n, w.up ?? 0), n, u, surf: true }; }
    if (w.p) return { p: w.p.clone(), n: V(0, 0.3, 1).normalize(), u: V(0, 1, 0), surf: false };
    const f = frameAt(w.px[0], w.px[1]);
    return { p: f.pos.clone().addScaledVector(f.N, w.up ?? 0.02), n: f.N.clone(), u: f.U.clone(), surf: true };
  };
  function at(path, t) {
    let i = 0; while (i < path.length - 2 && path[i + 1].t <= t) i++;
    const a = path[i], b = path[i + 1], x = easeIO(seg(t, a.t, b.t));
    const A = resolve(a), B = resolve(b);
    const p = A.p.clone().lerp(B.p, x);
    // lift towards the eye while travelling, so the hand arcs instead of sliding along the panel
    p.addScaledVector(V(0, 0.15, 1).normalize(), Math.sin(Math.PI * x) * Math.min(0.06, A.p.distanceTo(B.p) * 0.3));
    const cA = CURL[a.pose], cB = CURL[b.pose];
    return { p, n: A.n.clone().lerp(B.n, x).normalize(), u: A.u.clone().lerp(B.u, x).normalize(), aim: lerp(a.aim ?? 0, b.aim ?? 0, x), curl: cA.map((v, k) => lerp(v, cB[k], x)), twist: lerp(a.twist ?? 0, b.twist ?? 0, x) };
  }
  function place(side, t, jig) {
    const h = hands[side], st = at(side === 'R' ? R : Lw, t);
    const tip = st.p.add(jig);
    const sh = SH[side].clone().add(jig.clone().multiplyScalar(0.5));
    // the hand points from the shoulder side into the panel; the back of the hand faces the eye
    const into = st.n.clone().negate();
    const fromSh = tip.clone().sub(sh).normalize();
    // aim 0: press straight into the panel; aim 1: finger along the panel, pushing a lever upwards
    const Y = fromSh.clone().multiplyScalar(0.45).add(into.multiplyScalar(lerp(0.55, 0.25, st.aim))).addScaledVector(st.u, st.aim * 0.75).normalize();
    let Z = tip.clone().negate().normalize(); Z.addScaledVector(Y, -Z.dot(Y)).normalize();
    Z.applyAxisAngle(Y, st.twist * h.m);
    const X = new THREE.Vector3().crossVectors(Y, Z);
    const reach = 0.15;                                       // wrist to fingertip
    const wrist = tip.clone().addScaledVector(Y, -reach).addScaledVector(Z, 0.01).addScaledVector(X, h.m * 0.032);   // index finger on the target
    h.hand.position.copy(wrist); h.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    pose(h, st.curl);
    // two-bone arm: shoulder -> elbow -> wrist (wrist joint a little behind the cuff)
    const wj = wrist.clone().addScaledVector(Y, -0.03);
    const L1 = 0.38, L2 = 0.31, d = Math.min(L1 + L2 - 1e-3, sh.distanceTo(wj));
    const dir = wj.clone().sub(sh).normalize();
    const a = (L1 * L1 + d * d - L2 * L2) / (2 * d), hgt = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const pole = V(h.m * 1.2, -1, 0.1); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const elbow = sh.clone().addScaledVector(dir, a).addScaledVector(pole, hgt);
    h.upper.position.copy(sh); h.upper.lookAt(elbow);
    h.fore.position.copy(elbow); h.fore.lookAt(wj);
    h.fore.scale.z = elbow.distanceTo(wj) / L2;
  }
  return (t, shake) => {
    const j = (k) => V(vnoise(t * 9 + k) * shake.amp * 0.0006, vnoise(t * 11 + k + 4) * shake.amp * 0.0006, 0);
    place('R', t, j(1)); place('L', t, j(7));
  };
}
