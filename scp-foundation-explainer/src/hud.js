// Everything drawn on top of the 3D picture at full size (1080x1920).
// All text is the bundled pixel font, drawn from an 8-pixel master and scaled up
// by whole numbers so every pixel stays crisp.
import { W, H, T, TITLE, POPS, HITS, CHAIN, LEVELS, CLASSES, TERMINALS, CREDIT, DURATION, feedAt } from './timeline.js';
import { GROUPS, groupById } from './roles.js';

export const C = {
  dark: '#05070a', ink: '#11151b', panel: '#1a2028', term: '#0b0d10', white: '#f4f1e6', red: '#ff3b30', redDark: '#7a1410', green: '#7dff6a',
  amber: '#ffb000', blue: '#3da5ff', grey: '#aab3c2', dim: '#4a5261', lcd: '#140806', paper: '#f7f3e3',
};
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const fract = (x) => ((x % 1) + 1) % 1;
const hash = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const outBack = (u) => { u = clamp01(u); const c = 1.9; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };
export const hex = (n) => '#' + n.toString(16).padStart(6, '0');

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
export const textW = (str, s) => str.length * 8 * s - s;       // last pixel column of every glyph is blank
/** Draw text with its top-left at x,y. s = whole-number scale (1 = 8px tall). */
export function text(ctx, str, x, y, s, color, shadow) {
  x = Math.round(x); y = Math.round(y);
  if (shadow) ctx.drawImage(glyphs(str, shadow), x + s, y + s, str.length * 8 * s, 8 * s);
  ctx.drawImage(glyphs(str, color), x, y, str.length * 8 * s, 8 * s);
}
/** Text with a thick dark edge and a coloured drop shadow: readable over anything. */
export function loud(ctx, str, x, y, s, color, shadow) {
  const o = Math.max(4, Math.round(s * 0.6));
  for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, -o], [-o, o], [o, o]]) text(ctx, str, x + dx, y + dy, s, C.dark);
  if (shadow) { for (const [dx, dy] of [[o, 0], [0, o], [o, o]]) text(ctx, str, x + s + dx, y + s + dy, s, C.dark); text(ctx, str, x + s, y + s, s, shadow); }
  text(ctx, str, x, y, s, color);
}
export function plate(ctx, x, y, w, h, fill, { border = 4, shadow = 6, stroke = C.dark, shadowColor = C.dark } = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (shadow) { ctx.fillStyle = shadowColor; ctx.fillRect(x + shadow, y + shadow, w, h); }
  ctx.fillStyle = stroke; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill; ctx.fillRect(x + border, y + border, w - border * 2, h - border * 2);
}
const fit = (str, max, sizes) => sizes.find((k) => textW(str, k) <= max) ?? sizes[sizes.length - 1];
const SRC_TEXT = { 'WIKI': 'SOURCE: SCP WIKI', 'WIKI LISTS': 'SOURCE: WIKI DEPT. LISTS', 'WIKI + FAN LORE': 'WIKI ROLE + FAN NAME', 'FAN LORE': 'FAN LORE (GAMES + ROLE-PLAY)' };

/** The Foundation's emblem (CC BY-SA 3.0, see README): a ring with three arrows pointing in. r = radius in px. */
export function emblem(ctx, cx, cy, r, color, bg) {
  const u = Math.max(2, Math.round(r / 8));
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, r - u * 1.6, 0, 7); ctx.fill();
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + i * (Math.PI * 2 / 3), ca = Math.cos(a), sa = Math.sin(a);
    const P = (d, w) => [cx + ca * d - sa * w, cy + sa * d + ca * w];
    ctx.beginPath(); for (const [d, w] of [[r + u * 1.5, -u * 1.6], [r + u * 1.5, u * 1.6], [r - u, u * 1.6], [r - u, -u * 1.6]]) ctx.lineTo(...P(d, w)); ctx.fill();      // tab on the ring
    ctx.beginPath(); for (const [d, w] of [[r - u * 1.6, -u * 0.8], [r - u * 1.6, u * 0.8], [r * 0.5, u * 0.8], [r * 0.5, u * 2], [r * 0.18, 0], [r * 0.5, -u * 2], [r * 0.5, -u * 0.8]]) ctx.lineTo(...P(d, w)); ctx.fill();   // arrow
  }
}

