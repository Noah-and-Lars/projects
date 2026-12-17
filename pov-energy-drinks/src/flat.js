// The flat: bedroom, kitchen and bathroom. Each room is its own group far from the others; only the room
// in use is shown (with its own lights). Soft bevelled blocks, flat colours, warm light, real shadows.
import * as THREE from 'three';
import { M, GLOW, rb, bx, cy, ball, group, paintTex, panel, textured } from './geo.js';

const PI = Math.PI;
export const ROOM_AT = { bed: [0, 0, 0], kitchen: [30, 0, 0], bath: [60, 0, 0] };
export const SELF_LAYER = 2;               // things only the mirror sees (your own head and body)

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
function mugMesh(col, parent = null) {
  const g = group(parent);
  cy(0.042, 0.038, 0.095, col, 0, 0, 0, g, 12);
  cy(0.035, 0.035, 0.004, '#4a2c1d', 0, 0.084, 0, g, 12);            // coffee inside (below the rim)
  const h = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.008, 6, 10, PI), M(col)); h.rotation.z = -PI / 2; h.position.set(0.042, 0.048, 0); g.add(h);
  return g;
}
export { mugMesh };

// ---------- the made-up energy drink can (no brand, no words): a slim 250 ml can with a lightning bolt ----------
export const CAN_R = 0.027, CAN_H = 0.135;
const CAN_STYLES = [['#6fd63a', '#1a2716', '#f4ff5a'], ['#2f7fe0', '#0e1f3d', '#ffd23f'], ['#e0418f', '#2a1430', '#ffe0f2']];
let canMats = null;
function makeCanMats() {
  canMats = CAN_STYLES.map(([base, ink, bolt]) => {
    const tex = paintTex(256, 128, (c, w, h) => {
      c.fillStyle = base; c.fillRect(0, 0, w, h);
      c.fillStyle = ink; c.fillRect(0, 0, w, 14); c.fillRect(0, h - 12, w, 12);
      c.globalAlpha = 0.35; for (let i = -2; i < 6; i++) { c.beginPath(); c.moveTo(i * 40, h); c.lineTo(i * 40 + 14, h); c.lineTo(i * 40 + 64, 0); c.lineTo(i * 40 + 50, 0); c.fill(); }
      c.globalAlpha = 1;
      // the bolt, centred at u = 0.5
      const bx0 = w * 0.5, by0 = h * 0.5;
      const P = [[6, -46], [-22, 6], [-2, 6], [-10, 46], [22, -8], [2, -8], [12, -46]];
      c.fillStyle = ink; c.beginPath(); P.forEach(([x, y], i) => (i ? c.lineTo : c.moveTo).call(c, bx0 + x * 1.25 + 3, by0 + y * 1.0 + 3)); c.fill();
      c.fillStyle = bolt; c.beginPath(); P.forEach(([x, y], i) => (i ? c.lineTo : c.moveTo).call(c, bx0 + x * 1.25, by0 + y * 1.0)); c.fill();
    });
    return [new THREE.MeshLambertMaterial({ map: tex }), M('#d6dce0'), M('#b8c0c6')];
  });
}
let canGeo = null;
// where can j (in the order you take them) stands in the fridge, in kitchen coordinates (the fridge's x centre is
// 1.39 and its front is at z -1.12; see kitchen() below, which places them with the same numbers)
export function fridgeCanPos(j) { const i = j % 10, shelf = j < 10 ? 1.115 : 0.795 + CAN_H + 0.002; return [1.39 + 4.5 * 0.066 - i * 0.066, shelf, -1.12 - 0.07]; }
export function canMesh(style = 0, parent = null) {
  if (!canMats) makeCanMats();
  if (!canGeo) { canGeo = new THREE.CylinderGeometry(CAN_R, CAN_R, CAN_H - 0.01, 18); canGeo.translate(0, (CAN_H - 0.01) / 2, 0); }
  const g = group(parent);
  const body = new THREE.Mesh(canGeo, canMats[style % canMats.length]); body.rotation.y = PI; g.add(body);   // bolt faces +z
  cy(CAN_R * 0.82, CAN_R, 0.01, '#d6dce0', 0, CAN_H - 0.01, 0, g, 18);                                  // the neck
  rb(0.012, 0.003, 0.02, '#9aa3aa', 0, CAN_H, 0.006, g, 0.001);                                         // ring pull
  return g;
}
// an apple with a bite out of it (month 1 after: real food again)
export function appleMesh(parent = null) {
  const g = group(parent);
  const a = ball(0.042, '#e0473c', 0, 0, 0, g, 2); a.scale.set(1, 0.92, 1);
  const bite = ball(0.03, '#fbf1d6', 0.03, 0.005, 0.0, g, 1); bite.scale.set(0.35, 1, 1);
  rb(0.006, 0.022, 0.006, '#6b4a35', 0, 0.034, 0, g, 0.002);
  const leaf = ball(0.012, '#5fa36a', 0.012, 0.05, 0, g, 0); leaf.scale.set(1.4, 0.4, 0.8);
  return g;
}

