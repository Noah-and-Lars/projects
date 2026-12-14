// Everything drawn on top of the 3D picture at full size (1080x1920).
// All text is the bundled pixel font, drawn from an 8-pixel master and scaled up by whole
// numbers so every pixel stays crisp.
import { TITLE, COUNTER, CHAPTERS, CAPTIONS, ENDING, SIGNAL, RECORD_ICONS, LAMPS, FACTS, B } from './timeline.js';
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

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const outBack = (u) => { u = clamp01(u); const c = 1.9; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };
/** Text with a thick dark edge (readable over anything) and an optional coloured drop shadow. */
export function loud(ctx, str, x, y, s, color, shadow) {
  const o = Math.max(4, Math.round(s * 0.6));
  for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, -o], [-o, o], [o, o]]) text(ctx, str, x + dx, y + dy, s, C.dark);
  if (shadow) { for (const [dx, dy] of [[o, 0], [0, o], [o, o]]) text(ctx, str, x + s + dx, y + s + dy, s, C.dark); text(ctx, str, x + s, y + s, s, shadow); }
  text(ctx, str, x, y, s, color);
}
const centre = (str, s) => Math.round((1080 - textW(str, s)) / 2);
/** how far a thing has come in (0..1) and gone out (1..0) */
const inOut = (t, t0, t1, a = 0.25, b = 0.25) => Math.min(clamp01((t - t0) / a), clamp01((t1 - t) / b));

