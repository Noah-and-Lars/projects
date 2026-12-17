// The house at night: your bedroom upstairs, and a second set with the staircase coming down into the kitchen.
// Each set is its own group far from the other; only the set in use is shown (with its own lights).
// Soft bevelled blocks, flat colours, real shadows. Also the microwave, the plate of pizza, the pizza box and the parent.
// (Built on pov-noise-downstairs: same house, now with an upstairs hallway at the top of the stairs.)
import * as THREE from 'three';
import { M, GLOW, rb, bx, cy, ball, group, paintTex, panel, textured } from './geo.js';

const PI = Math.PI;
export const ROOM_AT = { bed: [0, 0, 0], house: [30, 0, 0] };

// ---------- walls, floor, ceiling as painted planes facing into the room ----------
const PXM = 200;                            // texture pixels per metre
function wallPlane(g, which, X0, X1, Z0, Z1, H, paint, y0 = 0) {
  const len = which === 'back' || which === 'front' ? X1 - X0 : Z1 - Z0;
  const tex = paintTex(Math.round(len * PXM), Math.round(H * PXM), (c) => { c.scale(PXM, PXM); paint(c, len, H); });
  const m = panel(len, H, tex, g, { alpha: true });
  if (which === 'back') { m.position.set((X0 + X1) / 2, y0 + H / 2, Z0); }
  if (which === 'front') { m.position.set((X0 + X1) / 2, y0 + H / 2, Z1); m.rotation.y = PI; }
  if (which === 'left') { m.position.set(X0, y0 + H / 2, (Z0 + Z1) / 2); m.rotation.y = PI / 2; }
  if (which === 'right') { m.position.set(X1, y0 + H / 2, (Z0 + Z1) / 2); m.rotation.y = -PI / 2; }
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
// a night sky with a moon and the houses across the road (a few lit windows)
const nightSky = (moonX = 0.6) => (c, w, h) => {
  const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0e1838'); gr.addColorStop(1, '#2b3a6b'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff6d8'; for (let i = 0; i < 70; i++) { const x = (i * 0.731) % 1 * w, y = (i * 0.413) % 1 * h * 0.7; c.fillRect(x, y, 0.025, 0.025); }
  c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(w * moonX, h * 0.25, 0.35, 0, 2 * PI); c.fill();
  c.fillStyle = '#16204a'; c.beginPath(); c.arc(w * moonX + 0.15, h * 0.25 - 0.08, 0.3, 0, 2 * PI); c.fill();
  c.fillStyle = '#1a2246'; for (let i = 0; i < 9; i++) { const bw = 0.6 + (i % 3) * 0.3, bh = 1.2 + ((i * 5) % 4) * 0.5; c.fillRect(i * 1.0, h - bh, bw, bh); }
  c.fillStyle = '#ffd36b'; for (let i = 0; i < 9; i++) for (let k = 0; k < 3; k++) if ((i + k * 3) % 7 === 1) c.fillRect(i * 1.0 + 0.15 + k * 0.17, h - 0.9 - k * 0.3, 0.08, 0.1);
};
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
// a door leaf on a hinge group: the leaf runs from the hinge along local -x (width w), front face +z
function doorLeaf(parent, w, h, col, knobSide = 1) {
  const hinge = group(parent);
  const leaf = group(hinge);
  rb(w, h, 0.045, col, -w / 2, 0, 0, leaf, 0.015);
  for (const s of [-1, 1]) { rb(w - 0.22, 0.7, 0.012, M('#e9e2d6'), -w / 2, s > 0 ? 1.15 : 0.25, s * 0.026, leaf, 0.006); }
  for (const s of [-1, 1]) { ball(0.03, '#c9a26b', -w + 0.08, 1.0, s * 0.045, leaf, 0); }
  void knobSide;
  return hinge;
}

// ================= BEDROOM (upstairs, at night) =================
function bedroom(root) {
  const g = group(root, ...ROOM_AT.bed);
  const X0 = -2.1, X1 = 2.1, Z0 = -2.3, Z1 = 2.3, H = 2.6;
  const WIN = { z0: -1.25, z1: 0.15, y0: 0.95, y1: 2.05 };
  const DOOR = { x0: 0.675, x1: 1.525, h: 2.05 };
  const wallCol = '#b9cde0', wallLo = '#a9bfd6';
  const paintWall = (c, w, h) => { fill(c, wallCol, 0, 0, w, h); fill(c, wallLo, 0, h - 0.1, w, 0.1); fill(c, '#f4efe6', 0, h - 0.12, w, 0.025); };
  wallPlane(g, 'back', X0, X1, Z0, Z1, H, paintWall);
  // the front wall has the door hole (the plane is turned round, so its x runs from X1 to X0)
  wallPlane(g, 'front', X0, X1, Z0, Z1, H, (c, w, h) => { paintWall(c, w, h); c.clearRect(X1 - DOOR.x1, h - DOOR.h, DOOR.x1 - DOOR.x0, DOOR.h); });
  wallPlane(g, 'right', X0, X1, Z0, Z1, H, paintWall);
  wallPlane(g, 'left', X0, X1, Z0, Z1, H, (c, w, h) => { paintWall(c, w, h); c.clearRect(Z1 - WIN.z1, h - WIN.y1, WIN.z1 - WIN.z0, WIN.y1 - WIN.y0); });
  floorPlane(g, X0, X1, Z0, Z1, (c, w, d) => planks(c, w, d, '#c9905f', '#c08655', '#9c6a43'));
  floorPlane(g, X0, X1, Z0, Z1, (c, w, d) => fill(c, '#f3ede4', 0, 0, w, d), H, true);
  // door frame and the door itself (hinged on its left edge seen from the room, opens into the room)
  const df = group(g, 0, 0, Z1);
  rb(0.07, DOOR.h + 0.07, 0.14, '#f4efe6', DOOR.x0 - 0.035, 0, 0, df, 0.01); rb(0.07, DOOR.h + 0.07, 0.14, '#f4efe6', DOOR.x1 + 0.035, 0, 0, df, 0.01);
  rb(DOOR.x1 - DOOR.x0 + 0.14, 0.07, 0.14, '#f4efe6', (DOOR.x0 + DOOR.x1) / 2, DOOR.h, 0, df, 0.01);
  const door = doorLeaf(g, DOOR.x1 - DOOR.x0 - 0.01, DOOR.h - 0.01, '#f4efe6');
  door.position.set(DOOR.x0 + 0.005, 0.005, Z1 - 0.03); door.rotation.y = PI;       // closed: the leaf runs from x0 to x1; PI + angle opens it into the room
  // the dark landing outside the door
  const hall = group(g, 0, 0, Z1);
  floorPlane(hall, DOOR.x0 - 0.8, DOOR.x1 + 0.8, 0.07, 1.6, (c, w, d) => planks(c, w, d, '#8a5f3e', '#80583a', '#5e4029'), 0.002);
  wallPlane(hall, 'front', DOOR.x0 - 0.8, DOOR.x1 + 0.8, 0.07, 1.6, H, (c, w, h) => { fill(c, '#7c8a9c', 0, 0, w, h); });
  wallPlane(hall, 'left', DOOR.x0 - 0.8, DOOR.x1 + 0.8, 0.07, 1.6, H, (c, w, h) => fill(c, '#7c8a9c', 0, 0, w, h));
  wallPlane(hall, 'right', DOOR.x0 - 0.8, DOOR.x1 + 0.8, 0.07, 1.6, H, (c, w, h) => fill(c, '#7c8a9c', 0, 0, w, h));
  floorPlane(hall, DOOR.x0 - 0.8, DOOR.x1 + 0.8, 0.07, 1.6, (c, w, d) => fill(c, '#d8d2c8', 0, 0, w, d), H, true);
  // window on the left wall, curtains, the night outside
  const wf = windowFrame(g, WIN.z1 - WIN.z0, WIN.y1 - WIN.y0, '#f4efe6', '#f4efe6');
  wf.position.set(X0, (WIN.y0 + WIN.y1) / 2, (WIN.z0 + WIN.z1) / 2); wf.rotation.y = PI / 2;
  for (const s of [-1, 1]) {
    const cg = group(g, X0 + 0.1, 0.55, (WIN.z0 + WIN.z1) / 2 + s * 0.95);
    for (let i = 0; i < 4; i++) rb(0.08, 1.75, 0.13, i % 2 ? '#e88d7a' : '#f09c86', i * 0.004, 0, (i - 1.5) * 0.11, cg, 0.03);
  }
  rb(0.05, 0.05, 2.4, '#8d6a50', X0 + 0.1, 2.32, (WIN.z0 + WIN.z1) / 2, g, 0.02);
  const night = backdrop(g, 9, 6, nightSky());
  night.position.set(X0 - 3, 1.2, -0.5); night.rotation.y = PI / 2;
  // bed
  const bed = group(g, -0.5, 0, -1.23);
  rb(1.68, 0.3, 2.12, '#c48452', 0, 0.06, 0, bed, 0.04);
  for (const [sx, sz] of [[-0.78, -0.98], [0.78, -0.98], [-0.78, 0.98], [0.78, 0.98]]) rb(0.08, 0.08, 0.08, '#a86d42', sx, 0, sz, bed, 0.01);
  rb(1.58, 0.22, 2.02, '#f6f1e8', 0, 0.34, 0, bed, 0.05);                          // mattress
  const duvet = group(bed);
  rb(1.66, 0.13, 1.5, '#7fb5a8', 0, 0.5, 0.31, duvet, 0.05);                        // duvet
  rb(1.68, 0.15, 0.26, '#a5d1c4', 0, 0.5, -0.4, duvet, 0.06);                       // folded top of the duvet
  // your legs under the duvet: a long soft bump and two feet at the end
  const legsBump = group(bed);
  rb(0.5, 0.12, 1.25, '#7fb5a8', -0.1, 0.56, 0.2, legsBump, 0.06);
  for (const fx of [-0.2, 0.0]) rb(0.15, 0.16, 0.16, '#7fb5a8', fx, 0.56, 0.86, legsBump, 0.07);
  for (const px of [-0.38, 0.38]) { const p = rb(0.66, 0.16, 0.42, '#fbf7ee', px, 0.55, -0.74, bed, 0.07); p.rotation.y = px * 0.08; }
  rb(1.76, 1.08, 0.1, '#a96b40', 0, 0.06, -1.07, bed, 0.04);                     // headboard
  rb(1.6, 0.18, 0.12, '#bd7c4c', 0, 0.98, -1.06, bed, 0.04);
  // bedside table with the lamp (off) and a glass
  const tbl = group(g, 0.72, 0, -1.98);
  rb(0.52, 0.5, 0.46, '#e2a86f', 0, 0, 0, tbl, 0.03);
  rb(0.44, 0.17, 0.02, '#eebb88', 0, 0.27, 0.235, tbl, 0.01); rb(0.44, 0.17, 0.02, '#eebb88', 0, 0.06, 0.235, tbl, 0.01);
  ball(0.018, '#8d5a35', 0, 0.355, 0.25, tbl, 0); ball(0.018, '#8d5a35', 0, 0.145, 0.25, tbl, 0);
  cy(0.035, 0.03, 0.11, M('#cfe8f0', { transparent: true, opacity: 0.6 }), -0.15, 0.5, 0.12, tbl, 10);
  books(tbl, 0.05, 0.5, 0.13, 3, 0.2).rotation.z = PI / 2;
  const lampG = group(tbl, 0.1, 0.5, -0.06);
  cy(0.11, 0.12, 0.04, '#d9654a', 0, 0, 0, lampG, 12); rb(0.035, 0.36, 0.035, '#f07c5c', 0, 0.04, 0, lampG, 0.012);
  cy(0.09, 0.15, 0.2, '#f6d9b8', 0, 0.36, 0, lampG, 12);
  // wardrobe
  const wd = group(g, X1 - 0.31, 0, 0.9);
  rb(0.6, 2.05, 1.4, '#e3d3bb', 0, 0, 0, wd, 0.03);
  for (const s of [-1, 1]) { rb(0.025, 1.92, 0.66, '#eee2cf', -0.31, 0.07, s * 0.345, wd, 0.01); rb(0.03, 0.22, 0.03, '#a58a6a', -0.335, 0.95, s * 0.06, wd, 0.01); }
  // chest of drawers by the door (the tennis racket lies on top)
  const ch = group(g, 0.0, 0, Z1 - 0.21);
  rb(0.7, 0.78, 0.4, '#f2b134', 0, 0, 0, ch, 0.03);
  for (let i = 0; i < 3; i++) { rb(0.62, 0.21, 0.02, '#f6c25a', 0, 0.06 + i * 0.235, -0.205, ch, 0.01); rb(0.12, 0.025, 0.025, '#a86d42', 0, 0.16 + i * 0.235, -0.22, ch, 0.008); }
  // a small night light in the socket by the drawers (warm), a poster, the rug, a shelf, plant, slippers
  const nl = group(g, -0.55, 0.32, Z1 - 0.02);
  rb(0.07, 0.09, 0.03, '#f4efe6', 0, 0, 0, nl, 0.01); ball(0.035, GLOW('#ffb86b'), 0, 0.05, -0.03, nl, 1);
  rb(1.9, 0.015, 1.3, '#efa27f', -0.4, 0.004, 0.75, g, 0.007);
  rb(1.6, 0.008, 1.0, '#f6c3a2', -0.4, 0.019, 0.75, g, 0.004);
  const a1 = art(g, 0.5, 0.38, (c, w, h) => { fill(c, '#fde6c4', 0, 0, w, h); c.fillStyle = '#f4a259'; c.beginPath(); c.arc(w * 0.65, h * 0.38, 0.07, 0, 2 * PI); c.fill(); c.fillStyle = '#5b8e7d'; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.35, h * 0.35); c.lineTo(w * 0.7, h); c.fill(); c.fillStyle = '#7fb5a8'; c.beginPath(); c.moveTo(w * 0.3, h); c.lineTo(w * 0.7, h * 0.5); c.lineTo(w, h); c.fill(); }, '#f4efe6');
  a1.position.set(-0.85, 1.42, Z0 + 0.002);
  const poster = art(g, 0.42, 0.56, (c, w, h) => { fill(c, '#2f3545', 0, 0, w, h); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(w / 2, h * 0.4, 0.1, 0, 2 * PI); c.fill(); c.fillStyle = '#e56b6f'; c.fillRect(w * 0.15, h * 0.7, w * 0.7, 0.04); c.fillStyle = '#7cc6a4'; c.fillRect(w * 0.25, h * 0.8, w * 0.5, 0.03); }, '#f4efe6');
  poster.position.set(-0.75, 1.25, Z1 - 0.002); poster.rotation.y = PI;
  const sh = group(g, X1 - 0.13, 1.45, -1.2);
  rb(0.24, 0.035, 0.8, '#c48452', 0, 0, 0, sh, 0.01);
  books(sh, 0, 0.035, -0.2, 6, PI / 2);
  plant(sh, 0, 0.035, 0.2, 0.55, '#f2b134');
  plant(g, X0 + 0.35, 0, 1.75, 1.3, '#e07a5f');
  for (const s of [-1, 1]) rb(0.1, 0.05, 0.24, '#f2b134', 0.55 + s * 0.07, 0, -0.5, g, 0.025);
  // lights
  const L = {};
  L.hemi = new THREE.HemisphereLight('#9fb0e8', '#3e3550', 0.0); g.add(L.hemi);
  L.moon = new THREE.DirectionalLight('#8aa2f0', 0.0); L.moon.position.set(X0 - 3, 3.6, -1.4); L.moon.target.position.set(0, 0, -0.2); g.add(L.moon, L.moon.target);
  L.night = new THREE.PointLight('#ffb070', 0, 2.2, 1.6); L.night.position.set(-0.55, 0.45, Z1 - 0.25); g.add(L.night);
  return { g, door, night, L, X0, X1, Z0, Z1, H, DOOR, legsBump };
}

