// The thing outside. A tall, thin, dark blocky body (about 2.8 m) with long arms and long thin fingers,
// a blocky head with a hinged jaw (only ever seen as a shadow), and a FLAT CARD in front of the head that
// carries the printed face (faceprint.js). pose(P) takes plain numbers; paint(F) reprints the card.
import * as THREE from 'three';
import { M, rb, group } from './geo.js';
import { clamp, lerp, hash } from './kit.js';
import { CARD_VIEW } from './faceprint.js';

const BODY = '#0e0d10', BODY2 = '#141217';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------- the face card ----------------
// A flat card in front of the head. Its picture is printed by faceprint.js (a sculpted head, lit, then
// printed in dots); the card is wider and taller than the face so the print can melt into the dark.
export const CARD = { w: CARD_VIEW.w, h: CARD_VIEW.h };
const HEAD = { w: 0.24, h: 0.4 };                            // the skull block behind the card
function card(print) {
  const mat = new THREE.MeshBasicMaterial({ map: print.cardTexture, transparent: true, alphaTest: 0.02, fog: true, depthWrite: true });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CARD.w, CARD.h), mat);
  return { mesh };
}

// ---------------- the body ----------------
function limbBox(len, w, d, col) { const m = rb(w, len, d, col, 0, 0, 0, null, Math.min(w, d) * 0.25); m.geometry = m.geometry.clone(); m.geometry.translate(0, -len, 0); return m; }   // hangs down from its joint

function buildArm(parent) {
  const A = {};
  A.upper = limbBox(0.72, 0.085, 0.09, BODY); A.fore = limbBox(0.7, 0.07, 0.075, BODY);
  parent.add(A.upper, A.fore);
  A.hand = group(parent);
  rb(0.09, 0.13, 0.04, BODY2, 0, -0.13, 0, A.hand, 0.012);              // palm hangs below the wrist (local -y = fingers)
  A.fingers = [];
  for (let i = 0; i < 4; i++) {
    const j1 = group(A.hand, -0.036 + i * 0.024, -0.13, 0);
    const s1 = limbBox(0.24, 0.02, 0.022, BODY); j1.add(s1);
    const j2 = group(j1, 0, -0.24, 0);
    const s2 = limbBox(0.21, 0.017, 0.02, BODY); j2.add(s2);
    A.fingers.push({ j1, j2, s1, s2 });
  }
  const t1 = group(A.hand, 0.06, -0.05, 0.02); t1.add(limbBox(0.15, 0.014, 0.016, BODY)); t1.rotation.z = 0.5;
  return A;
}

