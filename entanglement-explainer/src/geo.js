// Building blocks shared by all the models. Sizes are in metres, y is up.
// Most models are made with a "Kit": you add many small shapes to it, and it joins
// all the shapes of one colour into a single object, which keeps the scene fast.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { partMaterial } from './materials.js';

export const TAU = Math.PI * 2, DEG = Math.PI / 180;

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
export const merge = (list) => mergeGeometries(list.map((g) => {
  const h = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(h.attributes)) if (k !== 'position' && k !== 'normal') h.deleteAttribute(k);
  return h;
}), false);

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

export const mat = (color, opts) => (opts && opts.mat) || partMaterial(color, opts);
export const box = (w, h, d, color, opts) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
export const cyl = (r0, r1, h, color, opts, seg = 12) => new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat(color, opts));
export function put(parent, mesh, x, y, z) { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }

/** Little boxes drawn many times (smoke, dust, lights). */
export function buildSpecks(n, color, size = 0.35, opts = { emissive: 0.95 }) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(size, size, size), partMaterial(color, opts), n);
  mesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const set = (i, x, y, z, sc = 1) => { p.set(x, y, z); s.setScalar(sc); mesh.setMatrixAt(i, m4.compose(p, q, s)); };
  const done = () => { mesh.instanceMatrix.needsUpdate = true; };
  return { mesh, set, done, n };
}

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


export const clamp01 = (u) => Math.min(1, Math.max(0, u));
export const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
export const lerp = (a, b, u) => a + (b - a) * u;
