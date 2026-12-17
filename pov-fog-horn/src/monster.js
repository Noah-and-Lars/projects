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
// Not blocks: the creature's real shape, so its shadow is its own. Rounded bone-like limbs with knobby joints,
// a rib cage, a ridge of vertebrae down the back, and the SAME head as the printed face (faceprint.js: same
// proportions, same scale), so in profile the shadow shows its skull, brow, nose, lips and long hanging jaw.
const SPHERE = new THREE.SphereGeometry(1, 22, 16);
function ell(rx, ry, rz, col, x, y, z, parent) { const m = new THREE.Mesh(SPHERE, M(col, { flatShading: false })); m.scale.set(rx, ry, rz); m.position.set(x, y, z); if (parent) parent.add(m); return m; }
// a bone hanging down from its joint: a tapering shaft with a knob at the joint
function bone(len, r0, r1, col, knob = 1.35) {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(r0, r1, len, 12, 1); geo.translate(0, -len / 2, 0);
  g.add(new THREE.Mesh(geo, M(col, { flatShading: false })));
  ell(r0 * knob, r0 * knob, r0 * knob, col, 0, 0, 0, g);
  ell(r1, r1, r1, col, 0, -len, 0, g);
  return g;
}

function buildArm(parent) {
  const A = {};
  A.upper = bone(0.72, 0.034, 0.026, BODY, 1.6); A.fore = bone(0.7, 0.027, 0.019, BODY, 1.5);
  parent.add(A.upper, A.fore);
  A.hand = group(parent);
  ell(0.044, 0.07, 0.017, BODY2, 0, -0.07, 0, A.hand);                  // a long flat palm below the wrist (local -y = fingers)
  A.fingers = [];
  for (let i = 0; i < 4; i++) {
    const j1 = group(A.hand, -0.036 + i * 0.024, -0.13, 0);
    const s1 = bone(0.24, 0.0105, 0.0078, BODY, 1.45); j1.add(s1);
    const j2 = group(j1, 0, -0.24, 0);
    const s2 = bone(0.21, 0.0078, 0.0035, BODY, 1.5); j2.add(s2);
    A.fingers.push({ j1, j2, s1, s2 });
  }
  const t1 = group(A.hand, 0.05, -0.04, 0.015); t1.add(bone(0.15, 0.009, 0.004, BODY)); t1.rotation.z = 0.5;
  return A;
}

