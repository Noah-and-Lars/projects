// Small shared helpers: maths, easing, noise, colour mixing and text drawing.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, x) => a + (b - a) * x;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const ease = (x) => x * x * (3 - 2 * x);
export const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const easeOut = (x) => 1 - Math.pow(1 - x, 3);
export const easeIn = (x) => x * x * x;
export const bump = (t, a, b, c, d) => seg(t, a, b) * (1 - seg(t, c, d));
export const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const vnoise = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash(i), hash(i + 1), u) * 2 - 1; };
export const mixHex = (a, b, x) => {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(x))).toString(16).padStart(2, '0')).join('');
};

export const SANS = 'Inter, "Noto Color Emoji"';
// every word box and plate drawn on top is recorded here while a safe-area check is running
export const BOXES = { on: false, list: [] };
function record(ctx, x, y, w, h, what) {
  if (!BOXES.on) return;
  const m = ctx.getTransform();
  const xs = [x, x + w].flatMap((px) => [y, y + h].map((py) => [m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f]));
  const X = xs.map((p) => p[0]), Y = xs.map((p) => p[1]);
  BOXES.list.push({ what, x0: Math.min(...X), y0: Math.min(...Y), x1: Math.max(...X), y1: Math.max(...Y), a: ctx.globalAlpha });
}
export function text(ctx, s, x, y, { size = 18, weight = 600, color = '#fff', align = 'center', base = 'middle', spacing = 0, a = 1 } = {}) {
  if (a <= 0) return 0;
  ctx.save(); ctx.globalAlpha *= a; ctx.font = `${weight} ${size}px ${SANS}`; ctx.letterSpacing = `${spacing}px`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
  const w = ctx.measureText(s).width;
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x, y0 = base === 'middle' ? y - size * 0.6 : base === 'top' ? y : y - size;
  record(ctx, x0, y0, w, size * 1.2, s);
  ctx.restore(); return w;
}
export const textW = (ctx, s, size, weight = 600, spacing = 0) => { ctx.save(); ctx.font = `${weight} ${size}px ${SANS}`; ctx.letterSpacing = `${spacing}px`; const w = ctx.measureText(s).width; ctx.restore(); return w; };
export function rr(ctx, x, y, w, h, r, fill, stroke = null, lw = 2) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  record(ctx, x, y, w, h, 'plate');
}
export function wrap(ctx, s, size, weight, maxW) {
  const words = s.split(' '), lines = []; let cur = '';
  for (const w of words) { const n = cur ? cur + ' ' + w : w; if (textW(ctx, n, size, weight) > maxW && cur) { lines.push(cur); cur = w; } else cur = n; }
  if (cur) lines.push(cur); return lines;
}

// melting: each thin column of src (a canvas) sags and drips downwards by its own amount (0..1 = amount)
export function melt(ctx, src, x0, y0, w, h, amount, { col = 3, drip = 1, seed = 0 } = {}) {
  if (amount <= 0.001) { ctx.drawImage(src, 0, 0, w, h, x0, y0, w, h); return; }
  for (let sx = 0; sx < w; sx += col) {
    const k = Math.floor(sx / col), x = x0 + sx;
    const r = hash(k * 0.37 + seed), r2 = hash(k * 1.91 + seed + 5);
    const long = r > 0.72 ? 1 : 0.25;                                   // a few long drips, the rest just sag
    const sag = amount * h * 0.08 * (0.5 + 0.5 * Math.sin(k * 0.35 + seed));
    const stretch = amount * h * drip * (0.08 + 0.9 * long * r2);
    ctx.drawImage(src, sx, 0, col, h, x, y0 + sag, col, h + stretch);
  }
}
