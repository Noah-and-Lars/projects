// Blocky people: students sitting at desks and the teacher standing. Plain blocky faces (two eyes, a mouth)
// that go wide-eyed when surprised, and hair that the sneeze can blow flat.
// A person stands at its group's origin and faces -z. pose() sets everything from a few numbers.
import * as THREE from 'three';
import { M, rb, group } from './geo.js';
import { lerp, clamp } from './kit.js';

const PI = Math.PI;
const SKINS = ['#f0bd95', '#c98c62', '#8d5a3b', '#e7b38a', '#f5cba7', '#a86b45'];
const limbGeo = (len, w, d) => { const g = new THREE.BoxGeometry(w, len, d); g.translate(0, -len / 2, 0); return g; };
function limb(parent, len, w, col, x, y, z) { const piv = group(parent, x, y, z); const m = new THREE.Mesh(limbGeo(len, w, w * 0.9), M(col)); piv.add(m); return { piv, m }; }

// hair styles, built on the head (head is 0.26 wide, top at y 0.28, face towards -z)
function hair(head, style, col) {
  const h = group(head, 0, 0.28, 0.0);                         // pivot at the top of the head; blowing scales/skews this
  const add = (w, hh, d, x, y, z, r = 0.04) => rb(w, hh, d, col, x, y, z, h, r);
  if (style === 'tall') { add(0.36, 0.26, 0.34, 0, -0.06, 0.02, 0.11); add(0.26, 0.1, 0.26, 0, 0.18, 0.02, 0.05); }   // a big round tall hairdo
  else if (style === 'bob') { add(0.3, 0.1, 0.3, 0, -0.04, 0.01); add(0.31, 0.24, 0.08, 0, -0.26, 0.12); for (const s of [-1, 1]) add(0.05, 0.24, 0.26, s * 0.15, -0.26, 0.02, 0.02); }
  else if (style === 'spiky') { add(0.28, 0.06, 0.28, 0, -0.02, 0.01); for (let i = 0; i < 5; i++) { const m = add(0.06, 0.13, 0.06, -0.1 + i * 0.05, 0.02, (i % 2) * 0.06 - 0.03, 0.02); m.rotation.z = (i - 2) * 0.18; } }
  else if (style === 'bun') { add(0.29, 0.08, 0.29, 0, -0.03, 0.01); rb(0.14, 0.12, 0.14, col, 0, 0.03, 0.07, h, 0.05); add(0.3, 0.16, 0.06, 0, -0.18, 0.13); }
  else if (style === 'pony') { add(0.29, 0.09, 0.29, 0, -0.04, 0.01); add(0.3, 0.2, 0.06, 0, -0.22, 0.12); rb(0.08, 0.26, 0.08, col, 0, -0.3, 0.2, h, 0.03); }
  else { add(0.28, 0.07, 0.28, 0, -0.03, 0.005); add(0.285, 0.12, 0.05, 0, -0.14, 0.12); }   // short
  return h;
}

export function buildPerson(parent, { skin = 0, hairStyle = 'short', hairCol = '#3a2a22', shirt = '#5c8ecb', trousers = '#3d4a66', standing = false, tall = 1 } = {}) {
  const root = group(parent);
  const body = group(root);                                    // turns (twist) and leans
  const SK = SKINS[skin % SKINS.length];
  const hipY = standing ? 0.92 * tall : 0.47;
  const hips = group(body, 0, hipY, 0);
  rb(0.36, 0.14, 0.24, trousers, 0, -0.04, 0, hips, 0.04);
  const torso = group(hips, 0, 0.08, 0);
  rb(0.4, 0.48 * tall, 0.24, shirt, 0, 0, 0, torso, 0.06);
  const neckY = 0.48 * tall + 0.02;
  const headPiv = group(torso, 0, neckY, 0);
  rb(0.1, 0.06, 0.1, SK, 0, -0.02, 0, headPiv, 0.02);
  const head = group(headPiv, 0, 0.02, 0);
  rb(0.26, 0.28, 0.26, SK, 0, 0, 0, head, 0.06);
  // face (on the -z side): eyes, brows, mouth
  const eyes = [-1, 1].map((s) => rb(0.035, 0.04, 0.012, '#2d2a32', s * 0.058, 0.13, -0.132, head, 0.01));
  const whites = [-1, 1].map((s) => rb(0.06, 0.06, 0.008, '#ffffff', s * 0.058, 0.12, -0.128, head, 0.015));
  const brows = [-1, 1].map((s) => rb(0.06, 0.012, 0.01, '#3a2a22', s * 0.058, 0.19, -0.133, head, 0.004));
  const mouth = rb(0.07, 0.016, 0.012, '#7a3b35', 0, 0.06, -0.132, head, 0.006);
  rb(0.03, 0.045, 0.03, SK, 0, 0.1, -0.14, head, 0.012);       // nose
  const hr = hair(head, hairStyle, hairCol);
  // arms: shoulder pivots; each arm = upper + fore (fore hangs off the end of upper)
  const arms = [-1, 1].map((s) => {
    const up = limb(torso, 0.27 * tall, 0.1, shirt, s * 0.25, 0.42 * tall, 0);
    const fo = limb(up.piv, 0.25 * tall, 0.09, shirt, 0, -0.27 * tall, 0);
    fo.piv.children[0].material = M(shirt);
    const hand = rb(0.08, 0.09, 0.05, SK, 0, -0.27 * tall, 0, fo.piv, 0.02);
    return { s, up: up.piv, fo: fo.piv, hand };
  });
  // legs: thigh and shin
  const legs = [-1, 1].map((s) => {
    const th = limb(hips, 0.44 * tall, 0.14, trousers, s * 0.1, -0.03, 0);
    const sh = limb(th.piv, 0.44 * tall, 0.12, trousers, 0, -0.44 * tall, 0);
    rb(0.11, 0.07, 0.22, '#2a2b30', 0, -0.47 * tall, -0.05, sh.piv, 0.03);
    return { s, th: th.piv, sh: sh.piv };
  });
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, body, hips, torso, headPiv, head, eyes, whites, brows, mouth, hair: hr, arms, legs, standing, hairStyle };
}