// ================= BEDROOM =================
function bedroom(root) {
  const g = group(root, ...ROOM_AT.bed);
  const X0 = -2.1, X1 = 2.1, Z0 = -2.3, Z1 = 2.3, H = 2.6;
  const WIN = { z0: -1.25, z1: 0.15, y0: 0.95, y1: 2.05 };
  const wallCol = '#b9cde0', wallLo = '#a9bfd6';
  const paintWall = (c, w, h) => { fill(c, wallCol, 0, 0, w, h); fill(c, wallLo, 0, h - 0.1, w, 0.1); fill(c, '#f4efe6', 0, h - 0.12, w, 0.025); };
  wallPlane(g, 'back', X0, X1, Z0, Z1, H, paintWall);
  wallPlane(g, 'front', X0, X1, Z0, Z1, H, (c, w, h) => { paintWall(c, w, h); });
  wallPlane(g, 'right', X0, X1, Z0, Z1, H, paintWall);
  wallPlane(g, 'left', X0, X1, Z0, Z1, H, (c, w, h) => { paintWall(c, w, h); c.clearRect(Z1 - WIN.z1, h - WIN.y1, WIN.z1 - WIN.z0, WIN.y1 - WIN.y0); });
  floorPlane(g, X0, X1, Z0, Z1, (c, w, d) => planks(c, w, d, '#c9905f', '#c08655', '#9c6a43'));
  floorPlane(g, X0, X1, Z0, Z1, (c, w, d) => fill(c, '#f3ede4', 0, 0, w, d), H, true);
  // window on the left wall, curtains, the night (or evening) outside
  const wf = windowFrame(g, WIN.z1 - WIN.z0, WIN.y1 - WIN.y0, '#f4efe6', '#f4efe6');
  wf.position.set(X0, (WIN.y0 + WIN.y1) / 2, (WIN.z0 + WIN.z1) / 2); wf.rotation.y = PI / 2;
  for (const s of [-1, 1]) {
    const cg = group(g, X0 + 0.1, 0.55, (WIN.z0 + WIN.z1) / 2 + s * 0.95);
    for (let i = 0; i < 4; i++) rb(0.08, 1.75, 0.13, i % 2 ? '#e88d7a' : '#f09c86', i * 0.004, 0, (i - 1.5) * 0.11, cg, 0.03);
  }
  rb(0.05, 0.05, 2.4, '#8d6a50', X0 + 0.1, 2.32, (WIN.z0 + WIN.z1) / 2, g, 0.02);
  const night = backdrop(g, 9, 6, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0e1838'); gr.addColorStop(1, '#2b3a6b'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff6d8'; for (let i = 0; i < 70; i++) { const x = (i * 0.731) % 1 * w, y = (i * 0.413) % 1 * h * 0.7; c.fillRect(x, y, 0.025, 0.025); }
    c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(w * 0.6, h * 0.25, 0.35, 0, 2 * PI); c.fill();
    c.fillStyle = '#16204a'; c.beginPath(); c.arc(w * 0.6 + 0.15, h * 0.25 - 0.08, 0.3, 0, 2 * PI); c.fill();
    c.fillStyle = '#1a2246'; for (let i = 0; i < 9; i++) { const bw = 0.6 + (i % 3) * 0.3, bh = 1.2 + ((i * 5) % 4) * 0.5; c.fillRect(i * 1.0, h - bh, bw, bh); }
    c.fillStyle = '#ffd36b'; for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) if ((i + k * 3) % 4 === 1) c.fillRect(i * 1.0 + 0.15 + k * 0.17, h - 0.9 - k * 0.3, 0.08, 0.1);
  });
  night.position.set(X0 - 3, 1.2, -0.5); night.rotation.y = PI / 2;
  const day = backdrop(g, 9, 6, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8fd0ff'); gr.addColorStop(1, '#e2f4ff'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; for (const [x, y, r] of [[2.5, 1.4, 0.4], [3, 1.3, 0.5], [3.6, 1.45, 0.35], [6.2, 1.0, 0.35], [6.7, 0.95, 0.45]]) { c.beginPath(); c.arc(x, y, r, 0, 2 * PI); c.fill(); }
    c.fillStyle = '#e9a98b'; for (let i = 0; i < 9; i++) { const bw = 0.6 + (i % 3) * 0.3, bh = 1.2 + ((i * 5) % 4) * 0.5; c.fillRect(i * 1.0, h - bh, bw, bh); }
    c.fillStyle = '#6fb57a'; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(i * 0.8, h - 0.5 - (i % 2) * 0.2, 0.5, 0, 2 * PI); c.fill(); }
  });
  day.position.copy(night.position); day.rotation.y = PI / 2; day.visible = false;
  // empty cans everywhere: on the rug past the end of the bed, and on the bedside table
  const mess = group(g);
  for (let i = 0; i < 9; i++) { const c = canMesh(i % 3, mess); c.position.set(-1.05 + i * 0.17 + 0.05 * Math.sin(i * 3), 0.03 + CAN_R, 0.12 + 0.28 * ((i * 7) % 5) / 4); c.rotation.set(PI / 2, i * 0.9, 0, 'YXZ'); }
  for (let i = 0; i < 3; i++) canMesh(i, mess).position.set(-1.55 + i * 0.1, 0.0, 0.5 + 0.12 * (i % 2));
  // bed
  const bed = group(g, -0.5, 0, -1.23);
  rb(1.68, 0.3, 2.12, '#c48452', 0, 0.06, 0, bed, 0.04);
  for (const [sx, sz] of [[-0.78, -0.98], [0.78, -0.98], [-0.78, 0.98], [0.78, 0.98]]) rb(0.08, 0.08, 0.08, '#a86d42', sx, 0, sz, bed, 0.01);
  rb(1.58, 0.22, 2.02, '#f6f1e8', 0, 0.34, 0, bed, 0.05);                          // mattress
  rb(1.66, 0.13, 1.5, '#7fb5a8', 0, 0.5, 0.31, bed, 0.05);                        // duvet
  rb(1.68, 0.15, 0.26, '#a5d1c4', 0, 0.5, -0.4, bed, 0.06);                       // folded top of the duvet
  // you, under the duvet: a long soft bump and two feet at the end
  rb(0.5, 0.12, 1.25, '#7fb5a8', -0.1, 0.56, 0.2, bed, 0.06);
  for (const fx of [-0.2, 0.0]) rb(0.15, 0.16, 0.16, '#7fb5a8', fx, 0.56, 0.86, bed, 0.07);
  const pillows = [];
  for (const px of [-0.38, 0.38]) { const p = rb(0.66, 0.16, 0.42, '#fbf7ee', px, 0.55, -0.74, bed, 0.07); p.rotation.y = px * 0.08; pillows.push(p); }
  rb(1.76, 1.08, 0.1, '#a96b40', 0, 0.06, -1.07, bed, 0.04);                     // headboard
  rb(1.6, 0.18, 0.12, '#bd7c4c', 0, 0.98, -1.06, bed, 0.04);
  // bedside table with the lamp, a glass and the charger
  const tbl = group(g, 0.72, 0, -1.98);
  rb(0.52, 0.5, 0.46, '#e2a86f', 0, 0, 0, tbl, 0.03);
  rb(0.44, 0.17, 0.02, '#eebb88', 0, 0.27, 0.235, tbl, 0.01); rb(0.44, 0.17, 0.02, '#eebb88', 0, 0.06, 0.235, tbl, 0.01);
  ball(0.018, '#8d5a35', 0, 0.355, 0.25, tbl, 0); ball(0.018, '#8d5a35', 0, 0.145, 0.25, tbl, 0);
  cy(0.035, 0.03, 0.11, M('#cfe8f0', { transparent: true, opacity: 0.6 }), -0.15, 0.5, 0.12, tbl, 10);
  books(tbl, 0.05, 0.5, 0.13, 3, 0.2).rotation.z = PI / 2;
  // the desk lamp (it will wave): base, lower arm, upper arm, shade
  const lamp = { base: group(tbl, 0.1, 0.5, -0.06) }; lamp.base.scale.setScalar(1.3);
  const LC = '#f07c5c', LCd = '#d9654a';
  cy(0.085, 0.095, 0.03, LCd, 0, 0, 0, lamp.base, 12);
  lamp.j1 = group(lamp.base, 0, 0.03, 0);                                       // turns (y) and leans (z)
  ball(0.025, LCd, 0, 0, 0, lamp.j1, 0);
  rb(0.03, 0.3, 0.03, LC, 0, 0, 0, lamp.j1, 0.01);
  lamp.j2 = group(lamp.j1, 0, 0.3, 0);
  ball(0.024, LCd, 0, 0, 0, lamp.j2, 0);
  const up = rb(0.028, 0.26, 0.028, LC, 0, 0, 0, lamp.j2, 0.01);
  lamp.j3 = group(lamp.j2, 0, 0.26, 0);
  ball(0.022, LCd, 0, 0, 0, lamp.j3, 0);
  lamp.head = group(lamp.j3, 0, 0, 0);
  const shade = cy(0.035, 0.11, 0.16, M(LC, { side: THREE.DoubleSide, emissive: new THREE.Color('#5a1c10') }), 0, -0.04, 0, null, 12, true); lamp.head.add(shade); shade.rotation.x = PI; shade.position.y = 0.04;
  cy(0.035, 0.035, 0.02, LCd, 0, 0.04, 0, lamp.head, 12);
  lamp.bulb = ball(0.035, GLOW('#fff1c2'), 0, -0.09, 0, lamp.head, 1);
  lamp.bulb.castShadow = false;
  // pose at rest: arm leaning back, head looking down at the table front
  lamp.rest = () => { lamp.j1.rotation.set(0, 0.5, 0); lamp.j1.rotation.x = -0.35; lamp.j2.rotation.set(1.25, 0, 0); lamp.j3.rotation.set(0.6, 0, 0); };
  lamp.rest();
  // wardrobe
  const wd = group(g, X1 - 0.31, 0, 0.9);
  rb(0.6, 2.05, 1.4, '#e3d3bb', 0, 0, 0, wd, 0.03);
  for (const s of [-1, 1]) { rb(0.025, 1.92, 0.66, '#eee2cf', -0.31, 0.07, s * 0.345, wd, 0.01); rb(0.03, 0.22, 0.03, '#a58a6a', -0.335, 0.95, s * 0.06, wd, 0.01); }
  // rug, art above the bed, a shelf, plant, slippers, door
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
  for (const s of [-1, 1]) rb(0.1, 0.05, 0.24, '#f2b134', 0.35 + s * 0.07, 0, -0.3, g, 0.025);
  // lights
  const L = {};
  L.hemi = new THREE.HemisphereLight('#c9d4ff', '#5a4a52', 0.0); g.add(L.hemi);
  L.moon = new THREE.DirectionalLight('#8aa2f0', 0.0); L.moon.position.set(X0 - 3, 3.6, -1.4); L.moon.target.position.set(0, 0, -0.2); g.add(L.moon, L.moon.target);
  L.lamp = new THREE.PointLight('#ffcf8a', 0, 7, 1.6); L.lamp.position.set(0, -0.06, 0); lamp.head.add(L.lamp);
  L.fill = new THREE.PointLight('#ffd9a8', 0, 9, 1.2); L.fill.position.set(0.3, 2.3, 0.6); g.add(L.fill);
  return { g, lamp, pillows, night, day, L, X0, X1, Z0, Z1, H };
}