// ---- title: three lines slam in inside the first second, then the name plate ----
function title(ctx, t) {
  if (t > TITLE.out + 0.3) return;
  const gone = clamp01((t - TITLE.out) / 0.3);
  TITLE.lines.forEach((l, i) => {
    const t0 = TITLE.t0 + i * 0.16;
    if (t < t0) return;
    const k = outBack((t - t0) / 0.18), s = 9;
    const y = 250 + i * 104 - Math.round((1 - k) * 40) - Math.round(gone * gone * 600);
    loud(ctx, l, centre(l, s), y, s, i === 2 ? C.gold : C.white, C.goldDark);
  });
  if (t >= TITLE.nameT) {
    const k = outBack((t - TITLE.nameT) / 0.2), w = textW(TITLE.name, 5) + 56;
    const x = Math.round(540 - w / 2), y = 590 - Math.round(gone * gone * 600);
    plate(ctx, x + Math.round((1 - k) * 300), y, w, 72, C.gold);
    text(ctx, TITLE.name, x + 28 + Math.round((1 - k) * 300), y + 16, 5, C.dark);
  }
}
// ---- the distance counter ----
function counter(ctx, t) {
  for (const [a, b] of COUNTER) {
    if (t < a || t >= b) continue;
    const k = inOut(t, a, b, 0.2, 0.3);
    const km = Math.floor(FACTS.startKm + t * FACTS.kmPerSec).toLocaleString('en-US');
    const y = 1540 + Math.round((1 - k) * 300);
    text(ctx, 'DISTANCE FROM THE SUN', centre('DISTANCE FROM THE SUN', 3), y, 3, C.grey, C.dark);
    const str = km + ' KM';
    loud(ctx, str, centre(str, 5), y + 46, 5, C.white);
  }
}
// ---- chapter banner along the top, with a three-step tracker ----
function chapter(ctx, t) {
  for (const c of CHAPTERS) {
    if (t < c.t0 || t >= c.t1) continue;
    const k = outBack((t - c.t0) / 0.3), out = clamp01((t - (c.t1 - 0.25)) / 0.25);
    const x = -Math.round((1 - k) * 1100) - Math.round(out * 1100), y = 120;
    plate(ctx, x + 40, y, 96, 96, C.gold);
    text(ctx, String(c.n), x + 40 + 32, y + 24, 6, C.dark);
    plate(ctx, x + 150, y + 8, 890, 80, C.panel, { stroke: C.dark });
    text(ctx, c.text, x + 180, y + 32, 4, C.white);
    // tracker: three small squares, the current one lit
    for (let i = 0; i < 3; i++) {
      const lit = i + 1 <= c.n;
      ctx.fillStyle = C.dark; ctx.fillRect(x + 900 + i * 40, y + 108, 28, 28);
      ctx.fillStyle = i + 1 === c.n ? C.gold : lit ? C.goldDark : C.ink; ctx.fillRect(x + 904 + i * 40, y + 112, 20, 20);
    }
  }
}
// ---- captions ----
function caption(ctx, t, c) {
  if (t < c.t0 || t >= c.t1) return;
  const k = inOut(t, c.t0, c.t1, 0.2, 0.2);
  if (c.style === 'film') {
    // a 1970s title card: cream letters on a dark strip, letter by letter
    const n = Math.floor(clamp01((t - c.t0) / 0.6) * c.lines[0].length + 0.999);
    const str = c.lines[0].slice(0, n);
    ctx.fillStyle = 'rgba(20,14,8,0.78)'; ctx.fillRect(0, c.y - 24, 1080, 96);
    text(ctx, str, centre(c.lines[0], 5), c.y, 5, C.sepia);
    return;
  }
  if (c.style === 'filmSmall') { if (k > 0.5) text(ctx, c.lines[0], centre(c.lines[0], 3), c.y + 20, 3, C.sepia, C.dark); return; }
  c.lines.forEach((l, i) => {
    if (c.style === 'big') { const s = 7, y = c.y + i * 84 + Math.round((1 - outBack(clamp01((t - c.t0) / 0.25))) * 60); if (k > 0) loud(ctx, l, centre(l, s), y, s, i === 0 ? C.gold : C.white, C.goldDark); }
    else if (c.style === 'planet') { const s = i === 0 ? 6 : 4, y = c.y + (i ? 86 : 0); if (k > 0) loud(ctx, l, 60 + Math.round((1 - k) * -400), y, s, i === 0 ? C.white : C.gold); }
    else if (c.style === 'gold') { const w = textW(l, 4) + 48, x = centre(l, 4) - 24; if (k > 0) { plate(ctx, x, c.y - 18 + Math.round((1 - k) * 40), w, 68, C.gold); text(ctx, l, x + 24, c.y + Math.round((1 - k) * 40), 4, C.dark); } }
    else { const s = c.style === 'small' ? 3 : 4, y = c.y + i * (s * 8 + 20); if (k > 0) loud(ctx, l, centre(l, s), y + Math.round((1 - k) * 30), s, c.style === 'small' ? C.grey : C.white); }
  });
}
// ---- chapter 1: the radio message crossing the gap ----
function signal(ctx, t) {
  if (t < SIGNAL.t0 - 0.3 || t >= SIGNAL.t1 + 0.6) return;
  const k = inOut(t, SIGNAL.t0 - 0.3, SIGNAL.t1 + 0.6, 0.3, 0.3);
  const y = 1540 + Math.round((1 - k) * 400), x0 = 120, x1 = 960;
  const u = clamp01((t - SIGNAL.t0) / (SIGNAL.t1 - SIGNAL.t0));
  ctx.fillStyle = 'rgba(5,6,10,0.7)'; ctx.fillRect(40, y - 70, 1000, 230);
  // the track, dashed
  for (let x = x0; x < x1; x += 32) { ctx.fillStyle = C.dim; ctx.fillRect(x, y + 14, 16, 4); }
  ctx.fillStyle = C.grey; ctx.fillRect(x0 - 16, y, 32, 32); text(ctx, 'VOYAGER 1', x0 - 40, y + 50, 2, C.grey);
  ctx.fillStyle = '#3d7bd8'; ctx.fillRect(x1 - 16, y, 32, 32); ctx.fillStyle = '#5fbf6a'; ctx.fillRect(x1 - 8, y + 6, 12, 10); text(ctx, 'EARTH', x1 - 40, y + 50, 2, C.grey);
  // the message: a bright pulse with a short tail
  const px = Math.round(x0 + (x1 - x0) * u);
  if (u < 1) { for (let i = 0; i < 6; i++) { ctx.fillStyle = i ? 'rgba(61,242,255,' + (0.6 - i * 0.1) + ')' : C.cyan; ctx.fillRect(px - 8 - i * 20, y + 8, 16, 16); } }
  else if (Math.floor(t * 4) % 2 === 0) { ctx.fillStyle = C.cyan; ctx.fillRect(x1 - 24, y - 8, 48, 4); ctx.fillRect(x1 - 24, y + 36, 48, 4); }
  const h = Math.min(24, Math.floor(u * 24.999)), m = Math.floor((u * 24 * 60) % 60);
  const clock = `${String(h).padStart(2, '0')} H ${String(u >= 1 ? 0 : m).padStart(2, '0')} M`;
  text(ctx, 'TRAVEL TIME', 120, y - 50, 3, C.grey);
  text(ctx, clock, 960 - textW(clock, 4), y - 54, 4, u >= 1 ? C.cyan : C.white);
}
// ---- chapter 2: the icons for what is on the record ----
const ICONS = {
  hello: ['.##########.', '#wwwwwwwwww#', '#w#w#w###ww#', '#w#w#ww#www#', '#w###ww#www#', '#w#w#ww#www#', '#w#w#w###ww#', '#wwwwwwwwww#', '.###w######.', '...#w#......', '....##......', '............'],
  music: ['......####..', '......#yy##.', '......#y#yy#', '......#y#.##', '......#y#...', '......#y#...', '..####y#....', '.#yyyyy#....', '#yyyyyy#....', '#yyyyy#.....', '.#####......', '............'],
  rain: ['...####.....', '..#wwww##...', '.#wwwwwww#..', '#wwwwwwwww#.', '#wwwwwwwwww#', '.##########.', '............', '.b...b...b..', '.b...b...b..', '...b...b....', '...b...b....', '............'],
  laugh: ['...######...', '..#yyyyyy#..', '.#yyyyyyyy#.', '#yy#yyyy#yy#', '#yyyyyyyyyy#', '#y########y#', '#y#rrrrrr#y#', '#yy#rrrr#yy#', '.#yy####yy#.', '..#yyyyyy#..', '...######...', '............'],
  heart: ['.###...###..', '#rrr#.#rrr#.', '#rwrr#rrrr#.', '#rrrrrrrrr#.', '#rrrrrrrrr#.', '.#rrrrrrr#..', '..#rrrrr#...', '...#rrr#....', '....#r#.....', '.....#......', '............', '............'],
};
const ICOL = { '#': '#05060a', w: '#f4f1e6', y: '#e8bf5a', b: '#5fa8ff', r: '#e8574a' };
function icon(ctx, name, x, y, px) {
  ICONS[name].forEach((row, j) => { for (let i = 0; i < row.length; i++) { const c = ICOL[row[i]]; if (c) { ctx.fillStyle = c; ctx.fillRect(x + i * px, y + j * px, px, px); } } });
}
function recordIcons(ctx, t) {
  const end = B(54) - 0.25;
  if (t < RECORD_ICONS[0].t || t >= B(54)) return;
  const fade = clamp01((B(54) - t) / 0.25);
  ctx.fillStyle = `rgba(5,6,10,${(0.72 * Math.min(1, (t - RECORD_ICONS[0].t) / 0.2) * fade).toFixed(3)})`; ctx.fillRect(0, 1080, 1080, 700);
  RECORD_ICONS.forEach((ic, i) => {
    if (t < ic.t || t > end + 0.25) return;
    const k = outBack((t - ic.t) / 0.22) * fade;
    const col = i < 3 ? i : i - 3, row = i < 3 ? 0 : 1;
    const cx = row === 0 ? 180 + col * 360 : 360 + col * 360, cy = 1130 + row * 320;
    const px = Math.max(1, Math.round(9 * k));
    icon(ctx, ic.icon, cx - 6 * px, cy + 54 - 6 * px * 1 + (1 - k) * 40, px);
    if (k > 0.8) ic.lines.forEach((l, j) => text(ctx, l, cx - textW(l, 3) / 2, cy + 180 + j * 34, 3, j === 0 ? C.gold : C.white, C.dark));
  });
}
// ---- chapter 3: ten instrument lights ----
function lamps(ctx, t) {
  if (t < LAMPS.t0 || t >= B(66)) return;
  const k = inOut(t, LAMPS.t0, B(66), 0.3, 0.25), y = 1560 + Math.round((1 - k) * 400);
  let on = 0;
  ctx.fillStyle = 'rgba(5,6,10,0.75)'; ctx.fillRect(60, y - 70, 960, 210);
  text(ctx, 'ITS 10 INSTRUMENTS', 100, y - 46, 3, C.grey);
  for (let i = 0; i < 10; i++) {
    const lit = i >= 8 && t < LAMPS.offAt[i - 8];
    if (lit) on++;
    const x = 100 + i * 88;
    ctx.fillStyle = C.dark; ctx.fillRect(x, y, 64, 64);
    ctx.fillStyle = lit ? '#52e07a' : '#1c2a22'; ctx.fillRect(x + 8, y + 8, 48, 48);
    if (lit) { ctx.fillStyle = '#b8ffc8'; ctx.fillRect(x + 16, y + 16, 12, 12); }
    // the moment one switches off: a short dim afterglow
    if (i >= 8) { const a = t - LAMPS.offAt[i - 8]; if (a > 0 && a < 0.4) { ctx.fillStyle = `rgba(82,224,122,${(0.5 * (1 - a / 0.4)).toFixed(2)})`; ctx.fillRect(x + 8, y + 8, 48, 48); } }
  }
  const str = `STILL ON: ${on}`;
  text(ctx, str, 980 - textW(str, 3), y - 46, 3, on ? '#52e07a' : C.red);
  if (t >= LAMPS.offAt[0] - 0.6) text(ctx, 'IN THE COMING YEARS...', 100, y + 90, 3, C.grey);
}
// ---- the ending, typed ----
function ending(ctx, t) {
  if (t < ENDING.t0 || t >= ENDING.out + 0.4) return;
  const fade = clamp01((ENDING.out + 0.4 - t) / 0.4);
  if (fade <= 0) return;
  ENDING.lines.forEach(([l, t0], i) => {
    if (t < t0) return;
    const n = Math.min(l.length, Math.floor((t - t0) / 0.045) + 1);
    const str = l.slice(0, n), s = 5, y = 360 + i * 80 + (i > 0 ? 40 : 0);
    if (fade > 0.5) loud(ctx, str, centre(l, s), y, s, i === 3 ? C.gold : C.white);
  });
}
/** Everything on top of the picture. */
export function drawHud(ctx, t) {
  title(ctx, t);
  counter(ctx, t);
  chapter(ctx, t);
  for (const c of CAPTIONS) caption(ctx, t, c);
  signal(ctx, t);
  recordIcons(ctx, t);
  lamps(ctx, t);
  ending(ctx, t);
}
