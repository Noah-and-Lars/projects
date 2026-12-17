// Your own arms (bare, T-shirt sleeves) and blocky hands, plus the things you hold: phone, dumbbell, marker.
// A two-bone arm runs from a shoulder below the view to the wrist; each finger curls by pose. The arms GROW
// with S.arm (1 on day 1); sore spots glow red (S.ache). shots.js says where each palm is and which way it
// faces; this file only builds and poses.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, GLOW, rb, cy, ball, group } from './geo.js';
import { dumbbellMesh } from './flat.js';
import { lerp } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CURL = { // [index, middle, ring, little, thumb] curl (0 straight .. ~1.6 fist)
  relax: [0.35, 0.45, 0.5, 0.55, 0.3], grip: [1.25, 1.3, 1.35, 1.4, 0.9], point: [0.05, 1.45, 1.5, 1.55, 0.9],
  flat: [0.05, 0.05, 0.08, 0.1, 0.15], phone: [1.05, 1.1, 1.15, 1.2, 0.15], wave: [0.0, 0.0, 0.05, 0.1, 0.25], fist: [1.5, 1.55, 1.55, 1.6, 1.1],
  pinch: [0.8, 1.2, 1.35, 1.45, 0.7], limp: [0.5, 0.6, 0.65, 0.7, 0.4],
};
const SK = '#f0bd95', SKd = '#e2a57d', TEE = '#5c8ecb', BAND = '#e5484d';

function limb(len, w, col) { const g = new RoundedBoxGeometry(w, w * 0.92, len, 2, w * 0.32); g.translate(0, 0, len / 2); return new THREE.Mesh(g, M(col)); }

function buildHand(side) {
  const m = side === 'R' ? 1 : -1;
  const root = group(null);
  const upper = limb(0.31, 0.12, SK), fore = limb(0.27, 0.105, SK);
  // the biceps: a fatter block along the upper arm, and the forearm's bulge near the elbow
  const bi = rb(0.13, 0.13, 0.17, SK, 0, -0.065, 0.15, upper, 0.05);
  rb(0.115, 0.11, 0.1, SK, 0, -0.055, 0.06, fore, 0.04);
  // T-shirt sleeve at the shoulder end
  const sleeve = rb(0.148, 0.142, 0.13, TEE, 0, -0.071, 0.04, upper, 0.05);
  root.add(upper, fore);
  // hand: local +y = fingers, +z = back of the hand, -z = palm; thumb on the -x side for the right hand
  const hand = group(root);
  const band = rb(0.085, 0.062, 0.075, BAND, 0, -0.1, 0, hand, 0.02);          // a sweatband over the wrist
  rb(0.062, 0.075, 0.046, SK, 0, -0.055, 0, hand, 0.015);                      // wrist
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
  const hold = group(hand, 0, 0.05, -0.017);                                  // the palm centre, where held things go
  // sore spots: soft red glows at the shoulder end and the elbow (scaled and faded by S.ache)
  const glowMat = () => new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const aches = [ball(0.07, glowMat(), 0, 0, 0, root, 2), ball(0.06, glowMat(), 0, 0, 0, root, 2)];
  return { root, upper, fore, hand, fingers, thumb: [t1, t2], m, hold, sleeve, aches };
}

function curlHand(h, c) {
  h.fingers.forEach(([a, b], i) => { a.rotation.x = -c[i] * 0.65; b.rotation.x = -c[i] * 0.8; });
  h.thumb[0].rotation.set(-c[4] * 0.35, 0, h.m * (0.65 - c[4] * 0.5)); h.thumb[1].rotation.x = -c[4] * 0.6;
}

