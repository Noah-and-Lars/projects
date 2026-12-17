// Hollow Creek County, 1989. The farmhouse kitchen (dinner for four, the wall the shadow falls on, the
// front door with its peephole), the porch and the yard light outside, and the farm seen from the road.
// Interior at the origin; the farm from the road is a separate group far away with its own lights.
import * as THREE from 'three';
import { M, GLOW, rb, bx, cy, ball, group, paintTex, panel, textured } from './geo.js';

const PI = Math.PI;
export const FARM_AT = [300, 0, 0];
export const K = { X0: -2.4, X1: 2.4, Z0: -2.2, Z1: 2.2, H: 2.5 };
export const WIN = { x0: -1.45, x1: -0.15, y0: 0.6, y1: 2.2 };       // a tall farmhouse window       // kitchen window (south wall)
export const DOOR = { x0: 0.8, x1: 1.7, y1: 2.05, peepY: 1.6 };       // front door (south wall)
export const TABLE = { x: 0, z: -0.42, y: 0.76, w: 1.9, d: 0.9 };
export const YARD_LIGHT = [-0.8, 2.25, 9.7];
export const HALL = { x0: -0.45, x1: 0.45, doorH: 2.1, w: 1.4, len: 6.6, h: 2.4 };   // the doorway in the far wall and the hall behind it
export const PHONE_BASE = [0.36, TABLE.y, -0.06];

