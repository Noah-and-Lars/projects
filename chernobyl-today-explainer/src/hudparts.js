// The on-screen layer for a finished part: top bar (era, clock, part number), title,
// chapter banners, labels, fact boxes, stamped words, tick lists, the 1986-against-today
// board, the phone, the live caption, the map and the "coming soon" card.
// PART is one of src/parts/partN.js; every word and time comes from there.
import { W, H } from './timeline.js';
import { C, text, textW, loud, plate, line, rect, frame, clamp01, outBack, hash } from './hud.js';
import { drawMap, flag } from './map.js';

// ---- hits: flash, glitch bands and speed lines (kept dark: white and amber, no party colours) ----
function impact(ctx, t, PART) {
  for (const [ht, s] of PART.HITS) {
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
        ctx.fillStyle = [C.white, C.orange, C.white, C.grey][i % 4];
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
function title(ctx, t, PART) {
  const TITLE = PART.TITLE;
  if (t > TITLE.out + 0.25) return;
  const lift = t > TITLE.out ? -1100 * (((t - TITLE.out) / 0.25) ** 2) : 0;
  let y = (TITLE.y ?? 196) + lift;
  for (const ln of TITLE.lines) {
    const base = { plate: 17, sub: 3, small: 6, plain: 10 }[ln.kind];
    const hgt = { plate: 206, sub: 60, small: 66, plain: 104 }[ln.kind];
    const age = t - ln.t;
    if (age >= 0) {
      const s = base + (ln.kind === 'sub' ? 0 : age < 0.034 ? 3 : age < 0.067 ? 1 : 0);
      const w = textW(ln.text, s), x = Math.round((W - w) / 2), dy = Math.round((base - s) * 4);
      const first = age < 0.034;
      if (ln.kind === 'plate') {
        ctx.save(); ctx.translate(W / 2, y + 80); ctx.rotate(-0.035); ctx.translate(-W / 2, -(y + 80));
        plate(ctx, x - 30, y + dy + 6, w + 60, 8 * s + 44, first ? C.white : C.yellow, { border: 6, shadow: 12, shadowColor: C.dark });
        text(ctx, ln.text, x, y + dy + 28, s, C.dark);
        ctx.restore();
      } else if (ln.kind === 'sub') {
        const drop = (1 - outBack(age / 0.16)) * 50;
        plate(ctx, x - 18, y + drop + 8, w + 36, 8 * s + 24, C.ink, { shadow: 5, stroke: C.yellow });
        text(ctx, ln.text, x, y + drop + 20, s, C.yellow);
      } else loud(ctx, ln.text, x, y + dy + 6, s, first ? C.yellow : C.white, '#5a4a10');
    }
    y += hgt;
  }
}

// ---- chapter banner ----
function banner(ctx, t, PART) {
  for (const b of PART.BANNERS) {
    if (t < b.t0 || t >= b.t1) continue;
    const age = t - b.t0;
    const s = [6, 5, 4].find((k) => textW(b.text, k) <= 820 - (b.num ? 90 : 0)) ?? 4;
    const tw = textW(b.text, s), h = 8 * s + 36, badge = b.num ? h + 8 : 0;
    const w = tw + 56 + badge;
    const slide = (1 - outBack(age / 0.2)) * -900;
    const out = clamp01((t - (b.t1 - 0.1)) / 0.1);
    if (out >= 1) continue;
    const x = Math.round((W - w) / 2 + slide + out * 1100), y = 208;
    ctx.save();
    ctx.transform(1, 0, -0.22, 1, 0.22 * (y + h / 2), 0);
    plate(ctx, x, y, w, h, age < 0.07 ? C.white : C.ink, { border: 5, shadow: 9, shadowColor: C.yellow, stroke: C.white });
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
function labels(ctx, t, state, PART) {
  for (const l of PART.LABELS ?? []) {
    if (t < l.t0 || t >= l.t1) continue;
    const a = state.anchors[l.anchor];
    if (!a || !a[2]) continue;
    const age = t - l.t0, col = C[l.tab];
    const s = 3, w = textW(l.text, s) + 44, h = 48;
    const [x, y] = l.at;
    const ax = Math.round(a[0]), ay = Math.round(a[1]);
    const ex = ax < x + w / 2 ? x : x + w, ey = y + h / 2;
    const u = clamp01(age / 0.12);
    const lx = ax + (ex - ax) * u, ly = ay + (ey - ay) * u;
    line(ctx, [[ax, ay], [lx, ly]], 9, C.dark); line(ctx, [[ax, ay], [lx, ly]], 4, col);
    ctx.fillStyle = C.dark; ctx.fillRect(ax - 10, ay - 10, 20, 20);
    ctx.fillStyle = age < 0.3 && Math.floor(age * 20) % 2 ? C.white : col; ctx.fillRect(ax - 6, ay - 6, 12, 12);
    if (age > 0.1) {
      const open = clamp01((age - 0.1) / 0.1), cw = Math.max(16, Math.round(w * open));
      const px = ex === x ? x : x + w - cw;
      plate(ctx, px, y, cw, h, age < 0.24 ? col : C.ink, { border: 4, shadow: 5, stroke: col });
      if (open >= 1) text(ctx, l.text, x + 22, y + 12, s, age < 0.24 ? C.dark : C.white);
    }
  }
}

// ---- fact box (sits just above the board) ----
function facts(ctx, t, PART) {
  for (const f of PART.FACTS ?? []) {
    if (t < f.t0 || t >= f.t1) continue;
    const s = 3, pad = 22;
    const tw = Math.max(...f.lines.map((ln) => textW(ln, s)));
    const w = tw + pad * 2 + 62, h = f.lines.length * 34 + pad * 2 - 10;
    const x = Math.round((W - w) / 2), pop = outBack((t - f.t0) / 0.18);
    const out = clamp01((t - (f.t1 - 0.1)) / 0.1);
    const y = Math.round((f.y ?? 1290 - h) + (1 - pop) * 80 + out * 900);
    plate(ctx, x, y, w, h, t - f.t0 < 0.07 ? C.white : C.ink, { shadow: 8, border: 5, stroke: C.yellow });
    plate(ctx, x + pad - 4, y + h / 2 - 22, 44, 44, C.yellow, { border: 4, shadow: 0 });
    text(ctx, '!', x + pad + 8, y + h / 2 - 12, 3, C.dark);
    f.lines.forEach((ln, i) => text(ctx, ln, x + pad + 58, y + pad + i * 34, s, C.white, C.dark));
  }
}

// ---- stamped words ----
function pops(ctx, t, PART) {
  for (const p of PART.POPS) {
    const age = t - p.t;
    if (age < 0 || age >= p.dur) continue;
    if (p.dur - age < 0.1 && Math.floor(age * 30) % 2) continue;
    const [x, y] = p.at;
    const fit = (list) => list.find((k) => x + textW(p.text, k) <= W - 50) ?? list[list.length - 1];
    let s = p.small ? 4 : p.big ? fit([13, 12, 11, 10, 9, 8]) : p.mid ? fit([8, 7, 6, 5]) : 7;
    if (age < 0.034) s += p.big ? 4 : 2; else if (age < 0.067) s += 1;
    const col = age < 0.034 ? C.white : C[p.style];
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(-0.07); ctx.transform(1, 0, -0.2, 1, 0, 0);
    loud(ctx, p.text, 0, 0, s, col, p.small ? null : '#3a3f4c');
    ctx.restore();
  }
}

// ---- top bar: era, the clock, part number ----
function topBar(ctx, t, PART) {
  const y = 100, h = 48;
  const { era, scenario } = PART.eraAt(t), old = era === '1986';
  plate(ctx, 20, y, 232, h, old ? C.sepia : C.cyan, { shadow: 4 });
  text(ctx, old ? '1986' : 'TODAY', 20 + Math.round((232 - textW(old ? '1986' : 'TODAY', 4)) / 2), y + 8, 4, C.dark);
  // clock
  plate(ctx, 264, y, 250, h, C.panel, { shadow: 4 });
  text(ctx, 'TIME SINCE', 276, y + 7, 2, C.white); text(ctx, 'THE BLAST', 276, y + 27, 2, C.white);
  plate(ctx, 510, y, 330, h, C.lcd, { shadow: 4 });
  const ck = PART.clockAt(t);
  ctx.fillStyle = Math.floor(t * 2.5) % 2 ? '#5a1a18' : C.red; ctx.fillRect(524, y + 19, 10, 10);
  text(ctx, ck.text, 828 - textW(ck.text, 3), y + 12, 3, ck.pre ? C.white : old ? C.sepia : C.yellow);
  plate(ctx, 852, y, 208, h, C.ink, { shadow: 4, stroke: C.dim });
  const pt = `PART ${PART.NUM}/3`; text(ctx, pt, 852 + Math.round((208 - textW(pt, 3)) / 2), y + 12, 3, C.white);
  // a clear marker whenever the picture shows something that has not happened
  if (scenario && t > 3.2) { plate(ctx, 20, y + 58, 232, 36, C.ink, { shadow: 4, stroke: C.cyan, border: 3 }); text(ctx, 'SCENARIO', 20 + Math.round((232 - textW('SCENARIO', 3)) / 2), y + 64, 3, C.cyan); }
}

// ---- the board: 1986 against today ----
function board(ctx, t, PART) {
  const B = PART.BOARD;
  if (!B || t < B.t0 || t >= B.t1 + 0.2) return;
  const up = (1 - outBack((t - B.t0) / 0.25)) * 320 + clamp01((t - (B.t1 - 0.1)) / 0.15) * 760;
  const x = 40, w = 1000, y0 = 1310 + up, rowH = 46, h = 44 + B.rows.length * rowH + 14;
  plate(ctx, x, y0, w, h, C.ink, { stroke: C.dim, shadow: 7, border: 4 });
  const c1 = x + 470, c2 = x + 740;
  rect(ctx, c1 - 14, y0 + 4, 256, 38, C.sepia); text(ctx, '1986', c1 + 60, y0 + 11, 3, C.dark);
  rect(ctx, c2 - 14, y0 + 4, 270, 38, C.cyan); text(ctx, 'TODAY*', c2 + 44, y0 + 11, 3, C.dark);
  text(ctx, '*SCENARIO', x + 20, y0 + 15, 2, C.grey);
  B.rows.forEach((r, i) => {
    const y = y0 + 50 + i * rowH;
    if (i) rect(ctx, x + 14, y - 5, w - 28, 2, C.panel);
    text(ctx, r.label, x + 20, y + 6, 3, C.white);
    for (const [v, cx, col] of [[r.then, c1, C.sepia], [r.now, c2, C.cyan]]) {
      const age = t - v[1];
      if (age < 0) { text(ctx, '. . .', cx, y + 6, 3, C.dim); continue; }
      if (age < 0.12) rect(ctx, cx - 14, y - 3, 256, rowH - 4, C.white);
      text(ctx, v[0], cx, y + 6, 3, age < 0.12 ? C.dark : col);
    }
  });
}

// ---- tick lists ----
function lists(ctx, t, PART) {
  for (const L of PART.LISTS ?? []) {
    if (t < L.t0 || t >= L.t1) continue;
    const age = t - L.t0, out = clamp01((t - (L.t1 - 0.1)) / 0.1);
    const x = 70, w = 940, y = Math.round(L.y - (1 - outBack(age / 0.2)) * 80 - out * 900), h = 92 + L.lines.length * 66;
    plate(ctx, x, y, w, h, C.ink, { border: 5, shadow: 10, stroke: C.white });
    ctx.fillStyle = C.white; ctx.fillRect(x + 5, y + 5, w - 10, 62);
    text(ctx, L.title, x + 28, y + 22, 4, C.dark);
    L.lines.forEach((ln, i) => {
      const a = t - ln.t;
      if (a < 0) return;
      const ly = y + 88 + i * 66;
      plate(ctx, x + 24, ly, 44, 44, a < 0.07 ? C.white : ln.ok ? C.green : C.orange, { border: 4, shadow: 0 });
      ctx.strokeStyle = C.dark; ctx.lineWidth = 7; ctx.beginPath();
      const cx = x + 46, cy = ly + 22;
      if (ln.ok) { ctx.moveTo(cx - 11, cy); ctx.lineTo(cx - 3, cy + 8); ctx.lineTo(cx + 11, cy - 8); } else if (ln.x) { ctx.moveTo(cx - 9, cy - 9); ctx.lineTo(cx + 9, cy + 9); ctx.moveTo(cx + 9, cy - 9); ctx.lineTo(cx - 9, cy + 9); } else { ctx.moveTo(cx - 10, cy - 5); ctx.lineTo(cx + 10, cy - 5); ctx.moveTo(cx - 10, cy + 6); ctx.lineTo(cx + 10, cy + 6); }      // "=" means: no different
      ctx.stroke();
      const n = Math.min(ln.text.length, Math.floor((a / 0.25) * ln.text.length) + 1);
      text(ctx, ln.text.slice(0, n), x + 88, ly + 6, 4, C.white);
    });
  }
}

// ---- a phone with an emergency alert over a feed of posts (generic: no real app or network) ----
function phone(ctx, t, PART) {
  const P = PART.PHONE;
  if (!P || t < P.t0 || t >= P.t1) return;
  const age = t - P.t0, buzz = t > P.alertAt && t < P.alertAt + 0.9 ? Math.round(Math.sin(t * 150) * 5) : 0;
  const w = 600, h = 880, x = Math.round((W - w) / 2) + buzz, y = Math.round(330 + (1 - outBack(age / 0.22)) * 900 + clamp01((t - (P.t1 - 0.1)) / 0.1) * 1400);
  plate(ctx, x - 16, y - 16, w + 32, h + 32, '#1b1d24', { border: 6, shadow: 12, stroke: C.dark });
  rect(ctx, x, y, w, h, '#0f1218');
  rect(ctx, x + w / 2 - 50, y + 8, 100, 18, '#1b1d24');
  text(ctx, '01:31', x + 18, y + 10, 2, C.white);
  for (let i = 0; i < 4; i++) rect(ctx, x + w - 150 + i * 10, y + 24 - (i + 1) * 4, 7, (i + 1) * 4, C.white);
  text(ctx, '5G', x + w - 104, y + 10, 2, C.white); frame(ctx, x + w - 62, y + 9, 40, 18, C.white, 2); rect(ctx, x + w - 58, y + 13, 24, 10, C.green);
  // the feed underneath: posts with a video picture, a name bar and counters
  ctx.save(); ctx.beginPath(); ctx.rect(x, y + 36, w, h - 36); ctx.clip();
  const scroll = Math.floor(Math.max(0, t - P.t0) * 60);
  for (let i = 0; i < 4; i++) {
    const py = y + 50 + i * 300 - (scroll % 300);
    rect(ctx, x + 14, py, w - 28, 286, '#181c24');
    rect(ctx, x + 26, py + 12, 36, 36, ['#5a6a8a', '#8a6a5a', '#5a8a6a', '#7a5a8a'][i % 4]); rect(ctx, x + 72, py + 16, 150 + (i % 3) * 40, 10, '#8892a2'); rect(ctx, x + 72, py + 34, 90, 8, '#4a5261');
    rect(ctx, x + 26, py + 58, w - 52, 170, '#0b0d14');
    // the video: a dark skyline with a glow and smoke, shot from far away
    rect(ctx, x + 26, py + 170, w - 52, 58, '#141922'); rect(ctx, x + 200 + (i % 2) * 90, py + 130, 120, 44, '#232a36'); rect(ctx, x + 290 + (i % 2) * 90, py + 80, 14, 94, '#2c3442');
    rect(ctx, x + 236 + (i % 2) * 90, py + 118, 40, 14, C.orange); rect(ctx, x + 244 + (i % 2) * 90, py + 122, 20, 8, C.yellow);
    for (let k = 0; k < 5; k++) rect(ctx, x + 240 + (i % 2) * 90 + k * 10, py + 104 - k * 9, 30, 12, '#3a3f4a');
    rect(ctx, x + 36, py + 68, 66, 24, C.red); text(ctx, 'LIVE', x + 42, py + 72, 2, C.white);
    text(ctx, `${(3.2 + i * 2.7 + age * (4 + i)).toFixed(1)}K WATCHING`, x + 112, py + 72, 2, C.white, C.dark);
    for (let k = 0; k < 3; k++) { rect(ctx, x + 30 + k * 150, py + 244, 22, 22, '#4a5261'); text(ctx, String(Math.floor((40 + i * 37 + k * 13) * (1 + age * (1.5 + k)))), x + 60 + k * 150, py + 248, 2, C.grey); }
  }
  ctx.restore();
  // the alert slides down over it
  if (t >= P.alertAt) {
    const a = t - P.alertAt, ay = y + 46 - (1 - outBack(a / 0.18)) * 300, ah = 420;
    rect(ctx, x + 10, ay + 6, w - 20, ah, 'rgba(0,0,0,0.5)');
    rect(ctx, x + 10, ay, w - 20, ah, a < 0.08 ? C.white : '#e9e6dc');
    rect(ctx, x + 10, ay, w - 20, 64, C.red);
    // warning triangle
    ctx.fillStyle = C.white; ctx.beginPath(); ctx.moveTo(x + 50, ay + 12); ctx.lineTo(x + 76, ay + 52); ctx.lineTo(x + 24, ay + 52); ctx.fill(); rect(ctx, x + 47, ay + 26, 6, 14, C.red); rect(ctx, x + 47, ay + 43, 6, 5, C.red);
    text(ctx, 'EMERGENCY ALERT', x + 94, ay + 20, 3, C.white);
    text(ctx, 'NOW', x + w - 30 - textW('NOW', 2), ay + 76, 2, '#6a6f7a');
    text(ctx, 'RADIATION', x + 30, ay + 100, 5, C.dark); text(ctx, 'EMERGENCY', x + 30, ay + 150, 5, C.dark);
    ['ACCIDENT AT THE NUCLEAR', 'POWER PLANT. GO INDOORS.', 'CLOSE WINDOWS AND DOORS.', 'WAIT FOR INSTRUCTIONS.'].forEach((ln, i) => text(ctx, ln, x + 30, ay + 216 + i * 34, 3, '#2a2f3a'));
    rect(ctx, x + 30, ay + 362, w - 60, 3, '#b8b4a8'); text(ctx, 'OFFICIAL MESSAGE. THIS IS NOT A TEST.', x + 30, ay + 378, 2, '#6a6f7a');
  }
}

// ---- "LIVE" caption under a speaker ----
function lower(ctx, t, PART) {
  const L = PART.LOWER;
  if (!L || t < L.t0 || t >= L.t1) return;
  const age = t - L.t0, x = 60 + Math.round((1 - outBack(age / 0.2)) * -900), y = 1130;
  plate(ctx, x, y, 130, 56, Math.floor(t * 2) % 2 ? C.red : '#a82a26', { border: 4, shadow: 6 }); text(ctx, 'LIVE', x + 18, y + 16, 3, C.white);
  plate(ctx, x + 126, y, 834, 56, C.white, { border: 4, shadow: 6 }); text(ctx, L.title, x + 146, y + 12, 4, C.dark);
  plate(ctx, x, y + 52, 960, 48, C.ink, { border: 4, shadow: 6 }); text(ctx, L.sub, x + 20, y + 64, 3, C.white);
  const ck = PART.clockAt(t).text; text(ctx, ck + ' AFTER', x + 940 - textW(ck + ' AFTER', 3), y + 64, 3, C.yellow);
}

// ---- maps. PART.MAPS: [{ t0, t1, y, tags(t), lit(t), links(t), cloud(t), caption, note }] ----
function mapPanel(ctx, t, PART) {
  for (const M of PART.MAPS ?? []) {
    if (t < M.t0 || t >= M.t1) continue;
    const age = t - M.t0, y = Math.round((M.y ?? 320) + (M.still ? 0 : (1 - outBack(age / 0.2)) * -900));
    const f = (v) => (typeof v === 'function' ? v(t) : v);
    drawMap(ctx, [48, y, 984, 520], t, { tags: f(M.tags), lit: f(M.lit), links: f(M.links), cloud: f(M.cloud) });
    if (M.note) { const w = textW(M.note, 3) + 24; rect(ctx, 48 + 984 - w - 8, y + 520 - 46, w, 38, C.dark); text(ctx, M.note, 48 + 984 - w + 4, y + 520 - 39, 3, C.yellow); }
    if (M.caption) {
      const cap = f(M.caption), lines = Array.isArray(cap) ? cap : [cap], s = M.capScale ?? 5;
      lines.forEach((ln, i) => { if (age > 0.3 + i * (M.capStep ?? 0)) loud(ctx, ln, Math.round((W - textW(ln, s)) / 2), y + 590 + i * (8 * s + 22), s, M.capColors?.[i] ? C[M.capColors[i]] : C.white, '#3a3f4c'); });
    }
  }
}

// ---- a country card: flag, name, office, then lines marked FACT or SCENARIO ----
const KIND = { FACT: ['FACT', '#f4f1e6'], SCENARIO: ['SCENARIO', '#3df2ff'], DUTY: ['TREATY DUTY', '#ffe23d'] };
function cards(ctx, t, PART) {
  for (const K of PART.CARDS ?? []) {
    if (t < K.t0 || t >= K.t1) continue;
    const age = t - K.t0, out = clamp01((t - (K.t1 - 0.1)) / 0.1);
    const x = 50, w = 980, y = Math.round((K.y ?? 852) + (1 - outBack(age / 0.2)) * 900 + out * 1200);
    const hItems = K.items.reduce((a, it) => a + 30 + it.lines.length * 40 + 12, 0), h = 124 + hItems + 10;
    plate(ctx, x, y, w, h, C.ink, { border: 5, shadow: 10, stroke: C.white });
    rect(ctx, x + 5, y + 5, w - 10, 108, age < 0.07 ? C.white : '#232836');
    K.codes.forEach((code, i) => flag(ctx, code, x + 26 + i * 96, y + 22, K.codes.length > 1 ? 7 : 9));
    const tx = x + 26 + (K.codes.length > 1 ? K.codes.length * 96 + 6 : 132);
    const ns = [6, 5, 4, 3].find((k) => tx + textW(K.name, k) <= x + w - 20);
    text(ctx, K.name, tx, y + (K.office ? 22 : 40), ns, C.white);
    if (K.office) text(ctx, K.office, tx, y + 78, 3, '#c8d0dc');
    let ly = y + 128;
    for (const it of K.items) {
      const a = t - it.t, [label, col] = KIND[it.kind];
      if (a >= 0) {
        const cw = textW(label, 2) + 20;
        rect(ctx, x + 22, ly, cw, 26, a < 0.07 ? C.white : col); text(ctx, label, x + 32, ly + 5, 2, C.dark);
        it.lines.forEach((ln, i) => { const n = Math.min(ln.length, Math.floor(((a - i * 0.12) / 0.2) * ln.length) + 1); if (n > 0) text(ctx, ln.slice(0, n), x + 22, ly + 34 + i * 40, 4, it.kind === 'SCENARIO' ? C.cyan : C.white); });
      }
      ly += 30 + it.lines.length * 40 + 12;
    }
  }
}

// ---- the flags along the bottom: each lights up when its country has been covered ----
function flagBar(ctx, t, PART) {
  const F = PART.FLAGS;
  if (!F || t < F.t0 || t >= F.t1 + 0.2) return;
  const up = (1 - outBack((t - F.t0) / 0.25)) * 320 + clamp01((t - (F.t1 - 0.1)) / 0.15) * 760;
  const x = 40, w = 1000, y = 1444 + up, n = F.list.length, gap = (w - 40) / n;
  plate(ctx, x, y, w, 104, C.ink, { stroke: C.dim, shadow: 7, border: 4 });
  F.list.forEach(([code, at], i) => {
    const fx = Math.round(x + 20 + i * gap + (gap - 84) / 2), lit = t >= at, age = t - at;
    flag(ctx, code, fx, y + 16, 7);
    if (!lit) { ctx.fillStyle = 'rgba(18,21,31,0.78)'; ctx.fillRect(fx - 4, y + 12, 92, 64); }
    rect(ctx, fx, y + 82, 84, 8, lit ? (age < 0.12 ? C.white : C.yellow) : C.panel);
  });
}

// ---- the end card ----
function card(ctx, t, PART) {
  const K = PART.CARD;
  if (!K || t < K.t0 || t >= K.t1) return;
  const age = t - K.t0, s0 = age < 0.034 ? 3 : age < 0.067 ? 1 : 0;
  const cx = (str, s, y, col, sh) => loud(ctx, str, Math.round((W - textW(str, s)) / 2), y, s, col, sh);
  cx(K.part, 16 + s0, 420, C.white, '#3a3f4c');
  if (age > 0.4) {
    const w = textW('COMING SOON', 10) + 80, x = Math.round((W - w) / 2), first = age < 0.434;
    ctx.save(); ctx.translate(W / 2, 680); ctx.rotate(-0.03); ctx.translate(-W / 2, -680);
    plate(ctx, x, 610, w, 140, first ? C.white : C.yellow, { border: 6, shadow: 12 });
    text(ctx, 'COMING SOON', x + 40, 640, 10, C.dark);
    ctx.restore();
  }
  if (age > 0.8) K.teaser.forEach((ln, i) => cx(ln, 6, 850 + i * 70, i ? C.yellow : C.white, null));
  if (age > 1.2) { const f = 'FOLLOW SO YOU DON\'T MISS IT', w = textW(f, 4) + 56, x = Math.round((W - w) / 2); plate(ctx, x, 1060, w, 72, C.ink, { border: 4, shadow: 8, stroke: C.cyan }); text(ctx, f, x + 28, 1080, 4, C.cyan); }
}

export function drawPartHud(ctx, t, state, PART, opts = {}) {
  ctx.imageSmoothingEnabled = false;
  if (state.dim) { ctx.fillStyle = `rgba(6,7,12,${state.dim})`; ctx.fillRect(0, 0, W, H); }
  impact(ctx, t, PART);
  labels(ctx, t, state, PART);
  board(ctx, t, PART);
  lists(ctx, t, PART);
  phone(ctx, t, PART);
  mapPanel(ctx, t, PART);
  cards(ctx, t, PART);
  flagBar(ctx, t, PART);
  lower(ctx, t, PART);
  facts(ctx, t, PART);
  pops(ctx, t, PART);
  card(ctx, t, PART);
  title(ctx, t, PART);
  banner(ctx, t, PART);
  topBar(ctx, t, PART);
  if (opts.watermark) text(ctx, opts.watermark, W - 30 - textW(opts.watermark, 2), 60, 2, '#6a7080');
}
