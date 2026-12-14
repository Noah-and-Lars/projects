// Flat drawing kit: palette, maths helpers and one function per cockpit component.
// Flat style = solid colours, crisp edges, at most three tones per part (base, light edge, dark edge).
export const C = {
  hull: '#171b21', hull2: '#20252c', hull3: '#2a3038', rib: '#12151a',
  panel: '#3b424c', panelHi: '#515a66', panelLo: '#2b3139', edge: '#14171c', panelDark: '#30363f',
  label: '#ece9df', labelDim: '#9da1a6', black: '#0c0e11',
  screen: '#05100c', screenLine: '#0f2a1f', green: '#5df29d', greenDim: '#1f6b45', cyan: '#71d9ff', white: '#f2f4f2',
  amber: '#ffad29', amberOff: '#3d3322', red: '#ff3b30', redOff: '#3e2224', yellow: '#f5c934', yellowDark: '#2a2a2a',
  metal: '#8a929c', metalHi: '#b7bec6', metalLo: '#5d646d',
  glove: '#efede6', gloveSh: '#cdcabf', gloveLo: '#aeab9f', cuff: '#3d6fa6', cuffHi: '#5b8cc2', cuffLo: '#294f7c',
  sleeve: '#e4e1d8', sleeveSh: '#c4c0b4', strap: '#4a5868', strapHi: '#5d6c7e', strapLo: '#36424f',
  paper: '#f1ede0', pencil: '#4c5157',
};

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, x) => a + (b - a) * x;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const ease = (x) => x * x * (3 - 2 * x);
export const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const easeOut = (x) => 1 - Math.pow(1 - x, 3);
export const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const vnoise = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u) * 2 - 1; };
export const mixHex = (a, b, x) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(x))).toString(16).padStart(2, '0')).join('');
};

export const SANS = 'Inter', MONO = 'Plex';
// In 3D mode the 2D painter draws only the flat parts (plates, labels, screens, dial faces) and records
// every raised part (switch, guard, knob, breaker, needle) here, so scene3d.js can build it in 3D.
export const REG = { on: false, list: [] };
const reg = (o) => { REG.list.push(o); };
export function text(ctx, s, x, y, { size = 18, weight = 600, font = SANS, color = C.label, align = 'center', base = 'middle', spacing = 0, a = 1 } = {}) {
  if (a <= 0) return 0;
  ctx.save(); ctx.globalAlpha *= a; ctx.font = `${weight} ${size}px ${font}`; ctx.letterSpacing = `${spacing}px`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
  const w = ctx.measureText(s).width; ctx.restore(); return w;
}
export const textW = (ctx, s, size, weight = 600, font = SANS, spacing = 0) => { ctx.save(); ctx.font = `${weight} ${size}px ${font}`; ctx.letterSpacing = `${spacing}px`; const w = ctx.measureText(s).width; ctx.restore(); return w; };

export function rr(ctx, x, y, w, h, r, fill, stroke = null, lw = 2) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
export function circle(ctx, x, y, r, fill, stroke = null, lw = 2) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

export function screw(ctx, x, y, r = 6, ang = 0.6) {
  circle(ctx, x, y, r + 1.5, C.edge);
  circle(ctx, x, y, r, C.metal);
  ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 0.75, Math.PI * 1.75); ctx.fillStyle = C.metalHi; ctx.fill();
  circle(ctx, x, y, r * 0.72, C.metal);
  ctx.save(); ctx.strokeStyle = C.metalLo; ctx.lineWidth = Math.max(1.5, r * 0.3); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * r * 0.6, y - Math.sin(ang) * r * 0.6); ctx.lineTo(x + Math.cos(ang) * r * 0.6, y + Math.sin(ang) * r * 0.6); ctx.stroke(); ctx.restore();
}

