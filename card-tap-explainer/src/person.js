// Blocky people, the series' look (after buildPerson in red-team-explainer/src/models.js), sized
// in millimetres, with two-part arms that can reach for a point and proper blocky hands.
// The group's origin is between the feet; the face looks along +z.
import * as THREE from 'three';
import { PAL } from './materials.js';
import { box, put } from './geo.js';

const LOOKS = {
  customer: { torso: PAL.coat, cuff: PAL.coatDark, legs: PAL.jeans, skin: PAL.skin, hair: PAL.hair, top: 'hair', collar: PAL.shirt },
  barista: { torso: PAL.shirt, cuff: PAL.shirt, legs: PAL.apron, skin: PAL.skinDark, hair: PAL.hair, top: 'cap', apron: PAL.apron },
};
const S = 870;                         // metres -> millimetres, and 0.87 of the old 2 m people: about 1.75 m tall
const UPPER = 0.31 * S, FORE = 0.29 * S;

/** A blocky hand in its own frame: the wrist at the origin, the fingers pointing along -x, the palm facing -y.
 *  hold: true = thumb and fingers closed round something thin lying in the y = 0 plane at x < 0 (a card). */
export function buildHand(skin, cuff, hold = true) {
  const g = new THREE.Group();
  if (hold) {
    put(g, box(50, 24, 72, skin), -36, -4, 0);                                            // palm, just behind the card's end
    for (let i = 0; i < 4; i++) put(g, box(26, 12, 14, skin), -73 + (i === 0 || i === 3 ? 5 : 0), -7.5, -25 + i * 16.5);    // fingers under the card
    put(g, box(24, 10, 16, skin), -70, 5.6, -26);                                          // thumb on top of it
  } else {
    put(g, box(62, 26, 78, skin), -38, 0, 0);
    for (let i = 0; i < 4; i++) put(g, box(40, 16, 16, skin), -88 + (i === 0 || i === 3 ? 5 : 0), -2, -27 + i * 18);
    put(g, box(34, 16, 18, skin), -50, 0, -46);
  }
  put(g, box(30, 44, 84, cuff), 4, -2, 0);                                                // sleeve cuff
  return g;
}

