// The map of the region, the little flags, and the leader cards (Part 2).
// Country outlines are hand-simplified from public maps: a few dozen corner points each,
// good enough for chunky pixels. Borders follow the internationally recognised ones
// (the ones the United Nations uses). Facts on the cards were checked on the date given
// in the README; re-check them before publishing.
import { C, text, textW, plate, rect, frame, line, clamp01 } from './hud.js';

// [longitude, latitude] corner points
const SHAPES = {
  PL: [[14.2, 53.9], [14.1, 52.8], [14.7, 50.9], [16.9, 50.3], [18.8, 49.5], [22.6, 49.1], [24.1, 50.8], [23.6, 51.6], [23.6, 52.6], [23.9, 53.9], [23.5, 54.3], [22.8, 54.4], [19.6, 54.45], [18.3, 54.8]],
  SK: [[16.9, 48.6], [18.8, 49.5], [22.6, 49.1], [22.1, 48.4], [20.5, 48.5], [18.8, 47.8], [17.2, 48.0]],
  HU: [[16.1, 47.0], [17.2, 48.0], [18.8, 47.8], [20.5, 48.5], [22.1, 48.4], [22.9, 48.0], [21.0, 46.2], [18.8, 45.9], [16.5, 46.5]],
  RO: [[20.3, 46.1], [21.0, 46.2], [22.9, 48.0], [24.9, 47.7], [26.6, 48.3], [28.1, 46.9], [28.2, 45.5], [29.6, 45.3], [28.6, 43.8], [25.5, 43.7], [22.7, 44.2], [21.4, 44.8]],
  MD: [[26.6, 48.3], [27.5, 48.5], [29.1, 48.0], [30.1, 46.4], [28.9, 46.4], [28.2, 45.5], [28.1, 46.9]],
  UA: [[22.1, 48.4], [22.6, 49.1], [24.1, 50.8], [23.6, 51.6], [25.5, 51.9], [28.0, 51.6], [30.5, 51.3], [31.8, 52.1], [33.2, 52.4], [34.4, 51.3], [35.6, 50.4], [38.0, 49.9], [40.1, 49.6], [39.8, 47.9], [38.2, 47.1], [36.6, 46.7], [35.0, 46.2], [36.5, 45.4], [35.4, 45.0], [33.6, 44.4], [32.5, 45.4], [33.6, 46.1], [31.5, 46.6], [30.2, 45.8], [29.6, 45.3], [28.2, 45.5], [28.9, 46.4], [30.1, 46.4], [29.1, 48.0], [27.5, 48.5], [26.6, 48.3], [24.9, 47.7], [22.9, 48.0]],
  BY: [[23.6, 51.6], [25.5, 51.9], [28.0, 51.6], [30.5, 51.3], [31.8, 52.1], [32.7, 53.4], [31.0, 54.7], [30.9, 55.6], [28.2, 56.1], [26.6, 55.7], [25.6, 54.3], [23.5, 53.9], [23.9, 53.9], [23.6, 52.6]],
  LT: [[21.0, 56.0], [24.9, 56.4], [26.6, 55.7], [25.6, 54.3], [23.5, 53.9], [23.5, 54.3], [22.8, 54.4], [22.7, 55.0], [21.0, 55.3]],
  LV: [[21.0, 56.0], [21.0, 57.4], [27.7, 57.4], [28.2, 56.1], [26.6, 55.7], [24.9, 56.4]],
  RU: [[27.7, 57.4], [43, 57.4], [43, 45.2], [37.0, 45.2], [38.2, 47.1], [39.8, 47.9], [40.1, 49.6], [38.0, 49.9], [35.6, 50.4], [34.4, 51.3], [33.2, 52.4], [31.8, 52.1], [32.7, 53.4], [31.0, 54.7], [30.9, 55.6], [28.2, 56.1]],
  RU2: [[19.6, 54.45], [22.8, 54.4], [22.7, 55.0], [21.0, 55.3], [19.9, 54.9]],
};
export const PLACES = { plant: [30.1, 51.39], kyiv: [30.52, 50.45] };
// where each country's tag sits (roughly its middle)
const CENTRE = { UA: [33.6, 48.7], BY: [27.8, 53.5], RU: [38.5, 54.2], PL: [19.4, 52.2], SK: [19.2, 49.1], HU: [19.0, 46.7], RO: [25.0, 45.9], MD: [28.5, 47.3], LT: [23.8, 55.3] };

