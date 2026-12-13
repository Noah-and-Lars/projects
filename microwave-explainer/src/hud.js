// Everything drawn on top of the 3D picture at full size (1080x1920):
// top bar (speed, speed meter, food temperature), title, chapter banners, labels,
// fact boxes, stamped words and the tracker along the bottom.
import { W, H, T, TITLE, BANNERS, LABELS, FACTS, POPS, CHAIN, CHAIN_OUT, HITS, COUNTER_LABEL, HOT, speedTag, speedAt, tempAt } from './timeline.js';
import { C, clamp01, outBack, hash, text, textW, loud, plate, line } from './pixfont.js';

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
    if (s >= 0.8 && age < 0.1) { ctx.fillStyle = `rgba(244,241,230,${(0.38 * s * (1 - age / 0.1)).toFixed(3)})`; ctx.fillRect(0, 0, W, H); }
    if (s >= 0.6 && age < 0.24) {
      const cx = 540, cy = 1000, n = 18;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + hash(ht, i) * 0.3;
        const r1 = 1150, len = (160 + 380 * hash(i, ht)) * s * (1 - age / 0.24);
        const wid = 0.01 + 0.016 * hash(ht + 1, i);
        ctx.fillStyle = [C.white, C.pink, C.white, C.cyan][i % 4];
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a - wid) * r1, cy + Math.sin(a - wid) * r1 * 1.4);
        ctx.lineTo(cx + Math.cos(a + wid) * r1, cy + Math.sin(a + wid) * r1 * 1.4);
        ctx.lineTo(cx + Math.cos(a) * (r1 - len), cy + Math.sin(a) * (r1 - len) * 1.4);
        ctx.fill();
      }
    }
  }
}

// ---- title ----
function title(ctx, t) {
  if (t > TITLE.out + 0.25) return;
  const lift = t > TITLE.out ? -1100 * (((t - TITLE.out) / 0.25) ** 2) : 0;
  let y = 200 + lift;
  for (const ln of TITLE.lines) {
    const base = ln.kind === 'plate' ? 13 : ln.kind === 'sub' ? 3 : 10;
    const hgt = ln.kind === 'plate' ? 176 : ln.kind === 'sub' ? 60 : 104;
    const age = t - ln.t;
    if (age >= 0) {
      const s = base + (ln.kind === 'sub' ? 0 : age < 0.034 ? 3 : age < 0.067 ? 1 : 0);      // slams in big, then settles
      const w = textW(ln.text, s), x = Math.round((W - w) / 2), dy = Math.round((base - s) * 4);
      const first = age < 0.034;
      if (ln.kind === 'plate') {
        ctx.save(); ctx.translate(W / 2, y + 70); ctx.rotate(-0.03); ctx.translate(-W / 2, -(y + 70));
        plate(ctx, x - 30, y + dy + 6, w + 60, 8 * s + 44, first ? C.white : C.pink, { border: 6, shadow: 12, shadowColor: C.dark });
        text(ctx, ln.text, x, y + dy + 28, s, first ? C.dark : C.white, first ? null : C.pinkDark);
        ctx.restore();
      } else if (ln.kind === 'sub') {
        const drop = (1 - outBack(age / 0.16)) * 50;
        plate(ctx, x - 18, y + drop, w + 36, 8 * s + 24, C.ink, { shadow: 5, stroke: C.cyan });
        text(ctx, ln.text, x, y + drop + 12, s, C.cyan);
      } else loud(ctx, ln.text, x, y + dy + 6, s, first ? C.pink : C.white, C.pinkDark);
    }
    y += hgt;
  }
}

// ---- chapter banner: a slanted dark strip with a red number, slamming in from the left ----
function banner(ctx, t) {
  for (const b of BANNERS) {
    if (t < b.t0 || t >= b.t1) continue;
    const age = t - b.t0;
    const s = [6, 5, 4].find((k) => textW(b.text, k) <= 800 - (b.num ? 90 : 0)) ?? 4;
    const tw = textW(b.text, s), h = 8 * s + 36, badge = b.num ? h + 8 : 0;
    const w = tw + 56 + badge;
    const slide = (1 - outBack(age / 0.2)) * -900;
    const out = clamp01((t - (b.t1 - 0.1)) / 0.1);
    if (out >= 1) continue;
    const x = Math.round((W - w) / 2 + slide + out * 1100), y = 190;
    ctx.save();
    ctx.transform(1, 0, -0.22, 1, 0.22 * (y + h / 2), 0);
    plate(ctx, x, y, w, h, age < 0.07 ? C.white : C.ink, { border: 5, shadow: 9, shadowColor: C.pink, stroke: C.white });
    if (b.num) {
      ctx.fillStyle = C.dark; ctx.fillRect(x - 8, y - 8, badge, h + 16);
      ctx.fillStyle = C.pink; ctx.fillRect(x - 3, y - 3, badge - 10, h + 6);
      text(ctx, String(b.num), x - 3 + Math.round((badge - 10 - 8 * s + s) / 2), y + 18, s, C.white, C.dark);
    }
    text(ctx, b.text, x + badge + 28, y + 18, s, age < 0.07 ? C.dark : C.white);
    ctx.restore();
  }
}

