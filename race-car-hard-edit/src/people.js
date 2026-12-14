// Blocky people in race gear: the driver and the pit crew. Same idea as buildPerson in the SCP and
// red-team videos (boxes, an elbow on each arm, the `reach` solver), but with knees, so crew can
// kneel at a wheel or crouch behind a jack. A person's face looks along +z; origin between the feet.
import * as THREE from 'three';
import { PAL, partMaterial } from './materials.js';
import { Kit, bx, blk, cy, barGeo, merge, DEG } from './geo.js';

const box = (w, h, d, c, o) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), partMaterial(c, o));
const put = (p, m, x, y, z) => { m.position.set(x, y, z); p.add(m); return m; };

const UPPER = 0.3, FORE = 0.29;          // shoulder to elbow, elbow to the middle of the hand
const THIGH = 0.44, SHIN = 0.42, FOOT = 0.07, HIP_Y = THIGH + SHIN + FOOT;
const SHOULDER = [0.27, 0.5];            // x, y from the hips

/**
 * Bend one arm so its hand lands on a target point: elbow low and tucked in where possible.
 * shoulder and target are in the torso's own space. A small search; results are remembered.
 */
const memo = new Map();
function reach(shoulder, target, sx) {
  const key = [shoulder.x, shoulder.y, shoulder.z, target.x, target.y, target.z, sx].map((v) => Math.round(v * 100)).join(',');
  if (memo.has(key)) return memo.get(key);
  const t = target.clone().sub(shoulder), v = new THREE.Vector3(), el = new THREE.Vector3(), e = new THREE.Euler();
  let best = { cost: 99 };
  const tryIt = (rx, ry, rz, elbow) => {
    e.set(rx, ry, rz);
    el.set(0, -UPPER, 0).applyEuler(e);
    v.set(0, -UPPER - FORE * Math.cos(elbow), -FORE * Math.sin(elbow)).applyEuler(e);
    const miss = v.distanceTo(t);
    const cost = miss * 4 + Math.max(0, el.y + 0.12) * 0.5 + Math.max(0, -sx * el.x - 0.04) * 0.8 + Math.max(0, sx * el.x - 0.2) * 0.4 + Math.abs(ry) * 0.01;
    if (cost < best.cost) best = { cost, miss, rx, ry, rz, elbow, stretch: 1 };
  };
  for (let rx = -2.6; rx <= 0.8; rx += 0.15) for (let ry = -1.4; ry <= 1.4; ry += 0.25) for (let rz = -1.2; rz <= 1.2; rz += 0.15) for (let k = -2.4; k <= 0; k += 0.15) tryIt(rx, ry, rz, k);
  const c = { ...best };
  for (let rx = c.rx - 0.12; rx <= c.rx + 0.12; rx += 0.03) for (let ry = c.ry - 0.2; ry <= c.ry + 0.2; ry += 0.05) for (let rz = c.rz - 0.12; rz <= c.rz + 0.12; rz += 0.03) for (let k = c.elbow - 0.12; k <= Math.min(0, c.elbow + 0.12); k += 0.03) tryIt(rx, ry, rz, k);
  if (best.miss > 0.02) best.stretch = Math.min(1.25, 1 + best.miss / FORE);
  memo.set(key, best);
  return best;
}

// Outfits. Fire-proof race suits in the team's colours; crew wear helmets with a dark visor.
const LOOKS = {
  driver: { suit: PAL.suit, panel: PAL.suitB, helmet: PAL.helmet, stripe: PAL.bodyB, visor: PAL.visor, glove: PAL.glove, boot: PAL.boot, hans: true },
  crew: { suit: PAL.suit, panel: PAL.suitB, helmet: PAL.suitB, stripe: PAL.bodyB, visor: PAL.visor, glove: PAL.glove, boot: PAL.boot },
  chief: { suit: PAL.suit, panel: PAL.accent, helmet: PAL.accent, stripe: PAL.bodyB, visor: PAL.visor, glove: PAL.glove, boot: PAL.boot },
  crewY: { suit: PAL.suit, panel: PAL.suitB, helmet: PAL.suitB, stripe: PAL.accent, visor: PAL.visor, glove: PAL.glove, boot: PAL.boot },
};