// A panel plate: dark outline, base colour, light top/left edge, dark bottom/right edge, screws in the corners.
export function plate(ctx, x, y, w, h, { r = 10, fill = C.panel, screws = true, title = null, inset = 6 } = {}) {
  rr(ctx, x - 3, y - 3, w + 6, h + 6, r + 3, C.edge);
  rr(ctx, x, y, w, h, r, C.panelLo);
  rr(ctx, x, y, w - 3, h - 3, r, C.panelHi);
  rr(ctx, x + 3, y + 3, w - 6, h - 6, Math.max(2, r - 2), fill);
  if (screws) for (const [sx, sy] of [[x + 14, y + 14], [x + w - 14, y + 14], [x + 14, y + h - 14], [x + w - 14, y + h - 14]]) screw(ctx, sx, sy, 5, (sx * 7 + sy) % 3);
  if (title) {
    const tw = textW(ctx, title, 15, 700, SANS, 2) + 24;
    rr(ctx, x + w / 2 - tw / 2, y + inset, tw, 24, 4, C.panelDark);
    text(ctx, title, x + w / 2, y + inset + 13, { size: 15, weight: 700, spacing: 2, color: C.labelDim });
  }
}

// a thin bracket line that groups switches under one name: |‾‾‾ NAME ‾‾‾|
export function bracket(ctx, x0, x1, y, name) {
  const w = textW(ctx, name, 13, 700, SANS, 1.5) + 14, m = (x0 + x1) / 2;
  ctx.save(); ctx.strokeStyle = C.labelDim; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x0, y + 7); ctx.lineTo(x0, y); ctx.lineTo(m - w / 2, y); ctx.moveTo(m + w / 2, y); ctx.lineTo(x1, y); ctx.lineTo(x1, y + 7); ctx.stroke(); ctx.restore();
  text(ctx, name, m, y + 1, { size: 13, weight: 700, spacing: 1.5, color: C.labelDim });
}

// Toggle switch seen face-on: hex nut, a short lever pointing up (on, s=1) or down (s=0), ball tip.
export function toggle(ctx, x, y, s, { label = null, up = 'ON', down = 'OFF', size = 1, labelY = -62 } = {}) {
  const k = size;
  if (label) text(ctx, label, x, y + labelY * k, { size: 15 * Math.min(1.2, k), weight: 700, spacing: 0.5 });
  text(ctx, up, x + 30 * k, y - 26 * k, { size: 11 * k, weight: 700, color: C.labelDim, align: 'left' });
  text(ctx, down, x + 30 * k, y + 26 * k, { size: 11 * k, weight: 700, color: C.labelDim, align: 'left' });
  if (REG.on) { circle(ctx, x, y, 21 * k, C.edge); circle(ctx, x, y, 18 * k, C.panelLo); reg({ type: 'toggle', x, y, s, k }); return; }
  // the washer and hex nut
  circle(ctx, x, y, 21 * k, C.edge);
  circle(ctx, x, y, 19 * k, C.metalLo);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * 15 * k, y + Math.sin(a) * 15 * k); }
  ctx.closePath(); ctx.fillStyle = C.metal; ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 13 * k, y - 7.5 * k); ctx.lineTo(x, y - 15 * k); ctx.lineTo(x + 13 * k, y - 7.5 * k); ctx.lineTo(x, y); ctx.closePath(); ctx.fillStyle = C.metalHi; ctx.fill();
  circle(ctx, x, y, 7 * k, C.metalLo);
  // the lever: d = -1 (fully up) ... +1 (fully down)
  const d = lerp(1, -1, s), L = 34 * k * Math.abs(d) + 6 * k, tipY = y + Math.sign(d || 1) * L;
  ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.roundRect(x - 4 * k + 5 * k, Math.min(y, tipY) + 6 * k, 8 * k, Math.abs(tipY - y), 4 * k); ctx.fill(); ctx.restore();
  rr(ctx, x - 5 * k, Math.min(y, tipY), 10 * k, Math.abs(tipY - y), 4 * k, C.metalLo);
  rr(ctx, x - 5 * k, Math.min(y, tipY), 5 * k, Math.abs(tipY - y), 3 * k, C.metalHi);
  circle(ctx, x + 3 * k, tipY + 3 * k, 9 * k, 'rgba(0,0,0,0.35)');
  circle(ctx, x, tipY, 9 * k, C.metal);
  ctx.beginPath(); ctx.arc(x, tipY, 9 * k, Math.PI * 0.8, Math.PI * 1.75); ctx.fillStyle = C.metalHi; ctx.fill();
  circle(ctx, x + 1 * k, tipY + 1 * k, 5 * k, C.metal);
}