// ---- the hero card: a personnel file that slams in under the character ----
export function heroCard(ctx, t, state, age = 9) {
  const r = state.role, grp = groupById[r.group], acc = hex(state.accent);
  // top: file strip
  const ty = Math.round(110 - (1 - outBack(age / 0.2)) * 200);
  plate(ctx, 40, ty, 1000, 76, C.ink, { stroke: acc, shadow: 6 });
  emblem(ctx, 84, ty + 38, 24, C.white, C.ink);
  text(ctx, 'PERSONNEL FILE', 130, ty + 16, 3, C.white);
  text(ctx, grp.name, 130, ty + 46, 2, acc);
  const lv = r.level === undefined ? 'LEVEL -' : 'LEVEL ' + r.level;
  plate(ctx, 820, ty + 12, 204, 52, r.level === undefined ? C.panel : acc, { shadow: 0 });
  text(ctx, lv, 820 + Math.round((204 - textW(lv, 3)) / 2), ty + 26, 3, r.level === undefined ? C.grey : C.dark);
  if (r.to && age > 0.5) {
    const tt = 'ANSWERS TO: ' + r.to, tw = textW(tt, 2) + 32, sl = Math.round((1 - outBack((age - 0.5) / 0.18)) * 500);
    plate(ctx, 1040 - tw + sl, ty + 88, tw, 40, C.paper, { shadow: 5, border: 3 });
    text(ctx, tt, 1040 - tw + 16 + sl, ty + 100, 2, C.dark);
  }
  if (age < 0.15) return;
  // bottom: name, nickname, job
  const a2 = age - 0.15;
  const s = fit(r.name, 980, [9, 8, 7, 6, 5]), nx = Math.round((W - textW(r.name, s)) / 2), ny = 1290;
  const sl = a2 < 0.034 ? 2 : a2 < 0.067 ? 1 : 0;
  loud(ctx, r.name, nx - sl * textW(r.name, 1) / 2, ny - sl * 4, s + sl, a2 < 0.034 ? acc : C.white, C.redDark);
  if (a2 > 0.2) {
    const ns = fit(r.nick, 900, [6, 5, 4]), q = (r.group === 'mtf' ? '"' + r.nick + '"' : r.nick), nw = textW(q, ns) + 48;
    const slide = (1 - outBack((a2 - 0.2) / 0.18)) * -900, px = Math.round((W - nw) / 2 + slide), py = ny + 8 * s + 30;
    ctx.save(); ctx.transform(1, 0, -0.2, 1, 0.2 * (py + 30), 0);
    plate(ctx, px, py, nw, 8 * ns + 32, acc, { border: 5, shadow: 8 });
    text(ctx, q, px + 24, py + 16, ns, C.dark);
    ctx.restore();
    if (a2 > 0.45) {
      const js = fit(r.job, 940, [3, 2]), jw = textW(r.job, js) + 44, jy = py + 8 * ns + 62 + Math.round((1 - outBack((a2 - 0.45) / 0.18)) * 60);
      plate(ctx, Math.round((W - jw) / 2), jy, jw, 8 * js + 32, C.ink, { stroke: C.white, shadow: 6 });
      text(ctx, r.job, Math.round((W - jw) / 2) + 22, jy + 16, js, C.white);
      const st = SRC_TEXT[r.src], fan = r.src !== 'WIKI', sw = textW(st, 2) + 28;
      plate(ctx, Math.round((W - sw) / 2), jy + 8 * js + 50, sw, 36, fan ? C.amber : C.panel, { shadow: 0, border: 3 });
      text(ctx, st, Math.round((W - sw) / 2) + 14, jy + 8 * js + 60, 2, fan ? C.dark : C.grey);
    }
  }
}

