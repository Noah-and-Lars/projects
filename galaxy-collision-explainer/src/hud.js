// Everything drawn on top of the 3D picture at full size (1080x1920): title and hook line, chapter
// banners, counters, stamped words, the tracker and the comment prompt.
// Words stay out of the right ~12% (Instagram's buttons) and the bottom ~18% (the caption).
import { W, H, T, TITLE, BANNERS, CHAIN, CHAIN_OUT, HITS, PROMPT } from './timeline.js';
import { C, clamp01, outBack, hash, text, textW, loud, plate } from './pixfont.js';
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
      const s = base + (age < 0.034 ? 3 : age < 0.067 ? 1 : 0);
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

export function drawHud(ctx, t, state, opts = {}) {
  ctx.imageSmoothingEnabled = false;
  impact(ctx, t);
  chain(ctx, t);
  prompt(ctx, t);
  title(ctx, t);
  banner(ctx, t);
  if (opts.watermark) text(ctx, opts.watermark, W - 30 - textW(opts.watermark, 2), 60, 2, '#6a7080');
}
export { hash };