// A guard: two side rails and a hinged cover. open = 0 (closed over the switch) .. 1 (flipped up).
export function guard(ctx, x, y, open, { color = C.red, dark = '#a3221b', w = 70, h = 96, stripes = false } = {}) {
  if (REG.on) { reg({ type: 'guard', x, y, open, color, dark, w, h, stripes }); return; }
  // rails
  for (const sx of [-1, 1]) {
    rr(ctx, x + sx * (w / 2) - 7, y - h / 2, 14, h, 4, C.edge);
    rr(ctx, x + sx * (w / 2) - 5, y - h / 2 + 2, 10, h - 4, 3, C.metalLo);
    rr(ctx, x + sx * (w / 2) - 5, y - h / 2 + 2, 4, h - 4, 2, C.metal);
  }
  // hinge at the top; the cover's free (bottom) edge swings up towards the viewer, so the cover looks
  // shorter, passes the hinge, then shows its underside above it
  const hingeY = y - h / 2 + 4;
  const ang = open * Math.PI * 0.6;
  const len = h - 6, proj = Math.cos(ang) * len;
  rr(ctx, x - w / 2 - 6, hingeY - 8, w + 12, 14, 5, C.metalLo);
  rr(ctx, x - w / 2 - 6, hingeY - 8, w + 12, 5, 3, C.metal);
  if (Math.abs(proj) < 4) { rr(ctx, x - w / 2 - 4, hingeY - 10, w + 8, 12, 3, dark); return; }
  const y0 = Math.min(hingeY, hingeY + proj), hh = Math.abs(proj), under = proj < 0;
  rr(ctx, x - w / 2 - 4, y0 - 3, w + 8, hh + 6, 7, C.edge);
  if (!under) {
    // shadow, body, lit top band, a raised centre and a finger tab at the free edge
    ctx.save(); ctx.globalAlpha = 0.35; rr(ctx, x - w / 2 + 4, y0 + 8, w + 6, hh, 7, '#000'); ctx.restore();
    rr(ctx, x - w / 2 - 2, y0 - 1, w + 4, hh + 2, 6, color);
    rr(ctx, x - w / 2 - 2, y0 - 1, 8, hh + 2, 5, mixHex(color, '#ffffff', 0.22));
    rr(ctx, x + w / 2 - 6, y0 - 1, 8, hh + 2, 5, dark);
    if (stripes) {
      ctx.save(); ctx.beginPath(); ctx.roundRect(x - w / 2 + 8, y0 + 8, w - 16, hh - 16, 4); ctx.clip();
      ctx.fillStyle = C.yellowDark;
      for (let i = -6; i < 12; i++) { ctx.beginPath(); const bx = x - w / 2 + i * 16; ctx.moveTo(bx, y0 + hh); ctx.lineTo(bx + 8, y0 + hh); ctx.lineTo(bx + 8 + hh, y0); ctx.lineTo(bx + hh, y0); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    } else {
      rr(ctx, x - w / 2 + 10, y0 + 10, w - 20, Math.max(0, hh - 26), 5, mixHex(color, '#000000', 0.12));
      rr(ctx, x - w / 2 + 10, y0 + 10, w - 20, Math.min(6, hh), 3, mixHex(color, '#ffffff', 0.15));
    }
    rr(ctx, x - 16, y0 + hh - 4, 32, 12, 4, C.edge); rr(ctx, x - 14, y0 + hh - 3, 28, 9, 3, dark);
  } else {
    rr(ctx, x - w / 2 - 2, y0 - 1, w + 4, hh + 2, 6, dark);
    rr(ctx, x - w / 2 + 6, y0 + 4, w - 12, Math.max(0, hh - 8), 4, mixHex(dark, '#000000', 0.3));
  }
}

// Rotary knob with a pointer and position marks around it. pos = index into marks (may be fractional while turning)
export function knob(ctx, x, y, r, pos, { marks = [], label = null, spread = 0.9, labelGap = 26 } = {}) {
  const n = marks.length, angOf = (i) => -Math.PI / 2 + (n > 1 ? (i / (n - 1) - 0.5) * spread * Math.PI : 0);
  marks.forEach((m, i) => {
    const a = angOf(i);
    ctx.save(); ctx.strokeStyle = C.label; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r + 5), y + Math.sin(a) * (r + 5)); ctx.lineTo(x + Math.cos(a) * (r + 12), y + Math.sin(a) * (r + 12)); ctx.stroke(); ctx.restore();
    text(ctx, m, x + Math.cos(a) * (r + labelGap), y + Math.sin(a) * (r + labelGap) - 2, { size: 12, weight: 700, color: C.labelDim });
  });
  if (label) text(ctx, label, x, y + r + 22, { size: 14, weight: 700, spacing: 1 });
  if (REG.on) { circle(ctx, x, y, r + 4, C.edge); reg({ type: 'knob', x, y, r, ang: angOf(pos) }); return; }
  circle(ctx, x + 4, y + 5, r + 2, 'rgba(0,0,0,0.4)');
  circle(ctx, x, y, r + 2, C.edge);
  // knurled skirt
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = '#23272d'; ctx.fill();
  const a0 = angOf(pos);
  ctx.strokeStyle = '#3a4048'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 24; i++) { const a = a0 + (i / 24) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke(); }
  ctx.restore();
  circle(ctx, x, y, r * 0.74, '#2f343b');
  ctx.beginPath(); ctx.arc(x, y, r * 0.74, Math.PI * 0.85, Math.PI * 1.7); ctx.fillStyle = '#3d434c'; ctx.fill();
  circle(ctx, x + 1, y + 1, r * 0.6, '#2f343b');
  // pointer
  ctx.save(); ctx.strokeStyle = C.white; ctx.lineWidth = Math.max(3, r * 0.14); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + Math.cos(a0) * r * 0.25, y + Math.sin(a0) * r * 0.25); ctx.lineTo(x + Math.cos(a0) * r * 0.92, y + Math.sin(a0) * r * 0.92); ctx.stroke(); ctx.restore();
}

