// Building blocks for every model. Sizes are in metres.
// The jet's own directions: x = forwards (nose), y = up, z = right wing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { partMaterial } from './materials.js';

export const TAU = Math.PI * 2, DEG = Math.PI / 180;
export const clamp01 = (u) => Math.min(1, Math.max(0, u));
export const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
export const ramp = (t, a, b) => clamp01((t - a) / (b - a));
export const lerp = (a, b, u) => a + (b - a) * u;
export const fract = (x) => ((x % 1) + 1) % 1;
export const hash = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);

/** Collects flat-shaded triangles. */
export class Tris {
  constructor() { this.p = []; this.n = []; }
  /** A triangle whose front faces roughly along `want` (a direction). */
  tri(a, b, c, want) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return;
    nx /= l; ny /= l; nz /= l;
    if (nx * want[0] + ny * want[1] + nz * want[2] < 0) { this.p.push(...a, ...c, ...b); nx = -nx; ny = -ny; nz = -nz; } else this.p.push(...a, ...b, ...c);
    this.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  }
  /** A triangle that faces away from the point `from`. */
  triOut(a, b, c, from) { this.tri(a, b, c, [(a[0] + b[0] + c[0]) / 3 - from[0], (a[1] + b[1] + c[1]) / 3 - from[1], (a[2] + b[2] + c[2]) / 3 - from[2]]); }
  quadOut(a, b, c, d, from) { this.triOut(a, b, c, from); this.triOut(a, c, d, from); }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    return g;
  }
}

/**
 * Skin stretched over a row of cross-sections. Each section: { x, pts: [[z, y], ...] } with the
 * same number of points. skip(sectionIndex, pointIndex) leaves a panel out (for a hatch).
 */
export function loft(secs, { skip = null, caps = true } = {}) {
  const T = new Tris();
  const cen = (s) => { let z = 0, y = 0; for (const p of s.pts) { z += p[0]; y += p[1]; } return [s.x, y / s.pts.length, z / s.pts.length]; };
  const P = (s, i) => [s.x, s.pts[i][1], s.pts[i][0]];
  for (let k = 0; k < secs.length - 1; k++) {
    const a = secs[k], b = secs[k + 1], n = a.pts.length;
    const ca = cen(a), cb = cen(b), mid = [(ca[0] + cb[0]) / 2, (ca[1] + cb[1]) / 2, (ca[2] + cb[2]) / 2];
    for (let i = 0; i < n; i++) {
      if (skip && skip(k, i)) continue;
      const j = (i + 1) % n;
      T.quadOut(P(a, i), P(a, j), P(b, j), P(b, i), mid);
    }
  }
  if (caps) for (const [s, dir] of [[secs[0], secs[0].x > secs[1].x ? 1 : -1], [secs[secs.length - 1], secs[0].x > secs[1].x ? -1 : 1]]) {
    const c = cen(s), n = s.pts.length;
    for (let i = 0; i < n; i++) T.tri(c, P(s, i), P(s, (i + 1) % n), [dir, 0, 0]);
  }
  return T.geo();
}

/** A round-ish cross-section for loft(): n points on an ellipse (rz, ry) centred at (cz, cy). */
export const ring = (cz, cy, rz, ry, n = 8, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * TAU; return [cz + Math.cos(a) * rz, cy + Math.sin(a) * ry]; });

/**
 * A flat plate cut to an outline: poly = [[x, z], ...], from height y0 up to y1.
 * y0 and y1 may be functions of (x, z), so a wing can be thick at the root and thin at the tip.
 */
export function prism(poly, y0, y1) {
  const T = new Tris();
  const f0 = typeof y0 === 'function' ? y0 : () => y0, f1 = typeof y1 === 'function' ? y1 : () => y1;
  const v2 = poly.map((p) => new THREE.Vector2(p[0], p[1]));
  const tris = THREE.ShapeUtils.triangulateShape(v2, []);
  const top = (p) => [p[0], f1(p[0], p[1]), p[1]], bot = (p) => [p[0], f0(p[0], p[1]), p[1]];
  for (const t of tris) { T.tri(top(poly[t[0]]), top(poly[t[1]]), top(poly[t[2]]), [0, 1, 0]); T.tri(bot(poly[t[0]]), bot(poly[t[1]]), bot(poly[t[2]]), [0, -1, 0]); }
  let area = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; area += p[0] * q[1] - q[0] * p[1]; }
  const sgn = area > 0 ? 1 : -1;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const want = [(q[1] - p[1]) * sgn, 0, -(q[0] - p[0]) * sgn];
    T.tri(bot(p), bot(q), top(q), want); T.tri(bot(p), top(q), top(p), want);
  }
  return T.geo();
}

