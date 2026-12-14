// Everything drawn on top of the 3D picture at full size (1080x1920):
// top bar (speed, speed meter, zoom counter), title, chapter banners, labels, fact boxes,
// stamped words, the tracker along the bottom and the comment prompt.
// Words stay out of the right ~12% (Instagram's buttons) and the bottom ~18% (the caption).
import { W, H, T, TITLE, BANNERS, LABELS, FACTS, POPS, CHAIN, CHAIN_OUT, HITS, PROMPT, ZOOMS, MAPSPOTS, LOCKSTATE, VIEWS, STREAM, COMPARE, LEGEND } from './timeline.js';
const CX = 495;              // the middle of the safe area (0 .. 950)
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
    const want = ln.kind === 'plate' ? 10 : ln.kind === 'sub' ? 3 : 8;
    let base = want; while (base > 3 && textW(ln.text, base) > (ln.kind === 'plate' ? 820 : 880)) base--;      // fit inside the safe area
    const hgt = ln.kind === 'plate' ? 8 * base + 70 : ln.kind === 'sub' ? 60 : 8 * base + 34;
    const age = t - ln.t;
    if (age >= 0) {
      const s = base + (ln.kind === 'sub' ? 0 : age < 0.034 ? 3 : age < 0.067 ? 1 : 0);      // slams in big, then settles
      const w = textW(ln.text, s), x = Math.round(CX - w / 2), dy = Math.round((base - s) * 4);
      const first = age < 0.034;
      if (ln.kind === 'plate') {
        ctx.save(); ctx.translate(CX, y + 60); ctx.rotate(-0.03); ctx.translate(-CX, -(y + 60));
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
    const s = [6, 5, 4].find((k) => textW(b.text, k) <= 640 - (b.num ? 90 : 0)) ?? 4;
    const tw = textW(b.text, s), h = 8 * s + 36, badge = b.num ? h + 8 : 0;
    const w = tw + 56 + badge;
    const slide = (1 - outBack(age / 0.2)) * -900;
    const out = clamp01((t - (b.t1 - 0.1)) / 0.1);
    if (out >= 1) continue;
    const x = Math.round(CX - w / 2 + slide + out * 1100), y = 190;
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
    const s = f.big ? 4 : 3, pad = 22;
    const tw = Math.max(...f.lines.map((ln) => textW(ln, s)));
    const lh = 8 * s + 10, w = tw + pad * 2 + 62, h = f.lines.length * lh + pad * 2 - 10;
    const x = Math.round(CX - w / 2), pop = outBack((t - f.t0) / 0.18);
    const out = clamp01((t - (f.t1 - 0.1)) / 0.1);
    const y = Math.round(1236 + (1 - pop) * 80 + out * 700);
    plate(ctx, x, y, w, h, t - f.t0 < 0.07 ? C.white : f.big ? C.pinkDark : C.ink, { shadow: 8, border: 5, stroke: f.big ? C.white : C.yellow });
    plate(ctx, x + pad - 4, y + h / 2 - 22, 44, 44, C.yellow, { border: 4, shadow: 0 });
    text(ctx, '!', x + pad + 8, y + h / 2 - 12, 3, C.dark);
    f.lines.forEach((ln, i) => text(ctx, ln, x + pad + 58, y + pad + i * lh, s, C.white, C.dark));
  }
}

// ---- stamped words ----
function pops(ctx, t) {
  for (const p of POPS) {
    const age = t - p.t;
    if (age < 0 || age >= p.dur) continue;
    if (p.dur - age < 0.1 && Math.floor(age * 30) % 2) continue;      // flicker out
    const [x, y] = p.at;
    const fit = (list) => list.find((k) => x + textW(p.text, k) <= 930) ?? list[list.length - 1];
    let s = p.small ? 4 : p.big ? fit([13, 12, 11, 10, 9, 8]) : p.mid ? fit([8, 7, 6, 5]) : 7;
    if (age < 0.034) s += p.big ? 4 : 2; else if (age < 0.067) s += 1;
    const col = age < 0.034 ? C.white : C[p.style];
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(-0.07); ctx.transform(1, 0, -0.2, 1, 0, 0);
    loud(ctx, p.text, 0, 0, s, col, p.small ? null : p.style === 'pink' ? C.white : C.pinkDark);
    ctx.restore();
  }
}

