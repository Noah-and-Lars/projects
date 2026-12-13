// The 3D models: a made-up doughnut-shaped fusion reactor (a "tokamak") built in 18
// slices so it can be opened up, plus the plant around it: heating, cold plant, fuel,
// and the steam-turbine line that would turn its heat into electricity.
// Sizes are in metres. y is up; the middle of the plasma ring is at y = 0 and the hall
// floor is at FLOOR_Y. Angles go round the upright axis: x = r cos(a), z = r sin(a).
// The camera mostly looks from +z, so the slices at 40..140 degrees are the "front".
import * as THREE from 'three';
import { PAL, partMaterial, floorMaterial, plasmaMaterial, newId } from './materials.js';

const TAU = Math.PI * 2, DEG = Math.PI / 180;
export const NS = 18;                    // slices (one big D-shaped magnet each)
export const SEC = TAU / NS;             // 20 degrees
export const COIL_AT = 5 * DEG;          // the magnet sits 5 degrees into its slice, the port 15 degrees in
export const FLOOR_Y = -10.5;
// The plasma's D-shaped cross-section
export const RC = 6.6, A = 2.0, KAPPA = 1.75, DELTA = 0.4;
// How far outside the plasma edge each layer starts and ends
export const OFF = { wallIn: 0.35, wallOut: 1.05, vesselIn: 1.15, vesselOut: 1.6, coilIn: 1.85, coilOut: 2.75, ringAt: 3.3 };
export const CRYO_R = 14.2, CRYO_TOP = 8.8, SOL_R = 1.7;
export const BEAM_Z = 6;                 // the heating beam flies along x at this z
export const POWER_Z = 27;               // the turbine line

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

/** A point [r, y] on the plasma's D-shaped edge at angle th, pushed outwards by off metres. */
export function dPoint(th, off = 0) {
  const a = th + DELTA * Math.sin(th);
  const r = RC + A * Math.cos(a), y = KAPPA * A * Math.sin(th);
  const dr = -A * Math.sin(a) * (1 + DELTA * Math.cos(th)), dy = KAPPA * A * Math.cos(th);
  const l = Math.hypot(dr, dy);
  return [r + (dy / l) * off, y - (dr / l) * off];
}
const dLoop = (off, n = 40) => Array.from({ length: n }, (_, i) => dPoint((i / n) * TAU, off));
const rectLoop = (r0, r1, y0, y1) => [[r0, y0], [r1, y0], [r1, y1], [r0, y1]];
function ccw(loop) {
  let s = 0;
  for (let i = 0; i < loop.length; i++) { const p = loop[i], q = loop[(i + 1) % loop.length]; s += p[0] * q[1] - q[0] * p[1]; }
  return s < 0 ? loop.slice().reverse() : loop;
}
/** A slice of ring between two offsets from the plasma, from angle t0 to t1 (degrees), or with a custom inner edge. */
function arcLoop(offIn, offOut, t0, t1, n = 4) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(dPoint((t0 + ((t1 - t0) * i) / n) * DEG, offOut));
  for (let i = n; i >= 0; i--) { const th = t0 + ((t1 - t0) * i) / n; pts.push(dPoint(th * DEG, typeof offIn === 'function' ? offIn(th) : offIn)); }
  return ccw(pts);
}

/**
 * Sweep a closed outline (points [r, y]) round the upright axis from angle p0 to p1.
 * hole: an optional second outline cut out of the middle. The two ends are capped,
 * so a slice looks solid when its neighbour is taken away.
 */
