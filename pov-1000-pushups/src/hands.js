// Your own arms and bare blocky hands, planted on the floor for push-ups. A two-bone arm runs from a shoulder
// behind the view to the wrist. The sleeves change with the place (t-shirt, raincoat, puffer jacket, bare arms,
// hoodie pushed up); the arms grow over the year; the hands go red and sore; later the wrists are taped.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rb, group } from './geo.js';
import { mixHex } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CURL = { flat: [0.05, 0.05, 0.08, 0.1, 0.15], splay: [0.12, 0.1, 0.12, 0.16, 0.05] };
const SKIN = '#f0bd95', TAN = '#d9976a', SORE = '#e86a5a';
// sleeve styles: upper arm colour, forearm colour (null = skin), cuff colour and where it sits, thickness
export const SLEEVES = {
  tee: { upper: null, fore: null, short: '#3b3f5c', cuff: null, thick: 1 },
  rain: { upper: '#ffd23a', fore: '#ffd23a', cuff: '#e0a81a', cuffAt: 'wrist', thick: 1.18 },
  puffer: { upper: '#ff5a3c', fore: '#ff5a3c', cuff: '#d8432a', cuffAt: 'wrist', thick: 1.3, rings: true },
  bare: { upper: null, fore: null, cuff: null, thick: 1, tan: true },
  hoodie: { upper: '#2a8f86', fore: null, cuff: '#237a72', cuffAt: 'elbow', thick: 1.05 },
};

function limb(len, w, mat) { const g = new RoundedBoxGeometry(w, w * 0.92, len, 2, w * 0.32); g.translate(0, 0, len / 2); return new THREE.Mesh(g, mat); }

function buildHand(side) {
  const m = side === 'R' ? 1 : -1;
  const skin = new THREE.MeshLambertMaterial({ color: SKIN, flatShading: true });
  const skinD = new THREE.MeshLambertMaterial({ color: '#e2a57d', flatShading: true });
  const sleeveU = new THREE.MeshLambertMaterial({ color: SKIN, flatShading: true });
  const sleeveF = new THREE.MeshLambertMaterial({ color: SKIN, flatShading: true });
  const cuffM = new THREE.MeshLambertMaterial({ color: '#333', flatShading: true });
  const root = group(null);
  const upper = limb(0.31, 0.12, sleeveU), fore = limb(0.27, 0.1, sleeveF);
  root.add(upper, fore);
  const short = rb(0.16, 0.14, 0.13, '#3b3f5c', 0, 0, 0.0, upper, 0.05); short.rotation.x = Math.PI / 2;      // t-shirt sleeve at the shoulder
  const cuffE = rb(0.15, 0.12, 0.15, cuffM, 0, 0, 0.23, upper, 0.05); cuffE.rotation.x = Math.PI / 2;         // pushed-up sleeve at the elbow
  const cuffW = rb(0.13, 0.06, 0.13, cuffM, 0, 0, 0.215, fore, 0.03); cuffW.rotation.x = Math.PI / 2;        // sleeve end at the wrist
  const rings = [0.07, 0.15].map((z) => { const r = rb(0.135, 0.035, 0.135, sleeveF, 0, 0, z, fore, 0.015); r.rotation.x = Math.PI / 2; return r; });
  // hand: local +y = fingers, +z = back of the hand, -z = palm; thumb on the -x side for the right hand
  const hand = group(root);
  const wrist = rb(0.074, 0.1, 0.04, skin, 0, -0.088, 0, hand, 0.016);
  rb(0.086, 0.1, 0.034, skin, 0, 0, 0, hand, 0.014);
  const tape = rb(0.088, 0.05, 0.05, '#f4f4f0', 0, -0.075, 0, hand, 0.012);                                 // white wrist tape
  const fingers = [];
  const xs = [-0.031, -0.0105, 0.0105, 0.031], lens = [0.042, 0.047, 0.044, 0.034];
  for (let i = 0; i < 4; i++) {
    const j1 = group(hand, m * xs[i], 0.097, 0);
    rb(0.019, lens[i] + 0.004, 0.022, skin, 0, -0.002, 0, j1, 0.008);
    const j2 = group(j1, 0, lens[i], 0);
    rb(0.018, lens[i] * 0.85, 0.02, skin, 0, 0, 0, j2, 0.008);
    rb(0.012, 0.012, 0.004, '#f8d6bd', 0, lens[i] * 0.85 - 0.016, 0.0095, j2, 0.002);
    fingers.push([j1, j2]);
  }
  rb(0.07, 0.012, 0.03, skinD, 0, 0.088, 0.002, hand, 0.005);
  const t1 = group(hand, m * -0.045, 0.02, -0.006);
  rb(0.024, 0.042, 0.024, skin, 0, 0, 0, t1, 0.009);
  const t2 = group(t1, 0, 0.04, 0);
  rb(0.022, 0.034, 0.022, skin, 0, 0, 0, t2, 0.008);
  return { root, upper, fore, hand, fingers, thumb: [t1, t2], m, wrist, tape, short, cuffE, cuffW, rings, mats: { skin, skinD, sleeveU, sleeveF, cuffM } };
}
function curlHand(h, c) {
  h.fingers.forEach(([a, b], i) => { a.rotation.x = -c[i] * 0.65; b.rotation.x = -c[i] * 0.8; });
  h.thumb[0].rotation.set(-c[4] * 0.35, 0, h.m * (0.65 - c[4] * 0.5)); h.thumb[1].rotation.x = -c[4] * 0.6;
}