// ---- top bar: a padlock with the phone's state, and what kind of picture we are looking at ----
function padlock(ctx, x, y, s, col, open) {
  // a pixel padlock, s = size of one block
  ctx.fillStyle = C.dark; ctx.fillRect(x - s, y + 3 * s - s, 8 * s, 6 * s + 2 * s);
  ctx.fillStyle = col; ctx.fillRect(x, y + 3 * s, 6 * s, 5 * s);
  ctx.fillStyle = C.dark; ctx.fillRect(x + 2.5 * s, y + 4.5 * s, s, 2 * s);
  const sx = open ? x + 3 * s : x;
  ctx.fillStyle = col;
  ctx.fillRect(sx + s * 0.5, y, s, 3 * s); ctx.fillRect(sx + s * 0.5, y - s, 5 * s, s); ctx.fillRect(sx + 4.5 * s, y, s, open ? s : 3 * s);
}
function topBar(ctx, t) {
  const y = 100, h = 56;
  let st = LOCKSTATE[0];
  for (const l of LOCKSTATE) if (t >= l.t) st = l;
  const age = t - st.t;
  const col = st.state === 'open' ? C.green : st.state === 'no' ? C.pink : C.white;
  const word = st.state === 'open' ? 'UNLOCKED' : st.state === 'no' ? 'NOT YOU' : 'LOCKED';
  const fill = age < 0.07 && t > 0.2 ? C.white : C.ink;
  plate(ctx, 20, y, 330, h, fill, { shadow: 5, stroke: col });
  const shake = st.state === 'no' && age < 0.4 ? Math.round(Math.sin(age * 60) * 3) * 4 : 0;
  padlock(ctx, 40 + shake, y + 14, 4, col, st.state === 'open');
  text(ctx, word, 92, y + 16, 3, fill === C.white ? C.dark : col);
  const v = VIEWS.find((w) => t >= w.t0 && t < w.t1);
  if (v) {
    const s = 2, w = textW(v.text, s) + 36, va = t - v.t0, slide = Math.round((1 - outBack(va / 0.2)) * 400);
    plate(ctx, 362 + slide, y + 6, w, h - 12, C.panel, { shadow: 4, stroke: C.dim });
    text(ctx, v.text, 380 + slide, y + 20, s, C.yellow);
  }
}

// ---- the map turning into numbers: digits stream from the face to the chip ----
function stream(ctx, t, state) {
  if (t < STREAM.t0 || t >= STREAM.t1) return;
  const a = state.anchors[STREAM.from], b = state.anchors[STREAM.to];
  if (!a || !b) return;
  for (let i = 0; i < 26; i++) {
    const start = STREAM.t0 + i * 0.03, u = clamp01((t - start) / 0.55);
    if (u <= 0 || u >= 1) continue;
    const k = u * u * (3 - 2 * u), wob = Math.sin(i * 2.3) * 160 * Math.sin(Math.PI * u);
    const x = a[0] + (b[0] - a[0]) * k + wob, y = a[1] + (b[1] - a[1]) * k + Math.cos(i * 1.7) * 60 * Math.sin(Math.PI * u);
    const str = (hash(i, 3) * 9.99).toFixed(2);
    text(ctx, str, x - 40, y - 12, 3, C.dark); text(ctx, str, x - 44, y - 16, 3, i % 3 ? C.cyan : C.yellow);
  }
}

// ---- inside the vault: the new map's numbers against the saved ones, row by row ----
function compare(ctx, t) {
  if (t < COMPARE.t0 || t >= COMPARE.t1) return;
  const age = t - COMPARE.t0, s = 4, x = 210, y = Math.round(340 + (1 - outBack(age / 0.2)) * -60), w = 560, rh = 52;
  const h = 70 + COMPARE.rows.length * rh + 20;
  plate(ctx, x, y, w, h, C.ink, { border: 5, shadow: 8, stroke: C.cyan });
  text(ctx, 'NOW', x + 70, y + 22, 3, C.cyan); text(ctx, 'SAVED', x + 300, y + 22, 3, C.yellow);
  COMPARE.rows.forEach(([n, m], i) => {
    const rt = COMPARE.t0 + i * COMPARE.step;
    if (t < rt) return;
    const yy = y + 70 + i * rh;
    text(ctx, n, x + 60, yy, s, C.white); text(ctx, m, x + 290, yy, s, C.white);
    if (t >= rt + 0.12) {
      const ok = C.green, cx = x + 500, cy = yy + 14;
      ctx.strokeStyle = C.dark; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(cx - 18, cy); ctx.lineTo(cx - 6, cy + 12); ctx.lineTo(cx + 18, cy - 14); ctx.stroke();
      ctx.strokeStyle = ok; ctx.lineWidth = 6; ctx.stroke();
    }
  });
}