/** kind: 'driver' | 'crew' | 'chief' | 'crewY' */
export function buildPerson(kind = 'crew') {
  const L = LOOKS[kind] ?? LOOKS.crew;
  const g = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = HIP_Y; g.add(hips);
  put(hips, box(0.42, 0.18, 0.26, L.suit), 0, 0.02, 0);
  put(hips, box(0.44, 0.05, 0.28, L.panel), 0, 0.1, 0);                         // belt line
  // legs: thigh + shin + boot, a knee between
  const mkLeg = (sx) => {
    const thigh = new THREE.Group(); thigh.position.set(sx * 0.11, 0, 0); hips.add(thigh);
    put(thigh, box(0.2, THIGH, 0.22, L.suit), 0, -THIGH / 2, 0);
    const shin = new THREE.Group(); shin.position.set(0, -THIGH, 0); thigh.add(shin);
    put(shin, box(0.18, SHIN, 0.2, L.suit), 0, -SHIN / 2, 0);
    put(shin, box(0.19, 0.06, 0.21, L.panel), 0, -0.05, 0);                      // knee panel
    put(shin, box(0.2, FOOT + 0.04, 0.3, L.boot), 0, -SHIN - FOOT / 2 + 0.01, 0.04);
    return { thigh, shin };
  };
  const legL = mkLeg(-1), legR = mkLeg(1);
  // torso, leaning from the hips
  const torso = new THREE.Group(); hips.add(torso);
  put(torso, box(0.46, 0.5, 0.27, L.suit), 0, 0.33, 0);
  put(torso, box(0.47, 0.12, 0.28, L.panel), 0, 0.3, 0);                          // a band round the chest
  put(torso, box(0.12, 0.08, 0.02, L.stripe), 0.12, 0.44, 0.14);                  // a plain badge (no logo)
  if (L.hans) put(torso, box(0.44, 0.08, 0.34, PAL.carbon), 0, 0.6, -0.03);       // head-and-neck support
  const head = new THREE.Group(); head.position.set(0, 0.62, 0); torso.add(head);
  // helmet: shell, stripe, visor
  put(head, box(0.32, 0.3, 0.32, L.helmet), 0, 0.15, 0);
  put(head, box(0.33, 0.06, 0.33, L.stripe), 0, 0.22, 0);
  put(head, box(0.26, 0.1, 0.02, L.visor), 0, 0.14, 0.165);
  put(head, box(0.04, 0.04, 0.04, PAL.carbon), 0, 0.31, -0.06);                   // air scoop / top fitting
  // arms
  const mkArm = (sx) => {
    const arm = new THREE.Group(); arm.position.set(sx * SHOULDER[0], SHOULDER[1], 0); torso.add(arm);
    put(arm, box(0.15, UPPER + 0.04, 0.16, L.suit), 0, -UPPER / 2, 0);
    put(arm, box(0.155, 0.06, 0.165, L.panel), 0, -0.05, 0);
    const fore = new THREE.Group(); fore.position.set(0, -UPPER, 0); arm.add(fore);
    put(fore, box(0.14, FORE, 0.15, L.suit), 0, -FORE / 2 + 0.03, 0);
    put(fore, box(0.15, 0.12, 0.16, L.glove), 0, -FORE + 0.01, 0);
    arm.userData.fore = fore;
    return arm;
  };
  const armL = mkArm(-1), armR = mkArm(1);
  const m = new THREE.Matrix4(), mi = new THREE.Matrix4(), tv = new THREE.Vector3();
  const p = { group: g, hips, torso, head, armL, armR, legL, legR };
  /**
   * x,y,z,ry: where they stand and which way they face (degrees).
   * crouch 0..1: squat; kneel: true = right knee on the ground; seat: the driver's reclined seat.
   * lean: torso forward (radians). look: head tilt (radians).
   * handL / handR: [x, y, z] targets in the person's own space (from between the feet); null = arms hang.
   */
  p.pose = ({ x = 0, y = 0, z = 0, ry = 0, crouch = 0, kneel = false, seat = 0, lean = 0, look = 0, turn = 0, handL = null, handR = null, visible = true } = {}) => {
    g.visible = visible; g.position.set(x, y, z); g.rotation.y = ry * DEG;
    let hipY = HIP_Y;
    for (const l of [legL, legR]) { l.thigh.rotation.set(0, 0, 0); l.shin.rotation.set(0, 0, 0); }
    hips.position.z = 0;
    if (seat) {
      hipY = 0.1;
      for (const l of [legL, legR]) { l.thigh.rotation.x = -Math.PI / 2 + 0.12; l.shin.rotation.x = 0.1; }
      lean = -0.5 + lean; look = 0.42 + look;
    } else if (kneel) {
      hipY = 0.55;
      legL.thigh.rotation.x = -1.3; legL.shin.rotation.x = 1.3;                    // front foot flat, knee up
      legR.thigh.rotation.x = 0.12; legR.shin.rotation.x = 1.45;                     // back knee on the ground
    } else if (crouch > 0) {
      hipY = HIP_Y - crouch * 0.42;
      const th = Math.acos(Math.min(1, (hipY - FOOT) / (THIGH + SHIN)));
      for (const l of [legL, legR]) { l.thigh.rotation.x = -th; l.shin.rotation.x = 2 * th; }
      hips.position.z = 0;
      lean += crouch * 0.35;
    }
    hips.position.y = hipY;
    torso.rotation.set(lean, turn, 0);
    head.rotation.x = look - lean * 0.5;
    // arms: solve each in the torso's own space
    g.updateMatrix(); hips.updateMatrix(); torso.updateMatrix();
    m.multiplyMatrices(hips.matrix, torso.matrix); mi.copy(m).invert();
    for (const [arm, target, sx] of [[armL, handL, -1], [armR, handR, 1]]) {
      if (!target) { arm.rotation.set(0, 0, sx * 0.08); arm.userData.fore.rotation.x = -0.15; arm.userData.fore.scale.y = 1; continue; }
      tv.set(target[0], target[1], target[2]).applyMatrix4(mi);
      const a = reach(arm.position, tv, sx);
      arm.rotation.set(a.rx, a.ry, a.rz); arm.userData.fore.rotation.x = a.elbow; arm.userData.fore.scale.y = a.stretch;
    }
    return p;
  };
  p.pose({});
  return p;
}

