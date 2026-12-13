// The reactor: a made-up doughnut-shaped fusion machine (a "tokamak"), built in 18
// slices so that the front ones can be taken away to see inside.
// From the inside out: plasma, wall tiles, exhaust trough, double-walled vessel with
// ports, D-shaped magnets, ring magnets, the centre magnet stack, and the outer flask.
// The camera mostly looks from +z, so the slices at 20..160 degrees are the "front".
import * as THREE from 'three';
import { PAL, partMaterial, plasmaMaterial } from './materials.js';
import { TAU, DEG, NS, SEC, COIL_AT, RC, A, KAPPA, OFF, CRYO_R, CRYO_TOP, SOL_R, dPoint, dLoop, rectLoop, arcLoop, sweep, merge, box, cyl, put, bar, pipe } from './geo.js';

const X = new THREE.Vector3(1, 0, 0);
/** Box shapes (not yet objects), so lots of small details can be joined into one object. */
const bx = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
function barGeo(a, b, w, w2 = w, extra = 0) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const g = new THREE.BoxGeometry(va.distanceTo(vb) + extra, w, w2);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(X, vb.clone().sub(va).normalize()));
  const m = va.add(vb).multiplyScalar(0.5);
  return g.translate(m.x, m.y, m.z);
}
const rotY = (g, a) => g.rotateY(-a);        // turn a shape round the upright axis by angle a
const mesh = (g, m) => new THREE.Mesh(g, m);

export const RING_TH = [22, 50, 100, -22, -50, -100];       // where the six ring magnets sit round the D
export const OPEN_PORT = 10 * DEG;                           // ports sit 10 degrees after each D magnet

