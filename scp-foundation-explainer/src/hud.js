// Everything drawn on top of the 3D picture at full size (1080x1920).
// All text is the bundled pixel font, drawn from an 8-pixel master and scaled up
// by whole numbers so every pixel stays crisp.
import { W, H } from './timeline.js';
import { groupById } from './roles.js';

export const C = {
  dark: '#05070a', ink: '#11151b', panel: '#1a2028', term: '#0b0d10', white: '#f4f1e6', red: '#ff3b30', redDark: '#7a1410', green: '#7dff6a',
  amber: '#ffb000', blue: '#3da5ff', grey: '#aab3c2', dim: '#4a5261', lcd: '#140806', paper: '#f7f3e3',
};
const clamp01 = (u) => Math.min(1, Math.max(0, u));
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
export function viewfinder(ctx, t, caption) {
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