const PXM = 256;
const fill = (c, col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
function wallPlane(g, which, H, paint) {
  const { X0, X1, Z0, Z1 } = K;
  const len = which === 'back' || which === 'front' ? X1 - X0 : Z1 - Z0;
  const tex = paintTex(Math.round(len * PXM), Math.round(H * PXM), (c) => { c.scale(PXM, PXM); paint(c, len, H); });
  const m = panel(len, H, tex, g, { alpha: true });
  if (which === 'back') m.position.set((X0 + X1) / 2, H / 2, Z0);
  if (which === 'front') { m.position.set((X0 + X1) / 2, H / 2, Z1); m.rotation.y = PI; }
  if (which === 'left') { m.position.set(X0, H / 2, (Z0 + Z1) / 2); m.rotation.y = PI / 2; }
  if (which === 'right') { m.position.set(X1, H / 2, (Z0 + Z1) / 2); m.rotation.y = -PI / 2; }
  return m;
}
function flatPlane(g, x, z, w, d, y, paint, down = false, res = PXM) {
  const tex = paintTex(Math.round(w * res), Math.round(d * res), (c) => { c.scale(res, res); paint(c, w, d); });
  const m = panel(w, d, tex, g);
  m.rotation.x = down ? PI / 2 : -PI / 2; m.position.set(x, y, z);
  return m;
}
// 1989 farmhouse wallpaper above a wooden wainscot
function paper(c, w, h) {
  fill(c, '#cdbf9f', 0, 0, w, h);
  for (let x = 0; x < w; x += 0.16) { fill(c, '#c3b493', x, 0, 0.05, h); fill(c, '#d6c9ab', x + 0.08, 0, 0.012, h); }
  for (let x = 0.08; x < w; x += 0.16) for (let y = 0.1; y < h; y += 0.2) { c.fillStyle = '#b5a582'; c.beginPath(); c.arc(x + ((y * 5) % 2 ? 0.04 : 0), y, 0.012, 0, 2 * PI); c.fill(); }
  // wainscot (bottom 0.9 m), chair rail, skirting
  fill(c, '#6e5038', 0, h - 0.9, w, 0.9);
  for (let x = 0; x < w; x += 0.12) fill(c, '#5d4330', x, h - 0.9, 0.008, 0.9);
  fill(c, '#7f5f43', 0, h - 0.94, w, 0.05); fill(c, '#4a3526', 0, h - 0.9, w, 0.01);
  fill(c, '#4a3526', 0, h - 0.1, w, 0.1);
  fill(c, '#e2d8c4', 0, 0, w, 0.06);                       // cornice
}
function windowTrim(parent, w, h, col) {
  const f = group(parent); const t = 0.07, d = 0.1;
  rb(w + 2 * t, t, d, col, 0, h / 2, 0, f, 0.01); rb(w + 2 * t, t, d, col, 0, -h / 2 - t, 0, f, 0.01);
  rb(t, h, d, col, -w / 2 - t / 2, -h / 2, 0, f, 0.01); rb(t, h, d, col, w / 2 + t / 2, -h / 2, 0, f, 0.01);
  return f;
}

function plate(parent, x, z, food, rotY = 0) {
  const g = group(parent, x, TABLE.y, z); g.rotation.y = rotY;
  cy(0.13, 0.11, 0.022, '#e9e4d8', 0, 0, 0, g, 18);
  cy(0.095, 0.095, 0.004, '#f3efe6', 0, 0.02, 0, g, 18);
  if (food) {
    rb(0.09, 0.03, 0.06, '#a5643a', -0.03, 0.022, 0.02, g, 0.012);                       // meat loaf slice
    ball(0.035, '#efe3c2', 0.045, 0.045, -0.02, g, 1);                                   // mashed potato
    for (let i = 0; i < 6; i++) ball(0.011, '#5f8f3e', 0.02 + (i % 3) * 0.022, 0.03, 0.045 + Math.floor(i / 3) * 0.02, g, 0);   // peas
  }
  // fork and knife either side
  rb(0.012, 0.004, 0.16, '#b8b4ac', -0.17, 0, 0, g, 0.002); rb(0.012, 0.004, 0.17, '#b8b4ac', 0.17, 0, 0, g, 0.002);
  // a glass of milk
  cy(0.032, 0.028, 0.11, M('#e8f0f2', { transparent: true, opacity: 0.55 }), 0.15, 0, -0.16, g, 10);
  cy(0.027, 0.025, 0.07, '#f4f1ea', 0.15, 0.005, -0.16, g, 10);
  // folded napkin
  rb(0.08, 0.01, 0.12, '#b84a3a', -0.24, 0, 0, g, 0.004);
  return g;
}
function chair(parent, x, z, rotY) {
  const g = group(parent, x, 0, z); g.rotation.y = rotY;
  const W = '#5a3e2a', W2 = '#6d4b33';
  rb(0.46, 0.05, 0.44, W2, 0, 0.45, 0, g, 0.012);
  for (const [sx, sz] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) rb(0.04, 0.45, 0.04, W, sx, 0, sz, g, 0.008);
  // back (on the +z side of the chair, which faces away from the table)
  for (const sx of [-0.19, 0.19]) rb(0.045, 0.55, 0.045, W, sx, 0.5, 0.19, g, 0.01);
  rb(0.44, 0.1, 0.04, W2, 0, 0.92, 0.19, g, 0.01); rb(0.44, 0.06, 0.035, W2, 0, 0.7, 0.19, g, 0.01);
  for (const sx of [-0.09, 0, 0.09]) rb(0.03, 0.2, 0.025, W, sx, 0.72, 0.19, g, 0.006);
  return g;
}

// ================= THE KITCHEN (+ porch and yard) =================
function kitchen(root) {
  const g = group(root);
  const { X0, X1, Z0, Z1, H } = K;
  wallPlane(g, 'back', H, (c, w, h) => { paper(c, w, h); c.clearRect(HALL.x0 - X0, h - HALL.doorH, HALL.x1 - HALL.x0, HALL.doorH + 0.01); });
  wallPlane(g, 'left', H, (c, w, h) => paper(c, w, h));
  wallPlane(g, 'right', H, (c, w, h) => paper(c, w, h));
  wallPlane(g, 'front', H, (c, w, h) => {
    paper(c, w, h);
    c.clearRect(X1 - WIN.x1, h - WIN.y1, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0);
    c.clearRect(X1 - DOOR.x1, h - DOOR.y1, DOOR.x1 - DOOR.x0, DOOR.y1 + 0.01);
  });
  // linoleum floor (checks), plain ceiling
  flatPlane(g, 0, 0, X1 - X0, Z1 - Z0, 0, (c, w, d) => {
    fill(c, '#8b7d62', 0, 0, w, d);
    for (let i = 0; i * 0.3 < w; i++) for (let j = 0; j * 0.3 < d; j++) fill(c, (i + j) % 2 ? '#a89a7c' : '#6f6450', i * 0.3 + 0.004, j * 0.3 + 0.004, 0.292, 0.292);
  });
  flatPlane(g, 0, 0, X1 - X0, Z1 - Z0, H, (c, w, d) => { fill(c, '#d9d1bf', 0, 0, w, d); for (let x = 0; x < w; x += 0.4) fill(c, '#cfc6b2', x, 0, 0.02, d); }, true);
  // window trim and curtains (south wall, seen from inside)
  const wt = windowTrim(g, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0, '#e2d8c4');
  wt.position.set((WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, Z1 - 0.04);
  rb(WIN.x1 - WIN.x0 + 0.3, 0.04, 0.22, '#e2d8c4', (WIN.x0 + WIN.x1) / 2, WIN.y0 - 0.1, Z1 - 0.1, g, 0.01);   // sill
  // gingham curtains tied back to the sides
  const ging = paintTex(64, 64, (c) => { fill(c, '#e6ddd0', 0, 0, 64, 64); c.fillStyle = 'rgba(150,50,40,0.55)'; for (let i = 0; i < 64; i += 16) { c.fillRect(i, 0, 8, 64); c.fillRect(0, i, 64, 8); } }, false);
  ging.wrapS = ging.wrapT = THREE.RepeatWrapping; ging.repeat.set(3, 8);
  for (const s of [-1, 1]) { const cu = bx(0.3, 1.45, 0.08, textured(ging), (WIN.x0 + WIN.x1) / 2 + s * 0.74, WIN.y0 - 0.25, Z1 - 0.09, g); cu.rotation.z = 0; }
  rb(1.85, 0.035, 0.035, '#6e5038', (WIN.x0 + WIN.x1) / 2, WIN.y1 + 0.12, Z1 - 0.09, g, 0.01);
  // the front door: a panelled slab with a peephole, knob and a chain
  const dw = DOOR.x1 - DOOR.x0, dx = (DOOR.x0 + DOOR.x1) / 2;
  const dt = windowTrim(g, dw, DOOR.y1, '#e2d8c4'); dt.position.set(dx, DOOR.y1 / 2, Z1 - 0.04);
  const door = group(g, dx, 0, Z1);
  rb(dw - 0.01, DOOR.y1 - 0.01, 0.05, '#7c5a3e', 0, 0, 0, door, 0.008);
  for (const [py, ph] of [[0.15, 0.75], [1.05, 0.8]]) for (const s of [-1, 1]) rb(0.3, ph, 0.012, '#6d4d34', s * 0.19, py, -0.028, door, 0.006);
  cy(0.016, 0.016, 0.02, '#c9a24a', 0, 0, 0, door, 10).rotation.x = PI / 2;
  door.children[door.children.length - 1].position.set(0, DOOR.peepY, -0.03);                 // the peephole's brass ring
  ball(0.028, '#c9a24a', -0.33, 1.0, -0.055, door, 1);                                       // knob
  rb(0.06, 0.03, 0.02, '#c9a24a', -0.36, 1.45, -0.03, door, 0.004);                          // chain lock
  for (let i = 0; i < 7; i++) ball(0.009, '#b8923e', -0.36 + i * 0.022, 1.45 - Math.sin(i / 6 * PI) * 0.06, -0.05, door, 0);
  rb(0.1, 0.04, 0.02, '#c9a24a', -0.2, 1.45, -0.03, door, 0.004);

  // the table, four places, three empty chairs; your chair is the south one (not drawn: you are sitting on it)
  const tb = group(g, TABLE.x, 0, TABLE.z);
  rb(TABLE.w, 0.05, TABLE.d, '#6d4b33', 0, TABLE.y - 0.05, 0, tb, 0.015);
  for (const [x, z] of [[-0.88, -0.38], [0.88, -0.38], [-0.88, 0.38], [0.88, 0.38]]) rb(0.06, TABLE.y - 0.05, 0.06, '#5a3e2a', x, 0, z, tb, 0.01);
  // a tablecloth runner, slightly above the wood
  rb(TABLE.w + 0.06, 0.006, 0.36, '#a89f92', 0, TABLE.y - 0.001, 0, tb, 0.002);
  // three places across the table, facing you, and yours
  const chairs = [];
  for (const x of [-0.56, 0, 0.56]) { plate(g, x, TABLE.z - 0.26, true, PI); chairs.push(chair(g, x, TABLE.z - 0.68, PI)); }
  plate(g, 0, TABLE.z + 0.27, true, 0);
  // dishes in the middle: a casserole, bread, salt and pepper, the candle
  const mid = group(g, 0, TABLE.y, TABLE.z + 0.02);
  rb(0.26, 0.07, 0.16, '#d9cbb0', -0.3, 0.006, 0.0, mid, 0.02); rb(0.22, 0.02, 0.12, '#b87a3e', -0.3, 0.07, 0.0, mid, 0.008);
  rb(0.18, 0.08, 0.1, '#c48a4a', 0.32, 0.006, 0.02, mid, 0.04);
  cy(0.014, 0.016, 0.06, '#f4f1ea', 0.12, 0.006, 0.06, mid, 8); cy(0.014, 0.016, 0.06, '#3a3a3a', 0.16, 0.006, 0.06, mid, 8);
  cy(0.05, 0.06, 0.02, '#c9a24a', 0.0, 0.006, 0.0, mid, 12);
  cy(0.02, 0.02, 0.14, '#efe8d6', 0.0, 0.026, 0.0, mid, 10);
  const flame = ball(0.012, GLOW('#ffd27a'), 0.0, 0.18, 0.0, mid, 1); flame.scale.set(1, 1.7, 1); flame.castShadow = false;
  // the cordless phone's base next to your plate
  const base = group(g, ...PHONE_BASE);
  rb(0.14, 0.03, 0.34, '#cfc6b2', 0, 0, -0.14, base, 0.015);
  const baseLed = ball(0.006, GLOW('#ff4a2a'), 0.05, 0.03, 0.02, base, 0); baseLed.castShadow = false;
  // the west counter: cupboards, sink, the radio
  const CAB = '#7f6a4f', CAB2 = '#8f7959';
  rb(0.6, 0.88, 2.6, CAB, X0 + 0.3, 0, -0.4, g, 0.02);
  for (let i = 0; i < 5; i++) rb(0.02, 0.76, 0.5, CAB2, X0 + 0.61, 0.08, -1.42 + i * 0.52, g, 0.008);
  rb(0.64, 0.04, 2.64, '#b9ad94', X0 + 0.32, 0.88, -0.4, g, 0.01);
  rb(0.35, 0.7, 2.6, CAB, X0 + 0.18, 1.45, -0.4, g, 0.02);
  for (let i = 0; i < 5; i++) rb(0.02, 0.62, 0.5, CAB2, X0 + 0.36, 1.49, -1.42 + i * 0.52, g, 0.008);
  const radio = group(g, X0 + 0.32, 0.92, 0.55); radio.rotation.y = PI / 2;
  rb(0.36, 0.2, 0.14, '#4a3324', 0, 0, 0, radio, 0.03);
  rb(0.16, 0.14, 0.01, '#2a1d15', -0.07, 0.03, 0.07, radio, 0.004);
  const dial = rb(0.12, 0.05, 0.01, GLOW('#ffb54a'), 0.09, 0.11, 0.07, radio, 0.004); dial.castShadow = false;
  for (const x of [0.06, 0.13]) cy(0.018, 0.018, 0.02, '#c9a24a', x, 0.05, 0.08, radio, 10).rotation.x = PI / 2;
  rb(0.02, 0.3, 0.02, '#a0a0a0', 0.15, 0.2, -0.04, radio, 0.005).rotation.z = -0.4;
  // the east side: fridge (almond), stove
  rb(0.75, 1.75, 0.7, '#cdbf9c', X1 - 0.38, 0, -1.6, g, 0.03);
  rb(0.03, 0.5, 0.04, '#9c8f74', X1 - 0.76, 1.1, -1.25, g, 0.01);
  rb(0.7, 0.9, 0.65, '#d2c6aa', X1 - 0.36, 0, -0.65, g, 0.02);
  rb(0.7, 0.03, 0.65, '#2d2a26', X1 - 0.36, 0.9, -0.65, g, 0.008);
  // the wall clock (hands set per frame) and the calendar on the north wall
  const clock = group(g, 0.62, 1.98, Z0 + 0.03);
  cy(0.17, 0.17, 0.04, '#4a3324', 0, 0, 0, clock, 24).rotation.x = PI / 2;
  const cf = cy(0.145, 0.145, 0.01, '#efe7d2', 0, 0, 0, clock, 24); cf.rotation.x = PI / 2; cf.position.z = 0.04;
  for (let i = 0; i < 12; i++) { const a = i * PI / 6; rb(0.01, 0.025, 0.008, '#2a2420', Math.sin(a) * 0.12, Math.cos(a) * 0.12 - 0.012, 0.05, clock, 0.003).rotation.z = -a; }
  const hHour = group(clock, 0, 0, 0.056), hMin = group(clock, 0, 0, 0.062), hSec = group(clock, 0, 0, 0.068);
  rb(0.014, 0.075, 0.005, '#2a2420', 0, 0, 0, hHour, 0.002); rb(0.009, 0.11, 0.005, '#2a2420', 0, 0, 0, hMin, 0.002); rb(0.004, 0.12, 0.004, '#a83a2a', 0, -0.02, 0, hSec, 0.001);
  const cal = paintTex(300, 420, (c) => {
    fill(c, '#efe6d0', 0, 0, 300, 420);
    fill(c, '#e3a72f', 0, 0, 300, 150);
    c.fillStyle = '#fff3c8'; c.beginPath(); c.arc(150, 92, 34, PI, 2 * PI); c.fill();
    c.strokeStyle = '#fff3c8'; c.lineWidth = 6; for (let i = 0; i < 7; i++) { const a = PI + (i + 0.5) * PI / 7; c.beginPath(); c.moveTo(150 + Math.cos(a) * 44, 92 + Math.sin(a) * 44); c.lineTo(150 + Math.cos(a) * 62, 92 + Math.sin(a) * 62); c.stroke(); }
    fill(c, '#7a4a1e', 40, 96, 220, 6);
    c.fillStyle = '#5a2e0e'; c.font = '800 30px Inter'; c.textAlign = 'center'; c.fillText('BrightHarvest Co.', 150, 136);
    c.fillStyle = '#3a2a1a'; c.font = '800 34px Inter'; c.fillText('DECEMBER 1989', 150, 192);
    c.font = '600 16px Inter'; for (let r = 0; r < 5; r++) for (let d = 0; d < 7; d++) { const n = r * 7 + d - 4; if (n >= 1 && n <= 31) { c.fillStyle = d === 0 ? '#a83a2a' : '#3a2a1a'; c.fillText(String(n), 38 + d * 37, 236 + r * 38); } }
    c.strokeStyle = '#a83a2a'; c.lineWidth = 3; c.beginPath(); c.arc(38 + 6 * 37, 236 + 2 * 38 - 6, 15, 0, 2 * PI); c.stroke();   // a circled date
  });
  bx(0.3, 0.42, 0.01, textured(cal), 1.3, 1.15, Z0 + 0.012, g);
  // a framed family photo (no faces: four small figures seen from behind on a hill)
  const ph = paintTex(200, 150, (c) => { fill(c, '#7d8a6a', 0, 0, 200, 150); fill(c, '#a9b9c4', 0, 0, 200, 70); c.fillStyle = '#4a3a2a'; for (const [x, h] of [[70, 50], [95, 56], [120, 40], [138, 34]]) c.fillRect(x, 110 - h, 14, h); });
  rb(0.32, 0.25, 0.025, '#3a2a1e', -1.9, 1.5, Z0 + 0.01, g, 0.006); bx(0.27, 0.2, 0.01, textured(ph), -1.9, 1.525, Z0 + 0.024, g);
  // a hanging lamp over the table (off)
  cy(0.004, 0.004, 0.55, '#2a2420', 0, H - 0.55, TABLE.z, g, 4);
  cy(0.06, 0.22, 0.16, M('#3d5a3a', { side: THREE.DoubleSide }), 0, H - 0.7, TABLE.z, g, 12, true);

  // ---------- outside: porch, yard, the yard light, the barn in the fog ----------
  flatPlane(g, 0.2, 3.5, 6.4, 2.6, -0.08, (c, w, d) => { fill(c, '#5a5046', 0, 0, w, d); for (let x = 0; x < w; x += 0.14) fill(c, '#4a4139', x, 0, 0.012, d); }, false, 64);
  for (const x of [-2.8, 3.2]) rb(0.14, 2.6, 0.14, '#cfc6b2', x, -0.08, 4.7, g, 0.02);
  rb(6.2, 0.06, 0.08, '#cfc6b2', 0.2, 0.85, 4.7, g, 0.01);
  for (let i = 0; i < 22; i++) { const x = -2.7 + i * 0.28; if (x > 0.6 && x < 1.9) continue; rb(0.04, 0.85, 0.04, '#bdb49f', x, -0.08, 4.7, g, 0.008); }
  flatPlane(g, 0, 12, 60, 14, -0.6, (c, w, d) => { fill(c, '#2c3326', 0, 0, w, d); for (let i = 0; i < 400; i++) fill(c, i % 2 ? '#262c21' : '#333b2c', (i * 7.31) % w, (i * 3.17) % d, 0.4, 0.15); }, false, 16);
  const lampPost = group(g, YARD_LIGHT[0], -0.6, YARD_LIGHT[2]);
  rb(0.1, YARD_LIGHT[1] + 0.6, 0.1, '#2a2622', 0, 0, 0, lampPost, 0.02);
  rb(0.3, 0.06, 0.1, '#2a2622', 0, YARD_LIGHT[1] + 0.55, -0.1, lampPost, 0.01);
  const bulb = ball(0.07, GLOW('#dfe6f0'), 0, YARD_LIGHT[1] + 0.5, -0.22, lampPost, 1); bulb.castShadow = false;
  // its halo in the fog (seen far off through the peephole)
  const haloTex = paintTex(128, 128, (c) => { const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(220,228,240,0.5)'); gr.addColorStop(1, 'rgba(220,228,240,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(3, 3, 1); halo.position.set(0, YARD_LIGHT[1] + 0.5, -0.22); lampPost.add(halo);
  const barn = group(g, 7, -0.6, 22);
  rb(8, 5, 6, '#2a1a16', 0, 0, 0, barn, 0.05);
  const roof = rb(8.4, 0.3, 4.4, '#1a1614', 0, 5.6, -1.5, barn, 0.05); roof.rotation.x = 0.6;
  const roof2 = rb(8.4, 0.3, 4.4, '#1a1614', 0, 5.6, 1.5, barn, 0.05); roof2.rotation.x = -0.6;
  cy(1.6, 1.6, 9, '#2a2a2c', -7, -0.6, 26, g, 14);
  for (let i = 0; i < 14; i++) rb(0.09, 1.1, 0.09, '#3a332c', -8 + i * 1.6, -0.6, 15, g, 0.015);

  // lights
  const L = {};
  L.hemi = new THREE.HemisphereLight('#5a6b88', '#15181d', 0); g.add(L.hemi);          // cold blue-grey night
  L.candle = new THREE.PointLight('#ffb66a', 0, 5, 1.6); L.candle.position.set(0.0, TABLE.y + 0.3, TABLE.z + 0.02); g.add(L.candle);
  L.yard = new THREE.SpotLight('#cfd8e6', 0, 0, 0.3, 0.5, 0.2);                      // the porch/yard light: pale and cold
  L.yard.position.set(...YARD_LIGHT); L.yard.target.position.set(-0.8, 1.45, 2.2); g.add(L.yard, L.yard.target);
  L.porch = new THREE.PointLight('#c4cdda', 0, 4, 1.6); L.porch.position.set(2.4, 0.7, 3.3); g.add(L.porch);
  L.radio = new THREE.PointLight('#ffb54a', 0, 1.6, 1.8); L.radio.position.set(X0 + 0.5, 1.1, 0.55); g.add(L.radio);
  L.phone = new THREE.PointLight('#bfffd0', 0, 1.8, 1.8); g.add(L.phone);
  // the yard light's cold spill into the room, just inside the window (used once you are up and by the door)
  L.spill = new THREE.PointLight('#b4c4dc', 0, 7, 1.1); L.spill.position.set(-0.5, 1.7, 0.9); g.add(L.spill);
  // ---------- the hall behind the far wall ----------
  // Either its door is shut (a plain door in the wall), or it stands open on a long dark hall. Half way down,
  // cold light comes in from the side through a boarded-up opening, so whatever stands there is only lit in bands.
  const hdt = windowTrim(g, HALL.x1 - HALL.x0, HALL.doorH, '#e2d8c4'); hdt.position.set(0, HALL.doorH / 2, Z0 + 0.04);
  const hallDoor = group(g, 0, 0, Z0 - 0.03);
  rb(HALL.x1 - HALL.x0, HALL.doorH, 0.05, '#6d4d34', 0, 0, 0, hallDoor, 0.008);
  for (const [py, ph] of [[0.15, 0.8], [1.1, 0.85]]) for (const s of [-1, 1]) rb(0.3, ph, 0.012, '#5d4330', s * 0.19, py, 0.028, hallDoor, 0.006);
  ball(0.028, '#c9a24a', 0.33, 1.0, 0.055, hallDoor, 1);
  const hall = group(g);
  const hz0 = Z0 - HALL.len, hw = HALL.w / 2, gap = [-4.5, -5.9];
  const dark = (col) => new THREE.MeshLambertMaterial({ color: new THREE.Color(col), side: THREE.DoubleSide });
  const slab = (w, h, d, col, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), dark(col)); m.position.set(x, y, z); hall.add(m); return m; };
  slab(HALL.w, 0.04, HALL.len, '#3a3027', 0, -0.02, Z0 - HALL.len / 2);                       // floor
  slab(HALL.w, 0.04, HALL.len, '#57534a', 0, HALL.h + 0.02, Z0 - HALL.len / 2);               // ceiling
  slab(0.04, HALL.h, HALL.len, '#6b6452', hw + 0.02, HALL.h / 2, Z0 - HALL.len / 2);          // right wall
  slab(0.04, HALL.h, Z0 - gap[0], '#6b6452', -hw - 0.02, HALL.h / 2, (Z0 + gap[0]) / 2);      // left wall, before the opening
  slab(0.04, HALL.h, gap[1] - hz0, '#6b6452', -hw - 0.02, HALL.h / 2, (gap[1] + hz0) / 2);    // ...and after it
  slab(HALL.w, HALL.h, 0.04, '#5d5647', 0, HALL.h / 2, hz0 - 0.02);                           // end wall
  slab(0.7, 1.9, 0.03, '#3d2c20', 0.1, 0.95, hz0 + 0.02);                                     // a door at the far end
  // boards nailed across the opening: they break the light into bands
  for (const [y, hgt, tilt] of [[0.35, 0.22, 0.04], [0.82, 0.16, -0.07], [1.22, 0.2, 0.05], [1.6, 0.13, -0.03], [1.93, 0.2, 0.08], [2.25, 0.16, -0.05]]) { const b2 = slab(0.03, hgt, gap[0] - gap[1] + 0.3, '#2a2019', -hw - 0.03, y, (gap[0] + gap[1]) / 2); b2.rotation.x = tilt; }
  hall.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  L.hall = new THREE.SpotLight('#c9d4e4', 0, 0, 0.5, 0.6, 0.3);
  L.hall.position.set(-3.2, 1.75, -4.2); L.hall.target.position.set(0.14, 1.25, -5.0); g.add(L.hall, L.hall.target);
  L.hall.castShadow = true; L.hall.shadow.mapSize.set(1024, 1024); L.hall.shadow.bias = -0.0008; L.hall.shadow.camera.near = 0.5; L.hall.shadow.camera.far = 12; L.hall.shadow.radius = 3;
  return { g, L, clock: { hHour, hMin, hSec }, flame, dial, bulb, halo, baseLed, base, hall, hallDoor, chairs };
}

// ================= THE FARM FROM THE ROAD =================
function farm(root) {
  const g = group(root, ...FARM_AT);
  // fields and the gravel drive
  flatPlane(g, 0, 10, 140, 120, 0, (c, w, d) => {
    fill(c, '#3a4236', 0, 0, w, d);
    for (let i = 0; i < 70; i++) fill(c, i % 2 ? '#353d31' : '#41493b', 0, i * (d / 70), w, d / 140);      // ploughed rows
    fill(c, '#6b665a', w / 2 - 1.6, d / 2 - 4, 3.2, d / 2 + 4);
  }, false, 8);
  // the farmhouse: white clapboard, two storeys, porch, one lit window (the kitchen)
  const H = group(g, 0, 0, 0);
  const board = paintTex(512, 512, (c) => { fill(c, '#d8d4c8', 0, 0, 512, 512); for (let y = 0; y < 512; y += 16) fill(c, '#b9b5aa', 0, y, 512, 3); });
  board.wrapS = board.wrapT = THREE.RepeatWrapping; board.repeat.set(3, 2.5);
  const wallM = new THREE.MeshLambertMaterial({ map: board });
  bx(9, 5.8, 7, wallM, 0, 0, 0, H);
  const rl = rb(9.6, 0.25, 4.6, '#2f3134', 0, 6.4, -1.75, H, 0.04); rl.rotation.x = 0.62;
  const rr2 = rb(9.6, 0.25, 4.6, '#2f3134', 0, 6.4, 1.75, H, 0.04); rr2.rotation.x = -0.62;
  bx(7, 2.6, 0.1, wallM, 0, 5.8, 3.0, H).scale.set(1, 1, 1);
  rb(0.7, 2.2, 0.7, '#5a3a30', 2.6, 6.2, -1, H, 0.03);                                            // chimney
  // porch across the front
  rb(9.4, 0.25, 2.4, '#8a8478', 0, 0, 4.7, H, 0.03);
  rb(9.6, 0.15, 2.6, '#3a3c3e', 0, 2.75, 4.75, H, 0.03);
  for (let i = 0; i < 6; i++) rb(0.16, 2.5, 0.16, '#d8d4c8', -4.4 + i * 1.76, 0.25, 5.8, H, 0.02);
  // windows: dark panes with white trim; one lit warm (the kitchen, left of the door)
  const winAt = [[-3, 1.0, true], [3, 1.0, false], [-3, 3.6, false], [0, 3.6, false], [3, 3.6, false]];
  const lit = [];
  for (const [x, y, on] of winAt) {
    rb(1.3, 1.6, 0.06, '#e6e2d8', x, y - 0.1, 3.51, H, 0.02);
    const pane = bx(1.1, 1.4, 0.04, on ? GLOW('#ffbe6e') : M('#14171c'), x, y, 3.53, H);
    if (on) { lit.push(pane); rb(0.05, 1.4, 0.05, '#4a3a2a', x, y, 3.57, H, 0.01); rb(1.1, 0.05, 0.05, '#4a3a2a', x, y + 0.68, 3.57, H, 0.01); }
    else { rb(0.05, 1.4, 0.05, '#e6e2d8', x, y, 3.56, H, 0.01); rb(1.1, 0.05, 0.05, '#e6e2d8', x, y + 0.68, 3.56, H, 0.01); }
  }
  rb(1.1, 2.3, 0.08, '#4a3324', 0, 0.25, 3.52, H, 0.02);                                         // front door
  // a soft glow of the lit window in the fog (a sprite)
  const glowTex = paintTex(128, 128, (c) => { const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,190,110,0.55)'); gr.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(4.2, 4.2, 1); glow.position.set(-3, 1.0, 3.9); H.add(glow);
  // the barn and silo, fences, a power line, the BrightHarvest sign by the road
  const barn = group(g, -14, 0, -6);
  rb(9, 6, 8, '#4a2420', 0, 0, 0, barn, 0.05);
  const b1 = rb(9.4, 0.3, 5, '#2a2a2a', 0, 6.6, -2, barn, 0.05); b1.rotation.x = 0.7;
  const b2 = rb(9.4, 0.3, 5, '#2a2a2a', 0, 6.6, 2, barn, 0.05); b2.rotation.x = -0.7;
  cy(2, 2, 12, '#5a5c60', -21, 0, -10, g, 16); cy(2.05, 0.4, 1.6, '#3a3c40', -21, 12, -10, g, 16);
  for (let i = 0; i < 18; i++) { rb(0.14, 1.2, 0.14, '#4a4038', -2.6, 0, 8 + i * 2.2, g, 0.02); rb(0.14, 1.2, 0.14, '#4a4038', 2.6, 0, 8 + i * 2.2, g, 0.02); }
  for (const z of [8, 30]) for (const s of [-1, 1]) rb(0.06, 0.06, 22, '#4a4038', s * 2.6, 0.95, z + 11, g, 0.01);
  for (let i = 0; i < 4; i++) { rb(0.22, 8, 0.22, '#3a322a', 9, 0, 30 - i * 14, g, 0.03); rb(1.6, 0.14, 0.14, '#3a322a', 9, 7.4, 30 - i * 14, g, 0.02); }
  const sign = paintTex(640, 320, (c) => {
    fill(c, '#e8dcc0', 0, 0, 640, 320);
    fill(c, '#e3a72f', 0, 0, 640, 26); fill(c, '#e3a72f', 0, 294, 640, 26);
    c.fillStyle = '#e3a72f'; c.beginPath(); c.arc(120, 170, 70, PI, 2 * PI); c.fill();
    c.strokeStyle = '#e3a72f'; c.lineWidth = 12; for (let i = 0; i < 7; i++) { const a = PI + (i + 0.5) * PI / 7; c.beginPath(); c.moveTo(120 + Math.cos(a) * 84, 170 + Math.sin(a) * 84); c.lineTo(120 + Math.cos(a) * 112, 170 + Math.sin(a) * 112); c.stroke(); }
    fill(c, '#7a4a1e', 30, 176, 180, 10);
    c.fillStyle = '#5a2e0e'; c.font = '800 62px Inter'; c.textAlign = 'left'; c.fillText('BrightHarvest', 225, 150);
    c.font = '800 44px Inter'; c.fillText('Co.', 225, 205);
    c.fillStyle = '#3a2a1a'; c.font = '600 30px Inter'; c.fillText('Good food. Good neighbors.', 225, 262);
  });
  const sg = group(g, 5.2, 0, 17); sg.rotation.y = -0.45;
  for (const x of [-1.4, 1.4]) rb(0.14, 2.6, 0.14, '#3a322a', x, 0, 0, sg, 0.02);
  bx(3.6, 1.8, 0.08, textured(sign), 0, 1.4, 0.08, sg);
  // lights
  const L = {};
  L.hemi = new THREE.HemisphereLight('#7f8fa8', '#2a2a26', 0); g.add(L.hemi);
  L.moon = new THREE.DirectionalLight('#9fb0d0', 0); L.moon.position.set(-20, 30, 25); L.moon.target.position.set(0, 0, 0); g.add(L.moon, L.moon.target);
  L.win = new THREE.PointLight('#ffb870', 0, 9, 1.4); L.win.position.set(-3, 1.2, 5.2); g.add(L.win);
  return { g, L, lit, glow };
}

export function buildHouse(scene) {
  const root = group(scene);
  const kit = kitchen(root), far = farm(root);
  root.traverse((o) => { if (o.isMesh && !(o.material && o.material.isMeshBasicMaterial)) { o.castShadow = true; o.receiveShadow = true; } });
  for (const m of [kit.flame, kit.dial, kit.bulb, kit.baseLed]) m.castShadow = false;
  const Y = kit.L.yard;
  Y.castShadow = true; Y.shadow.mapSize.set(2048, 2048); Y.shadow.bias = -0.0008; Y.shadow.normalBias = 0.01; Y.shadow.camera.near = 1; Y.shadow.camera.far = 20; Y.shadow.radius = 5;
  const C = kit.L.candle;
  C.castShadow = true; C.shadow.mapSize.set(1024, 1024); C.shadow.bias = -0.002; C.shadow.camera.near = 0.03; C.shadow.radius = 4;
  far.L.moon.castShadow = true; far.L.moon.shadow.mapSize.set(1024, 1024); Object.assign(far.L.moon.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 90 });
  return { root, kit, far };
}