/** Tiny pixel flags, 12 x 8 cells of size s. */
export function flag(ctx, code, x, y, s = 4) {
  const R = (cx, cy, w, h, col) => rect(ctx, x + cx * s, y + cy * s, w * s, h * s, col);
  rect(ctx, x - s / 2, y - s / 2, 12 * s + s, 8 * s + s, C.dark);
  const tri = (a, b, c2, horiz = true) => [a, b, c2].forEach((col, i) => (horiz ? R(0, i * 8 / 3, 12, 8 / 3 + 0.01, col) : R(i * 4, 0, 4, 8, col)));
  switch (code) {
    case 'UA': R(0, 0, 12, 4, '#0057b7'); R(0, 4, 12, 4, '#ffd700'); break;
    case 'PL': R(0, 0, 12, 4, '#f4f4f4'); R(0, 4, 12, 4, '#dc143c'); break;
    case 'BY': R(0, 0, 12, 5.33, '#cf101a'); R(0, 5.33, 12, 2.67, '#007c30'); R(0, 0, 1.5, 8, '#f4f4f4'); for (let i = 0; i < 4; i++) R(0.5, i * 2 + 0.5, 0.5, 1, '#cf101a'); break;
    case 'RU': tri('#f4f4f4', '#0039a6', '#d52b1e'); break;
    case 'SK': tri('#f4f4f4', '#0b4ea2', '#ee1c25'); R(2, 2, 3, 4, '#ee1c25'); R(3, 3, 1, 2, '#f4f4f4'); break;
    case 'HU': tri('#ce2939', '#f4f4f4', '#477050'); break;
    case 'RO': tri('#002b7f', '#fcd116', '#ce1126', false); break;
    case 'MD': tri('#0046ae', '#ffd200', '#cc092f', false); R(5, 3, 2, 2, '#8a5a2a'); break;
    case 'LT': tri('#fdb913', '#006a44', '#c1272d'); break;
    case 'EU': R(0, 0, 12, 8, '#003399'); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; R(5.6 + Math.cos(a) * 2.6, 3.6 + Math.sin(a) * 2.6, 0.8, 0.8, '#ffcc00'); } break;
    default: R(0, 0, 12, 8, '#3a6ea5');        // a plain blue card for international bodies
  }
}

