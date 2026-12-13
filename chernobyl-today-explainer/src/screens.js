// Screens made to look like the real kind of thing (generic, no real product names):
//   droneMap      -> a survey drone's ground station: flight lines and a dose-rate map building up
//   craneConsole  -> the remote desk for the cranes under the shelter: camera views, load, position
//   robotFeed     -> overlay for a robot's camera picture (drawn over the 3D view)
import { W, H } from './timeline.js';
import { C, text, textW, plate, rect, frame, line, clamp01, hash, fract } from './hud.js';

const pad2 = (n) => String(Math.floor(n)).padStart(2, '0');
const clock = (base, t) => { const s = base + Math.floor(t); return `${pad2((s / 3600) % 24)}:${pad2((s / 60) % 60)}:${pad2(s % 60)}`; };

function windowFrame(ctx, x, y, w, h, title, right) {
  plate(ctx, x, y, w, h, C.term, { border: 4, shadow: 10, stroke: C.dim });
  rect(ctx, x + 4, y + 4, w - 8, 44, '#252b36');
  text(ctx, title, x + 20, y + 16, 2, C.white);
  if (right) text(ctx, right, x + w - 20 - textW(right, 2), y + 16, 2, C.grey);
}

// dose colours from low to high, as such maps usually use
const DOSE = ['#2f7d4a', '#7fc24a', '#ffe23d', '#ff9a2a', '#e8413c', '#c0309a'];

