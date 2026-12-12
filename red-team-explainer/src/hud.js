// Everything drawn on top of the 3D picture at full size (1080x1920):
// top bar (mode, alert meter, day counter), title, chapter banners, labels with
// target brackets, fact boxes, stamped words, the job checklist, the permission
// letter, the scoreboard, terminal windows and the camera-viewfinder frame.
// All text is the bundled pixel font, drawn from an 8-pixel master and scaled up
// by whole numbers so every pixel stays crisp.
import { W, H, T, TITLE, BANNERS, LABELS, FACTS, POPS, CHAIN, HITS, ORDERS, SCORE, TERMINALS, COUNTER_LABEL, modeTag, dayAt, alertAt, feedAt } from './timeline.js';

const C = {
  dark: '#05070a', ink: '#11151b', panel: '#1a2028', term: '#0b0d10', white: '#f4f1e6', red: '#ff3b30', redDark: '#7a1410', green: '#7dff6a',
  amber: '#ffb000', blue: '#3da5ff', grey: '#aab3c2', dim: '#4a5261', lcd: '#140806',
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
        ctx.fillStyle = [C.white, C.red, C.white, C.green][i % 4];
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a - wid) * r1, cy + Math.sin(a - wid) * r1 * 1.4);
        ctx.lineTo(cx + Math.cos(a + wid) * r1, cy + Math.sin(a + wid) * r1 * 1.4);
        ctx.lineTo(cx + Math.cos(a) * (r1 - len), cy + Math.sin(a) * (r1 - len) * 1.4);
        ctx.fill();
      }
    }
  }
}

// ---- camera viewfinder: corner marks, REC light, caption, running clock ----
function viewfinder(ctx, t, state) {
  if (state.nv > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, 620, W / 2, H / 2, 1150);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.78)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  const col = state.nv > 0 ? C.green : C.white, m = 28, L = 70, th = 6;
  ctx.fillStyle = col;
  for (const [x, y, sx, sy] of [[m, 176, 1, 1], [W - m, 176, -1, 1], [m, H - 150, 1, -1], [W - m, H - 150, -1, -1]]) {
    ctx.fillRect(sx > 0 ? x : x - L, sy > 0 ? y : y - th, L, th); ctx.fillRect(sx > 0 ? x : x - th, sy > 0 ? y : y - L, th, L);
  }
  const y = H - 200;
  if (Math.floor(t * 2) % 2 === 0) { ctx.fillStyle = C.dark; ctx.fillRect(48, y - 2, 24, 24); ctx.fillStyle = C.red; ctx.fillRect(50, y, 20, 20); }
  text(ctx, 'REC', 82, y + 2, 2, C.white, C.dark);
  text(ctx, feedAt(t), 150, y + 2, 2, col, C.dark);
  const f = Math.floor(t * 30), tc = `00:${String(Math.floor(t)).padStart(2, '0')}:${String(f % 30).padStart(2, '0')}`;
  text(ctx, tc, W - 48 - textW(tc, 2), y + 2, 2, C.white, C.dark);
}

// ---- top bar ----
function topBar(ctx, t) {
  const y = 100, h = 48;
  const tag = modeTag(t);
  plate(ctx, 20, y, 48, h, C.red, { shadow: 4 });
  ctx.fillStyle = C.white;
  for (const dx of [0, 14]) { ctx.beginPath(); ctx.moveTo(32 + dx, y + 12); ctx.lineTo(44 + dx, y + 24); ctx.lineTo(32 + dx, y + 36); ctx.fill(); }
  plate(ctx, 64, y, 300, h, C[tag.mode], { shadow: 4 });
  text(ctx, tag.text, 80, y + 12, 3, tag.mode === 'red' ? C.white : C.dark);
  // alert meter
  plate(ctx, 376, y, 324, h, C.ink, { shadow: 4 });
  const alert = alertAt(t), full = Math.round(alert * 5);
  text(ctx, 'ALERT', 388, y + 16, 2, alert >= 1 && Math.floor(t * 6) % 2 ? C.red : C.grey);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = C.panel; ctx.fillRect(480 + i * 43, y + 12, 36, h - 24);
    if (i >= full) continue;
    if (alert >= 1 && Math.floor(t * 6) % 2) continue;
    ctx.fillStyle = i < 2 ? C.green : i < 4 ? C.amber : C.red; ctx.fillRect(480 + i * 43, y + 12, 36, h - 24);
  }
  // which day of the job
  plate(ctx, 712, y, 168, h, C.panel, { shadow: 4 });
  text(ctx, COUNTER_LABEL[0], 724, y + 7, 2, C.white);
  text(ctx, COUNTER_LABEL[1], 724, y + 27, 2, C.white);
  plate(ctx, 876, y, 184, h, C.lcd, { shadow: 4 });
  const s = String(dayAt(t)).padStart(2, '0');
  text(ctx, 'DAY', 890, y + 16, 2, C.redDark);
  text(ctx, s, 1048 - textW(s, 3) - 3, y + 12, 3, C.red);
}

