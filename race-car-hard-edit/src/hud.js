// Everything drawn on top of the 3D picture at full size (1080x1920): top bar (speed tag and
// section tracker), title, huge stamped words, banners, labels, fact chips, the lock-on bracket
// and the green symbols on the cockpit's head-up display.
// All text is the bundled pixel font, drawn from an 8-pixel master and scaled up by whole
// numbers so every pixel stays crisp.
import { W, H, B, BEAT, TITLE, SECTIONS, STAMPS, BANNERS, LABELS, CHIPS, STREAKS, FREEZES, speedTag, DURATION, LAUNCH, REVS, GEARS_T, BRAKE, TIMER, GUESS, ENDCARD, FACTS } from './timeline.js';
import { launchT } from './shots.js';

export const C = {
  dark: '#06070c', ink: '#12151f', panel: '#232836', white: '#f4f1e6', orange: '#ff8a2a', orangeDark: '#8a3c10', yellow: '#ffe23d', cyan: '#3df2ff',
  green: '#52e07a', grey: '#aab3c2', dim: '#4a5261', hud: '#7dff9a', violet: '#4a2f8c', red: '#ff3b2f',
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
    const f = Math.floor(t * 10), cx = 540, cy = 960, n = 22;          // the lines change 10 times a second, not every frame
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

// ---- title: series tag, then the shock line, all inside the first second ----
function title(ctx, t) {
  if (t > TITLE.out + 0.2) return;
  const lift = t > TITLE.out ? -1300 * (((t - TITLE.out) / 0.2) ** 2) : 0;
  let y = TITLE.y + lift;
  for (const ln of TITLE.lines) {
    const age = t - ln.t;
    if (ln.kind === 'tag') {
      const s = 4, w = textW(ln.text, s), x = Math.round((W - w) / 2);
      if (age >= 0) { plate(ctx, x - 22, y, w + 44, 8 * s + 28, C.violet, { shadow: 6, stroke: C.yellow }); text(ctx, ln.text, x, y + 14, s, C.yellow); }
      y += 90;
    } else if (ln.kind === 'huge') {
      const base = 12, s = base + (age < 0.034 ? 1 : 0), w = textW(ln.text, s), x = Math.round((W - w) / 2);
      if (age >= 0) loud(ctx, ln.text, x, y + (base - s) * 4, s, C.white, C.orange);
      y += 136;
    } else {
      const base = 8, s = base + (age < 0.034 ? 2 : age < 0.067 ? 1 : 0), w = textW(ln.text, s), x = Math.round((W - w) / 2);
      if (age >= 0) {
        const first = age < 0.034;
        ctx.save(); ctx.translate(W / 2, y + 50); ctx.rotate(-0.035); ctx.translate(-W / 2, -(y + 50));
        plate(ctx, x - 28, y + (base - s) * 4, w + 56, 8 * s + 40, first ? C.white : C.orange, { border: 6, shadow: 12 });
        text(ctx, ln.text, x, y + (base - s) * 4 + 20, s, first ? C.dark : C.white, first ? null : C.orangeDark);
        ctx.restore();
      }
      y += 120;
    }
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
    let s = list.find((k) => x + textW(p.text, k + 4) <= W - 40) ?? list[list.length - 1];         // leaves room for the slam
    if (age < 0.034) s += 4; else if (age < 0.067) s += 1;
    const col = age < 0.034 ? C.white : C[p.style];
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(-0.06); ctx.transform(1, 0, -0.18, 1, 0, 0);
    loud(ctx, p.text, 0, 0, s, col, p.style === 'white' ? C.orange : C.dark);
    ctx.restore();
  }
}

// ---- top bar: speed tag on the left, the current section (with its number) on the right ----
function topBar(ctx, t) {
  const y = 104, h = 52;
  const tag = speedTag(t);
  plate(ctx, 20, y, 52, h, C.orange, { shadow: 4 });
  ctx.fillStyle = C.white;
  for (const dx of [0, 14]) { ctx.beginPath(); ctx.moveTo(34 + dx, y + 13); ctx.lineTo(47 + dx, y + 26); ctx.lineTo(34 + dx, y + 39); ctx.fill(); }
  const fill = tag.mode === 'real' ? C.panel : tag.mode === 'slowing' ? C.cyan : C.yellow;
  plate(ctx, 68, y, 324, h, fill, { shadow: 4 });
  text(ctx, tag.text, 84, y + 14, 3, tag.mode === 'real' ? C.white : C.dark);
  let i = 0; for (let k = 0; k < SECTIONS.length; k++) if (t >= SECTIONS[k].t - 1e-6) i = k;
  const sct = SECTIONS[i], age = t - sct.t;
  const x0 = 404, w = W - 20 - x0;
  plate(ctx, x0, y, w, h, age < 0.1 ? C.white : C.violet, { shadow: 4 });
  const label = `${i + 1}/${SECTIONS.length} ${sct.name}`;
  text(ctx, label, x0 + Math.round((w - textW(label, 3)) / 2), y + 14, 3, age < 0.1 ? C.dark : C.white);
  // little progress pips under it
  for (let k = 0; k < SECTIONS.length; k++) { ctx.fillStyle = k < i ? C.yellow : k === i ? C.white : C.dim; ctx.fillRect(x0 + 8 + k * Math.floor((w - 16) / SECTIONS.length), y + h + 6, Math.floor((w - 16) / SECTIONS.length) - 8, 8); }
}

// ---- a big number readout in a plate at the bottom (speed, time) ----
function readout(ctx, big, small, y, { col = C.white, fill = C.ink, stroke = C.yellow, flash = false } = {}) {
  const s = 10, s2 = 4;
  const w = textW(big, s) + (small ? textW(small, s2) + 30 : 0) + 64, h = 8 * s + 48;
  const x = Math.round((W - w) / 2);
  plate(ctx, x, y, w, h, flash ? C.yellow : fill, { shadow: 8, border: 6, stroke });
  text(ctx, big, x + 32, y + 24, s, flash ? C.dark : col);
  if (small) text(ctx, small, x + 32 + textW(big, s) + 30, y + 24 + 8 * s - 8 * s2, s2, flash ? C.dark : C.grey);
}
function launchCounter(ctx, t, st) {
  if (t < LAUNCH.t0 || t >= LAUNCH.t1) return;
  const lt = launchT(t), v = Math.min(999, Math.floor(st.kmh));
  const done = v >= 100;
  readout(ctx, `${String(Math.min(v, done && lt < 2.6 + 0.4 ? 100 : v)).padStart(3, ' ')} KM/H`, done ? '2.6 S' : `${lt.toFixed(1)} S`, 1560, { flash: done && lt < 2.6 + 0.12 && Math.floor(lt * 20) % 2 === 0, stroke: done ? C.yellow : C.white });
}
function gearBox(ctx, t, st) {
  const g = st.gear; if (!g) return;
  const x = 760, y = 1440, w = 270, h = 250;
  plate(ctx, x, y, w, h, C.ink, { shadow: 8, border: 6, stroke: C.green });
  text(ctx, 'GEAR', x + Math.round((w - textW('GEAR', 4)) / 2), y + 20, 4, C.grey);
  const d = String(g.gear);
  text(ctx, d, x + Math.round((w - textW(d, 18)) / 2), y + 70, 18, g.flash ? C.cyan : C.yellow);
  text(ctx, '/8', x + w - 70, y + h - 46, 3, C.grey);
}
// a round rev counter: 0..15 (x1000 rpm), the red zone at the top end; the needle climbs and hits the limiter
function revDial(ctx, t) {
  if (t < REVS.t0 || t >= REVS.t1) return;
  const k = Math.min(1, (t - REVS.t0) / (REVS.max - REVS.t0));
  let rpm = 3500 + 9200 * (k ** 1.6);
  if (t >= REVS.max) rpm = 12500 + 500 * Math.sin(t * 60);          // bouncing on the limiter
  const cx = 540, cy = 1800, r = 250;
  const start = Math.PI * 1.08, end = Math.PI * 1.92, ang = (v) => start + (end - start) * (v / 15000);
  // backing plate
  ctx.fillStyle = C.dark; ctx.fillRect(cx - r - 40, cy - r - 40, 2 * r + 80, r + 70);
  ctx.fillStyle = C.ink; ctx.fillRect(cx - r - 32, cy - r - 32, 2 * r + 64, r + 54);
  // segments
  for (let i = 0; i < 30; i++) {
    const v = (i + 0.5) * 500, a = ang(v), on = v <= rpm;
    const red = v >= 12000, col = on ? (red ? (t >= REVS.max && Math.floor(t * 12) % 2 ? C.white : C.red) : v > 9000 ? C.yellow : C.green) : C.panel;
    const x1 = cx + Math.cos(a) * (r - 60), y1 = cy + Math.sin(a) * (r - 60);
    ctx.save(); ctx.translate(Math.round(x1 / 4) * 4, Math.round(y1 / 4) * 4); ctx.rotate(a);
    ctx.fillStyle = C.dark; ctx.fillRect(-4, -14, 68, 28); ctx.fillStyle = col; ctx.fillRect(0, -10, 60, 20); ctx.restore();
  }
  for (const n of [0, 5, 10, 15]) { const a = ang(n * 1000), str = String(n); text(ctx, str, cx + Math.cos(a) * (r - 110) - textW(str, 3) / 2, cy + Math.sin(a) * (r - 110) - 12, 3, C.grey); }
  // needle
  const a = ang(rpm);
  line(ctx, [[cx, cy], [cx + Math.cos(a) * (r - 70), cy + Math.sin(a) * (r - 70)]], 18, C.dark);
  line(ctx, [[cx, cy], [cx + Math.cos(a) * (r - 70), cy + Math.sin(a) * (r - 70)]], 10, C.orange);
  text(ctx, 'RPM X1000', cx - textW('RPM X1000', 3) / 2, cy - 90, 3, C.grey);
}
function brakeSpeed(ctx, t, st) {
  if (t < BRAKE.t0 - 0.7 || t >= B(54)) return;
  readout(ctx, `${String(Math.round(st.kmh)).padStart(3, ' ')} KM/H`, null, 1560, { stroke: C.orange });
}
function pitTimer(ctx, t) {
  if (t < TIMER.show[0] || t >= TIMER.show[1]) return;
  const v = Math.min(FACTS.stop, (FACTS.stop * (t - TIMER.t0)) / (TIMER.t1 - TIMER.t0));
  const done = t >= TIMER.t1;
  readout(ctx, `${v.toFixed(2)} S`, 'PIT STOP', 1560, { flash: done && t < TIMER.t1 + 0.15, stroke: done ? C.green : C.yellow });
}
// fat arrows pressing the car down into the track (they follow the car when the picture turns over)
function arrows(ctx, t, st, anchors) {
  const sid = st.shot.id;
  if (!['air-front', 'press', 'roll-over', 'upside'].includes(sid)) return;
  const pulse = 1 + 0.18 * Math.exp(-((t / BEAT) % 1) / 0.15);
  for (const k of ['fw', 'body', 'rw']) {
    const a = anchors[k], b = anchors[k + 'D'];
    if (!a || !b || !a[2]) continue;
    let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const len = 150 * pulse, wid = 34 * pulse, tipX = a[0], tipY = a[1];
    const bx = tipX - dx * len, by = tipY - dy * len, nx = -dy, ny = dx;
    const poly = (o, col) => {
      ctx.fillStyle = col; ctx.beginPath();
      ctx.moveTo(tipX + dx * o, tipY + dy * o);
      ctx.lineTo(tipX - dx * 70 + nx * (wid * 1.9 + o), tipY - dy * 70 + ny * (wid * 1.9 + o));
      ctx.lineTo(tipX - dx * 70 + nx * (wid * 0.8 + o), tipY - dy * 70 + ny * (wid * 0.8 + o));
      ctx.lineTo(bx + nx * (wid * 0.8 + o) - dx * o, by + ny * (wid * 0.8 + o) - dy * o);
      ctx.lineTo(bx - nx * (wid * 0.8 + o) - dx * o, by - ny * (wid * 0.8 + o) - dy * o);
      ctx.lineTo(tipX - dx * 70 - nx * (wid * 0.8 + o), tipY - dy * 70 - ny * (wid * 0.8 + o));
      ctx.lineTo(tipX - dx * 70 - nx * (wid * 1.9 + o), tipY - dy * 70 - ny * (wid * 1.9 + o));
      ctx.closePath(); ctx.fill();
    };
    poly(8, C.dark); poly(0, C.yellow);
  }
}
// the comment prompt, with a drawn arrow pointing down at the comments
function guess(ctx, t) {
  if (t < GUESS.t0 || t >= GUESS.t1) return;
  const age = t - GUESS.t0, pop = outBack(age / 0.14);
  const lines = ['GUESS THE', 'TOP SPEED'], s = 7;
  const w = textW(lines[1], s) + 80, h = 2 * 8 * s + 24 + 70, x = Math.round((W - w) / 2), y = Math.round(1380 + (1 - pop) * 120);
  plate(ctx, x, y, w, h, age < 0.07 ? C.white : C.violet, { shadow: 10, border: 6, stroke: C.yellow });
  lines.forEach((ln, i) => text(ctx, ln, x + Math.round((w - textW(ln, s)) / 2), y + 35 + i * (8 * s + 24), s, age < 0.07 ? C.dark : C.white));
  const bob = Math.round(Math.abs(Math.sin(age * 9)) * 24 / 4) * 4, ax = W / 2, ay = y + h + 30 + bob;
  for (const [o, col] of [[8, C.dark], [0, C.yellow]]) {
    ctx.fillStyle = col;
    ctx.fillRect(ax - 22 - o, ay - o, 44 + 2 * o, 70 + o);
    ctx.beginPath(); ctx.moveTo(ax - 70 - o * 1.6, ay + 60 - o); ctx.lineTo(ax + 70 + o * 1.6, ay + 60 - o); ctx.lineTo(ax, ay + 140 + o * 1.4); ctx.closePath(); ctx.fill();
  }
}
// the follow card over the last bar: small, so the lights coming on behind it still show
function endCard(ctx, t) {
  if (t < ENDCARD.t0 || t >= ENDCARD.t1) return;
  const age = t - ENDCARD.t0, slide = (1 - outBack(age / 0.16)) * -700;
  const l1 = 'MACHINES AT FULL POWER', l2 = 'FOLLOW FOR #3';
  const w = Math.max(textW(l1, 4), textW(l2, 7)) + 64, x = Math.round((W - w) / 2 + slide), y = 1430;
  plate(ctx, x, y, w, 8 * 4 + 8 * 7 + 80, C.violet, { shadow: 10, border: 6, stroke: C.yellow });
  text(ctx, l1, x + Math.round((w - textW(l1, 4)) / 2), y + 26, 4, C.yellow);
  text(ctx, l2, x + Math.round((w - textW(l2, 7)) / 2), y + 26 + 32 + 22, 7, C.white);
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
  arrows(ctx, t, st, anchors);
  labels(ctx, t, anchors);
  revDial(ctx, t);
  gearBox(ctx, t, st);
  launchCounter(ctx, t, st);
  brakeSpeed(ctx, t, st);
  pitTimer(ctx, t);
  chips(ctx, t);
  stamps(ctx, t);
  guess(ctx, t);
  endCard(ctx, t);
  title(ctx, t);
  banner(ctx, t);
  freeze(ctx, t);
  topBar(ctx, t);
  if (opts.watermark) text(ctx, opts.watermark, W - 30 - textW(opts.watermark, 2), 68, 2, '#c8ccd4');
}