/** p = 0..1 how much of the survey has been flown */
export function droneMap(ctx, t, p = 1, y0 = 330) {
  const x = 40, w = 1000, h = 1180;
  windowFrame(ctx, x, y0, w, h, 'UAV-2  GAMMA SURVEY', 'REC ' + clock(6 * 3600 + 42 * 60, t));
  // ---- the map: a plan of the plant with a dose-rate grid laid over it ----
  const mx = x + 24, my = y0 + 68, mw = 700, mh = 820, cell = 20, nx = mw / cell, ny = mh / cell;
  rect(ctx, mx, my, mw, mh, '#161b22');
  const P = (u, v) => [mx + u * mw, my + v * mh];
  const bl = (u0, v0, u1, v1, col) => { const a = P(u0, v0), b = P(u1, v1); rect(ctx, a[0], a[1], b[0] - a[0], b[1] - a[1], col); };
  bl(0.0, 0.62, 1, 0.78, '#2a313d'); bl(0.0, 0.56, 1, 0.62, '#303846');                 // turbine hall, tank strip
  bl(0.05, 0.3, 0.3, 0.56, '#394252'); bl(0.3, 0.33, 0.52, 0.56, '#343c4a'); bl(0.52, 0.3, 0.8, 0.56, '#394252'); bl(0.8, 0.36, 0.88, 0.52, '#303846');
  const core = [0.665, 0.43];
  // the survey flies up and down in lanes ("lawnmower" pattern); cells are filled as it passes
  const lanes = 18, done = p * lanes, lane = Math.min(lanes - 1, Math.floor(done)), fr = done - lane;
  const lx = (i) => 0.03 + (i + 0.5) * (0.94 / lanes);
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const u = (i + 0.5) / nx, v = (j + 0.5) / ny, li = (u - 0.03) / (0.94 / lanes);
    const vdone = Math.floor(li) < lane ? true : Math.floor(li) === lane ? (lane % 2 ? v > 1 - fr : v < fr) : false;
    if (!vdone || li < 0 || li >= lanes) continue;
    // plume shape: strongest at the open reactor, a tongue of debris to the north-west
    const dx = u - core[0], dy = (v - core[1]) * 1.15, d = Math.hypot(dx, dy);
    const tongue = Math.exp(-((dx - 0.1) ** 2 * 40 + (dy + 0.16) ** 2 * 60)) * 0.5;
    const val = Math.exp(-d * 9) + tongue + (hash(i, j) - 0.5) * 0.06;
    const k = val > 0.62 ? 5 : val > 0.4 ? 4 : val > 0.24 ? 3 : val > 0.13 ? 2 : val > 0.06 ? 1 : 0;
    ctx.globalAlpha = k === 0 ? 0.4 : 0.8; rect(ctx, mx + i * cell + 1, my + j * cell + 1, cell - 2, cell - 2, DOSE[k]); ctx.globalAlpha = 1;
  }
  // flight lines flown so far, and the drone
  for (let i = 0; i <= lane; i++) { const a = P(lx(i), 0.02), b = P(lx(i), 0.98); const f = i < lane ? 1 : fr; const y1 = i % 2 ? b[1] - (b[1] - a[1]) * f : a[1] + (b[1] - a[1]) * f; rect(ctx, a[0] - 1, Math.min(i % 2 ? b[1] : a[1], y1), 2, Math.abs(y1 - (i % 2 ? b[1] : a[1])), 'rgba(244,241,230,0.55)'); }
  const dpos = P(lx(lane), lane % 2 ? 0.98 - 0.96 * fr : 0.02 + 0.96 * fr);
  rect(ctx, dpos[0] - 10, dpos[1] - 10, 20, 20, C.dark); rect(ctx, dpos[0] - 6, dpos[1] - 6, 12, 12, C.white);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rect(ctx, dpos[0] + sx * 14 - 4, dpos[1] + sy * 14 - 4, 8, 8, C.cyan);
  frame(ctx, mx, my, mw, mh, C.dim, 4);
  text(ctx, 'N', mx + mw - 34, my + 14, 3, C.white); rect(ctx, mx + mw - 26, my + 44, 6, 30, C.white);
  rect(ctx, mx + 20, my + mh - 30, 100, 6, C.white); text(ctx, '100 m', mx + 20, my + mh - 54, 2, C.white);
  text(ctx, 'UNIT 4', P(0.6, 0.3)[0], P(0.6, 0.265)[1], 2, C.white, C.dark); text(ctx, 'UNIT 3', P(0.1, 0.3)[0], P(0.1, 0.265)[1], 2, C.grey, C.dark);
  // ---- side panel: telemetry ----
  const sx = mx + mw + 20, sw = w - mw - 68;
  const row = (i, label, value, col = C.white) => { const yy = my + i * 74; rect(ctx, sx, yy, sw, 64, '#1a1f29'); text(ctx, label, sx + 12, yy + 8, 2, C.grey); text(ctx, value, sx + 12, yy + 32, 3, col); };
  row(0, 'ALTITUDE', '60 m'); row(1, 'SPEED', '5.0 m/s'); row(2, 'BATTERY', `${Math.round(81 - p * 38)} %`, p > 0.8 ? C.amber : C.green);
  row(3, 'LINK', '-63 dBm', C.green); row(4, 'GPS', '17 SAT', C.green); row(5, 'LANE', `${lane + 1} / ${lanes}`);
  row(6, 'COVERED', `${Math.round(p * 100)} %`, C.cyan);
  // legend
  const ly = my + 7 * 74 + 10; text(ctx, 'DOSE RATE', sx, ly, 2, C.grey); text(ctx, 'at 1 m, est.', sx, ly + 22, 2, C.dim);
  DOSE.slice().reverse().forEach((c2, i) => { rect(ctx, sx, ly + 52 + i * 30, 30, 24, c2); text(ctx, ['VERY HIGH', 'HIGH', 'RAISED', 'ELEVATED', 'LOW', 'NORMAL'][i], sx + 40, ly + 56 + i * 30, 2, C.white); });
  // ---- bottom strip: live reading and its history ----
  const by = my + mh + 16, bh = h - (by - y0) - 20;
  rect(ctx, mx, by, w - 48, bh, '#1a1f29');
  text(ctx, 'LIVE READING', mx + 14, by + 12, 2, C.grey);
  const dx = (dpos[0] - mx) / mw - core[0], dy = ((dpos[1] - my) / mh - core[1]) * 1.15, live = Math.exp(-Math.hypot(dx, dy) * 9);
  const lvl = live > 0.62 ? 5 : live > 0.4 ? 4 : live > 0.24 ? 3 : live > 0.13 ? 2 : live > 0.06 ? 1 : 0;
  text(ctx, ['NORMAL', 'LOW', 'ELEVATED', 'RAISED', 'HIGH', 'VERY HIGH'][lvl], mx + 14, by + 40, 4, DOSE[Math.max(1, lvl)]);
  text(ctx, 'NO CREW ON SITE', mx + 14, by + 92, 2, C.green);
  for (let i = 0; i < 60; i++) { const v = 0.12 + 0.8 * Math.abs(Math.sin(i * 0.37 + Math.floor(p * 40) * 0.3)) * hash(i, 3); rect(ctx, mx + 420 + i * 9, by + bh - 14 - v * (bh - 40), 6, v * (bh - 40), DOSE[Math.min(5, Math.floor(v * 6))]); }
  text(ctx, 'LAST 60 s', mx + 420, by + 12, 2, C.grey);
}

