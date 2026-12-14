// Everything drawn on top of the 3D picture at full size (1080x1920): top bar (speed tag and
// section tracker), title, huge stamped words, banners, labels, fact chips, the lock-on bracket
// and the green symbols on the cockpit's head-up display.
// All text is the bundled pixel font, drawn from an 8-pixel master and scaled up by whole
// numbers so every pixel stays crisp.
import { W, H, B, TITLE, SECTIONS, STAMPS, BANNERS, LABELS, CHIPS, STREAKS, FREEZES, speedTag, DURATION } from './timeline.js';

export const C = {
  dark: '#06070c', ink: '#12151f', panel: '#232836', white: '#f4f1e6', orange: '#ff8a2a', orangeDark: '#8a3c10', yellow: '#ffe23d', cyan: '#3df2ff',
  green: '#52e07a', grey: '#aab3c2', dim: '#4a5261', hud: '#7dff9a',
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
  const tmp = document.createElement('canvas'); tmp.width = 8; tmp.height = 16;
  const g = tmp.getContext('2d', { willReadFrequently: true });
  g.font = '8px PressStart2P'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.fillText('H', 0, 12);
  const d = g.getImageData(0, 0, 8, 16).data;
  outer: for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) if (d[(y * 8 + x) * 4 + 3] > 110) { topRow = y; break outer; }
}
const textW = (str, s) => str.length * 8 * s - s;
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

// ---- speed lines: thin wedges round the edge of the frame, pointing at the middle ----
function streaks(ctx, t) {
  for (const [t0, t1, k] of STREAKS) {
    if (t < t0 || t >= t1) continue;
    const f = Math.floor(t * 30), cx = 540, cy = 960, n = 22;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + hash(f, i) * 0.28;
      const r1 = 1250, len = (140 + 420 * hash(i, f)) * k;
      const wid = 0.006 + 0.012 * hash(f + 1, i);
      ctx.fillStyle = i % 3 ? C.white : C.cyan;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - wid) * r1, cy + Math.sin(a - wid) * r1 * 1.5);
      ctx.lineTo(cx + Math.cos(a + wid) * r1, cy + Math.sin(a + wid) * r1 * 1.5);
      ctx.lineTo(cx + Math.cos(a) * (r1 - len), cy + Math.sin(a) * (r1 - len) * 1.5);
      ctx.fill();
    }
  }
}

// ---- title ----
function title(ctx, t) {
  // the last shot runs into the first, but the title only lands on the first frame
  if (t > TITLE.out + 0.2) return;
  const lift = t > TITLE.out ? -1300 * (((t - TITLE.out) / 0.2) ** 2) : 0;
  let y = 250 + lift;
  for (const ln of TITLE.lines) {
    const base = ln.kind === 'huge' ? 26 : ln.kind === 'plate' ? 17 : 4;
    const hgt = ln.kind === 'huge' ? 250 : ln.kind === 'plate' ? 204 : 60;
    const age = t - ln.t;
    if (age >= 0) {
      const s = base + (ln.kind === 'sub' ? 0 : age < 0.034 ? 3 : age < 0.067 ? 1 : 0);      // slams in big, then settles
      const w = textW(ln.text, s), x = Math.round((W - w) / 2), dy = Math.round((base - s) * 4);
      const first = age < 0.034;
      if (ln.kind === 'plate') {
        ctx.save(); ctx.translate(W / 2, y + 80); ctx.rotate(-0.035); ctx.translate(-W / 2, -(y + 80));
        plate(ctx, x - 30, y + dy + 6, w + 60, 8 * s + 44, first ? C.white : C.orange, { border: 6, shadow: 12, shadowColor: C.dark });
        text(ctx, ln.text, x, y + dy + 28, s, first ? C.dark : C.white, first ? null : C.orangeDark);
        ctx.restore();
      } else if (ln.kind === 'sub') {
        const drop = (1 - outBack(age / 0.16)) * 50;
        plate(ctx, x - 20, y + drop, w + 40, 8 * s + 28, C.ink, { shadow: 5, stroke: C.cyan });
        text(ctx, ln.text, x, y + drop + 14, s, C.cyan);
      } else loud(ctx, ln.text, x, y + dy + 6, s, C.white, C.orange);
    }
    y += hgt;
  }
}