// ---- depth legend: near = red ... far = blue ----
function legend(ctx, t) {
  const L = LEGEND.find((l) => t >= l.t0 && t < l.t1);
  if (!L) return;
  const age = t - L.t0, x = Math.round(150 + (1 - outBack(age / 0.2)) * -700), y = 1140, cols = ['#f23a40', '#ff9a33', '#ffeb4d', '#5ad873', '#4073f2'];
  plate(ctx, x, y, 690, 64, C.ink, { shadow: 6, stroke: C.white });
  text(ctx, 'NEAR', x + 20, y + 20, 3, C.white);
  cols.forEach((c, i) => { ctx.fillStyle = C.dark; ctx.fillRect(x + 160 + i * 72, y + 12, 64, 40); ctx.fillStyle = c; ctx.fillRect(x + 164 + i * 72, y + 16, 56, 32); });
  text(ctx, 'FAR', x + 540 + 30, y + 20, 3, C.white);
}

// ---- the tracker along the bottom: SPIN > READ > FLY > BITS ----
function chain(ctx, t) {
  if (t < T.ch1) return;
  const up = (1 - outBack((t - T.ch1) / 0.25)) * 300 + clamp01((t - CHAIN_OUT) / 0.15) * 700;
  if (t > CHAIN_OUT + 0.15) return;
  const y0 = 1400 + up, x0 = 150, gap = 216;
  plate(ctx, 40, y0, 900, 132, C.ink, { stroke: C.dim, shadow: 7, border: 4 });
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

// ---- the comment prompt with a drawn arrow pointing down at the comments ----
function prompt(ctx, t) {
  if (t < PROMPT.t0 || t >= PROMPT.t1) return;
  const age = t - PROMPT.t0, s = 7, pop = outBack(age / 0.2);
  const tw = Math.max(...PROMPT.lines.map((l) => textW(l, s))), w = tw + 80, h = PROMPT.lines.length * 76 + 50;
  const x = Math.round(CX - w / 2), y = Math.round(1000 + (1 - pop) * 120);      // the arrow ends near 71% height, clear of the caption
  plate(ctx, x, y, w, h, age < 0.07 ? C.white : C.pink, { border: 6, shadow: 12, stroke: C.white });
  PROMPT.lines.forEach((l, i) => text(ctx, l, Math.round(CX - textW(l, s) / 2), y + 30 + i * 76, s, age < 0.07 ? C.dark : C.white, C.pinkDark));
  // the arrow bobs on the beat
  const bob = Math.round(Math.abs(Math.sin(age * Math.PI * 2)) * 16 / 4) * 4, ax = CX, ay = y + h + 24 + bob;
  for (const [col, g] of [[C.dark, 8], [C.yellow, 0]]) {
    ctx.fillStyle = col;
    ctx.fillRect(ax - 14 - g, ay - g, 28 + 2 * g, 70 + g);
    ctx.beginPath(); ctx.moveTo(ax - 50 - g * 1.6, ay + 60 - g * 0.6); ctx.lineTo(ax + 50 + g * 1.6, ay + 60 - g * 0.6); ctx.lineTo(ax, ay + 116 + g); ctx.closePath(); ctx.fill();
  }
}

// ---- the 3 nm gap drawn as a glowing line once it is too thin to see (the pull-back) ----
function gapLine(ctx, t, state) {
  if (!state.gapOn || t < T.dust - 0.2) return;
  const a = state.anchors.gapL, b = state.anchors.gapR;
  if (!a || !b) return;
  const k = Math.min(1, (t - (T.dust - 0.2)) / 0.3);
  const pts = [[a[0], a[1]], [a[0] + (b[0] - a[0]) * k * 4, a[1] + (b[1] - a[1]) * k * 4]];
  line(ctx, pts, 14, C.dark); line(ctx, pts, 8, C.cyan); line(ctx, pts, 2, C.white);
}

// ---- zoom box: closes round the spot, then grows to fill the screen just before the cut ----
function zoomBox(ctx, t, state) {
  for (const z of ZOOMS) {
    if (t < z.t0 || t >= z.t1) continue;
    const a = state.anchors[z.anchor];
    if (!a || !a[2]) continue;
    const age = t - z.t0, grow = clamp01((t - (z.t1 - 0.28)) / 0.28);
    const r0 = z.r * (1 + 1.5 * clamp01(1 - age / 0.2));
    const g = grow * grow;
    let x0 = a[0] - r0, y0 = a[1] - r0, x1 = a[0] + r0, y1 = a[1] + r0;
    x0 += (-20 - x0) * g; y0 += (-20 - y0) * g; x1 += (W + 20 - x1) * g; y1 += (H + 20 - y1) * g;
    x0 = Math.round(x0 / 4) * 4; y0 = Math.round(y0 / 4) * 4; x1 = Math.round(x1 / 4) * 4; y1 = Math.round(y1 / 4) * 4;
    for (const [col, th] of [[C.dark, 16], [C.yellow, 8]]) { ctx.strokeStyle = col; ctx.lineWidth = th; ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); }
    if (grow <= 0) {
      const tw = textW(z.text, 3) + 32, ty = y0 - 64 < 290 ? y1 + 16 : y0 - 64;
      plate(ctx, Math.min(930 - tw, Math.max(20, (x0 + x1) / 2 - tw / 2)), ty, tw, 48, C.yellow, { shadow: 5 });
      text(ctx, z.text, Math.min(930 - tw, Math.max(20, (x0 + x1) / 2 - tw / 2)) + 16, ty + 12, 3, C.dark);
    }
  }
}

