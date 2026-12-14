// The phone: a made-up model with no logo and no brand. Built in millimetres, then scaled
// (PHONE.scale) so it sits right in a blocky hand. Origin at its middle, screen facing +z,
// top edge +y. A pill-shaped cut-out at the top of the screen holds the face unlock parts:
// infrared camera, flood illuminator, proximity sensor, front camera and dot projector.
// Inside: the board with the main chip, the battery, cameras. The frame and back are the
// "shell" that can turn see-through.
import * as THREE from 'three';
import { PAL, partMaterial, pictureMaterial } from './materials.js';
import { Kit, cy, blk, bx, ringGeo, merge } from './geo.js';

export const PHONE = {
  W: 71.5, H: 147, D: 7.8, R: 10,
  scale: 0.0021,                                   // 1 mm of phone = 2.1 mm in the world: it suits the chunky hands
  pill: { y: 63.6, w: 36, h: 9.5 },
  parts: { ir: -12.2, flood: -5.6, prox: -1.6, cam: 4.6, dots: 12.2 },   // x positions along the pill
  chip: [-6, 44],                                  // the main chip on the board (x, y)
};
const FRONT = PHONE.D / 2;                         // z of the frame's front edge

function roundRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function pillPath(cx, cy, w, h) {
  const p = new THREE.Path(), r = h / 2;
  p.moveTo(cx - w / 2 + r, cy - r); p.lineTo(cx + w / 2 - r, cy - r);
  p.absarc(cx + w / 2 - r, cy, r, -Math.PI / 2, Math.PI / 2, false);
  p.lineTo(cx - w / 2 + r, cy + r);
  p.absarc(cx - w / 2 + r, cy, r, Math.PI / 2, Math.PI * 1.5, false);
  return p;
}
const slab = (shape, z0, z1, curve = 6) => new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, curveSegments: curve }).translate(0, 0, z0);

