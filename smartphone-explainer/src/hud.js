// Everything drawn on top of the 3D picture at full size (1080x1920):
// top bar with the stopwatch, title, chapter banners, part labels, fact boxes,
// big stamped words, the chain along the bottom, tap ripples, flashes.
// All text is the bundled pixel font, drawn from an 8-pixel master and scaled up
// by whole numbers so every pixel stays crisp.
import { W, H, T, TITLE, BANNERS, LABELS, FACTS, POPS, CHAIN, HITS, COUNTER_LABEL, TOTAL_MS, speedTag } from './timeline.js';

const C = {
  dark: '#0a0820', ink: '#15122e', plum: '#2a2550', white: '#fffdf4', yellow: '#ffe23d', magenta: '#ff3d9a', cyan: '#3df2ff',
  violet: '#8a4dff', orange: '#ffa726', lcd: '#06141c', lcdOn: '#3df2ff', lcdGhost: '#0d2530',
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
      // glitch: a few bands of the picture jump sideways
      for (let i = 0; i < 6; i++) {
        const f = Math.floor(age * 30);
        const y = Math.floor(hash(ht + i, f) * (H - 160) / 8) * 8, h = 24 + Math.floor(hash(i, ht + f) * 12) * 8;
        const dx = (Math.floor(hash(ht * 3 + i, f + 9) * 16) - 8) * 12;
        ctx.drawImage(ctx.canvas, 0, y, W, h, dx, y, W, h);
      }
    }
    if (s >= 0.8 && age < 0.1) { ctx.fillStyle = `rgba(255,253,244,${(0.42 * s * (1 - age / 0.1)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
    if (s >= 0.5 && age < 0.26) {
      // speed lines round the edge
      const cx = 540, cy = 1000, n = 22;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + hash(ht, i) * 0.25;
        const r1 = 1150, len = (180 + 420 * hash(i, ht)) * s * (1 - age / 0.26);
        const wid = 0.012 + 0.02 * hash(ht + 1, i);
        ctx.fillStyle = [C.white, C.cyan, C.magenta, C.yellow][i % 4];
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a - wid) * r1, cy + Math.sin(a - wid) * r1 * 1.4);
        ctx.lineTo(cx + Math.cos(a + wid) * r1, cy + Math.sin(a + wid) * r1 * 1.4);
        ctx.lineTo(cx + Math.cos(a) * (r1 - len), cy + Math.sin(a) * (r1 - len) * 1.4);
        ctx.fill();
      }
    }
  }
}

// ---- top bar ----
function topBar(ctx, t, state) {
  const y = 100, h = 48;
  const tag = speedTag(t);
  plate(ctx, 20, y, 48, h, C.magenta, { shadow: 4 });
  ctx.fillStyle = C.white;
  for (const dx of [0, 14]) { ctx.beginPath(); ctx.moveTo(32 + dx, y + 12); ctx.lineTo(44 + dx, y + 24); ctx.lineTo(32 + dx, y + 36); ctx.fill(); }
  const fill = tag.mode === 'real' ? C.magenta : tag.mode === 'slowing' ? C.cyan : C.yellow;
  plate(ctx, 64, y, 324, h, fill, { shadow: 4 });
  text(ctx, tag.text, 80, y + 12, 3, tag.mode === 'real' ? C.white : C.dark);
  // speed meter
  plate(ctx, 400, y, 300, h, C.ink, { shadow: 4 });
  const full = Math.round(1 + 5 * state.speed);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = C.plum; ctx.fillRect(410 + i * 47, y + 12, 39, h - 24);
    if (i >= full) continue;
    ctx.fillStyle = i === full - 1 && full < 6 ? C.white : i < 2 ? C.cyan : i < 4 ? C.yellow : C.magenta;
    ctx.fillRect(410 + i * 47, y + 12, 39, h - 24);
  }
  // stopwatch
  plate(ctx, 712, y, 168, h, C.violet, { shadow: 4 });
  text(ctx, COUNTER_LABEL[0], 724, y + 7, 2, C.white);
  text(ctx, COUNTER_LABEL[1], 724, y + 27, 2, C.white);
  plate(ctx, 876, y, 184, h, C.lcd, { shadow: 4 });
  const running = state.ms !== null && state.ms < TOTAL_MS;
  ctx.fillStyle = running && Math.floor(t * 7.5) % 2 ? C.lcdGhost : C.lcdOn; ctx.fillRect(888, y + 19, 10, 10);
  const s = state.ms === null ? '---' : String(Math.round(state.ms));
  text(ctx, s, 1048 - textW(s, 3) - 3, y + 12, 3, state.ms !== null && state.ms >= TOTAL_MS ? C.yellow : C.lcdOn);
}

// ---- title ----
function title(ctx, t) {
  if (t > TITLE.out + 0.25) return;
  const lift = t > TITLE.out ? -1100 * (((t - TITLE.out) / 0.25) ** 2) : 0;
  let y = 196 + lift;
  for (const ln of TITLE.lines) {
    const base = ln.kind === 'plate' ? 20 : ln.kind === 'sub' ? 3 : 9;
    const hgt = ln.kind === 'plate' ? 232 : ln.kind === 'sub' ? 60 : 92;
    const age = t - ln.t;
    if (age >= 0) {
      const s = base + (ln.kind === 'sub' ? 0 : age < 0.034 ? 3 : age < 0.067 ? 1 : 0);      // slams in big, then settles
      const w = textW(ln.text, s), x = Math.round((W - w) / 2), dy = Math.round((base - s) * 4);
      const first = age < 0.034;
      if (ln.kind === 'plate') {
        ctx.save(); ctx.translate(W / 2, y + 100); ctx.rotate(-0.045); ctx.translate(-W / 2, -(y + 100));
        plate(ctx, x - 30, y + dy + 6, w + 60, 8 * s + 44, first ? C.white : C.yellow, { border: 6, shadow: 12, shadowColor: C.magenta });
        text(ctx, ln.text, x, y + dy + 28, s, C.dark);
        ctx.restore();
      } else if (ln.kind === 'sub') {
        const drop = (1 - outBack(age / 0.16)) * 50;
        plate(ctx, x - 18, y + drop, w + 36, 8 * s + 24, C.ink, { shadow: 5, stroke: C.cyan, shadowColor: C.dark });
        text(ctx, ln.text, x, y + drop + 12, s, C.white);
      } else loud(ctx, ln.text, x, y + dy + 6, s, first ? C.yellow : C.white, C.magenta);
    }
    y += hgt;
  }
}

// ---- chapter banner: a slanted yellow strip that slams in from the left ----
function banner(ctx, t) {
  for (const b of BANNERS) {
    if (t < b.t0 || t >= b.t1) continue;
    const age = t - b.t0;
    const s = [6, 5, 4].find((k) => textW(b.text, k) <= 780) ?? 4;
    const tw = textW(b.text, s), h = 8 * s + 36, badge = b.num ? h + 8 : 0;
    const w = tw + 56 + badge;
    const slide = (1 - outBack(age / 0.2)) * -900;
    const out = clamp01((t - (b.t1 - 0.1)) / 0.1);
    if (out >= 1) continue;
    const x = Math.round((W - w) / 2 + slide + out * 1100), y = 182;
    ctx.save();
    ctx.transform(1, 0, -0.22, 1, 0.22 * (y + h / 2), 0);
    plate(ctx, x, y, w, h, age < 0.07 ? C.white : C.yellow, { border: 5, shadow: 9, shadowColor: C.magenta });
    if (b.num) {
      ctx.fillStyle = C.dark; ctx.fillRect(x - 8, y - 8, badge, h + 16);
      ctx.fillStyle = C.magenta; ctx.fillRect(x - 3, y - 3, badge - 10, h + 6);
      text(ctx, String(b.num), x - 3 + Math.round((badge - 10 - 8 * s + s) / 2), y + 18, s, C.white, C.dark);
    }
    text(ctx, b.text, x + badge + 28, y + 18, s, C.dark);
    ctx.restore();
  }
}

// ---- part labels with leader lines ----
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
    ctx.fillStyle = C.dark; ctx.fillRect(ax - 10, ay - 10, 20, 20);
    ctx.fillStyle = age < 0.3 && Math.floor(age * 20) % 2 ? C.white : col; ctx.fillRect(ax - 6, ay - 6, 12, 12);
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
    plate(ctx, x, y, w, h, t - f.t0 < 0.07 ? C.white : C.magenta, { shadow: 8, shadowColor: C.dark, border: 5 });
    plate(ctx, x + pad - 4, y + h / 2 - 22, 44, 44, C.yellow, { border: 4, shadow: 0 });
    text(ctx, '!', x + pad + 8, y + h / 2 - 12, 3, C.dark);
    f.lines.forEach((ln, i) => text(ctx, ln, x + pad + 58, y + pad + i * 34, s, C.white, C.dark));
  }
}

// ---- the chain along the bottom: TAP > GRID > CHIP > SCREEN > BUZZ ----
function chain(ctx, t) {
  if (t < T.ch1 || t >= T.outro + 0.12) return;
  const up = (1 - outBack((t - T.ch1) / 0.25)) * 300 + clamp01((t - T.outro) / 0.12) * 500;
  const y0 = 1380 + up, x0 = 150, gap = 195;
  plate(ctx, 56, y0, 968, 152, C.ink, { stroke: C.violet, shadow: 7, border: 4 });
  for (let i = 0; i < CHAIN.length; i++) {
    const n = CHAIN[i], x = x0 + i * gap, yc = y0 + 76;
    if (i < CHAIN.length - 1) {
      const k = clamp01((t - n.t) / (CHAIN[i + 1].t - n.t));
      ctx.fillStyle = C.plum; ctx.fillRect(x + 22, yc - 5, gap - 44, 10);
      if (k > 0) { ctx.fillStyle = C.cyan; ctx.fillRect(x + 22, yc - 5, Math.round((gap - 44) * k / 4) * 4, 10); }
    }
    const lit = t >= n.t, age = t - n.t;
    const r = lit && age < 0.12 ? 28 : 22;
    ctx.fillStyle = C.dark; ctx.fillRect(x - r - 4, yc - r - 4, 2 * r + 8, 2 * r + 8);
    ctx.fillStyle = lit ? (age < 0.12 ? C.white : C.yellow) : C.plum; ctx.fillRect(x - r, yc - r, 2 * r, 2 * r);
    text(ctx, n.name, x - Math.round(textW(n.name, 3) / 2), y0 + 14, 3, lit ? C.white : '#6a66a0');
    if (lit) { const ms = n.ms + ' MS'; text(ctx, ms, x - Math.round(textW(ms, 3) / 2), y0 + 112, 3, C.cyan); }
  }
}

// ---- stamped words ----
function pops(ctx, t) {
  for (const p of POPS) {
    const age = t - p.t;
    if (age < 0 || age >= p.dur) continue;
    if (p.dur - age < 0.1 && Math.floor(age * 30) % 2) continue;      // flicker out
    const [x, y] = p.at;
    let s = p.small ? 4 : p.big ? ([13, 12, 11, 10, 9, 8].find((k) => x + textW(p.text, k) <= W - 50) ?? 8) : 7;
    if (age < 0.034) s += p.big ? 4 : 2; else if (age < 0.067) s += 1;
    const col = age < 0.034 ? C.white : C[p.style];
    const shadow = p.style === 'magenta' ? C.cyan : C.magenta;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(-0.09); ctx.transform(1, 0, -0.22, 1, 0, 0);
    loud(ctx, p.text, 0, 0, s, col, p.small ? null : shadow);
    ctx.restore();
  }
}

// ---- square ripples where the finger taps ----
function ripples(ctx, state) {
  for (const r of state.ripples) {
    if (!r.p[2]) continue;
    const x = Math.round(r.p[0] / 4) * 4, y = Math.round(r.p[1] / 4) * 4;
    for (let k = 0; k < 2; k++) {
      const a = r.age - k * 0.25;
      if (a <= 0) continue;
      const R = Math.round((16 + 110 * a) / 4) * 4, th = a > 0.7 ? 4 : 8;
      ctx.fillStyle = C.dark;
      ctx.fillRect(x - R - 4, y - R - 4, 2 * R + 8, th + 8); ctx.fillRect(x - R - 4, y + R - th - 4, 2 * R + 8, th + 8);
      ctx.fillRect(x - R - 4, y - R - 4, th + 8, 2 * R + 8); ctx.fillRect(x + R - th - 4, y - R - 4, th + 8, 2 * R + 8);
      ctx.fillStyle = k ? C.cyan : a < 0.2 ? C.white : C.yellow;
      ctx.fillRect(x - R, y - R, 2 * R, th); ctx.fillRect(x - R, y + R - th, 2 * R, th);
      ctx.fillRect(x - R, y - R, th, 2 * R); ctx.fillRect(x + R - th, y - R, th, 2 * R);
    }
  }
}

export function drawHud(ctx, t, state, opts = {}) {
  ctx.imageSmoothingEnabled = false;
  impact(ctx, t);
  ripples(ctx, state);
  labels(ctx, t, state);
  chain(ctx, t);
  facts(ctx, t);
  pops(ctx, t);
  title(ctx, t);
  banner(ctx, t);
  topBar(ctx, t, state);
  if (opts.watermark) text(ctx, opts.watermark, W - 30 - textW(opts.watermark, 2), H - 50, 2, '#6a66a0');
}
