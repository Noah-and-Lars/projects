// Everything drawn on top of the 3D picture at full size (1080x1920):
// top bar, title, chapter banners, part labels, fact boxes, pop words, sparkles.
// All text is the bundled pixel font, drawn from an 8-pixel master and scaled up
// by whole numbers so every pixel stays crisp.
import { W, H, T, SLOW, TITLE, BANNERS, LABELS, FACTS, POPS, COUNTER_LABEL, speedTag } from './timeline.js';

const C = {
  dark: '#12122e', cream: '#f4f0e2', white: '#fffdf4', red: '#e2453c', yellow: '#f2c230', orange: '#f08a24',
  blue: '#2f6fe0', lightBlue: '#9fd3f5', navy: '#1e2a5e', lcd: '#0e2a1c', lcdOn: '#5dff6a', lcdGhost: '#1b4a2c',
};
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const outBack = (u) => { u = clamp01(u); const c = 1.9; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };

// ---- pixel text ----
const cache = new Map();
let topRow = 0;
function glyphs(str, color) {
  const key = color + '|' + str;
  let c = cache.get(key);
  if (c) return c;
  const w = Math.max(8, str.length * 8);
  const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = 16;
  const g = tmp.getContext('2d', { willReadFrequently: true });
  g.font = '8px PressStart2P'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff';
  g.fillText(str, 0, 12);
  const img = g.getImageData(0, 0, w, 16);
  c = document.createElement('canvas'); c.width = w; c.height = 8;
  const cg = c.getContext('2d');
  const out = cg.createImageData(w, 8);
  const [r, gg, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  for (let y = 0; y < 8; y++) for (let x = 0; x < w; x++) {
    const a = img.data[((y + topRow) * w + x) * 4 + 3];
    const o = (y * w + x) * 4;
    if (a > 110) { out.data[o] = r; out.data[o + 1] = gg; out.data[o + 2] = b; out.data[o + 3] = 255; }
  }
  cg.putImageData(out, 0, 0);
  cache.set(key, c);
  return c;
}
export async function initHud() {
  await document.fonts.load('8px PressStart2P');
  // find which row the capital letters start on, so all text lines up
  const tmp = document.createElement('canvas'); tmp.width = 8; tmp.height = 16;
  const g = tmp.getContext('2d', { willReadFrequently: true });
  g.font = '8px PressStart2P'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.fillText('H', 0, 12);
  const d = g.getImageData(0, 0, 8, 16).data;
  outer: for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) if (d[(y * 8 + x) * 4 + 3] > 110) { topRow = y; break outer; }
}
const textW = (str, s) => str.length * 8 * s - s;       // last pixel column of every glyph is blank
/** Draw text with its top-left at x,y. s = whole-number scale (1 = 8px tall). */
function text(ctx, str, x, y, s, color, shadow) {
  x = Math.round(x); y = Math.round(y);
  if (shadow) ctx.drawImage(glyphs(str, shadow), x + s, y + s, str.length * 8 * s, 8 * s);
  ctx.drawImage(glyphs(str, color), x, y, str.length * 8 * s, 8 * s);
}
function plate(ctx, x, y, w, h, fill, { border = 4, shadow = 6, stroke = C.dark } = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (shadow) { ctx.fillStyle = C.dark; ctx.fillRect(x + shadow, y + shadow, w, h); }
  ctx.fillStyle = stroke; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill; ctx.fillRect(x + border, y + border, w - border * 2, h - border * 2);
}
function hazard(ctx, x, y, w, h) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = C.yellow; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = C.dark;
  for (let i = -h; i < w + h; i += 16) { ctx.beginPath(); ctx.moveTo(x + i, y + h); ctx.lineTo(x + i + 8, y + h); ctx.lineTo(x + i + 8 + h, y); ctx.lineTo(x + i + h, y); ctx.fill(); }
  ctx.restore();
}
function line(ctx, pts, width, color) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
}