// ---- title ----
function title(ctx, t) {
  if (t > TITLE.out + 0.25) return;
  const lift = t > TITLE.out ? -1100 * (((t - TITLE.out) / 0.25) ** 2) : 0;
  let y = 200 + lift;
  for (const ln of TITLE.lines) {
    const base = ln.kind === 'plate' ? 14 : ln.kind === 'sub' ? 3 : 9;
    const hgt = ln.kind === 'plate' ? 184 : ln.kind === 'sub' ? 60 : 92;
    const age = t - ln.t;
    if (age >= 0) {
      const s = base + (ln.kind === 'sub' ? 0 : age < 0.034 ? 3 : age < 0.067 ? 1 : 0);      // slams in big, then settles
      const w = textW(ln.text, s), x = Math.round((W - w) / 2), dy = Math.round((base - s) * 4);
      const first = age < 0.034;
      if (ln.kind === 'plate') {
        ctx.save(); ctx.translate(W / 2, y + 80); ctx.rotate(-0.035); ctx.translate(-W / 2, -(y + 80));
        plate(ctx, x - 30, y + dy + 6, w + 60, 8 * s + 44, first ? C.white : C.red, { border: 6, shadow: 12, shadowColor: C.dark });
        text(ctx, ln.text, x, y + dy + 28, s, first ? C.dark : C.white, first ? null : C.redDark);
        ctx.restore();
      } else if (ln.kind === 'sub') {
        const drop = (1 - outBack(age / 0.16)) * 50;
        plate(ctx, x - 18, y + drop, w + 36, 8 * s + 24, C.ink, { shadow: 5, stroke: C.green });
        text(ctx, ln.text, x, y + drop + 12, s, C.green);
      } else loud(ctx, ln.text, x, y + dy + 6, s, first ? C.red : C.white, C.redDark);
    }
    y += hgt;
  }
}

// ---- chapter banner: a slanted dark strip with a red number, slamming in from the left ----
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
    const x = Math.round((W - w) / 2 + slide + out * 1100), y = 190;
    ctx.save();
    ctx.transform(1, 0, -0.22, 1, 0.22 * (y + h / 2), 0);
    plate(ctx, x, y, w, h, age < 0.07 ? C.white : C.ink, { border: 5, shadow: 9, shadowColor: C.red, stroke: C.white });
    if (b.num) {
      ctx.fillStyle = C.dark; ctx.fillRect(x - 8, y - 8, badge, h + 16);
      ctx.fillStyle = C.red; ctx.fillRect(x - 3, y - 3, badge - 10, h + 6);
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
    plate(ctx, x, y, w, h, t - f.t0 < 0.07 ? C.white : C.red, { shadow: 8, border: 5 });
    plate(ctx, x + pad - 4, y + h / 2 - 22, 44, 44, C.white, { border: 4, shadow: 0 });
    text(ctx, '!', x + pad + 8, y + h / 2 - 12, 3, C.dark);
    f.lines.forEach((ln, i) => text(ctx, ln, x + pad + 58, y + pad + i * 34, s, C.white, C.dark));
  }
}