/** The remote crane desk. load in tonnes; pos = trolley position 0..1 */
export function craneConsole(ctx, t, load = 18.4, pos = 0.4, y0 = 330) {
  const x = 40, w = 1000, h = 1180;
  windowFrame(ctx, x, y0, w, h, 'MAIN CRANE 1  REMOTE DESK', clock(10 * 3600 + 14 * 60, t));
  // four camera views (grey pictures with a hook and a load), like a real crane CCTV wall
  const cams = ['TROLLEY DOWN', 'HOOK', 'NORTH WALL', 'WORK AREA'];
  cams.forEach((name, i) => {
    const cx = x + 24 + (i % 2) * 480, cy = y0 + 68 + Math.floor(i / 2) * 340, cw = 464, ch = 324;
    rect(ctx, cx, cy, cw, ch, '#20242b');
    for (let k = 0; k < 90; k++) { const hx = hash(k, i * 7 + 1), hy = hash(k, i * 7 + 2); rect(ctx, cx + hx * (cw - 40), cy + 40 + hy * (ch - 80), 16 + hash(k, 3) * 60, 8 + hash(k, 4) * 30, ['#2b3038', '#333944', '#3b424e', '#272b33'][k % 4]); }
    if (i === 0) { rect(ctx, cx + 200, cy + 120, 70, 70, '#8a8f98'); frame(ctx, cx + 180, cy + 100, 110, 110, C.yellow, 4); rect(ctx, cx + 232, cy, 6, 120, '#15181d'); }
    if (i === 1) { rect(ctx, cx + 226, cy, 12, 150, '#15181d'); rect(ctx, cx + 190, cy + 150, 84, 50, C.yellow); rect(ctx, cx + 150, cy + 200, 164, 70, '#6d7078'); rect(ctx, cx + 150, cy + 200, 164, 8, '#8a4b32'); }
    if (i === 2) { for (let k = 0; k < 7; k++) rect(ctx, cx + 30 + k * 60, cy + 60, 8, ch - 60, '#4b4d54'); rect(ctx, cx, cy + 150, cw, 10, '#5e3324'); }
    if (i === 3) { rect(ctx, cx + 120, cy + 190, 220, 90, '#4b4d54'); rect(ctx, cx + 60, cy + 250, 60, 40, C.yellow); rect(ctx, cx + 120, cy + 236, 70, 10, C.yellow); }
    // radiation makes white speckles on a camera sensor; show a few, changing every frame
    for (let k = 0; k < 26; k++) rect(ctx, cx + hash(k + Math.floor(t * 15) * 31, i) * cw, cy + hash(k, i + Math.floor(t * 15) * 17) * ch, 4, 4, '#d8dce4');
    rect(ctx, cx, cy, cw, 28, 'rgba(6,7,12,0.7)'); text(ctx, `CAM ${i + 1}  ${name}`, cx + 8, cy + 6, 2, C.white);
    rect(ctx, cx + cw - 26, cy + 8, 12, 12, Math.floor(t * 2) % 2 ? C.red : '#5a1a18');
    frame(ctx, cx, cy, cw, ch, i === 1 ? C.yellow : C.dim, 4);
  });
  // ---- instruments ----
  const iy = y0 + 68 + 680 + 16;
  const boxw = 304, gap = 20, bxs = [x + 24, x + 24 + boxw + gap, x + 24 + 2 * (boxw + gap)];
  const panel = (i, title) => { rect(ctx, bxs[i], iy, boxw, 250, '#1a1f29'); text(ctx, title, bxs[i] + 12, iy + 10, 2, C.grey); };
  panel(0, 'LOAD');
  const ld = load + Math.sin(t * 6) * 0.1;
  text(ctx, ld.toFixed(1), bxs[0] + 12, iy + 44, 6, C.white); text(ctx, 't', bxs[0] + 12 + textW(ld.toFixed(1), 6) + 12, iy + 68, 3, C.grey);
  rect(ctx, bxs[0] + 12, iy + 118, boxw - 24, 26, '#0d1016'); rect(ctx, bxs[0] + 12, iy + 118, (boxw - 24) * (ld / 50), 26, C.green); rect(ctx, bxs[0] + 12 + (boxw - 24) * 0.9, iy + 112, 4, 38, C.red);
  text(ctx, '0', bxs[0] + 12, iy + 156, 2, C.grey); text(ctx, '50 t MAX', bxs[0] + boxw - 12 - textW('50 t MAX', 2), iy + 156, 2, C.grey);
  text(ctx, 'WITHIN LIMIT', bxs[0] + 12, iy + 200, 2, C.green);
  panel(1, 'POSITION');
  const rows = [['BRIDGE', `${(62.4).toFixed(1)} m`], ['TROLLEY', `${(pos * 96).toFixed(1)} m`], ['HOOK', `${(31.2 + Math.sin(t) * 0.2).toFixed(1)} m`], ['SWING', '0.3 deg']];
  rows.forEach(([a, b], i) => { text(ctx, a, bxs[1] + 12, iy + 44 + i * 44, 2, C.grey); text(ctx, b, bxs[1] + boxw - 12 - textW(b, 3), iy + 38 + i * 44, 3, C.white); });
  panel(2, 'STATUS');
  [['LINK', 'OK', C.green], ['INTERLOCKS', 'OK', C.green], ['WIND INSIDE', 'N/A', C.grey], ['AREA DOSE', 'HIGH', C.amber], ['PEOPLE INSIDE', '0', C.green]].forEach(([a, b, col], i) => { text(ctx, a, bxs[2] + 12, iy + 44 + i * 40, 2, C.grey); text(ctx, b, bxs[2] + boxw - 12 - textW(b, 2), iy + 44 + i * 40, 2, col); });
  // ---- bottom line: mode and the two joystick axes ----
  const by = iy + 266; rect(ctx, x + 24, by, w - 48, h - (by - y0) - 20, '#1a1f29');
  text(ctx, 'MODE: MANUAL, SLOW', x + 40, by + 16, 3, C.yellow);
  text(ctx, 'OPERATOR 2 OF 2   CONTROL ROOM, 300 m AWAY', x + 40, by + 56, 2, C.grey);
  for (const [k, lab] of [[0, 'L'], [1, 'R']]) { const jx = x + w - 230 + k * 100, jy = by + 14; frame(ctx, jx, jy, 76, 76, C.dim, 4); rect(ctx, jx + 30 + Math.sin(t * 1.3 + k) * 14, jy + 30 + Math.cos(t * 0.9 + k) * 10, 16, 16, C.cyan); text(ctx, lab, jx + 30, jy + 82, 2, C.grey); }
}