// ---- top bar ----
function topBar(ctx, t, state) {
  const y = 100, h = 48;
  const tag = speedTag(t);
  // speed tag
  plate(ctx, 20, y, 48, h, C.orange, { shadow: 4 });
  ctx.fillStyle = C.red;
  for (const dx of [0, 14]) { ctx.beginPath(); ctx.moveTo(32 + dx, y + 12); ctx.lineTo(44 + dx, y + 24); ctx.lineTo(32 + dx, y + 36); ctx.fill(); }
  const fill = tag.mode === 'real' ? C.red : tag.mode === 'slowing' ? C.lightBlue : C.cream;
  plate(ctx, 64, y, 270, h, fill, { shadow: 4 });
  text(ctx, tag.text, 78, y + 12, 3, tag.mode === 'real' ? C.white : C.dark);
  // meter
  plate(ctx, 348, y, 352, h, C.navy, { shadow: 4 });
  const level = 1 + 6 * clamp01(1 - Math.log2(1 / state.k) / Math.log2(SLOW));
  const full = Math.round(level);
  for (let i = 0; i < 7; i++) {
    if (i >= full) continue;
    let col = i < 4 ? C.yellow : i < 6 ? C.orange : C.red;
    if (i === full - 1 && full < 7) col = C.white;
    ctx.fillStyle = col; ctx.fillRect(358 + i * 48, y + 12, 40, h - 24);
  }
  // counter
  plate(ctx, 714, y, 166, h, C.cream, { shadow: 4 });
  text(ctx, COUNTER_LABEL[0], 724, y + 7, 2, C.dark);
  text(ctx, COUNTER_LABEL[1], 724, y + 27, 2, C.dark);
  plate(ctx, 876, y, 184, h, C.lcd, { shadow: 4 });
  ctx.fillStyle = C.lcdOn; ctx.fillRect(888, y + 19, 10, 10);
  let n = Math.round(state.counter);
  if (tag.mode === 'real') n += [0, -2, 1, -3, 2, -1, 0, 3][Math.floor(t * 15) % 8];     // a little flicker, like a real gauge
  const s = String(n);
  text(ctx, '8888', 1048 - textW('8888', 3) - 3, y + 12, 3, C.lcdGhost);
  text(ctx, s, 1048 - textW(s, 3) - 3, y + 12, 3, C.lcdOn);
}

// ---- title ----
function title(ctx, t) {
  if (t > TITLE.out + 0.25) return;
  const lift = t > TITLE.out ? -900 * (((t - TITLE.out) / 0.25) ** 2) : 0;
  let y = 210 + lift;
  for (const ln of TITLE.lines) {
    const s = ln.kind === 'plate' ? 12 : ln.kind === 'sub' ? 3 : 7;
    const hgt = ln.kind === 'plate' ? 128 : ln.kind === 'sub' ? 56 : 74;
    const age = t - ln.t;
    if (age >= 0) {
      const drop = (1 - outBack(age / 0.16)) * -46;
      const w = textW(ln.text, s), x = Math.round((W - w) / 2);
      if (ln.kind === 'plate') {
        plate(ctx, x - 22, y + drop, w + 44, 8 * s + 28, C.red, { border: 0, shadow: 8 });
        text(ctx, ln.text, x, y + drop + 16, s, C.white, C.dark);
      } else if (ln.kind === 'sub') {
        plate(ctx, x - 18, y + drop + 6, w + 36, 8 * s + 24, C.yellow, { shadow: 5 });
        text(ctx, ln.text, x, y + drop + 18, s, C.dark);
      } else text(ctx, ln.text, x, y + drop + 6, s, C.white, C.dark);
    }
    y += hgt;
  }
}