function sweep(outer, p0, p1, { hole = null, segs = 4, caps = true } = {}) {
  outer = ccw(outer); if (hole) hole = ccw(hole);
  const pos = [], nor = [];
  const P = (p, a) => [p[0] * Math.cos(a), p[1], p[0] * Math.sin(a)];
  const N3 = (n, a) => [n[0] * Math.cos(a), n[1], n[0] * Math.sin(a)];
  const tri = (a, b, c, na, nb, nc) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    const d = cx * (na[0] + nb[0] + nc[0]) + cy * (na[1] + nb[1] + nc[1]) + cz * (na[2] + nb[2] + nc[2]);
    if (d < 0) { pos.push(...a, ...c, ...b); nor.push(...na, ...nc, ...nb); } else { pos.push(...a, ...b, ...c); nor.push(...na, ...nb, ...nc); }
  };
  const side = (loop, sign) => {
    const n = loop.length;
    const en = loop.map((p, j) => { const q = loop[(j + 1) % n]; const dr = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dr, dy) || 1; return [(sign * dy) / l, (-sign * dr) / l]; });
    const vn = (j, end) => { const e = en[j], o = en[(j + (end ? 1 : -1) + n) % n]; if (e[0] * o[0] + e[1] * o[1] > 0.8) { const x = e[0] + o[0], y = e[1] + o[1], l = Math.hypot(x, y); return [x / l, y / l]; } return e; };
    for (let j = 0; j < n; j++) {
      const p = loop[j], q = loop[(j + 1) % n], na = vn(j, false), nb = vn(j, true);
      for (let k = 0; k < segs; k++) {
        const a0 = p0 + ((p1 - p0) * k) / segs, a1 = p0 + ((p1 - p0) * (k + 1)) / segs;
        tri(P(p, a0), P(q, a0), P(q, a1), N3(na, a0), N3(nb, a0), N3(nb, a1));
        tri(P(p, a0), P(q, a1), P(p, a1), N3(na, a0), N3(nb, a1), N3(na, a1));
      }
    }
  };
  side(outer, 1);
  if (hole) side(hole, -1);
  if (caps) {
    const v2 = (l) => l.map((p) => new THREE.Vector2(p[0], p[1]));
    const all = hole ? outer.concat(hole) : outer;
    const tris = THREE.ShapeUtils.triangulateShape(v2(outer), hole ? [v2(hole)] : []);
    for (const [a, n] of [[p0, [Math.sin(p0), 0, -Math.cos(p0)]], [p1, [-Math.sin(p1), 0, Math.cos(p1)]]]) {
      for (const t of tris) tri(P(all[t[0]], a), P(all[t[1]], a), P(all[t[2]], a), n, n, n);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

const mat = (color, opts) => (opts && opts.mat) || partMaterial(color, opts);
const box = (w, h, d, color, opts) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
const cyl = (r0, r1, h, color, opts, seg = 16) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat(color, opts));
function put(parent, mesh, x, y, z) { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
/** A square bar from point a to point b (any direction). */
function bar(parent, a, b, w, color, opts = {}) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const m = box(va.distanceTo(vb) + (opts.extra ?? 0), w, opts.w2 ?? w, color, opts);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(X, vb.clone().sub(va).normalize());
  parent.add(m); return m;
}
/** A pipe through a list of points; one material, so it reads as one object. */
function pipe(parent, pts, w, color, opts = {}) {
  const m = partMaterial(color, opts);
  for (let i = 1; i < pts.length; i++) bar(parent, pts[i - 1], pts[i], w, color, { mat: m, extra: w });
  return m;
}
/** A round tank lying along a direction: 'x' or 'z', or standing ('y'). */
function tank(parent, r, len, axis, color, x, y, z, opts) {
  const m = cyl(r, r, len, color, opts, 14);
  if (axis === 'x') m.rotation.z = Math.PI / 2; else if (axis === 'z') m.rotation.x = Math.PI / 2;
  return put(parent, m, x, y, z);
}

// ------------------------------------------------------------------ the reactor
export function buildReactor() {
  const root = new THREE.Group();

  // ---- shared materials (one per kind of part, so a whole layer can be changed at once) ----
  const M = {
    vessel: partMaterial(PAL.steel),
    wall: [partMaterial(PAL.blanket), partMaterial(PAL.blanketB)],       // chequered wall tiles
    divertor: partMaterial(PAL.tungsten),
    strike: partMaterial(PAL.hot, { emissive: 0.8 }),
    coil: [partMaterial(PAL.coil), partMaterial(PAL.coil)],
    coilLight: partMaterial(PAL.cyan, { emissive: 0.9 }),
    ring: partMaterial(PAL.ring),
    ringClamp: partMaterial(PAL.coilDark),
    port: partMaterial(PAL.steelDark),
    flange: partMaterial(PAL.steel),
    support: partMaterial(PAL.steelDark),
    coldMain: partMaterial(PAL.cyan, { emissive: 0.45 }),
    hotMain: partMaterial(0x8a4a48),
    cryo: partMaterial(PAL.cryo),
    cryoRib: partMaterial(PAL.cryoRib),
    hatch: partMaterial(PAL.gold),
  };

  // ---- the 18 slices ----
  const vesselLoop = dLoop(OFF.vesselOut), vesselHole = dLoop(OFF.vesselIn);
  const coilShape = new THREE.Shape(dLoop(OFF.coilOut, 48).map((p) => new THREE.Vector2(p[0], p[1])));
  coilShape.holes.push(new THREE.Path(dLoop(OFF.coilIn, 48).reverse().map((p) => new THREE.Vector2(p[0], p[1]))));
  const coilGeo = new THREE.ExtrudeGeometry(coilShape, { depth: 0.8, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.4);
  const a0 = -COIL_AT, a1 = SEC - COIL_AT, aPort = 10 * DEG;               // a slice in its own frame: magnet at angle 0
  const vesselGeo = sweep(vesselLoop, a0, a1, { hole: vesselHole });
  // wall tiles: ten round the tube, leaving the bottom free for the exhaust
  const TILE0 = -60, TILE_N = 10, TILE_STEP = 30;
  const tileGeo = [];
  for (let j = 0; j < TILE_N; j++) tileGeo.push(sweep(arcLoop(OFF.wallIn, OFF.wallOut, TILE0 + j * TILE_STEP, TILE0 + (j + 1) * TILE_STEP), a0, a1));
  // the exhaust ("divertor"): a dark W-shaped trough along the bottom
  const trough = (th) => { const u = (th - 240) / 60; return 0.3 + 0.62 * Math.max(0, Math.sin(u * TAU * 1.0 - Math.PI / 2) * 0.5 + 0.5) * (u > 0.02 && u < 0.98 ? 1 : 0.2); };
  const divGeo = sweep(arcLoop(trough, OFF.wallOut, 240, 300, 12), a0, a1);
  const strikeGeo = [252, 288].map((th) => sweep(arcLoop(0.78, 0.9, th - 5, th + 5, 2), a0 + 0.01, a1 - 0.01));
  // flat ring magnets, outside the D magnets
  const RING_TH = [22, 58, 100, -22, -58, -100];
  const ringPts = RING_TH.map((th) => dPoint(th * DEG, OFF.ringAt + 0.15));
  const ringGeo = ringPts.map(([r, y]) => sweep(rectLoop(r - 0.5, r + 0.5, y - 0.45, y + 0.45), a0, a1));
  const coldGeo = sweep(rectLoop(12.9, 13.3, -7.9, -7.5), a0, a1);
  const hotGeo = sweep(rectLoop(12.5, 12.9, 7.5, 7.9), a0, a1);
  const cryoGeo = sweep(rectLoop(CRYO_R, CRYO_R + 0.4, -8.8, CRYO_TOP), a0, a1);
  const ribGeo = [-6.4, -3.2, 3.2, 6.4].map((y) => sweep(rectLoop(CRYO_R + 0.4, CRYO_R + 0.75, y - 0.22, y + 0.22), a0, a1));
  const feedFrom = dPoint(-34 * DEG, OFF.coilOut - 0.1);                  // where the cold pipe meets each D magnet
  const upFrom = dPoint(52 * DEG, OFF.vesselOut - 0.1);                   // where the hot pipe leaves the vessel

  const sectors = [], cryoSecs = [], coilLights = [];
  for (let i = 0; i < NS; i++) {
    const ang = i * SEC + COIL_AT, mid = i * SEC + SEC / 2;
    const s = new THREE.Group(); s.rotation.y = -ang;
    s.userData = { i, dir: [Math.cos(mid), Math.sin(mid)] };
    s.add(new THREE.Mesh(vesselGeo, M.vessel));
    for (let j = 0; j < TILE_N; j++) s.add(new THREE.Mesh(tileGeo[j], M.wall[(i + j) % 2]));
    s.add(new THREE.Mesh(divGeo, M.divertor));
    for (const g of strikeGeo) s.add(new THREE.Mesh(g, M.strike));
    // the D-shaped magnet, with three status lights on its outer leg
    s.add(new THREE.Mesh(coilGeo, M.coil[i % 2]));
    for (const y of [-2.2, 0, 2.2]) {
      const [r] = dPoint(Math.asin(y / (KAPPA * A)), OFF.coilOut);
      const l = put(s, box(0.22, 0.6, 0.5, PAL.cyan, { mat: M.coilLight }), r + 0.06, y, 0);
      coilLights.push(l);
    }
    ringGeo.forEach((g) => s.add(new THREE.Mesh(g, M.ring)));
    ringPts.forEach(([r, y], k) => { if (Math.abs(RING_TH[k]) < 90) put(s, box(1.25, 1.1, 0.45, PAL.coilDark, { mat: M.ringClamp }), r, y, 0); });      // clamp where ring meets D magnet
    // cold ring main under the magnets and a feeder up to this one
    s.add(new THREE.Mesh(coldGeo, M.coldMain));
    pipe(s, [[12.9, -7.7, 0], [feedFrom[0], -7.7, 0], [feedFrom[0], feedFrom[1], 0]], 0.28, PAL.cyan, { mat: M.coldMain });
    // leg holding the magnet up
    put(s, box(0.9, 2.3, 0.9, PAL.steelDark, { mat: M.support }), RC - 0.3, -7.4, 0);
    // side port between this magnet and the next, with a flange
    const pg = new THREE.Group(); pg.rotation.y = -aPort; s.add(pg);
    put(pg, box(4.3, 1.7, 1.4, PAL.steelDark, { mat: M.port }), 12.05, 0, 0);
    put(pg, box(0.3, 2.2, 1.9, PAL.steel, { mat: M.flange }), 13.2, 0, 0);
    // hot water main above, and a pipe up to it from the vessel
    s.add(new THREE.Mesh(hotGeo, M.hotMain));
    bar(pg, [upFrom[0], upFrom[1], 0], [12.5, 7.7, 0], 0.42, PAL.hot, { mat: M.hotMain });
    root.add(s); sectors.push(s);

    // the outer flask's wall is a separate slice, so more of it can be taken away
    const c = new THREE.Group(); c.rotation.y = -ang;
    c.userData = { i, dir: [Math.cos(mid), Math.sin(mid)] };
    c.add(new THREE.Mesh(cryoGeo, M.cryo));
    ribGeo.forEach((g) => c.add(new THREE.Mesh(g, M.cryoRib)));
    const cg = new THREE.Group(); cg.rotation.y = -aPort; c.add(cg);
    put(cg, box(0.5, 2.6, 2.3, PAL.gold, { mat: M.hatch }), CRYO_R + 0.55, 0, 0);
    put(cg, box(0.45, 17.6, 0.5, PAL.cryoRib, { mat: M.cryoRib }), CRYO_R + 0.6, 0, 2.5);
    root.add(c); cryoSecs.push(c);
  }

  // ---- the middle magnet: a stack of six ----
  const solenoid = new THREE.Group(); root.add(solenoid);
  const solBands = [];
  for (let k = 0; k < 6; k++) {
    const y = -5.25 + k * 2.1;
    put(solenoid, cyl(SOL_R, SOL_R, 1.9, k % 2 ? PAL.solenoid : PAL.solenoidDark, {}, 18), 0, y, 0);
    solBands.push(put(solenoid, cyl(SOL_R + 0.06, SOL_R + 0.06, 0.16, PAL.cyan, { emissive: 0.8 }, 18), 0, y + 1.03, 0));
  }
  put(solenoid, cyl(1.1, 1.1, 1.3, PAL.steelDark), 0, 7.05, 0);
  put(solenoid, cyl(1.4, 1.4, 0.25, PAL.steel), 0, 7.8, 0);
  put(solenoid, cyl(1.1, 1.3, 2.3, PAL.steelDark), 0, -7.4, 0);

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
  const plasma = new THREE.Mesh(pg, plasmaMat); root.add(plasma);
  // two thin glowing "legs" from the bottom of the plasma down into the exhaust trough
  const legMat = partMaterial(PAL.magenta, { emissive: 0.85, side: THREE.DoubleSide });
  const bottom = dPoint(270 * DEG, -0.05);
  const legs = new THREE.Group(); root.add(legs);
  for (const th of [252, 288]) {
    const end = dPoint(th * DEG, 0.74), w = 0.09;
    legs.add(new THREE.Mesh(sweep([[bottom[0] - w, bottom[1]], [bottom[0] + w, bottom[1]], [end[0] + w, end[1]], [end[0] - w, end[1]]], 0, TAU, { caps: false, segs: 72 }), legMat));
  }

  // ---- lid of the outer flask ----
  const lid = new THREE.Group(); root.add(lid);
  const lidMat = partMaterial(PAL.cryo), lidRib = partMaterial(PAL.cryoRib);
  put(lid, cyl(CRYO_R + 0.75, CRYO_R + 0.75, 0.5, PAL.cryo, { mat: lidRib }, 36), 0, CRYO_TOP + 0.25, 0);
  put(lid, cyl(8.5, CRYO_R + 0.4, 1.7, PAL.cryo, { mat: lidMat }, 36), 0, CRYO_TOP + 1.35, 0);
  put(lid, cyl(8.5, 8.5, 0.3, PAL.cryo, { mat: lidRib }, 36), 0, CRYO_TOP + 2.35, 0);
  put(lid, cyl(2.6, 3.0, 1.3, PAL.steelDark, {}, 18), 0, CRYO_TOP + 3.1, 0);
  put(lid, cyl(1.0, 1.0, 0.5, PAL.gold, {}, 12), 0, CRYO_TOP + 4.0, 0);
  for (let i = 0; i < NS; i++) {
    const a = i * SEC, g = new THREE.Group(); g.rotation.y = -a; lid.add(g);
    bar(g, [8.6, CRYO_TOP + 2.3, 0], [CRYO_R + 0.3, CRYO_TOP + 0.62, 0], 0.4, PAL.cryoRib, { mat: lidRib });
  }

  // ---- the base it all stands on (stays put) ----
  put(root, cyl(15.8, 16.2, 1.7, PAL.concrete, {}, 36), 0, -9.65, 0);
  put(root, cyl(CRYO_R, CRYO_R, 0.3, PAL.concreteDark, {}, 36), 0, -8.65, 0);
  // floor plates, rails and anchor blocks inside the flask
  const railMat = partMaterial(PAL.steelDark);
  for (const r of [4.2, 9.6, 12.2]) root.add(new THREE.Mesh(sweep(rectLoop(r, r + 0.35, -8.5, -8.36), 0, TAU, { caps: false, segs: 72 }), railMat));
  const plateMat = partMaterial(PAL.navy), blockMat = partMaterial(PAL.gold);
  for (let i = 0; i < NS; i++) {
    const g = new THREE.Group(); g.rotation.y = -(i * SEC + COIL_AT); root.add(g);
    put(g, box(1.7, 0.16, 1.7, PAL.navy, { mat: plateMat }), RC - 0.3, -8.44, 0);
    put(g, box(0.5, 0.3, 0.5, PAL.gold, { mat: blockMat }), 11.0, -8.36, 0);
    const g2 = new THREE.Group(); g2.rotation.y = -(i * SEC); root.add(g2);
    put(g2, box(8.6, 0.06, 0.14, PAL.steelDark, { mat: railMat }), 8.4, -8.47, 0);
  }

  return { root, sectors, cryoSecs, lid, solenoid, solBands, plasma, plasmaMat, legs, legMat, coilLights, M, ringPts };
}

// ------------------------------------------------------------------ the plant around it
/** Small glowing blobs that travel along a path, to show something flowing. */
function flow(parent, pts, n, size, color) {
  const m = partMaterial(color, { emissive: 0.95 });
  const blobs = [];
  for (let i = 0; i < n; i++) { const b = box(size, size, size, color, { mat: m }); parent.add(b); blobs.push(b); }
  const lens = [], v = pts.map((p) => new THREE.Vector3(...p));
  let total = 0;
  for (let i = 1; i < v.length; i++) { const l = v[i].distanceTo(v[i - 1]); lens.push(l); total += l; }
  const at = (u, out) => {
    let d = (((u % 1) + 1) % 1) * total;
    for (let i = 0; i < lens.length; i++) { if (d <= lens[i] || i === lens.length - 1) return out.copy(v[i]).lerp(v[i + 1], Math.min(1, d / lens[i])); d -= lens[i]; }
    return out.copy(v[0]);
  };
  /** phase: grows with time. on: 0..1 how much of the path is lit. */
  const update = (phase, on = 1) => blobs.forEach((b, i) => { const u = (i / n + phase) % 1; b.visible = on > 0 && u <= on; at(u, b.position); });
  update(0, 0);
  return { update, material: m, at };
}

/** A tiny worker in a hard hat, for scale (about 1.8 m). */
function worker(parent, x, z, ry = 0, vest = PAL.hivis) {
  const g = new THREE.Group(); g.position.set(x, FLOOR_Y, z); g.rotation.y = ry; parent.add(g);
  put(g, box(0.25, 0.8, 0.27, PAL.charcoal), -0.16, 0.4, 0); put(g, box(0.25, 0.8, 0.27, PAL.charcoal), 0.16, 0.4, 0);
  put(g, box(0.64, 0.72, 0.38, vest), 0, 1.16, 0);
  put(g, box(0.19, 0.66, 0.21, vest), -0.42, 1.17, 0); put(g, box(0.19, 0.66, 0.21, vest), 0.42, 1.17, 0);
  put(g, box(0.44, 0.4, 0.42, PAL.skin), 0, 1.72, 0);
  put(g, box(0.52, 0.2, 0.5, PAL.white), 0, 2.0, 0);
  return g;
}

export function buildPlant() {
  const g = new THREE.Group();
  const F = FLOOR_Y;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), floorMaterial());
  floor.position.y = F; g.add(floor);

  // ---------- heating 1: the beam gun (right) ----------
  const nbi = new THREE.Group(); g.add(nbi); nbi.rotation.y = 20 * DEG;
  put(nbi, box(8.5, 4.6, 5.4, PAL.gold), 21.5, 0, BEAM_Z);
  put(nbi, box(8.9, 0.5, 5.8, PAL.steelDark), 21.5, 2.5, BEAM_Z);
  put(nbi, box(8.9, 0.5, 5.8, PAL.steelDark), 21.5, -2.5, BEAM_Z);
  for (const x of [18.5, 21.5, 24.5]) put(nbi, box(0.5, 4.6, 5.6, PAL.steelDark), x, 0, BEAM_Z);
  tank(nbi, 1.9, 2.6, 'x', PAL.steelDark, 27, 0, BEAM_Z);
  const nbiLight = put(nbi, box(0.5, 1.2, 1.2, PAL.lime, { emissive: 0.9 }), 28.4, 0, BEAM_Z);
  for (const z of [-1.4, 1.4]) { put(nbi, cyl(0.45, 0.6, 2.4, PAL.cream), 20 + z, 3.9, BEAM_Z + z); put(nbi, cyl(0.7, 0.7, 0.3, PAL.steel), 20 + z, 5.2, BEAM_Z + z); }
  put(nbi, box(8.6, 1.7, 1.7, PAL.steel), 13.3, 0, BEAM_Z);                 // duct into the machine
  put(nbi, box(0.5, 2.5, 2.5, PAL.steelDark), 16.9, 0, BEAM_Z);
  for (const [x, z] of [[18.2, 3.9], [18.2, 8.1], [24.8, 3.9], [24.8, 8.1]]) put(nbi, box(0.6, F * -1 - 2.75, 0.6, PAL.steelDark), x, (F - 2.75) / 2, z);
  put(nbi, box(8.0, 0.4, 5.0, PAL.concreteDark), 21.5, F + 0.2, BEAM_Z);
  const beam = put(nbi, box(17.5, 0.42, 0.42, PAL.lime, { emissive: 1 }), 0.4 + 8.75, 0, BEAM_Z);
  beam.visible = false;

  // ---------- heating 2: microwave tubes (left) ----------
  const rf = new THREE.Group(); g.add(rf);
  const RFZ = -1.5;
  put(rf, box(10, 0.5, 6, PAL.concreteDark), -25.5, F + 0.25, RFZ);
  const wgMat = partMaterial(PAL.yellow);
  const tubes = [];
  for (let k = 0; k < 4; k++) {
    const x = -29 + k * 2.3;
    put(rf, box(1.7, 1.4, 1.7, PAL.steelDark), x, F + 1.2, RFZ);
    put(rf, cyl(0.62, 0.62, 3.2, PAL.orange, {}, 10), x, F + 3.5, RFZ);
    put(rf, cyl(0.8, 0.8, 0.5, PAL.steel, {}, 10), x, F + 4.2, RFZ);
    tubes.push(put(rf, cyl(0.42, 0.42, 0.5, PAL.yellow, { emissive: 0.8 }, 8), x, F + 5.3, RFZ));
    pipe(rf, [[x, F + 5.4, RFZ], [x, 5.4 + k * 0.45, RFZ], [-13.6, 5.4 + k * 0.45, RFZ]], 0.32, PAL.yellow, { mat: wgMat });
  }
  put(rf, box(1.6, 2.6, 1.6, PAL.gold), -14.2, 6.1, RFZ);                     // launcher box on the flask
  for (const x of [-29.6, -21.4]) put(rf, box(0.4, 16.5, 0.4, PAL.steelDark), x, F + 8.25, RFZ + 1.2);
  put(rf, box(8.6, 0.4, 0.4, PAL.steelDark), -25.5, F + 16.3, RFZ + 1.2);

  // ---------- the cold plant (back left): liquid helium at -269 C ----------
  const cold = new THREE.Group(); g.add(cold);
  put(cold, box(15, 0.5, 13, PAL.concreteDark), -25, F + 0.25, -15);
  const frost = [];
  for (let k = 0; k < 3; k++) {
    const x = -30 + k * 4.4;
    tank(cold, 1.8, 9, 'z', PAL.ice, x, F + 2.9, -15.5);
    for (const z of [-18.5, -12.5]) { put(cold, box(3.0, 1.2, 0.7, PAL.steelDark), x, F + 1.0, z); frost.push(put(cold, cyl(1.86, 1.86, 0.5, PAL.cyan, { emissive: 0.5 }, 14), x, F + 2.9, z + 1.4)); frost[frost.length - 1].rotation.x = Math.PI / 2; }
  }
  put(cold, box(3.6, 9.5, 3.6, PAL.white), -18.5, F + 5.25, -17);            // the "cold box"
  put(cold, box(3.9, 0.5, 3.9, PAL.coilDark), -18.5, F + 10.2, -17);
  for (const y of [3, 6]) put(cold, box(3.8, 0.4, 3.8, PAL.coil), -18.5, F + y, -17);
  for (const dx of [-1.1, 0, 1.1]) put(cold, box(0.35, 8.6, 0.3, PAL.coil), -18.5 + dx, F + 5.0, -18.9);
  for (const y of [1.6, 4.5, 7.6]) frost.push(put(cold, box(0.5, 0.5, 0.3, PAL.cyan, { emissive: 0.9 }), -17.2, F + y, -15.1));
  put(cold, box(2.4, 2.0, 2.4, PAL.steelDark), -23.5, F + 1.5, -9.8);       // compressor
  put(cold, cyl(0.9, 0.9, 0.5, PAL.coil, {}, 10), -23.5, F + 2.75, -9.8);
  const coldMat = pipe(cold, [[-18.5, F + 2.2, -15.2], [-18.5, F + 2.2, -8.0], [-13.6, F + 2.2, -5.2]], 0.55, PAL.cyan, { emissive: 0.45 });
  pipe(cold, [[-17.4, F + 3.2, -15.2], [-17.4, F + 3.2, -8.6], [-13.9, F + 3.2, -6.3]], 0.4, PAL.ice, {});
  const coldFlow = flow(cold, [[-18.5, F + 2.2, -15.2], [-18.5, F + 2.2, -8.0], [-13.6, F + 2.2, -5.2]], 5, 0.8, PAL.white);

  // ---------- fuel store (back right): the two kinds of heavy hydrogen ----------
  const fuel = new THREE.Group(); g.add(fuel);
  put(fuel, box(11, 0.5, 9, PAL.concreteDark), 23.5, F + 0.25, -14);
  const fuelTanks = [];
  [[21, PAL.yellow], [26, PAL.green]].forEach(([x, col]) => {
    put(fuel, cyl(1.5, 1.5, 5.4, PAL.cream, {}, 14), x, F + 3.2, -15);
    put(fuel, cyl(1.2, 1.5, 0.7, PAL.cream, {}, 14), x, F + 6.25, -15);
    fuelTanks.push(put(fuel, cyl(1.56, 1.56, 1.3, col, { emissive: 0.35 }, 14), x, F + 3.4, -15));
    put(fuel, cyl(1.56, 1.56, 0.4, PAL.steelDark, {}, 14), x, F + 0.9, -15);
  });
  put(fuel, box(3.0, 2.2, 2.2, PAL.steelDark), 23.5, F + 1.6, -11.2);        // mixer
  const fuelPath = [[23.5, F + 1.6, -11.2], [17.5, F + 1.6, -11.2], [17.5, -1.4, -11.2], [15.2, -1.4, -6.4], [9.6, -1.4, -4.1]];
  pipe(fuel, fuelPath.slice(0, 4), 0.42, PAL.magenta, {});
  pipe(fuel, [[21, F + 6.6, -15], [21, F + 7.6, -15], [23.5, F + 7.6, -15], [23.5, F + 2.6, -11.2]], 0.3, PAL.yellow, {});
  pipe(fuel, [[26, F + 6.6, -15], [26, F + 7.6, -15], [23.5, F + 7.6, -15]], 0.3, PAL.green, {});
  const fuelFlow = flow(fuel, fuelPath, 4, 0.7, PAL.white);

  // ---------- the power line (front): steam generator > turbine > generator > transformer > pylon ----------
  const power = new THREE.Group(); g.add(power);
  const Z = POWER_Z;
  const hotPath = [[-14.5, -6.6, 2.6], [-17.4, -6.6, 3.2], [-17.4, F + 1.3, 3.2], [-17.4, F + 1.3, Z], [-16, F + 1.3, Z]];
  const hotMat = pipe(power, hotPath, 0.6, PAL.hot, { emissive: 0.3 });
  pipe(power, [[-14.4, -7.9, 3.8], [-16.3, -7.9, 4.2], [-16.3, F + 0.6, 4.2], [-16.3, F + 0.6, Z - 2.2]], 0.5, PAL.coilDark, {});
  const hotFlow = flow(power, hotPath, 6, 0.85, PAL.yellow);
  // steam generator: a tall boiler
  put(power, cyl(2.5, 2.5, 8.6, PAL.steel, {}, 16), -16, F + 4.8, Z);
  put(power, cyl(1.5, 2.5, 1.2, PAL.steel, {}, 16), -16, F + 9.7, Z);
  put(power, cyl(2.7, 2.7, 0.5, PAL.steelDark, {}, 16), -16, F + 0.5, Z);
  const boilerBand = put(power, cyl(2.56, 2.56, 1.6, PAL.hot, { emissive: 0.3 }, 16), -16, F + 3.2, Z);
  put(power, cyl(2.56, 2.56, 0.4, PAL.steelDark, {}, 16), -16, F + 7.2, Z);
  const steamPath = [[-16, F + 10.4, Z], [-16, F + 11.6, Z], [-8.6, F + 11.6, Z], [-8.6, F + 6.4, Z]];
  pipe(power, steamPath, 0.7, PAL.white, {});
  const steamFlow = flow(power, steamPath, 5, 0.9, PAL.white);
  // turbine: small high-pressure end, big low-pressure end, on a plinth
  put(power, box(13, 1.6, 5.2, PAL.concrete), -3.6, F + 0.8, Z);
  tank(power, 1.7, 3.4, 'x', PAL.teal, -8.3, F + 4.3, Z);
  tank(power, 2.9, 6.2, 'x', PAL.teal, -2.7, F + 4.3, Z);
  for (const x of [-5.6, -2.7, 0.2]) tank(power, 3.06, 0.4, 'x', PAL.tealDark, x, F + 4.3, Z);
  for (const x of [-9.8, -6.8]) tank(power, 1.86, 0.35, 'x', PAL.tealDark, x, F + 4.3, Z);
  put(power, box(5.2, 1.2, 3.0, PAL.tealDark), -2.7, F + 2.1, Z);
  // spinning coupling between turbine and generator
  const shaft = new THREE.Group(); shaft.position.set(1.7, F + 4.3, Z); power.add(shaft);
  const sh = cyl(0.55, 0.55, 2.2, PAL.steel, {}, 10); sh.rotation.z = Math.PI / 2; shaft.add(sh);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; put(shaft, box(0.5, 0.5, 0.5, k % 2 ? PAL.yellow : PAL.charcoal), 0, Math.cos(a) * 0.9, Math.sin(a) * 0.9); }
  // generator
  put(power, box(6.6, 1.6, 4.4, PAL.concrete), 6.0, F + 0.8, Z);
  tank(power, 2.2, 5.4, 'x', PAL.gold, 6.0, F + 4.3, Z);
  for (const x of [3.6, 8.4]) tank(power, 2.36, 0.5, 'x', PAL.steelDark, x, F + 4.3, Z);
  const genBand = tank(power, 2.3, 1.4, 'x', PAL.yellow, 6.0, F + 4.3, Z, { emissive: 0.3 });
  put(power, box(1.6, 1.6, 1.6, PAL.steelDark), 9.6, F + 4.3, Z);
  // transformer with cooling fins and three insulators
  put(power, box(4.4, 0.5, 4.0, PAL.concreteDark), 14.5, F + 0.25, Z);
  put(power, box(3.4, 4.2, 2.8, PAL.steelDark), 14.5, F + 2.6, Z);
  for (let k = 0; k < 5; k++) { put(power, box(0.25, 3.2, 0.7, PAL.steel), 13.2 + k * 0.65, F + 2.5, Z + 1.75); put(power, box(0.25, 3.2, 0.7, PAL.steel), 13.2 + k * 0.65, F + 2.5, Z - 1.75); }
  const wireMat = partMaterial(PAL.charcoal);
  for (const dz of [-0.9, 0, 0.9]) { put(power, cyl(0.2, 0.32, 1.8, PAL.cream, {}, 8), 14.5, F + 5.6, Z + dz); bar(power, [14.5, F + 6.5, Z + dz], [22, 4.4, Z + dz * 3.4], 0.16, PAL.charcoal, { mat: wireMat }); }
  bar(power, [9.6, F + 4.3, Z], [12.8, F + 3.4, Z], 0.4, PAL.charcoal, { mat: wireMat });
  // pylon
  const pylon = new THREE.Group(); pylon.position.set(22, F, Z); power.add(pylon);
  const py = partMaterial(PAL.steel);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bar(pylon, [sx * 2.2, 0, sz * 2.2], [sx * 0.5, 17.5, sz * 0.5], 0.3, PAL.steel, { mat: py });
  for (const [y, w] of [[4, 1.75], [8, 1.35], [12, 0.95]]) { for (const s of [-1, 1]) { put(pylon, box(w * 2, 0.22, 0.22, PAL.steel, { mat: py }), 0, y, s * w); put(pylon, box(0.22, 0.22, w * 2, PAL.steel, { mat: py }), s * w, y, 0); } }
  put(pylon, box(0.4, 0.4, 8.0, PAL.steel, { mat: py }), 0, 15, 0);
  put(pylon, box(0.4, 0.4, 5.0, PAL.steel, { mat: py }), 0, 17.6, 0);
  for (const dz of [-3.06, 0, 3.06]) { put(pylon, box(0.3, 0.9, 0.3, PAL.cream), 0, 14.5, dz); bar(power, [22, 3.6, Z + dz], [60, 2.2, Z + dz], 0.16, PAL.charcoal, { mat: wireMat }); }
  const lamp = put(pylon, box(0.9, 0.9, 0.9, PAL.yellow, { emissive: 0.95 }), 0, 18.4, 0);
  const wireFlow = flow(power, [[9.6, F + 4.3, Z], [12.8, F + 3.4, Z], [14.5, F + 6.5, Z], [22, 4.4, Z], [48, 2.8, Z]], 6, 0.7, PAL.yellow);

  // ---------- a few workers, for scale ----------
  worker(g, 9, 19.5, 2.6); worker(g, 10.4, 20.2, -2.2, PAL.orange);
  worker(g, 16, 11.5, -1.2); worker(g, -22, 3.5, 0.4, PAL.orange);
  worker(g, 2.2, Z + 4.2, Math.PI); worker(g, -11.5, Z + 4.0, 2.8, PAL.orange);
  worker(g, -20, -7.5, 1.0); worker(g, 20, -8.8, -0.6);

  const mats = (grp) => { const s = new Set(); grp.traverse((o) => { if (o.material) s.add(o.material); }); return [...s]; };
  return {
    group: g, nbi, beam, nbiLight, rf, tubes, cold, frost, coldMat, coldFlow, fuel, fuelTanks, fuelFlow,
    power, powerMats: mats(power), hotMat, hotFlow, boilerBand, steamFlow, shaft, genBand, wireMat, wireFlow, lamp,
  };
}

/** Little glowing specks: neutrons flying out of the plasma, or dust in the air. */
export function buildSpecks(n, color, size = 0.35) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(size, size, size), partMaterial(color, { emissive: 0.95 }), n);
  mesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const set = (i, x, y, z, sc = 1) => { p.set(x, y, z); s.setScalar(sc); mesh.setMatrixAt(i, m4.compose(p, q, s)); };
  const done = () => { mesh.instanceMatrix.needsUpdate = true; };
  return { mesh, set, done, n };
}
export { newId };