// Circuit breaker: a black button with a white collar that shows when it has popped out.
export function breaker(ctx, x, y, pulled = false) {
  if (REG.on) { circle(ctx, x, y, 12, C.edge); reg({ type: 'breaker', x, y, pulled }); return; }
  circle(ctx, x, y, 12, C.edge);
  if (pulled) circle(ctx, x, y, 10.5, C.white);
  circle(ctx, x, y, pulled ? 7.5 : 10, '#1a1c20');
  ctx.beginPath(); ctx.arc(x, y, pulled ? 7.5 : 10, Math.PI * 0.9, Math.PI * 1.6); ctx.fillStyle = '#3b3f46'; ctx.fill();
  circle(ctx, x + 1, y + 1, pulled ? 5 : 7, '#1a1c20');
}

// Round dial. v = 0..1 along the scale. arcs = [[from, to, colour]] in 0..1.
export function gauge(ctx, x, y, r, v, { label = '', unit = '', nums = [], arcs = [], minor = 20, warn = 0 } = {}) {
  const A0 = Math.PI * 0.75, A1 = Math.PI * 2.25, ang = (u) => lerp(A0, A1, u);
  circle(ctx, x + 5, y + 6, r + 10, 'rgba(0,0,0,0.35)');
  circle(ctx, x, y, r + 11, C.edge);
  circle(ctx, x, y, r + 9, C.metalLo);
  ctx.beginPath(); ctx.arc(x, y, r + 9, Math.PI * 0.95, Math.PI * 1.85); ctx.fillStyle = C.metal; ctx.fill();
  circle(ctx, x, y, r + 2, C.edge);
  circle(ctx, x, y, r, C.black);
  for (const [a, b, col] of arcs) { ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = r * 0.1; ctx.beginPath(); ctx.arc(x, y, r * 0.86, ang(a), ang(b)); ctx.stroke(); ctx.restore(); }
  ctx.save(); ctx.strokeStyle = C.white; ctx.lineCap = 'butt';
  for (let i = 0; i <= minor; i++) {
    const a = ang(i / minor), big = i % (minor / (Math.max(1, nums.length - 1))) === 0;
    ctx.lineWidth = big ? 3 : 1.6;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * (big ? 0.74 : 0.8), y + Math.sin(a) * r * (big ? 0.74 : 0.8)); ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92); ctx.stroke();
  }
  ctx.restore();
  nums.forEach((s, i) => { const a = ang(i / (nums.length - 1)); text(ctx, s, x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56, { size: r * 0.19, weight: 600, color: C.white }); });
  text(ctx, label, x, y - r * 0.26, { size: r * 0.15, weight: 700, color: warn ? C.amber : C.labelDim, spacing: 0.5 });
  text(ctx, unit, x, y + r * 0.3, { size: r * 0.13, weight: 600, color: C.labelDim });
  // needle
  const a = ang(clamp(v, -0.02, 1.02));
  if (REG.on) { reg({ type: 'gauge', x, y, r, ang: a }); return; }
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.moveTo(-r * 0.18, 5); ctx.lineTo(r * 0.88, 3); ctx.lineTo(r * 0.88, 7); ctx.lineTo(-r * 0.18, 11); ctx.fill();
  ctx.fillStyle = C.white; ctx.beginPath(); ctx.moveTo(-r * 0.2, -4); ctx.lineTo(r * 0.9, -1.2); ctx.lineTo(r * 0.9, 1.2); ctx.lineTo(-r * 0.2, 4); ctx.closePath(); ctx.fill();
  ctx.restore();
  circle(ctx, x, y, r * 0.1, C.metal); circle(ctx, x, y, r * 0.05, C.metalLo);
  // glass glint: two flat light shapes
  ctx.save(); ctx.globalAlpha = 0.09; ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 1.05, Math.PI * 1.6); ctx.arc(x - r * 0.12, y - r * 0.1, r * 0.82, Math.PI * 1.6, Math.PI * 1.05, true); ctx.fill();
  ctx.restore();
}

// Caution / warning light tile. on = 0..1 brightness
export function annun(ctx, x, y, w, h, label, col, offCol, on) {
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 6, C.edge);
  rr(ctx, x, y, w, h, 4, mixHex(offCol, col, on));
  if (on > 0.05) { ctx.save(); ctx.globalAlpha = 0.35 * on; rr(ctx, x + 4, y + 4, w - 8, h * 0.35, 3, '#ffffff'); ctx.restore(); }
  const lines = label.split('\n');
  lines.forEach((s, i) => text(ctx, s, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * 17, { size: 14.5, weight: 800, spacing: 0.5, color: on > 0.4 ? '#1b1206' : mixHex('#5c5b58', '#8c8a85', 0.4) }));
}

export function hexpts(cx, cy, r, rot = 0) { return Array.from({ length: 6 }, (_, i) => [cx + Math.cos(rot + (i * Math.PI) / 3) * r, cy + Math.sin(rot + (i * Math.PI) / 3) * r]); }