// ---- labels with leader lines; some lock a target bracket onto the thing ----
function labels(ctx, t, state) {
  for (const l of LABELS) {
    if (t < l.t0 || t >= l.t1) continue;
    const a = state.anchors[l.anchor];
    if (!a || !a[2]) continue;
    const age = t - l.t0;
    const col = C[l.tab];
    const s = 3, w = textW(l.text, s) + 44, h = 48;
    const [x, y] = l.at;
    const ax = Math.round(a[0]), ay = Math.round(a[1]);
    const ex = ax < x + w / 2 ? x : x + w, ey = y + h / 2;
    const u = clamp01(age / 0.12);
    const lx = ax + (ex - ax) * u, ly = ay + (ey - ay) * u;
    line(ctx, [[ax, ay], [lx, ly]], 9, C.dark);
    line(ctx, [[ax, ay], [lx, ly]], 4, col);
    if (l.bracket) {
      // target bracket: starts wide, snaps shut round the target
      const r = Math.round(l.bracket * (1 + 1.2 * clamp01(1 - age / 0.18)) / 4) * 4, k = Math.round(r * 0.5), th = 8;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const cx = ax + sx * r, cy = ay + sy * r;
        ctx.fillStyle = C.dark; ctx.fillRect(Math.min(cx, cx - sx * k) - 3, cy - th / 2 - 3, k + 6, th + 6); ctx.fillRect(cx - th / 2 - 3, Math.min(cy, cy - sy * k) - 3, th + 6, k + 6);
        ctx.fillStyle = age < 0.25 && Math.floor(age * 20) % 2 ? C.white : col; ctx.fillRect(Math.min(cx, cx - sx * k), cy - th / 2, k, th); ctx.fillRect(cx - th / 2, Math.min(cy, cy - sy * k), th, k);
      }
    } else {
      ctx.fillStyle = C.dark; ctx.fillRect(ax - 10, ay - 10, 20, 20);
      ctx.fillStyle = age < 0.3 && Math.floor(age * 20) % 2 ? C.white : col; ctx.fillRect(ax - 6, ay - 6, 12, 12);
    }
    if (age > 0.1) {
      const open = clamp01((age - 0.1) / 0.1);
      const cw = Math.max(16, Math.round(w * open));
      const px = ex === x ? x : x + w - cw;
      plate(ctx, px, y, cw, h, age < 0.24 ? col : C.ink, { border: 4, shadow: 5, stroke: col });
      if (open >= 1) text(ctx, l.text, x + 22, y + 12, s, age < 0.24 ? C.dark : C.white);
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
    const x = Math.round((W - w) / 2), pop = outBack((t - f.t0) / 0.18);
    const out = clamp01((t - (f.t1 - 0.1)) / 0.1);
    const y = Math.round(1236 + (1 - pop) * 80 + out * 700);
    plate(ctx, x, y, w, h, t - f.t0 < 0.07 ? C.white : C.ink, { shadow: 8, border: 5, stroke: C.yellow });
    plate(ctx, x + pad - 4, y + h / 2 - 22, 44, 44, C.yellow, { border: 4, shadow: 0 });
    text(ctx, '!', x + pad + 8, y + h / 2 - 12, 3, C.dark);
    f.lines.forEach((ln, i) => text(ctx, ln, x + pad + 58, y + pad + i * 34, s, C.white, C.dark));
  }
}

// ---- stamped words ----
function pops(ctx, t) {
  for (const p of POPS) {
    const age = t - p.t;
    if (age < 0 || age >= p.dur) continue;
    if (p.dur - age < 0.1 && Math.floor(age * 30) % 2) continue;      // flicker out
    const [x, y] = p.at;
    const fit = (list) => list.find((k) => x + textW(p.text, k) <= W - 50) ?? list[list.length - 1];
    let s = p.small ? 4 : p.big ? fit([13, 12, 11, 10, 9, 8]) : p.mid ? fit([8, 7, 6, 5]) : 7;
    if (age < 0.034) s += p.big ? 4 : 2; else if (age < 0.067) s += 1;
    const col = age < 0.034 ? C.white : C[p.style];
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(-0.07); ctx.transform(1, 0, -0.2, 1, 0, 0);
    loud(ctx, p.text, 0, 0, s, col, p.small ? null : p.style === 'pink' ? C.white : C.pinkDark);
    ctx.restore();
  }
}

