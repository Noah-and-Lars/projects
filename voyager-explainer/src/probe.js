// Voyager 1, built from the published drawings (sizes in metres, rounded):
//   - the bus: a ten-sided box 1.8 m across and 0.47 m tall holding the electronics, with
//     thermal louvers on some of its bays, black and gold blankets on the rest
//   - the high-gain dish, 3.7 m wide, on top, always pointed back at Earth (+y here),
//     with its small subreflector held up on struts and a low-gain antenna on top of that
//   - the science boom (+x): cosmic ray and charged-particle instruments near the bus, the plasma
//     instrument, and at the end the scan platform with two cameras and three other sensors
//   - the power boom (-x): three plutonium power units (RTGs) in a row, each with cooling fins
//   - the 13 m magnetometer boom, a thin folding mast with sensors halfway along and at the tip
//   - two 10 m whip antennas in a V (radio and plasma waves)
//   - the Golden Record, bolted to the outside of one bay
// Everything that shares a colour is joined into one object (Kit).
import * as THREE from 'three';
import { PAL, partMaterial } from './materials.js';
import { Kit, bx, blk, cy, barGeo, TAU, DEG } from './geo.js';

const BUS_R = 0.94, BUS_H = 0.47;           // corner radius of the ten-sided bus, height
const DISH_R = 1.83, DISH_F = 1.2, DISH_Y = 0.36;   // dish radius, focal length, height of its centre
export const dishY = (r) => DISH_Y + (r * r) / (4 * DISH_F);
/** where the record sits (bus face number 3 of 10, facing outwards) */
const REC_FACE = 3;
const faceAng = (i) => (i + 0.5) * (TAU / 10);

/** a lattice boom: three rails from a to b with zig-zag cross pieces */
function truss(k, color, a, b, w = 0.22, rail = 0.045, bays = 8) {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A).normalize();
  const u = new THREE.Vector3(0, 1, 0); if (Math.abs(d.dot(u)) > 0.9) u.set(1, 0, 0);
  const s1 = new THREE.Vector3().crossVectors(d, u).normalize(), s2 = new THREE.Vector3().crossVectors(d, s1).normalize();
  const off = [0, 1, 2].map((i) => s1.clone().multiplyScalar(Math.cos(i * TAU / 3) * w * 0.58).add(s2.clone().multiplyScalar(Math.sin(i * TAU / 3) * w * 0.58)));
  const P = (t, i) => A.clone().lerp(Bv, t).add(off[i]).toArray();
  for (let i = 0; i < 3; i++) k.add(color, barGeo(P(0, i), P(1, i), rail));
  for (let j = 0; j < bays; j++) for (let i = 0; i < 3; i++) k.add(color, barGeo(P(j / bays, i), P((j + 1) / bays, (i + 1) % 3), rail * 0.7));
}