// ---- the job checklist along the bottom: DEAL > SCOUT > GET IN > FLAG > FIX ----
function chain(ctx, t) {
  if (t < T.ch1 || t >= T.outro + 0.12) return;
  const up = (1 - outBack((t - T.ch1) / 0.25)) * 300 + clamp01((t - T.outro) / 0.12) * 500;
  const y0 = 1380 + up, x0 = 150, gap = 195;
  plate(ctx, 56, y0, 968, 132, C.ink, { stroke: C.dim, shadow: 7, border: 4 });
  for (let i = 0; i < CHAIN.length; i++) {
    const n = CHAIN[i], x = x0 + i * gap, yc = y0 + 84;
    if (i < CHAIN.length - 1) {
      ctx.fillStyle = C.panel; ctx.fillRect(x + 26, yc - 5, gap - 52, 10);
      if (t >= CHAIN[i + 1].t) { ctx.fillStyle = C.green; ctx.fillRect(x + 26, yc - 5, gap - 52, 10); }
    }
    const lit = t >= n.t, age = t - n.t;
    const r = lit && age < 0.12 ? 30 : 24;
    ctx.fillStyle = C.dark; ctx.fillRect(x - r - 4, yc - r - 4, 2 * r + 8, 2 * r + 8);
    ctx.fillStyle = lit ? (age < 0.12 ? C.white : C.green) : C.panel; ctx.fillRect(x - r, yc - r, 2 * r, 2 * r);
    if (lit) { ctx.strokeStyle = C.dark; ctx.lineWidth = 8; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; ctx.beginPath(); ctx.moveTo(x - 14, yc); ctx.lineTo(x - 4, yc + 10); ctx.lineTo(x + 14, yc - 10); ctx.stroke(); }
    text(ctx, n.name, x - Math.round(textW(n.name, 3) / 2), y0 + 16, 3, lit ? C.white : C.dim);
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
    loud(ctx, p.text, 0, 0, s, col, p.small ? null : p.style === 'red' ? C.white : C.redDark);
    ctx.restore();
  }
}

// ---- the permission letter (chapter 1) ----
function orders(ctx, t) {
  if (t < ORDERS.t0 || t >= ORDERS.t1) return;
  const age = t - ORDERS.t0, out = clamp01((t - (ORDERS.t1 - 0.1)) / 0.1);
  const x = 110, w = 860, y = Math.round(560 - (1 - outBack(age / 0.2)) * 80 - out * 900), h = 96 + ORDERS.lines.length * 66;
  plate(ctx, x, y, w, h, '#f7f3e3', { border: 5, shadow: 10 });
  ctx.fillStyle = C.dark; ctx.fillRect(x + 5, y + 5, w - 10, 62);
  text(ctx, ORDERS.title, x + 28, y + 22, 4, C.amber);
  ORDERS.lines.forEach((ln, i) => {
    const a = t - ln.t;
    if (a < 0) return;
    const ly = y + 92 + i * 66;
    plate(ctx, x + 28, ly, 44, 44, ln.ok ? '#1f9a3a' : C.red, { border: 4, shadow: 0 });
    text(ctx, ln.ok ? 'Y' : 'X', x + 28 + 10, ly + 10, 3, C.white);
    const n = Math.min(ln.text.length, Math.floor(a / 0.25 * ln.text.length) + 1);
    text(ctx, ln.text.slice(0, n), x + 96, ly + 6, 4, C.dark);
  });
  const sa = t - ORDERS.stamp.t;
  if (sa >= 0) {
    const s = sa < 0.034 ? 12 : sa < 0.067 ? 10 : 9, tw = textW(ORDERS.stamp.text, s);
    ctx.save(); ctx.translate(x + w / 2 + 130, y + h + 72); ctx.rotate(-0.2);
    ctx.fillStyle = C.red; ctx.fillRect(-tw / 2 - 30, -4 * s - 30, tw + 60, 8 * s + 60);
    ctx.fillStyle = '#f7f3e3'; ctx.fillRect(-tw / 2 - 18, -4 * s - 18, tw + 36, 8 * s + 36);
    text(ctx, ORDERS.stamp.text, -tw / 2, -4 * s, s, C.red);
    ctx.restore();
  }
}