// corner marks and a caption, as on a security camera
export function viewfinder(ctx, t, caption = feedAt(t)) {
  const m = 28, L = 70, th = 6;
  ctx.fillStyle = C.white;
  for (const [x, y, sx, sy] of [[m, 60, 1, 1], [W - m, 60, -1, 1], [m, H - 60, 1, -1], [W - m, H - 60, -1, -1]]) {
    ctx.fillRect(sx > 0 ? x : x - L, sy > 0 ? y : y - th, L, th); ctx.fillRect(sx > 0 ? x : x - th, sy > 0 ? y : y - L, th, L);
  }
  const y = H - 110;
  if (Math.floor(t * 2) % 2 === 0) { ctx.fillStyle = C.dark; ctx.fillRect(48, y - 2, 24, 24); ctx.fillStyle = C.red; ctx.fillRect(50, y, 20, 20); }
  text(ctx, 'REC', 82, y + 2, 2, C.white, C.dark);
  text(ctx, caption, 150, y + 2, 2, C.white, C.dark);
}

// ---- line-up sheet: one cell per character ----
export function sheetCell(ctx, low, x, y, role, n) {
  const acc = hex(groupById[role.group].accent);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(low, 0, 60, 270, 370, x, y, 540, 740);
  ctx.fillStyle = C.ink; ctx.fillRect(x, y + 740, 540, 100);
  ctx.fillStyle = acc; ctx.fillRect(x, y + 740, 540, 6);
  const s = fit(role.name, 500, [3, 2]);
  text(ctx, String(n).padStart(2, '0'), x + 14, y + 14, 3, acc, C.dark);
  text(ctx, role.name, x + 16, y + 758, s, C.white);
  text(ctx, role.nick, x + 16, y + 792, 2, acc);
  const st = role.src === 'WIKI' ? 'WIKI' : role.src;
  text(ctx, st, x + 524 - textW(st, 2), y + 816, 2, role.src === 'WIKI' ? C.dim : C.amber);
  if (role.level !== undefined) text(ctx, 'LEVEL ' + role.level, x + 16, y + 816, 2, C.grey);
  ctx.strokeStyle = C.dark; ctx.lineWidth = 4; ctx.strokeRect(x + 2, y + 2, 536, 836);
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
    if (s >= 0.6 && age < 0.1) { ctx.fillStyle = `rgba(244,241,230,${(0.34 * s * (1 - age / 0.1)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
    if (s >= 0.9 && age < 0.24) {
      const cx = 540, cy = 1000, n = 18;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + hash(ht, i) * 0.3;
        const r1 = 1150, len = (160 + 380 * hash(i, ht)) * s * (1 - age / 0.24);
        const wid = 0.01 + 0.016 * hash(ht + 1, i);
        ctx.fillStyle = [C.white, C.red, C.white, C.amber][i % 4];
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a - wid) * r1, cy + Math.sin(a - wid) * r1 * 1.4);
        ctx.lineTo(cx + Math.cos(a + wid) * r1, cy + Math.sin(a + wid) * r1 * 1.4);
        ctx.lineTo(cx + Math.cos(a) * (r1 - len), cy + Math.sin(a) * (r1 - len) * 1.4);
        ctx.fill();
      }
    }
  }
}

// ---- the alarm: a red wash that pulses at the edges ----
function alarm(ctx, t) {
  if (!(t < 6 || t > DURATION - 2.5)) return;
  const on = fract(t * 2) < 0.5 ? 0.5 : 0.16;
  const g = ctx.createRadialGradient(W / 2, H / 2, 520, W / 2, H / 2, 1150);
  g.addColorStop(0, 'rgba(255,40,30,0)'); g.addColorStop(1, `rgba(255,40,30,${on})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

// ---- title ----
function title(ctx, t) {
  if (t > TITLE.out + 0.25) return;
  const lift = t > TITLE.out ? -1300 * (((t - TITLE.out) / 0.25) ** 2) : 0;
  let y = 210 + lift;
  for (const ln of TITLE.lines) {
    const base = ln.kind === 'plate' ? fit(ln.text, 900, [14, 13, 12, 11, 10]) : ln.kind === 'sub' ? 3 : 9;
    const hgt = ln.kind === 'plate' ? 8 * base + 62 : ln.kind === 'sub' ? 60 : 92;
    const age = t - ln.t;
    if (age >= 0) {
      const s = base + (ln.kind === 'sub' ? 0 : age < 0.034 ? 3 : age < 0.067 ? 1 : 0);      // slams in big, then settles
      const w = textW(ln.text, s), x = Math.round((W - w) / 2), dy = Math.round((base - s) * 4);
      const first = age < 0.034;
      if (ln.kind === 'plate') {
        ctx.save(); ctx.translate(W / 2, y + 60); ctx.rotate(-0.035); ctx.translate(-W / 2, -(y + 60));
        plate(ctx, x - 30, y + dy + 6, w + 60, 8 * s + 44, first ? C.white : C.red, { border: 6, shadow: 12, shadowColor: C.dark });
        text(ctx, ln.text, x, y + dy + 28, s, first ? C.dark : C.white, first ? null : C.redDark);
        ctx.restore();
      } else if (ln.kind === 'sub') {
        const drop = (1 - outBack(age / 0.16)) * 50;
        plate(ctx, x - 18, y + 16 + drop, w + 36, 8 * s + 24, C.ink, { shadow: 5, stroke: C.amber });
        text(ctx, ln.text, x, y + 28 + drop, s, C.amber);
      } else loud(ctx, ln.text, x, y + dy + 6, s, first ? C.red : C.white, C.redDark);
    }
    y += hgt;
  }
}

// ---- group banner: a slanted strip with the group's number, then one line about who they answer to ----
function banner(ctx, t, state) {
  const sh = state.shot;
  if (sh.kind !== 'intro') return;
  const grp = groupById[sh.group], acc = hex(grp.accent), num = GROUPS.indexOf(grp) + 1, age = t - sh.t0;
  const s = fit(grp.name, 800, [6, 5, 4]);
  const tw = textW(grp.name, s), h = 8 * s + 36, badge = h + 8, w = tw + 56 + badge;
  const x = Math.round((W - w) / 2 + (1 - outBack(age / 0.2)) * -900), y = 190;
  ctx.save();
  ctx.transform(1, 0, -0.22, 1, 0.22 * (y + h / 2), 0);
  plate(ctx, x, y, w, h, age < 0.07 ? C.white : C.ink, { border: 5, shadow: 9, shadowColor: acc, stroke: C.white });
  ctx.fillStyle = C.dark; ctx.fillRect(x - 8, y - 8, badge, h + 16);
  ctx.fillStyle = acc; ctx.fillRect(x - 3, y - 3, badge - 10, h + 6);
  text(ctx, String(num), x - 3 + Math.round((badge - 10 - 8 * s + s) / 2), y + 18, s, C.dark);
  text(ctx, grp.name, x + badge + 28, y + 18, s, age < 0.07 ? C.dark : C.white);
  ctx.restore();
  if (age > 0.3) {
    const lw = textW(sh.line, 3) + 44, ly = y + h + 34 + Math.round((1 - outBack((age - 0.3) / 0.18)) * 60);
    plate(ctx, Math.round((W - lw) / 2), ly, lw, 56, acc, { shadow: 6 });
    text(ctx, sh.line, Math.round((W - lw) / 2) + 22, ly + 16, 3, C.dark);
  }
}

// ---- the chain of command along the bottom: one box per group, top of the chain on the left ----
function chain(ctx, t) {
  if (t < 6 || t >= T.outro + 0.12) return;
  const up = (1 - outBack((t - 6) / 0.25)) * 300 + clamp01((t - T.outro) / 0.12) * 500;
  const y0 = 1640 + up, gap = 119, x0 = 56 + 67;
  plate(ctx, 56, y0, 968, 124, C.ink, { stroke: C.dim, shadow: 7, border: 4 });
  let cur = 0; CHAIN.forEach((n, i) => { if (t >= n.t) cur = i; });
  CHAIN.forEach((n, i) => {
    const x = x0 + i * gap, yc = y0 + 80, acc = hex(groupById[n.id].accent);
    if (i < CHAIN.length - 1) { ctx.fillStyle = t >= CHAIN[i + 1].t ? C.white : C.panel; ctx.fillRect(x + 24, yc - 4, gap - 48, 8); }
    const lit = t >= n.t, age = t - n.t, r = lit && age < 0.12 ? 28 : 22;
    ctx.fillStyle = C.dark; ctx.fillRect(x - r - 4, yc - r - 4, 2 * r + 8, 2 * r + 8);
    ctx.fillStyle = lit ? (age < 0.12 ? C.white : acc) : C.panel; ctx.fillRect(x - r, yc - r, 2 * r, 2 * r);
    if (i === cur && Math.floor(t * 4) % 2 === 0) { ctx.fillStyle = C.dark; ctx.fillRect(x - 8, yc - 8, 16, 16); }
    text(ctx, n.short, x - Math.round(textW(n.short, 2) / 2), y0 + 18, 2, lit ? C.white : C.dim);
  });
}

// ---- clearance levels and personnel classes: rows that look like keycards ----
function cards(ctx, t, P) {
  if (t < P.t0 || t >= P.t1) return;
  const age = t - P.t0, out = clamp01((t - (P.t1 - 0.1)) / 0.1) * 1300;
  ctx.fillStyle = `rgba(5,7,10,${(0.72 * clamp01(age / 0.15)).toFixed(2)})`; ctx.fillRect(0, 0, W, H);
  const ts = fit(P.title, 960, [6, 5]), tw = textW(P.title, ts);
  loud(ctx, P.title, Math.round((W - tw) / 2), 204 - out, ts, age < 0.07 ? C.amber : C.white, C.redDark);
  const rh = P.rows.length > 5 ? 188 : 220, y0 = 300;
  P.rows.forEach((r, i) => {
    const a = t - r.t;
    if (a < 0) return;
    const x = Math.round(70 + (1 - outBack(a / 0.16)) * (i % 2 ? 900 : -900)), y = y0 + i * rh - out, h = rh - 22;
    plate(ctx, x, y, 940, h, a < 0.07 ? C.white : C.paper, { border: 5, shadow: 8 });
    ctx.fillStyle = r.color; ctx.fillRect(x + 5, y + 5, h - 10, h - 10);
    ctx.fillStyle = C.dark; ctx.fillRect(x + h - 5, y + 5, 5, h - 10);
    const ns = 13;
    text(ctx, String(r.n), x + 5 + Math.round((h - 10 - 8 * ns + ns) / 2), y + Math.round((h - 8 * ns) / 2), ns, C.dark);
    text(ctx, r.name, x + h + 22, y + 34, fit(r.name, 940 - h - 50, [5, 4]), C.dark);
    text(ctx, r.who, x + h + 22, y + h - 62, fit(r.who, 940 - h - 150, [3, 2]), '#5b4636');
    ctx.fillStyle = C.dark; ctx.fillRect(x + 940 - 108, y + h - 44, 80, 14);                 // a redaction bar, for flavour
  });
  const na = t - (P.rows[P.rows.length - 1].t + 0.5);
  if (na >= 0) {
    const s = 3, w = Math.max(...P.note.map((l) => textW(l, s))) + 110, h = P.note.length * 34 + 34, x = Math.round((W - w) / 2);
    const y = Math.round(y0 + P.rows.length * rh + 24 + (1 - outBack(na / 0.18)) * 80 - out);
    plate(ctx, x, y, w, h, na < 0.07 ? C.white : C.red, { shadow: 8, border: 5 });
    plate(ctx, x + 18, y + h / 2 - 22, 44, 44, C.white, { border: 4, shadow: 0 });
    text(ctx, '!', x + 30, y + h / 2 - 12, 3, C.dark);
    P.note.forEach((ln, i) => text(ctx, ln, x + 80, y + 22 + i * 34, s, C.white, C.dark));
  }
}

// ---- terminal windows: real commands, real output layout ----
function terminals(ctx, t) {
  for (const win of TERMINALS) {
    if (t < win.t0 || t >= win.t1) continue;
    const s = win.scale, lh = 8 * s + 12, pad = 20, bar = 44;
    const w = 860, x = W - w - 40, h = bar + pad * 2 + win.lines.length * lh - 8;
    const y = Math.round(win.y + (1 - outBack((t - win.t0) / 0.18)) * -400);
    plate(ctx, x, y, w, h, C.term, { border: 4, shadow: 10, stroke: C.dim });
    ctx.fillStyle = '#2a3038'; ctx.fillRect(x + 4, y + 4, w - 8, bar - 4);
    [C.red, C.amber, C.green].forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x + 18 + i * 28, y + 14, 16, 16); });
    text(ctx, win.title, x + Math.round((w - textW(win.title, 2)) / 2), y + 14, 2, C.grey);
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
      } else { text(ctx, ln.text, cx, ly, s, ln.hi ? C[ln.hi] : C.grey); last = [cx, ly + lh]; }
    });
    if (last && Math.floor(t * 4) % 2 === 0 && last[1] < y + h - 8 * s) { ctx.fillStyle = C.white; ctx.fillRect(last[0], last[1], 7 * s, 8 * s); }      // block cursor
  }
}