// ---- what the screen shows (a canvas each) ----
const SW = 288, SH = 608;
function screenCanvas(kind) {
  const c = document.createElement('canvas'); c.width = SW; c.height = SH;
  const g = c.getContext('2d');
  const sx = SW / 68, sy = SH / 144;                      // pixels per mm
  // wallpaper: a night sky over hills, made up
  const sky = g.createLinearGradient(0, 0, 0, SH);
  sky.addColorStop(0, '#1b1f4a'); sky.addColorStop(0.55, '#4a3a7a'); sky.addColorStop(1, '#d0708a');
  g.fillStyle = sky; g.fillRect(0, 0, SW, SH);
  g.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 40; i++) { const x = (i * 97) % SW, y = (i * 61) % (SH * 0.5); g.fillRect(x, y, 2, 2); }
  g.fillStyle = '#2a2050'; g.beginPath(); g.moveTo(0, SH * 0.78); for (let x = 0; x <= SW; x += 8) g.lineTo(x, SH * 0.74 + Math.sin(x * 0.025) * 18); g.lineTo(SW, SH); g.lineTo(0, SH); g.fill();
  g.fillStyle = '#18143a'; g.beginPath(); g.moveTo(0, SH * 0.86); for (let x = 0; x <= SW; x += 8) g.lineTo(x, SH * 0.84 + Math.sin(x * 0.04 + 2) * 14); g.lineTo(SW, SH); g.lineTo(0, SH); g.fill();
  const font = (w, px) => `${w} ${px}px Inter, Helvetica, Arial, sans-serif`;
  // status bar
  g.fillStyle = '#ffffff'; g.font = font(600, 16); g.textBaseline = 'middle';
  g.fillText('23:47', 22, 26);
  for (let i = 0; i < 4; i++) g.fillRect(SW - 92 + i * 7, 30 - 4 - i * 3, 5, 4 + i * 3);           // signal
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(SW - 50, 19, 26, 13); g.fillRect(SW - 48, 21, 18, 9); g.fillRect(SW - 23, 23, 3, 5);   // battery
  if (kind === 'home') {
    // home screen: rows of made-up app icons (plain coloured shapes, no real apps)
    const cols = ['#ff6a5a', '#ffc24a', '#5ad08a', '#4aa8ff', '#a86aff', '#ff7ac8', '#50d6d6', '#f0f0f0'];
    for (let r = 0; r < 5; r++) for (let k = 0; k < 4; k++) {
      const x = 26 + k * 64, y = 70 + r * 84, col = cols[(r * 4 + k * 3) % cols.length];
      g.fillStyle = col; g.beginPath(); g.roundRect(x, y, 44, 44, 11); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      const s = (r + k) % 4;
      if (s === 0) { g.beginPath(); g.arc(x + 22, y + 22, 10, 0, Math.PI * 2); g.fill(); }
      else if (s === 1) g.fillRect(x + 12, y + 14, 20, 16);
      else if (s === 2) { g.beginPath(); g.moveTo(x + 12, y + 32); g.lineTo(x + 22, y + 12); g.lineTo(x + 32, y + 32); g.fill(); }
      else { g.fillRect(x + 12, y + 12, 8, 20); g.fillRect(x + 24, y + 18, 8, 14); }
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(x + 6, y + 50, 32, 4);
    }
    g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.roundRect(14, SH - 110, SW - 28, 70, 24); g.fill();
    for (let k = 0; k < 4; k++) { g.fillStyle = ['#5ad08a', '#4aa8ff', '#ffc24a', '#ff6a5a'][k]; g.beginPath(); g.roundRect(30 + k * 64, SH - 97, 44, 44, 11); g.fill(); }
  } else {
    // lock screen: padlock, big clock, date, the swipe bar
    const open = kind === 'open', fail = kind === 'fail';
    const lx = SW / 2, ly = 78;
    g.strokeStyle = fail ? '#ff8a8a' : '#ffffff'; g.lineWidth = 5; g.beginPath();
    if (open) g.arc(lx + 9, ly - 6, 9, Math.PI, Math.PI * 1.9); else g.arc(lx, ly - 6, 9, Math.PI, 0);
    g.stroke();
    if (!open) { g.beginPath(); g.moveTo(lx - 9, ly - 6); g.lineTo(lx - 9, ly + 2); g.moveTo(lx + 9, ly - 6); g.lineTo(lx + 9, ly + 2); g.stroke(); }
    else { g.beginPath(); g.moveTo(lx, ly - 6); g.lineTo(lx, ly + 2); g.stroke(); }
    g.fillStyle = fail ? '#ff8a8a' : '#ffffff'; g.beginPath(); g.roundRect(lx - 14, ly, 28, 22, 4); g.fill();
    g.fillStyle = '#ffffff'; g.textAlign = 'center';
    g.font = font(500, 20); g.fillText(fail ? 'Not recognised' : open ? 'Unlocked' : 'Monday 14 December', SW / 2, 136);
    g.font = font(300, 96); g.fillText('23:47', SW / 2, 214);
    g.font = font(500, 15); g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillText(fail ? 'Enter passcode' : 'Swipe up to open', SW / 2, SH - 64);
    for (const x of [46, SW - 46]) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(x, SH - 110, 24, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.fillRect(x - 5, SH - 120, 10, 18); }
    g.textAlign = 'left';
  }
  g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(SW / 2 - 60, SH - 26, 120, 6, 3); g.fill();     // home bar
  // the pill cut-out area (the hole is real in 3D, this just keeps its edge dark)
  g.fillStyle = '#000'; const P = PHONE.pill;
  g.beginPath(); g.roundRect(SW / 2 - (P.w / 2 + 0.6) * sx, (72 - P.y - P.h / 2 - 0.6) * sy, (P.w + 1.2) * sx, (P.h + 1.2) * sy, (P.h / 2 + 0.6) * sy); g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;
  return tex;
}

