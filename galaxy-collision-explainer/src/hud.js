// Everything drawn on top of the 3D picture at full size (1080x1920): title and hook line, chapter
// banners, counters, stamped words, the tracker and the comment prompt.
// Words stay out of the right ~12% (Instagram's buttons) and the bottom ~18% (the caption).
import { W, H, T, TITLE, BANNERS, CHAIN, CHAIN_OUT, HITS, PROMPT, LABELS, FACTS, POPS, SPEED, RULER, FFWD, GAP, SKYTAG, YEARS } from './timeline.js';
import { C, clamp01, outBack, hash, text, textW, loud, plate, line } from './pixfont.js';
export const CX = 495;              // the middle of the safe area (0 .. 950)

// ---- hits: a soft flash on the biggest moments (never more than 3 a second) ----
function impact(ctx, t) {
  for (const [ht, s] of HITS) {
    const age = t - ht;
    if (age < 0 || age > 0.1) continue;
    if (s >= 0.8) { ctx.fillStyle = `rgba(244,241,230,${(0.32 * s * (1 - age / 0.1)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
  }
}

// ---- title + the big yellow hook plate ----
function title(ctx, t) {
  if (t > TITLE.out + 0.25) return;
  const lift = t > TITLE.out ? -1100 * (((t - TITLE.out) / 0.25) ** 2) : 0;
  let y = 170 + lift;
  for (const ln of TITLE.lines) {
    const base = Math.min(ln.kind === 'plate' ? 13 : 9, Math.floor(860 / (ln.text.length * 8)));
    const hgt = ln.kind === 'plate' ? 8 * base + 84 : ln.kind === 'hook' ? 130 : base * 8 + 26;
    const age = t - ln.t;
    if (age >= 0) {
      const s = Math.min(base + (age < 0.034 ? 3 : age < 0.067 ? 1 : 0), Math.floor(1000 / (ln.text.length * 8)));
      const w = textW(ln.text, s), x = Math.round(CX - w / 2), dy = Math.round((base - s) * 4);
      const first = age < 0.034;
      if (ln.kind === 'plate') {
        ctx.save(); ctx.translate(CX, y + 60); ctx.rotate(-0.03); ctx.translate(-CX, -(y + 60));
        plate(ctx, x - 34, y + dy + 6, w + 68, 8 * s + 48, first ? C.white : C.red, { border: 6, shadow: 12, shadowColor: C.dark });
        text(ctx, ln.text, x, y + dy + 30, s, first ? C.dark : C.white, first ? null : C.redDark);
        ctx.restore();
      } else if (ln.kind === 'hook') {
        const drop = (1 - outBack(age / 0.18)) * -120, hs = Math.min(5, Math.floor(820 / (ln.text.length * 8)));
        const hw = textW(ln.text, hs), hx = Math.round(CX - hw / 2), hy = Math.round(y + 8 + drop);
        ctx.save(); ctx.translate(CX, hy + 40); ctx.rotate(0.025); ctx.translate(-CX, -(hy + 40));
        plate(ctx, hx - 28, hy, hw + 56, 8 * hs + 40, age < 0.05 ? C.white : C.yellow, { border: 6, shadow: 10, stroke: C.dark });
        text(ctx, ln.text, hx, hy + 20, hs, C.dark);
        ctx.restore();
      } else loud(ctx, ln.text, x, y + dy + 6, s, first ? C.yellow : C.white, C.blueDark);
    }
    y += hgt;
  }
}

// ---- chapter banner: a slanted dark strip with a number, sliding in from the left ----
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
    const x = Math.round(CX - w / 2 + slide + out * 1100), y = 190;
    ctx.save();
    ctx.transform(1, 0, -0.22, 1, 0.22 * (y + h / 2), 0);
    plate(ctx, x, y, w, h, age < 0.07 ? C.white : C.ink, { border: 5, shadow: 9, shadowColor: C.blue, stroke: C.white });
    if (b.num) {
      ctx.fillStyle = C.dark; ctx.fillRect(x - 8, y - 8, badge, h + 16);
      ctx.fillStyle = C.blue; ctx.fillRect(x - 3, y - 3, badge - 10, h + 6);
      text(ctx, String(b.num), x - 3 + Math.round((badge - 10 - 8 * s + s) / 2), y + 18, s, C.white, C.dark);
    }
    text(ctx, b.text, x + badge + 28, y + 18, s, age < 0.07 ? C.dark : C.white);
    ctx.restore();
  }
}

// ---- the tracker along the bottom ----
function chain(ctx, t) {
  if (t < T.ch1) return;
  const up = (1 - outBack((t - T.ch1) / 0.25)) * 300 + clamp01((t - CHAIN_OUT) / 0.15) * 700;
  if (t > CHAIN_OUT + 0.15) return;
  const y0 = 1400 + up, x0 = 150, gap = 216;
  plate(ctx, 40, y0, 900, 132, C.ink, { stroke: C.dim, shadow: 7, border: 4 });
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
    if (lit) { ctx.strokeStyle = C.dark; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(x - 14, yc); ctx.lineTo(x - 4, yc + 10); ctx.lineTo(x + 14, yc - 10); ctx.stroke(); }
    text(ctx, n.name, x - Math.round(textW(n.name, 3) / 2), y0 + 16, 3, lit ? C.white : C.dim);
  }
}

// ---- the comment prompt with a drawn arrow pointing down at the comments ----
function prompt(ctx, t) {
  if (t < PROMPT.t0 || t >= PROMPT.t1) return;
  const age = t - PROMPT.t0, s = 6, pop = outBack(age / 0.2);
  const tw = Math.max(...PROMPT.lines.map((l) => textW(l, s))), w = tw + 80, h = PROMPT.lines.length * 66 + 50;
  const x = Math.round(CX - w / 2), y = Math.round(1000 + (1 - pop) * 120);
  plate(ctx, x, y, w, h, age < 0.07 ? C.white : C.blue, { border: 6, shadow: 12, stroke: C.white });
  PROMPT.lines.forEach((l, i) => text(ctx, l, Math.round(CX - textW(l, s) / 2), y + 30 + i * 66, s, age < 0.07 ? C.dark : C.white, C.blueDark));
  const bob = Math.round(Math.abs(Math.sin(age * Math.PI * 1.6)) * 16 / 4) * 4, ax = CX, ay = y + h + 24 + bob;
  for (const [col, g] of [[C.dark, 8], [C.yellow, 0]]) {
    ctx.fillStyle = col;
    ctx.fillRect(ax - 14 - g, ay - g, 28 + 2 * g, 70 + g);
    ctx.beginPath(); ctx.moveTo(ax - 50 - g * 1.6, ay + 60 - g * 0.6); ctx.lineTo(ax + 50 + g * 1.6, ay + 60 - g * 0.6); ctx.lineTo(ax, ay + 116 + g); ctx.closePath(); ctx.fill();
  }
}


// ---- labels with leader lines; some lock a target bracket onto the thing ----
function labels(ctx, t, state) {
  for (const l of LABELS) {
    if (t < l.t0 || t >= l.t1) continue;
    const a = state.anchors[l.anchor];
    if (!a || !a[2]) continue;
    const age = t - l.t0, col = C[l.tab];
    const s = 4, w = textW(l.text, s) + 44, h = 56;
    const [x, y] = l.at;
    const ax = Math.round(a[0]), ay = Math.round(a[1]);
    const ex = ax < x + w / 2 ? x : x + w, ey = y + h / 2;
    const u = clamp01(age / 0.12);
    // the leader line starts at the edge of the bracket, not in the middle of the thing
    const r = l.bracket ?? 0, dx = ex - ax, dy = ey - ay, dl = Math.hypot(dx, dy) || 1;
    const sx = ax + (dx / dl) * r * 1.2, sy = ay + (dy / dl) * r * 1.2;
    const lx = sx + (ex - sx) * u, ly = sy + (ey - sy) * u;
    line(ctx, [[sx, sy], [lx, ly]], 9, C.dark);
    line(ctx, [[sx, sy], [lx, ly]], 4, col);
    if (l.bracket) {
      const rr = Math.round(l.bracket * (1 + 1.2 * clamp01(1 - age / 0.18)) / 4) * 4, k = Math.max(12, Math.round(rr * 0.45)), th = 8;
      for (const [qx, qy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cx = ax + qx * rr, cy = ay + qy * rr;
        ctx.fillStyle = C.dark; ctx.fillRect(Math.min(cx, cx - qx * k) - 3, cy - th / 2 - 3, k + 6, th + 6); ctx.fillRect(cx - th / 2 - 3, Math.min(cy, cy - qy * k) - 3, th + 6, k + 6);
        ctx.fillStyle = age < 0.25 && Math.floor(age * 20) % 2 ? C.white : col; ctx.fillRect(Math.min(cx, cx - qx * k), cy - th / 2, k, th); ctx.fillRect(cx - th / 2, Math.min(cy, cy - qy * k), th, k);
      }
    } else {
      ctx.fillStyle = C.dark; ctx.fillRect(ax - 10, ay - 10, 20, 20);
      ctx.fillStyle = col; ctx.fillRect(ax - 6, ay - 6, 12, 12);
    }
    if (age > 0.1) {
      const open = clamp01((age - 0.1) / 0.1), cw = Math.max(16, Math.round(w * open)), px = ex === x ? x : x + w - cw;
      plate(ctx, px, y, cw, h, age < 0.24 ? col : C.ink, { border: 4, shadow: 5, stroke: col });
      if (open >= 1) text(ctx, l.text, x + 22, y + 12, s, age < 0.24 ? C.dark : C.white, C.dark);
    }
  }
}

// ---- fact box (above the tracker) ----
function facts(ctx, t) {
  for (const f of FACTS) {
    if (t < f.t0 || t >= f.t1) continue;
    const pad = 22, s = Math.max(...f.lines.map((ln) => textW(ln, 4))) + pad * 2 + 62 <= 900 ? 4 : 3, lh = 8 * s + 12;
    const tw = Math.max(...f.lines.map((ln) => textW(ln, s)));
    const w = tw + pad * 2 + 62, h = f.lines.length * lh + pad * 2 - 10;
    const x = Math.round(CX - w / 2), pop = outBack((t - f.t0) / 0.18), out = clamp01((t - (f.t1 - 0.1)) / 0.1);
    const y = Math.round(1540 - h + (1 - pop) * 80 + out * 700);      // just above the caption area (no tracker in this video)
    plate(ctx, x, y, w, h, t - f.t0 < 0.07 ? C.white : C.ink, { shadow: 8, border: 5, stroke: C.yellow });
    plate(ctx, x + pad - 4, y + h / 2 - 22, 44, 44, C.yellow, { border: 4, shadow: 0 });
    text(ctx, '!', x + pad + 10, y + h / 2 - 12, 3, C.dark);
    f.lines.forEach((ln, i) => text(ctx, ln, x + pad + 58, y + pad + i * lh, s, C.white, C.dark));
  }
}

// ---- stamped words ----
function pops(ctx, t) {
  for (const p of POPS) {
    const age = t - p.t;
    if (age < 0 || age >= p.dur) continue;
    if (p.dur - age < 0.1 && Math.floor(age * 30) % 2) continue;
    const [x, y] = p.at;
    const fit = (list) => list.find((k) => x + textW(p.text, k) <= 930) ?? list[list.length - 1];
    let s = p.big ? fit([13, 12, 11, 10, 9, 8]) : fit([8, 7, 6, 5, 4]);
    if (age < 0.034) s += p.big ? 4 : 2; else if (age < 0.067) s += 1;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(-0.07); ctx.transform(1, 0, -0.2, 1, 0, 0);
    loud(ctx, p.text, 0, 0, s, age < 0.034 ? C.white : C[p.style], p.style === 'red' ? C.redDark : C.blueDark);
    ctx.restore();
  }
}

/** a small dark panel that slides in from the left */
function panel(ctx, t, t0, w, h, y = 300) {
  const slide = Math.round((1 - outBack((t - t0) / 0.2)) * -560);
  const x = 30 + slide;
  plate(ctx, x, y, w, h, C.ink, { border: 4, shadow: 6, stroke: C.white });
  return x;
}
const commas = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// ---- 1: Andromeda's speed towards us ----
function speed(ctx, t) {
  if (t < SPEED.t0 || t >= SPEED.t1) return;
  const x = panel(ctx, t, SPEED.t0, 640, 160);
  text(ctx, 'COMING AT US AT', x + 22, 320, 4, C.white, C.dark);
  const u = clamp01((t - SPEED.go) / (SPEED.full - SPEED.go)), v = 400000 * (1 - (1 - u) ** 3);
  const str = commas(Math.round(v / 1000) * 1000) + ' KM/H';
  text(ctx, str, x + 22, 380, 6, u >= 1 ? C.yellow : C.white, C.dark);
}

// ---- 1: the dotted ruler between the two galaxies ----
function ruler(ctx, t, state) {
  if (t < RULER.t0 || t >= RULER.t1) return;
  const a = state.anchors.mw, b = state.anchors.m31;
  if (!a || !b) return;
  const age = t - RULER.t0, u = clamp01(age / 0.5);
  const x = 250, y0 = Math.round(b[1] + 70), y1 = Math.round(a[1] - 60), yu = Math.round(y0 + (y1 - y0) * u);
  // end caps and a dashed line, off to the left of the galaxies
  for (const [col, wd, g] of [[C.dark, 22, 4], [C.yellow, 12, 0]]) {
    ctx.fillStyle = col;
    for (let y = y0; y < yu; y += 40) ctx.fillRect(x - wd / 2, y - g, wd, Math.min(24, yu - y) + 2 * g);
    ctx.fillRect(x - 44 - g, y0 - wd / 2, 88 + 2 * g, wd);
    if (u >= 1) ctx.fillRect(x - 44 - g, y1 - wd / 2, 88 + 2 * g, wd);
  }
  if (age > 0.45) {
    const lines = ['2.5 MILLION', 'LIGHT-YEARS'], s = 4, ym = Math.round((y0 + y1) / 2) - 58;
    const w = Math.max(...lines.map((l) => textW(l, s))) + 44;
    plate(ctx, x - w / 2, ym, w, 116, age < 0.55 ? C.white : C.ink, { border: 5, shadow: 8, stroke: C.yellow });
    lines.forEach((l, i) => text(ctx, l, x - textW(l, s) / 2, ym + 20 + i * 44, s, age < 0.55 ? C.dark : C.yellow, age < 0.55 ? null : C.dark));
  }
}

// ---- 1: the wide shot: a soft glow round both galaxies, far-off galaxies and arrows showing Andromeda coming ----
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
function dotGlow(ctx, cx, cy, rx, ry, rot, col, amt) {
  const c = Math.cos(rot), sn = Math.sin(rot), R = Math.max(rx, ry);
  ctx.fillStyle = col;
  for (let y = Math.floor((cy - R) / 4) * 4; y < cy + R; y += 4) {
    for (let x = Math.floor((cx - R) / 4) * 4; x < cx + R; x += 4) {
      const dx = x + 2 - cx, dy = y + 2 - cy, u = (dx * c + dy * sn) / rx, v = (-dx * sn + dy * c) / ry, d = Math.hypot(u, v);
      if (d < 1 && amt * (1 - d) ** 2 > BAYER[((y / 4) & 3) * 4 + ((x / 4) & 3)]) ctx.fillRect(x, y, 4, 4);
    }
  }
}
const FAR_GALAXIES = [[640, 770, 26, 0.5, '#c9b48a'], [905, 1120, 18, -0.9, '#9fb3d9'], [130, 1380, 22, 0.2, '#b9a6c9'], [390, 1520, 16, 1.1, '#c9b48a'], [850, 1660, 24, -0.3, '#9fb3d9'], [760, 960, 12, 0.9, '#b0b8c8']];
function wide(ctx, t, state) {
  if (t < T.wide - 0.6 || t >= RULER.t1) return;
  const a = state.anchors.mw, b = state.anchors.m31;
  if (!a || !b) return;
  const f = clamp01((t - (T.wide - 0.6)) / 0.5);
  for (const [x, y, r, rot, col] of FAR_GALAXIES) { dotGlow(ctx, x, y, r * 2, r * 0.8, rot, col, 0.85 * f); ctx.fillStyle = '#fff5dc'; if (f > 0.5) ctx.fillRect(x - 4, y - 4, 8, 8); }
  dotGlow(ctx, b[0], b[1], 190, 150, -0.35, '#f2dca0', 0.75 * f);
  dotGlow(ctx, a[0], a[1], 175, 175, 0, '#9cc0ff', 0.75 * f);
  // chevrons sliding from Andromeda towards the Milky Way
  const x = Math.round((a[0] + b[0]) / 2 / 4) * 4, y0 = b[1] + 110, y1 = a[1] - 110;
  for (let y = y0 + ((t * 90) % 70); y < y1; y += 70) {
    const k = Math.min(1, (y - y0) / 60, (y1 - y) / 60) * f, yy = Math.round(y / 4) * 4;
    if (k <= 0.15) continue;
    for (const [col, g] of [[C.dark, 4], [k > 0.6 ? C.yellow : C.orange, 0]]) {
      ctx.fillStyle = col;
      for (let i = -5; i <= 5; i++) ctx.fillRect(x + i * 4 - 2 - g, yy - Math.abs(i) * 4 - g, 8 + 2 * g, 8 + 2 * g);
    }
  }
}

// ---- 2: FAST FORWARD, with the years hidden ----
function ffwd(ctx, t) {
  if (t < FFWD.t0 || t >= FFWD.t1) return;
  const x = panel(ctx, t, FFWD.t0, 600, 128);
  // two play arrows that blink
  ctx.fillStyle = Math.floor(t * 4) % 2 ? C.cyan : C.white;
  for (const k of [0, 1]) { ctx.beginPath(); ctx.moveTo(x + 22 + k * 26, 318); ctx.lineTo(x + 46 + k * 26, 336); ctx.lineTo(x + 22 + k * 26, 354); ctx.fill(); }
  text(ctx, 'FAST FORWARD', x + 96, 322, 4, C.white, C.dark);
  text(ctx, '??? YEARS', x + 22, 374, 4, Math.floor(t * 6) % 2 ? C.yellow : C.orange, C.dark);
  text(ctx, 'SIMULATION', x + 340, 380, 3, C.grey);
}

// ---- 2: the gap between two stars (drawn much closer than they really are) ----
function gap(ctx, t) {
  if (t < GAP.t0 || t >= GAP.t1) return;
  const x = panel(ctx, t, GAP.t0, 820, 236);
  text(ctx, 'GAP BETWEEN TWO STARS', x + 22, 320, 4, C.white, C.dark);
  const u = clamp01((t - GAP.t0 - 0.15) / 0.9), v = 40e12 * (1 - (1 - u) ** 3);
  text(ctx, commas(v), x + 22, 370, 5, u >= 1 ? C.green : C.white, C.dark);
  text(ctx, 'KM (ABOUT 4 LIGHT-YEARS)', x + 22, 432, 4, C.cyan, C.dark);
  text(ctx, 'NOT TO SCALE', x + 22, 482, 3, C.grey);
}

// ---- 3: which night sky this is ----
function skyTag(ctx, t) {
  const g = SKYTAG.find((k) => t >= k.t0 && t < k.t1);
  if (!g) return;
  const age = t - g.t0, s = 4, w = textW(g.text, s) + 56, x = Math.round(CX - w / 2), y = 330;
  const shown = g.text;
  plate(ctx, x, y + Math.round((1 - outBack(age / 0.18)) * -60), w, 8 * s + 36, age < 0.07 ? C.white : C.ink, { border: 4, shadow: 6, stroke: g.text === 'TODAY' ? C.cyan : C.yellow });
  text(ctx, shown, x + 28, y + 18 + Math.round((1 - outBack(age / 0.18)) * -60), s, age < 0.07 ? C.dark : C.white);
}

// ---- the reveal: WHEN? the year counter spins up, then the answer, then the twist ----
function years(ctx, t) {
  if (t < YEARS.t0 || t >= YEARS.t1) return;
  const age = t - YEARS.t0, pop = outBack(age / 0.2);
  const y = Math.round(420 + (1 - pop) * 100);
  // WHEN?
  loud(ctx, 'WHEN?', CX - textW('WHEN?', 10) / 2, y - 140, 10, C.white, C.blueDark);
  // the counter: digits spin, slow down, and stop on 4,500,000,000
  const u = clamp01((t - YEARS.t0) / (YEARS.spin - YEARS.t0)), v = 4.5e9 * (1 - (1 - u) ** 4);
  let str = commas(v);
  if (u < 1) str = str.replace(/\d/g, (d, i) => (i > 2 && hash(i, Math.floor(t * 30)) > 0.4 ? String(Math.floor(hash(i + 7, Math.floor(t * 30)) * 10)) : d));
  const s = 7, w = textW('4,500,000,000', s) + 60;
  plate(ctx, CX - w / 2, y, w, 8 * s + 50, C.ink, { border: 5, shadow: 10, stroke: u >= 1 ? C.yellow : C.white });
  text(ctx, str, CX - textW(str, s) / 2, y + 25, s, u >= 1 ? C.yellow : C.white, C.dark);
  text(ctx, 'YEARS', CX - textW('YEARS', 5) / 2, y + 8 * s + 66, 5, C.white, C.dark);
  // the answer
  if (t >= T.answer) {
    const a = t - T.answer, lines = ['IN ABOUT', '4.5 BILLION YEARS'], hs = 5;
    const ww = Math.max(...lines.map((l) => textW(l, hs))) + 60, yy = y + 8 * s + 130 + Math.round((1 - outBack(a / 0.18)) * -80);
    ctx.save(); ctx.translate(CX, yy + 50); ctx.rotate(-0.02); ctx.translate(-CX, -(yy + 50));
    plate(ctx, CX - ww / 2, yy, ww, 2 * 8 * hs + 70, a < 0.06 ? C.white : C.yellow, { border: 6, shadow: 10, stroke: C.dark });
    lines.forEach((l, i) => text(ctx, l, CX - textW(l, hs) / 2, yy + 26 + i * (8 * hs + 18), hs, C.dark));
    ctx.restore();
  }
  // the twist: a red stamp
  if (t >= T.never) {
    // 6 is the biggest size whose rotated plate stays inside 0..950 (no punch-in size, the white frame is the hit)
    const a = t - T.never, st = '...OR MAYBE NEVER', ss = 6;
    const sw = textW(st, ss) + 60, sy = y + 8 * s + 360 + Math.round((1 - outBack(a / 0.15)) * 40);
    ctx.save(); ctx.translate(CX, sy + 50); ctx.rotate(-0.08); ctx.translate(-CX, -(sy + 50));
    plate(ctx, CX - sw / 2, sy, sw, 8 * ss + 50, a < 0.06 ? C.white : C.red, { border: 8, shadow: 12, stroke: C.white });
    text(ctx, st, CX - textW(st, ss) / 2, sy + 25, ss, a < 0.06 ? C.dark : C.white, C.redDark);
    ctx.restore();
  }
}

export function drawHud(ctx, t, state, opts = {}) {
  ctx.imageSmoothingEnabled = false;
  impact(ctx, t);
  wide(ctx, t, state);
  ruler(ctx, t, state);
  labels(ctx, t, state);
  // (the chapter tracker along the bottom is left out of this video, as an experiment: chain(ctx, t))
  speed(ctx, t);
  ffwd(ctx, t);
  gap(ctx, t);
  skyTag(ctx, t);
  facts(ctx, t);
  years(ctx, t);
  pops(ctx, t);
  prompt(ctx, t);
  title(ctx, t);
  banner(ctx, t);
  if (opts.watermark) text(ctx, opts.watermark, W - 30 - textW(opts.watermark, 2), 60, 2, '#6a7080');
}
export { hash };