// ---- stamped words ----
function pops(ctx, t) {
  for (const p of POPS) {
    const age = t - p.t;
    if (age < 0 || age >= p.dur) continue;
    if (p.dur - age < 0.1 && Math.floor(age * 30) % 2) continue;      // flicker out
    const [x, y] = p.at;
    const fitp = (list) => list.find((k) => x + textW(p.text, k) <= W - 50) ?? list[list.length - 1];
    let s = p.small ? 4 : p.big ? fitp([13, 12, 11, 10, 9, 8]) : p.mid ? fitp([8, 7, 6, 5]) : 7;
    if (age < 0.034) s += p.big ? 4 : 2; else if (age < 0.067) s += 1;
    const col = age < 0.034 ? C.white : C[p.style];
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(-0.07); ctx.transform(1, 0, -0.2, 1, 0, 0);
    loud(ctx, p.text, 0, 0, s, col, p.small ? null : p.style === 'red' ? C.white : C.redDark);
    ctx.restore();
  }
}

// ---- the tower's floor labels (recap) ----
function floors(ctx, t, state) {
  if (t < T.recap || t > T.outro + 0.3) return;
  const far = t > T.pull + 0.5, s = far ? 2 : 3;
  GROUPS.forEach((g, f) => {
    const a = state.anchors['floor' + f];
    if (!a || !a[2] || a[1] < 190 || a[1] > 1600) return;
    const w = textW(g.name, s) + 28, h = 8 * s + 20, x = far ? 30 : Math.round(a[0] - w / 2), y = Math.round(a[1] - h / 2);
    plate(ctx, x, y, w, h, hex(g.accent), { shadow: 4, border: 3 });
    text(ctx, g.name, x + 14, y + 10, s, C.dark);
  });
}

