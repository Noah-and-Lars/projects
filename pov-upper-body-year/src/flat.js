// The rooms: your bedroom (for one night shot) and the gym. Each room is its own group far from the other; only
// the room in use is shown (with its own lights). Soft bevelled blocks, flat colours, warm light, real shadows.
import * as THREE from 'three';
import { M, GLOW, rb, bx, cy, ball, group, paintTex, panel, textured } from './geo.js';

const PI = Math.PI;
export const ROOM_AT = { bed: [0, 0, 0], gym: [30, 0, 0] };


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
  return { g, lamp, pillows, night, L, X0, X1, Z0, Z1, H };
}


// ================= GYM =================
// A simple blocky gym. No mirrors anywhere (strictly first person: you never see your face). No brands.
// Back wall (-z): high windows, the whiteboard with your bench graph, posters. Left wall: dumbbell rack.
// Right side: pull-up bar, and a squat rack in the corner under a "LEG DAY" sign. Front wall (+z): plain
// and light, for your shadow at the end. The bench and its rack stand in the middle.
export const GYM = { X0: -4, X1: 4, Z0: -5, Z1: 5, H: 3.6 };
export const BENCH = { top: 0.45, rackY: 1.14, rackZ: 0.05, pressZ: 0.25 };
export const PULLBAR = { x: 2.6, y: 2.28, z: -1.0, half: 0.75 };
export const BOARD = { x: 1.25, y: 1.6, z: -5 + 0.047, w: 1.1, h: 0.8 };
export const SQUAT_AT = [2.75, 0, 3.55];
export const PAYOFF = { cam: [-1.6, 1.74, 3.45], wallZ: 5 };

