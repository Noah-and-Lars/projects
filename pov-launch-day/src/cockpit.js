// The cockpit: hull, window frame, panels and every switch, light, dial and screen.
// drawCockpit(ctx, S) draws it from a plain state S (built in frame.js), so any moment can be drawn alone.
import { REG, C, clamp, lerp, mixHex, hash, vnoise, text, textW, rr, circle, screw, plate, bracket, toggle, guard, knob, breaker, gauge, annun, MONO, SANS } from './draw.js';
import { WIN, winPath, drawWindowView, drawWindowFrame, windowBolts } from './window.js';

// Where things are (the hands aim at these points).
export const L = {
  toggles: { y: 1192, items: [
    { id: 'telem', x: 196, label: 'TELEM', s: 1 },
    { id: 'pumpA', x: 290, label: 'PUMP A', s: 1 },
    { id: 'pumpB', x: 384, label: 'PUMP B', s: 0 },
    { id: 'cool1', x: 478, label: 'COOL 1', s: 1 },
    { id: 'cool2', x: 572, label: 'COOL 2', s: 0 },
  ] },
  seq: { x: 670, y: 1192 },          // guarded SEQ ARM (yellow/black)
  abort: { x: 800, y: 1192 },        // guarded ABORT (red)
  display: { x: 100, y: 1196 },       // rotary DISPLAY mode knob
  evtBtn: { x: 822, y: 1030 },       // EVENT TIMER start button
  mCaution: { x: 962, y: 1018 },
  mAlarm: { x: 962, y: 930 },
  rhc: { x: 800, y: 1560 },          // hand controller grip
  clip: { x: 186, y: 1500 },         // checklist
};

const fmt2 = (n) => String(Math.floor(n)).padStart(2, '0');

function hull(ctx, S) {
  ctx.fillStyle = C.hull; ctx.fillRect(-600, -600, 2280, 3120);
  // padded wall quilting and ribs
  ctx.fillStyle = C.hull2;
  for (let i = 0; i < 6; i++) rr(ctx, -40 + i * 200, -30, 186, 120, 14, C.hull2);
  ctx.fillStyle = C.rib; ctx.fillRect(-80, 100, 1240, 14);
  ctx.fillStyle = C.hull3; ctx.fillRect(-80, 96, 1240, 4);
  for (const x of [20, 1060]) { ctx.fillStyle = C.rib; ctx.fillRect(x - 10, -80, 20, 2080); }
  // overhead light strip
  rr(ctx, 380, 28, 320, 36, 8, C.edge); rr(ctx, 386, 34, 308, 24, 6, mixHex('#c9d6e0', '#ffffff', 0.2));
  for (let i = 1; i < 6; i++) { ctx.fillStyle = '#9aa8b4'; ctx.fillRect(386 + i * 51.3, 34, 2, 24); }
}

function breakerPanel(ctx, x, y, w, h, title, cols, rows, names, pulledSet) {
  plate(ctx, x, y, w, h, { title });
  const gx = (w - 60) / (cols - 1), gy = (h - 90) / Math.max(1, rows - 1) * (rows > 1 ? 1 : 0);
  let k = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++, k++) {
      const bx = x + 30 + c * gx, by = y + 74 + r * gy;
      text(ctx, names[k % names.length], bx, by - 22, { size: 11.5, weight: 700, color: C.label });
      breaker(ctx, bx, by, pulledSet.has(k));
      text(ctx, String([5, 10, 7.5, 15, 5, 20][k % 6]), bx, by + 22, { size: 10, weight: 600, color: C.labelDim });
    }
  }
}