// ---- banner: a slanted dark strip that slams in from the left ----
function banner(ctx, t) {
  for (const b of BANNERS) {
    if (t < b.t0 || t >= b.t1) continue;
    const age = t - b.t0;
    const s = [7, 6, 5, 4].find((k) => textW(b.text, k) <= 860) ?? 4;
    const tw = textW(b.text, s), h = 8 * s + 40, w = tw + 64;
    const slide = (1 - outBack(age / 0.16)) * -1000;
    const out = clamp01((t - (b.t1 - 0.08)) / 0.08);
    if (out >= 1) continue;
    const x = Math.round((W - w) / 2 + slide + out * 1200), y = 196;
    ctx.save();
    ctx.transform(1, 0, -0.22, 1, 0.22 * (y + h / 2), 0);
    plate(ctx, x, y, w, h, age < 0.07 ? C.white : C.ink, { border: 5, shadow: 9, shadowColor: C.orange, stroke: C.white });
    text(ctx, b.text, x + 32, y + 20, s, age < 0.07 ? C.dark : C.white);
    ctx.restore();
  }
}

// ---- labels with leader lines ----
function labels(ctx, t, anchors) {
  for (const l of LABELS) {
    if (t < l.t0 || t >= l.t1) continue;
    const a = anchors[l.anchor];
    if (!a || !a[2]) continue;
    const age = t - l.t0;
    const col = C[l.tab];
    const s = 5, w = textW(l.text, s) + 48, h = 72;
    const [x, y] = l.at;
    const ax = Math.round(a[0]), ay = Math.round(a[1]);
    const ex = ax < x + w / 2 ? x : x + w, ey = y + h / 2;
    const u = clamp01(age / 0.08);
    const lx = ax + (ex - ax) * u, ly = ay + (ey - ay) * u;
    line(ctx, [[ax, ay], [lx, ly]], 12, C.dark);
    line(ctx, [[ax, ay], [lx, ly]], 6, col);
    ctx.fillStyle = C.dark; ctx.fillRect(ax - 13, ay - 13, 26, 26);
    ctx.fillStyle = age < 0.3 && Math.floor(age * 20) % 2 ? C.white : col; ctx.fillRect(ax - 8, ay - 8, 16, 16);
    if (age > 0.06) {
      const open = clamp01((age - 0.06) / 0.07);
      const cw = Math.max(16, Math.round(w * open));
      const px = ex === x ? x : x + w - cw;
      plate(ctx, px, y, cw, h, age < 0.2 ? col : C.ink, { border: 5, shadow: 6, stroke: col });
      if (open >= 1) text(ctx, l.text, x + 24, y + 16, s, age < 0.2 ? C.dark : C.white);
    }
  }
}

// ---- fact chips ----
function chips(ctx, t) {
  for (const f of CHIPS) {
    if (t < f.t0 || t >= f.t1) continue;
    const pad = 26, s = Math.max(...f.lines.map((ln) => textW(ln, 5))) + pad * 2 <= 960 ? 5 : 4, row = s * 11;
    const tw = Math.max(...f.lines.map((ln) => textW(ln, s)));
    const w = tw + pad * 2, h = f.lines.length * row + pad * 2 - (row - 8 * s);
    const x = Math.round((W - w) / 2), pop = outBack((t - f.t0) / 0.14);
    const y = Math.round(f.y + (1 - pop) * 90);
    plate(ctx, x, y, w, h, t - f.t0 < 0.07 ? C.white : C.ink, { shadow: 8, border: 5, stroke: C.yellow });
    f.lines.forEach((ln, i) => text(ctx, ln, x + pad + Math.round((tw - textW(ln, s)) / 2), y + pad + i * row, s, t - f.t0 < 0.07 ? C.dark : C.white));
  }
}

// ---- huge stamped words ----
function stamps(ctx, t) {
  for (const p of STAMPS) {
    const age = t - p.t;
    if (age < 0 || age >= p.dur) continue;
    if (p.dur - age < 0.07 && Math.floor(age * 30) % 2) continue;      // flicker out
    const [x, y] = p.at;
    const list = p.size === 'mid' ? [9, 8, 7] : [22, 20, 18, 16, 14, 13, 12, 11, 10, 9, 8];
    let s = list.find((k) => x + textW(p.text, k) <= W - 56) ?? list[list.length - 1];
    if (age < 0.034) s += 4; else if (age < 0.067) s += 1;
    const col = age < 0.034 ? C.white : C[p.style];
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(-0.06); ctx.transform(1, 0, -0.18, 1, 0, 0);
    loud(ctx, p.text, 0, 0, s, col, p.style === 'white' ? C.orange : C.dark);
    ctx.restore();
  }
}