function plateMesh(r, th, col, parent) {
  const g = group(parent);
  const m = cy(r, r, th, col, 0, -th / 2, 0, g, 16); m.rotation.z = PI / 2; m.position.set(0, 0, 0);
  const hub = cy(r * 0.32, r * 0.32, th + 0.006, '#2b2f38', 0, -(th + 0.006) / 2, 0, g, 12); hub.rotation.z = PI / 2;
  const lip = cy(r * 0.82, r * 0.82, th + 0.004, col === '#2b2f38' ? '#3a3f4a' : '#1f232b', 0, -(th + 0.004) / 2, 0, g, 16); lip.rotation.z = PI / 2;
  // keep the plate face its own colour: a slightly smaller disc on top of the dark ring
  const face = cy(r * 0.78, r * 0.78, th + 0.008, col, 0, -(th + 0.008) / 2, 0, g, 16); face.rotation.z = PI / 2;
  return g;
}
// a barbell along x, centred on the group origin. plates(n) shows n plates a side.
export function barbellMesh(parent = null) {
  const g = group(parent);
  const bar = cy(0.019, 0.019, 2.0, '#e3e7ec', 0, -1.0, 0, g, 10); bar.rotation.z = PI / 2; bar.position.set(0, 0, 0);
  // knurling marks
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const k = cy(0.0205, 0.0205, 0.04, '#a9afb8', 0, -0.02, 0, g, 10); k.rotation.z = PI / 2; k.position.set(s * (0.25 + i * 0.12), 0, 0); }
  const plates = [];
  for (const s of [-1, 1]) {
    const sl = cy(0.025, 0.025, 0.42, '#d7dbe1', 0, -0.21, 0, g, 12); sl.rotation.z = PI / 2; sl.position.set(s * 0.78, 0, 0);
    const col = cy(0.04, 0.04, 0.04, '#9aa1ab', 0, -0.02, 0, g, 12); col.rotation.z = PI / 2; col.position.set(s * 0.58, 0, 0);
    const P = [[0.225, 0.05, '#e5484d'], [0.225, 0.05, '#3f7bd9'], [0.2, 0.04, '#f2c230'], [0.16, 0.035, '#45a86b']];
    P.forEach(([r, th, c], i) => { const p = plateMesh(r, th, c, g); p.position.set(s * (0.62 + i * 0.055 + th / 2), 0, 0); plates.push({ p, i }); });
  }
  g.plates = (n) => plates.forEach(({ p, i }) => { p.visible = i < n; });
  g.plates(2);
  return g;
}
export function dumbbellMesh(parent = null, s = 1, col = '#2b2f38') {
  const g = group(parent);
  const h = cy(0.016, 0.016, 0.16, '#b8bec7', 0, -0.08, 0, g, 8); h.rotation.z = PI / 2; h.position.set(0, 0, 0);
  for (const sx of [-1, 1]) { const hd = cy(0.055 * s, 0.055 * s, 0.075 * s, col, 0, -0.0375 * s, 0, g, 6); hd.rotation.z = PI / 2; hd.position.set(sx * (0.08 + 0.0375 * s), 0, 0); }
  return g;
}
// a plain blocky gym-goer (simple face: two eyes) who does squats with a bar on the shoulders
function squatter(parent) {
  const g = group(parent, ...SQUAT_AT); g.rotation.y = -2.5;
  const SKIN = '#c98b62', TOP = '#45a86b', SH = '#2f3545', SHOE = '#f2f2f2';
  const P = {};
  P.hip = group(g, 0, 0.95, 0);
  rb(0.38, 0.22, 0.24, SH, 0, -0.08, 0, P.hip, 0.05);
  P.torso = group(P.hip, 0, 0.1, 0);
  rb(0.44, 0.5, 0.26, TOP, 0, 0, 0, P.torso, 0.07);
  rb(0.1, 0.08, 0.1, SKIN, 0, 0.5, 0, P.torso, 0.03);
  const head = group(P.torso, 0, 0.56, 0);
  rb(0.24, 0.27, 0.24, SKIN, 0, 0, 0, head, 0.06);
  rb(0.25, 0.08, 0.25, '#3a2a22', 0, 0.22, 0, head, 0.04);
  for (const sx of [-1, 1]) rb(0.03, 0.04, 0.01, '#1d1b2e', sx * 0.055, 0.13, 0.12, head, 0.008);
  rb(0.06, 0.012, 0.01, '#8a4b3a', 0, 0.06, 0.12, head, 0.004);
  const bar = barbellMesh(P.torso); bar.position.set(0, 0.5, -0.1); bar.plates(2); bar.scale.setScalar(0.9);
  for (const sx of [-1, 1]) {
    const arm = group(P.torso, sx * 0.25, 0.44, 0); arm.rotation.z = sx * 2.2; arm.rotation.x = 0.2;
    rb(0.1, 0.3, 0.1, SKIN, 0, 0, 0, arm, 0.03);
  }
  P.legs = [-1, 1].map((sx) => {
    const thigh = group(g, sx * 0.12, 0.95, 0), shin = group(g), foot = group(g);
    rb(0.17, 0.46, 0.18, SH, 0, -0.46, 0, thigh, 0.05);
    rb(0.13, 0.46, 0.14, SKIN, 0, -0.46, 0, shin, 0.04);
    rb(0.14, 0.09, 0.28, SHOE, 0, 0, 0.05, foot, 0.03);
    return { sx, thigh, shin, foot };
  });
  // d: 0 standing .. 1 deep squat. Feet stay put; the hips go down and back; the knees are found by a
  // two-bone solve in the side plane (forward is +z).
  g.pose = (d) => {
    const L = 0.46, ankle = new THREE.Vector2(0, 0.09);
    const hip = new THREE.Vector2(-0.22 * d, 0.09 + 0.9 - 0.42 * d);
    const dist = Math.min(2 * L - 1e-3, hip.distanceTo(ankle)), mid = hip.clone().add(ankle).multiplyScalar(0.5);
    const off = Math.sqrt(Math.max(0, L * L - (dist / 2) ** 2));
    const dir = ankle.clone().sub(hip).normalize();
    const knee = mid.clone().add(new THREE.Vector2(-dir.y, dir.x).multiplyScalar(off));   // forward of the hip-ankle line
    if (knee.x < mid.x) knee.copy(mid.clone().sub(new THREE.Vector2(-dir.y, dir.x).multiplyScalar(off)));
    P.hip.position.set(0, hip.y, hip.x);
    P.torso.rotation.x = 0.5 * d;
    const ang = (a, b) => Math.atan2(b.x - a.x, -(b.y - a.y));     // angle of a bone hanging from a to b (0 = straight down)
    for (const l of P.legs) {
      l.thigh.position.set(l.sx * 0.12, hip.y, hip.x); l.thigh.rotation.set(-ang(hip, knee), 0, 0);
      l.shin.position.set(l.sx * 0.12, knee.y, knee.x); l.shin.rotation.set(-ang(knee, ankle), 0, 0);
      l.foot.position.set(l.sx * 0.12, 0, 0);
    }
  };
  g.pose(0);
  return g;
}