// ================= KITCHEN =================
function kitchen(root) {
  const g = group(root, ...ROOM_AT.kitchen);
  const X0 = -2, X1 = 2, Z0 = -1.8, Z1 = 1.8, H = 2.6;
  const WIN = { x0: -1.75, x1: -0.75, y0: 1.18, y1: 2.0 };
  const wall = '#f6e7c8';
  wallPlane(g, 'back', X0, X1, Z0, Z1, H, (c, w, h) => {
    fill(c, wall, 0, 0, w, h);
    tiles(c, 0, h - 1.45, 2.95, 0.51, 0.1275, '#a8dcc6', '#b6e3cf', '#f4f8f3');
    c.clearRect(WIN.x0 - X0, h - WIN.y1, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);
  });
  for (const side of ['left', 'right', 'front']) wallPlane(g, side, X0, X1, Z0, Z1, H, (c, w, h) => { fill(c, wall, 0, 0, w, h); fill(c, '#f9efd9', 0, h - 0.12, w, 0.12); });
  floorPlane(g, X0, X1, Z0, Z1, (c, w, d) => tiles(c, 0, 0, w, d, 0.3, '#f3e6d0', '#e9a98b', '#d9c7ab', 0.004));
  floorPlane(g, X0, X1, Z0, Z1, (c, w, d) => fill(c, '#fbf5ea', 0, 0, w, d), H, true);
  const wf = windowFrame(g, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0, '#ffffff', '#ffffff');
  wf.position.set((WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, Z0);
  const day = backdrop(g, 10, 6, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8fd0ff'); gr.addColorStop(1, '#d8f0ff'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; for (const [x, y, r] of [[3, 1.2, 0.35], [3.4, 1.1, 0.45], [3.9, 1.25, 0.3], [6.5, 0.8, 0.3], [6.9, 0.75, 0.4]]) { c.beginPath(); c.arc(x, y, r, 0, 2 * PI); c.fill(); }
    c.fillStyle = '#e9a98b'; for (let i = 0; i < 6; i++) { const bw = 1.1, bh = 1.6 + (i % 3) * 0.5; c.fillRect(i * 1.7, h - bh, bw, bh); }
    c.fillStyle = '#6fb57a'; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(i * 0.9, h - 0.7 - (i % 2) * 0.2, 0.55, 0, 2 * PI); c.fill(); }
  });
  day.position.set(-1.2, 1.3, Z0 - 3.5);
  // base cupboards, worktop, sink
  const CAB = '#86b3d9', CABd = '#6f9cc4';
  rb(2.95, 0.84, 0.58, CABd, X0 + 1.475, 0.06, Z0 + 0.3, g, 0.02);
  bx(2.9, 0.06, 0.5, '#5a7fa3', X0 + 1.475, 0, Z0 + 0.27, g);
  for (let i = 0; i < 6; i++) { const x = X0 + 0.25 + i * 0.49; rb(0.465, 0.76, 0.025, CAB, x, 0.1, Z0 + 0.6, g, 0.012); rb(0.12, 0.025, 0.03, '#f4efe6', x, 0.78, Z0 + 0.625, g, 0.008); }
  const TOP = 0.94;
  rb(2.99, 0.05, 0.64, '#f6efe4', X0 + 1.495, 0.89, Z0 + 0.32, g, 0.01);
  const sink = group(g, (WIN.x0 + WIN.x1) / 2, TOP, Z0 + 0.3);
  rb(0.6, 0.015, 0.42, '#c3ccd3', 0, 0, 0, sink, 0.004);
  rb(0.6, 0.04, 0.04, '#dbe2e7', 0, 0, -0.19, sink, 0.01); rb(0.6, 0.04, 0.04, '#dbe2e7', 0, 0, 0.19, sink, 0.01);
  rb(0.04, 0.04, 0.42, '#dbe2e7', -0.28, 0, 0, sink, 0.01); rb(0.04, 0.04, 0.42, '#dbe2e7', 0.28, 0, 0, sink, 0.01);
  cy(0.018, 0.022, 0.25, '#cfd6dc', 0, 0, -0.26, sink, 8); rb(0.03, 0.03, 0.17, '#cfd6dc', 0, 0.23, -0.19, sink, 0.012);
  // upper cupboards
  for (let i = 0; i < 3; i++) { const x = -0.45 + i * 0.47; rb(0.46, 0.7, 0.34, CABd, x, 1.48, Z0 + 0.17, g, 0.02); rb(0.43, 0.66, 0.02, CAB, x, 1.5, Z0 + 0.35, g, 0.01); rb(0.025, 0.11, 0.03, '#f4efe6', x + (i === 1 ? -0.17 : 0.17), 1.53, Z0 + 0.37, g, 0.008); }
  // coffee machine
  const cm = group(g, 0.3, TOP, Z0 + 0.22);
  rb(0.3, 0.46, 0.34, '#3d424c', 0, 0, -0.02, cm, 0.03);
  rb(0.3, 0.1, 0.14, '#3d424c', 0, 0.36, 0.2, cm, 0.03);                    // head over the cup
  rb(0.3, 0.04, 0.16, '#555b66', 0, 0, 0.2, cm, 0.012);                      // drip tray
  rb(0.24, 0.01, 0.12, '#8a919c', 0, 0.04, 0.2, cm, 0.004);
  cy(0.016, 0.012, 0.04, '#9aa2ad', 0, 0.32, 0.2, cm, 8);                     // nozzle
  const scrTex = paintTex(260, 120, (c) => { c.fillStyle = '#123a2c'; c.fillRect(0, 0, 260, 120); c.fillStyle = '#8ff0b8'; c.font = '800 54px Inter'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('READY', 130, 62); });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.06), new THREE.MeshBasicMaterial({ map: scrTex })); scr.position.set(0, 0.42, 0.2705); cm.add(scr);
  rb(0.15, 0.075, 0.008, '#22262d', 0.0, 0.3825, 0.266, cm, 0.003);          // screen bezel
  const btn = cy(0.022, 0.022, 0.016, '#ef5d4f', 0.09, 0, 0, cm, 12); btn.rotation.x = PI / 2; btn.position.set(0.09, 0.415, 0.268);
  rb(0.24, 0.3, 0.06, M('#cfe8f0', { transparent: true, opacity: 0.55 }), 0, 0.08, -0.2, cm, 0.02);
  const stream = cy(0.006, 0.006, 1, '#5a3420', 0, 0, 0.2, cm, 6); stream.scale.y = 0.001; stream.castShadow = false;
  // kettle, toaster, fruit bowl, the cereal box (it starts on the worktop), utensils rail
  const kt = group(g, -0.66, TOP, Z0 + 0.3);
  cy(0.075, 0.095, 0.2, '#f07c5c', 0, 0, 0, kt, 10); cy(0.04, 0.075, 0.04, '#f07c5c', 0, 0.2, 0, kt, 10); ball(0.02, '#3d424c', 0, 0.245, 0, kt, 0);
  rb(0.03, 0.14, 0.04, '#3d424c', -0.1, 0.06, 0, kt, 0.01); const sp = cy(0.012, 0.025, 0.09, '#f07c5c', 0.1, 0.1, 0, kt, 6); sp.rotation.z = -0.9;
  const bowl = group(g, -1.85 + 0.3, TOP, Z0 + 0.42);
  cy(0.14, 0.08, 0.07, '#f4efe6', 0, 0, 0, bowl, 12);
  for (const [x, z, c] of [[-0.05, 0, '#f6a23c'], [0.05, 0.02, '#f6a23c'], [0, -0.05, '#e8574b'], [0.01, 0.05, '#a6cf5a']]) ball(0.045, c, x, 0.09, z, bowl, 1);
  rb(1.0, 0.025, 0.025, '#b9c2c9', 0.25, 1.32, Z0 + 0.02, g, 0.01);
  for (let i = 0; i < 4; i++) { const u = group(g, -0.1 + i * 0.22, 1.08, Z0 + 0.035); rb(0.02, 0.2, 0.012, ['#3d424c', '#c48452', '#3d424c', '#c48452'][i], 0, 0, 0, u, 0.005); rb([0.06, 0.05, 0.035, 0.06][i], 0.06, 0.012, '#b9c2c9', 0, -0.05, 0, u, 0.006); }
  plant(g, WIN.x0 + 0.2, WIN.y0 - 0.02, Z0 + 0.12, 0.6, '#86b3d9');
  // the wall clock (hands are set per frame)
  const clock = group(g, X0 + 0.02, 1.85, -0.3); clock.rotation.y = PI / 2;
  cy(0.19, 0.19, 0.04, '#f4efe6', 0, 0, 0, clock, 20).rotation.x = PI / 2;
  const face = cy(0.165, 0.165, 0.01, '#ffffff', 0, 0, 0, clock, 20); face.rotation.x = PI / 2; face.position.z = 0.04;
  for (let i = 0; i < 12; i++) { const a = i * PI / 6; rb(0.012, 0.03, 0.008, '#3d424c', Math.sin(a) * 0.14, Math.cos(a) * 0.14 - 0.015, 0.05, clock, 0.003).rotation.z = -a; }
  const hHour = group(clock, 0, 0, 0.055), hMin = group(clock, 0, 0, 0.06);
  rb(0.016, 0.09, 0.006, '#3d424c', 0, 0, 0, hHour, 0.003); rb(0.01, 0.13, 0.006, '#3d424c', 0, 0, 0, hMin, 0.003);
  // the fridge: open front body + a door on a hinge at the right
  const FX0 = 1.0, FX1 = 1.78, FZ0 = Z0, FZ1 = Z0 + 0.68, FH = 1.92;
  const fr = group(g);
  const FW = '#eef3f5', FI = '#d9e6ec';
  rb(0.04, FH, FZ1 - FZ0, FW, FX0 + 0.02, 0, (FZ0 + FZ1) / 2, fr, 0.01); rb(0.04, FH, FZ1 - FZ0, FW, FX1 - 0.02, 0, (FZ0 + FZ1) / 2, fr, 0.01);
  rb(FX1 - FX0, 0.04, FZ1 - FZ0, FW, (FX0 + FX1) / 2, FH - 0.04, (FZ0 + FZ1) / 2, fr, 0.01);
  rb(FX1 - FX0, 0.08, FZ1 - FZ0, FW, (FX0 + FX1) / 2, 0, (FZ0 + FZ1) / 2, fr, 0.01);
  bx(FX1 - FX0 - 0.08, FH - 0.12, 0.03, FI, (FX0 + FX1) / 2, 0.08, FZ0 + 0.015, fr);
  rb(FX1 - FX0 - 0.06, 0.04, FZ1 - FZ0 - 0.04, FW, (FX0 + FX1) / 2, 1.38, (FZ0 + FZ1) / 2, fr, 0.01);   // freezer floor
  const glass = M('#d6eef2', { transparent: true, opacity: 0.7 });
  for (const y of [0.42, 0.78, 1.1]) rb(FX1 - FX0 - 0.09, 0.015, FZ1 - FZ0 - 0.1, glass, (FX0 + FX1) / 2, y, (FZ0 + FZ1) / 2 - 0.02, fr, 0.004);
  rb(FX1 - FX0 - 0.1, 0.24, 0.5, M('#d6eef2', { transparent: true, opacity: 0.6 }), (FX0 + FX1) / 2, 0.11, (FZ0 + FZ1) / 2 - 0.02, fr, 0.02);   // salad drawer
  const fx = (FX0 + FX1) / 2, fzm = (FZ0 + FZ1) / 2;
  // contents: the fridge is FULL of cans. cans[] is in the order you take them (top shelf front row, right to left,
  // then the middle shelf), so shots.js can hide the ones already drunk.
  const cans = [];
  const across = 10, csp = 0.066, x0c = fx + ((across - 1) / 2) * csp;
  const shelves = [[1.115, 1], [0.795, 2], [0.435, 2]];             // [shelf top, layers]
  shelves.forEach(([y, layers], si) => {
    for (let row = 0; row < 3; row++) for (let L = 0; L < layers; L++) for (let i = 0; i < across; i++) {
      const c = canMesh((si + row + L) % 3, fr);
      c.position.set(x0c - i * csp, y + L * (CAN_H + 0.002), FZ1 - 0.07 - row * 0.085);
      c.rotation.y = 0.15 * Math.sin(i * 2.1 + row * 1.3 + si);
      if (row === 0 && L === layers - 1 && si < 2) cans.push(c);
    }
  });
  for (let i = 0; i < 8; i++) { const c = canMesh(i % 3, fr); c.position.set(fx - 0.21 + i * 0.06, 0.147, fzm - 0.12); c.rotation.x = PI / 2; }   // more lying in the drawer
  // freezer door (shut) and the main door on its hinge
  rb(FX1 - FX0, FH - 1.42, 0.07, FW, fx, 1.42, FZ1 + 0.035, g, 0.02);
  rb(0.03, 0.22, 0.035, '#b9c2c9', FX0 + 0.08, 1.48, FZ1 + 0.09, g, 0.01);
  const doorHinge = group(g, FX1, 0, FZ1);
  const door = group(doorHinge);
  rb(FX1 - FX0, 1.38, 0.07, FW, -(FX1 - FX0) / 2, 0.02, 0.035, door, 0.02);
  rb(0.03, 0.34, 0.035, '#b9c2c9', -(FX1 - FX0) + 0.08, 0.9, 0.09, door, 0.01);
  rb(FX1 - FX0 - 0.1, 0.012, 0.012, '#d4dbe0', -(FX1 - FX0) / 2, 1.42, 0.075, door, 0.004);
  for (const y of [0.35, 0.75, 1.1]) { rb(FX1 - FX0 - 0.12, 0.1, 0.09, M('#d6eef2', { transparent: true, opacity: 0.75 }), -(FX1 - FX0) / 2, y, -0.045, door, 0.01); }
  for (const y of [0.405, 0.805, 1.155]) for (let i = 0; i < 8; i++) { const c = canMesh(i % 3, door); c.position.set(-0.13 - i * 0.075, y, -0.05); c.rotation.y = PI; }
  // magnets and a note on the door front
  for (const [x, y, c] of [[-0.6, 1.2, '#e56b6f'], [-0.25, 1.05, '#f2b134'], [-0.45, 0.6, '#5c8ecb']]) rb(0.05, 0.05, 0.012, c, x, y, 0.072, door, 0.006);
  rb(0.14, 0.16, 0.005, '#fffbe6', -0.25, 0.85, 0.072, door, 0.002);
  const fridgeLight = new THREE.PointLight('#e8f6ff', 0, 2.2, 1.5); fridgeLight.position.set(fx, 1.2, fzm + 0.1); g.add(fridgeLight);
  // a table and chair (seen when you sit)
  const tb = group(g, -0.9, 0, 0.95);
  rb(0.9, 0.04, 0.7, '#e2a86f', 0, 0.72, 0, tb, 0.015);
  for (const [x, z] of [[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.3], [0.4, 0.3]]) rb(0.05, 0.72, 0.05, '#c48452', x, 0, z, tb, 0.01);
  // lights
  const L = {};
  L.hemi = new THREE.HemisphereLight('#fff4e0', '#b48c78', 0); g.add(L.hemi);
  L.sun = new THREE.DirectionalLight('#ffe2b0', 0); L.sun.position.set(-2.6, 4.2, Z0 - 3.5); L.sun.target.position.set(-0.6, 0.6, -0.6); g.add(L.sun, L.sun.target);
  L.fill = new THREE.PointLight('#ffe8c8', 0, 8, 1.2); L.fill.position.set(0.4, 2.3, 0.4); g.add(L.fill);
  L.fridge = fridgeLight;
  const COFFEE = { x: 0.3, y: TOP + 0.04, z: Z0 + 0.42 };          // where the cup goes under the nozzle (room coordinates)
  // the bin by the fridge, overflowing with empty cans (lid open)
  const bin = group(g, 0.66, 0, -0.98);
  cy(0.15, 0.13, 0.44, '#9aa3aa', 0, 0, 0, bin, 16); cy(0.152, 0.152, 0.02, '#b8c0c6', 0, 0.44, 0, bin, 16);
  rb(0.08, 0.03, 0.05, '#3d424c', 0, 0.0, 0.14, bin, 0.01);
  const lid = group(bin, 0, 0.46, -0.15); lid.rotation.x = -1.7; cy(0.152, 0.152, 0.02, '#b8c0c6', 0, 0, 0.15, lid, 16);
  cy(0.14, 0.14, 0.02, '#2b2f38', 0, 0.42, 0, bin, 16);
  const binCans = [];
  for (let i = 0; i < 9; i++) { const c = canMesh(i % 3, bin); const a = i * 2.39, r = 0.03 + (i % 3) * 0.035; c.position.set(Math.cos(a) * r, 0.43 + (i % 2) * 0.04, Math.sin(a) * r); c.rotation.set(1.2 + (i % 3) * 0.4, a, 0.3 * (i % 2)); binCans.push(c); }
  for (let i = 0; i < 5; i++) { const c = canMesh(i % 3, g); c.position.set(0.42 + i * 0.09, 0.027, -0.7 - (i % 2) * 0.1); c.rotation.set(PI / 2, i * 1.3, 0, 'YXZ'); c.position.y = CAN_R; }   // ones that missed
  return { g, L, doorHinge, stream, btn, cm, clock: { hHour, hMin }, COFFEE, TOP, FRIDGE: { FX0, FX1, FZ0, FZ1, shelfY: 0.795, fx, fzm }, Z0, cans, bin };
}