// ================= THE MICROWAVE =================
// Local frame: origin at the middle of the bottom, front face at z = +D/2, the door on the left (hinged at its left
// edge, swings out towards you), the control panel on the right: display, number keys, STOP (red) and START (green).
// The door glass is a dark tint with nothing reflected in it (strictly first person: no reflections of you).
export const MW = { W: 0.56, H: 0.33, D: 0.4, PW: 0.16 };
function keyMat(label, bgc, fg, w, h, glowK = 0.12) {
  const cvw = 128, cvh = Math.round(128 * h / w);
  const tex = paintTex(cvw, cvh, (c) => {
    c.fillStyle = bgc; c.fillRect(0, 0, cvw, cvh);
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${label.length > 1 ? Math.round(cvh * 0.42) : Math.round(cvh * 0.62)}px Inter`; c.fillText(label, cvw / 2, cvh / 2 + 2);
  });
  const side = M(bgc);
  return [side, side, side, side, new THREE.MeshLambertMaterial({ map: tex, emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: glowK }), side];
}
function microwave(parent) {
  const { W, H, D, PW } = MW;
  const g = group(parent);
  const BODY = '#eceae4', IN = '#e9dfc6', DARK = '#2b2f38';
  rb(W, 0.03, D, BODY, 0, 0, 0, g, 0.012);                                     // bottom
  rb(W, 0.03, D, BODY, 0, H - 0.03, 0, g, 0.012);                              // top
  rb(0.02, H, D, BODY, -W / 2 + 0.01, 0, 0, g, 0.008);                         // left side
  rb(W, H, 0.02, BODY, 0, 0, -D / 2 + 0.01, g, 0.008);                         // back
  bx(W - PW - 0.03, 0.004, D - 0.04, IN, -PW / 2 - 0.005, 0.03, 0, g);          // cavity floor (raised a little above the bottom block)
  for (const [x, z] of [[-W / 2 + 0.05, -D / 2 + 0.05], [W / 2 - 0.05, -D / 2 + 0.05], [-W / 2 + 0.05, D / 2 - 0.05], [W / 2 - 0.05, D / 2 - 0.05]]) cy(0.015, 0.015, 0.008, '#3d424c', x, -0.006, z, g, 8);
  // control panel
  const px = W / 2 - PW / 2;
  rb(PW, H, D, DARK, px, 0, 0, g, 0.012);
  // the display (its picture is drawn every frame by the stage)
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 100;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8;
  const disp = bx(0.13, 0.052, 0.006, new THREE.MeshBasicMaterial({ map: tex }), px, H - 0.088, D / 2, g);
  // keys: 3 x 4 number pad (0 in the middle of the last row), then STOP and START
  const keys = {};
  const kw = 0.034, kh = 0.022;
  const rows = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['', '0', '']];
  rows.forEach((r, j) => r.forEach((lab, i) => {
    if (!lab) return;
    const m = new THREE.Mesh(new THREE.BoxGeometry(kw, kh, 0.01), keyMat(lab, '#454b57', '#f4f1e8', kw, kh));
    m.position.set(px + (i - 1) * 0.042, H - 0.135 - j * 0.03, D / 2 + 0.003); g.add(m);
    keys[lab] = keys[lab] ?? m; m.userData.z0 = m.position.z;
  }));
  for (const [lab, x, col] of [['STOP', -0.035, '#e8574b'], ['START', 0.035, '#4fb477']]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.042, 0.012), keyMat(lab, col, '#ffffff', 0.062, 0.042, 0.45));
    m.position.set(px + x, 0.052, D / 2 + 0.004); g.add(m); keys[lab] = m; m.userData.z0 = m.position.z;
  }
  // the door on its hinge
  const DW = W - PW;
  const hinge = group(g, -W / 2, 0, D / 2);
  const FR = '#3a3f48';
  const win = { x0: 0.035, x1: DW - 0.085, y0: 0.06, y1: H - 0.05 };
  rb(DW, win.y0, 0.03, FR, DW / 2, 0, 0.015, hinge, 0.006);
  rb(DW, H - win.y1, 0.03, FR, DW / 2, win.y1, 0.015, hinge, 0.006);
  rb(win.x0, win.y1 - win.y0, 0.03, FR, win.x0 / 2, win.y0, 0.015, hinge, 0.006);
  rb(DW - win.x1, win.y1 - win.y0, 0.03, FR, (win.x1 + DW) / 2, win.y0, 0.015, hinge, 0.006);
  const glass = bx(win.x1 - win.x0 + 0.004, win.y1 - win.y0 + 0.004, 0.006, M('#141820', { transparent: true, opacity: 0.55, depthWrite: false }), (win.x0 + win.x1) / 2, win.y0 - 0.002, 0.015, hinge);
  glass.userData.noShadow = true; glass.renderOrder = 2;
  rb(0.022, 0.2, 0.026, '#c9ced6', DW - 0.04, 0.065, 0.043, hinge, 0.008);         // the handle
  const HANDLE = V3(DW - 0.04, 0.165, 0.056);                                       // grip point (hinge frame)
  // the turntable (glass disc) in the cavity
  const tt = group(g, -PW / 2 - 0.005, 0.034, 0.0);
  cy(0.15, 0.15, 0.007, M('#d6eef2', { transparent: true, opacity: 0.8 }), 0, 0, 0, tt, 24);
  // the light inside (on when the door is open or while it runs) and a faint green glow from the display
  const light = new THREE.PointLight('#ffd890', 0, 2.2, 1.6); light.position.set(-PW / 2, H - 0.07, 0.02); g.add(light);
  const glow = new THREE.PointLight('#8dffc0', 0, 0.45, 2); glow.position.set(px, H - 0.06, D / 2 + 0.06); g.add(glow);
  // the shell and the door frame block the inside light (it only comes out through the open door or the glass)
  for (const m of [...Object.values(keys), disp, glass]) m.userData.noShadow = true;
  tt.traverse((o) => { o.userData.noShadow = true; });
  light.castShadow = true; light.shadow.mapSize.set(512, 512); light.shadow.bias = -0.002; light.shadow.normalBias = 0.01; light.shadow.camera.near = 0.01; light.shadow.camera.far = 2.5;
  return { g, hinge, keys, disp: { cv, tex, mesh: disp }, tt, light, glow, HANDLE, DW };
}
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ================= THE PLATE OF PIZZA =================
// A white plate with two slices of pizza (local y up, plate centre at the origin, top surface at y = 0.016)
function slice(parent, x, z, ry) {
  const s = group(parent, x, 0.017, z); s.rotation.y = ry;
  const sh = new THREE.Shape(); sh.moveTo(-0.045, 0); sh.lineTo(0.045, 0); sh.lineTo(0, 0.1); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: false });
  const m = new THREE.Mesh(geo, M('#ffcf4a')); m.rotation.x = -PI / 2; s.add(m);
  for (const [px, d] of [[-0.012, 0.03], [0.014, 0.05], [0.0, 0.075]]) { const p = cy(0.011, 0.011, 0.004, '#d9443a', px, d, 0.008, m, 10); p.rotation.x = PI / 2; }
  rb(0.1, 0.02, 0.022, '#d99a4e', 0, -0.002, 0.004, s, 0.008);                     // crust
  return s;
}
export function buildPlate(parent) {
  const g = group(parent);
  cy(0.11, 0.08, 0.012, '#ffffff', 0, 0, 0, g, 24);
  cy(0.112, 0.112, 0.004, '#f2f4f6', 0, 0.012, 0, g, 24);
  slice(g, -0.03, 0.035, PI * 0.85);
  slice(g, 0.035, 0.0, -PI * 0.55);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.userData.noShadow = true; } });
  return { g };
}

// ================= THE PARENT (only the slippers and legs ever show, at the top of the stairs) =================
// Plain blocky person in a dressing gown and fluffy slippers, facing local -z. Plain blocky face (series rule).
function buildParent(parent) {
  const g = group(parent);
  const SKIN = '#e9b48f', GOWN = '#8a3b52', GOWNd = '#73314a', PJ = '#7f9cc4', SLIP = '#f6a9c0';
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = group(g, s * 0.1, 0.86, 0);
    rb(0.13, 0.84, 0.14, PJ, 0, -0.84, 0, hip, 0.04);
    for (let i = 0; i < 4; i++) rb(0.132, 0.03, 0.142, '#6c88b0', 0, -0.75 + i * 0.18, 0, hip, 0.01);
    rb(0.15, 0.08, 0.27, SLIP, 0, -0.86, -0.05, hip, 0.035);                        // fluffy slipper
    ball(0.035, '#fff1f6', 0, -0.79, -0.15, hip, 1);                                 // pom-pom
    legs.push(hip);
  }
  rb(0.46, 0.75, 0.28, GOWN, 0, 0.55, 0, g, 0.06);                                  // gown
  rb(0.48, 0.06, 0.3, GOWNd, 0, 0.92, 0, g, 0.02);                                  // belt
  rb(0.5, 0.42, 0.3, GOWN, 0, 1.18, 0, g, 0.06);                                    // chest
  for (const s of [-1, 1]) { const a = group(g, s * 0.3, 1.55, 0); a.rotation.z = s * 0.08; rb(0.12, 0.6, 0.13, GOWN, 0, -0.6, 0, a, 0.04); rb(0.1, 0.1, 0.1, SKIN, 0, -0.69, 0, a, 0.03); }
  const head = group(g, 0, 1.6, 0);
  rb(0.3, 0.3, 0.28, SKIN, 0, 0, 0, head, 0.04);
  rb(0.32, 0.09, 0.3, '#6b5546', 0, 0.25, 0.01, head, 0.03);                        // hair
  for (const s of [-1, 1]) { rb(0.045, 0.045, 0.02, '#2d2a32', s * 0.065, 0.15, -0.145, head, 0.008); rb(0.07, 0.018, 0.02, '#6b5546', s * 0.065, 0.2, -0.145, head, 0.006); }
  rb(0.1, 0.016, 0.02, '#9a5a4a', 0, 0.07, -0.145, head, 0.006);                    // mouth line
  rb(0.04, 0.05, 0.04, '#dfa47f', 0, 0.1, -0.15, head, 0.012);                      // small cube nose
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, legs };
}
// an open pizza box with three slices gone
function pizzaBox(parent) {
  const g = group(parent);
  const CB = '#d8b27e', CBd = '#c49a64';
  rb(0.38, 0.035, 0.38, CB, 0, 0, 0, g, 0.006);
  const lid = group(g, 0, 0.035, -0.19); lid.rotation.x = -1.75;          // standing up at the back, tipped a little back
  rb(0.38, 0.012, 0.38, CBd, 0, 0, 0.19, lid, 0.004);
  const lidTex = paintTex(256, 256, (c) => { c.fillStyle = '#c49a64'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#a8403a'; c.lineWidth = 10; c.beginPath(); c.arc(128, 120, 64, 0, 2 * PI); c.stroke(); c.fillStyle = '#a8403a'; c.font = '800 34px Inter'; c.textAlign = 'center'; c.fillText('PIZZA', 128, 132); });
  const lt = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshLambertMaterial({ map: lidTex }));
  lt.rotation.x = PI / 2; lt.position.set(0, -0.007, 0.19); lid.add(lt);
  // the pizza: 3 of 8 slices left (two are on your plate)
  const pTex = paintTex(256, 256, (c) => {
    c.fillStyle = '#d99a4e'; c.beginPath(); c.arc(128, 128, 128, 0, 2 * PI); c.fill();
    c.fillStyle = '#ffcf4a'; c.beginPath(); c.arc(128, 128, 108, 0, 2 * PI); c.fill();
    c.fillStyle = '#ffe27a'; for (let i = 0; i < 30; i++) { c.beginPath(); c.arc(128 + Math.cos(i * 2.4) * (i * 3.3), 128 + Math.sin(i * 2.4) * (i * 3.3), 9, 0, 2 * PI); c.fill(); }
    c.fillStyle = '#d9443a'; for (let i = 0; i < 14; i++) { const a = i * 2.39996, r = 25 + (i % 4) * 20; c.beginPath(); c.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 12, 0, 2 * PI); c.fill(); }
  });
  const pz = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.018, 32, 1, false, 0, PI * 2 * 3 / 8), [new THREE.MeshLambertMaterial({ color: '#d99a4e' }), new THREE.MeshLambertMaterial({ map: pTex }), new THREE.MeshLambertMaterial({ color: '#d99a4e' })]);
  pz.position.set(0, 0.045, 0.0); pz.rotation.y = 1.2; g.add(pz);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ================= HOUSE: the stairs coming down into the kitchen =================
// Kitchen: x -1.7..2, z -1.8..1.8, ceiling 2.5. Its front wall (z = 1.8) has an opening to the stairs.
// Stairwell: x -0.5..0.5, from the kitchen opening back to z = 9.6; 12 steps up to the upstairs hallway at y = 2.6
// (the hallway runs from the top step at z = 5.8 to z = 9.6: your door is behind you, the parents' door on the left).
export const STAIR = { rise: 2.6 / 12, tread: 0.25, z0: 2.8, top: 2.6, landing: [5.8, 9.6], half: 0.5 };
export const PARENT_DOOR = { z0: 7.25, z1: 8.05 };
function house(root) {
  const g = group(root, ...ROOM_AT.house);
  const X0 = -1.7, X1 = 2, Z0 = -1.8, Z1 = 1.8, H = 2.5;
  const WIN = { x0: -1.35, x1: -0.55, y0: 1.2, y1: 2.0 };
  const ARCH = { x0: -0.5, x1: 0.5, h: 2.1 };
  const wall = '#f6e7c8';
  wallPlane(g, 'back', X0, X1, Z0, Z1, H, (c, w, h) => {
    fill(c, wall, 0, 0, w, h);
    tiles(c, 0, h - 1.5, 2.95, 0.56, 0.14, '#a8dcc6', '#b6e3cf', '#f4f8f3');
    c.clearRect(WIN.x0 - X0, h - WIN.y1, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);
  });
  wallPlane(g, 'front', X0, X1, Z0, Z1, H, (c, w, h) => { fill(c, wall, 0, 0, w, h); fill(c, '#f9efd9', 0, h - 0.12, w, 0.12); c.clearRect(X1 - ARCH.x1, h - ARCH.h, ARCH.x1 - ARCH.x0, ARCH.h); });
  for (const side of ['left', 'right']) wallPlane(g, side, X0, X1, Z0, Z1, H, (c, w, h) => { fill(c, wall, 0, 0, w, h); fill(c, '#f9efd9', 0, h - 0.12, w, 0.12); });
  floorPlane(g, X0, X1, Z0, Z1, (c, w, d) => tiles(c, 0, 0, w, d, 0.3, '#f3e6d0', '#e9a98b', '#d9c7ab', 0.004));
  floorPlane(g, X0, X1, Z0, Z1, (c, w, d) => fill(c, '#fbf5ea', 0, 0, w, d), H, true);
  // skirting boards (keep the walls from looking pasted on)
  rb(0.02, 0.08, Z1 - Z0, '#f9efd9', X0 + 0.01, 0, 0, g, 0.005);
  const wf = windowFrame(g, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0, '#ffffff', '#ffffff');
  wf.position.set((WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, Z0);
  const sky = backdrop(g, 10, 6, nightSky(0.4));
  sky.position.set(-1.0, 1.3, Z0 - 3.5);
  // base cupboards and worktop along the back wall (they stop before the fridge in the corner)
  const CAB = '#86b3d9', CABd = '#6f9cc4', CX1 = 1.28;
  const cw = CX1 - X0;
  rb(cw, 0.84, 0.58, CABd, X0 + cw / 2, 0.06, Z0 + 0.3, g, 0.02);
  bx(cw - 0.05, 0.06, 0.5, '#5a7fa3', X0 + cw / 2, 0, Z0 + 0.27, g);
  for (let i = 0; i < 6; i++) { const x = X0 + 0.25 + i * 0.49; if (x > CX1 - 0.2) continue; rb(0.465, 0.76, 0.025, CAB, x, 0.1, Z0 + 0.6, g, 0.012); rb(0.12, 0.025, 0.03, '#f4efe6', x, 0.78, Z0 + 0.625, g, 0.008); }
  const TOP = 0.94;
  rb(cw + 0.04, 0.05, 0.64, '#f6efe4', X0 + cw / 2, 0.89, Z0 + 0.32, g, 0.01);
  const sink = group(g, (WIN.x0 + WIN.x1) / 2, TOP, Z0 + 0.3);
  rb(0.6, 0.015, 0.42, '#c3ccd3', 0, 0, 0, sink, 0.004);
  rb(0.6, 0.04, 0.04, '#dbe2e7', 0, 0, -0.19, sink, 0.01); rb(0.6, 0.04, 0.04, '#dbe2e7', 0, 0, 0.19, sink, 0.01);
  rb(0.04, 0.04, 0.42, '#dbe2e7', -0.28, 0, 0, sink, 0.01); rb(0.04, 0.04, 0.42, '#dbe2e7', 0.28, 0, 0, sink, 0.01);
  cy(0.018, 0.022, 0.25, '#cfd6dc', 0, 0, -0.26, sink, 8); rb(0.03, 0.03, 0.17, '#cfd6dc', 0, 0.23, -0.19, sink, 0.012);
  // upper cupboards
  for (let i = 0; i < 3; i++) { const x = -0.2 + i * 0.47; rb(0.46, 0.7, 0.34, CABd, x, 1.5, Z0 + 0.17, g, 0.02); rb(0.43, 0.66, 0.02, CAB, x, 1.52, Z0 + 0.35, g, 0.01); rb(0.025, 0.11, 0.03, '#f4efe6', x + (i === 1 ? -0.17 : 0.17), 1.55, Z0 + 0.37, g, 0.008); }
  // kettle, toaster, fruit bowl, a plant on the sill
  const kt = group(g, -0.47, TOP, Z0 + 0.25);
  cy(0.075, 0.095, 0.2, '#f07c5c', 0, 0, 0, kt, 10); cy(0.04, 0.075, 0.04, '#f07c5c', 0, 0.2, 0, kt, 10); ball(0.02, '#3d424c', 0, 0.245, 0, kt, 0);
  rb(0.03, 0.14, 0.04, '#3d424c', -0.1, 0.06, 0, kt, 0.01); const sp = cy(0.012, 0.025, 0.09, '#f07c5c', 0.1, 0.1, 0, kt, 6); sp.rotation.z = -0.9;
  const tst = group(g, -0.17, TOP, Z0 + 0.22);
  rb(0.24, 0.17, 0.14, '#cfd6dc', 0, 0, 0, tst, 0.03); rb(0.17, 0.01, 0.03, '#3d424c', 0, 0.17, -0.03, tst, 0.004); rb(0.17, 0.01, 0.03, '#3d424c', 0, 0.17, 0.03, tst, 0.004);
  const bowl = group(g, X0 + 0.3, TOP, Z0 + 0.4);
  cy(0.14, 0.08, 0.07, '#f4efe6', 0, 0, 0, bowl, 12);
  for (const [x, z, c] of [[-0.05, 0, '#f6a23c'], [0.05, 0.02, '#f6a23c'], [0, -0.05, '#e8574b'], [0.01, 0.05, '#a6cf5a']]) ball(0.045, c, x, 0.09, z, bowl, 1);
  plant(g, WIN.x0 + 0.15, WIN.y0 - 0.02, Z0 + 0.12, 0.6, '#86b3d9');
  // the pendant lamp over the middle of the kitchen (it flickers)
  const pend = group(g, 0.0, H, -0.25);
  cy(0.006, 0.006, 0.5, '#3d424c', 0, -0.5, 0, pend, 6);
  const shade = cy(0.05, 0.17, 0.14, M('#ffd36b', { side: THREE.DoubleSide }), 0, -0.64, 0, pend, 14, true);
  const bulb = ball(0.045, M('#d8d0bc'), 0, -0.62, 0, pend, 1); void shade;
  pend.traverse((o) => { o.userData.noShadow = true; });
  // a calendar on the side wall
  const cal = art(g, 0.3, 0.42, (c, w, h) => { fill(c, '#ffffff', 0, 0, w, h); fill(c, '#e56b6f', 0, 0, w, 0.1); c.fillStyle = '#c9c2b4'; for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) c.fillRect(0.02 + i * 0.055, 0.14 + j * 0.065, 0.045, 0.05); }, '#f4efe6');
  cal.position.set(X1 - 0.002, 1.35, 0.8); cal.rotation.y = -PI / 2;
  rb(0.9, 0.012, 0.6, '#e9a98b', -0.95, 0.004, 0.95, g, 0.005);                 // a kitchen mat
  // ---- the fridge in the back-right corner, opening towards -x; its door is hinged at the front edge ----
  const F = { x0: 1.36, x1: 2.0, z0: -1.8, z1: -1.05, h: 1.92 };
  const fr = group(g);
  const FW = '#eef3f5', FI = '#d9e6ec';
  const fz = (F.z0 + F.z1) / 2, fd = F.z1 - F.z0, fx = (F.x0 + F.x1) / 2;
  rb(F.x1 - F.x0, F.h, 0.04, FW, fx, 0, F.z0 + 0.02, fr, 0.01); rb(F.x1 - F.x0, F.h, 0.04, FW, fx, 0, F.z1 - 0.02, fr, 0.01);   // sides
  rb(F.x1 - F.x0, 0.05, fd, FW, fx, F.h - 0.05, fz, fr, 0.01); rb(F.x1 - F.x0, 0.08, fd, FW, fx, 0, fz, fr, 0.01);              // top, bottom
  bx(0.03, F.h - 0.12, fd - 0.08, FI, F.x1 - 0.015, 0.08, fz, fr);                                                               // back
  rb(F.x1 - F.x0 - 0.04, 0.04, fd - 0.06, FW, fx, 1.38, fz, fr, 0.01);                                                           // freezer floor
  const glass = M('#d6eef2', { transparent: true, opacity: 0.7 });
  for (const y of [0.42, 0.78, 1.1]) rb(F.x1 - F.x0 - 0.1, 0.015, fd - 0.09, glass, fx + 0.02, y, fz, fr, 0.004);
  rb(0.5, 0.24, fd - 0.1, M('#d6eef2', { transparent: true, opacity: 0.6 }), fx + 0.03, 0.11, fz, fr, 0.02);   // salad drawer
  // contents (milk, a jar, eggs, greens, ketchup, cheese)
  rb(0.08, 0.2, 0.08, '#ffffff', fx + 0.05, 0.795, fz - 0.22, fr, 0.01); rb(0.081, 0.04, 0.081, '#4f8fd8', fx + 0.05, 0.955, fz - 0.22, fr, 0.008);
  cy(0.045, 0.045, 0.12, '#f2b134', fx + 0.1, 0.435, fz + 0.22, fr, 10); cy(0.047, 0.047, 0.03, '#e56b6f', fx + 0.1, 0.555, fz + 0.22, fr, 10);
  rb(0.1, 0.06, 0.24, '#d7c4a5', fx + 0.08, 0.435, fz - 0.15, fr, 0.01);
  for (let i = 0; i < 4; i++) ball(0.022, '#fff4df', fx + 0.08, 0.5, fz - 0.24 + i * 0.06, fr, 0);
  for (let i = 0; i < 3; i++) ball(0.05, '#5fa36a', fx + 0.05, 0.22, fz - 0.05 + i * 0.05, fr, 0);
  cy(0.04, 0.05, 0.13, '#e8574b', fx + 0.12, 1.115, fz + 0.18, fr, 8); rb(0.1, 0.07, 0.14, '#f6d26b', fx + 0.1, 1.115, fz - 0.12, fr, 0.02);
  fr.traverse((o) => { if (o.isMesh) { o.userData.noShadow = true; } });
  for (const k of [0, 1, 2, 3, 4]) fr.children[k].userData.noShadow = false;          // the box itself blocks the fridge light
  // freezer door (shut) on top, and the main door on its hinge
  rb(0.07, F.h - 1.42, fd, FW, F.x0 - 0.035, 1.42, fz, g, 0.02);
  rb(0.035, 0.03, 0.22, '#b9c2c9', F.x0 - 0.09, 1.5, F.z1 - 0.1, g, 0.01);
  const doorHinge = group(g, F.x0 - 0.035, 0.02, F.z1);
  const fdoor = group(doorHinge);
  rb(0.07, 1.38, fd, FW, 0, 0, -fd / 2, fdoor, 0.02);
  rb(0.035, 0.34, 0.03, '#b9c2c9', -0.06, 0.88, -fd + 0.08, fdoor, 0.01);
  for (const y of [0.35, 0.75, 1.1]) rb(0.09, 0.1, fd - 0.12, M('#d6eef2', { transparent: true, opacity: 0.75 }), 0.08, y, -fd / 2, fdoor, 0.01);
  cy(0.03, 0.035, 0.22, '#7cc6a4', 0.08, 0.37, -0.2, fdoor, 8); cy(0.03, 0.035, 0.2, '#f6a23c', 0.08, 0.37, -0.5, fdoor, 8); cy(0.025, 0.025, 0.12, '#e8574b', 0.08, 0.77, -0.35, fdoor, 8);
  for (const [z, y, c] of [[-0.6, 1.2, '#e56b6f'], [-0.25, 1.05, '#f2b134'], [-0.45, 0.6, '#5c8ecb']]) rb(0.012, 0.05, 0.05, c, -0.04, y, z, fdoor, 0.006);
  rb(0.005, 0.16, 0.14, '#fffbe6', -0.037, 0.85, -0.3, fdoor, 0.002);
  fdoor.traverse((o) => { if (o.isMesh) o.userData.noShadow = true; });
  fdoor.children[0].userData.noShadow = false;
  // the microwave on the worktop (under the upper cupboards), the open pizza box beside it, your plate
  const mw = microwave(g); mw.g.position.set(0.74, TOP + 0.008, Z0 + 0.235);
  const pizza = pizzaBox(g); pizza.position.set(0.2, TOP, -1.5); pizza.rotation.y = 0.1;
  const plate = buildPlate(g);
  // ---- the stairwell ----
  const S = STAIR;
  const st = group(g);
  const SW = '#d9c9e6', SWd = '#c8b5d8';
  const top = S.top + 2.4;
  const SWIN = { z0: 3.85, z1: 4.55, y0: 3.35, y1: 4.1 };              // a small window high on the left wall
  wallPlane(st, 'left', -S.half, S.half, Z1 + 0.12, S.landing[1], top, (c, w, h) => { fill(c, SW, 0, 0, w, h); c.clearRect(S.landing[1] - SWIN.z1, h - SWIN.y1, SWIN.z1 - SWIN.z0, SWIN.y1 - SWIN.y0); });
  const HWIN = { x0: -0.3, x1: 0.3, y0: 3.45, y1: 4.55 };              // the window at the end of the upstairs hallway (moonlight)
  wallPlane(st, 'right', -S.half, S.half, Z1 + 0.12, S.landing[1], top, (c, w, h) => fill(c, SW, 0, 0, w, h));
  // the stair side of the kitchen wall, with the opening
  wallPlane(st, 'back', -S.half, S.half, Z1 + 0.12, S.landing[1], top, (c, w, h) => { fill(c, SW, 0, 0, w, h); c.clearRect(0, h - ARCH.h, w, ARCH.h); });
  wallPlane(st, 'front', -S.half, S.half, Z1 + 0.12, S.landing[1], top, (c, w, h) => { fill(c, SW, 0, 0, w, h); c.clearRect(S.half - HWIN.x1, h - HWIN.y1, HWIN.x1 - HWIN.x0, HWIN.y1 - HWIN.y0); });
  rb(1.0, 0.012, 0.16, '#b07a4e', 0, 0, Z1 + 0.06, st, 0.004);                 // threshold strip under the opening
  floorPlane(st, -S.half, S.half, Z1, S.z0, (c, w, d) => planks(c, w, d, '#a8744c', '#a06d46', '#7c5233'), 0.0);
  floorPlane(st, -S.half, S.half, S.landing[0], S.landing[1], (c, w, d) => planks(c, w, d, '#a8744c', '#a06d46', '#7c5233'), S.top);
  floorPlane(st, -S.half, S.half, Z1 + 0.12, S.landing[1], (c, w, d) => fill(c, '#e9e2ef', 0, 0, w, d), top, true);
  // the thickness of the wall round the opening
  rb(0.06, ARCH.h, 0.16, '#f4efe6', ARCH.x0 + 0.03, 0, Z1 + 0.06, st, 0.01); rb(0.06, ARCH.h, 0.16, '#f4efe6', ARCH.x1 - 0.03, 0, Z1 + 0.06, st, 0.01);
  rb(ARCH.x1 - ARCH.x0, 0.06, 0.16, '#f4efe6', 0, ARCH.h - 0.06, Z1 + 0.06, st, 0.01);
  // steps: a block each, a wooden tread with a nose, and a red runner
  for (let i = 1; i <= 12; i++) {
    const y = i * S.rise, z0 = S.z0 + (i - 1) * S.tread, zc = z0 + S.tread / 2;
    rb(2 * S.half - 0.01, y, S.tread, '#efe6da', 0, 0, zc, st, 0.006);
    rb(2 * S.half - 0.01, 0.025, S.tread + 0.03, '#b07a4e', 0, y, zc - 0.015, st, 0.008);
    rb(0.56, 0.012, S.tread + 0.02, '#b8464a', 0, y + 0.025, zc - 0.012, st, 0.004);
    rb(0.56, S.rise - 0.03, 0.012, '#a83f43', 0, y - S.rise + 0.003, z0 - 0.007, st, 0.004);
  }
  // the handrail on the right, on brackets, following the slope
  const r0 = new THREE.Vector3(S.half - 0.06, 0.92, S.z0 - 0.1), r1 = new THREE.Vector3(S.half - 0.06, S.top + 0.92, S.landing[0] + 0.1);
  const rail = rb(0.05, 0.05, r0.distanceTo(r1), '#8d5a35', 0, 0, 0, st, 0.02);
  rail.geometry = rail.geometry.clone(); rail.geometry.translate(0, -0.025, -r0.distanceTo(r1) / 2);
  rail.position.copy(r0); rail.lookAt(r1); rail.rotateY(PI);
  for (let k = 0; k < 4; k++) { const p = r0.clone().lerp(r1, 0.12 + k * 0.26); rb(0.03, 0.05, 0.03, '#b9c2c9', p.x + 0.03, p.y - 0.06, p.z, st, 0.008); }
  // pictures stepping down the left wall, a window with the moon near the top
  const pics = [
    (c, w, h) => { fill(c, '#bfe3f0', 0, 0, w, h); c.fillStyle = '#5fa36a'; c.fillRect(0, h * 0.65, w, h * 0.35); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(w * 0.7, h * 0.3, 0.05, 0, 2 * PI); c.fill(); },
    (c, w, h) => { fill(c, '#fde6c4', 0, 0, w, h); c.fillStyle = '#f39a3c'; c.fillRect(w * 0.25, h * 0.45, w * 0.5, h * 0.3); c.beginPath(); c.moveTo(w * 0.28, h * 0.45); c.lineTo(w * 0.36, h * 0.3); c.lineTo(w * 0.44, h * 0.45); c.fill(); c.beginPath(); c.moveTo(w * 0.56, h * 0.45); c.lineTo(w * 0.64, h * 0.3); c.lineTo(w * 0.72, h * 0.45); c.fill(); c.fillStyle = '#2d2a32'; c.fillRect(w * 0.36, h * 0.53, 0.02, 0.02); c.fillRect(w * 0.6, h * 0.53, 0.02, 0.02); },
    (c, w, h) => { fill(c, '#e3d7f2', 0, 0, w, h); c.fillStyle = '#5c8ecb'; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.5, h * 0.3); c.lineTo(w, h); c.fill(); },
  ];
  pics.forEach((p, k) => { const a = art(st, 0.34, 0.28, p, '#f4efe6'); const z = S.z0 + 0.6 + k * 0.9; a.position.set(-S.half + 0.002, 1.45 + (z - S.z0) * S.rise / S.tread, z); a.rotation.y = PI / 2; });
  const swf = windowFrame(st, SWIN.z1 - SWIN.z0, SWIN.y1 - SWIN.y0, '#ffffff', '#ffffff'); swf.position.set(-S.half, (SWIN.y0 + SWIN.y1) / 2, (SWIN.z0 + SWIN.z1) / 2); swf.rotation.y = PI / 2;
  const ssky = backdrop(st, 6, 5, nightSky(0.5)); ssky.position.set(-S.half - 2.5, 3.6, 4.2); ssky.rotation.y = PI / 2;
  // ---- the upstairs hallway: window with the moon, the parents' door (left), the bathroom door (right), a runner ----
  const hwf = windowFrame(st, HWIN.x1 - HWIN.x0, HWIN.y1 - HWIN.y0, '#ffffff', '#ffffff'); hwf.position.set(0, (HWIN.y0 + HWIN.y1) / 2, S.landing[1]); hwf.rotation.y = PI;
  const hsky = backdrop(st, 7, 5, nightSky(0.45)); hsky.position.set(0, 4.2, S.landing[1] + 2.8); hsky.rotation.y = PI;
  const hallDoor = (z0, z1, side, col) => {
    const x = side * (S.half - 0.03), zc = (z0 + z1) / 2, w = z1 - z0;
    rb(0.045, 2.0, w, col, x, S.top, zc, st, 0.015);
    for (const s2 of [-1, 1]) rb(0.012, 0.66, w - 0.2, M('#e9e2d6'), x - side * 0.026, S.top + (s2 > 0 ? 1.18 : 0.3), zc, st, 0.005);
    ball(0.032, '#c9a26b', x - side * 0.04, S.top + 1.0, side > 0 ? z0 + 0.09 : z1 - 0.09, st, 0);
    rb(0.05, 2.06, 0.06, '#f4efe6', side * (S.half - 0.02), S.top, z0 - 0.03, st, 0.01); rb(0.05, 2.06, 0.06, '#f4efe6', side * (S.half - 0.02), S.top, z1 + 0.03, st, 0.01);
    rb(0.05, 0.06, w + 0.12, '#f4efe6', side * (S.half - 0.02), S.top + 2.0, zc, st, 0.01);
  };
  hallDoor(PARENT_DOOR.z0, PARENT_DOOR.z1, -1, '#f4efe6');
  hallDoor(6.25, 6.95, 1, '#f4efe6');
  rb(0.52, 0.012, 3.3, '#b8464a', 0, S.top + 0.004, 7.85, st, 0.005);            // hallway runner
  rb(0.44, 0.006, 3.2, '#c95a5c', 0, S.top + 0.016, 7.85, st, 0.003);
  const hp = art(st, 0.4, 0.3, (c, w, h) => { fill(c, '#fde6c4', 0, 0, w, h); c.fillStyle = '#e07a5f'; c.beginPath(); c.arc(w * 0.35, h * 0.55, 0.07, 0, 2 * PI); c.fill(); c.fillStyle = '#5b8e7d'; c.fillRect(w * 0.55, h * 0.3, w * 0.3, h * 0.5); }, '#f4efe6');
  hp.position.set(S.half - 0.002, S.top + 1.4, 8.6); hp.rotation.y = -PI / 2;
  // ceiling lamps: far hallway, landing, over the stairs (they click on one by one)
  const upLamps = [];
  for (const [z, y] of [[8.75, top], [6.45, top], [4.2, top]]) {
    const lg = group(st, 0, y, z);
    cy(0.05, 0.05, 0.03, '#f4efe6', 0, -0.03, 0, lg, 10);
    const shade = cy(0.14, 0.1, 0.07, M('#d8d0bc'), 0, -0.1, 0, lg, 14);
    upLamps.push(shade); lg.traverse((o) => { o.userData.noShadow = true; });
  }
  const parent = buildParent(g); parent.g.position.set(0, S.top, 8.4); parent.g.visible = false;
  // small glowing night light at the bottom of the stairs
  const nl = group(st, S.half - 0.02, 0.3, S.z0 - 0.4); nl.rotation.y = -PI / 2;
  rb(0.07, 0.09, 0.03, '#f4efe6', 0, 0, 0, nl, 0.01); ball(0.032, GLOW('#7fd7ff'), 0, 0.05, 0.03, nl, 1);
  // lights
  const L = {};
  L.hemi = new THREE.HemisphereLight('#8f9fd8', '#3a3048', 0); g.add(L.hemi);
  L.moon = new THREE.DirectionalLight('#8aa2f0', 0); L.moon.position.set(-1.0, 4.0, Z0 - 3); L.moon.target.position.set(0.3, 0, 0.4); g.add(L.moon, L.moon.target);
  L.pend = new THREE.PointLight('#ffd9a0', 0, 6, 1.4); L.pend.position.set(0, H - 0.68, -0.25); g.add(L.pend);
  // upstairs: the far hallway lamp throws the parent's shadow down the stairs; then the landing and stair lamps
  L.up1 = new THREE.SpotLight('#ffd9a0', 0, 12, 1.0, 0.6, 1.2); L.up1.position.set(0, top - 0.2, 8.9); L.up1.target.position.set(0, 1.0, 3.8); g.add(L.up1, L.up1.target);
  L.up2 = new THREE.PointLight('#ffd9a0', 0, 6, 1.3); L.up2.position.set(0, top - 0.25, 6.45); g.add(L.up2);
  L.up3 = new THREE.PointLight('#ffd9a0', 0, 6, 1.3); L.up3.position.set(0, top - 0.25, 4.2); g.add(L.up3);
  L.hallMoon = new THREE.DirectionalLight('#8aa2f0', 0); L.hallMoon.position.set(0.4, 6.4, 13.6); L.hallMoon.target.position.set(-0.05, 2.6, 6.2); g.add(L.hallMoon, L.hallMoon.target);
  L.mw = mw.light; L.mwGlow = mw.glow;
  L.landing = new THREE.PointLight('#8fa6ff', 0, 7, 1.2); L.landing.position.set(-0.2, 4.4, 4.7); g.add(L.landing);
  L.stairGlow = new THREE.PointLight('#7fd7ff', 0, 1.8, 1.6); L.stairGlow.position.set(S.half - 0.15, 0.35, S.z0 - 0.4); g.add(L.stairGlow);
  return { g, L, doorHinge, mw, pizza, plate, parent, upLamps, bulb, TOP, F, X0, X1, Z0, Z1 };
}

export function buildFlat(scene) {
  const root = group(scene);
  const bed = bedroom(root), home = house(root);
  root.traverse((o) => {
    if (o.isMesh && !(o.material && o.material.isMeshBasicMaterial)) { o.castShadow = !o.userData.noShadow; o.receiveShadow = true; }
  });
  bed.L.moon.castShadow = true; bed.L.moon.shadow.mapSize.set(2048, 2048); bed.L.moon.shadow.bias = -0.0004; bed.L.moon.shadow.normalBias = 0.02;
  Object.assign(bed.L.moon.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 14 });
  const ml = home.L.mw; void ml;
  const u1 = home.L.up1; u1.castShadow = true; u1.shadow.mapSize.set(1024, 1024); u1.shadow.bias = -0.0008; u1.shadow.normalBias = 0.02; u1.shadow.camera.near = 0.1; u1.shadow.camera.far = 12;
  const hm = home.L.hallMoon; hm.castShadow = true; hm.shadow.mapSize.set(2048, 2048); hm.shadow.bias = -0.0004; hm.shadow.normalBias = 0.02;
  Object.assign(hm.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 16 });
  return { root, bed, home };
}
