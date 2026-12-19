// The studio flat: one room with the window (curtains), the desk and its big monitor, the bed, the front door,
// and the delivery boxes that pile up over the year. Soft bevelled blocks, flat colours, cool screen-blue light.
// Room coordinates: x -2..2 (left to right as you face the window), z -2.4 (window wall) .. 2.4 (front door wall).
import * as THREE from 'three';
import { M, GLOW, rb, bx, cy, ball, group, paintTex, panel, textured } from './geo.js';

const PI = Math.PI;
export const ROOM = { X0: -2.0, X1: 2.0, Z0: -2.4, Z1: 2.4, H: 2.5 };
export const WIN = { x0: -1.35, x1: 0.15, y0: 0.9, y1: 2.1 };
export const DOORW = { x0: 0.5, x1: 1.4, h: 2.05 };            // front door hole; hinge on the x1 side, handle near x0

// ---------- walls, floor, ceiling as painted planes facing into the room ----------
const PXM = 200;
function wallPlane(g, which, H, paint) {
  const { X0, X1, Z0, Z1 } = ROOM;
  const len = which === 'back' || which === 'front' ? X1 - X0 : Z1 - Z0;
  const tex = paintTex(Math.round(len * PXM), Math.round(H * PXM), (c, w, h) => { c.scale(PXM, PXM); paint(c, len, H); });
  const m = panel(len, H, tex, g, { alpha: true });
  if (which === 'back') { m.position.set((X0 + X1) / 2, H / 2, Z0); }
  if (which === 'front') { m.position.set((X0 + X1) / 2, H / 2, Z1); m.rotation.y = PI; }
  if (which === 'left') { m.position.set(X0, H / 2, (Z0 + Z1) / 2); m.rotation.y = PI / 2; }
  if (which === 'right') { m.position.set(X1, H / 2, (Z0 + Z1) / 2); m.rotation.y = -PI / 2; }
  return m;
}
function floorPlane(g, paint, y = 0, ceiling = false) {
  const { X0, X1, Z0, Z1 } = ROOM, w = X1 - X0, d = Z1 - Z0;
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
function plant(parent, x, y, z, s = 1, pot = '#e07a5f', leaf = ['#5fa36a', '#4f8f5c', '#78b874']) {
  const g = group(parent, x, y, z); g.scale.setScalar(s);
  cy(0.12, 0.09, 0.22, pot, 0, 0, 0, g, 8); cy(0.125, 0.125, 0.03, pot, 0, 0.2, 0, g, 8);
  cy(0.11, 0.11, 0.02, '#6b4a35', 0, 0.215, 0, g, 8);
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

// ---------- a delivery box (no brand, no words): cardboard, a tape strip, a blank label ----------
const CARD = ['#c8955a', '#b98549', '#d4a46a', '#bf8c52'];
function boxMesh(w, h, d, k, parent) {
  const g = group(parent);
  rb(w, h, d, CARD[k % 4], 0, 0, 0, g, 0.012);
  rb(w + 0.004, 0.006, 0.06, '#e3c38e', 0, h - 0.002, 0, g, 0.002);                 // tape over the top
  rb(0.06, h * 0.5, 0.004, '#e3c38e', 0, h * 0.5, d / 2 + 0.001, g, 0.001);          // tape down the front
  if (k % 3 !== 2) rb(w * 0.34, h * 0.3, 0.004, '#f4f1ea', -w * 0.24, h * 0.35, d / 2 + 0.002, g, 0.002);   // label
  return g;
}
// where every box goes, in the order they arrive. Slots are spots on the floor; boxes stack up in them.
// The first ones land by the front door; later ones fill the walls, then the middle, then tower up.
// Clear on purpose: the path from the door to the desk, the door's swing, and where your head is in each shot.
const SLOTS = [
  // [x, z, max height in boxes, phase] (phase: the earliest the slot starts being used)
  [0.05, 2.1, 5, 0], [1.72, 2.05, 6, 0], [-0.4, 2.12, 5, 0], [1.72, 1.55, 5, 0],
  [1.72, 1.0, 6, 1], [1.72, 0.45, 5, 1], [0.05, 1.6, 3, 1], [-1.55, -0.35, 4, 1], [-1.6, -0.95, 5, 1],
  [1.72, -0.15, 5, 2], [-1.6, -1.6, 6, 2], [-1.1, -2.12, 3, 2], [-0.35, 0.35, 3, 2], [0.45, -0.15, 2, 2], [-0.95, -0.35, 3, 2],
  [0.1, -0.75, 2, 3], [-0.6, -1.2, 3, 3], [-0.25, 1.05, 3, 3], [1.75, -0.7, 4, 3], [-1.05, -0.95, 4, 3],
];
const PHASE_END = [14, 30, 52, 82];
function buildBoxes(parent) {
  const list = [], fillLevel = SLOTS.map(() => ({ n: 0, y: 0 }));
  let k = 0;
  for (let ph = 0; ph < 4; ph++) {
    let guard = 0;
    while (list.length < PHASE_END[ph] && guard++ < 400) {
      const open = SLOTS.map((s, i) => i).filter((i) => SLOTS[i][3] <= ph && fillLevel[i].n < SLOTS[i][2]);
      if (!open.length) break;
      // fill the lowest open stacks first, so piles grow evenly
      open.sort((a, b) => fillLevel[a].n - fillLevel[b].n || ((a * 7 + list.length * 3) % 5) - ((b * 7 + list.length * 3) % 5));
      const i = open[0], [x, z] = SLOTS[i];
      const sh = 1 - fillLevel[i].n * 0.07;
      const w = (0.42 + 0.14 * ((k * 0.37) % 1)) * sh, d = (0.38 + 0.12 * ((k * 0.61) % 1)) * sh, h = 0.26 + 0.12 * ((k * 0.53) % 1);
      const b = boxMesh(w, h, d, k, parent);
      b.position.set(x + 0.04 * Math.sin(k * 2.1), fillLevel[i].y, z + 0.04 * Math.cos(k * 1.7));
      b.rotation.y = 0.25 * Math.sin(k * 3.3);
      list.push(b); fillLevel[i].n++; fillLevel[i].y += h; k++;
    }
  }
  return list;
}

// ---------- the monitor's picture: a video playing, the taskbar clock says 3:40 AM ----------
export function paintMonitor(c, W, H, clock) {
  const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#103a7a'); g.addColorStop(1, '#2a7fd0');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // a blocky landscape "video" (made up)
  c.fillStyle = '#5ec8ff'; c.fillRect(W * 0.08, H * 0.1, W * 0.84, H * 0.62);
  c.fillStyle = '#9fe0ff'; c.beginPath(); c.arc(W * 0.7, H * 0.25, H * 0.07, 0, 2 * PI); c.fill();
  c.fillStyle = '#2f8a5a'; c.beginPath(); c.moveTo(W * 0.08, H * 0.72); c.lineTo(W * 0.35, H * 0.38); c.lineTo(W * 0.6, H * 0.72); c.fill();
  c.fillStyle = '#3fae6e'; c.beginPath(); c.moveTo(W * 0.4, H * 0.72); c.lineTo(W * 0.68, H * 0.45); c.lineTo(W * 0.92, H * 0.72); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.moveTo(W * 0.46, H * 0.33); c.lineTo(W * 0.46, H * 0.49); c.lineTo(W * 0.56, H * 0.41); c.fill();
  // progress bar
  c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(W * 0.08, H * 0.77, W * 0.84, H * 0.02);
  c.fillStyle = '#ff5a6a'; c.fillRect(W * 0.08, H * 0.77, W * 0.84 * 0.62, H * 0.02);
  // taskbar and clock
  c.fillStyle = '#081a38'; c.fillRect(0, H * 0.88, W, H * 0.12);
  for (let i = 0; i < 4; i++) { c.fillStyle = ['#5ec8ff', '#ffd23f', '#7ddc7a', '#ff8a3d'][i]; c.fillRect(W * (0.04 + i * 0.07), H * 0.905, W * 0.045, H * 0.07); }
  if (clock) { c.fillStyle = '#ffffff'; c.font = `700 ${Math.round(H * 0.075)}px Inter`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText(clock, W * 0.96, H * 0.94); }
}

// ================= THE STUDIO FLAT =================
function studio(root) {
  const g = group(root);
  const { X0, X1, Z0, Z1, H } = ROOM;
  const wallCol = '#8fa9c9', wallLo = '#7a93b4';
  const paintWall = (c, w, h) => { fill(c, wallCol, 0, 0, w, h); fill(c, wallLo, 0, h - 0.1, w, 0.1); fill(c, '#e8eef5', 0, h - 0.12, w, 0.025); };
  // back wall with the window hole (texture x runs left to right as you face it: x = X0 .. X1)
  wallPlane(g, 'back', H, (c, w, h) => { paintWall(c, w, h); c.clearRect(WIN.x0 - X0, h - WIN.y1, WIN.x1 - WIN.x0, WIN.y1 - WIN.y0); });
  // front wall with the door hole (seen from inside, texture x runs from X1 to X0)
  wallPlane(g, 'front', H, (c, w, h) => { paintWall(c, w, h); c.clearRect(X1 - DOORW.x1, h - DOORW.h, DOORW.x1 - DOORW.x0, DOORW.h); });
  wallPlane(g, 'left', H, paintWall);
  wallPlane(g, 'right', H, paintWall);
  floorPlane(g, (c, w, d) => planks(c, w, d, '#9c7a5e', '#94735a', '#6f5440'));
  floorPlane(g, (c, w, d) => fill(c, '#e4e9f0', 0, 0, w, d), H, true);

  // ----- the window and the sunny day outside -----
  const ww = WIN.x1 - WIN.x0, wh = WIN.y1 - WIN.y0, wx = (WIN.x0 + WIN.x1) / 2, wy = (WIN.y0 + WIN.y1) / 2;
  const wf = group(g, wx, wy, Z0);
  const fc = '#eef2f7', t = 0.06, dd = 0.12;
  rb(ww + 2 * t, t, dd, fc, 0, -wh / 2 - t, 0, wf, 0.01); rb(ww + 2 * t, t, dd, fc, 0, wh / 2, 0, wf, 0.01);
  rb(t, wh, dd, fc, -ww / 2 - t / 2, -wh / 2, 0, wf, 0.01); rb(t, wh, dd, fc, ww / 2 + t / 2, -wh / 2, 0, wf, 0.01);
  rb(0.04, wh, 0.06, fc, 0, -wh / 2, 0, wf, 0.008);
  rb(ww + 0.24, 0.04, 0.24, fc, 0, -wh / 2 - t - 0.04, 0.08, wf, 0.012);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(12, 7), new THREE.MeshBasicMaterial({ map: paintTex(1024, 600, (c, W, Hh) => {
    const gr = c.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, '#7cc8ff'); gr.addColorStop(1, '#d9f1ff'); c.fillStyle = gr; c.fillRect(0, 0, W, Hh);
    c.fillStyle = '#ffffff'; for (const [x, y, r] of [[300, 140, 50], [350, 130, 60], [410, 145, 45], [700, 100, 45], [750, 95, 55]]) { c.beginPath(); c.arc(x, y, r, 0, 2 * PI); c.fill(); }
    c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(560, 120, 40, 0, 2 * PI); c.fill();
    c.fillStyle = '#e9b48f'; for (let i = 0; i < 10; i++) { const bw = 60 + (i % 3) * 30, bh = 150 + ((i * 5) % 4) * 45; c.fillRect(i * 105, Hh - bh - 60, bw, bh); }
    c.fillStyle = '#fff3d6'; for (let i = 0; i < 10; i++) for (let k = 0; k < 3; k++) c.fillRect(i * 105 + 14 + k * 20, Hh - 150 - k * 35, 10, 14);
    c.fillStyle = '#6fbf6a'; for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(i * 70, Hh - 70 - (i % 2) * 20, 55, 0, 2 * PI); c.fill(); }
    c.fillStyle = '#8fd27a'; c.fillRect(0, Hh - 50, W, 50);
  }), fog: false }));
  outside.position.set(wx, 1.6, Z0 - 4); g.add(outside);

  // ----- curtains: two sets of folds on a rod; shots.js slides them (0 open .. 1 shut) -----
  rb(ww + 1.4, 0.05, 0.05, '#4a5568', wx, 2.25, Z0 + 0.16, g, 0.02);
  const curtains = [];
  for (const s of [-1, 1]) {
    const cg = group(g, 0, 0.35, Z0 + 0.15);
    const folds = [];
    for (let i = 0; i < 6; i++) folds.push(rb(0.16, 1.92, 0.07, i % 2 ? '#2d4f7c' : '#355d8f', 0, 0, (i % 2) * 0.03, cg, 0.03));
    curtains.push({ s, g: cg, folds });
  }
  // open: each curtain bunched beside the window; shut: they meet in the middle (with a sliver of light at the edges)
  const setCurtains = (shut) => {
    for (const { s, folds } of curtains) {
      const outer = s < 0 ? WIN.x0 - 0.3 : WIN.x1 + 0.3, inner = s < 0 ? lerpN(WIN.x0 + 0.02, wx - 0.01, shut) : lerpN(WIN.x1 - 0.02, wx + 0.01, shut);
      folds.forEach((f, i) => { f.position.x = lerpN(outer, inner, (i + 0.5) / folds.length); f.scale.x = Math.max(1, Math.abs(inner - outer) / folds.length / 0.16 * 1.05); });
    }
  };
  setCurtains(0);

  // ----- the desk, the big monitor, keyboard, mugs and takeaway boxes -----
  const desk = group(g, 1.15, 0, -2.05);
  rb(1.4, 0.05, 0.68, '#3a4256', 0, 0.72, 0, desk, 0.015);
  for (const [sx, sz] of [[-0.64, -0.28], [0.64, -0.28], [-0.64, 0.28], [0.64, 0.28]]) rb(0.05, 0.72, 0.05, '#2a3040', sx, 0, sz, desk, 0.01);
  const mon = group(desk, 0, 0.77, -0.12);
  rb(0.26, 0.02, 0.18, '#1d2230', 0, 0, 0, mon, 0.008); rb(0.05, 0.25, 0.04, '#1d2230', 0, 0.02, -0.02, mon, 0.008);
  rb(0.92, 0.56, 0.04, '#141824', 0, 0.2, 0, mon, 0.015);
  const monCv = document.createElement('canvas'); monCv.width = 512; monCv.height = 300;
  const monTex = new THREE.CanvasTexture(monCv); monTex.colorSpace = THREE.NoColorSpace; monTex.anisotropy = 8;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.5), new THREE.MeshBasicMaterial({ map: monTex }));
  screen.position.set(0, 0.48, 0.0215); mon.add(screen);
  rb(0.48, 0.02, 0.16, '#2b3142', -0.02, 0.77, 0.16, desk, 0.008);                       // keyboard
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) rb(0.04, 0.01, 0.035, '#454d63', -0.2 + i * 0.048, 0.79, 0.11 + r * 0.045, desk, 0.004);
  rb(0.07, 0.02, 0.11, '#2b3142', 0.36, 0.77, 0.17, desk, 0.02);                          // mouse
  const mess = group(desk);                                                              // grows over the year
  const messItems = [];
  for (let i = 0; i < 7; i++) {
    const it = group(mess, -0.6 + (i % 4) * 0.08 + (i > 3 ? 0.98 : 0), 0.77, 0.05 + (i % 3) * 0.08);
    if (i % 2) { cy(0.042, 0.038, 0.095, ['#f2b134', '#e56b6f', '#7cc6a4'][i % 3], 0, 0, 0, it, 10); }
    else { rb(0.13, 0.07, 0.1, '#f4efe6', 0, 0, 0, it, 0.01); rb(0.135, 0.015, 0.105, '#e3dccc', 0, 0.07, 0, it, 0.005); }
    messItems.push(it);
  }
  // chair
  const chair = group(g, 1.15, 0, -1.25);
  rb(0.5, 0.08, 0.5, '#2f3a52', 0, 0.45, 0, chair, 0.03); rb(0.5, 0.6, 0.08, '#2f3a52', 0, 0.55, 0.24, chair, 0.03);
  cy(0.03, 0.03, 0.4, '#1d2230', 0, 0.05, 0, chair, 8); rb(0.5, 0.04, 0.08, '#1d2230', 0, 0.02, 0, chair, 0.01); rb(0.08, 0.04, 0.5, '#1d2230', 0, 0.02, 0, chair, 0.01);

  // ----- the bed along the left wall (head at the front wall) -----
  const bed = group(g, -1.3, 0, 1.25);
  rb(1.3, 0.3, 2.1, '#5a4a6a', 0, 0.04, 0, bed, 0.04);
  rb(1.22, 0.2, 2.0, '#eef0f4', 0, 0.32, 0, bed, 0.05);
  rb(1.28, 0.14, 1.5, '#6d7fa6', 0, 0.48, -0.22, bed, 0.06);                        // rumpled duvet
  rb(0.9, 0.1, 0.6, '#7d8fb6', 0.1, 0.58, -0.4, bed, 0.05).rotation.y = 0.3;
  rb(0.6, 0.15, 0.38, '#f4f6fa', 0, 0.5, 0.72, bed, 0.07);                           // pillow
  rb(1.36, 1.0, 0.08, '#4a3c5a', 0, 0.04, 1.03, bed, 0.03);                          // headboard

  // ----- the front door (on a hinge at the x1 side) and the bright day behind it -----
  const doorHinge = group(g, DOORW.x1, 0, Z1 - 0.02);
  const door = rb(DOORW.x1 - DOORW.x0 - 0.02, DOORW.h - 0.01, 0.05, '#e8e2d6', -(DOORW.x1 - DOORW.x0) / 2, 0, 0, doorHinge, 0.015);
  for (const [y, h] of [[0.2, 0.75], [1.1, 0.75]]) rb(0.62, h, 0.012, '#ddd6c8', -(DOORW.x1 - DOORW.x0) / 2, y, -0.03, doorHinge, 0.006);
  const handle = group(doorHinge, -(DOORW.x1 - DOORW.x0) + 0.1, 1.0, -0.06);
  rb(0.05, 0.05, 0.03, '#b8bcc4', 0, -0.025, 0.02, handle, 0.008); rb(0.13, 0.024, 0.024, '#c9cdd4', 0.055, -0.012, -0.005, handle, 0.008);
  rb(0.03, 0.06, 0.02, '#9aa0aa', 0.0, -0.18, 0.02, handle, 0.006);   // keyhole plate
  // frame
  const fr = '#d8d2c4';
  rb(0.07, DOORW.h + 0.06, 0.1, fr, DOORW.x0 - 0.035, 0, Z1 - 0.04, g, 0.01); rb(0.07, DOORW.h + 0.06, 0.1, fr, DOORW.x1 + 0.035, 0, Z1 - 0.04, g, 0.01);
  rb(DOORW.x1 - DOORW.x0 + 0.14, 0.07, 0.1, fr, (DOORW.x0 + DOORW.x1) / 2, DOORW.h, Z1 - 0.04, g, 0.01);
  // outside the door: a dazzling bright street (it ends up white); much brighter than the window view
  const brightTex = paintTex(512, 512, (c, W, Hh) => {
    const gr = c.createLinearGradient(0, 0, 0, Hh); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#fffdf2'); gr.addColorStop(1, '#f6f3dc'); c.fillStyle = gr; c.fillRect(0, 0, W, Hh);
    c.fillStyle = '#eef7e2'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(i * 100 + 30, Hh * 0.62, 60, 0, 2 * PI); c.fill(); }
    c.fillStyle = '#f8f1e2'; c.fillRect(0, Hh * 0.72, W, Hh * 0.28);
  });
  const bright = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), new THREE.MeshBasicMaterial({ map: brightTex, fog: false }));
  bright.position.set((DOORW.x0 + DOORW.x1) / 2, 1.4, Z1 + 1.6); bright.rotation.y = PI; g.add(bright);
  // a doormat, coat hooks, a plant that died over the year
  rb(0.8, 0.012, 0.5, '#4a4f5c', (DOORW.x0 + DOORW.x1) / 2 - 0.05, 0.004, Z1 - 0.45, g, 0.005);
  rb(0.5, 0.04, 0.05, '#c9a26b', -0.05, 1.7, Z1 - 0.03, g, 0.01);
  const coat = rb(0.32, 0.7, 0.14, '#b5503c', -0.1, 1.05, Z1 - 0.1, g, 0.06);
  const pl = plant(g, 1.65, 0.75, -2.15, 0.55, '#e07a5f');                           // on the desk corner
  const plDead = plant(g, 1.65, 0.75, -2.15, 0.55, '#e07a5f', ['#8a7a4a', '#7a6a42', '#9a8a5a']); plDead.visible = false;
  const a1 = art(g, 0.6, 0.42, (c, w, h) => { fill(c, '#ffe6b8', 0, 0, w, h); c.fillStyle = '#ffb347'; c.beginPath(); c.arc(w * 0.68, h * 0.35, 0.08, 0, 2 * PI); c.fill(); c.fillStyle = '#5b8e7d'; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.35, h * 0.3); c.lineTo(w * 0.7, h); c.fill(); }, '#e8eef5');
  a1.position.set(X0 + 0.002, 1.35, 0.6); a1.rotation.y = PI / 2;

  const boxes = buildBoxes(g);

  // ----- lights -----
  const L = {};
  L.hemi = new THREE.HemisphereLight('#9fb6e8', '#2a2f45', 0.0); g.add(L.hemi);
  L.sun = new THREE.DirectionalLight('#fff1d0', 0.0); L.sun.position.set(wx + 0.8, 4.2, Z0 - 4.5); L.sun.target.position.set(wx, 0, 0.3); g.add(L.sun, L.sun.target);
  L.monitor = new THREE.PointLight('#5fb4ff', 0, 5, 1.2); L.monitor.position.set(1.15, 1.3, -1.6); g.add(L.monitor);
  L.ceil = new THREE.PointLight('#cfdcff', 0, 8, 1.2); L.ceil.position.set(0, 2.3, 0.2); g.add(L.ceil);
  L.door = new THREE.SpotLight('#fffbe8', 0, 14, 0.95, 0.6, 0.8); L.door.position.set((DOORW.x0 + DOORW.x1) / 2, 1.9, Z1 + 0.9); L.door.target.position.set(0.6, 0.6, -1.0); g.add(L.door, L.door.target);
  return { g, setCurtains, curtains, boxes, doorHinge, handle, monTex, monCv, screen, messItems, pl, plDead, L, outside, bright, coat };
}
const lerpN = (a, b, x) => a + (b - a) * x;

export function buildFlat(scene) {
  const root = group(scene);
  const S = studio(root);
  root.traverse((o) => { if (o.isMesh && !(o.material && o.material.isMeshBasicMaterial)) { o.castShadow = true; o.receiveShadow = true; } });
  const sun = S.L.sun; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 14 });
  const dl = S.L.door; dl.castShadow = true; dl.shadow.mapSize.set(1024, 1024); dl.shadow.bias = -0.0008; dl.shadow.normalBias = 0.02;
  const ml = S.L.monitor; ml.castShadow = true; ml.shadow.mapSize.set(512, 512); ml.shadow.bias = -0.002; ml.shadow.camera.near = 0.05;
  return S;
}