// ================= BATHROOM =================
function bathroom(root) {
  const g = group(root, ...ROOM_AT.bath);
  const X0 = -1.3, X1 = 1.3, Z0 = -1.5, Z1 = 1.5, H = 2.5;
  const paint = (c, w, h) => { fill(c, '#f3ead9', 0, 0, w, h); tiles(c, 0, h - 1.25, w, 1.25, 0.15, '#9fd6dc', '#aedde2', '#eef7f7'); fill(c, '#7fc2c9', 0, h - 1.27, w, 0.03); };
  for (const side of ['back', 'left', 'right', 'front']) wallPlane(g, side, X0, X1, Z0, Z1, H, paint);
  floorPlane(g, X0, X1, Z0, Z1, (c, w, d) => tiles(c, 0, 0, w, d, 0.2, '#e4eef0', '#cfe2e6', '#bfd1d5', 0.004));
  floorPlane(g, X0, X1, Z0, Z1, (c, w, d) => fill(c, '#fbf8f2', 0, 0, w, d), H, true);
  // vanity, basin, tap, cup with toothpaste
  const v = group(g, 0, 0, Z0 + 0.26);
  rb(0.76, 0.78, 0.5, '#f2b6a0', 0, 0.04, 0, v, 0.03);
  rb(0.34, 0.66, 0.02, '#f6c7b4', -0.18, 0.1, 0.255, v, 0.01); rb(0.34, 0.66, 0.02, '#f6c7b4', 0.18, 0.1, 0.255, v, 0.01);
  rb(0.025, 0.12, 0.025, '#c9a26b', -0.04, 0.5, 0.275, v, 0.008); rb(0.025, 0.12, 0.025, '#c9a26b', 0.04, 0.5, 0.275, v, 0.008);
  rb(0.8, 0.05, 0.54, '#ffffff', 0, 0.82, 0.01, v, 0.02);
  rb(0.46, 0.012, 0.3, '#d9e7ea', 0, 0.868, 0.04, v, 0.004);
  rb(0.5, 0.05, 0.035, '#ffffff', 0, 0.87, -0.13, v, 0.012); rb(0.5, 0.05, 0.035, '#ffffff', 0, 0.87, 0.205, v, 0.012);
  rb(0.035, 0.05, 0.3, '#ffffff', -0.235, 0.87, 0.04, v, 0.012); rb(0.035, 0.05, 0.3, '#ffffff', 0.235, 0.87, 0.04, v, 0.012);
  cy(0.016, 0.02, 0.16, '#cfd6dc', 0, 0.87, -0.19, v, 8); rb(0.026, 0.026, 0.12, '#cfd6dc', 0, 1.01, -0.15, v, 0.01); ball(0.025, '#cfd6dc', 0, 1.06, -0.2, v, 0);
  const cup = group(v, 0.3, 0.87, -0.12);
  cy(0.035, 0.03, 0.1, '#7cc6a4', 0, 0, 0, cup, 10);
  const paste = rb(0.035, 0.03, 0.14, '#ffffff', -0.29, 0.87, -0.02, v, 0.012); paste.rotation.y = 0.4;
  rb(0.03, 0.032, 0.04, '#5c8ecb', -0.3, 0.87, -0.1, v, 0.008).rotation.y = 0.4;
  rb(0.07, 0.03, 0.05, '#f6d26b', 0.3, 0.87, 0.1, v, 0.012);
  canMesh(0, v).position.set(0.17, 0.87, -0.12); canMesh(1, v).position.set(-0.3, 0.87, 0.12);
  // mirror on the back wall (a real reflection) with a frame and a light bar above
  const MW = 0.7, MH = 0.82, MY = 1.6;
  // the mirror is steamed up (no reflection: we never see your face), with a doodle someone drew in the fog
  const fogTex = paintTex(360, 422, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e9f1f3'); gr.addColorStop(1, '#cfdde2'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.55)'; for (let i = 0; i < 40; i++) { c.beginPath(); c.arc((i * 97) % w, (i * 61) % h, 18 + (i % 5) * 9, 0, 2 * Math.PI); c.fill(); }
    c.strokeStyle = '#9fb7bf'; c.lineWidth = 10; c.lineCap = 'round';
    c.fillStyle = '#a9c0c8'; for (const s of [-1, 1]) { c.beginPath(); c.arc(w / 2 + s * 45, h * 0.4, 12, 0, 2 * Math.PI); c.fill(); }
    c.beginPath(); c.arc(w / 2, h * 0.7, 55, Math.PI + 0.35, 2 * Math.PI - 0.35); c.stroke();
    c.fillStyle = 'rgba(160,185,192,0.7)'; for (let i = 0; i < 9; i++) c.fillRect(30 + i * 37, h * 0.3 + (i % 3) * 40, 5, 60 + (i % 4) * 30);
  });
  const mirror = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), new THREE.MeshLambertMaterial({ map: fogTex, color: new THREE.Color('#b9c6ca') }));
  mirror.position.set(0, MY, Z0 + 0.04); g.add(mirror);
  const fr = group(g, 0, MY, Z0 + 0.01);
  const t = 0.05;
  rb(MW + 2 * t, t, 0.06, '#f4efe6', 0, MH / 2, 0, fr, 0.015); rb(MW + 2 * t, t, 0.06, '#f4efe6', 0, -MH / 2 - t, 0, fr, 0.015);
  rb(t, MH, 0.06, '#f4efe6', -MW / 2 - t / 2, -MH / 2, 0, fr, 0.015); rb(t, MH, 0.06, '#f4efe6', MW / 2 + t / 2, -MH / 2, 0, fr, 0.015);
  rb(0.6, 0.05, 0.08, GLOW('#fff6dc'), 0, MY + MH / 2 + 0.1, Z0 + 0.04, g, 0.02);
  rb(0.72, 0.025, 0.12, '#f4efe6', 0, MY - MH / 2 - 0.12, Z0 + 0.06, g, 0.008);
  cy(0.03, 0.03, 0.09, '#e56b6f', -0.22, MY - MH / 2 - 0.095, Z0 + 0.07, g, 8); cy(0.025, 0.025, 0.12, '#b48ad6', 0.2, MY - MH / 2 - 0.095, Z0 + 0.07, g, 8);
  // bath along the left wall, with a duck
  const bt = group(g, X0 + 0.38, 0, -0.45);
  rb(0.76, 0.5, 1.9, '#ffffff', 0, 0, 0, bt, 0.05);
  const RIM = '#ffffff';
  rb(0.76, 0.06, 0.08, RIM, 0, 0.5, -0.91, bt, 0.03); rb(0.76, 0.06, 0.08, RIM, 0, 0.5, 0.91, bt, 0.03);
  rb(0.08, 0.06, 1.9, RIM, -0.34, 0.5, 0, bt, 0.03); rb(0.08, 0.06, 1.9, RIM, 0.34, 0.5, 0, bt, 0.03);
  rb(0.6, 0.01, 1.74, '#bfe3ea', 0, 0.505, 0, bt, 0.004);
  const duck = group(bt, 0.34, 0.56, 0.5); duck.rotation.y = -1.2;
  rb(0.09, 0.06, 0.07, '#ffd43b', 0, 0, 0, duck, 0.025); rb(0.05, 0.05, 0.05, '#ffd43b', 0.03, 0.05, 0, duck, 0.02); rb(0.025, 0.012, 0.03, '#f08a4b', 0.065, 0.065, 0, duck, 0.004);
  rb(0.03, 1.8, 0.03, '#cfd6dc', 0.38, 0.55, 0.95, bt, 0.01);
  // toilet, towel, bathmat, plant
  const to = group(g, 0.85, 0, Z0 + 0.3);
  rb(0.32, 0.4, 0.4, '#ffffff', 0, 0, 0.12, to, 0.08); rb(0.4, 0.05, 0.48, '#ffffff', 0, 0.4, 0.12, to, 0.04); rb(0.42, 0.38, 0.18, '#ffffff', 0, 0.42, -0.1, to, 0.03);
  const tw = group(g, X1 - 0.03, 1.15, 0.3); rb(0.04, 0.04, 0.55, '#cfd6dc', 0, 0.45, 0, tw, 0.015); rb(0.06, 0.6, 0.48, '#f3a7a0', -0.02, -0.12, 0, tw, 0.03); rb(0.065, 0.04, 0.49, '#f8c8c2', -0.02, 0.1, 0, tw, 0.015);
  rb(0.7, 0.015, 0.45, '#f6c7b4', 0, 0.004, Z0 + 0.85, g, 0.007);
  plant(g, X1 - 0.25, 0, Z1 - 0.3, 1.0, '#7cc6a4');
  rb(0.75, 2.05, 0.05, '#f4efe6', 0.3, 0, Z1 - 0.03, g, 0.02);
  // lights
  const L = {};
  L.hemi = new THREE.HemisphereLight('#f4fbff', '#b9a89a', 0); g.add(L.hemi);
  L.bar = new THREE.PointLight('#fff1d8', 0, 6, 1.2); L.bar.position.set(0, MY + MH / 2 + 0.25, Z0 + 0.55); g.add(L.bar);
  L.top = new THREE.PointLight('#fff4e6', 0, 7, 1.2); L.top.position.set(0.2, 2.35, 0.3); g.add(L.top);
  return { g, L, mirror, Z0, duck };
}