export function buildProbe() {
  const group = new THREE.Group();
  const k = new Kit();

  // ---------------- the bus ----------------
  k.add(PAL.bus, cy(BUS_R, BUS_R, BUS_H, 0, 0, 0, 'y', 10).rotateY(0));
  for (let i = 0; i < 10; i++) {
    const a = faceAng(i), nx = Math.cos(a), nz = Math.sin(a), fr = BUS_R * Math.cos(Math.PI / 10) + 0.012;
    const face = (w, h, dy, depth, col, along = 0) => {
      const g = bx(depth, h, w, 0, dy, along); g.rotateY(-a); g.translate(nx * (fr + depth / 2), 0, nz * (fr + depth / 2)); k.add(col, g);
    };
    if (i === REC_FACE) continue;
    if (i % 3 === 0) {
      // thermal louvers: a frame with a row of shiny blades
      face(0.5, 0.36, 0, 0.02, PAL.busDark);
      for (let j = 0; j < 7; j++) face(0.045, 0.3, 0, 0.05, PAL.louver, -0.2 + j * 0.066);
    } else if (i % 3 === 1) {
      face(0.52, 0.38, 0, 0.03, PAL.blanket);                     // black blanket
      face(0.16, 0.12, 0.08, 0.05, PAL.goldFoil, 0.12);           // a gold-wrapped box
    } else {
      face(0.54, 0.4, 0, 0.03, PAL.goldFoil);                     // gold foil
      face(0.3, 0.06, -0.12, 0.05, PAL.busDark);
    }
  }
  // a ring round the top and bottom edges of the bus
  k.add(PAL.boomDark, cy(BUS_R + 0.03, BUS_R + 0.03, 0.04, 0, BUS_H / 2, 0, 'y', 10));
  k.add(PAL.boomDark, cy(BUS_R + 0.03, BUS_R + 0.03, 0.04, 0, -BUS_H / 2, 0, 'y', 10));
  // underneath: the rocket-fuel tank under its blanket, the thruster clusters, a stub of the old propulsion adapter
  k.add(PAL.blanket, new THREE.SphereGeometry(0.42, 12, 8, 0, TAU, Math.PI / 2, Math.PI / 2).translate(0, -BUS_H / 2, 0));
  k.add(PAL.boomDark, cy(0.55, 0.62, 0.12, 0, -BUS_H / 2 - 0.08, 0, 'y', 10));
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4 + 0.4, x = Math.cos(a) * 0.72, z = Math.sin(a) * 0.72;
    k.add(PAL.instrDark, bx(0.12, 0.1, 0.12, x, -BUS_H / 2 - 0.06, z));
    k.add(PAL.boom, cy(0.025, 0.045, 0.08, x, -BUS_H / 2 - 0.14, z, 'y', 6));
  }

  // ---------------- the high-gain dish (white inside, grey ribs behind) ----------------
  const N = 14, prof = [], back = [];
  for (let i = 0; i <= N; i++) { const r = (i / N) * DISH_R; prof.push(new THREE.Vector2(r, dishY(r))); back.push(new THREE.Vector2(r, dishY(r) - 0.05)); }
  k.add(PAL.dish, new THREE.LatheGeometry(prof, 32), { side: THREE.DoubleSide }, 'dish');
  k.add(PAL.dishBack, new THREE.LatheGeometry(back, 32), { side: THREE.DoubleSide }, 'dishBack');
  k.add(PAL.dishBack, cy(DISH_R + 0.02, DISH_R + 0.02, 0.06, 0, dishY(DISH_R) - 0.02, 0, 'y', 32).toNonIndexed(), null);
  for (let i = 0; i < 8; i++) {      // ribs and the struts that hold the dish on the bus
    const a = i * TAU / 8, c = Math.cos(a), s = Math.sin(a);
    k.add(PAL.boomDark, barGeo([c * 0.35, dishY(0.35) - 0.08, s * 0.35], [c * 1.75, dishY(1.75) - 0.08, s * 1.75], 0.05));
    if (i % 2 === 0) k.add(PAL.boomDark, barGeo([c * 0.75, BUS_H / 2, s * 0.75], [c * 1.0, dishY(1.0) - 0.07, s * 1.0], 0.05));
  }
  k.add(PAL.boomDark, cy(0.36, 0.42, DISH_Y - BUS_H / 2, 0, (DISH_Y + BUS_H / 2) / 2 - 0.02, 0, 'y', 10));
  // the feed horn in the middle, the subreflector on four struts at the focus, the low-gain antenna on top
  k.add(PAL.instr, cy(0.09, 0.16, 0.36, 0, DISH_Y + 0.18, 0, 'y', 10));
  k.add(PAL.instrDark, cy(0.07, 0.07, 0.02, 0, DISH_Y + 0.37, 0, 'y', 10));
  const subY = DISH_Y + DISH_F - 0.1;
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4 + TAU / 8, c = Math.cos(a), s = Math.sin(a);
    k.add(PAL.boom, barGeo([c * 1.05, dishY(1.05), s * 1.05], [c * 0.2, subY - 0.02, s * 0.2], 0.045));
  }
  k.add(PAL.dish, cy(0.26, 0.2, 0.1, 0, subY, 0, 'y', 12));
  k.add(PAL.instr, cy(0.06, 0.12, 0.22, 0, subY + 0.16, 0, 'y', 8));
  k.add(PAL.instrDark, cy(0.13, 0.13, 0.03, 0, subY + 0.28, 0, 'y', 8));

  // ---------------- the science boom (+x, a little below the dish) ----------------
  const sb0 = [BUS_R - 0.05, -0.05, 0.05], sb1 = [3.1, -0.35, 0.25];
  truss(k, PAL.boom, sb0, sb1, 0.3, 0.05, 6);
  // cosmic ray instrument: a white box with telescope tubes, just outside the bus
  k.add(PAL.instr, bx(0.4, 0.34, 0.36, 1.35, 0.14, 0.12));
  for (const [dy, dz] of [[0.08, 0.1], [0.08, -0.05], [-0.05, 0.1]]) k.add(PAL.instrDark, cy(0.035, 0.035, 0.14, 1.35 + dy * 0.2, 0.31 + 0.07, 0.12 + dz, 'y', 6));
  // low-energy charged particle instrument: a drum on a turntable with two sensor heads
  k.add(PAL.goldFoil, cy(0.16, 0.16, 0.22, 1.95, -0.05, 0.42, 'z', 10));
  k.add(PAL.instrDark, cy(0.19, 0.19, 0.04, 1.95, -0.05, 0.3, 'z', 10));
  k.add(PAL.instr, cy(0.05, 0.07, 0.14, 1.95, 0.14, 0.42, 'y', 6));
  k.add(PAL.instr, cy(0.05, 0.07, 0.14, 2.13, -0.05, 0.42, 'x', 6));
  // plasma instrument: a faceted body with one big cup looking back at Earth and one to the side
  k.add(PAL.instr, cy(0.16, 0.2, 0.24, 2.4, 0.06, 0.0, 'y', 6));
  k.add(PAL.instrDark, cy(0.13, 0.08, 0.1, 2.4, 0.23, 0.0, 'y', 8));
  k.add(PAL.instrDark, cy(0.07, 0.04, 0.08, 2.4, 0.06, -0.24, 'z', 8));
  // the scan platform at the end: a turntable and the box that carries the cameras
  const sp = [3.25, -0.42, 0.28];
  k.add(PAL.instrDark, cy(0.22, 0.22, 0.12, sp[0] - 0.05, sp[1] + 0.05, sp[2], 'x', 12));
  k.add(PAL.blanket, blk(sp[0], sp[0] + 0.55, sp[1] - 0.35, sp[1] + 0.25, sp[2] - 0.35, sp[2] + 0.3));
  k.add(PAL.goldFoil, blk(sp[0] + 0.02, sp[0] + 0.53, sp[1] - 0.33, sp[1] + 0.23, sp[2] + 0.3, sp[2] + 0.32));
  // the cameras point out along +z: the long narrow-angle camera and the short wide-angle camera
  const cz = sp[2] + 0.32;
  k.add(PAL.instr, cy(0.09, 0.09, 0.95, sp[0] + 0.16, sp[1] + 0.12, cz + 0.47, 'z', 10));
  k.add(PAL.instrDark, cy(0.1, 0.1, 0.06, sp[0] + 0.16, sp[1] + 0.12, cz + 0.92, 'z', 10));
  k.add(PAL.instr, cy(0.07, 0.07, 0.5, sp[0] + 0.4, sp[1] + 0.12, cz + 0.25, 'z', 10));
  k.add(PAL.instrDark, cy(0.08, 0.08, 0.05, sp[0] + 0.4, sp[1] + 0.12, cz + 0.48, 'z', 10));
  k.add(PAL.lens, cy(0.05, 0.05, 0.02, sp[0] + 0.16, sp[1] + 0.12, cz + 0.955, 'z', 8), null, 'lens');
  k.add(PAL.lens, cy(0.04, 0.04, 0.02, sp[0] + 0.4, sp[1] + 0.12, cz + 0.51, 'z', 8), null, 'lens');
  // the infrared telescope (a big gold-wrapped drum), the ultraviolet sensor box and the light-polarisation sensor
  k.add(PAL.goldFoil, cy(0.25, 0.25, 0.42, sp[0] + 0.28, sp[1] - 0.2, cz + 0.2, 'z', 12));
  k.add(PAL.instrDark, cy(0.21, 0.21, 0.02, sp[0] + 0.28, sp[1] - 0.2, cz + 0.42, 'z', 12));
  k.add(PAL.instr, bx(0.14, 0.16, 0.5, sp[0] + 0.62, sp[1] - 0.12, cz + 0.12));
  k.add(PAL.instr, cy(0.05, 0.05, 0.3, sp[0] + 0.06, sp[1] - 0.25, cz + 0.12, 'z', 8));

  // ---------------- the power boom (-x): three RTGs with fins ----------------
  const pb0 = [-BUS_R + 0.05, -0.1, -0.05], pb1 = [-3.35, -0.55, -0.2];
  truss(k, PAL.boom, pb0, [-1.45, -0.22, -0.09], 0.26, 0.045, 4);
  const pd = new THREE.Vector3(...pb1).sub(new THREE.Vector3(-1.45, -0.22, -0.09));
  const plen = pd.length(); pd.normalize();
  const rtgQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), pd);
  const along = (t, dx = 0, dy = 0, dz = 0) => new THREE.Vector3(-1.45, -0.22, -0.09).add(pd.clone().multiplyScalar(t * plen)).add(new THREE.Vector3(dx, dy, dz));
  const onRtgAxis = (g, t) => { g.applyQuaternion(rtgQ); const p = along(t); g.translate(p.x, p.y, p.z); return g; };
  k.add(PAL.boomDark, onRtgAxis(cy(0.05, 0.05, plen, 0, 0, 0, 'x', 6), 0.5));
  for (let i = 0; i < 3; i++) {
    const t = (i + 0.5) / 3;
    k.add(PAL.rtg, onRtgAxis(cy(0.2, 0.2, 0.5, 0, 0, 0, 'x', 12), t));
    k.add(PAL.rtgCap, onRtgAxis(cy(0.21, 0.21, 0.04, -0.25, 0, 0, 'x', 12), t));
    k.add(PAL.rtgCap, onRtgAxis(cy(0.21, 0.21, 0.04, 0.25, 0, 0, 'x', 12), t));
    for (let f = 0; f < 6; f++) {
      const a = f * TAU / 6 + 0.26;
      k.add(PAL.rtgFin, onRtgAxis(bx(0.46, 0.035, 0.2, 0, 0, 0).translate(0, 0, 0.27).applyMatrix4(new THREE.Matrix4().makeRotationX(a)), t));
    }
  }

  // ---------------- the magnetometer boom: 13 m long, a thin folding mast ----------------
  const mb0 = new THREE.Vector3(-0.45, 0.05, -BUS_R + 0.05), md = new THREE.Vector3(-0.5, 0.12, -1).normalize();
  const mb = (d) => mb0.clone().add(md.clone().multiplyScalar(d)).toArray();
  k.add(PAL.instrDark, cy(0.16, 0.16, 0.35, ...mb(0.05), 'y', 8));          // the canister it unfolded from
  truss(k, PAL.boomDark, mb(0.2), mb(13), 0.16, 0.035, 40);
  for (const d of [6.4, 13]) k.add(PAL.instr, bx(0.2, 0.18, 0.2, ...mb(d)));   // the two low-field sensors
  // ---------------- the two 10 m whip antennas in a V ----------------
  const wa = [-0.55, -BUS_H / 2, 0.55];
  for (const s of [-1, 1]) k.add(PAL.boom, barGeo(wa, [wa[0] - 2.4 + s * 3.4, wa[1] - 8.6, wa[2] + 2.6 + s * 1.2], 0.05));
  k.add(PAL.instrDark, bx(0.16, 0.1, 0.16, wa[0], wa[1] - 0.04, wa[2]));

  // ---------------- the Golden Record on the outside of bay 3 ----------------
  const ra = faceAng(REC_FACE), fr = BUS_R * Math.cos(Math.PI / 10);
  const rec = (r, depth, col, out = 0) => { const g = cy(r, r, depth, 0, 0, 0, 'x', 24); g.translate(fr + out + depth / 2, 0, 0); g.rotateY(-ra); k.add(col, g); };
  rec(0.2, 0.02, PAL.boomDark);
  rec(0.165, 0.03, PAL.recordDark, 0.02);
  rec(0.155, 0.02, PAL.record, 0.05);                  // its gold-coloured cover
  rec(0.03, 0.01, PAL.recordDark, 0.07);
  const recCentre = [Math.cos(ra) * (fr + 0.07), 0, Math.sin(ra) * (fr + 0.07)];

  const mats = k.build(group);
  return {
    group, mats,
    // named points (in the probe's own space) for labels and camera aims
    points: {
      dish: [0, dishY(1.3), 1.3], sub: [0, subY, 0], record: recCentre, rtg: along(0.5).toArray(),
      cameras: [sp[0] + 0.28, sp[1], cz + 0.6], mag: mb(13), boom: mb(6.4), bus: [0, 0, 0],
    },
  };
}