export function buildReactor() {
  const root = new THREE.Group();

  // ---- shared materials (one per kind of part, so a whole layer can be changed at once) ----
  const M = {
    vessel: partMaterial(PAL.steel), vesselRib: partMaterial(PAL.steelDark),
    firstWall: [partMaterial(PAL.firstWall), partMaterial(PAL.firstWallB)],      // thin armour facing the plasma
    wall: [partMaterial(PAL.blanket), partMaterial(PAL.blanketB)],               // thick blocks behind it
    cassette: [partMaterial(PAL.steelDark), partMaterial(PAL.cassetteB)],
    target: partMaterial(PAL.tungsten),
    strike: partMaterial(PAL.hot, { emissive: 0.8 }),
    coil: [partMaterial(PAL.coil), partMaterial(PAL.coil)],
    winding: partMaterial(PAL.ice),
    coilRib: partMaterial(PAL.coilDark),
    coilLight: partMaterial(PAL.cyan, { emissive: 0.9 }),
    ring: partMaterial(PAL.ring), ringJoint: partMaterial(PAL.ringDark), ringClamp: partMaterial(PAL.coilDark),
    port: partMaterial(PAL.steelDark), bellows: partMaterial(PAL.steel), flange: partMaterial(PAL.cryoRib), pump: partMaterial(PAL.gold),
    support: partMaterial(PAL.steelDark), flex: partMaterial(PAL.steel),
    coldMain: partMaterial(PAL.cyan, { emissive: 0.45 }), valve: partMaterial(PAL.red),
    hotMain: partMaterial(PAL.hotPipe),
    cryo: partMaterial(PAL.cryo), cryoRib: partMaterial(PAL.cryoRib), hatch: partMaterial(PAL.gold), hatchRim: partMaterial(PAL.steelDark),
  };

  // ---- shapes shared by all 18 slices (drawn in a slice's own frame: its D magnet at angle 0) ----
  const a0 = -COIL_AT, a1 = SEC - COIL_AT, am = (a0 + a1) / 2;
  // the vessel: two steel shells with ribs between them
  const vesselGeo = merge([sweep(dLoop(OFF.vesselOut), a0, a1, { hole: dLoop(OFF.vesselOut - 0.13) }), sweep(dLoop(OFF.vesselIn + 0.13), a0, a1, { hole: dLoop(OFF.vesselIn) })]);
  const ribs = [];
  for (let th = 0; th < 360; th += 20) ribs.push(sweep(arcLoop(OFF.vesselIn + 0.13, OFF.vesselOut - 0.13, th - 3, th + 3, 1), a0, a1));
  const vesselRibGeo = merge(ribs);
  // wall tiles: ten round the tube and two across each slice, leaving the bottom free for the exhaust.
  // Each is a thin armour tile on a thick block. Two colours, laid like a chessboard.
  const TILE0 = -60, TILE_N = 10, TILE_STEP = 30, FW = 0.5;
  const tiles = { fw: [[], []], blk: [[], []] };
  for (let j = 0; j < TILE_N; j++) for (let h = 0; h < 2; h++) {
    const p0 = h ? am : a0, p1 = h ? a1 : am, t0 = TILE0 + j * TILE_STEP, t1 = t0 + TILE_STEP;
    tiles.fw[(j + h) % 2].push(sweep(arcLoop(OFF.wallIn, FW, t0, t1), p0, p1));
    tiles.blk[(j + h) % 2].push(sweep(arcLoop(FW, OFF.wallOut, t0, t1), p0, p1));
  }
  const fwGeo = tiles.fw.map(merge), blkGeo = tiles.blk.map(merge);
  // the exhaust ("divertor"): three cassettes per slice, each a steel body lined with dark tungsten
  const trough = (th) => { const u = (th - 240) / 60; return 0.3 + 0.62 * (Math.sin(u * TAU - Math.PI / 2) * 0.5 + 0.5) * (u > 0.02 && u < 0.98 ? 1 : 0.2); };
  const liner = (th) => trough(th) + 0.14;
  const cass = [0, 1, 2].map((k) => { const p0 = a0 + ((a1 - a0) * k) / 3, p1 = a0 + ((a1 - a0) * (k + 1)) / 3; return [sweep(arcLoop(liner, OFF.wallOut, 240, 300, 12), p0, p1), sweep(arcLoop(trough, liner, 240, 300, 12), p0, p1)]; });
  const targetGeo = merge(cass.map((c) => c[1]));
  const strikeGeo = merge([252, 288].map((th) => sweep(arcLoop(0.78, 0.9, th - 5, th + 5, 2), a0 + 0.01, a1 - 0.01)));

  // the D-shaped magnet: steel case, a pale band where the superconducting cable is wound, and ribs
  const shape = (o, n = 48) => dLoop(o, n).map((p) => new THREE.Vector2(p[0], p[1]));
  const ringShape = (oOut, oIn) => { const s = new THREE.Shape(shape(oOut)); s.holes.push(new THREE.Path(shape(oIn).reverse())); return s; };
  const ex = (s, depth) => new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -depth / 2);
  const coilGeo = ex(ringShape(OFF.coilOut, OFF.coilIn), 0.8);
  const windGeo = ex(ringShape(OFF.coilOut - 0.24, OFF.coilIn + 0.24), 0.92);
  const mid = (OFF.coilIn + OFF.coilOut) / 2;
  const ribTh = [-78, -56, -34, -12, 12, 34, 56, 78, 124, -124];
  const coilRibGeo = merge(ribTh.map((th) => barGeo([...dPoint(th * DEG, OFF.coilIn - 0.06), 0], [...dPoint(th * DEG, OFF.coilOut + 0.06), 0], 0.36, 1.04)));
  // braces between neighbouring D magnets (they sit in the gap, at the port angle)
  const braceGeo = merge([36, -36, 66, -66].map((th) => { const [r, y] = dPoint(th * DEG, mid); return rotY(bx(0.55, 0.7, 2 * r * Math.sin(SEC / 2) - 0.7, r * Math.cos(SEC / 2), y, 0), OPEN_PORT); }));
  // the leg under each D magnet: foot, a row of bendy plates, cap
  const legX = RC - 0.3, legTop = dPoint(270 * DEG, OFF.coilOut)[1];
  const legGeo = merge([bx(1.7, 0.4, 1.5, legX, -8.3, 0), bx(1.5, 0.45, 1.3, legX, legTop - 0.2, 0)]);
  const flexGeo = merge([-0.55, -0.28, 0, 0.28, 0.55].map((dx) => bx(0.14, legTop + 8.1 - 0.4, 1.15, legX + dx, (legTop - 8.1 - 0.4) / 2, 0)));
  // ring magnets: six flat rings outside the D magnets, with a joint block each slice and clamps on the D magnet
  const ringPts = RING_TH.map((th) => dPoint(th * DEG, OFF.ringAt + 0.15));
  const ringGeo = merge(ringPts.map(([r, y]) => sweep(rectLoop(r - 0.5, r + 0.5, y - 0.45, y + 0.45), a0, a1)));
  const ringJointGeo = merge(ringPts.map(([r, y]) => rotY(bx(1.2, 1.1, 0.8, r, y, 0), OPEN_PORT)));
  const ringClampGeo = merge(ringPts.filter((_, k) => Math.abs(RING_TH[k]) < 90).flatMap(([r, y]) => [bx(1.3, 0.22, 0.6, r, y + 0.56, 0), bx(1.3, 0.22, 0.6, r, y - 0.56, 0), bx(0.22, 1.3, 0.6, r + 0.62, y, 0)]));
  // cold ring main under the magnets, a feeder up to this D magnet, a junction box and a red valve
  const feedFrom = dPoint(-34 * DEG, OFF.coilOut - 0.1);
  const coldGeo = sweep(rectLoop(12.9, 13.3, -7.9, -7.5), a0, a1);
  const feedGeo = merge([barGeo([12.9, -7.7, 0], [feedFrom[0], -7.7, 0], 0.28, 0.28, 0.28), barGeo([feedFrom[0], -7.7, 0], [feedFrom[0], feedFrom[1], 0], 0.28, 0.28, 0.28), bx(0.8, 0.7, 0.8, feedFrom[0], feedFrom[1] - 0.2, 0)]);
  const valveGeo = bx(0.5, 0.5, 0.5, 11.7, -7.7, 0);
  // ports through the gap between magnets: a side port with bellows, one angled up, one angled down to a pump
  const upFrom = dPoint(66 * DEG, OFF.vesselOut - 0.1), dnFrom = dPoint(-66 * DEG, OFF.vesselOut - 0.1);
  const P = (g) => rotY(g, OPEN_PORT);
  const portGeo = merge([P(bx(4.3, 1.7, 1.4, 12.05, 0, 0)), P(barGeo([...upFrom, 0], [12.3, 6.3, 0], 0.8, 0.9)), P(barGeo([...dnFrom, 0], [12.0, -6.1, 0], 0.8, 0.9))]);
  const bellowsGeo = merge([11.3, 11.9, 12.5].map((r) => P(bx(0.28, 2.05, 1.75, r, 0, 0))));
  const flangeGeo = merge([P(bx(0.3, 2.3, 2.0, 13.2, 0, 0)), P(bx(0.4, 1.5, 1.5, 12.45, 6.4, 0))]);
  const pumpGeo = P(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 10).rotateZ(Math.PI / 2).translate(12.6, -6.4, 0));
  // hot water: a ring main above, and a pipe up to it from the top port
  const hotGeo = sweep(rectLoop(12.5, 12.9, 7.5, 7.9), a0, a1);
  const hotUpGeo = P(barGeo([12.4, 6.4, 0], [12.7, 7.6, 0], 0.4, 0.4, 0.3));
  // the outer flask ("cryostat") wall, with stiffening ribs, a hatch, and smaller covers above and below
  const cryoGeo = sweep(rectLoop(CRYO_R, CRYO_R + 0.4, -8.8, CRYO_TOP), a0, a1);
  const cryoRibGeo = merge([-6.4, -3.2, 3.2, 6.4].map((y) => sweep(rectLoop(CRYO_R + 0.4, CRYO_R + 0.75, y - 0.22, y + 0.22), a0, a1)));
  const cryoPostGeo = rotY(bx(0.45, 17.6, 0.5, CRYO_R + 0.6, 0, 0), OPEN_PORT + 10 * DEG);
  const hatchGeo = P(bx(0.5, 2.2, 1.9, CRYO_R + 0.62, 0, 0));
  const hatchRimGeo = merge([P(bx(0.4, 2.9, 2.6, CRYO_R + 0.5, 0, 0)), P(bx(0.5, 0.5, 0.5, CRYO_R + 0.9, 0, 0)), P(bx(0.4, 1.3, 1.3, CRYO_R + 0.5, 5.0, 0)), P(bx(0.4, 1.3, 1.3, CRYO_R + 0.5, -5.0, 0))]);

  const sectors = [], cryoSecs = [], coilLights = [];
  for (let i = 0; i < NS; i++) {
    const ang = i * SEC + COIL_AT, mdl = i * SEC + SEC / 2;
    const s = new THREE.Group(); s.rotation.y = -ang;
    s.userData = { i, dir: [Math.cos(mdl), Math.sin(mdl)] };
    s.add(mesh(vesselGeo, M.vessel), mesh(vesselRibGeo, M.vesselRib));
    for (const k of [0, 1]) s.add(mesh(fwGeo[k], M.firstWall[(i + k) % 2]), mesh(blkGeo[k], M.wall[(i + k) % 2]));
    cass.forEach((c, k) => s.add(mesh(c[0], M.cassette[(i + k) % 2])));
    s.add(mesh(targetGeo, M.target), mesh(strikeGeo, M.strike));
    s.add(mesh(coilGeo, M.coil[i % 2]), mesh(windGeo, M.winding), mesh(coilRibGeo, M.coilRib), mesh(braceGeo, M.coilRib));
    for (const y of [-2.2, 0, 2.2]) {            // three status lights on the outer leg
      const [r] = dPoint(Math.asin(y / (KAPPA * A)), OFF.coilOut);
      coilLights.push(put(s, box(0.3, 0.7, 0.5, PAL.cyan, { mat: M.coilLight }), r + 0.1, y, 0));
    }
    s.add(mesh(legGeo, M.support), mesh(flexGeo, M.flex));
    s.add(mesh(ringGeo, M.ring), mesh(ringJointGeo, M.ringJoint), mesh(ringClampGeo, M.ringClamp));
    s.add(mesh(coldGeo, M.coldMain), mesh(feedGeo, M.coldMain), mesh(valveGeo, M.valve));
    s.add(mesh(portGeo, M.port), mesh(bellowsGeo, M.bellows), mesh(flangeGeo, M.flange), mesh(pumpGeo, M.pump));
    s.add(mesh(hotGeo, M.hotMain), mesh(hotUpGeo, M.hotMain));
    root.add(s); sectors.push(s);

    // the outer flask's wall is a separate slice, so more of it can be taken away
    const c = new THREE.Group(); c.rotation.y = -ang;
    c.userData = { i, dir: [Math.cos(mdl), Math.sin(mdl)] };
    c.add(mesh(cryoGeo, M.cryo), mesh(cryoRibGeo, M.cryoRib), mesh(cryoPostGeo, M.cryoRib), mesh(hatchGeo, M.hatch), mesh(hatchRimGeo, M.hatchRim));
    root.add(c); cryoSecs.push(c);
  }

  // ---- the centre magnet: a stack of six coils squeezed between plates by nine tie bars ----
  const solenoid = new THREE.Group(); root.add(solenoid);
  const solBands = [];
  for (let k = 0; k < 6; k++) {
    const y = -5.25 + k * 2.1;
    put(solenoid, cyl(SOL_R, SOL_R, 1.9, k % 2 ? PAL.solenoid : PAL.solenoidDark, {}, 18), 0, y, 0);
    solBands.push(put(solenoid, cyl(SOL_R - 0.1, SOL_R - 0.1, 0.24, PAL.cyan, { emissive: 0.8 }, 18), 0, y + 1.05, 0));
  }
  const tie = partMaterial(PAL.steelDark);
  for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + 0.17; put(solenoid, box(0.34, 13.4, 0.5, PAL.steelDark, { mat: tie }), Math.cos(a) * (SOL_R + 0.12), 0, Math.sin(a) * (SOL_R + 0.12)).rotation.y = -a; }
  for (const y of [6.6, -6.6]) put(solenoid, cyl(SOL_R + 0.32, SOL_R + 0.32, 0.5, PAL.steel, {}, 18), 0, y, 0);
  put(solenoid, cyl(1.0, 1.0, 1.0, PAL.steelDark), 0, 7.35, 0);
  put(solenoid, cyl(1.3, 1.3, 0.25, PAL.steel), 0, 7.95, 0);
  put(solenoid, cyl(1.1, 1.4, 1.75, PAL.steelDark), 0, -7.63, 0);
  // its two thick power leads, running out over the back of the machine
  const leadMat = partMaterial(PAL.ice);
  for (const dx of [-0.55, 0.55]) { pipe(solenoid, [[dx, 7.6, 0], [dx, 8.3, 0], [dx, 8.3, -13.6]], 0.42, PAL.ice, { mat: leadMat }); for (const z of [-4, -8, -12]) put(solenoid, box(0.62, 0.62, 0.5, PAL.cyan, { emissive: 0.7 }), dx, 8.3, z); }

  // ---- the plasma: one unbroken ring ----
  const NT = 96, NP = 40, pp = [], pn = [], puv = [], idx = [];
  for (let i = 0; i <= NT; i++) for (let j = 0; j <= NP; j++) {
    const ph = (i / NT) * TAU, th = (j / NP) * TAU;
    const [r, y] = dPoint(th, -0.22), [r2, y2] = dPoint(th, 1);
    pp.push(r * Math.cos(ph), y, r * Math.sin(ph));
    pn.push((r2 - r) * Math.cos(ph), y2 - y, (r2 - r) * Math.sin(ph));
    puv.push(i / NT, j / NP);
  }
  for (let i = 0; i < NT; i++) for (let j = 0; j < NP; j++) { const a = i * (NP + 1) + j, b = a + NP + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); pg.setAttribute('normal', new THREE.Float32BufferAttribute(pn, 3));
  pg.setAttribute('uv', new THREE.Float32BufferAttribute(puv, 2)); pg.setIndex(idx);
  const plasmaMat = plasmaMaterial();
  const plasma = mesh(pg, plasmaMat); root.add(plasma);
  // two thin glowing "legs" from the bottom of the plasma down into the exhaust trough
  const legMat = partMaterial(PAL.magenta, { emissive: 0.85, side: THREE.DoubleSide });
  const bottom = dPoint(270 * DEG, -0.05);
  const legs = new THREE.Group(); root.add(legs);
  for (const th of [252, 288]) {
    const end = dPoint(th * DEG, 0.74), w = 0.09;
    legs.add(mesh(sweep([[bottom[0] - w, bottom[1]], [bottom[0] + w, bottom[1]], [end[0] + w, end[1]], [end[0] - w, end[1]]], 0, TAU, { caps: false, segs: 72 }), legMat));
  }

  // ---- lid of the outer flask: rim, cone, ribs, lifting lugs, manholes and a centre cap ----
  const lid = new THREE.Group(); root.add(lid);
  const lidMat = partMaterial(PAL.cryo), lidRib = partMaterial(PAL.cryoRib), lug = partMaterial(PAL.gold), man = partMaterial(PAL.steelDark);
  put(lid, cyl(CRYO_R + 0.75, CRYO_R + 0.75, 0.5, PAL.cryo, { mat: lidRib }, 36), 0, CRYO_TOP + 0.25, 0);
  put(lid, cyl(8.5, CRYO_R + 0.4, 1.7, PAL.cryo, { mat: lidMat }, 36), 0, CRYO_TOP + 1.35, 0);
  put(lid, cyl(8.5, 8.5, 0.3, PAL.cryo, { mat: lidRib }, 36), 0, CRYO_TOP + 2.35, 0);
  put(lid, cyl(6.2, 6.2, 0.2, PAL.cryo, { mat: lidMat }, 36), 0, CRYO_TOP + 2.6, 0);
  put(lid, cyl(2.6, 3.0, 1.3, PAL.steelDark, {}, 18), 0, CRYO_TOP + 3.35, 0);
  put(lid, cyl(3.2, 3.2, 0.25, PAL.cryoRib, { mat: lidRib }, 18), 0, CRYO_TOP + 2.83, 0);
  put(lid, cyl(1.0, 1.0, 0.5, PAL.gold, { mat: lug }, 12), 0, CRYO_TOP + 4.25, 0);
  for (let i = 0; i < NS; i++) {
    const g = new THREE.Group(); g.rotation.y = -i * SEC; lid.add(g);
    bar(g, [8.6, CRYO_TOP + 2.3, 0], [CRYO_R + 0.3, CRYO_TOP + 0.62, 0], 0.4, PAL.cryoRib, { mat: lidRib });
    if (i % 3 === 0) put(g, box(0.9, 0.8, 0.4, PAL.gold, { mat: lug }), CRYO_R - 0.4, CRYO_TOP + 1.0, 1.2);
    if (i % 3 === 1) { const h = new THREE.Group(); h.rotation.y = -SEC / 2; g.add(h); put(h, cyl(0.8, 0.8, 0.3, PAL.steelDark, { mat: man }, 10), 7.2, CRYO_TOP + 2.65, 0); }
  }

  // ---- the base it all stands on (stays put) ----
  put(root, cyl(15.8, 16.2, 1.7, PAL.concrete, {}, 36), 0, -9.65, 0);
  put(root, cyl(CRYO_R, CRYO_R, 0.3, PAL.concreteDark, {}, 36), 0, -8.65, 0);
  // floor plates, rails and anchor blocks inside the flask
  const railMat = partMaterial(PAL.steelDark), plateMat = partMaterial(PAL.navy), blockMat = partMaterial(PAL.gold);
  for (const r of [4.2, 9.6, 12.2]) root.add(mesh(sweep(rectLoop(r, r + 0.35, -8.5, -8.36), 0, TAU, { caps: false, segs: 72 }), railMat));
  const plates = [], blocks = [], spokes = [];
  for (let i = 0; i < NS; i++) {
    const a = i * SEC + COIL_AT;
    plates.push(rotY(bx(2.3, 0.16, 2.1, RC - 0.3, -8.44, 0), a));
    blocks.push(rotY(bx(0.5, 0.3, 0.5, 11.0, -8.36, 0), a));
    spokes.push(rotY(bx(8.6, 0.06, 0.14, 8.4, -8.47, 0), i * SEC));
  }
  root.add(mesh(merge(plates), plateMat), mesh(merge(blocks), blockMat), mesh(merge(spokes), railMat));
  // anchor bolts round the concrete base
  const bolts = [];
  for (let i = 0; i < 36; i++) bolts.push(rotY(bx(0.5, 0.35, 0.5, 15.2, -8.7, 0), (i / 36) * TAU));
  root.add(mesh(merge(bolts), blockMat));

  return { root, sectors, cryoSecs, lid, solenoid, solBands, plasma, plasmaMat, legs, legMat, coilLights, M, ringPts };
}

