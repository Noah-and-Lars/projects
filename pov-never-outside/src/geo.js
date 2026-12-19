// Building blocks: flat-shaded materials, soft rounded boxes, cylinders, painted canvas textures.
// Units are metres; y is up.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const mats = new Map();
export function M(hex, opts = {}) {
  const key = hex + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshLambertMaterial({ color: new THREE.Color(hex), flatShading: true, ...opts }));
  return mats.get(key);
}
// a glowing colour that ignores the lights (screens, bulbs, sky)
export const GLOW = (hex) => M(hex + '', { emissive: new THREE.Color(hex), emissiveIntensity: 1 });
const asMat = (m) => (typeof m === 'string' ? M(m) : m);

// soft block: a box with bevelled edges. (x, y, z) is the centre of the BOTTOM face, so things stand on surfaces.
const rbCache = new Map();
export function rb(w, h, d, mat, x = 0, y = 0, z = 0, parent = null, r = 0.025) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const key = [w, h, d, r].map((v) => v.toFixed(4)).join(',');
  if (!rbCache.has(key)) { const g = new RoundedBoxGeometry(w, h, d, 2, r); g.translate(0, h / 2, 0); rbCache.set(key, g); }
  const m = new THREE.Mesh(rbCache.get(key), asMat(mat));
  m.position.set(x, y, z); if (parent) parent.add(m); return m;
}
// plain box, also bottom-centred
export function bx(w, h, d, mat, x = 0, y = 0, z = 0, parent = null) {
  const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0);
  const m = new THREE.Mesh(g, asMat(mat)); m.position.set(x, y, z); if (parent) parent.add(m); return m;
}
// upright cylinder / cone, bottom-centred
export function cy(rTop, rBot, h, mat, x = 0, y = 0, z = 0, parent = null, seg = 10, open = false) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, open); g.translate(0, h / 2, 0);
  const m = new THREE.Mesh(g, asMat(mat)); m.position.set(x, y, z); if (parent) parent.add(m); return m;
}
export function ball(r, mat, x = 0, y = 0, z = 0, parent = null, detail = 1) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), asMat(mat)); m.position.set(x, y, z); if (parent) parent.add(m); return m;
}
export function group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; }

// a canvas painted once by `paint(ctx, w, h)`, used as a texture
export function paintTex(w, h, paint, smooth = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d');
  paint(c, w, h);
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 8;
  if (!smooth) { t.magFilter = THREE.NearestFilter; }
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
// a flat textured panel (wall, floor) that can have holes (alpha) and still casts proper shadows
export function panel(w, h, tex, parent, { alpha = false, basic = false } = {}) {
  const mat = basic ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshLambertMaterial({ map: tex, alphaTest: alpha ? 0.5 : 0, transparent: false });
  mat.shadowSide = THREE.DoubleSide;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  if (alpha) m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
  if (parent) parent.add(m); return m;
}
export const textured = (tex) => new THREE.MeshLambertMaterial({ map: tex });
