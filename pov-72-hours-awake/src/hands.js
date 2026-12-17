// Your own arms (hoodie sleeves) and bare blocky hands, plus the things you hold: phone, mug, cereal box,
// toothbrush, rubber duck. A two-bone arm runs from a shoulder below the view to the wrist; each finger
// curls by pose. shots.js says where each palm is and which way it faces; this file only builds and poses.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, GLOW, rb, cy, ball, group } from './geo.js';
import { mugMesh } from './flat.js';
import { lerp } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CURL = { // [index, middle, ring, little, thumb] curl (0 straight .. ~1.6 fist)
  relax: [0.35, 0.45, 0.5, 0.55, 0.3], grip: [1.25, 1.3, 1.35, 1.4, 0.9], point: [0.05, 1.45, 1.5, 1.55, 0.9],
  flat: [0.05, 0.05, 0.08, 0.1, 0.15], phone: [1.05, 1.1, 1.15, 1.2, 0.15], wave: [0.0, 0.0, 0.05, 0.1, 0.25], fist: [1.5, 1.55, 1.55, 1.6, 1.1],
  pinch: [0.8, 1.2, 1.35, 1.45, 0.7], limp: [0.5, 0.6, 0.65, 0.7, 0.4],
};
const SK = '#f0bd95', SKd = '#e2a57d', HO = '#f0a63a', CUFF = '#d98d26';

function limb(len, w, col) { const g = new RoundedBoxGeometry(w, w * 0.92, len, 2, w * 0.32); g.translate(0, 0, len / 2); return new THREE.Mesh(g, M(col)); }

