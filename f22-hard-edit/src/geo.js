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
