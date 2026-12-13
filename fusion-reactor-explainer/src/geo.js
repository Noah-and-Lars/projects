// Building blocks shared by the reactor (models.js) and the hall around it (plant.js).
// Sizes are in metres. y is up; the middle of the plasma ring is at y = 0 and the hall
// floor is at FLOOR_Y. Angles go round the upright axis: x = r cos(a), z = r sin(a).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { partMaterial } from './materials.js';

export const TAU = Math.PI * 2, DEG = Math.PI / 180;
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
export const dLoop = (off, n = 40) => Array.from({ length: n }, (_, i) => dPoint((i / n) * TAU, off));
export const rectLoop = (r0, r1, y0, y1) => [[r0, y0], [r1, y0], [r1, y1], [r0, y1]];
export function ccw(loop) {
  let s = 0;
  for (let i = 0; i < loop.length; i++) { const p = loop[i], q = loop[(i + 1) % loop.length]; s += p[0] * q[1] - q[0] * p[1]; }
  return s < 0 ? loop.slice().reverse() : loop;
}
/** A slice of ring between two offsets from the plasma, from angle t0 to t1 (degrees), or with a custom inner edge. */
export function arcLoop(offIn, offOut, t0, t1, n = 4) {
  const pts = [], f = (o, th) => (typeof o === 'function' ? o(th) : o);
  for (let i = 0; i <= n; i++) { const th = t0 + ((t1 - t0) * i) / n; pts.push(dPoint(th * DEG, f(offOut, th))); }
  for (let i = n; i >= 0; i--) { const th = t0 + ((t1 - t0) * i) / n; pts.push(dPoint(th * DEG, f(offIn, th))); }
  return ccw(pts);
}
/** Join several shapes into one, so they draw as a single object. */
export const merge = (list) => mergeGeometries(list, false);

/**
 * Sweep a closed outline (points [r, y]) round the upright axis from angle p0 to p1.
 * hole: an optional second outline cut out of the middle. The two ends are capped,
 * so a slice looks solid when its neighbour is taken away.
 */
export function sweep(outer, p0, p1, { hole = null, segs = 4, caps = true } = {}) {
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

export const mat = (color, opts) => (opts && opts.mat) || partMaterial(color, opts);
export const box = (w, h, d, color, opts) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
export const cyl = (r0, r1, h, color, opts, seg = 16) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat(color, opts));
export function put(parent, mesh, x, y, z) { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
/** A square bar from point a to point b (any direction). */
export function bar(parent, a, b, w, color, opts = {}) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const m = box(va.distanceTo(vb) + (opts.extra ?? 0), w, opts.w2 ?? w, color, opts);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(X, vb.clone().sub(va).normalize());
  parent.add(m); return m;
}
/** A pipe through a list of points; one material, so it reads as one object. */
export function pipe(parent, pts, w, color, opts = {}) {
  const m = partMaterial(color, opts);
  for (let i = 1; i < pts.length; i++) bar(parent, pts[i - 1], pts[i], w, color, { mat: m, extra: w });
  return m;
}
/** A round tank lying along a direction: 'x' or 'z', or standing ('y'). */
export function tank(parent, r, len, axis, color, x, y, z, opts) {
  const m = cyl(r, r, len, color, opts, 14);
  if (axis === 'x') m.rotation.z = Math.PI / 2; else if (axis === 'z') m.rotation.x = Math.PI / 2;
  return put(parent, m, x, y, z);
}

/** Small glowing blobs that travel along a path, to show something flowing. */
export function flow(parent, pts, n, size, color) {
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

/** Little glowing specks: neutrons flying out of the plasma, or dust in the air. */
export function buildSpecks(n, color, size = 0.35) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(size, size, size), partMaterial(color, { emissive: 0.95 }), n);
  mesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const set = (i, x, y, z, sc = 1) => { p.set(x, y, z); s.setScalar(sc); mesh.setMatrixAt(i, m4.compose(p, q, s)); };
  const done = () => { mesh.instanceMatrix.needsUpdate = true; };
  return { mesh, set, done, n };
}
