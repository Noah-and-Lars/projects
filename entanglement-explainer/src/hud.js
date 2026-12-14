// Everything drawn on top of the 3D picture at full size (1080x1920).
// Words stay out of the right ~12% (Instagram's buttons) and the bottom ~18% (the caption):
// everything is centred on x = 495 (the middle of 0..950) and ends above y = 1570.
import { W, TITLE, BANNERS } from './timeline.js';
import { C, clamp01, outBack, hash, text, textW, loud, plate } from './pixfont.js';

const CX = 495;

// ---- title (hook) ----
function title(ctx, t) {
  if (t > TITLE.out + 0.25) return;
  const lift = t > TITLE.out ? -1300 * (((t - TITLE.out) / 0.25) ** 2) : 0;
  let y = 190 + lift;
  for (const ln of TITLE.lines) {
    const age = t - ln.t;
    const base = ln.kind === 'plain' ? 9 : ln.kind === 'plate' ? 7 : ln.kind === 'hook' ? 8 : 4;
    const hgt = ln.kind === 'plain' ? 96 : ln.kind === 'plate' ? 112 : ln.kind === 'hook' ? 150 : 80;
    if (age >= 0) {
      const s = Math.min(base, Math.floor(880 / (ln.text.length * 8))) + (ln.kind === 'sub' ? 0 : age < 0.034 ? 2 : age < 0.067 ? 1 : 0);
      const w = textW(ln.text, s), x = Math.round(CX - w / 2);
      const first = age < 0.034;
      if (ln.kind === 'plain') loud(ctx, ln.text, x, y, s, first ? C.cool : C.white, C.deep);
      else if (ln.kind === 'plate') {
        ctx.save(); ctx.translate(CX, y + 50); ctx.rotate(-0.025); ctx.translate(-CX, -(y + 50));
        plate(ctx, x - 28, y, w + 56, 8 * s + 40, first ? C.white : C.deep, { border: 6, shadow: 10, stroke: C.cool, shadowColor: C.dark });
        text(ctx, ln.text, x, y + 20, s, first ? C.dark : C.white, first ? null : C.deepDark);
        ctx.restore();
      } else if (ln.kind === 'hook') {
        // the hook line: big, yellow, dropping in with a bounce
        const drop = (1 - outBack(age / 0.18)) * -120, hy = Math.round(y + 10 + drop);
        ctx.save(); ctx.translate(CX, hy + 44); ctx.rotate(0.022); ctx.translate(-CX, -(hy + 44));
        plate(ctx, x - 30, hy, w + 60, 8 * s + 44, age < 0.05 ? C.white : C.yellow, { border: 7, shadow: 12, stroke: C.dark });
        text(ctx, ln.text, x, hy + 22, s, C.dark);
        ctx.restore();
      } else {
        const drop = (1 - outBack(age / 0.16)) * 50;
        plate(ctx, x - 20, y + 16 + drop, w + 40, 8 * s + 28, C.ink, { shadow: 5, stroke: C.cool });
        text(ctx, ln.text, x, y + 30 + drop, s, C.cool);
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
    const x = Math.round(CX - w / 2 + slide + out * 1100), y = 190;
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
  rays(ctx, t, state);
  title(ctx, t);
  banner(ctx, t);
  if (opts.watermark) text(ctx, opts.watermark, W - 30 - textW(opts.watermark, 2), 60, 2, '#6a7080');
}