// ---- holes found / holes fixed (wrap-up) ----
function score(ctx, t) {
  if (t < SCORE.t0 || t >= SCORE.t1) return;
  const out = clamp01((t - (SCORE.t1 - 0.1)) / 0.1) * 900;
  [SCORE.found, SCORE.fixed].forEach((sc, i) => {
    const a = t - sc.t;
    if (a < 0) return;
    const x = 70 + i * 480, y = Math.round(300 + (1 - outBack(a / 0.18)) * 60 - out), w = 460, h = 150;
    const col = i ? C.green : C.red;
    plate(ctx, x, y, w, h, a < 0.07 ? C.white : C.ink, { border: 5, shadow: 8, stroke: col });
    text(ctx, sc.label, x + 24, y + 22, 3, C.white);
    const n = String(Math.min(sc.n, Math.floor(a / 0.7 * sc.n) + 1));
    text(ctx, n, x + 24, y + 62, 9, col, C.dark);
  });
}

// ---- terminal windows: real commands, real output layout ----
function terminals(ctx, t) {
  for (const win of TERMINALS) {
    if (t < win.t0 || t >= win.t1) continue;
    const s = win.scale, lh = 8 * s + (s === 3 ? 12 : 10), pad = 22, bar = 46;
    const x = 60, w = 960, h = bar + pad * 2 + win.lines.length * lh - 8;
    const y = Math.round(win.y + (1 - outBack((t - win.t0) / 0.18)) * 120 + clamp01((t - (win.t1 - 0.1)) / 0.1) * 1300);
    plate(ctx, x, y, w, h, C.term, { border: 4, shadow: 10, stroke: C.dim });
    ctx.fillStyle = '#2a3038'; ctx.fillRect(x + 4, y + 4, w - 8, bar - 4);
    [C.red, C.amber, C.green].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x + 20 + i * 30, y + 16, 18, 18); });
    text(ctx, win.title, x + Math.round((w - textW(win.title, 2)) / 2), y + 16, 2, C.grey);
    let last = null;
    win.lines.forEach((ln, i) => {
      if (t < ln.t) return;
      const ly = y + bar + pad + i * lh;
      let cx = x + pad;
      if (ln.prompt) {
        text(ctx, win.user, cx, ly, s, C.green); cx += win.user.length * 8 * s;
        text(ctx, ':', cx, ly, s, C.white); cx += 8 * s;
        text(ctx, win.dir, cx, ly, s, C.blue); cx += win.dir.length * 8 * s;
        text(ctx, '$', cx, ly, s, C.white); cx += 16 * s;
        const n = ln.type > 0 ? Math.min(ln.text.length, Math.floor(((t - ln.t) / ln.type) * ln.text.length)) : ln.text.length;
        if (n > 0) text(ctx, ln.text.slice(0, n), cx, ly, s, C.white);
        last = [cx + n * 8 * s, ly];
      } else {
        text(ctx, ln.text, cx, ly, s, ln.hi ? C[ln.hi] : C.grey);
        last = [cx, ly + lh];
      }
    });
    if (last && Math.floor(t * 4) % 2 === 0 && last[1] < y + h - 8 * s) { ctx.fillStyle = C.white; ctx.fillRect(last[0], last[1], 7 * s, 8 * s); }      // block cursor
  }
}

export function drawHud(ctx, t, state, opts = {}) {
  ctx.imageSmoothingEnabled = false;
  viewfinder(ctx, t, state);
  impact(ctx, t);
  labels(ctx, t, state);
  chain(ctx, t);
  score(ctx, t);
  orders(ctx, t);
  terminals(ctx, t);
  facts(ctx, t);
  pops(ctx, t);
  title(ctx, t);
  banner(ctx, t);
  topBar(ctx, t);
  if (opts.watermark) text(ctx, opts.watermark, W - 30 - textW(opts.watermark, 2), 60, 2, '#6a7080');
}
