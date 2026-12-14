// The blocky person (from the series' buildPerson, sizes in metres, face looking along +z),
// with a sculpted head: still a box, but its front has a nose, brow, eye sockets, cheeks,
// lips and chin, so the dots have something to bend over and the depth map shows a face.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PAL, partMaterial, faceMaterial } from './materials.js';

const box = (w, h, d, color, opts) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), partMaterial(color, opts));
const put = (parent, mesh, x, y, z) => { mesh.position.set(x, y, z); parent.add(mesh); return mesh; };

const UPPER = 0.36, FORE = 0.31;       // shoulder to elbow, elbow to the middle of the hand
/**
 * Bend one arm so its hand lands on a target point (in the body's frame) the way a person would:
 * elbow low and tucked in. A small search over shoulder angles and an elbow bend.
 */
export function reach(shoulder, target, sx) {
  const t = target.clone().sub(shoulder), v = new THREE.Vector3(), el = new THREE.Vector3(), e = new THREE.Euler();
  let best = { cost: 99 };
  const tryIt = (rx, ry, rz, elbow) => {
    e.set(rx, ry, rz);
    el.set(0, -UPPER, 0).applyEuler(e);
    v.set(0, -UPPER - FORE * Math.cos(elbow), -FORE * Math.sin(elbow)).applyEuler(e);
    const miss = v.distanceTo(t);
    const ex = shoulder.x + el.x, inside = Math.abs(ex) < 0.3 && el.z < 0.24 ? 0.4 : 0;
    const cost = miss * 4 + Math.max(0, el.y + 0.2) * 0.9 + Math.max(0, sx * el.x - 0.06) * 0.8 + Math.max(0, el.z - 0.25) * 0.3 + inside + Math.abs(ry) * 0.01;
    if (cost < best.cost) best = { cost, miss, rx, ry, rz, elbow, stretch: 1 };
  };
  for (let rx = -2.2; rx <= 0.7; rx += 0.13) for (let ry = -1.4; ry <= 1.4; ry += 0.2) for (let rz = -0.9; rz <= 0.9; rz += 0.12) for (let k = -2.4; k <= 0; k += 0.13) tryIt(rx, ry, rz, k);
  const c = { ...best };
  for (let rx = c.rx - 0.12; rx <= c.rx + 0.12; rx += 0.03) for (let ry = c.ry - 0.2; ry <= c.ry + 0.2; ry += 0.05) for (let rz = c.rz - 0.12; rz <= c.rz + 0.12; rz += 0.03) for (let k = c.elbow - 0.12; k <= Math.min(0, c.elbow + 0.12); k += 0.03) tryIt(rx, ry, rz, k);
  if (best.miss > 0.03) best.stretch = Math.min(1.2, 1 + best.miss / FORE);
  return best;
}

// ---- the head: a plain blocky cube with slightly bevelled edges (so the depth map falls away at
// the edges), and one small cube nose. The eyes, brows and mouth are painted on by the shader. ----
export const HEAD = { w: 0.44, h: 0.44, d: 0.42, bevel: 0.03 };
export const NOSE = { w: 0.07, h: 0.08, d: 0.06, y: -0.035 };
function headGeometry() {
  const { w, h, d, bevel: c } = HEAD, pts = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    pts.push(new THREE.Vector3(sx * w / 2, sy * (h / 2 - c), sz * (d / 2 - c)));
    pts.push(new THREE.Vector3(sx * (w / 2 - c), sy * h / 2, sz * (d / 2 - c)));
    pts.push(new THREE.Vector3(sx * (w / 2 - c), sy * (h / 2 - c), sz * d / 2));
  }
  const g = new ConvexGeometry(pts);
  const nose = new THREE.BoxGeometry(NOSE.w, NOSE.h, NOSE.d).translate(0, NOSE.y, d / 2 + NOSE.d / 2 - 0.005);
  // the features are small raised blocks, so they show in the depth map too
  const F = (x0, x1, y0, y1, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - (d / 2 - 0.005)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z1 + d / 2 - 0.005) / 2);
  const feats = [];
  for (const sx of [-1, 1]) {
    feats.push(F(sx > 0 ? 0.06 : -0.125, sx > 0 ? 0.125 : -0.06, 0.01, 0.08, d / 2 + 0.012));     // eyes
    feats.push(F(sx > 0 ? 0.05 : -0.145, sx > 0 ? 0.145 : -0.05, 0.105, 0.135, d / 2 + 0.025));   // brows
  }
  feats.push(F(-0.06, 0.06, -0.13, -0.11, d / 2 + 0.008));                                          // mouth
  const m = mergeGeometries([g.toNonIndexed(), nose.toNonIndexed(), ...feats.map((f) => f.toNonIndexed())].map((x) => { x.deleteAttribute('uv'); return x; }), false);
  m.computeVertexNormals();
  return m;
}

/**
 * A blocky person about 1.9 m tall. Look: { skin, hoodie, legs, socks, hair }.
 * The group's origin is between the feet. Returns { group, body, head, armL, armR, pose, ... }.
 */