// ---- the credit card: who made the world this video is set in, and the licence ----
function credit(ctx, t) {
  if (t < CREDIT.t0 || t >= CREDIT.t1 + 0.15) return;
  const age = t - CREDIT.t0, out = clamp01((t - CREDIT.t1) / 0.15) * 1500;
  const w = 980, h = 150 + CREDIT.lines.length * 38, x = 50, y = Math.round(520 + (1 - outBack(age / 0.22)) * 120 - out);
  plate(ctx, x, y, w, h, C.ink, { border: 5, shadow: 10, stroke: C.white });
  emblem(ctx, x + 70, y + 66, 38, C.white, C.ink);
  text(ctx, 'CREDITS', x + 130, y + 34, 5, C.white);
  text(ctx, 'AND LICENCE', x + 130, y + 82, 2, C.grey);
  CREDIT.lines.forEach(([ln, col], i) => { if (ln) text(ctx, ln, x + 36, y + 136 + i * 38, 3, C[col]); });
}

export function drawHud(ctx, t, state, opts = {}) {
  ctx.imageSmoothingEnabled = false;
  alarm(ctx, t);
  viewfinder(ctx, t);
  impact(ctx, t);
  floors(ctx, t, state);
  if (state.shot.kind === 'hero') heroCard(ctx, t, state, t - state.shot.t0);
  cards(ctx, t, LEVELS); cards(ctx, t, CLASSES);
  chain(ctx, t);
  terminals(ctx, t);
  credit(ctx, t);
  pops(ctx, t);
  title(ctx, t);
  banner(ctx, t, state);
  if (opts.watermark) text(ctx, opts.watermark, W - 30 - textW(opts.watermark, 2), 30, 2, '#6a7080');
}
