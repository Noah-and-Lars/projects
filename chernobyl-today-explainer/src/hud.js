// Everything drawn on top of the 3D picture at full size (1080x1920).
// All text is the bundled pixel font, drawn from an 8-pixel master and scaled up
// by whole numbers so every pixel stays crisp.
// This file holds the shared tools; screens.js and map.js draw the bigger pieces.
import { W, H } from './timeline.js';

export const C = {
  dark: '#06070c', ink: '#12151f', panel: '#232836', white: '#f4f1e6', pink: '#ff3d9a', pinkDark: '#8a1c58', yellow: '#ffe23d', cyan: '#3df2ff',
  green: '#52e07a', amber: '#ffb000', blue: '#3d8bff', term: '#0d1016', sepia: '#d8c8a0', lime: '#b6ff4a', orange: '#ff8a2a', violet: '#a98bff', grey: '#aab3c2', dim: '#4a5261', lcd: '#1a0714', red: '#e8413c',
};
export const clamp01 = (u) => Math.min(1, Math.max(0, u));
export const outBack = (u) => { u = clamp01(u); const c = 1.9; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };
export const fract = (x) => ((x % 1) + 1) % 1;
export const hash = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);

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
export function line(ctx, pts, width, color) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'miter'; ctx.lineCap = 'butt';
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
}


/** A rectangle with a 1-step pixel border, used all over the screens. */
export function frame(ctx, x, y, w, h, color, t = 4) { ctx.fillStyle = color; ctx.fillRect(x, y, w, t); ctx.fillRect(x, y + h - t, w, t); ctx.fillRect(x, y, t, h); ctx.fillRect(x + w - t, y, t, h); }
export const rect = (ctx, x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