function mfdFrame(ctx, x, y, w, h, title, keys) {
  if (REG.on) REG.list.push({ type: 'mfd', x, y, w, h, keys: keys.length });
  rr(ctx, x - 4, y - 4, w + 8, h + 8, 14, C.edge);
  rr(ctx, x, y, w, h, 12, '#2a2f36');
  rr(ctx, x, y, w - 3, h - 3, 12, '#3a414a');
  rr(ctx, x + 3, y + 3, w - 6, h - 6, 10, '#2f353d');
  // screen
  const sx = x + 16, sy = y + 16, sw = w - 32, sh = h - 76;
  rr(ctx, sx - 3, sy - 3, sw + 6, sh + 6, 6, C.edge);
  rr(ctx, sx, sy, sw, sh, 4, C.screen);
  // soft keys under the screen
  keys.forEach((k, i) => {
    const kx = x + 18 + i * ((w - 36) / keys.length), kw = (w - 36) / keys.length - 8;
    rr(ctx, kx, y + h - 50, kw, 34, 5, C.edge);
    rr(ctx, kx + 2, y + h - 48, kw - 4, 28, 4, '#4b525c');
    rr(ctx, kx + 2, y + h - 48, kw - 4, 6, 3, '#5d6570');
    text(ctx, k, kx + kw / 2, y + h - 31, { size: 11.5, weight: 700, color: C.label });
  });
  text(ctx, title, sx + 10, sy + 16, { size: 14, weight: 600, font: MONO, color: C.cyan, align: 'left' });
  return { sx, sy, sw, sh };
}

// left screen: ascent numbers and the climb graph
function screenAscent(ctx, S) {
  const { sx, sy, sw, sh } = mfdFrame(ctx, 40, 566, 316, 300, 'ASCENT  PG 1', ['ASC', 'TRAJ', 'NAV', 'SYS']);
  const met = S.met, mm = Math.floor(met / 60), ss = met % 60;
  text(ctx, `MET  T+00:${fmt2(mm)}:${fmt2(ss)}`, sx + 10, sy + 42, { size: 19, weight: 500, font: MONO, color: C.green, align: 'left' });
  const rows = [['ALT', S.alt.toFixed(1), 'KM'], ['VEL', String(Math.round(S.vel)).padStart(4, ' '), 'M/S'], ['ACC', S.g.toFixed(2), 'G']];
  rows.forEach(([a, v, u], i) => {
    const yy = sy + 76 + i * 30;
    text(ctx, a, sx + 10, yy, { size: 17, weight: 500, font: MONO, color: C.cyan, align: 'left' });
    text(ctx, v, sx + 150, yy, { size: 21, weight: 500, font: MONO, color: C.white, align: 'right' });
    text(ctx, u, sx + 158, yy, { size: 14, weight: 500, font: MONO, color: C.cyan, align: 'left' });
  });
  // small graph: planned climb (dashed) and the real one so far
  const gx = sx + 212, gy = sy + 56, gw = sw - 222, gh = sh - 70;
  ctx.save(); ctx.strokeStyle = C.screenLine; ctx.lineWidth = 1.5;
  for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(gx, gy + (gh * i) / 4); ctx.lineTo(gx + gw, gy + (gh * i) / 4); ctx.stroke(); }
  for (let i = 0; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(gx + (gw * i) / 3, gy); ctx.lineTo(gx + (gw * i) / 3, gy + gh); ctx.stroke(); }
  const P = (u) => [gx + u * gw, gy + gh - Math.pow(u, 1.6) * gh];
  ctx.setLineDash([4, 4]); ctx.strokeStyle = C.greenDim; ctx.lineWidth = 2; ctx.beginPath();
  for (let i = 0; i <= 30; i++) { const [px, py] = P(i / 30); ctx[i ? 'lineTo' : 'moveTo'](px, py); } ctx.stroke(); ctx.setLineDash([]);
  const now = clamp(S.met / 140);
  ctx.strokeStyle = C.green; ctx.lineWidth = 3; ctx.beginPath();
  for (let i = 0; i <= 30; i++) { const [px, py] = P((i / 30) * now); ctx[i ? 'lineTo' : 'moveTo'](px, py + (i > 0 ? vnoise(i + S.t) * 0.6 : 0)); } ctx.stroke();
  const [hx, hy] = P(now); circle(ctx, hx, hy, 5, C.white);
  ctx.restore();
  // event timer on the bottom line
  text(ctx, 'EVT', sx + 10, sy + sh - 18, { size: 15, weight: 500, font: MONO, color: C.cyan, align: 'left' });
  const evt = S.evt == null ? '--:--' : `${fmt2(S.evt / 60)}:${fmt2(S.evt % 60)}.${Math.floor((S.evt % 1) * 10)}`;
  text(ctx, evt, sx + 56, sy + sh - 18, { size: 17, weight: 500, font: MONO, color: S.evt == null ? C.greenDim : C.amber, align: 'left' });
  text(ctx, 'DNRG', sx + 150, sy + sh - 18, { size: 15, weight: 500, font: MONO, color: C.cyan, align: 'left' });
  text(ctx, (S.alt * 0.55).toFixed(1), sx + 196, sy + sh - 18, { size: 17, weight: 500, font: MONO, color: C.white, align: 'left' });
}

