// Everything drawn on top of the 3D picture at full size (1080x1920):
// top bar (speed, speed meter, plasma temperature), title, chapter banners, labels,
// fact boxes, stamped words, tick lists and the tracker along the bottom.
// All text is the bundled pixel font, drawn from an 8-pixel master and scaled up
// by whole numbers so every pixel stays crisp.
import { W, H, T, TITLE, BANNERS, LABELS, FACTS, POPS, CHAIN, HITS, LISTS, COUNTER_LABEL, PLASMA_TEMP, speedTag } from './timeline.js';

const C = {
  dark: '#06070c', ink: '#12151f', panel: '#232836', white: '#f4f1e6', pink: '#ff3d9a', pinkDark: '#8a1c58', yellow: '#ffe23d', cyan: '#3df2ff',
  green: '#52e07a', lime: '#b6ff4a', orange: '#ff8a2a', violet: '#a98bff', grey: '#aab3c2', dim: '#4a5261', lcd: '#1a0714', red: '#e8413c',
};
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const outBack = (u) => { u = clamp01(u); const c = 1.9; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };
const fract = (x) => ((x % 1) + 1) % 1;
const hash = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);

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
  for (let i = 0; i < str.length; i++) g.fillText(str[i], i * 8, 12);      // one letter at a time: stops 'fi' and 'fl' being joined into one glyph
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
/** Text with a thick dark edge and a coloured drop shadow: readable over anything. */
function loud(ctx, str, x, y, s, color, shadow) {
  const o = Math.max(4, Math.round(s * 0.6));
  for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, -o], [-o, o], [o, o]]) text(ctx, str, x + dx, y + dy, s, C.dark);
  if (shadow) { for (const [dx, dy] of [[o, 0], [0, o], [o, o]]) text(ctx, str, x + s + dx, y + s + dy, s, C.dark); text(ctx, str, x + s, y + s, s, shadow); }
  text(ctx, str, x, y, s, color);
}
function plate(ctx, x, y, w, h, fill, { border = 4, shadow = 6, stroke = C.dark, shadowColor = C.dark } = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (shadow) { ctx.fillStyle = shadowColor; ctx.fillRect(x + shadow, y + shadow, w, h); }
  ctx.fillStyle = stroke; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill; ctx.fillRect(x + border, y + border, w - border * 2, h - border * 2);
}
function line(ctx, pts, width, color) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
}

