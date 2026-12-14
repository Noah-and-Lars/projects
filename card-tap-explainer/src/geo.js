// Building blocks shared by all the models. Sizes are in centimetres, y is up.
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
export const merge = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false);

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
export function buildSpecks(n, color, size = 0.35, opts = { emissive: 0.95 }, geo = null) {
  const mesh = new THREE.InstancedMesh(geo ?? new THREE.BoxGeometry(size, size, size), partMaterial(color, opts), n);
  mesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const set = (i, x, y, z, sc = 1) => { p.set(x, y, z); s.setScalar(sc); mesh.setMatrixAt(i, m4.compose(p, q, s)); };
  const done = () => { mesh.instanceMatrix.needsUpdate = true; };
  return { mesh, set, done, n };
}

/** A flat ring (washer) standing on y = 0..h, like a magnet or a plate rim. Use a double-sided material. */
export function ringGeo(r0, r1, h, x = 0, y = 0, z = 0, axis = 'y', seg = 16) {
  const g = merge([
    new THREE.CylinderGeometry(r1, r1, h, seg, 1, true).translate(0, h / 2, 0),
    new THREE.CylinderGeometry(r0, r0, h, seg, 1, true).translate(0, h / 2, 0),
    new THREE.RingGeometry(r0, r1, seg).rotateX(-Math.PI / 2).translate(0, h, 0),
    new THREE.RingGeometry(r0, r1, seg).rotateX(Math.PI / 2),
  ]);
  if (axis === 'x') g.rotateZ(-Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
  return g.translate(x, y, z);
}
/** A ball. */
export const ball = (r, x = 0, y = 0, z = 0, seg = 12) => new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))).translate(x, y, z);
/** A wire or pipe through a list of points. */
export const pipeGeo = (pts, w) => merge(pts.slice(1).map((p, i) => barGeo(pts[i], p, w)));