const cache = new Map(), litCache = new Map();
/** Draws the map once at low resolution, so the coastlines come out as chunky pixels. */
function baseMap(w, h, proj) {
  if (cache.has(w + 'x' + h)) return cache.get(w + 'x' + h);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#10202e'; g.fillRect(0, 0, w, h);                       // sea
  const fills = { UA: '#3c4a5c', BY: '#34404f', RU: '#2f3946', RU2: '#2f3946', PL: '#39465a', SK: '#333e4e', HU: '#3a4658', RO: '#344152', MD: '#3d4a5e', LT: '#303b4a', LV: '#2c3644' };
  for (const [code, pts] of Object.entries(SHAPES)) {
    g.beginPath(); pts.forEach((p, i) => { const [x, y] = proj(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath();
    g.fillStyle = fills[code]; g.fill(); g.strokeStyle = '#8a97a8'; g.lineWidth = 1; g.stroke();
  }
  // snap every pixel to a flat colour (no soft edges)
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const l = d[i] + d[i + 1] + d[i + 2]; if (l > 330) { d[i] = 0x8a; d[i + 1] = 0x97; d[i + 2] = 0xa8; } d[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  cache.set(w + 'x' + h, c); return c;
}
/** One country as a flat bright shape with a pale edge, at the same chunky size as the map. */
function litShape(code, w, h, proj) {
  const key = code + w + 'x' + h;
  if (litCache.has(key)) return litCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  for (const k of code === 'RU' ? ['RU', 'RU2'] : [code]) {
    g.beginPath(); SHAPES[k].forEach((p, i) => { const [x, y] = proj(p); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath();
    g.fillStyle = '#6f86a6'; g.fill(); g.strokeStyle = '#f4f1e6'; g.lineWidth = 1.5; g.stroke();
  }
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) { d[i + 3] = 0; continue; } const edge = d[i] > 0xb0; d[i] = edge ? 0xf4 : 0x6f; d[i + 1] = edge ? 0xf1 : 0x86; d[i + 2] = edge ? 0xe6 : 0xa6; d[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  litCache.set(key, c); return c;
}

/**
 * The region map. box = [x, y, w, h] on screen. opts.lit: country codes drawn brighter;
 * opts.tags: show a flag and name on each country; opts.links: [{ from, to, label, color, dash }].
 */
export function drawMap(ctx, box, t, opts = {}) {
  const [bx0, by0, bw, bh] = box, S = 4, lw = Math.round(bw / S), lh = Math.round(bh / S);
  const lon0 = 13.2, lon1 = 43, lat1 = 57.4, lat0 = 43.4, kx = lw / (lon1 - lon0), ky = lh / (lat1 - lat0);
  const proj = ([lon, lat]) => [(lon - lon0) * kx, (lat1 - lat) * ky];
  const at = (p) => { const [x, y] = proj(p); return [bx0 + x * S, by0 + y * S]; };
  plate(ctx, bx0 - 8, by0 - 8, bw + 16, bh + 16, C.ink, { border: 4, shadow: 8, stroke: C.dim });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(baseMap(lw, lh, proj), bx0, by0, lw * S, lh * S);
  for (const code of opts.lit ?? []) ctx.drawImage(litShape(code, lw, lh, proj), bx0, by0, lw * S, lh * S);
  // a faint grid, like a real situation map
  ctx.fillStyle = 'rgba(160,180,200,0.10)';
  for (let lon = 15; lon < 43; lon += 5) ctx.fillRect(at([lon, 50])[0], by0, 2, bh);
  for (let lat = 45; lat < 57; lat += 5) ctx.fillRect(bx0, at([20, lat])[1], bw, 2);
  // lines between places: dashed = closed, solid dots = a working route. grow: 0..1 draws part of it
  for (const l of opts.links ?? []) {
    const a = at(CENTRE[l.from] ?? PLACES[l.from] ?? l.from), b = at(CENTRE[l.to] ?? PLACES[l.to] ?? l.to);
    const n = Math.hypot(b[0] - a[0], b[1] - a[1]) / 16, upto = n * (l.grow ?? 1);
    for (let i = 0; i < upto; i++) { if (l.dash && i % 2) continue; const u = i / n; rect(ctx, a[0] + (b[0] - a[0]) * u - 5, a[1] + (b[1] - a[1]) * u - 5, 12, 12, C.dark); rect(ctx, a[0] + (b[0] - a[0]) * u - 3, a[1] + (b[1] - a[1]) * u - 3, 8, 8, C[l.color]); }
    if (l.label && (l.grow ?? 1) > 0.6) { const mx = (a[0] + b[0]) / 2 + (l.dx ?? 0), my = (a[1] + b[1]) / 2 + (l.dy ?? 0), w = textW(l.label, 3); rect(ctx, mx - w / 2 - 10, my - 6, w + 20, 40, C.dark); rect(ctx, mx - w / 2 - 6, my - 2, w + 12, 32, C[l.color]); text(ctx, l.label, mx - w / 2, my + 2, 3, C.dark); }
  }
  // the plant: a pulsing marker; Kyiv: a small square
  const p = at(PLACES.plant), k = at(PLACES.kyiv), pulse = 14 + Math.round(8 * Math.abs(Math.sin(t * 4)));
  frame(ctx, p[0] - pulse, p[1] - pulse, pulse * 2, pulse * 2, C.orange, 4);
  rect(ctx, p[0] - 8, p[1] - 8, 16, 16, C.dark); rect(ctx, p[0] - 5, p[1] - 5, 10, 10, C.yellow);
  rect(ctx, k[0] - 6, k[1] - 6, 12, 12, C.dark); rect(ctx, k[0] - 3, k[1] - 3, 6, 6, C.white);
  text(ctx, 'KYIV', k[0] + 12, k[1] - 2, 2, C.white, C.dark);
  // a drifting cloud: dithered blocks growing from the plant. cloud = { grow: 0..1, dir: [dx, dy] in screen pixels }
  if (opts.cloud && opts.cloud.grow > 0) {
    const N = 70, n = Math.floor(clamp01(opts.cloud.grow) * N), [dx, dy] = opts.cloud.dir;
    for (let i = 0; i < n; i++) {
      const u = i / N, h1 = Math.sin(i * 127.1) * 43758.5453, h2 = Math.sin(i * 311.7) * 43758.5453;
      const cx = p[0] + u * dx + ((h1 - Math.floor(h1)) - 0.5) * (20 + u * Math.hypot(dx, dy) * 0.55), cy = p[1] + u * dy + ((h2 - Math.floor(h2)) - 0.5) * (20 + u * Math.hypot(dx, dy) * 0.45);
      const qx = Math.round(cx / 8) * 8, qy = Math.round(cy / 8) * 8;
      if (qx < bx0 || qx > bx0 + bw - 16 || qy < by0 || qy > by0 + bh - 16) continue;
      if ((qx / 8 + qy / 8) % 2) rect(ctx, qx, qy, 16, 16, u < 0.3 ? C.orange : C.yellow);
    }
  }
  if (opts.tags) for (const [code, name] of opts.tags) {
    const c = at(CENTRE[code]);
    flag(ctx, code, c[0] - 24, c[1] - 30, 4);
    if (name) { const w = textW(name, 2); rect(ctx, c[0] - w / 2 - 6, c[1] + 8, w + 12, 24, C.dark); text(ctx, name, c[0] - w / 2, c[1] + 12, 2, C.white); }
  }
  return { at };
}

/** A card for one leader: flag, country, office and (verified) name, then one line of fact. */
export function leaderCard(ctx, x, y, w, c) {
  plate(ctx, x, y, w, 132, C.ink, { border: 4, shadow: 6, stroke: C.dim });
  flag(ctx, c.code, x + 16, y + 18, 5);
  text(ctx, c.country, x + 92, y + 16, 3, C.white);
  text(ctx, c.office, x + 92, y + 48, 2, C.grey);
  text(ctx, c.name, x + 16, y + 76, 2, C.yellow);
  text(ctx, c.note, x + 16, y + 102, 2, C[c.noteColor ?? 'cyan']);
}