export function buildPhone() {
  const root = new THREE.Group();
  const P = PHONE, k = new Kit(), shellKit = new Kit(), inner = new THREE.Group(), shell = new THREE.Group();
  root.add(inner); root.add(shell);
  shell.layers.enable(1);
  // ---- the shell: satin frame and frosted back glass ----
  shellKit.add(P.frame ?? PAL.frame, slab(roundRect(P.W, P.H, P.R), -FRONT, FRONT, 8));
  shellKit.add(PAL.back, slab(roundRect(P.W - 1.2, P.H - 1.2, P.R - 0.6), -FRONT - 0.45, -FRONT + 0.3, 8));
  // camera bump on the back (two lenses and a flash, a made-up layout)
  const bump = slab(roundRect(26, 40, 7), -FRONT - 1.6, -FRONT + 0.1, 6).translate(-P.W / 2 + 18, P.H / 2 - 25, 0);
  shellKit.add(PAL.back, bump);
  for (const [x, y] of [[-P.W / 2 + 18, P.H / 2 - 15], [-P.W / 2 + 18, P.H / 2 - 33]]) {
    shellKit.add(PAL.frameDark, ringGeo(4.6, 6.0, 1.0, x, y, -FRONT - 2.4, 'z', 16));
    shellKit.add(PAL.lens, cy(4.6, 4.6, 0.6, x, y, -FRONT - 1.9, 'z', 16));
  }
  shellKit.add(PAL.paper, cy(1.6, 1.6, 0.5, -P.W / 2 + 27, P.H / 2 - 24, -FRONT - 1.85, 'z', 8));      // flash
  // buttons on the sides
  shellKit.add(PAL.frameDark, blk(P.W / 2 - 0.2, P.W / 2 + 0.7, 18, 40, -1.6, 1.6));                     // power
  for (const y of [22, 40]) shellKit.add(PAL.frameDark, blk(-P.W / 2 - 0.7, -P.W / 2 + 0.2, y, y + 12, -1.6, 1.6));   // volume
  shellKit.add(PAL.glassBlack, blk(-5, 5, -P.H / 2 - 0.3, -P.H / 2 + 0.5, -1.3, 1.3));                   // charging port
  for (let i = 0; i < 6; i++) shellKit.add(PAL.glassBlack, cy(0.6, 0.6, 1.2, 10 + i * 2.4, -P.H / 2 + 0.2, 0, 'y', 6));   // speaker holes
  shellKit.build(shell);
  shell.traverse((o) => o.layers.enable(1));

  // ---- the screen: glass with a pill-shaped hole cut in it ----
  const scr = roundRect(P.W - 3.4, P.H - 3.4, P.R - 1.7);
  scr.holes.push(pillPath(0, P.pill.y, P.pill.w, P.pill.h));
  const sg = slab(scr, FRONT - 0.3, FRONT + 0.35, 10);
  const uv = sg.attributes.uv, pos = sg.attributes.position;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 34) / 68, (pos.getY(i) + 72) / 144);
  const screens = { lock: screenCanvas('lock'), open: screenCanvas('open'), home: screenCanvas('home'), fail: screenCanvas('fail') };
  const screenMat = pictureMaterial(screens.lock, PAL.glassBlack, { glow: 0.55 });
  const screen = new THREE.Mesh(sg, screenMat); screen.frustumCulled = false; shell.add(screen); screen.layers.enable(1);

  // ---- the parts in the cut-out, sunk just below the glass ----
  const zc = FRONT - 0.05, yc = P.pill.y, X = P.parts;
  k.add(PAL.glassBlack, blk(-P.pill.w / 2 + 0.3, P.pill.w / 2 - 0.3, yc - P.pill.h / 2 + 0.3, yc + P.pill.h / 2 - 0.3, FRONT - 1.4, zc), { flat: true });   // the dark well
  const lensUnit = (x, ring, lensR, col, apR, apCol) => {
    k.add(PAL.lensRing, ringGeo(lensR, ring, 0.25, x, yc, zc, 'z', 20));
    k.add(col, cy(lensR, lensR, 0.12, x, yc, zc + 0.06, 'z', 20));
    k.add(apCol, cy(apR, apR, 0.1, x, yc, zc + 0.17, 'z', 16), { flat: true });
  };
  lensUnit(X.ir, 2.6, 1.9, PAL.lensIR, 0.85, PAL.glassBlack);            // infrared camera
  lensUnit(X.cam, 3.1, 2.3, PAL.lens, 1.0, PAL.glassBlack);              // front camera
  lensUnit(X.dots, 2.5, 1.8, PAL.dotLens, 0.7, 0x401020);               // dot projector
  // flood illuminator: a square window over a tiny grid of emitters
  k.add(PAL.lensRing, blk(X.flood - 1.7, X.flood + 1.7, yc - 1.7, yc + 1.7, zc, zc + 0.2));
  k.add(PAL.flood, blk(X.flood - 1.3, X.flood + 1.3, yc - 1.3, yc + 1.3, zc + 0.2, zc + 0.3));
  k.add(PAL.lensRing, blk(X.prox - 0.8, X.prox + 0.8, yc - 0.8, yc + 0.8, zc, zc + 0.2));                  // proximity sensor
  k.add(PAL.lensIR, blk(X.prox - 0.5, X.prox + 0.5, yc - 0.5, yc + 0.5, zc + 0.2, zc + 0.3));
  // the speaker slit in the top edge of the glass
  k.add(PAL.glassBlack, blk(-9, 9, P.H / 2 - 2.3, P.H / 2 - 1.5, FRONT - 0.2, FRONT + 0.45), { flat: true });
  // lights that switch on: the flood emitters, the dot projector's laser, glints on the lenses
  const lights = {};
  const L = (name, color, geo) => { const m = new THREE.Mesh(geo, partMaterial(color, { emissive: 0.9, dark: 0 })); m.visible = false; root.add(m); lights[name] = m; return m; };
  L('flood', 0xd8b8ff, merge([...Array(9)].map((_, i) => blk(X.flood - 0.95 + (i % 3) * 0.75, X.flood - 0.55 + (i % 3) * 0.75, yc - 0.95 + Math.floor(i / 3) * 0.75, yc - 0.55 + Math.floor(i / 3) * 0.75, zc + 0.3, zc + 0.36))));
  L('laser', PAL.dot, blk(X.dots - 0.4, X.dots + 0.4, yc - 0.4, yc + 0.4, zc + 0.27, zc + 0.33));
  for (const [x, r] of [[X.ir, 0.5], [X.cam, 0.6], [X.dots, 0.45]]) k.add(PAL.white, blk(x - r - 0.5, x - r, yc + r, yc + r + 0.5, zc + 0.19, zc + 0.24), { emissive: 0.5 }, 'glint');

  // ---- inside (seen from the front once the screen is see-through): battery, board, chips, cameras ----
  k.add(PAL.battery, blk(-30, 30, -66, 6, -3.0, 1.6));
  k.add(PAL.batteryLabel, blk(-26, 26, -60, 0, 1.6, 1.75));
  for (let i = 0; i < 4; i++) k.add(PAL.white, blk(-22, -22 + 30 - i * 6, -10 - i * 6, -8 - i * 6, 1.75, 1.8));
  k.add(PAL.board, blk(-32, 32, 10, 70, -0.2, 0.8));
  k.add(PAL.boardDark, blk(14, 32, 10, 70, 0.8, 0.95));
  const [cx, cyy] = P.chip;
  k.add(PAL.chip, blk(cx - 8, cx + 8, cyy - 8, cyy + 8, 0.8, 1.9));                           // main chip
  k.add(PAL.chipLid, blk(cx - 6.5, cx + 6.5, cyy - 6.5, cyy + 6.5, 1.9, 2.15));               // its metal lid
  k.add(PAL.chip, blk(cx + 11, cx + 19, cyy - 6, cyy + 6, 0.95, 1.7));                        // memory
  k.add(PAL.chip, blk(cx - 4, cx + 6, cyy - 22, cyy - 13, 0.8, 1.4));                         // power chip
  for (let i = 0; i < 10; i++) k.add(i % 3 ? PAL.copper : PAL.white, blk(cx - 18 + (i % 5) * 3.4, cx - 16 + (i % 5) * 3.4, cyy + 12 + Math.floor(i / 5) * 3, cyy + 13.2 + Math.floor(i / 5) * 3, 0.8, 1.15));   // tiny parts
  k.add(PAL.frameDark, blk(16, 30, 14, 26, 0.95, 1.6));                                         // a shield can
  k.add(PAL.pin, blk(-6, 6, 10.5, 14, 0.8, 1.2));                                               // battery connector
  for (const y of [P.H / 2 - 15, P.H / 2 - 33]) k.add(PAL.frameDark, cy(5.2, 5.2, 3.0, -P.W / 2 + 18, y, -1.5, 'z', 16));   // camera modules
  // the face unlock module behind the cut-out
  k.add(PAL.frameDark, blk(-17, 17, yc - 3.5, yc + 3.5, FRONT - 3.4, FRONT - 1.4));
  for (const x of [X.ir, X.cam, X.dots]) k.add(PAL.chip, cy(2.2, 2.2, 2.0, x, yc, FRONT - 2.4, 'z', 12));
  k.add(PAL.copper, blk(-10, 10, yc - 6, yc - 3.5, FRONT - 3.0, FRONT - 2.4));                // its ribbon cable
  k.build(inner);

  root.scale.setScalar(P.scale);
  const v = new THREE.Vector3();
  const api = {
    root, shell, screen, lights,
    /** which picture the screen shows, and how bright it is */
    setScreen(kind, fade = 1) { screenMat.uniforms.uMap.value = screens[kind]; screenMat.uniforms.uFade.value = fade; },
    /** a point given in phone millimetres, in the world */
    at(x, y, z) { root.updateMatrixWorld(true); return v.set(x, y, z).applyMatrix4(root.matrixWorld).toArray(); },
    setGhost(on) { shell.traverse((o) => { if (o.material) { o.material.uniforms.uAlpha.value = on ? 0.0 : 1; } }); },
  };
  return api;
}