export function buildPerson(L = {}) {
  const g = new THREE.Group();
  const skin = L.skin ?? PAL.skin, top = L.top ?? PAL.hoodie, legs = L.legs ?? PAL.pyjama;
  const limb = (w, h, d, color, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); put(p, box(w, h, d, color), 0, -h / 2, 0); return p; };
  const mkLeg = (sx) => {
    const leg = limb(0.25, 0.8, 0.27, legs, sx * 0.16, 0.8); g.add(leg);
    put(leg, box(0.26, 0.14, 0.32, L.socks ?? PAL.sock), 0, -0.73, 0.03);                 // socks
    put(leg, box(0.27, 0.06, 0.29, PAL.pyjama === legs ? 0x5a6890 : legs), 0, -0.55, 0);    // cuff
    return leg;
  };
  const legL = mkLeg(-1), legR = mkLeg(1);
  const body = new THREE.Group(); g.add(body);
  const B = (w, h, d, c, x, y, z) => put(body, box(w, h, d, c), x, y, z);
  B(0.62, 0.72, 0.36, top, 0, 1.16, 0);
  B(0.64, 0.1, 0.38, L.topDark ?? PAL.hoodieDark, 0, 0.83, 0);                             // hoodie hem
  B(0.3, 0.16, 0.06, L.topDark ?? PAL.hoodieDark, 0, 1.02, 0.19);                          // front pocket
  B(0.56, 0.14, 0.18, L.topDark ?? PAL.hoodieDark, 0, 1.5, -0.2);                          // hood, down on the back
  for (const sx of [-1, 1]) B(0.02, 0.16, 0.02, PAL.sock, sx * 0.07, 1.38, 0.19);          // drawstrings
  const mkArm = (sx) => {
    const arm = new THREE.Group(); arm.position.set(sx * 0.42, 1.5, 0); body.add(arm);
    put(arm, box(0.19, 0.39, 0.21, top), 0, -0.18, 0);
    const fore = new THREE.Group(); fore.position.set(0, -UPPER, 0); arm.add(fore);
    put(fore, box(0.185, 0.3, 0.205, top), 0, -0.14, 0);
    put(fore, box(0.2, 0.06, 0.22, L.topDark ?? PAL.hoodieDark), 0, -0.25, 0);              // cuff
    put(fore, box(0.17, 0.15, 0.2, skin), 0, -FORE, 0);                                     // hand
    put(fore, box(0.06, 0.08, 0.07, skin), sx * -0.09, -FORE + 0.02, 0.06);                 // thumb
    arm.userData.fore = fore;
    return arm;
  };
  const armL = mkArm(-1), armR = mkArm(1);
  // the head
  const head = new THREE.Group(); head.position.set(0, 1.76, 0); body.add(head);
  const face = new THREE.Mesh(headGeometry(), faceMaterial(skin, { brow: L.hair ?? PAL.hair }));
  face.frustumCulled = false;
  head.add(face);
  // blocky hair: a cap with some volume on top, a stepped fringe swept to one side, sides and back
  const hair = L.hair ?? PAL.hair, H = (w, h, d, x, y, z) => put(head, box(w, h, d, hair), x, y, z);
  H(0.47, 0.1, 0.46, 0, 0.25, -0.01);                   // cap
  H(0.3, 0.07, 0.3, -0.05, 0.325, -0.04);               // volume on top
  H(0.16, 0.05, 0.2, 0.1, 0.31, 0.04);
  H(0.47, 0.3, 0.1, 0, 0.12, -0.195);                   // back
  for (const sx of [-1, 1]) H(0.06, 0.16, 0.34, sx * 0.235, 0.16, -0.04);   // sides
  H(0.26, 0.07, 0.08, -0.1, 0.185, 0.2);                // fringe: long on one side...
  H(0.14, 0.05, 0.08, 0.1, 0.195, 0.205);               // ...shorter on the other
  H(0.08, 0.1, 0.07, -0.19, 0.165, 0.2);
  for (const sx of [-1, 1]) put(head, box(0.04, 0.09, 0.07, skin), sx * 0.24, 0.0, -0.02);   // ears
  put(body, box(0.2, 0.08, 0.2, skin), 0, 1.53, 0);     // neck

  const p = { group: g, body, head, face, legL, legR, armL, armR, look: L };
  /**
   * x, y, z, ry: where they are; sit: seated on something 0.48 m high;
   * handR / handL: a point in the body's frame for that hand (the arm bends to reach it);
   * headTurn / headTilt: radians
   */
  const cache = new Map();
  const solve = (arm, target, sx) => {
    const key = sx + ':' + target.map((v) => v.toFixed(3)).join(',');
    let r = cache.get(key);
    if (!r) { r = reach(arm.position, new THREE.Vector3(...target), sx); if (cache.size > 400) cache.clear(); cache.set(key, r); }
    return r;
  };
  p.pose = ({ x = 0, y = 0, z = 0, ry = 0, sit = false, handR = null, handL = null, headTurn = 0, headTilt = 0, lean = 0, visible = true }) => {
    g.visible = visible; g.position.set(x, y, z); g.rotation.y = ry;
    legL.rotation.x = legR.rotation.x = sit ? -Math.PI / 2 + 0.12 : 0;
    legL.position.y = legR.position.y = sit ? 0.48 : 0.8;
    body.position.y = sit ? -0.32 : 0;
    body.rotation.x = lean;
    for (const [arm, target, sx] of [[armL, handL, -1], [armR, handR, 1]]) {
      if (target) { const a = solve(arm, target, sx); arm.rotation.set(a.rx, a.ry, a.rz); arm.userData.fore.rotation.x = a.elbow; arm.userData.fore.scale.y = a.stretch; }
      else { arm.rotation.set(sit ? -0.5 : 0, 0, sx * 0.05); arm.userData.fore.rotation.x = sit ? -0.6 : 0; arm.userData.fore.scale.y = 1; }
    }
    head.rotation.set(headTilt, headTurn, 0);
    return p;
  };
  p.pose({});
  return p;
}