// ---- chapter banner ----
function banner(ctx, t) {
  for (const b of BANNERS) {
    if (t < b.t0 || t >= b.t1) continue;
    const s = [6, 5, 4].find((k) => textW(b.text, k) <= 800) ?? 4;
    const tw = textW(b.text, s), h = 8 * s + 32;
    const w = tw + 48 + 2 * 36;
    const grow = outBack((t - b.t0) / 0.2);
    const out = clamp01((t - (b.t1 - 0.12)) / 0.12);
    const y = 178 - out * 40, cw = Math.round(w * Math.min(grow, 1.04));
    if (out >= 1) continue;
    const x = Math.round((W + (b.num ? 44 : 0) - cw) / 2);
    plate(ctx, x, y, cw, h, C.cream, { shadow: 7 });
    if (cw > 100) { hazard(ctx, x + cw - 4 - 32, y + 4, 32, h - 8); if (!b.num) hazard(ctx, x + 4, y + 4, 32, h - 8); }
    if (t - b.t0 > 0.1) text(ctx, b.text, x + 36 + 24, y + 16, s, C.dark);
    if (b.num) {
      const r = Math.round(44 * outBack((t - b.t0 - 0.05) / 0.2));
      if (r > 2) {
        const cx = x + 4, cy = y + 22;
        ctx.fillStyle = C.dark; ctx.beginPath(); ctx.arc(cx + 5, cy + 5, r, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
        ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(cx, cy, r - 5, 0, 7); ctx.fill();
        if (r > 36) text(ctx, String(b.num), cx - 20, cy - 26, 6, C.white, C.dark);
      }
    }
  }
}

// ---- part labels with leader lines ----
function labels(ctx, t, state) {
  for (const l of LABELS) {
    if (t < l.t0 || t >= l.t1) continue;
    const a = state.anchors[l.anchor];
    if (!a || !a[2]) continue;
    const age = t - l.t0;
    const s = 3, w = textW(l.text, s) + 40, h = 46;
    const [x, y] = l.at;
    const ax = Math.round(a[0]), ay = Math.round(a[1]);
    // line runs from the anchor to the nearest end of the plate
    const ex = ax < x + w / 2 ? x : x + w, ey = y + h / 2;
    const u = clamp01(age / 0.15);
    const lx = ax + (ex - ax) * u, ly = ay + (ey - ay) * u;
    line(ctx, [[ax, ay], [lx, ly]], 7, C.dark);
    line(ctx, [[ax, ay], [lx, ly]], 3, C.cream);
    ctx.fillStyle = C.dark; ctx.fillRect(ax - 8, ay - 8, 16, 16);
    ctx.fillStyle = age < 0.3 && Math.floor(age * 20) % 2 ? C.white : C[l.tab]; ctx.fillRect(ax - 4, ay - 4, 8, 8);
    if (age > 0.12) {
      const open = clamp01((age - 0.12) / 0.12);
      const cw = Math.max(16, Math.round(w * open));
      const px = ex === x ? x : x + w - cw;
      plate(ctx, px, y, cw, h, C.cream, { border: 4, shadow: 5 });
      ctx.fillStyle = C[l.tab]; ctx.fillRect(px + 4, y + 4, 10, h - 8);
      if (open >= 1) text(ctx, l.text, x + 24, y + 11, s, C.dark);
    }
  }
}

// ---- yellow fact box ----
function facts(ctx, t) {
  for (const f of FACTS) {
    if (t < f.t0 || t >= f.t1) continue;
    const s = 3, pad = 22;
    const tw = Math.max(...f.lines.map((ln) => textW(ln, s)));
    const w = tw + pad * 2 + 62, h = f.lines.length * 34 + pad * 2 - 10;
    const x = Math.round((W - w) / 2), pop = outBack((t - f.t0) / 0.18);
    const y = Math.round(f.at[1] + (1 - pop) * 60);
    plate(ctx, x, y, w, h, C.yellow, { shadow: 7 });
    plate(ctx, x + pad - 4, y + h / 2 - 22, 44, 44, C.red, { border: 4, shadow: 0 });
    text(ctx, '!', x + pad + 8, y + h / 2 - 12, 3, C.white);
    f.lines.forEach((ln, i) => text(ctx, ln, x + pad + 58, y + pad + i * 34, s, C.dark));
  }
}

// ---- pop words ("FLICK!", "x2!") ----
function pops(ctx, t, state) {
  for (const p of POPS) {
    const age = t - p.t;
    if (age < 0 || age >= p.dur) continue;
    let x, y;
    if (p.anchor) { const a = state.anchors[p.anchor]; if (!a || !a[2]) continue; x = a[0] + p.off[0]; y = a[1] + p.off[1]; } else [x, y] = p.at;
    const s = age < 0.07 ? 9 : 7;
    const col = p.style === 'red' ? C.red : p.style === 'blue' ? C.lightBlue : C.yellow;
    if (p.dur - age < 0.1 && Math.floor(age * 30) % 2) continue;      // flicker out
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(-0.11); ctx.transform(1, 0, -0.25, 1, 0, 0);
    for (const [dx, dy] of [[-4, 0], [4, 0], [0, -4], [0, 4], [6, 6]]) text(ctx, p.text, dx, dy, s, C.dark);
    text(ctx, p.text, 0, 0, s, col);
    ctx.restore();
  }
}

// ---- sparkles on the clean floor ----
function sparkles(ctx, state) {
  for (const sp of state.sparkles) {
    const k = Math.sin(Math.PI * sp.age);
    const L = Math.round((10 + 26 * k) * sp.size / 4) * 4, th = 8;
    const x = Math.round(sp.x / 4) * 4, y = Math.round(sp.y / 4) * 4;
    ctx.fillStyle = C.dark; ctx.fillRect(x - L - 4, y - th / 2 - 4, 2 * L + 8, th + 8); ctx.fillRect(x - th / 2 - 4, y - L - 4, th + 8, 2 * L + 8);
    ctx.fillStyle = C.white; ctx.fillRect(x - L, y - th / 2, 2 * L, th); ctx.fillRect(x - th / 2, y - L, th, 2 * L);
    ctx.fillStyle = C.yellow; ctx.fillRect(x - th / 2, y - th / 2, th, th);
  }
}

// ---- curved arrow round the side brush ----
function ringArrow(ctx, t, state) {
  if (t < T.reveal + 0.3 || t >= T.ch1) return;
  const pts = state.ring.filter((p) => p[2]);
  if (pts.length < 5) return;
  const n = Math.min(pts.length, Math.ceil(pts.length * clamp01((t - T.reveal - 0.3) / 0.3)));
  const shown = pts.slice(0, n);
  line(ctx, shown, 12, C.dark); line(ctx, shown, 5, C.yellow);
  if (n === pts.length) {
    const a = pts[pts.length - 1], b = pts[pts.length - 4];
    const ang = Math.atan2(a[1] - b[1], a[0] - b[0]);
    ctx.save(); ctx.translate(a[0], a[1]); ctx.rotate(ang);
    ctx.fillStyle = C.dark; ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(-14, -24); ctx.lineTo(-14, 24); ctx.fill();
    ctx.fillStyle = C.yellow; ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -14); ctx.lineTo(-8, 14); ctx.fill();
    ctx.restore();
    const i = Math.floor(((t * 1.0) % 1) * (pts.length - 1));
    const p = pts[i];
    ctx.fillStyle = C.dark; ctx.fillRect(p[0] - 11, p[1] - 11, 22, 22);
    ctx.fillStyle = C.white; ctx.fillRect(p[0] - 7, p[1] - 7, 14, 14);
  }
}