// ---------------- props ----------------
function phone() {
  const g = group(null);
  rb(0.074, 0.152, 0.009, '#2b2f38', 0, -0.076, 0, g, 0.008);
  const cv = document.createElement('canvas'); cv.width = 300; cv.height = 620;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.144), new THREE.MeshBasicMaterial({ map: tex }));
  scr.position.set(0, 0, 0.0052); g.add(scr);
  const light = new THREE.PointLight('#dfe6ff', 0, 1.4, 1.6); light.position.set(0, 0.03, 0.12); g.add(light);
  rb(0.03, 0.008, 0.004, '#3d424c', 0.0, 0.03, -0.006, g, 0.002);            // camera bump on the back
  return { g, cv, tex, light };
}
function marker() {
  const g = group(null);                                                    // along +y, tip at +y
  cy(0.011, 0.011, 0.11, '#f4f6f8', 0, -0.055, 0, g, 8);
  cy(0.012, 0.012, 0.04, '#3f7bd9', 0, -0.075, 0, g, 8);                     // cap on the back end
  cy(0.004, 0.008, 0.018, '#2b2f38', 0, 0.055, 0, g, 6);                     // tip
  return { g };
}
export function buildHands(scene) {
  const H = { R: buildHand('R'), L: buildHand('L') };
  scene.add(H.R.root, H.L.root);
  const P = { phone: phone(), dumbbell: { g: dumbbellMesh(null, 0.9) }, marker: marker() };
  for (const k of Object.keys(P)) scene.add(P[k].g);
  scene.traverse((o) => { if (o.isMesh && (P.phone.g === o.parent || H.R.root === o || H.L.root === o)) o.castShadow = true; });
  for (const h of [H.R, H.L]) h.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  for (const k of Object.keys(P)) P[k].g.traverse((o) => { if (o.isMesh && o.material.isMeshLambertMaterial) { o.castShadow = true; o.receiveShadow = true; } });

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
    return elbow;
  }
  const tmpM = new THREE.Matrix4();
  // S: { body: {pos, quat}, R/L: {p, f, b, curl, hide, sh (shoulder, world)}, props: {name: {hand, off, rot} | {pos, quat} },
  //      arm (size: 1 = day 1), sleeve (false = tank top), ache: {R: [shoulder, elbow], L: [...]} glow 0..1 }
  return {
    P,
    H,
    // where a sore spot is in the world: 'R0' = right shoulder end, 'R1' = right elbow
    acheWorld(key) { const g = H[key[0]].aches[Number(key[1])]; return g.visible ? g.getWorldPosition(new THREE.Vector3()) : g.position.clone(); },
    pose(S) {
      const bq = S.body.quat, bp = S.body.pos;
      const toW = (x, y, z) => V(x, y, z).applyQuaternion(bq).add(bp);
      const k = S.arm ?? 1;
      for (const side of ['R', 'L']) {
        const h = H[side], st = S[side];
        h.root.visible = !!st && !st.hide;
        if (!h.root.visible) continue;
        // bigger arms: thicker upper arm (most), forearm (less), hand (a little)
        h.upper.scale.set(k, k, 1); h.fore.scale.set(lerp(1, k, 0.75), lerp(1, k, 0.75), 1);
        h.hand.scale.setScalar(lerp(1, k, 0.22));
        h.sleeve.visible = S.sleeve !== false;
        const sw = 0.2 + 0.06 * (k - 1);
        const sh = st.sh ? st.sh.clone() : toW(h.m * sw, -0.3, 0.1);
        const pole = (st.pole ?? V(h.m * 0.9, -1, 0.25).applyQuaternion(bq)).clone();
        const elbow = place(h, sh, st, st.curl, pole);
        h.hand.updateMatrixWorld(true);
        const a = S.ache?.[side] ?? [0, 0];
        h.aches[0].position.copy(sh.clone().lerp(elbow, 0.12)); h.aches[1].position.copy(elbow);
        h.aches.forEach((g, i) => { g.visible = a[i] > 0.01; g.material.opacity = 0.55 * a[i]; g.scale.setScalar(k * (0.8 + 0.5 * a[i])); });
      }
      for (const name of Object.keys(P)) {
        const g = P[name].g, ps = S.props?.[name];
        g.visible = !!ps;
        if (!ps) continue;
        if (ps.hand) {
          const h = H[ps.hand]; h.hold.updateMatrixWorld(true);
          const off = ps.off ?? [0, 0, 0], r = ps.rot ?? [0, 0, 0];
          const local = new THREE.Object3D(); local.position.set(...off); local.rotation.set(...r); local.updateMatrix();
          tmpM.multiplyMatrices(h.hold.matrixWorld, local.matrix);
          tmpM.decompose(g.position, g.quaternion, g.scale);
        } else { g.position.copy(ps.pos); g.quaternion.copy(ps.quat ?? new THREE.Quaternion()); g.scale.setScalar(1); }
      }
      return {};
    },
  };
}