// p: { twist, headYaw, headPitch, lean, surprise 0..1, blow 0..1 (hair swept away from bx/bz world dir), blowYaw,
//      arms: [{sh: [forward, out], el (bend, + = forearm forward/up)}] (left, right), walk (phase, standing only), legsSit 0..1, shake }
export function pose(P, p) {
  P.body.rotation.set(0, 0, 0);
  P.torso.rotation.set(-(p.lean ?? 0), p.twist ?? 0, 0, 'YXZ');
  P.headPiv.rotation.set(p.headPitch ?? 0, p.headYaw ?? 0, p.headRoll ?? 0, 'YXZ');
  const sp = clamp(p.surprise ?? 0);
  P.whites.forEach((w) => { w.visible = sp > 0.05; w.scale.setScalar(lerp(0.6, 1.25, sp)); });
  P.eyes.forEach((e) => { e.scale.set(lerp(1, 0.75, sp), lerp(1, 0.75, sp), 1); e.position.z = sp > 0.05 ? -0.136 : -0.132; });
  P.brows.forEach((b) => { b.position.y = 0.19 + 0.035 * sp; });
  P.mouth.scale.set(lerp(1, 0.75, sp), lerp(1, 3.6, sp), 1);
  // hair blown: turned so it streams downwind (windYaw = the wind's direction in the head's own frame, 0 = towards its back),
  // squashed flat and stretched out behind
  const bl = clamp(p.blow ?? 0);
  const h = P.hair, wy = p.windYaw ?? 0;
  h.rotation.set(-0.25 * bl, wy * bl, 0, 'YXZ');
  h.scale.set(1 + 0.1 * bl, lerp(1, P.hairStyle === 'tall' ? 0.35 : 0.6, bl), 1 + 0.9 * bl);
  h.position.set(0.07 * bl * Math.sin(wy), 0.28 - 0.025 * bl, 0.07 * bl * Math.cos(wy));
  // arms
  const A = p.arms ?? [{ sh: [0.45, 0.08], el: 1.0 }, { sh: [0.45, 0.08], el: 1.0 }];
  P.arms.forEach((a, i) => { const q = A[i]; a.up.rotation.set(q.sh[0], q.shY ?? 0, a.s * (q.sh[1] ?? 0), 'XYZ'); a.fo.rotation.set(q.el, 0, 0); });
  // legs
  if (P.standing) {
    const w = p.walk ?? 0, amp = p.walkAmp ?? 0;
    P.legs.forEach((l, i) => { const ph = Math.sin(w + i * PI); l.th.rotation.set(0.45 * amp * ph, 0, 0); l.sh.rotation.set(-0.7 * amp * Math.max(0, -Math.cos(w + i * PI)), 0, 0); });
    P.body.position.y = 0.025 * amp * Math.abs(Math.cos(w));
  } else {
    P.legs.forEach((l) => { l.th.rotation.set(PI / 2, 0, 0); l.sh.rotation.set(-PI / 2, 0, 0); });
  }
}
