// The jet: an F-22 type fighter, about 19 m long and 13.5 m across.
// x = forwards, y = up, z = right wing. Nose tip at x = +9.5, nozzles end near x = -8.4.
// Built from: a faceted body (flat panels and a sharp edge, the "chine", running back from
// the nose), two slanted air intakes, diamond-shaped wings, two tails that lean outwards,
// flat steerable nozzles, and a weapon bay in the belly with doors.
// Everything that moves in real life is on a hinge here: control surfaces, nozzle flaps, bay doors.
import * as THREE from 'three';
import { PAL, partMaterial, flameMaterial } from './materials.js';
import { DEG, Tris, loft, ring, prism, merge, tf, boxG, cylG, mesh, hinged, lerp } from './geo.js';
import { buildMissile } from './missile.js';

export const BAY = { x0: 3.35, x1: -0.55, half: 0.98, y: -0.9, top: -0.22 };
export const NOZ = { x: -7.4, z: 0.95, y: 0.0 };
// where the six missiles hang in the bay: [x, y, z]
export const RACKS = [[1.35, -0.58, 0.22], [1.55, -0.50, 0.50], [1.35, -0.58, 0.78], [1.35, -0.58, -0.22], [1.55, -0.50, -0.50], [1.35, -0.58, -0.78]];
export const SHOT = 1;        // which of them is fired