// ---- arrows beside the wheels (chapter 3) ----
function wheelArrows(ctx, t, state) {
  if (t < 22.6 || t >= T.ch4) return;
  const grow = clamp01((t - 22.6) / 0.25);
  state.wheelArrows.forEach(([p0, p1], i) => {
    if (!p0[2] || !p1[2]) return;
    const ex = p0[0] + (p1[0] - p0[0]) * grow, ey = p0[1] + (p1[1] - p0[1]) * grow;
    const col = i === 0 ? C.lightBlue : C.yellow;
    line(ctx, [p0, [ex, ey]], 22, C.dark); line(ctx, [p0, [ex, ey]], 12, col);
    const ang = Math.atan2(ey - p0[1], ex - p0[0]);
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(ang);
    ctx.fillStyle = C.dark; ctx.beginPath(); ctx.moveTo(40, 0); ctx.lineTo(-10, -34); ctx.lineTo(-10, 34); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(28, 0); ctx.lineTo(-4, -22); ctx.lineTo(-4, 22); ctx.fill();
    ctx.restore();
  });
}

export function drawHud(ctx, t, state, opts = {}) {
  ctx.imageSmoothingEnabled = false;
  sparkles(ctx, state);
  ringArrow(ctx, t, state);
  wheelArrows(ctx, t, state);
  labels(ctx, t, state);
  pops(ctx, t, state);
  facts(ctx, t);
  title(ctx, t);
  banner(ctx, t);
  topBar(ctx, t, state);
  if (opts.watermark) text(ctx, opts.watermark, W - 30 - textW(opts.watermark, 2), H - 50, 2, '#8090c8');
}