// you at day 365: a huge torso and chest in a tank top, on tiny legs in shorts and big trainers.
// The arms are the first-person arms (hands.js); the head only casts a shadow (never drawn: no face).
function meBody(parent) {
  const g = group(parent);
  const SKIN = '#f0bd95', TANK = '#e5484d', SH = '#2f3545', SOCK = '#ffffff', SHOE = '#f2c230';
  const shadowOnly = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const up = group(g);                     // the upper body (moves with the breathing / flex)
  // torso: a wedge, wide shoulders down to a narrow waist (stacked blocks)
  const rows = [[0.8, 0.36, 0.0], [0.7, 0.34, -0.14], [0.56, 0.3, -0.28], [0.44, 0.27, -0.42], [0.38, 0.25, -0.54]];
  rows.forEach(([w, d, y]) => rb(w, 0.16, d, TANK, 0, y - 0.16, 0, up, 0.06));
  // chest: two big pecs in front, and the neck/traps above
  for (const s of [-1, 1]) rb(0.3, 0.24, 0.12, TANK, s * 0.16, -0.27, -0.2, up, 0.06);
  rb(0.5, 0.1, 0.26, SKIN, 0, -0.1, 0.05, up, 0.05);                         // traps (low and behind the eyes)
  for (const s of [-1, 1]) rb(0.22, 0.15, 0.24, SKIN, s * 0.3, -0.16, 0.03, up, 0.06);   // shoulders
  rb(0.14, 0.12, 0.13, SKIN, 0, -0.04, 0.07, up, 0.04);                       // neck
  // shadow-only head
  const head = ball(0.125, shadowOnly, 0, 0.22, 0.02, up, 2); head.scale.set(0.95, 1.12, 1);
  // hips, shorts, legs, socks, trainers
  rb(0.38, 0.2, 0.25, SH, 0, -0.78, 0, g, 0.05);
  const legs = [];
  for (const s of [-1, 1]) {
    const lg = group(g, s * 0.1, -0.74, 0);
    rb(0.16, 0.16, 0.18, SH, 0, -0.12, 0, lg, 0.05);
    rb(0.075, 0.42, 0.075, SKIN, 0, -0.5, 0, lg, 0.03);
    rb(0.09, 0.06, 0.09, SKIN, 0, -0.55, 0, lg, 0.03);     // knobbly knee
    rb(0.07, 0.38, 0.07, SKIN, 0, -0.9, 0, lg, 0.03);
    rb(0.085, 0.08, 0.085, SOCK, 0, -0.95, 0, lg, 0.02);
    rb(0.15, 0.1, 0.32, SHOE, 0, -1.0, -0.06, lg, 0.04);
    legs.push(lg);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = o.material !== shadowOnly; } });
  return { g, up, head, legs, shadowOnly };
}