// ---- hits: flash, glitch bands and speed lines ----
function impact(ctx, t) {
  for (const [ht, s] of HITS) {
    const age = t - ht;
    if (age < 0 || age > 0.3) continue;
    if (s >= 0.9 && age < 0.1) {
      for (let i = 0; i < 6; i++) {
        const f = Math.floor(age * 30);
        const y = Math.floor(hash(ht + i, f) * (H - 160) / 8) * 8, h = 24 + Math.floor(hash(i, ht + f) * 12) * 8;
        const dx = (Math.floor(hash(ht * 3 + i, f + 9) * 16) - 8) * 12;
        ctx.drawImage(ctx.canvas, 0, y, W, h, dx, y, W, h);
      }
    }
    if (s >= 0.8 && age < 0.1) { ctx.fillStyle = `rgba(244,241,230,${(0.38 * s * (1 - age / 0.1)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
    if (s >= 0.6 && age < 0.24) {
      const cx = 540, cy = 1000, n = 18;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + hash(ht, i) * 0.3;
        const r1 = 1150, len = (160 + 380 * hash(i, ht)) * s * (1 - age / 0.24);
        const wid = 0.01 + 0.016 * hash(ht + 1, i);
        ctx.fillStyle = [C.white, C.pink, C.white, C.cyan][i % 4];
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a - wid) * r1, cy + Math.sin(a - wid) * r1 * 1.4);
        ctx.lineTo(cx + Math.cos(a + wid) * r1, cy + Math.sin(a + wid) * r1 * 1.4);
        ctx.lineTo(cx + Math.cos(a) * (r1 - len), cy + Math.sin(a) * (r1 - len) * 1.4);
        ctx.fill();
      }
    }
  }
}

// ---- title ----
function title(ctx, t) {
  if (t > TITLE.out + 0.25) return;
  const lift = t > TITLE.out ? -1100 * (((t - TITLE.out) / 0.25) ** 2) : 0;
  let y = 200 + lift;
  for (const ln of TITLE.lines) {
    const base = ln.kind === 'plate' ? 17 : ln.kind === 'sub' ? 3 : 10;
    const hgt = ln.kind === 'plate' ? 206 : ln.kind === 'sub' ? 60 : 100;
    const age = t - ln.t;
    if (age >= 0) {
      const s = base + (ln.kind === 'sub' ? 0 : age < 0.034 ? 3 : age < 0.067 ? 1 : 0);      // slams in big, then settles
      const w = textW(ln.text, s), x = Math.round((W - w) / 2), dy = Math.round((base - s) * 4);
      const first = age < 0.034;
      if (ln.kind === 'plate') {
        ctx.save(); ctx.translate(W / 2, y + 80); ctx.rotate(-0.035); ctx.translate(-W / 2, -(y + 80));
        plate(ctx, x - 30, y + dy + 6, w + 60, 8 * s + 44, first ? C.white : C.pink, { border: 6, shadow: 12, shadowColor: C.dark });
        text(ctx, ln.text, x, y + dy + 28, s, first ? C.dark : C.white, first ? null : C.pinkDark);
        ctx.restore();
      } else if (ln.kind === 'sub') {
        const drop = (1 - outBack(age / 0.16)) * 50;
        plate(ctx, x - 18, y + drop, w + 36, 8 * s + 24, C.ink, { shadow: 5, stroke: C.cyan });
        text(ctx, ln.text, x, y + drop + 12, s, C.cyan);
      } else loud(ctx, ln.text, x, y + dy + 6, s, first ? C.pink : C.white, C.pinkDark);
    }
    y += hgt;
  }
}

// ---- chapter banner: a slanted dark strip with a red number, slamming in from the left ----
function banner(ctx, t) {
  for (const b of BANNERS) {
    if (t < b.t0 || t >= b.t1) continue;
    const age = t - b.t0;
    const s = [6, 5, 4].find((k) => textW(b.text, k) <= 800 - (b.num ? 90 : 0)) ?? 4;
    const tw = textW(b.text, s), h = 8 * s + 36, badge = b.num ? h + 8 : 0;
    const w = tw + 56 + badge;
    const slide = (1 - outBack(age / 0.2)) * -900;
    const out = clamp01((t - (b.t1 - 0.1)) / 0.1);
    if (out >= 1) continue;
    const x = Math.round((W - w) / 2 + slide + out * 1100), y = 190;
    ctx.save();
    ctx.transform(1, 0, -0.22, 1, 0.22 * (y + h / 2), 0);
    plate(ctx, x, y, w, h, age < 0.07 ? C.white : C.ink, { border: 5, shadow: 9, shadowColor: C.pink, stroke: C.white });
    if (b.num) {
      ctx.fillStyle = C.dark; ctx.fillRect(x - 8, y - 8, badge, h + 16);
      ctx.fillStyle = C.pink; ctx.fillRect(x - 3, y - 3, badge - 10, h + 6);
      text(ctx, String(b.num), x - 3 + Math.round((badge - 10 - 8 * s + s) / 2), y + 18, s, C.white, C.dark);
    }
    text(ctx, b.text, x + badge + 28, y + 18, s, age < 0.07 ? C.dark : C.white);
    ctx.restore();
  }
}

// ---- labels with leader lines; some lock a target bracket onto the thing ----
function labels(ctx, t, state) {
  for (const l of LABELS) {
    if (t < l.t0 || t >= l.t1) continue;
    const a = state.anchors[l.anchor];
    if (!a || !a[2]) continue;
    const age = t - l.t0;
    const col = C[l.tab];
    const s = 3, w = textW(l.text, s) + 44, h = 48;
    const [x, y] = l.at;
    const ax = Math.round(a[0]), ay = Math.round(a[1]);
    const ex = ax < x + w / 2 ? x : x + w, ey = y + h / 2;
    const u = clamp01(age / 0.12);
    const lx = ax + (ex - ax) * u, ly = ay + (ey - ay) * u;
    line(ctx, [[ax, ay], [lx, ly]], 9, C.dark);
    line(ctx, [[ax, ay], [lx, ly]], 4, col);
    if (l.bracket) {
      // target bracket: starts wide, snaps shut round the target
      const r = Math.round(l.bracket * (1 + 1.2 * clamp01(1 - age / 0.18)) / 4) * 4, k = Math.round(r * 0.5), th = 8;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cx = ax + sx * r, cy = ay + sy * r;
        ctx.fillStyle = C.dark; ctx.fillRect(Math.min(cx, cx - sx * k) - 3, cy - th / 2 - 3, k + 6, th + 6); ctx.fillRect(cx - th / 2 - 3, Math.min(cy, cy - sy * k) - 3, th + 6, k + 6);
        ctx.fillStyle = age < 0.25 && Math.floor(age * 20) % 2 ? C.white : col; ctx.fillRect(Math.min(cx, cx - sx * k), cy - th / 2, k, th); ctx.fillRect(cx - th / 2, Math.min(cy, cy - sy * k), th, k);
      }
    } else {
      ctx.fillStyle = C.dark; ctx.fillRect(ax - 10, ay - 10, 20, 20);
      ctx.fillStyle = age < 0.3 && Math.floor(age * 20) % 2 ? C.white : col; ctx.fillRect(ax - 6, ay - 6, 12, 12);
    }
    if (age > 0.1) {
      const open = clamp01((age - 0.1) / 0.1);
      const cw = Math.max(16, Math.round(w * open));
      const px = ex === x ? x : x + w - cw;
      plate(ctx, px, y, cw, h, age < 0.24 ? col : C.ink, { border: 4, shadow: 5, stroke: col });
      if (open >= 1) text(ctx, l.text, x + 22, y + 12, s, age < 0.24 ? C.dark : C.white);
    }
  }
}

// ---- fact box ----
function facts(ctx, t) {
  for (const f of FACTS) {
    if (t < f.t0 || t >= f.t1) continue;
    const s = 3, pad = 22;
    const tw = Math.max(...f.lines.map((ln) => textW(ln, s)));
    const w = tw + pad * 2 + 62, h = f.lines.length * 34 + pad * 2 - 10;
    const x = Math.round((W - w) / 2), pop = outBack((t - f.t0) / 0.18);
    const out = clamp01((t - (f.t1 - 0.1)) / 0.1);
    const y = Math.round(1236 + (1 - pop) * 80 + out * 700);
    plate(ctx, x, y, w, h, t - f.t0 < 0.07 ? C.white : C.ink, { shadow: 8, border: 5, stroke: C.yellow });
    plate(ctx, x + pad - 4, y + h / 2 - 22, 44, 44, C.yellow, { border: 4, shadow: 0 });
    text(ctx, '!', x + pad + 8, y + h / 2 - 12, 3, C.dark);
    f.lines.forEach((ln, i) => text(ctx, ln, x + pad + 58, y + pad + i * 34, s, C.white, C.dark));
  }
}

// ---- stamped words ----
function pops(ctx, t) {
  for (const p of POPS) {
    const age = t - p.t;
    if (age < 0 || age >= p.dur) continue;
    if (p.dur - age < 0.1 && Math.floor(age * 30) % 2) continue;      // flicker out
    const [x, y] = p.at;
    const fit = (list) => list.find((k) => x + textW(p.text, k) <= W - 50) ?? list[list.length - 1];
    let s = p.small ? 4 : p.big ? fit([13, 12, 11, 10, 9, 8]) : p.mid ? fit([8, 7, 6, 5]) : 7;
    if (age < 0.034) s += p.big ? 4 : 2; else if (age < 0.067) s += 1;
    const col = age < 0.034 ? C.white : C[p.style];
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(-0.07); ctx.transform(1, 0, -0.2, 1, 0, 0);
    loud(ctx, p.text, 0, 0, s, col, p.small ? null : p.style === 'pink' ? C.white : C.pinkDark);
    ctx.restore();
  }
}

// ---- top bar: speed tag, speed meter, plasma temperature ----
function topBar(ctx, t, state) {
  const y = 100, h = 48;
  const tag = speedTag(t);
  plate(ctx, 20, y, 48, h, C.pink, { shadow: 4 });
  ctx.fillStyle = C.white;
  for (const dx of [0, 14]) { ctx.beginPath(); ctx.moveTo(32 + dx, y + 12); ctx.lineTo(44 + dx, y + 24); ctx.lineTo(32 + dx, y + 36); ctx.fill(); }
  const fill = tag.mode === 'real' ? C.panel : tag.mode === 'slowing' ? C.cyan : C.yellow;
  plate(ctx, 64, y, 324, h, fill, { shadow: 4 });
  text(ctx, tag.text, 80, y + 12, 3, tag.mode === 'real' ? C.white : C.dark);
  plate(ctx, 400, y, 300, h, C.ink, { shadow: 4 });
  const full = Math.round(1 + 5 * state.speed);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = C.panel; ctx.fillRect(410 + i * 47, y + 12, 39, h - 24);
    if (i >= full) continue;
    ctx.fillStyle = i === full - 1 && full < 6 ? C.white : i < 2 ? C.cyan : i < 4 ? C.yellow : C.pink;
    ctx.fillRect(410 + i * 47, y + 12, 39, h - 24);
  }
  // plasma temperature, in millions of degrees C
  plate(ctx, 712, y, 168, h, C.panel, { shadow: 4 });
  text(ctx, COUNTER_LABEL[0], 724, y + 7, 2, C.white);
  text(ctx, COUNTER_LABEL[1], 724, y + 27, 2, C.white);
  plate(ctx, 876, y, 184, h, C.lcd, { shadow: 4 });
  const rising = state.temp > 0 && state.temp < PLASMA_TEMP;
  ctx.fillStyle = rising && Math.floor(t * 7.5) % 2 ? C.pinkDark : C.pink; ctx.fillRect(888, y + 19, 10, 10);
  const s = String(Math.round(state.temp));
  text(ctx, s, 1048 - textW(s, 3) - 3, y + 12, 3, state.temp >= PLASMA_TEMP ? C.yellow : C.pink);
}

// ---- the tracker along the bottom: FUEL > HEAT > MAGNETS > ENERGY > REAL? ----
function chain(ctx, t) {
  if (t < T.ch1) return;
  const up = (1 - outBack((t - T.ch1) / 0.25)) * 300 + clamp01((t - 53.0) / 0.15) * 700;
  const y0 = 1380 + up, x0 = 150, gap = 195;
  plate(ctx, 56, y0, 968, 132, C.ink, { stroke: C.dim, shadow: 7, border: 4 });
  for (let i = 0; i < CHAIN.length; i++) {
    const n = CHAIN[i], x = x0 + i * gap, yc = y0 + 84, no = n.state === 'no';
    if (i < CHAIN.length - 1) {
      ctx.fillStyle = C.panel; ctx.fillRect(x + 26, yc - 5, gap - 52, 10);
      if (t >= CHAIN[i + 1].t) { ctx.fillStyle = CHAIN[i + 1].state === 'no' ? C.pink : C.green; ctx.fillRect(x + 26, yc - 5, gap - 52, 10); }
    }
    const lit = t >= n.t, age = t - n.t;
    const r = lit && age < 0.12 ? 30 : 24;
    ctx.fillStyle = C.dark; ctx.fillRect(x - r - 4, yc - r - 4, 2 * r + 8, 2 * r + 8);
    ctx.fillStyle = lit ? (age < 0.12 ? C.white : no ? C.pink : C.green) : C.panel; ctx.fillRect(x - r, yc - r, 2 * r, 2 * r);
    if (lit) {
      ctx.strokeStyle = C.dark; ctx.lineWidth = 8; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; ctx.beginPath();
      if (no) { ctx.moveTo(x - 12, yc - 12); ctx.lineTo(x + 12, yc + 12); ctx.moveTo(x + 12, yc - 12); ctx.lineTo(x - 12, yc + 12); } else { ctx.moveTo(x - 14, yc); ctx.lineTo(x - 4, yc + 10); ctx.lineTo(x + 14, yc - 10); }
      ctx.stroke();
    }
    text(ctx, n.name, x - Math.round(textW(n.name, 3) / 2), y0 + 16, 3, lit ? C.white : C.dim);
  }
}

// ---- tick lists (chapter 5): a titled panel whose lines type themselves in ----
function lists(ctx, t) {
  for (const L of LISTS) {
    if (t < L.t0 || t >= L.t1) continue;
    const age = t - L.t0, out = clamp01((t - (L.t1 - 0.1)) / 0.1);
    const x = 90, w = 900, y = Math.round(L.y - (1 - outBack(age / 0.2)) * 80 - out * 900), h = 92 + L.lines.length * 66;
    plate(ctx, x, y, w, h, C.ink, { border: 5, shadow: 10, stroke: C.white });
    ctx.fillStyle = C.white; ctx.fillRect(x + 5, y + 5, w - 10, 62);
    text(ctx, L.title, x + 28, y + 22, 4, C.dark);
    L.lines.forEach((ln, i) => {
      const a = t - ln.t;
      if (a < 0) return;
      const ly = y + 88 + i * 66;
      plate(ctx, x + 28, ly, 44, 44, a < 0.07 ? C.white : ln.ok ? C.green : C.pink, { border: 4, shadow: 0 });
      ctx.strokeStyle = C.dark; ctx.lineWidth = 7; ctx.beginPath();
      const cx = x + 50, cy = ly + 22;
      if (ln.ok) { ctx.moveTo(cx - 11, cy); ctx.lineTo(cx - 3, cy + 8); ctx.lineTo(cx + 11, cy - 8); } else { ctx.moveTo(cx - 9, cy - 9); ctx.lineTo(cx + 9, cy + 9); ctx.moveTo(cx + 9, cy - 9); ctx.lineTo(cx - 9, cy + 9); }
      ctx.stroke();
      const n = Math.min(ln.text.length, Math.floor((a / 0.25) * ln.text.length) + 1);
      text(ctx, ln.text.slice(0, n), x + 96, ly + 6, 4, ln.ok ? C.white : C.pink);
    });
  }
}

export function drawHud(ctx, t, state, opts = {}) {
  ctx.imageSmoothingEnabled = false;
  impact(ctx, t);
  labels(ctx, t, state);
  chain(ctx, t);
  lists(ctx, t);
  facts(ctx, t);
  pops(ctx, t);
  title(ctx, t);
  banner(ctx, t);
  topBar(ctx, t, state);
  if (opts.watermark) text(ctx, opts.watermark, W - 30 - textW(opts.watermark, 2), 60, 2, '#6a7080');
}