/** Overlay for a robot's camera view: drawn over the 3D picture. */
export function robotFeed(ctx, t, dose = 'VERY HIGH') {
  const g = 'rgba(244,241,230,0.9)';
  for (const [x, y, sx, sy] of [[60, 330, 1, 1], [W - 60, 330, -1, 1], [60, 1500, 1, -1], [W - 60, 1500, -1, -1]]) { rect(ctx, Math.min(x, x + sx * 80), y - 3, 80, 6, g); rect(ctx, x - 3, Math.min(y, y + sy * 80), 6, 80, g); }
  rect(ctx, W / 2 - 40, 915 - 2, 80, 4, g); rect(ctx, W / 2 - 2, 915 - 40, 4, 80, g);
  rect(ctx, 60, 350, 520, 40, 'rgba(6,7,12,0.7)'); rect(ctx, 76, 362, 16, 16, Math.floor(t * 2) % 2 ? C.red : '#5a1a18'); text(ctx, 'ROBOT 1  ARM CAMERA', 104, 362, 2, C.white);
  text(ctx, clock(9 * 3600 + 3 * 60, t), W - 80 - textW('00:00:00', 2), 362, 2, C.white, C.dark);
  rect(ctx, 60, 1420, 440, 64, 'rgba(6,7,12,0.7)'); text(ctx, 'DOSE RATE', 76, 1430, 2, C.grey); text(ctx, dose, 76, 1454, 3, C.amber);
  rect(ctx, W - 420, 1420, 360, 64, 'rgba(6,7,12,0.7)'); text(ctx, 'SIGNAL', W - 404, 1430, 2, C.grey);
  for (let i = 0; i < 5; i++) rect(ctx, W - 404 + i * 22, 1474 - (i + 1) * 5, 16, (i + 1) * 5, i < 3 ? C.green : C.dim);
  text(ctx, 'CABLE 84 m', W - 262, 1454, 2, C.white);
  for (let k = 0; k < 70; k++) rect(ctx, hash(k + Math.floor(t * 15) * 31, 5) * W, 320 + hash(k, 9 + Math.floor(t * 15) * 17) * 1200, 6, 6, '#e8ecf2');
}