// centre screen: attitude ball
function screenAttitude(ctx, S) {
  const mode = S.disp < 0.5 ? 'LAUNCH' : 'ASCENT';
  const { sx, sy, sw, sh } = mfdFrame(ctx, 382, 566, 316, 300, `ATT  ${mode}`, ['ATT', 'RATE', 'ERR', 'MODE']);
  const cx = sx + sw / 2, cy = sy + sh / 2 + 10, r = 78;
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(S.roll);
  const off = (S.pitch - 60) * 2.2;
  ctx.fillStyle = '#2b6fb3'; ctx.fillRect(-200, -200, 400, 200 + off);
  ctx.fillStyle = '#7a5433'; ctx.fillRect(-200, off, 400, 200);
  ctx.strokeStyle = C.white; ctx.lineWidth = 2;
  for (let p = -30; p <= 30; p += 10) {
    if (!p) continue; const yy = off - p * 2.2, w = p % 20 ? 18 : 34;
    ctx.beginPath(); ctx.moveTo(-w, yy); ctx.lineTo(w, yy); ctx.stroke();
    if (!(p % 20)) { ctx.fillStyle = C.white; ctx.font = `500 11px ${MONO}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(String(Math.round(60 + p)), w + 4, yy); }
  }
  ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-200, off); ctx.lineTo(200, off); ctx.stroke();
  ctx.restore();
  ctx.save(); ctx.strokeStyle = '#8b939b'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  // fixed aircraft symbol
  ctx.strokeStyle = C.amber; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 46, cy); ctx.lineTo(cx - 16, cy); ctx.lineTo(cx, cy + 10); ctx.lineTo(cx + 16, cy); ctx.lineTo(cx + 46, cy); ctx.stroke();
  // roll scale
  ctx.strokeStyle = C.white; ctx.lineWidth = 2;
  for (let a = -60; a <= 60; a += 15) { const an = -Math.PI / 2 + (a * Math.PI) / 180; ctx.beginPath(); ctx.moveTo(cx + Math.cos(an) * (r + 4), cy + Math.sin(an) * (r + 4)); ctx.lineTo(cx + Math.cos(an) * (r + (a % 30 ? 10 : 16)), cy + Math.sin(an) * (r + (a % 30 ? 10 : 16))); ctx.stroke(); }
  const ra = -Math.PI / 2 + S.roll;
  ctx.fillStyle = C.green; ctx.beginPath(); ctx.moveTo(cx + Math.cos(ra) * (r + 2), cy + Math.sin(ra) * (r + 2)); ctx.lineTo(cx + Math.cos(ra - 0.08) * (r - 14), cy + Math.sin(ra - 0.08) * (r - 14)); ctx.lineTo(cx + Math.cos(ra + 0.08) * (r - 14), cy + Math.sin(ra + 0.08) * (r - 14)); ctx.fill();
  ctx.restore();
  text(ctx, `P ${S.pitch.toFixed(0).padStart(3, ' ')}`, sx + 10, sy + sh - 16, { size: 15, weight: 500, font: MONO, color: C.green, align: 'left' });
  text(ctx, `R ${((S.roll * 180) / Math.PI).toFixed(0).padStart(3, ' ')}`, sx + sw / 2, sy + sh - 16, { size: 15, weight: 500, font: MONO, color: C.green });
  text(ctx, `Y ${(S.yaw).toFixed(1).padStart(4, ' ')}`, sx + sw - 10, sy + sh - 16, { size: 15, weight: 500, font: MONO, color: C.green, align: 'right' });
}

// right screen: propellant and engine pressures
function screenProp(ctx, S) {
  const { sx, sy, sw, sh } = mfdFrame(ctx, 724, 566, 316, 300, 'PROP  ENG', ['PROP', 'ENG', 'ELEC', 'ECS']);
  const bars = [
    { n: 'FUEL', v: S.fuel, col: C.green, unit: '%' }, { n: 'OX', v: S.ox, col: C.green, unit: '%' },
    { n: 'E1', v: S.pc[0], col: C.green, unit: '' }, { n: 'E2', v: S.pc[1], col: S.pc[1] < 0.6 ? C.red : S.pc[1] < 0.85 ? C.amber : C.green, unit: '' }, { n: 'E3', v: S.pc[2], col: C.green, unit: '' },
  ];
  const bw = 30, gap = (sw - 30 - bars.length * bw) / (bars.length - 1), by = sy + 44, bh = sh - 96;
  bars.forEach((b, i) => {
    const x = sx + 15 + i * (bw + gap);
    rr(ctx, x, by, bw, bh, 2, null, C.screenLine, 2);
    const fh = bh * clamp(b.v);
    ctx.fillStyle = b.col; ctx.fillRect(x + 4, by + bh - fh + 4, bw - 8, Math.max(0, fh - 8));
    if (i >= 2) { ctx.fillStyle = C.white; ctx.fillRect(x - 4, by + bh * 0.1, bw + 8, 2); }
    text(ctx, b.n, x + bw / 2, by + bh + 16, { size: 14, weight: 500, font: MONO, color: i === 3 && S.pc[1] < 0.85 ? C.amber : C.cyan });
    text(ctx, String(Math.round(b.v * 100)), x + bw / 2, by + bh + 34, { size: 14, weight: 500, font: MONO, color: C.white });
  });
}

function cautionPanel(ctx, S) {
  plate(ctx, 30, 880, 1020, 190, { screws: true });
  // two dials on the left
  gauge(ctx, 128, 975, 68, S.gNeedle, { label: 'ACCEL', unit: 'G', nums: ['0', '1', '2', '3', '4'], arcs: [[0, 0.62, '#2e9e5b'], [0.62, 0.8, C.amber], [0.8, 1, C.red]], minor: 16 });
  gauge(ctx, 296, 975, 68, S.pcNeedle, { label: 'ENG 2 PC', unit: 'x10 BAR', nums: ['0', '4', '8', '12'], arcs: [[0, 0.5, C.red], [0.5, 0.7, C.amber], [0.7, 1, '#2e9e5b']], minor: 15, warn: S.pc[1] < 0.85 });
  // caution and warning lights: 3 x 3
  const names = [['FUEL\nPRESS', 'a'], ['OX\nPRESS', 'a'], ['ENG 1\nPRESS', 'a'], ['ENG 2\nPRESS', 'a'], ['ENG 3\nPRESS', 'a'], ['CABIN\nPRESS', 'r'], ['O2\nFLOW', 'a'], ['BUS A\nVOLTS', 'a'], ['FIRE\nAFT', 'r']];
  names.forEach(([n, k], i) => {
    const cx = 400 + (i % 3) * 112, cy = 898 + Math.floor(i / 3) * 56;
    const on = i === 3 ? S.eng2Light : 0;
    annun(ctx, cx, cy, 104, 48, n, k === 'r' ? C.red : C.amber, k === 'r' ? C.redOff : C.amberOff, on);
  });
  // event timer: little readout + START button
  rr(ctx, 748, 900, 148, 76, 6, C.edge); rr(ctx, 752, 904, 140, 68, 4, '#0b0d0f');
  const evt = S.evt == null ? '00:00' : `${fmt2(S.evt / 60)}:${fmt2(S.evt % 60)}`;
  text(ctx, '88:88', 822, 940, { size: 34, weight: 500, font: MONO, color: '#2a1a0d' });
  text(ctx, evt, 822, 940, { size: 34, weight: 500, font: MONO, color: S.evt == null ? '#5a3a14' : '#ff9d3a' });
  text(ctx, 'EVENT TIMER', 822, 990, { size: 12, weight: 700, color: C.labelDim, spacing: 1 });
  pushButton(ctx, L.evtBtn.x, L.evtBtn.y + 8, 72, 34, 'START', S.evtPress);
  // master alarm and master caution
  pushLight(ctx, L.mAlarm.x, L.mAlarm.y, 128, 70, ['MASTER', 'ALARM'], C.red, '#4a1f22', S.alarmLight, S.alarmPress);
  pushLight(ctx, L.mCaution.x, L.mCaution.y + 22, 128, 58, ['MASTER', 'CAUTION'], C.amber, '#4a3a1e', S.cautionLight, S.cautionPress);
}

function pushButton(ctx, x, y, w, h, label, press = 0) {
  if (REG.on) REG.list.push({ type: 'button', x, y, w, h, press });
  rr(ctx, x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6, 7, C.edge);
  const d = press * 3;
  rr(ctx, x - w / 2, y - h / 2 + d, w, h - d, 5, '#4d5560');
  rr(ctx, x - w / 2, y - h / 2 + d, w, 6, 4, press > 0.5 ? '#4d5560' : '#646d79');
  text(ctx, label, x, y + d / 2 + 1, { size: 13, weight: 800, color: C.label, spacing: 1 });
}
function pushLight(ctx, x, y, w, h, lines, col, off, on, press = 0) {
  if (REG.on) REG.list.push({ type: 'light', x, y, w, h, press });
  rr(ctx, x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 8, C.edge);
  rr(ctx, x - w / 2, y - h / 2, w, h, 6, '#22262b');
  const d = press * 3;
  rr(ctx, x - w / 2 + 5, y - h / 2 + 5 + d, w - 10, h - 10 - d, 4, mixHex(off, col, on));
  if (on > 0.05) { ctx.save(); ctx.globalAlpha = 0.3 * on; rr(ctx, x - w / 2 + 9, y - h / 2 + 9 + d, w - 18, (h - 18) * 0.35, 3, '#ffffff'); ctx.restore(); }
  lines.forEach((s, i) => text(ctx, s, x, y + d / 2 + (i - (lines.length - 1) / 2) * 19, { size: 16, weight: 800, spacing: 1, color: on > 0.4 ? '#1d0b07' : mixHex(off, '#ffffff', 0.35) }));
}

function switchPanel(ctx, S) {
  plate(ctx, 30, 1088, 1020, 196, { screws: true });
  // display mode knob
  knob(ctx, L.display.x, L.display.y + 6, 30, S.disp, { marks: ['LNCH', 'ASC', 'ORB'], label: 'DISPLAY', spread: 0.75, labelGap: 30 });
  for (const it of L.toggles.items) toggle(ctx, it.x, L.toggles.y, S.sw[it.id], { label: it.label, labelY: -64 });
  bracket(ctx, L.toggles.items[1].x - 34, L.toggles.items[2].x + 34, 1104, 'PUMPS');
  bracket(ctx, L.toggles.items[3].x - 34, L.toggles.items[4].x + 34, 1104, 'COOLING');
  // guarded SEQ ARM (yellow and black stripes) and guarded ABORT (red)
  text(ctx, 'SEQ ARM', L.seq.x, L.seq.y - 70, { size: 15, weight: 800 });
  toggle(ctx, L.seq.x, L.seq.y, 0, { up: 'ARM', down: 'SAFE' });
  guard(ctx, L.seq.x, L.seq.y, 0, { color: C.yellow, dark: '#9c7d16', w: 64, h: 92, stripes: true });
  text(ctx, 'ABORT', L.abort.x, L.abort.y - 72, { size: 19, weight: 800, color: '#ff6a5f', spacing: 2 });
  rr(ctx, L.abort.x - 56, L.abort.y - 56, 112, 112, 10, '#5a1d1a');
  rr(ctx, L.abort.x - 50, L.abort.y - 50, 100, 100, 8, '#7a2420');
  toggle(ctx, L.abort.x, L.abort.y, S.abortSw, { up: '', down: '', size: 1.15 });
  guard(ctx, L.abort.x, L.abort.y, S.abortGuard, { color: C.red, dark: '#8c1f19', w: 78, h: 100 });
  // right end: a small cluster of lights test / lamp knobs
  knob(ctx, 962, 1196, 26, 1, { marks: ['DIM', 'BRT'], label: 'PANEL LT', spread: 0.6, labelGap: 24 });
}

function lowerPanels(ctx, S) {
  // lower centre: radio panel
  plate(ctx, 360, 1300, 370, 250, { title: 'COMM' });
  rr(ctx, 384, 1342, 322, 58, 6, C.edge); rr(ctx, 388, 1346, 314, 50, 4, '#0b0d0f');
  text(ctx, 'VHF1', 400, 1371, { size: 16, weight: 500, font: MONO, color: '#7a5a2a', align: 'left' });
  text(ctx, '296.800', 690, 1371, { size: 30, weight: 500, font: MONO, color: S.rx ? '#ffb347' : '#c68a37', align: 'right' });
  // receive light flickers while the ground is talking
  circle(ctx, 470, 1371, 6, S.rx ? mixHex('#1f6b45', C.green, 0.6 + 0.4 * S.rxFlick) : '#183526');
  text(ctx, 'RX', 470, 1386, { size: 9, weight: 700, color: C.labelDim });
  circle(ctx, 500, 1371, 6, S.tx ? '#ff5a4a' : '#3e2224');
  text(ctx, 'TX', 500, 1386, { size: 9, weight: 700, color: C.labelDim });
  knob(ctx, 430, 1470, 26, 0.6 + 0.0, { marks: ['', '', '', ''], label: 'VOL 1', spread: 1.4, labelGap: 24 });
  knob(ctx, 530, 1470, 26, 2.3, { marks: ['', '', '', ''], label: 'VOL 2', spread: 1.4, labelGap: 24 });
  toggle(ctx, 625, 1462, 1, { label: null, up: 'VOX', down: 'PTT', size: 0.8 });
  text(ctx, 'MODE', 625, 1518, { size: 14, weight: 700, spacing: 1 });
  breaker(ctx, 680, 1448, false); breaker(ctx, 680, 1488, false);
  // lower right: hand controller well
  plate(ctx, 748, 1300, 302, 420, { title: 'RHC' });
  toggle(ctx, 800, 1390, 1, { label: 'PWR', up: 'ON', down: 'OFF', size: 0.75, labelY: -52 });
  toggle(ctx, 890, 1390, 1, { label: 'MODE', up: 'AUTO', down: 'DIR', size: 0.75, labelY: -52 });
  breaker(ctx, 990, 1372, false); breaker(ctx, 990, 1412, false);
  // lower left: checklist board on a clip (in 3D it is its own board on the knee)
  if (!REG.on) checklist(ctx, S);
  // floor and foot well
  ctx.fillStyle = C.hull; ctx.fillRect(-80, 1740, 1240, 300);
  plate(ctx, 360, 1566, 370, 170, { title: 'CABIN' });
  knob(ctx, 432, 1650, 26, 1.4, { marks: ['C', '', '', 'H'], label: 'TEMP', spread: 1.2, labelGap: 22 });
  knob(ctx, 540, 1650, 26, 2, { marks: ['0', '1', '2'], label: 'FAN', spread: 1.0, labelGap: 22 });
  toggle(ctx, 640, 1666, 1, { up: 'AUTO', down: 'MAN', size: 0.75 });
  text(ctx, 'O2', 640, 1622, { size: 13, weight: 700 });
}

export function checklist(ctx, S, x = L.clip.x, y = L.clip.y, rot = -0.045) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  rr(ctx, -158, -206, 316, 430, 14, C.edge);
  rr(ctx, -154, -202, 308, 422, 12, '#8e959e');
  rr(ctx, -154, -202, 308, 10, 6, '#aeb5bd');
  rr(ctx, -138, -176, 276, 384, 4, '#d9d3c3');
  rr(ctx, -142, -180, 276, 384, 4, C.paper);
  text(ctx, 'ASCENT  —  CDR', -126, -146, { size: 16, weight: 800, color: '#1f2226', align: 'left', spacing: 1 });
  ctx.fillStyle = '#1f2226'; ctx.fillRect(-126, -132, 252, 2);
  const items = [['LIFTOFF', 'CLOCK RUN', 1], ['EVT TIMER', 'START', 1], ['DISPLAY', 'ASC', 1], ['ROLL PGM', 'CONFIRM', 1], ['PUMP B', 'ON', 0], ['COOL 2', 'ON', 0], ['MAX PRESS', 'MONITOR', 0], ['STAGING', 'ARM', 0]];
  items.forEach(([a, b, done], i) => {
    const y = -108 + i * 36;
    const ticked = done || (i === 4 && S.sw.pumpB > 0.5) || (i === 5 && S.sw.cool2 > 0.5);
    text(ctx, a, -98, y, { size: 14, weight: 700, color: '#2a2d31', align: 'left' });
    ctx.save(); ctx.strokeStyle = '#8b8778'; ctx.setLineDash([2, 4]); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-98 + textW(ctx, a, 14, 700) + 6, y + 5); ctx.lineTo(118 - textW(ctx, b, 14, 700) - 6, y + 5); ctx.stroke(); ctx.restore();
    text(ctx, b, 118, y, { size: 14, weight: 700, color: '#2a2d31', align: 'right' });
    rr(ctx, -126, y - 9, 18, 18, 2, null, '#2a2d31', 2);
    if (ticked) { ctx.save(); ctx.strokeStyle = C.pencil; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-123, y); ctx.lineTo(-118, y + 6); ctx.lineTo(-108, y - 10); ctx.stroke(); ctx.restore(); }
  });
  // the clip
  rr(ctx, -70, -222, 140, 46, 10, C.edge); rr(ctx, -66, -218, 132, 38, 8, C.metal); rr(ctx, -66, -218, 132, 12, 6, C.metalHi);
  circle(ctx, -40, -199, 6, C.metalLo); circle(ctx, 40, -199, 6, C.metalLo);
  // elastic strap holding the board to the leg
  ctx.fillStyle = '#2b2f36'; ctx.fillRect(-160, 150, 320, 36); ctx.fillStyle = '#3a404a'; ctx.fillRect(-160, 150, 320, 8);
  ctx.restore();
}

function rhc(ctx, S) {
  const { x, y } = L.rhc;
  // rubber boot (rings), then the grip seen from behind/above
  for (let i = 0; i < 4; i++) { circle(ctx, x, y + 60 - i * 6, 92 - i * 16, i % 2 ? '#1e2126' : '#2a2e34'); }
  circle(ctx, x, y + 40, 34, '#16181b');
  ctx.save(); ctx.translate(x + S.rhcX, y - 20 + S.rhcY);
  rr(ctx, -48, -120, 96, 150, 30, C.edge);
  rr(ctx, -44, -116, 88, 142, 27, '#3a3f46');
  rr(ctx, -44, -116, 30, 142, 20, '#4a5058');
  rr(ctx, -30, -132, 60, 34, 10, C.edge); rr(ctx, -27, -129, 54, 28, 8, '#2b2f35');
  circle(ctx, -10, -116, 7, '#d23a2c'); circle(ctx, 12, -116, 7, '#c9cdd2');
  ctx.restore();
}

function straps(ctx, S) {
  // harness straps across the bottom corners, close to the eye, so they are big
  const sy = S.bodyY;
  const strap = (pts, w) => {
    ctx.save(); ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    ctx.strokeStyle = C.edge; ctx.lineWidth = w + 8; ctx.beginPath(); pts.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](a, b + sy)); ctx.stroke();
    ctx.strokeStyle = C.strap; ctx.lineWidth = w; ctx.stroke();
    ctx.strokeStyle = C.strapHi; ctx.lineWidth = w * 0.18; ctx.beginPath(); pts.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](a - w * 0.3, b + sy - w * 0.05)); ctx.stroke();
    ctx.setLineDash([10, 8]); ctx.strokeStyle = C.strapLo; ctx.lineWidth = 3;
    ctx.beginPath(); pts.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](a + w * 0.32, b + sy)); ctx.stroke();
    ctx.restore();
  };
  strap([[-60, 1760], [300, 1880], [470, 1990]], 110);
  strap([[1140, 1760], [780, 1880], [610, 1990]], 110);
  // round buckle
  circle(ctx, 540, 1990 + sy, 120, C.edge); circle(ctx, 540, 1990 + sy, 112, C.metalLo); circle(ctx, 540, 1990 + sy, 100, C.metal);
  ctx.beginPath(); ctx.arc(540, 1990 + sy, 100, Math.PI * 1.05, Math.PI * 1.6); ctx.lineTo(540, 1990 + sy); ctx.fillStyle = C.metalHi; ctx.fill();
  circle(ctx, 540, 1990 + sy, 62, C.metalLo); circle(ctx, 540, 1990 + sy, 56, '#d23a2c');
}

export function drawCockpit(ctx, S) {
  hull(ctx, S);
  // upper side panels: circuit breakers
  const pulled = new Set([5]);
  breakerPanel(ctx, 34, 132, 228, 380, 'CB  MAIN A', 3, 5, ['FCS', 'NAV', 'IMU', 'DISP 1', 'DISP 2', 'HTR', 'O2 V', 'N2 V', 'FAN 1', 'PMP A', 'PMP B', 'CL 1', 'TLM', 'REC', 'VHF'], pulled);
  breakerPanel(ctx, 818, 132, 228, 380, 'CB  MAIN B', 3, 5, ['ENG 1', 'ENG 2', 'ENG 3', 'SEQ A', 'SEQ B', 'PYRO', 'RCS A', 'RCS B', 'CHUTE', 'ABT A', 'ABT B', 'CWS', 'BAT 1', 'BAT 2', 'INV'], new Set());
  // window
  drawWindowFrame(ctx);
  drawWindowView(ctx, S.t, S.winShakeX, S.winShakeY);
  windowBolts(ctx, screw);
  // main instrument panel
  plate(ctx, 22, 548, 1036, 330, { screws: false });
  screenAscent(ctx, S); screenAttitude(ctx, S); screenProp(ctx, S);
  cautionPanel(ctx, S);
  switchPanel(ctx, S);
  lowerPanels(ctx, S);
  rhc(ctx, S);
  // light from the window and the alarms washing over the cabin (slow, never flashing)
  ctx.save();
  const wg = ctx.createRadialGradient(WIN.cx, WIN.cy + 120, 60, WIN.cx, WIN.cy + 200, 1000);
  wg.addColorStop(0, S.spill); wg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = wg; ctx.fillRect(-80, -80, 1240, 2080);
  ctx.restore();
}

export function drawStraps(ctx, S) { straps(ctx, S); }

// 3D version: the flat layer only. Raised parts are recorded in REG.list; the window is a hole.
export function drawCockpitFlat(ctx, S) {
  REG.on = true; REG.list.length = 0;
  hull(ctx, S);
  breakerPanel(ctx, 34, 132, 228, 380, 'CB  MAIN A', 3, 5, ['FCS', 'NAV', 'IMU', 'DISP 1', 'DISP 2', 'HTR', 'O2 V', 'N2 V', 'FAN 1', 'PMP A', 'PMP B', 'CL 1', 'TLM', 'REC', 'VHF'], new Set([5]));
  breakerPanel(ctx, 818, 132, 228, 380, 'CB  MAIN B', 3, 5, ['ENG 1', 'ENG 2', 'ENG 3', 'SEQ A', 'SEQ B', 'PYRO', 'RCS A', 'RCS B', 'CHUTE', 'ABT A', 'ABT B', 'CWS', 'BAT 1', 'BAT 2', 'INV'], new Set());
  drawWindowFrame(ctx);
  plate(ctx, 22, 548, 1036, 330, { screws: false });
  screenAscent(ctx, S); screenAttitude(ctx, S); screenProp(ctx, S);
  cautionPanel(ctx, S);
  switchPanel(ctx, S);
  lowerPanels(ctx, S);
  // cut the window out
  ctx.save(); ctx.globalCompositeOperation = 'destination-out'; winPath(ctx, 2); ctx.fill(); ctx.restore();
  REG.on = false;
  return REG.list.slice();
}