export function buildHands(scene) {
  const H = { R: buildHand('R'), L: buildHand('L') };
  scene.add(H.R.root, H.L.root);
  for (const h of [H.R, H.L]) h.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  // one arm: shoulder (world), palm target {p, f (fingers), b (back of hand)}, curl, pole (elbow hint)
  function place(h, sh, tgt, curl, pole) {
    const Y = tgt.f.clone().normalize();
    const Z = tgt.b.clone().addScaledVector(Y, -tgt.b.dot(Y)).normalize();
    const X = new THREE.Vector3().crossVectors(Y, Z);
    const wrist = tgt.p.clone().addScaledVector(Y, -0.05).addScaledVector(Z, 0.017);
    h.hand.position.copy(wrist); h.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    curlHand(h, curl);
    const wj = wrist.clone().addScaledVector(Y, -0.07).addScaledVector(Z, 0.02);
    const L1 = 0.31, L2 = 0.27, d = Math.min(L1 + L2 - 1e-3, sh.distanceTo(wj));
    const dir = wj.clone().sub(sh).normalize();
    const a = (L1 * L1 + d * d - L2 * L2) / (2 * d), hgt = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const pl = pole.clone(); pl.addScaledVector(dir, -pl.dot(dir)).normalize();
    const elbow = sh.clone().addScaledVector(dir, a).addScaledVector(pl, hgt);
    h.upper.position.copy(sh); h.upper.lookAt(elbow);
    h.fore.position.copy(elbow); h.fore.lookAt(wj);
    h.fore.scale.z = elbow.distanceTo(wj) / L2;
    return { elbow, wj };
  }
  // S: { R/L: {sh, p, f, b, curl, pole}, look: {sleeve, grow, red, tape} }
  return {
    H,
    pose(S) {
      const lk = S.look, sl = SLEEVES[lk.sleeve];
      const base = sl.tan ? TAN : SKIN;
      const handCol = mixHex(base, SORE, lk.red * 0.55);
      for (const side of ['R', 'L']) {
        const h = H[side], st = S[side];
        h.root.visible = !!st;
        if (!st) continue;
        h.mats.skin.color.set(handCol); h.mats.skinD.color.set(mixHex(handCol, '#8a4a3a', 0.25));
        h.mats.sleeveU.color.set(sl.upper ?? base); h.mats.sleeveF.color.set(sl.fore ?? base);
        if (sl.cuff) h.mats.cuffM.color.set(sl.cuff);
        h.short.visible = !!sl.short; h.cuffE.visible = sl.cuffAt === 'elbow'; h.cuffW.visible = sl.cuffAt === 'wrist';
        h.rings.forEach((r) => { r.visible = !!sl.rings; });
        h.tape.visible = !!lk.tape;
        place(h, st.sh, st, st.curl, st.pole);
        // bigger arms over the year (and thicker sleeves)
        const gU = (1 + 0.6 * lk.grow) * (sl.upper ? sl.thick : 1), gF = (1 + 0.45 * lk.grow) * (sl.fore ? sl.thick : 1);
        h.upper.scale.x = h.upper.scale.y = gU; h.fore.scale.x = h.fore.scale.y = gF;
        h.hand.scale.setScalar(1 + 0.08 * lk.grow);
        h.hand.updateMatrixWorld(true);
      }
    },
  };
}
