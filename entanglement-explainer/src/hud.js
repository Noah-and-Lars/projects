// Everything drawn on top of the 3D picture at full size (1080x1920).
// Words stay out of the right ~12% (Instagram's buttons) and the bottom ~18% (the caption):
// everything is centred on x = 495 (the middle of 0..950), stays left of x = 950 and ends above y = 1570.
import { W, H, T, TITLE, BANNERS, CHAIN, CHAIN_OUT, LABELS, TAGS, FACTS, POPS, INSTANT, QUESTION, RESULTS, ENDING, PROMPT, HITS } from './timeline.js';
import { C, clamp01, outBack, hash, text, textW, loud, plate, line } from './pixfont.js';

const CX = 495;

// ---- hits: a soft flash on the biggest ones, speed lines on all of them (no shake) ----
function impact(ctx, t) {
  for (const [ht, s] of HITS) {
    const age = t - ht;
    if (age < 0 || age > 0.3) continue;
    if (s >= 0.8 && age < 0.1) { ctx.fillStyle = `rgba(232,236,255,${(0.32 * (1 - age / 0.1)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
    if (age < 0.24) {
      const cx = 540, cy = 960, n = 18;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + hash(ht, i) * 0.3;
        const r1 = 1150, len = (160 + 380 * hash(i, ht)) * s * (1 - age / 0.24);
        const wid = 0.01 + 0.016 * hash(ht + 1, i);
        ctx.fillStyle = [C.white, C.cool, C.white, C.warm][i % 4];
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a - wid) * r1, cy + Math.sin(a - wid) * r1 * 1.4);
        ctx.lineTo(cx + Math.cos(a + wid) * r1, cy + Math.sin(a + wid) * r1 * 1.4);
        ctx.lineTo(cx + Math.cos(a) * (r1 - len), cy + Math.sin(a) * (r1 - len) * 1.4);
        ctx.fill();
      }
    }
  }
}

// ---- stacked title lines (the hook, and the ending uses the same look) ----
function stack(ctx, t, block, y0 = 190) {
  if (t > block.out + 0.25) return;
  const lift = t > block.out ? -1300 * (((t - block.out) / 0.25) ** 2) : 0;
  let y = y0 + lift;
  for (const ln of block.lines) {
    const rows = Array.isArray(ln.text) ? ln.text : [ln.text];
    const age = t - ln.t;
    const longest = Math.max(...rows.map((r) => r.length));
    const base = ln.kind === 'plain' ? 9 : ln.kind === 'plate' ? 7 : ln.kind === 'hook' ? 8 : 6;
    const s0 = Math.min(base, Math.floor(880 / (longest * 8)));
    const rowH = 8 * s0 + 18;
    const hgt = ln.kind === 'plain' ? 96 : ln.kind === 'plate' ? 112 : ln.kind === 'hook' ? 70 + rows.length * rowH + 10 : 30 + rows.length * rowH + 14;
    if (age >= 0) {
      const s = s0 + (ln.kind === 'sub' ? 0 : age < 0.034 ? 2 : age < 0.067 ? 1 : 0);
      const w = Math.max(...rows.map((r) => textW(r, s))), x = Math.round(CX - w / 2);
      const first = age < 0.034;
      if (ln.kind === 'plain') loud(ctx, rows[0], x, y, s, first ? C.cool : C.white, C.deep);
      else if (ln.kind === 'plate') {
        ctx.save(); ctx.translate(CX, y + 50); ctx.rotate(-0.025); ctx.translate(-CX, -(y + 50));
        plate(ctx, x - 28, y, w + 56, 8 * s + 40, first ? C.white : C.deep, { border: 6, shadow: 10, stroke: C.cool, shadowColor: C.dark });
        text(ctx, rows[0], x, y + 20, s, first ? C.dark : C.white, first ? null : C.deepDark);
        ctx.restore();
      } else if (ln.kind === 'hook') {
        // big, yellow, dropping in with a bounce
        const drop = (1 - outBack(age / 0.18)) * -120, hy = Math.round(y + 10 + drop), h = rows.length * (8 * s + 18) + 26;
        ctx.save(); ctx.translate(CX, hy + h / 2); ctx.rotate(0.022); ctx.translate(-CX, -(hy + h / 2));
        plate(ctx, x - 30, hy, w + 60, h, age < 0.05 ? C.white : C.yellow, { border: 7, shadow: 12, stroke: C.dark });
        rows.forEach((r, i) => text(ctx, r, Math.round(CX - textW(r, s) / 2), hy + 22 + i * (8 * s + 18), s, C.dark));
        ctx.restore();
      } else {
        // the smaller line under the hook: on a dark plate, two rows so it can be big enough to read
        const drop = (1 - outBack(age / 0.16)) * 50, h = rows.length * rowH + 22;
        plate(ctx, x - 24, y + 16 + drop, w + 48, h, C.ink, { shadow: 6, stroke: C.cool, border: 5 });
        rows.forEach((r, i) => text(ctx, r, Math.round(CX - textW(r, s) / 2), y + 30 + drop + i * rowH, s, C.cool));
      }
    }
    y += hgt;
  }
}

// ---- chapter banner: a slanted dark strip with a numbered badge, sliding in from the left ----
function banner(ctx, t) {
  for (const b of BANNERS) {
    if (t < b.t0 || t >= b.t1) continue;
    const age = t - b.t0;
    const s = [6, 5, 4].find((k) => textW(b.text, k) <= 640 - (b.num ? 90 : 0)) ?? 4;
    const tw = textW(b.text, s), h = 8 * s + 36, badge = b.num ? h + 8 : 0;
    const w = tw + 56 + badge;
    const slide = (1 - outBack(age / 0.2)) * -900;
    const out = clamp01((t - (b.t1 - 0.1)) / 0.1);
    if (out >= 1) continue;
    const x = Math.round(CX - w / 2 + slide + out * 1100), y = 170;
    ctx.save();
    ctx.transform(1, 0, -0.22, 1, 0.22 * (y + h / 2), 0);
    plate(ctx, x, y, w, h, age < 0.07 ? C.white : C.ink, { border: 5, shadow: 9, shadowColor: C.deep, stroke: C.white });
    if (b.num) {
      ctx.fillStyle = C.dark; ctx.fillRect(x - 8, y - 8, badge, h + 16);
      ctx.fillStyle = C.yellow; ctx.fillRect(x - 3, y - 3, badge - 10, h + 6);
      text(ctx, String(b.num), x - 3 + Math.round((badge - 10 - 8 * s + s) / 2), y + 18, s, C.dark);
    }
    text(ctx, b.text, x + badge + 28, y + 18, s, age < 0.07 ? C.dark : C.white);
    ctx.restore();
  }
}

// ---- labels with leader lines ----
function labels(ctx, t, state) {
  for (const l of LABELS) {
    if (t < l.t0 || t >= l.t1) continue;
    const a = state.anchors?.[l.anchor];
    if (!a || !a[2]) continue;
    const age = t - l.t0, col = C[l.tab];
    const s = 3, w = textW(l.text, s) + 44, h = 48;
    const [x, y] = l.at;
    const ax = Math.round(a[0]), ay = Math.round(a[1]);
    const ex = ax < x + w / 2 ? x : x + w, ey = y + h / 2;
    const u = clamp01(age / 0.12);
    const lx = ax + (ex - ax) * u, ly = ay + (ey - ay) * u;
    line(ctx, [[ax, ay], [lx, ly]], 9, C.dark);
    line(ctx, [[ax, ay], [lx, ly]], 4, col);
    if (age > 0.1) {
      const open = clamp01((age - 0.1) / 0.1), cw = Math.max(16, Math.round(w * open)), px = ex === x ? x : x + w - cw;
      plate(ctx, px, y, cw, h, age < 0.24 ? col : C.ink, { border: 4, shadow: 5, stroke: col });
      if (open >= 1) text(ctx, l.text, x + 22, y + 12, s, age < 0.24 ? C.dark : C.white);
    }
  }
}

// ---- the split screen: a divider and a name tag on each half ----
function split(ctx, t, state) {
  if (!state.split) return;
  ctx.fillStyle = C.dark; ctx.fillRect(532, 0, 16, H);
  ctx.fillStyle = C.dim; ctx.fillRect(537, 0, 6, H);
  for (const g of TAGS) {
    if (t < g.t0 || t >= g.t1) continue;
    const age = t - g.t0, s = g.small ? 3 : 4, w = textW(g.text, s) + 40, h = 8 * s + 28;
    const slide = Math.round((1 - outBack(age / 0.2)) * -60);
    plate(ctx, g.at[0], g.at[1] + slide, w, h, C.ink, { border: 4, shadow: 6, stroke: C[g.col] });
    text(ctx, g.text, g.at[0] + 20, g.at[1] + slide + 14, s, C[g.col]);
  }
  if (t >= INSTANT.t0 && t < INSTANT.t1) {
    // "INSTANTLY" stamped across the divider
    const age = t - INSTANT.t0, s = age < 0.034 ? 9 : age < 0.067 ? 8 : 7;
    const out = clamp01((t - (INSTANT.t1 - 0.12)) / 0.12);
    if (out < 1) {
      const w = textW(INSTANT.text, s);
      ctx.save(); ctx.translate(CX, 1040 + out * 900); ctx.rotate(-0.06);
      plate(ctx, -w / 2 - 30, -8 * s / 2 - 22, w + 60, 8 * s + 44, age < 0.05 ? C.white : C.yellow, { border: 6, shadow: 10, stroke: C.dark });
      text(ctx, INSTANT.text, -w / 2, -8 * s / 2, s, C.dark);
      ctx.restore();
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
    const x = Math.round(CX - w / 2), pop = outBack((t - f.t0) / 0.18);
    const out = clamp01((t - (f.t1 - 0.1)) / 0.1);
    const y = Math.round(1236 + (1 - pop) * 80 + out * 700);
    plate(ctx, x, y, w, h, t - f.t0 < 0.07 ? C.white : C.ink, { shadow: 8, border: 5, stroke: C.yellow });
    plate(ctx, x + pad - 4, y + h / 2 - 22, 44, 44, C.yellow, { border: 4, shadow: 0 });
    text(ctx, '!', x + pad + 8, y + h / 2 - 12, 3, C.dark);
    f.lines.forEach((ln, i) => text(ctx, ln, x + pad + 58, y + pad + i * 34, s, C.white, C.dark));
  }
}

// ---- stamped words ----
function pops(ctx, t, state) {
  for (const p of POPS) {
    const age = t - p.t;
    if (age < 0 || age >= p.dur) continue;
    if (p.dur - age < 0.1 && Math.floor(age * 30) % 2) continue;
    const a = p.anchor ? state.anchors?.[p.anchor] : null;
    if (p.anchor && !a) continue;
    const [x, y] = a ? [a[0] + p.off[0], a[1] + p.off[1]] : p.at;
    let s = p.small ? 5 : p.big ? 16 : 8;
    if (p.small) s = Math.min(s, Math.floor((470 - 20) / (p.text.length * 8)));
    if (age < 0.034) s += p.big ? 4 : 2; else if (age < 0.067) s += 1;
    const col = age < 0.034 ? C.white : C[p.style];
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(-0.07); ctx.transform(1, 0, -0.2, 1, 0, 0);
    loud(ctx, p.text, 0, 0, s, col, C.deep);
    ctx.restore();
  }
}

// ---- a pixel double arrow: vertical (V) or horizontal (H), centred on cx, cy ----
function dArrow(ctx, cx, cy, kind, size, col) {
  ctx.save(); ctx.translate(cx, cy); if (kind === 'H') ctx.rotate(Math.PI / 2);
  const k = size / 40;
  for (const [c, g] of [[C.dark, 5], [col, 0]]) {
    ctx.fillStyle = c;
    ctx.fillRect(-4 * k - g, -14 * k, 8 * k + 2 * g, 28 * k);
    ctx.beginPath(); ctx.moveTo(-12 * k - g, -12 * k + g * 0.4); ctx.lineTo(12 * k + g, -12 * k + g * 0.4); ctx.lineTo(0, -24 * k - g); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-12 * k - g, 12 * k - g * 0.4); ctx.lineTo(12 * k + g, 12 * k - g * 0.4); ctx.lineTo(0, 24 * k + g); ctx.fill();
  }
  ctx.restore();
}

// ---- chapter 3: the question, then the two lists ----
function question(ctx, t) {
  if (t < QUESTION.t0 || t >= QUESTION.t1) return;
  const age = t - QUESTION.t0, s = 6, pop = outBack(age / 0.2);
  const tw = Math.max(...QUESTION.lines.map((l) => textW(l, s))), w = tw + 70, h = QUESTION.lines.length * 66 + 50;
  const x = Math.round(CX - w / 2), y = Math.round(330 + (1 - pop) * 100);
  plate(ctx, x, y, w, h, age < 0.07 ? C.white : C.ink, { border: 6, shadow: 12, stroke: C.cool });
  QUESTION.lines.forEach((l, i) => text(ctx, l, Math.round(CX - textW(l, s) / 2), y + 30 + i * 66, s, age < 0.07 ? C.dark : C.white, C.deep));
}
function results(ctx, t) {
  if (t < RESULTS.t0 || t >= RESULTS.t1) return;
  const age = t - RESULTS.t0, n = RESULTS.earth.length;
  const x = 40, y = Math.round(330 + (1 - outBack(age / 0.2)) * 80), w = 870, h = 760;
  plate(ctx, x, y, w, h, C.ink, { border: 5, shadow: 10, stroke: C.white });
  const cols = Array.from({ length: n }, (_, i) => x + 120 + i * 96);
  const rows = [
    { name: 'EARTH', col: C.cool, y: y + 150, list: [...RESULTS.earth], start: 0.25 },
    { name: 'FAR AWAY', col: C.warm, y: y + 480, list: [...RESULTS.earth].map((c) => (c === 'V' ? 'H' : 'V')), start: 1.0 },
  ];
  const cmp = t >= RESULTS.compare;
  for (const r of rows) {
    const below = r.name !== 'EARTH';               // the far list's name sits under it, so the comparison lines run clear
    text(ctx, r.name, x + 30, below ? r.y + 66 : r.y - 108, 4, r.col);
    r.list.forEach((c, i) => { if (age >= r.start + i * 0.13) dArrow(ctx, cols[i], r.y, c, 66, r.col); });
    // "looks random" tag, until the two are compared
    const tagAt = r.start + n * 0.13 + 0.2;
    if (age >= tagAt && !cmp) {
      const tw = textW('LOOKS RANDOM', 3) + 32;
      const ty = below ? r.y + 58 : r.y - 118;
      plate(ctx, x + w - tw - 26, ty, tw, 46, C.dim, { border: 3, shadow: 4 });
      text(ctx, 'LOOKS RANDOM', x + w - tw - 10, ty + 12, 3, C.white);
    }
  }
  if (cmp) {
    // compared: a green link between every pair, and the verdict
    const ca = t - RESULTS.compare;
    cols.forEach((cx, i) => {
      if (ca < i * 0.06) return;
      ctx.fillStyle = C.dark; ctx.fillRect(cx - 7, rows[0].y + 60, 14, rows[1].y - rows[0].y - 120);
      ctx.fillStyle = C.green; ctx.fillRect(cx - 3, rows[0].y + 62, 6, rows[1].y - rows[0].y - 124);
    });
    if (ca > 0.5) {
      const s = 4, tw = textW('ALWAYS OPPOSITE', s) + 40, ty = Math.round((rows[0].y + rows[1].y) / 2 - 22);
      plate(ctx, Math.round(CX - tw / 2), ty, tw, 8 * s + 28, ca < 0.57 ? C.white : C.green, { border: 5, shadow: 8, stroke: C.dark });
      text(ctx, 'ALWAYS OPPOSITE', Math.round(CX - tw / 2) + 20, ty + 14, s, C.dark);
    }
  }
  const foot = cmp ? 'ONLY WHEN THE LISTS ARE COMPARED' : 'EACH LIST ON ITS OWN:';
  text(ctx, foot, Math.round(CX - textW(foot, 3) / 2), y + h - 70, 3, cmp ? C.green : C.grey);
}

// ---- the tracker along the bottom ----
function chain(ctx, t) {
  if (t < T.ch1) return;
  const up = (1 - outBack((t - T.ch1) / 0.25)) * 300 + clamp01((t - CHAIN_OUT) / 0.15) * 700;
  if (t > CHAIN_OUT + 0.15) return;
  const y0 = 1400 + up, x0 = 140, gap = 224;
  plate(ctx, 40, y0, 900, 132, C.ink, { stroke: C.dim, shadow: 7, border: 4 });
  for (let i = 0; i < CHAIN.length; i++) {
    const n = CHAIN[i], x = x0 + i * gap, yc = y0 + 84, no = n.state === 'no';
    if (i < CHAIN.length - 1) {
      ctx.fillStyle = C.panel; ctx.fillRect(x + 26, yc - 5, gap - 52, 10);
      if (t >= CHAIN[i + 1].t) { ctx.fillStyle = CHAIN[i + 1].state === 'no' ? C.orange : C.green; ctx.fillRect(x + 26, yc - 5, gap - 52, 10); }
    }
    const lit = t >= n.t, age = t - n.t, r = lit && age < 0.12 ? 30 : 24;
    ctx.fillStyle = C.dark; ctx.fillRect(x - r - 4, yc - r - 4, 2 * r + 8, 2 * r + 8);
    ctx.fillStyle = lit ? (age < 0.12 ? C.white : no ? C.orange : C.green) : C.panel; ctx.fillRect(x - r, yc - r, 2 * r, 2 * r);
    if (lit) {
      ctx.strokeStyle = C.dark; ctx.lineWidth = 8; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; ctx.beginPath();
      if (no) { ctx.moveTo(x - 12, yc - 12); ctx.lineTo(x + 12, yc + 12); ctx.moveTo(x + 12, yc - 12); ctx.lineTo(x - 12, yc + 12); } else { ctx.moveTo(x - 14, yc); ctx.lineTo(x - 4, yc + 10); ctx.lineTo(x + 14, yc - 10); }
      ctx.stroke();
    }
    const s = textW(n.name, 3) <= 200 ? 3 : 2;
    text(ctx, n.name, x - Math.round(textW(n.name, s) / 2), y0 + 16 + (3 - s) * 4, s, lit ? C.white : C.dim);
  }
}

// ---- the comment prompt with a drawn arrow pointing down at the comments (ends above ~71% height) ----
function prompt(ctx, t) {
  if (t < PROMPT.t0 || t >= PROMPT.t1) return;
  const age = t - PROMPT.t0, s = 6, pop = outBack(age / 0.2);
  const tw = Math.max(...PROMPT.lines.map((l) => textW(l, s))), w = tw + 70, h = PROMPT.lines.length * 70 + 46;
  const x = Math.round(CX - w / 2), y = Math.round(880 + (1 - pop) * 120);
  plate(ctx, x, y, w, h, age < 0.07 ? C.white : C.yellow, { border: 6, shadow: 12, stroke: C.dark });
  PROMPT.lines.forEach((l, i) => text(ctx, l, Math.round(CX - textW(l, s) / 2), y + 28 + i * 70, s, C.dark));
  const bob = Math.round(Math.abs(Math.sin(age * Math.PI * 2 / 1.0417)) * 16 / 4) * 4, ax = CX, ay = y + h + 22 + bob;
  for (const [col, g] of [[C.dark, 8], [C.yellow, 0]]) {
    ctx.fillStyle = col;
    ctx.fillRect(ax - 14 - g, ay - g, 28 + 2 * g, 60 + g);
    ctx.beginPath(); ctx.moveTo(ax - 50 - g * 1.6, ay + 50 - g * 0.6); ctx.lineTo(ax + 50 + g * 1.6, ay + 50 - g * 0.6); ctx.lineTo(ax, ay + 100 + g); ctx.closePath(); ctx.fill();
  }
}

// ---- the birth flash: short rays shooting out from the burst for the first third of a second ----
// (drawn small and centred on the burst: not a full-screen flash)
function rays(ctx, t, state) {
  const a = state.anchors?.burst;
  if (!a || t > 0.4) return;
  const k = 1 - t / 0.4, n = 14;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + hash(i, 3) * 0.35;
    const r0 = 60 + 260 * (1 - k) + 40 * hash(i, 5), len = (90 + 160 * hash(i, 7)) * k;
    const wid = 0.035 + 0.03 * hash(i, 9);
    ctx.fillStyle = [C.white, C.cool, C.white, C.warm][i % 4];
    ctx.beginPath();
    ctx.moveTo(a[0] + Math.cos(ang - wid) * r0, a[1] + Math.sin(ang - wid) * r0);
    ctx.lineTo(a[0] + Math.cos(ang + wid) * r0, a[1] + Math.sin(ang + wid) * r0);
    ctx.lineTo(a[0] + Math.cos(ang) * (r0 + len), a[1] + Math.sin(ang) * (r0 + len));
    ctx.fill();
  }
}

export function sheetCaption(ctx, caption) {
  const s = textW(caption, 3) <= 900 ? 3 : 2, w = textW(caption, s) + 48;
  plate(ctx, Math.round((W - w) / 2), 1700, w, 8 * s + 40, C.ink, { border: 4, shadow: 8, stroke: C.yellow });
  text(ctx, caption, Math.round((W - w) / 2) + 24, 1720, s, C.white);
  text(ctx, 'MODEL SHEET', 40, 60, 2, '#6a7080');
}

export function drawHud(ctx, t, state, opts = {}) {
  ctx.imageSmoothingEnabled = false;
  impact(ctx, t);
  rays(ctx, t, state);
  split(ctx, t, state);
  labels(ctx, t, state);
  chain(ctx, t);
  results(ctx, t);
  question(ctx, t);
  facts(ctx, t);
  pops(ctx, t, state);
  prompt(ctx, t);
  stack(ctx, t, TITLE);
  if (t >= T.end) stack(ctx, t, ENDING, 300);
  banner(ctx, t);
  if (opts.watermark) text(ctx, opts.watermark, W - 30 - textW(opts.watermark, 2), 60, 2, '#6a7080');
}
