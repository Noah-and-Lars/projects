// The bedroom (the same room as the 1-hour-sleep video, rearranged): the bedside table with your phone
// and the window are now right next to your pillow. Soft bevelled blocks, flat colours, warm light, shadows.
import * as THREE from 'three';
import { M, GLOW, rb, bx, cy, ball, group, paintTex, panel, textured } from './geo.js';

const PI = Math.PI;
export const ROOM_AT = { bed: [0, 0, 0] };

// ---------- walls, floor, ceiling as painted planes facing into the room ----------
const PXM = 256;                            // texture pixels per metre
function wallPlane(g, which, X0, X1, Z0, Z1, H, paint) {
  const len = which === 'back' || which === 'front' ? X1 - X0 : Z1 - Z0;
  const tex = paintTex(Math.round(len * PXM), Math.round(H * PXM), (c, w, h) => { c.scale(PXM, PXM); paint(c, len, H); });
  const m = panel(len, H, tex, g, { alpha: true });
  if (which === 'back') { m.position.set((X0 + X1) / 2, H / 2, Z0); }
  if (which === 'front') { m.position.set((X0 + X1) / 2, H / 2, Z1); m.rotation.y = PI; }
  if (which === 'left') { m.position.set(X0, H / 2, (Z0 + Z1) / 2); m.rotation.y = PI / 2; }
  if (which === 'right') { m.position.set(X1, H / 2, (Z0 + Z1) / 2); m.rotation.y = -PI / 2; }
  return m;
}
function floorPlane(g, X0, X1, Z0, Z1, paint, y = 0, ceiling = false) {
  const w = X1 - X0, d = Z1 - Z0;
  const tex = paintTex(Math.round(w * PXM), Math.round(d * PXM), (c) => { c.scale(PXM, PXM); paint(c, w, d); });
  const m = panel(w, d, tex, g);
  m.rotation.x = ceiling ? PI / 2 : -PI / 2; m.position.set((X0 + X1) / 2, y, (Z0 + Z1) / 2);
  return m;
}
const fill = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
function planks(c, w, d, base, alt, line, pw = 0.18) {
  fill(c, base, 0, 0, w, d);
  for (let i = 0; i * pw < w; i++) {
    const off = ((i * 0.37) % 1) * 1.2;
    for (let z = -off; z < d; z += 1.2) { fill(c, (i + Math.round(z)) % 2 ? alt : base, i * pw, z, pw, 1.2); fill(c, line, i * pw, z, pw, 0.008); }
    fill(c, line, i * pw, 0, 0.008, d);
  }
}
function tiles(c, x0, y0, w, h, s, a, b, grout, gw = 0.006) {
  fill(c, grout, x0, y0, w, h);
  for (let i = 0; i * s < w; i++) for (let j = 0; j * s < h; j++) fill(c, (i + j) % 2 && b ? b : a, x0 + i * s + gw, y0 + j * s + gw, Math.min(s, w - i * s) - 2 * gw, Math.min(s, h - j * s) - 2 * gw);
}
// a window: hole in the wall (cleared) plus a frame, sill and cross bars as blocks
function windowFrame(parent, w, h, col, sill) {
  const f = group(parent);
  const t = 0.06, d = 0.12;
  rb(w + 2 * t, t, d, col, 0, -h / 2 - t, 0, f, 0.01); rb(w + 2 * t, t, d, col, 0, h / 2, 0, f, 0.01);
  rb(t, h, d, col, -w / 2 - t / 2, -h / 2, 0, f, 0.01); rb(t, h, d, col, w / 2 + t / 2, -h / 2, 0, f, 0.01);
  rb(0.04, h, 0.06, col, 0, -h / 2, 0, f, 0.008); rb(w, 0.04, 0.06, col, 0, -0.02, 0, f, 0.008);
  rb(w + 0.24, 0.04, 0.24, sill, 0, -h / 2 - t - 0.04, 0.08, f, 0.012);
  return f;
}
// the view outside: a painted backdrop far enough out for a little parallax
function backdrop(parent, w, h, paint) {
  const tex = paintTex(1024, Math.round(1024 * h / w), (c, cw, ch) => { c.scale(cw / w, ch / h); paint(c, w, h); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
  parent.add(m); return m;
}
function plant(parent, x, y, z, s = 1, pot = '#e07a5f') {
  const g = group(parent, x, y, z); g.scale.setScalar(s);
  cy(0.12, 0.09, 0.22, pot, 0, 0, 0, g, 8); cy(0.125, 0.125, 0.03, pot, 0, 0.2, 0, g, 8);
  cy(0.11, 0.11, 0.02, '#6b4a35', 0, 0.215, 0, g, 8);
  const leaf = ['#5fa36a', '#4f8f5c', '#78b874'];
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.06 + (i % 3) * 0.05; ball(0.09 - (i % 3) * 0.012, leaf[i % 3], Math.cos(a) * r, 0.32 + (i % 4) * 0.08, Math.sin(a) * r, g, 0); }
  return g;
}
function art(parent, w, h, paint, frameCol) {
  const g = group(parent);
  const tex = paintTex(256, Math.round(256 * h / w), (c, cw, ch) => { c.scale(cw / w, ch / h); paint(c, w, h); });
  bx(w, h, 0.015, textured(tex), 0, 0, 0.012, g);
  const t = 0.03, d = 0.04;
  rb(w + 2 * t, t, d, frameCol, 0, -t, 0.02, g, 0.008); rb(w + 2 * t, t, d, frameCol, 0, h, 0.02, g, 0.008);
  rb(t, h, d, frameCol, -w / 2 - t / 2, 0, 0.02, g, 0.008); rb(t, h, d, frameCol, w / 2 + t / 2, 0, 0.02, g, 0.008);
  return g;
}
function books(parent, x, y, z, n, rotY = 0) {
  const g = group(parent, x, y, z); g.rotation.y = rotY;
  const cols = ['#e56b6f', '#f2b134', '#5c8ecb', '#7cc6a4', '#b48ad6', '#f08a4b'];
  let px = 0;
  for (let i = 0; i < n; i++) { const w = 0.03 + (i % 3) * 0.008, h = 0.2 + ((i * 7) % 5) * 0.015; rb(w, h, 0.15, cols[i % cols.length], px + w / 2, 0, 0, g, 0.005); px += w + 0.003; }
  return g;
}

// ================= BEDROOM =================
// Layout (metres, y up): the bed's head is against the back wall (z = -2.3); you lie on the left pillow.
// The bedside table stands between the bed and the left wall, under the window, right by your face.
export const WIN = { z0: -2.12, z1: -0.82, y0: 0.72, y1: 2.18 };
export const TABLE = { x: -1.73, z: -1.66, top: 0.52 };
export const PILLOW = { x: -0.98, y: 0.71, z: -1.95 };          // top of the left pillow
function bedroom(root, outsideTex) {
  const g = group(root, ...ROOM_AT.bed);
  const X0 = -2.1, X1 = 2.1, Z0 = -2.3, Z1 = 2.3, H = 2.6;
  const wallCol = '#b9cde0', wallLo = '#a9bfd6';
  const paintWall = (c, w, h) => { fill(c, wallCol, 0, 0, w, h); fill(c, wallLo, 0, h - 0.1, w, 0.1); fill(c, '#f4efe6', 0, h - 0.12, w, 0.025); };
  wallPlane(g, 'back', X0, X1, Z0, Z1, H, paintWall);
  wallPlane(g, 'front', X0, X1, Z0, Z1, H, paintWall);
  wallPlane(g, 'right', X0, X1, Z0, Z1, H, paintWall);
  wallPlane(g, 'left', X0, X1, Z0, Z1, H, (c, w, h) => { paintWall(c, w, h); c.clearRect(Z1 - WIN.z1, h - WIN.y1, WIN.z1 - WIN.z0, WIN.y1 - WIN.y0); });
  floorPlane(g, X0, X1, Z0, Z1, (c, w, d) => planks(c, w, d, '#c9905f', '#c08655', '#9c6a43'));
  floorPlane(g, X0, X1, Z0, Z1, (c, w, d) => fill(c, '#f3ede4', 0, 0, w, d), H, true);
  // the window: frame, one upright bar, a deep sill; the view outside is a painted plane 3 m out
  const ww = WIN.z1 - WIN.z0, wh = WIN.y1 - WIN.y0, zm = (WIN.z0 + WIN.z1) / 2, ym = (WIN.y0 + WIN.y1) / 2;
  const wf = group(g, X0, ym, zm); wf.rotation.y = PI / 2;
  const FC = '#f4efe6', t = 0.07, d = 0.14;
  rb(ww + 2 * t, t, d, FC, 0, -wh / 2 - t, 0, wf, 0.012); rb(ww + 2 * t, t, d, FC, 0, wh / 2, 0, wf, 0.012);
  rb(t, wh, d, FC, -ww / 2 - t / 2, -wh / 2, 0, wf, 0.012); rb(t, wh, d, FC, ww / 2 + t / 2, -wh / 2, 0, wf, 0.012);
  rb(0.045, wh, 0.07, FC, 0, -wh / 2, 0, wf, 0.01);
  rb(ww + 0.3, 0.045, 0.26, FC, 0, -wh / 2 - t - 0.045, 0.1, wf, 0.012);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(12, 9), new THREE.MeshBasicMaterial({ map: outsideTex, fog: false }));
  outside.position.set(X0 - 3, 3.8, zm); outside.rotation.y = PI / 2; g.add(outside);
  // curtains pulled to the sides, and the rail
  const cur = (z, n, sx) => { const cg = group(g, X0 + 0.1, 0.5, z); for (let i = 0; i < n; i++) rb(0.08, 1.85, 0.12 * sx, i % 2 ? '#e88d7a' : '#f09c86', i * 0.004, 0, (i - (n - 1) / 2) * 0.1 * sx, cg, 0.03); };
  cur(WIN.z1 + 0.26, 4, 1); cur(Z0 + 0.1, 2, 0.6);
  rb(0.05, 0.05, 2.0, '#8d6a50', X0 + 0.1, 2.38, zm + 0.2, g, 0.02);
  // a plant on the sill (it grows over the years)
  const sillPlant = plant(g, X0 + 0.12, WIN.y0 - 0.025, WIN.z1 - 0.18, 0.5, '#f2b134');
  // bed
  const bed = group(g, -0.5, 0, -1.23);
  rb(1.68, 0.3, 2.12, '#c48452', 0, 0.06, 0, bed, 0.04);
  for (const [sx, sz] of [[-0.78, -0.98], [0.78, -0.98], [-0.78, 0.98], [0.78, 0.98]]) rb(0.08, 0.08, 0.08, '#a86d42', sx, 0, sz, bed, 0.01);
  rb(1.58, 0.22, 2.02, '#f6f1e8', 0, 0.34, 0, bed, 0.05);                          // mattress
  rb(1.66, 0.13, 1.5, '#7fb5a8', 0, 0.5, 0.31, bed, 0.05);                        // duvet
  rb(1.68, 0.15, 0.3, '#a5d1c4', 0, 0.5, -0.4, bed, 0.06);                        // folded top of the duvet
  const pillows = [];
  for (const px of [-0.38, 0.38]) { const p = rb(0.66, 0.16, 0.42, '#fbf7ee', px, 0.55, -0.74, bed, 0.07); p.rotation.y = px * 0.08; pillows.push(p); }
  rb(1.76, 1.08, 0.1, '#a96b40', 0, 0.06, -1.07, bed, 0.04);                     // headboard
  rb(1.6, 0.18, 0.12, '#bd7c4c', 0, 0.98, -1.06, bed, 0.04);
  // bedside table: drawer fronts, knobs, a glass of water, books, the little lamp at the back
  const tbl = group(g, TABLE.x, 0, TABLE.z);
  rb(0.5, TABLE.top, 0.5, '#e2a86f', 0, 0, 0, tbl, 0.03);
  rb(0.02, 0.18, 0.42, '#eebb88', 0.255, 0.28, 0, tbl, 0.01); rb(0.02, 0.18, 0.42, '#eebb88', 0.255, 0.06, 0, tbl, 0.01);
  ball(0.018, '#8d5a35', 0.27, 0.37, 0, tbl, 0); ball(0.018, '#8d5a35', 0.27, 0.15, 0, tbl, 0);
  cy(0.034, 0.03, 0.11, M('#cfe8f0', { transparent: true, opacity: 0.6 }), 0.07, TABLE.top, -0.19, tbl, 10);
  cy(0.03, 0.03, 0.07, M('#bfe3f0', { transparent: true, opacity: 0.5 }), 0.07, TABLE.top + 0.005, -0.19, tbl, 10);
  books(tbl, -0.17, TABLE.top, 0.12, 3, 0.1).rotation.z = PI / 2;
  // wardrobe, rug, art above the bed, shelf, plant, door, slippers
  const wd = group(g, X1 - 0.31, 0, 0.9);
  rb(0.6, 2.05, 1.4, '#e3d3bb', 0, 0, 0, wd, 0.03);
  for (const s of [-1, 1]) { rb(0.025, 1.92, 0.66, '#eee2cf', -0.31, 0.07, s * 0.345, wd, 0.01); rb(0.03, 0.22, 0.03, '#a58a6a', -0.335, 0.95, s * 0.06, wd, 0.01); }
  rb(1.9, 0.015, 1.3, '#efa27f', -0.4, 0.004, 0.75, g, 0.007);
  rb(1.6, 0.008, 1.0, '#f6c3a2', -0.4, 0.019, 0.75, g, 0.004);
  const a1 = art(g, 0.5, 0.38, (c, w, h) => { fill(c, '#fde6c4', 0, 0, w, h); c.fillStyle = '#f4a259'; c.beginPath(); c.arc(w * 0.65, h * 0.38, 0.07, 0, 2 * PI); c.fill(); c.fillStyle = '#5b8e7d'; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.35, h * 0.35); c.lineTo(w * 0.7, h); c.fill(); c.fillStyle = '#7fb5a8'; c.beginPath(); c.moveTo(w * 0.3, h); c.lineTo(w * 0.7, h * 0.5); c.lineTo(w, h); c.fill(); }, '#f4efe6');
  a1.position.set(-0.85, 1.42, Z0 + 0.002);
  const a2 = art(g, 0.32, 0.42, (c, w, h) => { fill(c, '#dfe9f3', 0, 0, w, h); c.fillStyle = '#e56b6f'; c.beginPath(); c.arc(w / 2, h * 0.45, 0.09, 0, 2 * PI); c.fill(); c.fillStyle = '#f2b134'; c.fillRect(w * 0.2, h * 0.75, w * 0.6, 0.03); }, '#2f3545');
  a2.position.set(-0.15, 1.46, Z0 + 0.002);
  const sh = group(g, X1 - 0.13, 1.45, -1.2);
  rb(0.24, 0.035, 0.8, '#c48452', 0, 0, 0, sh, 0.01);
  books(sh, 0, 0.035, -0.2, 6, PI / 2);
  plant(sh, 0, 0.035, 0.2, 0.55, '#f2b134');
  plant(g, X0 + 0.35, 0, 1.75, 1.3, '#e07a5f');
  rb(0.85, 2.05, 0.05, '#f4efe6', 1.1, 0, Z1 - 0.03, g, 0.02); ball(0.03, '#c9a26b', 0.75, 1.0, Z1 - 0.07, g, 0);
  for (const s of [-1, 1]) rb(0.1, 0.05, 0.24, '#f2b134', -1.55 + s * 0.07, 0, -0.6, g, 0.025);
  // lights: soft sky fill, the sun through the window, a warm fill
  const L = {};
  L.hemi = new THREE.HemisphereLight('#fff1de', '#6a5560', 0.0); g.add(L.hemi);
  L.sun = new THREE.DirectionalLight('#ffd7a8', 0.0); L.sun.position.set(X0 - 3, 3.0, zm + 0.9); L.sun.target.position.set(-0.6, 0.45, -1.3); g.add(L.sun, L.sun.target);
  L.fill = new THREE.PointLight('#ffe2bf', 0, 9, 1.2); L.fill.position.set(0.3, 2.3, 0.2); g.add(L.fill);
  return { g, L, outside, sillPlant, pillows, X0, X1, Z0, Z1, H };
}

export function buildFlat(scene, outsideTex) {
  const root = group(scene);
  const bed = bedroom(root, outsideTex);
  root.traverse((o) => { if (o.isMesh && !(o.material && o.material.isMeshBasicMaterial)) { o.castShadow = true; o.receiveShadow = true; } });
  const l = bed.L.sun;
  l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02;
  Object.assign(l.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 12 });
  return { root, bed };
}