function buildHand(side) {
  const m = side === 'R' ? 1 : -1;
  const root = group(null);
  const upper = limb(0.31, 0.13, HO), fore = limb(0.27, 0.12, HO);
  root.add(upper, fore);
  // hand: local +y = fingers, +z = back of the hand, -z = palm; thumb on the -x side for the right hand
  const hand = group(root);
  const cuff = rb(0.105, 0.07, 0.085, CUFF, 0, -0.085, 0, hand, 0.025);       // ribbed sleeve cuff over the wrist
  for (let i = 0; i < 3; i++) rb(0.108, 0.008, 0.088, '#c97f1f', 0, -0.075 + i * 0.02, 0, hand, 0.003);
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
  const hold = group(hand, 0, 0.05, -0.017);                                  // the palm centre, where held things go
  return { root, upper, fore, hand, fingers, thumb: [t1, t2], m, hold };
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
function cereal() {
  const g = group(null);
  const cv = document.createElement('canvas'); cv.width = 200; cv.height = 280; const c = cv.getContext('2d');
  c.fillStyle = '#f6a23c'; c.fillRect(0, 0, 200, 280);
  c.fillStyle = '#e8574b'; c.fillRect(0, 0, 200, 70);
  c.fillStyle = '#fff'; c.font = '800 38px Inter'; c.textAlign = 'center'; c.fillText('LOOPS', 100, 50);
  c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(100, 200, 70, 34, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#5c8ecb'; c.beginPath(); c.ellipse(100, 205, 70, 30, 0, 0, Math.PI); c.fill();
  for (const [x, y, col] of [[70, 185, '#e8574b'], [100, 178, '#f2d14b'], [130, 188, '#7cc6a4'], [88, 196, '#b48ad6'], [118, 198, '#e8574b']]) { c.strokeStyle = col; c.lineWidth = 8; c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.stroke(); }
  c.fillStyle = '#fff'; c.font = '700 18px Inter'; c.fillText('crunchy oat rings', 100, 100);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace;
  const front = new THREE.MeshLambertMaterial({ map: tex });
  const side = M('#e8574b');
  const geo = new THREE.BoxGeometry(0.2, 0.28, 0.07); geo.translate(0, 0.14, 0);
  const box = new THREE.Mesh(geo, [side, side, side, side, front, front]); box.scale.setScalar(0.88); g.add(box);
  return { g };
}
function toothbrush() {
  const g = group(null);                                                    // along +x, bristles at the +x end facing +y
  rb(0.17, 0.012, 0.016, '#5c8ecb', 0.06, -0.006, 0, g, 0.005).rotation.z = 0;
  rb(0.03, 0.014, 0.012, '#ffffff', 0.13, 0.004, 0, g, 0.003);
  const foam = group(g, 0.13, 0.016, 0);
  for (const [x, z] of [[-0.01, 0], [0.01, 0.005], [0, -0.006]]) ball(0.009, '#ffffff', x, 0, z, foam, 0);
  return { g, foam };
}
function duck() {
  const g = group(null);
  rb(0.09, 0.06, 0.07, '#ffd43b', 0, -0.03, 0, g, 0.025); rb(0.05, 0.05, 0.05, '#ffd43b', 0.03, 0.02, 0, g, 0.02); rb(0.025, 0.012, 0.03, '#f08a4b', 0.065, 0.035, 0, g, 0.004);
  ball(0.006, '#2d2a32', 0.05, 0.055, 0.02, g, 0); ball(0.006, '#2d2a32', 0.05, 0.055, -0.02, g, 0);
  return { g };
}
// an energy drink can (a made-up brand): lime and dark blue, a lightning bolt, "ZAP"
function can() {
  const g = group(null);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160; const c = cv.getContext('2d');
  c.fillStyle = '#1f2a5c'; c.fillRect(0, 0, 256, 160);
  c.fillStyle = '#b8f23a'; c.fillRect(0, 0, 256, 22); c.fillRect(0, 138, 256, 22);
  for (const x0 of [10, 138]) {
    c.fillStyle = '#b8f23a'; c.beginPath(); c.moveTo(x0 + 40, 30); c.lineTo(x0 + 18, 82); c.lineTo(x0 + 36, 82); c.lineTo(x0 + 26, 130); c.lineTo(x0 + 58, 70); c.lineTo(x0 + 40, 70); c.lineTo(x0 + 52, 30); c.closePath(); c.fill();
    c.fillStyle = '#ffffff'; c.font = '900 34px Inter'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('ZAP', x0 + 58, 84);
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.11, 18, 1, true), new THREE.MeshLambertMaterial({ map: tex }));
  body.position.y = 0.062; g.add(body);
  cy(0.029, 0.033, 0.008, '#c9cfd6', 0, 0, 0, g, 18);                       // bottom rim
  cy(0.028, 0.033, 0.01, '#c9cfd6', 0, 0.117, 0, g, 18);                    // top shoulder
  cy(0.028, 0.028, 0.004, '#dde2e7', 0, 0.127, 0, g, 18);                   // lid
  const tab = rb(0.012, 0.003, 0.022, '#b0b8c0', 0, 0.131, 0.006, g, 0.001);
  const hole = rb(0.012, 0.002, 0.014, '#1a1d22', 0, 0.1305, -0.012, g, 0.001);
  return { g, tab, hole };
}
// legs in pyjama trousers, for when you sit or lie down
function legs() {
  const g = group(null);
  const PJ = '#8fa8d8';
  const parts = [];
  for (const s of [-1, 1]) {
    const thigh = limb(0.42, 0.15, PJ), shin = limb(0.42, 0.13, PJ);
    const foot = rb(0.1, 0.07, 0.24, '#f2b134', 0, -0.035, 0.08, null, 0.03);
    g.add(thigh, shin, foot); parts.push({ s, thigh, shin, foot });
  }
  return { g, parts };
}

export function buildHands(scene) {
  const H = { R: buildHand('R'), L: buildHand('L') };
  scene.add(H.R.root, H.L.root);
  const P = { phone: phone(), mug: { g: mugMesh('#f2b134') }, cereal: cereal(), brush: toothbrush(), duck: duck(), can: can() };
  const mugCols = ['#f2b134', '#5c8ecb', '#e56b6f', '#7cc6a4'];
  for (const k of Object.keys(P)) scene.add(P[k].g);
  const LG = legs(); scene.add(LG.g);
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
  }
  const tmpM = new THREE.Matrix4();
  // S: { body: {pos, quat}, R/L: {p, f, b, curl, hide}, props: {name: {hand, off, rot} | {pos, quat} }, legs }
  return {
    P,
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
      for (const k of Object.keys(P)) {
        const g = P[k].g, ps = S.props?.[k];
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
      if (S.mugCol) P.mug.g.children[0].material = M(S.mugCol);
      if (P.brush.foam) P.brush.foam.visible = !!S.props?.brush?.foam;
      P.can.hole.visible = !!S.props?.can?.open; P.can.tab.rotation.x = S.props?.can?.open ? -0.5 : 0;
      // legs
      LG.g.visible = !!S.legs;
      if (S.legs) {
        for (const p of LG.parts) {
          const hip = toW(p.s * 0.1, S.legs.hipY, S.legs.hipZ);
          const knee = hip.clone().add(S.legs.thigh.clone().applyQuaternion(S.legs.q)).add(V(p.s * 0.1 * S.legs.spread, 0, 0).applyQuaternion(S.legs.q));
          const foot = knee.clone().add(S.legs.shin.clone().applyQuaternion(S.legs.q));
          p.thigh.position.copy(hip); p.thigh.lookAt(knee); p.thigh.scale.z = hip.distanceTo(knee) / 0.42;
          p.shin.position.copy(knee); p.shin.lookAt(foot); p.shin.scale.z = knee.distanceTo(foot) / 0.42;
          p.foot.position.copy(foot); p.foot.quaternion.copy(S.legs.q);
        }
      }
      return { mugCols };
    },
  };
}
