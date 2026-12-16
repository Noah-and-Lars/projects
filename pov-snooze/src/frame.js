// Draws one frame: the 3D view through your eyes, the sleepy-eye effects (soft glow, blurry edges,
// dark corners, eyelids), then everything on top: the title, the snooze counter in the corner, the big
// call-outs, the reveal, the question at the end and the subtitles.
// Words stay out of the right 12% (x > 950) and the bottom 18% (y > 1574): Instagram's buttons and caption.
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeOut, bump, text, textW, rr, wrap, hash } from './kit.js';
import { SUBS, CALLOUTS, REVEAL, QUESTION, SNOOZES, LAPSE, sceneAt, loopT, daysAt, MIN_PER_DAY, DURATION } from './timeline.js';
import { shotAt } from './shots.js';
import { calendar } from './outside.js';

const W = 1080, H = 1920, MIDX = 475;          // words are centred on the part of the screen clear of Instagram's buttons
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const T1 = mk(W, H), SMALL = mk(270, 480), MASK = mk(W, H);
const t1 = T1.getContext('2d'), sm = SMALL.getContext('2d'), mask = MASK.getContext('2d');
const YEL = '#ffd23f', INK = '#1d1b2e', PLATE = 'rgba(22,24,40,0.86)';

// ---------------- the title (frame 0 .. 2.2 s) ----------------
function title(ctx, t) {
  const a = 1 - seg(t, 2.05, 2.25);
  if (a <= 0 || t >= 3) return;
  ctx.save(); ctx.globalAlpha = a;
  let F1 = 78, F2 = 78;
  const l1 = 'POV: you hit snooze', hi = '3 times', rest = ' every morning';
  let w1 = textW(ctx, l1, F1, 800), wh = textW(ctx, hi, F2, 900), wr = textW(ctx, rest, F2, 800);
  const fit = Math.min(1, 800 / Math.max(w1, wh + 28 + wr));
  F1 *= fit; F2 *= fit; w1 *= fit; wh *= fit; wr *= fit;
  const w = Math.max(w1, wh + 28 + wr) + 76, h = 232, x = MIDX - w / 2, y = 300;
  const pop = 1 + 0.06 * (1 - easeOut(seg(t, 0, 0.3))) + 0.025 * bump(t, 0.42, 0.47, 0.5, 0.65);
  ctx.translate(MIDX, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 34, PLATE);
  ctx.shadowColor = 'transparent';
  text(ctx, l1, MIDX, y + 70, { size: F1, weight: 800, color: '#ffffff' });
  const x2 = MIDX - (wh + 28 + wr) / 2;
  rr(ctx, x2, y + 118, wh + 28, F2 * 1.22, 20, YEL);
  text(ctx, hi, x2 + 14, y + 118 + F2 * 0.62, { size: F2, weight: 900, color: INK, align: 'left' });
  text(ctx, rest, x2 + wh + 28, y + 118 + F2 * 0.62, { size: F2, weight: 800, color: '#ffffff', align: 'left' });
  ctx.restore();
}