// ------------------------------------------------------------------ inside the plasma
/** A nucleus: a clump of protons (pink) and neutrons (pale blue). */
function buildNucleus(protons, neutrons) {
  const g = new THREE.Group();
  const spots = { 1: [[0, 0, 0]], 2: [[-0.8, 0.15, 0], [0.8, -0.15, 0]], 3: [[-0.85, -0.5, 0.1], [0.85, -0.5, 0.1], [0, 0.95, -0.1]], 4: [[-0.85, -0.6, 0.5], [0.85, -0.6, 0.5], [0, 0.9, 0.5], [0, -0.1, -0.8]] }[protons + neutrons];
  const kinds = { '1,1': 'pn', '1,2': 'npn', '2,2': 'pnnp', '0,1': 'n' }[`${protons},${neutrons}`];
  spots.forEach((p, i) => put(g, new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), partMaterial(kinds[i] === 'p' ? 0xff5a7a : 0xcdd6ff)), ...p));
  return g;
}
/** The close-up world: two fuel nuclei, what they turn into, a flash, and a dark glowing backdrop. */
export function buildMicro() {
  const group = new THREE.Group();
  const backMat = partMaterial(0x2a1848, { side: THREE.BackSide });
  group.add(new THREE.Mesh(new THREE.SphereGeometry(90, 16, 10), backMat));
  const D = buildNucleus(1, 1), Tn = buildNucleus(1, 2), He = buildNucleus(2, 2), N = buildNucleus(0, 1);
  const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 9), partMaterial(PAL.white, { emissive: 1 }));
  const trail = [];
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.7 - i * 0.09, 8, 6), partMaterial(PAL.cyan, { emissive: 0.9 - i * 0.1 })); group.add(b); trail.push(b); }
  group.add(D, Tn, He, N, flash);
  return { group, backMat, D, T: Tn, He, N, flash, trail };
}