function gym(root) {
  const g = group(root, ...ROOM_AT.gym);
  const { X0, X1, Z0, Z1, H } = GYM;
  const WINS = [[-3.0, -1.6], [-1.0, 0.4], [2.0, 3.4]];
  const WY0 = 2.35, WY1 = 3.25;
  const paintWall = (c, w, h, holes = []) => {
    fill(c, '#e9e3d8', 0, 0, w, h);
    fill(c, '#5c6370', 0, h - 1.15, w, 1.15);                 // dark lower half
    fill(c, '#f08a3c', 0, h - 1.27, w, 0.12);                 // orange stripe
    fill(c, '#4b515c', 0, h - 0.1, w, 0.1);
    for (const [a, b] of holes) c.clearRect(a, h - WY1, b - a, WY1 - WY0);
  };
  wallPlane(g, 'back', X0, X1, Z0, Z1, H, (c, w, h) => paintWall(c, w, h, WINS.map(([a, b]) => [a - X0, b - X0])));
  wallPlane(g, 'left', X0, X1, Z0, Z1, H, (c, w, h) => paintWall(c, w, h));
  wallPlane(g, 'right', X0, X1, Z0, Z1, H, (c, w, h) => paintWall(c, w, h));
  // the front wall stays plain and light up to 2.9 m (your shadow lands here)
  wallPlane(g, 'front', X0, X1, Z0, Z1, H, (c, w, h) => { fill(c, '#efe9de', 0, 0, w, h); fill(c, '#f08a3c', 0, h - 0.27, w, 0.06); fill(c, '#d9d2c4', 0, h - 0.1, w, 0.1); });
  // rubber floor tiles with speckles
  floorPlane(g, X0, X1, Z0, Z1, (c, w, d) => {
    fill(c, '#3d434d', 0, 0, w, d);
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) { fill(c, (i + j) % 2 ? '#434a55' : '#3a404a', i + 0.01, j + 0.01, 0.98, 0.98); }
    c.fillStyle = 'rgba(255,255,255,0.08)'; for (let k = 0; k < 2600; k++) { const x = (k * 0.6180339) % 1 * w, y = (k * 0.7548776) % 1 * d; c.fillRect(x, y, 0.012, 0.012); }
  });
  floorPlane(g, X0, X1, Z0, Z1, (c, w, d) => { fill(c, '#d8d4cc', 0, 0, w, d); for (let x = 0; x < w; x += 2) fill(c, '#c9c4ba', x, 0, 0.02, d); }, H, true);
  // ceiling light panels (glowing)
  for (const [x, z] of [[-2, -2.5], [2, -2.5], [-2, 1], [2, 1], [-2, 3.8], [2, 3.8], [0, 0.7]]) rb(1.4, 0.04, 0.3, GLOW('#fff8e6'), x, H - 0.05, z, g, 0.01);
  // windows high on the back wall, with sky outside
  for (const [a, b] of WINS) { const wf = windowFrame(g, b - a, WY1 - WY0, '#4b515c', '#4b515c'); wf.position.set((a + b) / 2, (WY0 + WY1) / 2, Z0); }
  const sky = backdrop(g, 14, 5, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7cc4ff'); gr.addColorStop(1, '#d6efff'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; for (const [x, y, r] of [[2, 1.0, 0.4], [2.5, 0.9, 0.5], [3.1, 1.05, 0.35], [8.5, 1.4, 0.35], [9, 1.3, 0.45], [12, 0.8, 0.4]]) { c.beginPath(); c.arc(x, y, r, 0, 2 * PI); c.fill(); }
    c.fillStyle = '#b9c7d6'; for (let i = 0; i < 9; i++) { const bw = 1.1, bh = 1.0 + (i % 3) * 0.6; c.fillRect(i * 1.6, h - bh, bw, bh); }
  });
  sky.position.set(0, 2.6, Z0 - 2.5);

  // ---- the bench and its rack ----
  const bench = group(g, 0, 0, 0);
  rb(0.3, 0.1, 1.35, '#2b2f38', 0, BENCH.top - 0.1, 0.4, bench, 0.04);          // pad
  rb(0.32, 0.012, 1.37, '#1f232b', 0, BENCH.top - 0.112, 0.4, bench, 0.004);
  rb(0.12, 0.3, 0.9, '#9aa1ab', 0, 0.05, 0.55, bench, 0.02);                       // frame
  rb(0.5, 0.06, 0.1, '#9aa1ab', 0, 0, 0.12, bench, 0.02); rb(0.5, 0.06, 0.1, '#9aa1ab', 0, 0, 1.05, bench, 0.02);
  for (const s of [-1, 1]) {
    rb(0.07, 1.55, 0.07, '#e5484d', s * 0.62, 0, BENCH.rackZ, bench, 0.015);       // uprights
    rb(0.09, 0.05, 0.12, '#2b2f38', s * 0.62, BENCH.rackY - 0.05, BENCH.rackZ + 0.05, bench, 0.01);   // J-hook
    rb(0.04, 0.07, 0.03, '#2b2f38', s * 0.62, BENCH.rackY - 0.02, BENCH.rackZ + 0.1, bench, 0.008);
    rb(0.07, 0.05, 0.75, '#9aa1ab', s * 0.62, 0.62, BENCH.rackZ + 0.36, bench, 0.01);  // safety arms
    rb(0.26, 0.05, 0.6, '#3a404a', s * 0.62, 0, BENCH.rackZ - 0.1, bench, 0.02);      // feet
  }
  rb(1.3, 0.06, 0.07, '#e5484d', 0, 1.5, BENCH.rackZ, bench, 0.015);

  // ---- pull-up bar ----
  const P = PULLBAR;
  for (const s of [-1, 1]) { rb(0.09, P.y + 0.12, 0.09, '#3a404a', P.x + s * (P.half + 0.08), 0, P.z, g, 0.02); rb(0.3, 0.05, 0.5, '#3a404a', P.x + s * (P.half + 0.08), 0, P.z, g, 0.02); }
  const pb = cy(0.022, 0.022, 2 * P.half + 0.16, '#e3e7ec', 0, -(P.half + 0.08), 0, g, 10); pb.rotation.z = PI / 2; pb.position.set(P.x, P.y, P.z);

  // ---- dumbbell rack on the left wall ----
  const dr = group(g, X0 + 0.45, 0, -0.6);
  rb(0.6, 0.06, 2.6, '#3a404a', 0, 0.42, 0, dr, 0.02); rb(0.6, 0.06, 2.6, '#3a404a', 0.05, 0.82, 0, dr, 0.02);
  for (const z of [-1.25, 0, 1.25]) rb(0.5, 0.86, 0.06, '#2b2f38', 0, 0, z, dr, 0.015);
  const dcols = ['#2b2f38', '#2b2f38', '#3f7bd9', '#2b2f38', '#e5484d'];
  for (let i = 0; i < 9; i++) for (const [y, x] of [[0.48, 0.0], [0.88, 0.05]]) {
    const z = -1.1 + i * 0.27, s = 0.75 + (i % 5) * 0.1;
    if (x > 0 && i === 3) continue;        // one pair missing: it's in your hand
    const d = dumbbellMesh(dr, s, dcols[i % 5]); d.position.set(x, y + 0.055 * s, z); d.rotation.y = PI / 2;
  }
  // a plate tree and kettlebells
  const pt = group(g, X0 + 0.6, 0, 2.2);
  cy(0.03, 0.03, 1.1, '#9aa1ab', 0, 0, 0, pt, 8); rb(0.5, 0.05, 0.5, '#3a404a', 0, 0, 0, pt, 0.02);
  [['#e5484d', 0.225, 0.35], ['#3f7bd9', 0.225, 0.62], ['#f2c230', 0.2, 0.88]].forEach(([c, r, y], i) => { const p = plateMesh(r, 0.05, c, pt); p.position.set(0, y, 0.06); p.rotation.y = PI / 2; const p2 = plateMesh(r, 0.05, c, pt); p2.position.set(0, y, -0.06); p2.rotation.y = PI / 2; });
  for (let i = 0; i < 4; i++) { const kb = group(g, X0 + 0.45, 0, 3.0 + i * 0.36); ball(0.11 + i * 0.012, '#2b2f38', 0, 0.11 + i * 0.012, 0, kb, 1); const hd = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.017, 6, 12, PI), M('#2b2f38')); hd.position.y = 0.2 + i * 0.024; kb.add(hd); }

  // ---- squat rack in the right front corner, under the LEG DAY sign, with someone squatting ----
  const sr = group(g, SQUAT_AT[0], 0, SQUAT_AT[2]);
  for (const [sx, sz] of [[-0.6, -0.45], [0.6, -0.45], [-0.6, 0.45], [0.6, 0.45]]) rb(0.07, 2.2, 0.07, '#3f7bd9', sx, 0, sz, sr, 0.015);
  rb(1.27, 0.07, 0.07, '#3f7bd9', 0, 2.2, -0.45, sr, 0.015); rb(1.27, 0.07, 0.07, '#3f7bd9', 0, 2.2, 0.45, sr, 0.015);
  sr.rotation.y = -0.6;
  const guy = squatter(g);

  // ---- the whiteboard (your bench graph is drawn live: see drawBoard) ----
  const bcv = document.createElement('canvas'); bcv.width = 768; bcv.height = 558;
  const btex = new THREE.CanvasTexture(bcv); btex.colorSpace = THREE.NoColorSpace; btex.anisotropy = 8;
  const B = BOARD;
  rb(B.w + 0.08, B.h + 0.08, 0.04, '#b8bec7', B.x, B.y - B.h / 2 - 0.04, Z0 + 0.005, g, 0.015);
  const bm = new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.h), new THREE.MeshLambertMaterial({ map: btex }));
  bm.position.set(B.x, B.y, Z0 + 0.047); g.add(bm);
  rb(B.w * 0.6, 0.03, 0.07, '#b8bec7', B.x, B.y - B.h / 2 - 0.07, Z0 + 0.06, g, 0.01);   // pen tray
  // posters (made-up, no brands)
  const poster = (x, y, w, h, paint, wall = 'back') => {
    const tex = paintTex(256, Math.round(256 * h / w), (c, cw, ch) => { c.scale(cw / w, ch / h); paint(c, w, h); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex }));
    if (wall === 'back') { m.position.set(x, y, Z0 + 0.012); }
    if (wall === 'right') { m.position.set(X1 - 0.012, y, x); m.rotation.y = -PI / 2; }
    if (wall === 'left') { m.position.set(X0 + 0.012, y, x); m.rotation.y = PI / 2; }
    g.add(m); return m;
  };
  const words = (c, s, x, y, size, col, weight = 900) => { c.save(); c.fillStyle = col; c.font = `${weight} ${size}px Inter`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); c.restore(); };
  poster(-1.4, 1.75, 0.7, 0.95, (c, w, h) => { fill(c, '#1f232b', 0, 0, w, h); fill(c, '#f08a3c', 0.05, 0.05, w - 0.1, 0.02); words(c, 'NO', w / 2, 0.28, 0.2, '#ffffff'); words(c, 'DAYS', w / 2, 0.5, 0.2, '#ffffff'); words(c, 'OFF', w / 2, 0.72, 0.2, '#f08a3c'); });
  poster(-2.8, 1.7, 0.6, 0.8, (c, w, h) => { fill(c, '#f2c230', 0, 0, w, h); c.fillStyle = '#1f232b'; c.beginPath(); c.arc(w / 2, 0.3, 0.12, 0, 2 * PI); c.fill(); c.fillRect(w / 2 - 0.2, 0.44, 0.4, 0.05); words(c, 'LIFT', w / 2, 0.64, 0.12, '#1f232b'); });
  // LEG DAY sign over the squat rack (right wall, near the front)
  poster(3.7, 2.55, 1.0, 0.42, (c, w, h) => { fill(c, '#3f7bd9', 0, 0, w, h); words(c, 'LEG DAY', w / 2, h / 2 + 0.01, 0.22, '#ffffff'); }, 'right');
  poster(-2.9, 2.0, 0.7, 0.5, (c, w, h) => { fill(c, '#45a86b', 0, 0, w, h); words(c, 'DRINK', w / 2, 0.18, 0.12, '#ffffff'); words(c, 'WATER', w / 2, 0.34, 0.12, '#ffffff'); }, 'left');
  // a wall clock on the right wall
  const clk = group(g, X1 - 0.03, 2.65, -2.2); clk.rotation.y = -PI / 2;
  const cf = cy(0.2, 0.2, 0.04, '#ffffff', 0, 0, 0, clk, 20); cf.rotation.x = PI / 2;
  rb(0.015, 0.14, 0.01, '#1f232b', 0, 0, 0.045, clk, 0.004).rotation.z = 0.9; rb(0.015, 0.1, 0.01, '#1f232b', 0, 0, 0.048, clk, 0.004).rotation.z = -2.2;
  // water cooler by the front wall
  const wc = group(g, -3.3, 0, 4.55);
  rb(0.36, 1.0, 0.36, '#e9eef3', 0, 0, 0, wc, 0.04); cy(0.15, 0.15, 0.42, M('#8fd0ff', { transparent: true, opacity: 0.75 }), 0, 1.0, 0, wc, 12);
  // a bench against the right wall with a towel and a bottle
  rb(1.2, 0.42, 0.36, '#2b2f38', X1 - 0.3, 0, 0.6, g, 0.04).rotation.y = PI / 2;
  rb(0.4, 0.04, 0.3, '#f2c230', X1 - 0.3, 0.42, 0.4, g, 0.02);
  cy(0.035, 0.035, 0.2, '#45a86b', X1 - 0.3, 0.42, 0.9, g, 10);

  // ---- lights ----
  const L = {};
  L.hemi = new THREE.HemisphereLight('#fff4e0', '#4a4f5a', 0.9); g.add(L.hemi);
  L.sun = new THREE.DirectionalLight('#fff1d6', 0); L.sun.position.set(1.5, 6, -9); L.sun.target.position.set(0, 0, 0.5); g.add(L.sun, L.sun.target);
  L.fill = new THREE.PointLight('#fff2dc', 0, 14, 1.2); L.fill.position.set(-1.5, 2.3, 2.5); g.add(L.fill);
  // the light behind you at the end, that throws your shadow on the front wall
  L.spot = new THREE.SpotLight('#fff0d0', 0, 16, 0.6, 0.35, 0.6);
  L.spot.position.set(PAYOFF.cam[0] + 0.15, 0.55, PAYOFF.cam[2] - 4.9); L.spot.target.position.set(PAYOFF.cam[0], 1.3, Z1); g.add(L.spot, L.spot.target);

  const me = meBody(g);
  // your chest in a T-shirt while lying on the bench (scaled with your arms)
  const lying = group(g, 0, BENCH.top, 0.05);
  rb(0.44, 0.16, 0.5, '#5c8ecb', 0, 0, 0.3, lying, 0.07);
  for (const s of [-1, 1]) rb(0.18, 0.05, 0.2, '#5c8ecb', s * 0.1, 0.13, 0.17, lying, 0.05);
  rb(0.36, 0.17, 0.3, '#2f3545', 0, -0.02, 0.62, lying, 0.06);
  return { g, L, guy, me, lying, board: { cv: bcv, tex: btex }, X0, X1, Z0, Z1, H };
}

export function buildFlat(scene) {
  const root = group(scene);
  const bed = bedroom(root), gy = gym(root);
  root.traverse((o) => { if (o.isMesh && !(o.material && o.material.isMeshBasicMaterial)) { o.castShadow = true; o.receiveShadow = true; } });
  gy.me.head.castShadow = true;
  bed.lamp.bulb.castShadow = false;
  for (const l of [bed.L.moon, gy.L.sun]) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; Object.assign(l.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 22 }); }
  const sp = gy.L.spot; sp.castShadow = true; sp.shadow.mapSize.set(2048, 2048); sp.shadow.bias = -0.0005; sp.shadow.normalBias = 0.02; sp.shadow.radius = 3; sp.shadow.camera.near = 0.3; sp.shadow.camera.far = 12;
  return { root, bed, gym: gy };
}