// ---------------- the snooze counter, top left ----------------
const fmtInt = (n) => Math.round(n).toLocaleString('en-US');
function counterAt(t) {
  const sc = sceneAt(t);
  if (sc.id === 'again') return null;
  if (sc.id === 'snooze') {
    const done = SNOOZES.filter((s) => t >= s.slam + 0.06);
    if (!done.length) return null;
    const last = done[done.length - 1];
    return { big: `+${last.add} MIN`, small: 'SNOOZED TODAY', popAt: last.slam + 0.06 };
  }
  const d = daysAt(Math.min(t, LAPSE.end));
  const mornings = Math.max(1, Math.ceil(d - 1e-6));
  const mins = MIN_PER_DAY * mornings, hours = mins / 60, days = hours / 24;
  const year = Math.min(LAPSE.years, Math.floor((d - 1e-6) / 365) + 1);
  const cal = calendar(d);
  let big;
  if (d <= 365 + 1e-6) big = mins < 60 ? `+${mins} MIN` : hours < 10 ? `+${Math.floor(hours)} H ${mins % 60 ? `${mins % 60} MIN` : ''}`.trim() : `+${Math.floor(hours)} HOURS`;
  else big = days < 10 ? `+${days.toFixed(1)} DAYS` : `+${fmtInt(days)} DAYS`;
  const small = d <= 365 + 1e-6 && t < LAPSE.yearEnd ? `SNOOZED · ${cal.label}` : `SNOOZED · YEAR ${year}`;
  const popAt = t >= LAPSE.yearEnd && t < LAPSE.yearEnd + 0.4 ? LAPSE.yearEnd : t >= LAPSE.end && t < LAPSE.end + 0.4 ? LAPSE.end : null;
  return { big, small, popAt };
}
function counter(ctx, t) {
  const c = counterAt(t);
  if (!c) return;
  const pop = c.popAt != null ? 1 + 0.16 * (1 - easeOut(seg(t, c.popAt, c.popAt + 0.3))) : 1;
  const fade = sceneAt(t).id === 'reveal' ? 1 - seg(t, 21.6, 21.95) : 1;
  const x = 46, y = 112;
  const w = Math.max(340, textW(ctx, c.big, 66, 900) + 60, textW(ctx, c.small, 24, 700, 2) + 60), h = 150;
  ctx.save(); ctx.globalAlpha = fade;
  ctx.translate(x, y); ctx.scale(pop, pop);
  rr(ctx, 0, 0, w, h, 26, 'rgba(22,24,40,0.82)');
  // a tiny clock icon
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(42, 40, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(42, 40); ctx.lineTo(42, 31); ctx.moveTo(42, 40); ctx.lineTo(49, 43); ctx.stroke();
  text(ctx, c.small, 66, 41, { size: 24, weight: 700, color: 'rgba(255,255,255,0.8)', align: 'left', spacing: 2 });
  text(ctx, c.big, 28, 106, { size: 66, weight: 900, color: YEL, align: 'left' });
  ctx.restore();
}

// a "+5 MIN" that pops up from the phone at each slam
function slamPop(ctx, t, anchor) {
  if (!anchor) return;
  const u = loopT(t);
  for (const s of SNOOZES) {
    const k = u - s.slam;
    if (k < 0 || k > 0.75) continue;
    const a = 1 - seg(k, 0.5, 0.75), yy = Math.min(anchor.y - 200, 1180) - 120 * easeOut(seg(k, 0, 0.75));
    const sc = 1 + 0.3 * (1 - easeOut(seg(k, 0, 0.15)));
    ctx.save(); ctx.globalAlpha = a; ctx.translate(clamp(anchor.x, 220, 730), yy); ctx.scale(sc, sc);
    const s1 = '+5 MIN', tw = textW(ctx, s1, 58, 900);
    rr(ctx, -tw / 2 - 22, -42, tw + 44, 84, 24, YEL);
    text(ctx, s1, 0, 2, { size: 58, weight: 900, color: INK });
    ctx.restore();
  }
}

// ---------------- the big call-outs in the middle ----------------
function callouts(ctx, t) {
  for (const c of CALLOUTS) {
    if (t < c.t || t >= c.end) continue;
    const inn = easeOut(seg(t, c.t, c.t + 0.18)), out = seg(t, c.end - 0.15, c.end);
    const S = c.small ? 62 : 92;
    const wp = c.pre ? textW(ctx, c.pre, S, 800) : 0, wh = textW(ctx, c.hi, S, 900), wq = c.post ? textW(ctx, c.post, S, 800) : 0;
    const tw = wp + wh + 32 + wq, w = tw + 72, h = S * 1.75;
    ctx.save(); ctx.globalAlpha = 1 - out;
    const sc = lerp(1.35, 1, inn);
    ctx.translate(MIDX, c.y); ctx.scale(sc, sc);
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
    rr(ctx, -w / 2, -h / 2, w, h, 30, PLATE);
    ctx.shadowColor = 'transparent';
    let x = -tw / 2;
    if (c.pre) { text(ctx, c.pre, x, 2, { size: S, weight: 800, color: '#ffffff', align: 'left' }); x += wp; }
    rr(ctx, x, -S * 0.62, wh + 32, S * 1.24, 18, YEL);
    text(ctx, c.hi, x + 16, 2, { size: S, weight: 900, color: INK, align: 'left' }); x += wh + 32;
    if (c.post) text(ctx, c.post, x, 2, { size: S, weight: 800, color: '#ffffff', align: 'left' });
    ctx.restore();
  }
}

// ---------------- the reveal: 8 MONTHS OF YOUR LIFE, and eight calendar pages ----------------
function reveal(ctx, t) {
  if (t < REVEAL.big || t >= 22.0) return;
  const out = seg(t, 21.75, 22.0);
  ctx.save(); ctx.globalAlpha = 1 - out;
  // "8 MONTHS" slams in
  {
    const k = seg(t, REVEAL.big, REVEAL.big + 0.22), sc = lerp(1.6, 1, easeOut(k)) + 0.03 * Math.sin(t * 3);
    ctx.save(); ctx.globalAlpha *= ease(seg(t, REVEAL.big, REVEAL.big + 0.08));
    ctx.translate(MIDX, 560); ctx.scale(sc, sc); ctx.rotate(-0.03);
    const s1 = '8 MONTHS', S = 150, tw = textW(ctx, s1, S, 900);
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 12;
    rr(ctx, -tw / 2 - 40, -S * 0.72, tw + 80, S * 1.44, 36, YEL);
    ctx.shadowColor = 'transparent';
    text(ctx, s1, 0, 6, { size: S, weight: 900, color: INK });
    ctx.restore();
  }
  // "OF YOUR LIFE"
  {
    const k = seg(t, REVEAL.sub, REVEAL.sub + 0.2);
    if (k > 0) {
      ctx.save(); ctx.globalAlpha *= ease(k);
      ctx.translate(MIDX, 742 + 30 * (1 - easeOut(k)));
      text(ctx, 'OF YOUR LIFE', 0, 0, { size: 84, weight: 900, color: '#ffffff' });
      ctx.restore();
    }
  }
  // eight calendar pages, one after another
  const TW = 172, TH = 150, GAP = 22, x0 = MIDX - (4 * TW + 3 * GAP) / 2;
  for (let i = 0; i < 8; i++) {
    const t0 = REVEAL.tiles + i * REVEAL.tileGap, k = seg(t, t0, t0 + 0.18);
    if (k <= 0) continue;
    const x = x0 + (i % 4) * (TW + GAP), y = 860 + Math.floor(i / 4) * (TH + GAP);
    const sc = lerp(1.5, 1, easeOut(k));
    ctx.save(); ctx.globalAlpha *= ease(k);
    ctx.translate(x + TW / 2, y + TH / 2); ctx.scale(sc, sc); ctx.rotate((hash(i) - 0.5) * 0.08);
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    rr(ctx, -TW / 2, -TH / 2, TW, TH, 16, '#fffaf0');
    ctx.shadowColor = 'transparent';
    rr(ctx, -TW / 2, -TH / 2, TW, 38, [16, 16, 0, 0], '#ff6b5b');
    for (const rx of [-40, 40]) rr(ctx, rx - 5, -TH / 2 - 10, 10, 22, 5, '#5a5070');
    text(ctx, `MONTH ${i + 1}`, 0, -TH / 2 + 20, { size: 21, weight: 800, color: '#ffffff', spacing: 1 });
    for (let r = 0; r < 4; r++) for (let q = 0; q < 7; q++) rr(ctx, -TW / 2 + 16 + q * 21, -TH / 2 + 50 + r * 23, 16, 16, 4, '#b8a6e0');
    text(ctx, 'z z z', 0, 26, { size: 40, weight: 900, color: '#5a3f9e' });
    ctx.restore();
  }
  ctx.restore();
}

// ---------------- the question over the alarm ringing again ----------------
function question(ctx, t) {
  if (t < QUESTION.t) return;
  const k = easeOut(seg(t, QUESTION.t, QUESTION.t + 0.25));
  const S = 76, l1 = 'HOW MANY TIMES', p1 = 'DO YOU ', p2 = 'SNOOZE', p3 = '? 👇';
  const w1 = textW(ctx, l1, S, 900), wa = textW(ctx, p1, S, 900), wb = textW(ctx, p2, S, 900), wc = textW(ctx, p3, S, 900);
  const w = Math.max(w1, wa + wb + wc) + 80, h = 236, y = 214;
  ctx.save(); ctx.globalAlpha = ease(seg(t, QUESTION.t, QUESTION.t + 0.12));
  const sc = lerp(1.3, 1, k) + 0.015 * Math.sin((t - QUESTION.t) * 5);
  ctx.translate(MIDX, y + h / 2); ctx.scale(sc, sc); ctx.translate(-MIDX, -(y + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, MIDX - w / 2, y, w, h, 34, PLATE);
  ctx.shadowColor = 'transparent';
  text(ctx, l1, MIDX, y + 72, { size: S, weight: 900, color: '#ffffff' });
  const x = MIDX - (wa + wb + wc) / 2;
  text(ctx, p1, x, y + 164, { size: S, weight: 900, color: '#ffffff', align: 'left' });
  text(ctx, p2, x + wa, y + 164, { size: S, weight: 900, color: YEL, align: 'left' });
  text(ctx, p3, x + wa + wb, y + 164, { size: S, weight: 900, color: '#ffffff', align: 'left' });
  ctx.restore();
}

// ---------------- subtitles (plain, like the 1-hour-sleep video) ----------------
function subtitle(ctx, t) {
  const s = SUBS.find((x) => t >= x.t && t < x.end);
  if (!s) return;
  const a = ease(seg(t, s.t, s.t + 0.1)) * (1 - seg(t, s.end - 0.1, s.end));
  const size = 50, lines = wrap(ctx, s.text, size, 700, 860);
  const lh = 70, w = Math.max(...lines.map((l) => textW(ctx, l, size, 700))) + 64, h = lines.length * lh + 34;
  const y = 1500 - h;
  ctx.save(); ctx.globalAlpha = a;
  rr(ctx, MIDX - w / 2, y, w, h, 20, 'rgba(10,10,16,0.72)');
  lines.forEach((l, i) => text(ctx, l, MIDX, y + 17 + lh / 2 + i * lh, { size, weight: 700, color: '#ffffff' }));
  ctx.restore();
}

// "z z z" drifting up while your eyes are shut
function zzz(ctx, t, lids) {
  if (lids > 0.08) return;
  const a = 1 - lids / 0.08;
  ctx.save(); ctx.globalAlpha = 0.75 * a;
  for (let i = 0; i < 3; i++) {
    const ph = (t * 0.9 + i / 3) % 1;
    text(ctx, 'z', 560 + i * 34 + 20 * Math.sin(ph * 6), 1000 - ph * 260, { size: 54 + i * 16, weight: 900, color: '#cfc6ff', a: Math.sin(Math.PI * ph) });
  }
  ctx.restore();
}

// eyelids: black closing in from the top and bottom, with a soft warm edge
function lids(ctx, o) {
  if (o >= 0.999) return;
  const k = clamp(o);
  const open = lerp(0, 1300, k);
  ctx.save();
  ctx.shadowColor = 'rgba(40,8,6,0.9)'; ctx.shadowBlur = 60;
  ctx.fillStyle = '#060303';
  const curve = (top) => {
    ctx.beginPath();
    const yc = H / 2 + (top ? -open : open), sag = 40 + 220 * (1 - k);
    const ye = top ? -400 : H + 400;
    ctx.moveTo(-100, ye); ctx.lineTo(-100, yc + (top ? sag : -sag));
    ctx.quadraticCurveTo(W / 2, yc + (top ? -sag : sag), W + 100, yc + (top ? sag : -sag));
    ctx.lineTo(W + 100, ye); ctx.closePath(); ctx.fill();
  };
  curve(true); curve(false);
  if (k < 0.02) { ctx.shadowBlur = 0; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}

// ---------------- the picture ----------------
const tmpV = new THREE.Vector3();
export function drawFrame(ctx, t, opts, world) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
  const S = shotAt(t);
  if (opts.cam) Object.assign(S.cam, opts.cam(S));
  if (opts.noHands) { S.R = { hide: true }; S.L = { hide: true }; }
  if (opts.fov) S.fov = opts.fov;
  const { renderer, stage } = world;
  stage.apply(S);
  renderer.render(stage.scene, stage.camera);
  const fx = { ...S.fx, ...(opts.fx ?? {}) };
  // where the phone is on screen (for the "+5 MIN" pop)
  let anchor = null;
  if (S.props.phone) { tmpV.copy(S.props.phone.pos).project(stage.camera); anchor = { x: (tmpV.x + 1) / 2 * W, y: (1 - tmpV.y) / 2 * H }; }
  // 1. colour
  t1.filter = `saturate(${fx.sat})`;
  t1.drawImage(renderer.domElement, 0, 0, W, H);
  t1.filter = 'none';
  ctx.drawImage(T1, 0, 0);
  // 2. a soft glow over everything (the cosy, soft-lit look)
  sm.filter = 'blur(3px)'; sm.drawImage(T1, 0, 0, 270, 480); sm.filter = 'none';
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.1; ctx.drawImage(SMALL, 0, 0, W, H); ctx.restore();
  // 3. sleepy eyes / speed: edges go blurry (and the whole view while the eyes are nearly shut)
  const sleepy = clamp((0.6 - fx.lids) / 0.6);
  if (fx.blur > 0.5 || sleepy > 0) {
    mask.setTransform(1, 0, 0, 1, 0, 0); mask.globalCompositeOperation = 'source-over'; mask.clearRect(0, 0, W, H);
    sm.filter = `blur(${(fx.blur + 10 * sleepy) / 3}px)`; sm.drawImage(T1, 0, 0, 270, 480); sm.filter = 'none';
    mask.drawImage(SMALL, 0, 0, W, H);
    mask.globalCompositeOperation = 'destination-in';
    const g = mask.createRadialGradient(W / 2, H / 2, lerp(330, 0, Math.max(sleepy, fx.dim > 0 ? 1 : 0)), W / 2, H / 2, lerp(1000, 500, sleepy));
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    mask.fillStyle = g; mask.fillRect(0, 0, W, H);
    ctx.drawImage(MASK, 0, 0);
  }
  // 4. dark corners, and the dimming behind the reveal
  const vg = ctx.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 1150);
  vg.addColorStop(0, 'rgba(10,6,16,0)'); vg.addColorStop(1, `rgba(10,6,16,${fx.vignette})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (fx.dim > 0) { ctx.fillStyle = `rgba(12,10,24,${fx.dim})`; ctx.fillRect(0, 0, W, H); }
  // 5. eyelids
  lids(ctx, fx.lids);
  if (opts.noText) return;
  zzz(ctx, t, fx.lids);
  title(ctx, t); counter(ctx, t); slamPop(ctx, t, anchor); callouts(ctx, t); reveal(ctx, t); question(ctx, t); subtitle(ctx, t);
}
export { DURATION };