export function buildMonster(scene, print) {
  const root = group(scene);
  const hips = group(root, 0, 1.36, 0);
  // legs: long, slightly bent, blocky
  const legs = [];
  for (const s of [-1, 1]) {
    const th = group(hips, s * 0.09, 0, 0); th.add(limbBox(0.7, 0.1, 0.11, BODY));
    const sh = group(th, 0, -0.68, 0); sh.add(limbBox(0.66, 0.085, 0.095, BODY));
    rb(0.11, 0.05, 0.26, BODY, 0, -0.68, 0.06, sh, 0.02);
    legs.push({ th, sh });
  }
  const spine = group(hips, 0, 0, 0);
  rb(0.3, 0.5, 0.18, BODY, 0, 0, 0, spine, 0.04);                       // belly (thin)
  const chest = group(spine, 0, 0.48, 0);
  rb(0.38, 0.42, 0.2, BODY2, 0, 0, 0, chest, 0.05);                     // chest and shoulders (narrow, bony)
  rb(0.46, 0.08, 0.18, BODY, 0, 0.34, 0, chest, 0.03);
  const neck = group(chest, 0, 0.4, 0.02);
  rb(0.08, 0.26, 0.08, BODY, 0, 0, 0, neck, 0.02);
  const head = group(neck, 0, 0.24, 0);
  rb(HEAD.w, 0.32, 0.27, BODY, 0, 0.12, 0, head, 0.04);                  // long skull (front is +z)
  const jaw = group(head, 0, 0.13, -0.1);                               // hinge near the back of the skull
  rb(0.21, 0.15, 0.26, BODY2, 0, -0.15, 0.1, jaw, 0.03);
  const fc = card(print);
  fc.mesh.position.set(0, 0.18, 0.36); head.add(fc.mesh);            // well in front, so the stooped chest never hides the chin           // in front of the jaw block
  const shoulders = { L: V(0.22, 0.36, 0), R: V(-0.22, 0.36, 0) };       // in chest space (+x is the monster's left)
  const arms = { L: buildArm(scene), R: buildArm(scene) };
  root.traverse((o) => { if (o.isMesh && o !== fc.mesh) { o.castShadow = true; o.receiveShadow = true; } });
  for (const a of Object.values(arms)) for (const part of [a.upper, a.fore, a.hand]) part.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  fc.mesh.castShadow = false;        // seen edge-on in the shadow shot; the jaw and skull make the shadow

  const tmp = new THREE.Vector3();
  // two-bone arm from the shoulder to a wrist target, elbow bent towards `pole`; fingers point along `fdir`
  function placeArm(A, sh, wrist, pole, fdir, curl, fingerLen) {
    const L1 = 0.72, L2 = 0.7, d = Math.min(L1 + L2 - 1e-3, sh.distanceTo(wrist));
    const dir = wrist.clone().sub(sh).normalize();
    const a = (L1 * L1 + d * d - L2 * L2) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const pl = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const elbow = sh.clone().addScaledVector(dir, a).addScaledVector(pl, h);
    const w = sh.clone().addScaledVector(dir, d);
    const aim = (m, from, to) => { m.position.copy(from); m.quaternion.setFromUnitVectors(V(0, -1, 0), to.clone().sub(from).normalize()); };
    aim(A.upper, sh, elbow); aim(A.fore, elbow, w);
    A.hand.position.copy(w);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), fdir.clone().normalize());
    // keep the palm facing roughly the pole side (so the fingers curl the right way)
    A.hand.quaternion.copy(q);
    A.fingers.forEach((f, i) => { f.j1.rotation.z = (i - 1.5) * 0.09; f.j1.rotation.x = curl; f.j2.rotation.x = curl * 1.3; f.s1.scale.y = fingerLen[0]; f.j2.position.y = -0.24 * fingerLen[0]; f.s2.scale.y = fingerLen[1]; f.s2.visible = fingerLen[1] > 0.02; });
  }

  return {
    root, head, card: fc, arms,
    // P: { pos, rotY, stoop (forward bend, rad), neck, turn (head yaw), tilt (head roll), nod, jaw (0..1),
    //      arms: { L/R: { wrist (world V3) | null, pole, fdir, curl, fingers: [a,b] } } }
    pose(P) {
      // cardOnly: just the face (hidden in a corner), no body
      const only = !!P.cardOnly;
      root.traverse((o) => { if (o.isMesh && o !== fc.mesh) o.visible = !only; });
      for (const A of Object.values(arms)) A.upper.visible = A.fore.visible = A.hand.visible = !only;
      root.position.copy(P.pos); root.rotation.set(0, P.rotY ?? 0, 0);
      const knee = P.knee ?? 0.08;
      legs.forEach((l) => { l.th.rotation.x = -knee * 0.6 + (P.stoop ?? 0) * 0.15; l.sh.rotation.x = knee * 1.2; });
      hips.position.y = 1.36 - 0.1 * knee;
      spine.rotation.x = (P.stoop ?? 0) * 0.45;
      chest.rotation.x = (P.stoop ?? 0) * 0.55;
      neck.rotation.x = (P.neck ?? 0);
      head.rotation.set(P.nod ?? 0, P.turn ?? 0, P.tilt ?? 0, 'YXZ');
      jaw.rotation.x = (P.jaw ?? 0) * 0.95;
      root.updateMatrixWorld(true);
      // cardAt: move the whole body so the face lands exactly there (easier than placing the feet)
      if (P.cardAt) { const cw = new THREE.Vector3(); fc.mesh.getWorldPosition(cw); root.position.add(P.cardAt.clone().sub(cw)); root.updateMatrixWorld(true); }
      const mouth = fc.mesh.localToWorld(V(0, -0.15, 0.02 - 0.115));       // (the shadow's hand target stays where it was approved)
      for (const side of ['L', 'R']) {
        const A = arms[side], a = P.arms?.[side] ?? {};
        const sh = shoulders[side].clone(); chest.localToWorld(sh);
        const down = V(0, -1, 0);
        const wrist = (typeof a.wrist === 'object' && a.wrist) || sh.clone().add(V(0, -1.36, 0)).add(V(side === 'L' ? 0.06 : -0.06, 0, 0.08).applyAxisAngle(V(0, 1, 0), P.rotY ?? 0));
        const pole = (a.pole ?? V(0, 0, -1).applyAxisAngle(V(0, 1, 0), P.rotY ?? 0)).clone();
        const wr = typeof a.wrist === 'function' ? a.wrist(mouth) : wrist;
        placeArm(A, sh, wr, pole, a.fdir ?? down, a.curl ?? 0.15, a.fingers ?? [1, 1]);
      }
      return { mouth };
    },
    paint(F) { print.toCard(F); },
    set visible(v) { root.visible = v; arms.L.upper.visible = arms.L.fore.visible = arms.L.hand.visible = v; arms.R.upper.visible = arms.R.fore.visible = arms.R.hand.visible = v; },
  };
}