// ---------------- your own head and body, seen only in the mirror ----------------
function self(root) {
  const g = group(root);
  const SK = '#f0bd95', HO = '#f0a63a', HOd = '#d98d26', HAIR = '#5a3b2a';
  const body = group(g, 0, 0, 0);
  rb(0.44, 0.62, 0.26, HO, 0, -0.9, 0.08, body, 0.07);                     // hoodie
  rb(0.34, 0.2, 0.2, HOd, 0, -0.32, 0.17, body, 0.06);                     // hood bunched behind the neck
  rb(0.03, 0.18, 0.015, '#f4efe6', -0.06, -0.48, -0.06, body, 0.006); rb(0.03, 0.18, 0.015, '#f4efe6', 0.06, -0.48, -0.06, body, 0.006);   // strings
  cy(0.06, 0.065, 0.14, SK, 0, -0.32, 0.05, body, 8);
  const head = group(g);
  rb(0.21, 0.25, 0.23, SK, 0, -0.17, 0.06, head, 0.05);
  // messy hair: a cap and tufts sticking out
  rb(0.23, 0.08, 0.25, HAIR, 0, 0.04, 0.065, head, 0.03);
  for (const [x, y, z, rz] of [[-0.07, 0.09, 0, 0.5], [0.05, 0.1, 0.03, -0.6], [0.0, 0.11, 0.1, 0.2], [-0.1, 0.05, 0.12, 0.9], [0.1, 0.06, 0.1, -1.0], [0.03, 0.09, -0.04, 0.3]]) rb(0.05, 0.08, 0.05, HAIR, x, y, z, head, 0.015).rotation.z = rz;
  rb(0.23, 0.12, 0.08, HAIR, 0, -0.06, 0.15, head, 0.02);
  // eyes on the front (front = -z); lids move with how open your eyes are; dark bags underneath
  const eyes = [];
  for (const s of [-1, 1]) {
    rb(0.05, 0.038, 0.01, '#ffffff', s * 0.05, -0.02, -0.056, head, 0.005);
    rb(0.022, 0.026, 0.012, '#2d2a32', s * 0.05, -0.015, -0.058, head, 0.004);
    const lid = rb(0.056, 0.04, 0.014, '#e3a983', s * 0.05, 0.02, -0.058, head, 0.006);
    rb(0.052, 0.014, 0.012, '#9a7a92', s * 0.05, -0.04, -0.057, head, 0.005);          // eye bag
    rb(0.05, 0.01, 0.012, HAIR, s * 0.05, 0.03, -0.058, head, 0.004);                  // eyebrow
    eyes.push(lid);
  }
  rb(0.03, 0.04, 0.03, '#e3a983', 0, -0.08, -0.065, head, 0.01);                       // nose
  const mouth = rb(0.06, 0.016, 0.012, '#b5544c', 0, -0.13, -0.056, head, 0.005);
  const foam = group(head, 0, -0.13, -0.06);
  for (const [x, y] of [[-0.03, 0], [0.025, -0.01], [0, 0.012], [0.035, 0.008], [-0.015, -0.015]]) ball(0.013, '#ffffff', x, y, 0, foam, 0);
  g.traverse((o) => o.layers.set(SELF_LAYER));
  return { g, head, body, eyes, foam, mouth };
}

export function buildFlat(scene) {
  const root = group(scene);
  const bed = bedroom(root), kit = kitchen(root), bath = bathroom(root);
  const me = self(root);
  root.traverse((o) => { if (o.isMesh && !(o.material && o.material.isMeshBasicMaterial) && o !== bath.mirror) { o.castShadow = true; o.receiveShadow = true; } });
  bed.lamp.bulb.castShadow = false;
  for (const l of [bed.L.moon, kit.L.sun]) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; Object.assign(l.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 14 }); }
  for (const l of [bath.L.bar]) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.002; l.shadow.normalBias = 0.02; l.shadow.camera.near = 0.05; }
  return { root, bed, kit, bath, me };
}