// ---- top bar: speed tag on the left, section tracker on the right ----
function topBar(ctx, t) {
  const y = 104, h = 52;
  const tag = speedTag(t);
  plate(ctx, 20, y, 52, h, C.orange, { shadow: 4 });
  ctx.fillStyle = C.white;
  for (const dx of [0, 14]) { ctx.beginPath(); ctx.moveTo(34 + dx, y + 13); ctx.lineTo(47 + dx, y + 26); ctx.lineTo(34 + dx, y + 39); ctx.fill(); }
  const fill = tag.mode === 'real' ? C.panel : tag.mode === 'slowing' ? C.cyan : C.yellow;
  plate(ctx, 68, y, 324, h, fill, { shadow: 4 });
  text(ctx, tag.text, 84, y + 14, 3, tag.mode === 'real' ? C.white : C.dark);
  // tracker: four boxes that light up as each section starts
  const x0 = 404, bw = 164;
  for (let i = 0; i < SECTIONS.length; i++) {
    const sct = SECTIONS[i], next = SECTIONS[i + 1], x = x0 + i * bw;
    const on = t >= sct.t, now = on && (!next || t < next.t) && t < B(62);
    const age = t - sct.t;
    plate(ctx, x, y, bw + 4, h, now ? (age < 0.1 ? C.white : C.orange) : on ? C.panel : C.ink, { shadow: i === SECTIONS.length - 1 ? 4 : 0 });
    text(ctx, sct.name, x + Math.round((bw + 4 - textW(sct.name, 2)) / 2), y + 18, 2, now ? C.dark : on ? C.white : C.dim);
  }
}

// ---- lock-on bracket round the target ----
function lockOn(ctx, t, st, anchors) {
  const a = anchors.target;
  if (!a || !a[2]) return;
  const s = st.shot;
  const age = t - (s.id === 'search' ? s.t0 + 0.4 : s.t0);
  if (age < 0) return;
  const r0 = s.id === 'search' ? 44 : s.id === 'drone' ? 250 : 150;
  const r = Math.round(r0 * (1 + 1.4 * clamp01(1 - age / 0.16)) / 4) * 4, k = Math.round(r * 0.45), th = 10;
  const col = st.lock === 2 || (s.id === 'search' && age > 0.2) ? C.cyan : C.yellow;
  const ax = Math.round(a[0]), ay = Math.round(a[1]);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = ax + sx * r, cy = ay + sy * r;
    ctx.fillStyle = C.dark; ctx.fillRect(Math.min(cx, cx - sx * k) - 4, cy - th / 2 - 4, k + 8, th + 8); ctx.fillRect(cx - th / 2 - 4, Math.min(cy, cy - sy * k) - 4, th + 8, k + 8);
    ctx.fillStyle = age < 0.25 && Math.floor(age * 20) % 2 ? C.white : col; ctx.fillRect(Math.min(cx, cx - sx * k), cy - th / 2, k, th); ctx.fillRect(cx - th / 2, Math.min(cy, cy - sy * k), th, k);
  }
}