// ---- "you are here": a small picture of the whole drive with a blinking dot ----
let MAP = null;
/** Set once at start-up by main.js: the picture of the whole drive, and where each anchor sits on it. */
export function setMap(canvas, spots) { MAP = { canvas, spots }; }
function youAreHere(ctx, t) {
  if (!MAP) return;
  const m = MAPSPOTS.find((s) => t >= s.t0 && t < s.t1);
  if (!m) return;
  const age = t - m.t0, x = 30, y = 290, w = 220, h = 340;
  const slide = Math.round((1 - outBack(age / 0.2)) * -280);
  plate(ctx, x + slide, y, w, h, C.ink, { border: 4, shadow: 6, stroke: C.white });
  ctx.drawImage(MAP.canvas, x + slide + 10, y + 44, w - 20, h - 54);
  text(ctx, 'YOU ARE', x + slide + 16, y + 10, 2, C.yellow);
  text(ctx, 'HERE', x + slide + 136, y + 10, 2, C.yellow);
  const p = MAP.spots[m.anchor];
  if (!p) return;
  const px = Math.round(x + slide + 10 + p[0] * (w - 20)), py = Math.round(y + 44 + p[1] * (h - 54));
  const r = 10 + (Math.floor(t * 4) % 2) * 6;
  ctx.fillStyle = C.dark; ctx.fillRect(px - r - 4, py - r - 4, 2 * r + 8, 2 * r + 8);
  ctx.fillStyle = C.pink; ctx.fillRect(px - r, py - r, 2 * r, 2 * r);
  ctx.fillStyle = C.white; ctx.fillRect(px - 4, py - 4, 8, 8);
}

export function drawHud(ctx, t, state, opts = {}) {
  ctx.imageSmoothingEnabled = false;
  impact(ctx, t);
  stream(ctx, t, state);
  labels(ctx, t, state);
  zoomBox(ctx, t, state);
  chain(ctx, t);
  legend(ctx, t);
  compare(ctx, t);
  facts(ctx, t);
  pops(ctx, t);
  prompt(ctx, t);
  title(ctx, t);
  banner(ctx, t);
  topBar(ctx, t);
  if (opts.watermark) text(ctx, opts.watermark, W - 30 - textW(opts.watermark, 2), 60, 2, '#6a7080');
}