// ---- top bar: speed tag, speed meter, food temperature ----
function topBar(ctx, t) {
  const y = 100, h = 48;
  const tag = speedTag(t), speed = speedAt(t);
  plate(ctx, 20, y, 48, h, C.pink, { shadow: 4 });
  ctx.fillStyle = C.white;
  for (const dx of [0, 14]) { ctx.beginPath(); ctx.moveTo(32 + dx, y + 12); ctx.lineTo(44 + dx, y + 24); ctx.lineTo(32 + dx, y + 36); ctx.fill(); }
  const fill = tag.mode === 'real' ? C.panel : tag.mode === 'slowing' ? C.cyan : tag.mode === 'fast' ? C.orange : C.yellow;
  plate(ctx, 64, y, 324, h, fill, { shadow: 4 });
  text(ctx, tag.text, 80, y + 12, 3, tag.mode === 'real' ? C.white : C.dark);
  // meter: 1 bar = slow motion, 4 = real speed, 6 = fast forward
  plate(ctx, 400, y, 300, h, C.ink, { shadow: 4 });
  const full = Math.round(speed <= 1 ? 1 + 3 * speed : 4 + 2 * (speed - 1));
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = C.panel; ctx.fillRect(410 + i * 47, y + 12, 39, h - 24);
    if (i >= full) continue;
    ctx.fillStyle = i < 2 ? C.cyan : i < 4 ? C.yellow : C.orange;
    ctx.fillRect(410 + i * 47, y + 12, 39, h - 24);
  }
  // the food's temperature
  const temp = tempAt(t);
  plate(ctx, 712, y, 168, h, C.panel, { shadow: 4 });
  text(ctx, COUNTER_LABEL[0], 724, y + 7, 2, C.white);
  text(ctx, COUNTER_LABEL[1], 724, y + 27, 2, C.white);
  plate(ctx, 876, y, 184, h, C.lcd, { shadow: 4 });
  const col = temp < 0 ? C.cyan : temp < 40 ? C.yellow : C.orange;
  ctx.fillStyle = col; ctx.fillRect(888, y + 19, 10, 10);
  const s = String(Math.round(temp));
  text(ctx, s, 1048 - textW(s, 3) - 3, y + 12, 3, temp >= HOT ? C.white : col);
}

// ---- the tracker along the bottom: WAVES > TRAPPED > HEAT > SPIN ----
function chain(ctx, t) {
  if (t < T.ch1) return;
  const up = (1 - outBack((t - T.ch1) / 0.25)) * 300 + clamp01((t - CHAIN_OUT) / 0.15) * 700;
  if (t > CHAIN_OUT + 0.15) return;
  const y0 = 1380 + up, x0 = 170, gap = 247;
  plate(ctx, 56, y0, 968, 132, C.ink, { stroke: C.dim, shadow: 7, border: 4 });
  for (let i = 0; i < CHAIN.length; i++) {
    const n = CHAIN[i], x = x0 + i * gap, yc = y0 + 84, no = n.state === 'no';
    if (i < CHAIN.length - 1) {
      ctx.fillStyle = C.panel; ctx.fillRect(x + 26, yc - 5, gap - 52, 10);
      if (t >= CHAIN[i + 1].t) { ctx.fillStyle = CHAIN[i + 1].state === 'no' ? C.pink : C.green; ctx.fillRect(x + 26, yc - 5, gap - 52, 10); }
    }
    const lit = t >= n.t, age = t - n.t;
    const r = lit && age < 0.12 ? 30 : 24;
    ctx.fillStyle = C.dark; ctx.fillRect(x - r - 4, yc - r - 4, 2 * r + 8, 2 * r + 8);
    ctx.fillStyle = lit ? (age < 0.12 ? C.white : no ? C.pink : C.green) : C.panel; ctx.fillRect(x - r, yc - r, 2 * r, 2 * r);
    if (lit) {
      ctx.strokeStyle = C.dark; ctx.lineWidth = 8; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; ctx.beginPath();
      if (no) { ctx.moveTo(x - 12, yc - 12); ctx.lineTo(x + 12, yc + 12); ctx.moveTo(x + 12, yc - 12); ctx.lineTo(x - 12, yc + 12); } else { ctx.moveTo(x - 14, yc); ctx.lineTo(x - 4, yc + 10); ctx.lineTo(x + 14, yc - 10); }
      ctx.stroke();
    }
    text(ctx, n.name, x - Math.round(textW(n.name, 3) / 2), y0 + 16, 3, lit ? C.white : C.dim);
  }
}

export function drawHud(ctx, t, state, opts = {}) {
  ctx.imageSmoothingEnabled = false;
  impact(ctx, t);
  labels(ctx, t, state);
  chain(ctx, t);
  facts(ctx, t);
  pops(ctx, t);
  title(ctx, t);
  banner(ctx, t);
  topBar(ctx, t);
  if (opts.watermark) text(ctx, opts.watermark, W - 30 - textW(opts.watermark, 2), 60, 2, '#6a7080');
}
