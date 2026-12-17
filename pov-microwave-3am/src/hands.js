// Your own arms (pyjama-hoodie sleeves) and bare blocky hands. A two-bone arm runs from a shoulder below the view to
// the wrist; each finger curls by pose. shots.js says where each palm is and which way it faces (the plate and the
// microwave keys are placed through "grips" there); this file only builds and poses.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, rb, group } from './geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CURL = { // [index, middle, ring, little, thumb] curl (0 straight .. ~1.6 fist)
  relax: [0.35, 0.45, 0.5, 0.55, 0.3], grip: [1.25, 1.3, 1.35, 1.4, 0.9], point: [0.05, 1.45, 1.5, 1.55, 0.9],
  flat: [0.05, 0.05, 0.08, 0.1, 0.15], phone: [1.05, 1.1, 1.15, 1.2, 0.15], fist: [1.5, 1.55, 1.55, 1.6, 1.1],
  limp: [0.5, 0.6, 0.65, 0.7, 0.4], open: [0.15, 0.2, 0.25, 0.3, 0.2],
};
const SK = '#f0bd95', SKd = '#e2a57d', HO = '#5c8ecb', CUFF = '#4a78b0';      // blue pyjama-hoodie sleeves

function limb(len, w, col) { const g = new RoundedBoxGeometry(w, w * 0.92, len, 2, w * 0.32); g.translate(0, 0, len / 2); return new THREE.Mesh(g, M(col)); }

function buildHand(side) {
  const m = side === 'R' ? 1 : -1;
  const root = group(null);
  const upper = limb(0.31, 0.13, HO), fore = limb(0.27, 0.12, HO);
  root.add(upper, fore);
  // hand: local +y = fingers, +z = back of the hand, -z = palm; thumb on the -x side for the right hand
  const hand = group(root);
  rb(0.105, 0.07, 0.085, CUFF, 0, -0.085, 0, hand, 0.025);                  // ribbed sleeve cuff over the wrist
  for (let i = 0; i < 3; i++) rb(0.108, 0.008, 0.088, '#3f6aa0', 0, -0.075 + i * 0.02, 0, hand, 0.003);
  rb(0.06, 0.05, 0.045, SK, 0, -0.03, 0, hand, 0.015);                       // wrist
  rb(0.086, 0.1, 0.034, SK, 0, 0, 0, hand, 0.014);                           // palm
  const fingers = [];
  const xs = [-0.031, -0.0105, 0.0105, 0.031], lens = [0.042, 0.047, 0.044, 0.034];
  for (let i = 0; i < 4; i++) {
    const j1 = group(hand, m * xs[i], 0.097, 0);
    rb(0.019, lens[i] + 0.004, 0.022, SK, 0, -0.002, 0, j1, 0.008);
    const j2 = group(j1, 0, lens[i], 0);
    rb(0.018, lens[i] * 0.85, 0.02, SK, 0, 0, 0, j2, 0.008);
    rb(0.012, 0.012, 0.004, '#f8d6bd', 0, lens[i] * 0.85 - 0.016, 0.0095, j2, 0.002);   // nail
    fingers.push([j1, j2]);
  }
  rb(0.07, 0.012, 0.03, SKd, 0, 0.088, 0.002, hand, 0.005);                   // knuckle line
  const t1 = group(hand, m * -0.045, 0.02, -0.006);
  rb(0.024, 0.042, 0.024, SK, 0, 0, 0, t1, 0.009);
  const t2 = group(t1, 0, 0.04, 0);
  rb(0.022, 0.034, 0.022, SK, 0, 0, 0, t2, 0.008);
  const hold = group(hand, 0, 0.05, -0.017);                                  // the palm centre
  return { root, upper, fore, hand, fingers, thumb: [t1, t2], m, hold };
}

function curlHand(h, c) {
  h.fingers.forEach(([a, b], i) => { a.rotation.x = -c[i] * 0.65; b.rotation.x = -c[i] * 0.8; });
  h.thumb[0].rotation.set(-c[4] * 0.35, 0, h.m * (0.65 - c[4] * 0.5)); h.thumb[1].rotation.x = -c[4] * 0.6;
}

export function buildHands(scene) {
  const H = { R: buildHand('R'), L: buildHand('L') };
  scene.add(H.R.root, H.L.root);
  for (const h of [H.R, H.L]) h.root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });

  // one arm: shoulder (world), palm target {p, f (fingers), b (back of hand)}, curl, pole (elbow hint)
  function place(h, sh, tgt, curl, pole) {
    const Y = tgt.f.clone().normalize();
    const Z = tgt.b.clone().addScaledVector(Y, -tgt.b.dot(Y)).normalize();
    const X = new THREE.Vector3().crossVectors(Y, Z);
    const palm = tgt.p.clone();
    const wrist = palm.clone().addScaledVector(Y, -0.05).addScaledVector(Z, 0.017);
    h.hand.position.copy(wrist); h.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    curlHand(h, curl);
    const wj = wrist.clone().addScaledVector(Y, -0.07);
    const L1 = 0.31, L2 = 0.27, d = Math.min(L1 + L2 - 1e-3, sh.distanceTo(wj));
    const dir = wj.clone().sub(sh).normalize();
    const a = (L1 * L1 + d * d - L2 * L2) / (2 * d), hgt = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const pl = pole.clone(); pl.addScaledVector(dir, -pl.dot(dir)).normalize();
    const elbow = sh.clone().addScaledVector(dir, a).addScaledVector(pl, hgt);
    h.upper.position.copy(sh); h.upper.lookAt(elbow);
    h.fore.position.copy(elbow); h.fore.lookAt(wj);
    h.fore.scale.z = elbow.distanceTo(wj) / L2;
  }
  // S: { body: {pos, quat}, R/L: {p, f, b, curl, hide} }
  return {
    pose(S) {
      const bq = S.body.quat, bp = S.body.pos;
      const toW = (x, y, z) => V(x, y, z).applyQuaternion(bq).add(bp);
      for (const side of ['R', 'L']) {
        const h = H[side], st = S[side];
        h.root.visible = !!st && !st.hide;
        if (!h.root.visible) continue;
        const sh = toW(h.m * 0.2, -0.3, 0.1);
        const pole = V(h.m * 0.9, -1, 0.25).applyQuaternion(bq);
        place(h, sh, st, st.curl, pole);
        h.hand.updateMatrixWorld(true);
      }
    },
  };
}
