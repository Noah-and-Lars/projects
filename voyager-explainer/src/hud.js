// Everything drawn on top of the 3D picture at full size (1080x1920).
// All text is the bundled pixel font, drawn from an 8-pixel master and scaled up by whole
// numbers so every pixel stays crisp. (Grows at the draft stage; for now: the sheet captions.)
export const C = {
  dark: '#05060a', ink: '#12151f', panel: '#232836', white: '#f4f1e6', gold: '#e8bf5a', goldDark: '#8a6420', cyan: '#3df2ff',
  grey: '#aab3c2', dim: '#4a5261', sepia: '#d8c8a0', red: '#ff7a5a',
};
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
  for (let i = 0; i < str.length; i++) g.fillText(str[i], i * 8, 12);      // one letter at a time: stops 'fi' and 'fl' joining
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
export const textW = (str, s) => str.length * 8 * s - s;
export function text(ctx, str, x, y, s, color, shadow) {
  x = Math.round(x); y = Math.round(y);
  if (shadow) ctx.drawImage(glyphs(str, shadow), x + s, y + s, str.length * 8 * s, 8 * s);
  ctx.drawImage(glyphs(str, color), x, y, str.length * 8 * s, 8 * s);
}
export function plate(ctx, x, y, w, h, fill, { border = 4, shadow = 6, stroke = C.dark } = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (shadow) { ctx.fillStyle = C.dark; ctx.fillRect(x + shadow, y + shadow, w, h); }
  ctx.fillStyle = stroke; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill; ctx.fillRect(x + border, y + border, w - border * 2, h - border * 2);
}
/** model sheet caption: a dark strip along the bottom */
export function sheetCaption(ctx, n, total, caption) {
  ctx.fillStyle = 'rgba(5,6,10,0.85)'; ctx.fillRect(0, 1740, 1080, 180);
  text(ctx, `MODEL SHEET ${n}/${total}`, 40, 1770, 3, C.grey);
  const words = caption.split(' '); let line = '', y = 1820;
  for (const w of words) { if (textW(line + ' ' + w, 4) > 1000) { text(ctx, line, 40, y, 4, C.white); line = w; y += 44; } else line = line ? line + ' ' + w : w; }
  text(ctx, line, 40, y, 4, C.white);
}