/** Join several shapes into one object (one colour, one outline). */
export function merge(list) {
  return mergeGeometries(list.map((g) => { const h = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(h.attributes)) if (k !== 'position' && k !== 'normal') h.deleteAttribute(k); return h; }), false);
}
/** Move / turn / stretch a shape before merging it. */
export function tf(g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx = 1, sy = 1, sz = 1 } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s * sx, s * sy, s * sz));
  g.applyMatrix4(m); return g;
}
export const boxG = (w, h, d, o) => tf(new THREE.BoxGeometry(w, h, d), o);
/** A cylinder lying along x by default (axis: 'x' | 'y' | 'z'). */
export function cylG(r0, r1, len, o = {}, seg = 12, axis = 'x', open = false) {
  const g = new THREE.CylinderGeometry(r0, r1, len, seg, 1, open);
  if (axis === 'x') g.rotateZ(-Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
  return tf(g, o);
}

export const mat = (color, opts) => (opts && opts.mat) || partMaterial(color, opts);
export const mesh = (g, color, opts) => new THREE.Mesh(g, mat(color, opts));
export const box = (w, h, d, color, opts) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
export function put(parent, m, x = 0, y = 0, z = 0) { m.position.set(x, y, z); parent.add(m); return m; }

/**
 * A part on a hinge. The shape is given in its parent's own space; a and b are two points on
 * the hinge line. Returns a group; call group.userData.turn(angle) to swing it.
 */
export function hinged(parent, geometry, a, b, material) {
  const g = new THREE.Group();
  geometry.translate(-a[0], -a[1], -a[2]);
  g.add(new THREE.Mesh(geometry, material));
  g.position.set(...a);
  const axis = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  g.userData.turn = (angle) => g.quaternion.setFromAxisAngle(axis, angle);
  parent.add(g);
  return g;
}

/** Many small glowing or plain cubes drawn as one object: sparks, air, smoke, debris. */
export function buildSpecks(n, color, size = 0.35, opts = { emissive: 0.95 }) {
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(size, size, size), partMaterial(color, opts), n);
  m.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const set = (i, x, y, z, sc = 1) => { p.set(x, y, z); s.setScalar(sc); m.setMatrixAt(i, m4.compose(p, q, s)); };
  const done = () => { m.instanceMatrix.needsUpdate = true; };
  return { mesh: m, set, done, n };
}

// ---- from the voyager / fusion videos: Kit (one object per colour), small shape helpers, sweep ----
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
/** Box shape with its centre at x,y,z. rot = [rx, ry, rz] turns it first. */
export function bx(w, h, d, x = 0, y = 0, z = 0, rot = null) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])));
  return g.translate(x, y, z);
}
/** Box shape from its corners: x0..x1, y0..y1, z0..z1. */
export const blk = (x0, x1, y0, y1, z0, z1) => bx(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
/** Upright cylinder shape (axis 'x' or 'z' lays it down). */
export function cy(r0, r1, h, x = 0, y = 0, z = 0, axis = 'y', seg = 12) {
  const g = new THREE.CylinderGeometry(r0, r1, h, seg);
  if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
  return g.translate(x, y, z);
}
/** A square bar from point a to point b (any direction). */
export function barGeo(a, b, w, w2 = w) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const g = new THREE.BoxGeometry(va.distanceTo(vb), w, w2);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(X, vb.clone().sub(va).normalize()));
  const m = va.add(vb).multiplyScalar(0.5);
  return g.translate(m.x, m.y, m.z);
}

/** Collects shapes by colour and builds one object per colour. */
export class Kit {
  constructor() { this.bins = new Map(); this.mats = {}; }
  /** key: a colour number, or a name given with opts the first time (e.g. 'lamp'). */
  add(color, geo, opts = null, name = null) {
    const key = name ?? (opts ? color + JSON.stringify(opts) : color);
    let b = this.bins.get(key);
    if (!b) { b = { color, opts: opts ?? {}, list: [] }; this.bins.set(key, b); }
    b.list.push(geo);
    return this;
  }
  build(parent) {
    for (const [key, b] of this.bins) {
      const m = partMaterial(b.color, b.opts);
      this.mats[key] = m;
      const mesh = new THREE.Mesh(merge(b.list), m);
      mesh.frustumCulled = false;
      parent.add(mesh);
    }
    this.bins.clear();
    return this.mats;
  }
}

export const cyl = (r0, r1, h, color, opts, seg = 12) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat(color, opts));

// ---- from the fusion reactor video: round shapes swept from a 2D outline ----
export function ccw(loop) {
  let s = 0;
  for (let i = 0; i < loop.length; i++) { const p = loop[i], q = loop[(i + 1) % loop.length]; s += p[0] * q[1] - q[0] * p[1]; }
  return s < 0 ? loop.slice().reverse() : loop;
}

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