// ---------------------------------------------------------------- pit equipment
/** A wheel gun: a fat body with a socket at the front, a handle, and an air hose going up. Built with the socket pointing +z. */
export function buildWheelGun() {
  const g = new THREE.Group(), k = new Kit();
  k.add(PAL.alu, cy(0.07, 0.07, 0.26, 0, 0, 0, 'z', 10));
  k.add(PAL.accent, cy(0.072, 0.072, 0.06, 0, 0, -0.06, 'z', 10));
  k.add(PAL.steel, cy(0.045, 0.045, 0.1, 0, 0, 0.17, 'z', 8));
  k.add(PAL.ink, blk(-0.03, 0.03, -0.2, -0.05, -0.08, -0.02));                    // pistol grip
  k.add(PAL.ink, blk(-0.16, -0.06, -0.03, 0.03, -0.03, 0.03));                    // side handle
  k.add(PAL.hot, barGeo([0, 0.04, -0.12], [0, 0.6, -0.35], 0.04));               // air hose
  k.build(g);
  return g;
}
/** A front or rear jack: a long bar with a cradle at the end that lifts the car. Cradle at the origin, handle along -z. */
export function buildJack() {
  const g = new THREE.Group(), k = new Kit();
  k.add(PAL.accent, blk(-0.25, 0.25, 0.0, 0.08, -0.08, 0.08));                    // the cradle that meets the car
  k.add(PAL.steelDark, blk(-0.06, 0.06, -0.25, 0.0, -0.05, 0.05));
  k.add(PAL.steelDark, cy(0.07, 0.07, 0.06, -0.18, -0.25, -0.2, 'x', 8)); k.add(PAL.steelDark, cy(0.07, 0.07, 0.06, 0.18, -0.25, -0.2, 'x', 8));
  k.add(PAL.alu, barGeo([0, -0.2, -0.05], [0, 0.65, -1.3], 0.05));                // the long handle
  k.add(PAL.ink, barGeo([-0.18, 0.65, -1.3], [0.18, 0.65, -1.3], 0.05));          // cross grip
  k.build(g);
  return g;
}
/** A spare wheel (tyre + rim + cover) for the crew to carry, axis along z. */
export function buildSpareWheel(R = 0.36, w = 0.15) {
  const g = new THREE.Group(), k = new Kit();
  k.add(PAL.tyre, cy(R, R, w * 2, 0, 0, 0, 'z', 20));
  for (const s of [-1, 1]) k.add(PAL.stripe, cy(R - 0.035, R - 0.035, 0.012, 0, 0, s * (w + 0.006), 'z', 20));
  for (const s of [-1, 1]) k.add(PAL.tyre, cy(R - 0.06, R - 0.06, 0.016, 0, 0, s * (w + 0.008), 'z', 20));
  k.add(PAL.carbonB, cy(0.2, 0.2, 0.03, 0, 0, w + 0.012, 'z', 16));
  k.add(PAL.accent, cy(0.05, 0.05, 0.05, 0, 0, w + 0.02, 'z', 6));
  k.build(g);
  return g;
}
/** A tyre blanket (keeps the new tyres warm): a cover over a spare wheel. */
export function buildBlanketWheel() {
  const g = new THREE.Group(), k = new Kit();
  k.add(PAL.bodyB, cy(0.38, 0.38, 0.34, 0, 0, 0, 'z', 16));
  k.add(PAL.ink, cy(0.15, 0.15, 0.36, 0, 0, 0, 'z', 10));
  k.add(PAL.accent, cy(0.39, 0.39, 0.06, 0, 0, 0, 'z', 16));
  k.build(g);
  return g;
}