export function buildPerson(kind, opts = {}) {
  const L = { ...LOOKS[kind], ...opts };
  const g = new THREE.Group();
  const m = new THREE.Group(); m.scale.setScalar(S); g.add(m);                          // the body, built in metres
  const limb = (w, h, d, color, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); put(p, box(w, h, d, color), 0, -h / 2, 0); m.add(p); return p; };
  const legL = limb(0.25, 0.8, 0.27, L.legs, -0.16, 0.8), legR = limb(0.25, 0.8, 0.27, L.legs, 0.16, 0.8);
  for (const leg of [legL, legR]) put(leg, box(0.28, 0.12, 0.34, PAL.shoe), 0, -0.74, 0.03);
  const body = new THREE.Group(); m.add(body);
  put(body, box(0.62, 0.72, 0.36, L.torso), 0, 1.16, 0);
  put(body, box(0.44, 0.44, 0.42, L.skin), 0, 1.76, 0);
  if (L.collar) { put(body, box(0.3, 0.12, 0.04, L.collar), 0, 1.46, 0.18); put(body, box(0.05, 0.62, 0.04, PAL.coatDark), 0, 1.15, 0.185); }
  if (L.apron) { put(body, box(0.5, 0.86, 0.04, L.apron), 0, 1.02, 0.2); put(body, box(0.06, 0.3, 0.03, L.apron), -0.18, 1.4, 0.2); put(body, box(0.06, 0.3, 0.03, L.apron), 0.18, 1.4, 0.2); }
  // a plain blocky face: block eyes with a small glint, chunky brows, a mouth line (raised a little off the head)
  const eyeC = 0x1a1418;
  for (const sx of [-1, 1]) {
    put(body, box(0.07, 0.075, 0.02, eyeC), sx * 0.1, 1.79, 0.22);
    put(body, box(0.024, 0.024, 0.01, PAL.white), sx * 0.1 + 0.017, 1.808, 0.235);
    put(body, box(0.115, 0.032, 0.026, L.hair), sx * 0.1, 1.865, 0.223);
  }
  const mouth = put(body, box(0.1, 0.022, 0.016, eyeC), 0, 1.68, 0.218);
  const smile = new THREE.Group(); body.add(smile);
  put(smile, box(0.09, 0.024, 0.016, eyeC), 0, 1.668, 0.218);
  for (const sx of [-1, 1]) put(smile, box(0.026, 0.024, 0.016, eyeC), sx * 0.056, 1.688, 0.218);
  smile.visible = false;
  if (L.top === 'cap') {
    put(body, box(0.48, 0.14, 0.46, PAL.apron), 0, 2.02, 0);
    put(body, box(0.44, 0.05, 0.2, PAL.apron), 0, 1.97, 0.3);
    put(body, box(0.48, 0.2, 0.1, L.hair), 0, 1.86, -0.2);
  } else {
    put(body, box(0.48, 0.16, 0.46, L.hair), 0, 2.02, -0.01);
    put(body, box(0.48, 0.3, 0.12, L.hair), 0, 1.86, -0.2);
    put(body, box(0.06, 0.16, 0.3, L.hair), -0.23, 1.88, -0.04); put(body, box(0.06, 0.16, 0.3, L.hair), 0.23, 1.88, -0.04);
  }

  // arms: upper arm, forearm and hand, posed in the person's own frame (mm) each time
  const arms = {};
  for (const side of [-1, 1]) {
    const upper = new THREE.Group(), fore = new THREE.Group();
    put(upper, box(0.16 * S, UPPER + 20, 0.17 * S, L.torso), 0, -UPPER / 2, 0);
    put(fore, box(0.14 * S, FORE, 0.15 * S, L.torso), 0, -FORE / 2, 0);
    const hand = buildHand(L.skin, L.cuff, false), handHold = buildHand(L.skin, L.cuff, true);
    g.add(upper, fore, hand, handHold);
    arms[side] = { upper, fore, hand, handHold, shoulder: new THREE.Vector3(side * 0.42 * S, 1.5 * S, 0) };
  }
  const p = { group: g, body, legL, legR, arms };
  p.setSmile = (on) => { smile.visible = !!on; mouth.visible = !on; };
  const v = new THREE.Vector3(), w = new THREE.Vector3(), e = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const aim = (obj, a, b) => { obj.position.copy(a); q.setFromUnitVectors(DOWN, v.copy(b).sub(a).normalize()); obj.quaternion.copy(q); };

  /** Pose one arm so the wrist lands on `wrist` (person frame, mm). handQ: the hand's turn (person frame); hold: closed round a card. */
  function reach(side, wrist, handQ, hold, poleIn = null) {
    const A = arms[side], sh = A.shoulder.clone().add(new THREE.Vector3(0, body.position.y * S, 0));
    const d = v.copy(wrist).sub(sh), len = Math.min(d.length(), (UPPER + FORE) * 0.999);
    d.normalize();
    // the elbow bends down and out to the side
    const pole = poleIn ? w.set(side * poleIn[0], poleIn[1], poleIn[2]).normalize() : w.set(side * 0.5, -1, -0.25).normalize();
    pole.sub(d.clone().multiplyScalar(pole.dot(d))).normalize();
    const a = (UPPER * UPPER + len * len - FORE * FORE) / (2 * UPPER * len);
    const along = UPPER * a, up = Math.sqrt(Math.max(0, UPPER * UPPER - along * along));
    const elbow = e.copy(sh).addScaledVector(d, along).addScaledVector(pole, up);
    const wr = sh.clone().addScaledVector(d, len);
    aim(A.upper, sh, elbow); aim(A.fore, elbow, wr);
    A.hand.visible = !hold; A.handHold.visible = !!hold;
    const h = hold ? A.handHold : A.hand;
    h.position.copy(wr);
    if (handQ) h.quaternion.copy(handQ);
    else { m4.lookAt(elbow, wr, new THREE.Vector3(side, 0, 0)); h.quaternion.setFromRotationMatrix(m4).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)); }
  }
  /** arms hanging by the side */
  function rest(side, swing = 0) {
    const A = arms[side];
    reach(side, A.shoulder.clone().add(new THREE.Vector3(side * 30, -(UPPER + FORE) * 0.97, 60 + swing)), null, false);
  }

  /** x,y,z,ry: where they stand (world, mm). walk: grows as they walk. left/right: { wrist, handQ, hold } or null = hanging. */
  p.pose = ({ x = 0, y = 0, z = 0, ry = 0, walk = null, visible = true, left = null, right = null, lean = 0 }) => {
    g.visible = visible; g.position.set(x, y, z); g.rotation.y = ry;
    const sw = walk === null ? 0 : Math.sin(walk * 7) * 0.6;
    legL.rotation.x = sw; legR.rotation.x = -sw;
    body.position.y = walk !== null ? Math.abs(Math.sin(walk * 7)) * 0.04 : 0;
    body.rotation.x = lean;
    for (const [side, r] of [[-1, left], [1, right]]) {
      if (r) reach(side, r.wrist, r.handQ, r.hold, r.pole);
      else rest(side, side * sw * 120);
    }
    return p;
  };
  /** turn a world point / quaternion into the person's own frame (call after pose) */
  p.toLocal = (pt) => { g.updateMatrixWorld(true); return g.worldToLocal(pt.clone()); };
  p.qToLocal = (qw) => { const gq = new THREE.Quaternion(); g.getWorldQuaternion(gq); return gq.invert().multiply(qw); };
  return p;
}