// ---- the head-up display: green symbols on the glass, laid out like a real one ----
// Fixed to the jet: speed box (left), height box (right), heading tape (top), a small cross where the nose points.
// Fixed to the world: the horizon line and the pitch ladder, which tilt and slide as the jet rolls and climbs.
function cockpitHud(ctx, t, g) {
  if (!g || !g.c[2]) return;
  const x0 = Math.round(Math.min(g.a[0], g.b[0])), x1 = Math.round(Math.max(g.a[0], g.b[0])), y0 = Math.round(Math.min(g.a[1], g.b[1])), y1 = Math.round(Math.max(g.a[1], g.b[1]));
  const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  if (w < 120) return;
  const col = C.hud, th = Math.max(4, Math.round(w / 90) * 2), s = w > 520 ? 3 : 2;
  ctx.save();
  ctx.beginPath(); ctx.rect(x0 + 6, y0 + 6, w - 12, h - 12); ctx.clip();
  // pitch ladder and horizon
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate((-g.roll * Math.PI) / 180);
  const perDeg = h / 26;                                   // the glass shows about 26 degrees top to bottom
  ctx.fillStyle = col;
  for (let d = -30; d <= 40; d += 5) {
    const y = Math.round((g.pitch - d) * perDeg);
    if (d === 0) { ctx.fillRect(-w, y - th / 2, w * 2, th); continue; }
    const half = w * 0.2, gap = w * 0.07;
    for (const sgn of [-1, 1]) {
      if (d > 0) ctx.fillRect(sgn > 0 ? gap : -half, y - th / 2, half - gap, th);
      else for (let k = 0; k < 3; k++) ctx.fillRect((sgn > 0 ? gap : -half) + k * ((half - gap) / 3), y - th / 2, (half - gap) / 3 - th, th);        // dashed below the horizon
      ctx.fillRect(sgn > 0 ? half - th : -half, d > 0 ? y : y - th * 2, th, th * 2.5);
    }
    text(ctx, String(Math.abs(d)), half + 8, y - 4 * s, s, col); text(ctx, String(Math.abs(d)), -half - 8 - textW(String(Math.abs(d)), s), y - 4 * s, s, col);
  }
  ctx.restore();
  // where the jet is actually going: a small circle with wings and a tail
  const fx = Math.round(cx), fy = Math.round(cy + h * 0.06), r = Math.round(w * 0.03);
  ctx.fillStyle = col;
  ctx.fillRect(fx - r, fy - r, 2 * r, th); ctx.fillRect(fx - r, fy + r - th, 2 * r, th); ctx.fillRect(fx - r, fy - r, th, 2 * r); ctx.fillRect(fx + r - th, fy - r, th, 2 * r);
  ctx.fillRect(fx - r * 3, fy - th / 2, r * 2, th); ctx.fillRect(fx + r, fy - th / 2, r * 2, th); ctx.fillRect(fx - th / 2, fy - r * 2, th, r);
  // heading tape
  const hy = y0 + 16, hdg = 284 + Math.round(g.roll * 0.15);
  for (let i = -3; i <= 3; i++) { const x = Math.round(cx + i * w * 0.11); ctx.fillRect(x - th / 2, hy + 8 * s + 6, th, i % 2 ? 8 : 16); }
  const hs = String(hdg).padStart(3, '0'); text(ctx, hs, cx - textW(hs, s) / 2, hy, s, col);
  // speed (left) and height (right) boxes
  const box = (str, bx) => { const bw = textW(str, s) + 20, bh = 8 * s + 16, by = Math.round(cy - bh / 2 - h * 0.12); ctx.fillStyle = col; ctx.fillRect(bx, by, bw, bh); ctx.fillStyle = C.dark; ctx.fillRect(bx + th / 2, by + th / 2, bw - th, bh - th); text(ctx, str, bx + 10, by + 8, s, col); return [bw, by + bh]; };
  const [, yb] = box('468', x0 + 30);
  const alt = String(31200 + Math.round((t * 937) % 400)); const bw = textW(alt, s) + 20; box(alt, x1 - 34 - bw);
  text(ctx, 'M 0.92', x0 + 30, y1 - 30 - 16 * s, s, col); text(ctx, 'G  5.1', x0 + 30, y1 - 22 - 8 * s, s, col);
  ctx.restore();
}

// ---- freeze frame: a white border and a corner tag ----
function freeze(ctx, t) {
  for (const [a, b] of FREEZES) {
    if (t < a || t >= b) continue;
    const age = t - a, k = age < 0.07 ? 28 : 14;
    ctx.fillStyle = C.white; ctx.fillRect(0, 0, W, k); ctx.fillRect(0, H - k, W, k); ctx.fillRect(0, 0, k, H); ctx.fillRect(W - k, 0, k, H);
  }
}

export function drawHud(ctx, t, st, r, opts = {}) {
  ctx.imageSmoothingEnabled = false;
  const anchors = r.anchors ?? {};
  streaks(ctx, t);
  cockpitHud(ctx, t, r.glass);
  lockOn(ctx, t, st, anchors);
  labels(ctx, t, anchors);
  chips(ctx, t);
  stamps(ctx, t);
  title(ctx, t);
  banner(ctx, t);
  freeze(ctx, t);
  topBar(ctx, t);
  if (opts.watermark) text(ctx, opts.watermark, W - 30 - textW(opts.watermark, 2), 68, 2, '#c8ccd4');
}