export function buildJet() {
  const group = new THREE.Group();
  const body = partMaterial(PAL.jet), dark = partMaterial(PAL.jetDark), edge = partMaterial(PAL.jetEdge), belly = partMaterial(PAL.jetBelly);
  const add = (g, m, parent = group) => { const o = new THREE.Mesh(g, m); parent.add(o); return o; };

  // ---- body ----
  const sec = (x, wt, yt, wc, yc, wb, yb) => { const bz = Math.min(BAY.half, wb * 0.6); return { x, pts: [[wt, yt], [wc, yc], [wb, yb], [bz, yb], [-bz, yb], [-wb, yb], [-wc, yc], [-wt, yt]] }; };
  const S = [
    sec(9.5, 0.03, -0.12, 0.06, -0.16, 0.03, -0.2),
    sec(8.7, 0.14, 0.10, 0.42, -0.14, 0.18, -0.46),
    sec(7.4, 0.30, 0.38, 0.80, -0.08, 0.40, -0.72),
    sec(5.8, 0.45, 0.50, 1.08, 0.0, 0.70, -0.86),
    sec(4.4, 0.60, 0.60, 1.30, 0.08, 1.00, -0.9),
    sec(BAY.x0, 0.95, 0.76, 2.25, 0.2, 1.9, -0.9),
    sec(BAY.x1, 1.05, 0.82, 2.30, 0.2, 1.95, -0.9),
    sec(-4.5, 1.50, 0.66, 2.30, 0.15, 1.9, -0.72),
    sec(-6.6, 1.60, 0.50, 2.15, 0.10, 1.75, -0.5),
    sec(-7.4, 1.55, 0.46, 1.95, 0.08, 1.7, -0.46),
  ];
  add(loft(S, { skip: (k, i) => k === 5 && i === 3 }), body);
  // darker radar nose and a darker saddle behind the cockpit (the two-grey paint scheme)
  add(loft([sec(9.52, 0.03, -0.12, 0.065, -0.16, 0.03, -0.2), sec(8.68, 0.145, 0.105, 0.43, -0.14, 0.185, -0.465), sec(8.0, 0.22, 0.25, 0.63, -0.11, 0.29, -0.6)].map((s) => s)), dark);

  // ---- air intakes: slanted boxes either side of the body, dark inside ----
  for (const s of [1, -1]) {
    const T = new Tris();
    const f = [[4.55, 0.16, 1.28 * s], [3.95, 0.21, 2.27 * s], [3.45, -0.86, 2.02 * s], [4.15, -0.9, 1.12 * s]];
    const r = f.map((p) => [3.1, p[1], p[2]]);
    const c = [3.6, -0.35, 1.7 * s];
    T.quadOut(f[0], f[1], f[2], f[3], c);
    for (let i = 0; i < 4; i++) T.quadOut(f[i], f[(i + 1) % 4], r[(i + 1) % 4], r[i], c);
    add(T.geo(), edge);
    const M = new Tris();
    const fc = [0, 1, 2, 3].reduce((a, i) => [a[0] + f[i][0] / 4, a[1] + f[i][1] / 4, a[2] + f[i][2] / 4], [0, 0, 0]);
    const m = f.map((p) => [fc[0] + (p[0] - fc[0]) * 0.78 + 0.03, fc[1] + (p[1] - fc[1]) * 0.78, fc[2] + (p[2] - fc[2]) * 0.78]);
    M.quadOut(m[0], m[1], m[2], m[3], [0, -0.35, 1.7 * s]);
    add(M.geo(), partMaterial(PAL.nozzleIn));
  }

  // ---- canopy: one piece, gold-tinted ----
  const can = [[7.35, 0.02, 0.30], [6.9, 0.26, 0.50], [6.2, 0.44, 0.74], [5.5, 0.48, 0.78], [4.8, 0.42, 0.56], [4.25, 0.2, 0.42]];
  add(loft(can.map(([x, rz, ry]) => ({ x, pts: [[rz, 0.42], [rz * 0.8, 0.42 + ry * 0.62], [rz * 0.38, 0.42 + ry * 0.95], [-rz * 0.38, 0.42 + ry * 0.95], [-rz * 0.8, 0.42 + ry * 0.62], [-rz, 0.42]] }))), partMaterial(PAL.canopy));

  // ---- engine humps along the back ----
  for (const s of [1, -1]) add(loft([[0.6, 0.3, 0.1, 0.72], [-1.5, 0.78, 0.36, 0.52], [-4.5, 0.86, 0.42, 0.34], [-7.42, 0.8, 0.5, 0.0]].map(([x, rz, ry, cy]) => ({ x, pts: ring(NOZ.z * s, cy, rz, ry, 8, Math.PI / 8) }))), dark);

  // ---- wings ----
  const LE = (z) => 2.6 - (z - 2.25) * 0.9492, TE = (z) => -4.8 + (z - 2.25) * 0.309;
  const wy = 0.12, wt = (x, z) => lerp(0.17, 0.035, Math.min(1, (Math.abs(z) - 2.2) / 4.6));
  const top = (x, z) => wy + wt(x, z), bot = (x, z) => wy - wt(x, z);
  const ctl = {};
  for (const s of [1, -1]) {
    const k = s > 0 ? 'R' : 'L';
    const P = (x, z) => [x, z * s];
    const main = [P(LE(2.2), 2.2), P(LE(2.9), 2.9), P(LE(2.9) - 0.55, 2.9), P(LE(6.5) - 0.55, 6.5), P(LE(6.5), 6.5), P(LE(6.78), 6.78), P(TE(6.78), 6.78), P(TE(6.5), 6.5), P(TE(6.5) + 0.75, 6.5), P(TE(4.6) + 0.75, 4.6), P(TE(4.6) + 1.1, 4.6), P(TE(2.4) + 1.1, 2.4), P(TE(2.4), 2.4), P(TE(2.2), 2.2)];
    add(prism(main, bot, top), body);
    // hinge lines run from the body outwards on the right wing and inwards on the left, so that a
    // positive angle always means "trailing edge down"
    const H = (g, za, zb, xf, m) => { const a = [xf(s > 0 ? za : zb), wy, (s > 0 ? za : zb) * s], b = [xf(s > 0 ? zb : za), wy, (s > 0 ? zb : za) * s]; return hinged(group, g, a, b, m); };
    ctl['lef' + k] = H(prism([P(LE(2.9), 2.9), P(LE(6.5), 6.5), P(LE(6.5) - 0.55, 6.5), P(LE(2.9) - 0.55, 2.9)], bot, top), 2.9, 6.5, (z) => LE(z) - 0.55, edge);
    ctl['flap' + k] = H(prism([P(TE(2.4) + 1.1, 2.4), P(TE(4.6) + 1.1, 4.6), P(TE(4.6), 4.6), P(TE(2.4), 2.4)], bot, top), 2.4, 4.6, (z) => TE(z) + 1.1, dark);
    ctl['ail' + k] = H(prism([P(TE(4.6) + 0.75, 4.6), P(TE(6.5) + 0.75, 6.5), P(TE(6.5), 6.5), P(TE(4.6), 4.6)], bot, top), 4.6, 6.5, (z) => TE(z) + 0.75, dark);
    // ---- tail plane: one piece, the whole thing turns ----
    const stab = [P(-5.35, 2.2), P(-7.75, 4.5), P(-8.7, 4.5), P(-9.35, 3.35), P(-8.45, 2.2)];
    ctl['stab' + k] = hinged(group, prism(stab, 0.05, 0.17), [-7.4, 0.11, (s > 0 ? 2.2 : 4.5) * s], [-7.4, 0.11, (s > 0 ? 4.5 : 2.2) * s], dark);
    add(prism([P(-5.2, 1.9), P(-5.2, 2.2), P(-8.5, 2.2), P(-8.5, 1.95)], 0.0, 0.22), body);     // the boom it sits on
    // ---- tail fin, leaning outwards 28 degrees, with a rudder ----
    const fin = new THREE.Group(); fin.position.set(0, 0.42, 1.78 * s); fin.rotation.x = s * 28 * DEG; group.add(fin);
    const up = (poly) => { const g = prism(poly, -0.06, 0.06); g.rotateX(-Math.PI / 2); return g; };
    add(up([[-3.3, 0], [-5.45, 2.75], [-6.9, 2.75], [-6.99, 2.3], [-6.33, 2.3], [-6.5, 0.1], [-7.48, 0.1], [-7.5, 0]]), body, fin);
    add(up([[-3.3, 0], [-5.45, 2.75], [-5.8, 2.75], [-3.75, 0]]).scale(1, 1, 1.15), edge, fin);                            // pale leading edge
    ctl['rud' + k] = hinged(fin, up([[-6.5, 0.1], [-6.33, 2.3], [-6.99, 2.3], [-7.48, 0.1]]), [-6.5, 0.1, 0], [-6.33, 2.3, 0], dark);
    add(up([[-5.0, 1.2], [-5.25, 1.55], [-6.05, 1.55], [-5.8, 1.2]]).scale(1, 1, 1.3), partMaterial(0xcfd98a), fin);                    // strip light
  }

  // ---- nozzles: two flat flaps each (top and bottom) that tilt together to steer the thrust ----
  const nozMat = partMaterial(PAL.nozzle), flames = [], glows = [];
  const flameMat = flameMaterial(0xff9a3c, 5), glowMat = partMaterial(0x6a4a3a, { emissive: 0 });
  const flapG = (sy) => { const T = prism([[0, -0.62], [-0.85, -0.62], [-1.05, -0.3], [-0.85, 0], [-1.05, 0.3], [-0.85, 0.62], [0, 0.62]], -0.05, 0.05); T.translate(NOZ.x, sy * 0.44, 0); return T; };
  for (const s of [1, -1]) {
    const k = s > 0 ? 'R' : 'L', z = NOZ.z * s;
    const n = new THREE.Group(); n.position.z = z; group.add(n);
    ctl['nozT' + k] = hinged(n, flapG(1), [NOZ.x, 0.44, -0.6], [NOZ.x, 0.44, 0.6], nozMat);
    ctl['nozB' + k] = hinged(n, flapG(-1), [NOZ.x, -0.44, -0.6], [NOZ.x, -0.44, 0.6], nozMat);
    // fixed side walls
    for (const sz of [1, -1]) { const w = prism([[NOZ.x + 0.05, -0.5], [NOZ.x - 0.7, -0.3], [NOZ.x - 0.7, 0.3], [NOZ.x + 0.05, 0.5]], -0.04, 0.04); w.rotateX(-Math.PI / 2); w.translate(0, 0, sz * 0.66); add(w, nozMat, n); }
    const glow = add(boxG(0.05, 0.8, 1.2, { x: NOZ.x - 0.02 }), glowMat, n); glows.push(glow);
    const cone = new THREE.CylinderGeometry(1, 0.2, 1, 10, 8, true); cone.rotateZ(-Math.PI / 2); cone.translate(-0.5, 0, 0);
    const pivot = new THREE.Group(); pivot.position.set(NOZ.x - 0.25, 0, 0); n.add(pivot);
    const fl = new THREE.Mesh(cone, flameMat); fl.frustumCulled = false; pivot.add(fl); flames.push(pivot);
  }

  // ---- weapon bay: a pale box in the belly, two pairs of doors, six missiles on launchers ----
  const bayLen = BAY.x0 - BAY.x1, bayMid = (BAY.x0 + BAY.x1) / 2;
  add(boxG(bayLen, BAY.top - BAY.y + 0.02, BAY.half * 2, { x: bayMid, y: (BAY.top + BAY.y) / 2 + 0.01 }), partMaterial(PAL.bay, { side: THREE.BackSide }));
  add(boxG(bayLen, 0.5, 0.05, { x: bayMid, y: BAY.top - 0.25 }), partMaterial(PAL.steel));                                // the keel between the two halves
  const doors = [];
  const doorMat = partMaterial(PAL.jetBelly), doorIn = partMaterial(PAL.bay);
  for (const s of [1, -1]) for (const inner of [true, false]) {
    const z0 = inner ? 0.02 : 0.5, z1 = inner ? 0.5 : BAY.half, hz = (inner ? 0.02 : BAY.half) * s;
    const g = merge([boxG(bayLen, 0.035, z1 - z0, { x: bayMid, y: BAY.y - 0.01, z: ((z0 + z1) / 2) * s })]);
    const d = hinged(group, g, [BAY.x1, BAY.y, hz], [BAY.x0, BAY.y, hz], doorMat);
    d.add(new THREE.Mesh(boxG(bayLen - 0.1, 0.02, z1 - z0 - 0.06, { x: bayMid - BAY.x1, y: 0.028, z: ((z0 + z1) / 2) * s - hz }), doorIn));   // pale inside face
    d.userData.sign = (inner ? 1 : -1) * s;
    doors.push(d);
  }
  const stored = [], racks = [];
  const rackMat = partMaterial(PAL.steelDark);
  RACKS.forEach(([x, y, z], i) => {
    racks.push(add(merge([boxG(1.3, 0.1, 0.09, { x, y: y + 0.16, z }), boxG(0.1, 0.12, 0.07, { x: x + 0.45, y: y + 0.11, z }), boxG(0.1, 0.12, 0.07, { x: x - 0.45, y: y + 0.11, z })]), rackMat));
    if (i === SHOT) { stored.push(null); return; }
    const m = buildMissile(false); m.group.position.set(x, y, z); group.add(m.group); stored.push(m);
  });
  // the launcher arm for the missile that is fired: two links that push it down and out
  const arm = new THREE.Group(); arm.position.set(RACKS[SHOT][0], RACKS[SHOT][1] + 0.1, RACKS[SHOT][2]); group.add(arm);
  const armMat = partMaterial(PAL.pipe);
  const links = [-0.45, 0.45].map((dx) => { const l = new THREE.Mesh(boxG(0.07, 1, 0.07, { y: -0.5 }), armMat); l.position.x = dx; arm.add(l); return l; });
  const shoe = new THREE.Mesh(boxG(1.2, 0.05, 0.1), rackMat); arm.add(shoe);

  // ---- surface detail: door and panel outlines on the belly, seams on top, and the pale strip lights ----
  const seam = partMaterial(PAL.jetDark), lightStrip = partMaterial(0xcfd98a);
  const under = (x0, x1, z0, z1, y = -0.905) => boxG(x0 - x1, 0.03, z1 - z0, { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2 });
  const frame = (x0, x1, z0, z1, y, w = 0.07) => [under(x0, x1, z0, z0 + w, y), under(x0, x1, z1 - w, z1, y), under(x0, x0 - w, z0, z1, y), under(x1 + w, x1, z0, z1, y)];
  add(merge([
    ...frame(6.9, 5.3, -0.22, 0.22, -0.8),                                             // nose wheel door
    ...[1, -1].flatMap((s) => frame(-1.0, -3.3, Math.min(s * 1.05, s * 1.85), Math.max(s * 1.05, s * 1.85), -0.86)),   // main wheel doors
    ...[1, -1].flatMap((s) => frame(-3.9, -6.9, Math.min(s * 0.45, s * 1.45), Math.max(s * 0.45, s * 1.45), -0.67)),   // engine bay doors
    under(4.05, 3.95, -1.0, 1.0), under(-0.75, -0.85, -1.9, 1.9, -0.895),               // seams across the belly
  ]), seam);
  // top: a seam down each wing, the refuelling door behind the cockpit, panel lines across the back
  add(merge([
    ...[1, -1].flatMap((s) => [prism([[1.2, s * 2.4], [-2.4, s * 6.2], [-2.55, s * 6.2], [1.05, s * 2.4]], 0.0, (x, z) => top(x, z) + 0.012), prism([[-1.2, s * 2.4], [-2.9, s * 5.4], [-3.05, s * 5.4], [-1.35, s * 2.4]], 0.0, (x, z) => top(x, z) + 0.012)]),
    boxG(1.1, 0.03, 0.5, { x: 2.4, y: 0.8 }), boxG(0.08, 0.03, 1.9, { x: 0.6, y: 0.805 }),
  ]), seam);
  // strip lights: pale yellow-green bars on the nose sides, the wingtips and the fins (used for flying in formation)
  add(merge([
    ...[1, -1].flatMap((s) => [boxG(1.0, 0.09, 0.03, { x: 6.6, y: 0.1, z: s * 0.95, ry: s * -0.16 }), boxG(0.9, 0.03, 0.12, { x: -2.4, y: 0.17, z: s * 6.55 })]),
  ]), lightStrip);

  // ---- vapour: thin white trails off the wingtips in hard turns ----
  const trailMat = partMaterial(PAL.white, { alpha: 0.55, id: 0 });
  const trails = [1, -1].map((s) => { const t = add(boxG(1, 0.08, 0.14, { x: -0.5 }), trailMat); t.position.set(-3.3, 0.14, 6.78 * s); return t; });

  const api = {
    group, ctl, doors, flames, flameMat, stored, arm,
    /**
     * roll, pitch, yaw: stick commands -1..1 (roll > 0 = right wing down, pitch > 0 = nose up)
     * flap: 0..1 leading-edge droop; vector: nozzle angle -1..1 (> 0 = nose up); ab: afterburner 0..1
     * door: 0..1; push: 0..1 how far the launcher arm is out; vapour: 0..1
     */
    set({ roll = 0, pitch = 0, yaw = 0, flap = 0, vector = 0, ab = 0, dry = 0.25, door = 0, push = 0, vapour = 0, flameLen = 1 } = {}) {
      const A = 22 * DEG;
      ctl.ailR.userData.turn(-roll * A); ctl.ailL.userData.turn(roll * A);
      ctl.flapR.userData.turn(-roll * A * 0.7 + flap * 0.25); ctl.flapL.userData.turn(roll * A * 0.7 + flap * 0.25);
      ctl.lefR.userData.turn(-flap * 0.45); ctl.lefL.userData.turn(-flap * 0.45);
      ctl.stabR.userData.turn(-pitch * A - roll * A * 0.4); ctl.stabL.userData.turn(-pitch * A + roll * A * 0.4);
      ctl.rudR.userData.turn(yaw * 26 * DEG); ctl.rudL.userData.turn(yaw * 26 * DEG);
      const v = vector * 20 * DEG, squeeze = 0.14 - ab * 0.1;
      for (const k of ['R', 'L']) { ctl['nozT' + k].userData.turn(-v + squeeze); ctl['nozB' + k].userData.turn(-v - squeeze); }
      const power = Math.max(ab, 0);
      flameMat.uniforms.uPower.value = power;
      for (const f of flames) { f.visible = power > 0.02; f.rotation.z = -v; f.scale.set((3.5 + 5.5 * ab) * flameLen, 0.36 + 0.1 * ab, 0.6); }
      glowMat.uniforms.uEmissive.value = Math.max(dry, ab) > 0.05 ? 0.5 + 0.45 * ab : 0;
      glowMat.uniforms.uColor.value.set(ab > 0.3 ? 0xffe2a0 : 0xff9a4c);
      for (const d of doors) d.userData.turn(d.userData.sign * door * 105 * DEG);
      const drop = push * 0.32;
      shoe.position.y = -0.08 - drop; shoe.visible = links[0].visible = links[1].visible = door > 0.02;
      links.forEach((l, i) => { l.scale.y = 0.08 + drop; });
      for (const t of trails) { t.visible = vapour > 0.02; t.scale.set(6 + 22 * vapour, 1, 1); }
      trailMat.uniforms.uAlpha.value = 0.25 + 0.4 * vapour;
    },
  };
  api.set({});
  return api;
}