export function buildMonster(scene, print) {
  const root = group(scene);
  const hips = group(root, 0, 1.36, 0);
  ell(0.13, 0.085, 0.085, BODY, 0, 0.02, 0, hips);                       // pelvis
  // legs: long thin bones, slightly bent
  const legs = [];
  for (const s of [-1, 1]) {
    const th = group(hips, s * 0.09, 0, 0); th.add(bone(0.7, 0.05, 0.036, BODY, 1.25));
    const sh = group(th, 0, -0.68, 0); sh.add(bone(0.66, 0.036, 0.026, BODY, 1.4));
    ell(0.045, 0.03, 0.13, BODY, 0, -0.67, 0.07, sh);
    legs.push({ th, sh });
  }
  const spine = group(hips, 0, 0, 0);
  ell(0.1, 0.27, 0.075, BODY, 0, 0.26, 0, spine);                        // a thin waist
  for (let i = 0; i < 5; i++) ell(0.02, 0.026, 0.022, BODY, 0, 0.08 + i * 0.09, -0.07, spine);   // vertebrae
  const chest = group(spine, 0, 0.48, 0);
  ell(0.165, 0.23, 0.105, BODY2, 0, 0.19, 0, chest);                     // rib cage
  for (let i = 0; i < 5; i++) ell(0.021, 0.028, 0.024, BODY, 0, 0.02 + i * 0.085, -0.1 - 0.012 * Math.sin(i * 0.8), chest);
  { const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 10), M(BODY, { flatShading: false })); cl.rotation.z = Math.PI / 2; cl.position.set(0, 0.36, 0); chest.add(cl); }   // collarbones
  for (const s of [-1, 1]) ell(0.05, 0.048, 0.05, BODY, s * 0.22, 0.36, 0, chest);    // shoulder knobs
  const neck = group(chest, 0, 0.4, 0.02);
  { const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.3, 12), M(BODY, { flatShading: false })); nk.position.set(0, 0.13, 0); neck.add(nk); }
  const head = group(neck, 0, 0.24, 0);
  // the head: the printed face's own skull (faceprint.js), life-size x 1.9; its centre sits at eye height
  const SC = 1.9, H0 = V(0, 0.18, 0.08), LONG = 1.3;
  const hp = (x, y, z) => { const yy = y < -0.03 ? -0.03 + (y + 0.03) * LONG : y; return [H0.x + x * SC, H0.y + yy * SC, H0.z + z * SC]; };
  const he = (rx, ry, rz, x, y, z, parent = head, col = BODY) => ell(rx * SC, ry * SC, rz * SC, col, ...hp(x, y, z), parent);
  he(0.077, 0.096, 0.096, 0, 0.035, -0.018);                              // cranium
  he(0.062, 0.09, 0.066, 0, -0.03, 0.018);                                // face
  he(0.05, 0.011, 0.013, 0, 0.02, 0.072);                                 // brow ridge
  he(0.0095, 0.024, 0.014, 0, -0.016, 0.092);                             // nose bridge
  he(0.0115, 0.0115, 0.0115, 0, -0.03, 0.104);                            // nose tip
  he(0.022, 0.007, 0.011, 0, -0.058, 0.084);                              // upper lip
  for (const s of [-1, 1]) he(0.007, 0.028, 0.016, s * 0.078, -0.008, -0.012);   // ears
  // the long jaw: hinged below the ear, hanging a little open; it swings down to bite
  const hinge = hp(0, -0.04, -0.02);
  const jaw = group(head, ...hinge);
  const jp = (x, y, z) => { const p3 = hp(x, y, z); return [p3[0] - hinge[0], p3[1] - hinge[1], p3[2] - hinge[2]]; };
  ell(0.052 * SC, 0.034 * SC * LONG, 0.054 * SC, BODY2, ...jp(0, -0.084, 0.014), jaw);
  ell(0.024 * SC, 0.024 * SC, 0.024 * SC, BODY2, ...jp(0, -0.104, 0.05), jaw);       // chin
  ell(0.02 * SC, 0.007 * SC, 0.011 * SC, BODY2, ...jp(0, -0.079, 0.08), jaw);        // lower lip
  const headMeshes = []; head.traverse((o) => { if (o.isMesh) headMeshes.push(o); });
  const fc = card(print);
  fc.mesh.position.set(0, 0.18, 0.36); head.add(fc.mesh);            // well in front, so the stooped chest never hides the chin
  const shoulders = { L: V(0.22, 0.36, 0), R: V(-0.22, 0.36, 0) };       // in chest space (+x is the monster's left)
  const arms = { L: buildArm(scene), R: buildArm(scene) };
  root.traverse((o) => { if (o.isMesh && o !== fc.mesh) { o.castShadow = true; o.receiveShadow = true; } });
  for (const a of Object.values(arms)) for (const part of [a.upper, a.fore, a.hand]) part.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  fc.mesh.castShadow = false;        // seen edge-on in the shadow shot; the skull and jaw make the shadow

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
      if (P.hideHead) for (const m of headMeshes) m.visible = false;       // the printed face stands in for the modelled head
      root.position.copy(P.pos); root.rotation.set(0, P.rotY ?? 0, 0);
      const knee = P.knee ?? 0.08;
      legs.forEach((l) => { l.th.rotation.x = -knee * 0.6 + (P.stoop ?? 0) * 0.15; l.sh.rotation.x = knee * 1.2; });
      hips.position.y = 1.36 - 0.1 * knee;
      spine.rotation.x = (P.stoop ?? 0) * 0.45;
      chest.rotation.x = (P.stoop ?? 0) * 0.55;
      jaw.rotation.x = 0.1 + (P.jaw ?? 0) * 0.6;
      // cardAt: move the whole body so the face lands exactly there (easier than placing the feet). The body is
      // placed from the pose WITHOUT the neck snap, so a snap bends the neck instead of dragging the body around.
      if (P.cardAt) {
        neck.rotation.set(P.neck ?? 0, 0, 0); head.rotation.set(P.nod ?? 0, P.turn ?? 0, P.tilt ?? 0, 'YXZ'); root.updateMatrixWorld(true);
        const cw = new THREE.Vector3(); fc.mesh.getWorldPosition(cw); root.position.add(P.cardAt.clone().sub(cw));
      }
      // neckRoll: the neck itself bends sideways from the shoulders (a snap), the head going with it, still attached
      neck.rotation.set(P.neck ?? 0, 0, P.neckRoll ?? 0, 'XYZ');
      head.rotation.set(P.nod ?? 0, P.turn ?? 0, (P.tilt ?? 0) + (P.headRoll ?? 0), 'YXZ');
      root.updateMatrixWorld(true);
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
    // pale: its skin can be seen (grey, like the printed face); otherwise near black (a shadow-caster only)
    skin(pale) { M(BODY, { flatShading: false }).color.set(pale ? '#75736d' : BODY); M(BODY2, { flatShading: false }).color.set(pale ? '#827f79' : BODY2); },
    set visible(v) { root.visible = v; arms.L.upper.visible = arms.L.fore.visible = arms.L.hand.visible = v; arms.R.upper.visible = arms.R.fore.visible = arms.R.hand.visible = v; },
  };
}
