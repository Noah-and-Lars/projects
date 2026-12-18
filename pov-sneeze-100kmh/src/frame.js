// Draws one frame: the 3D view through your eyes, the eye effects (watery blur, dark corners, eyelids)
// and the words on top: title, subtitles, AH-CHOO!, the sneeze speed readout, the follow tag, the news
// banner, the real numbers and the question.
import { clamp, lerp, seg, ease, easeOut, text, textW, rr, wrap } from './kit.js';
import { SUBS, CHOOS, READOUT, FOLLOW, BANNER, FACT, ASK, SPEEDS, DURATION } from './timeline.js';
import { shotAt } from './shots.js';

const W = 1080, H = 1920, MIDX = 475;          // words centred on the part of the screen clear of Instagram's buttons
const RIGHT = 950, BOTTOM = 1574;              // nothing written right of / below these (right 12%, bottom 18%)
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const T1 = mk(W, H), SMALL = mk(270, 480), MASK = mk(W, H);
const t1 = T1.getContext('2d'), sm = SMALL.getContext('2d'), mask = MASK.getContext('2d');
const EMOJI = '"Noto Color Emoji"';

function plate(ctx, x, y, w, h, a = 0.88, r = 34) {
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, r, `rgba(16,18,30,${a})`); ctx.restore();
}
function emoji(ctx, ch, x, y, size) { ctx.save(); ctx.font = `${size}px ${EMOJI}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(ch, x, y); ctx.restore(); }
function fitSize(ctx, s, size, weight, maxW) { const w = textW(ctx, s, size, weight); return w > maxW ? size * maxW / w : size; }

// ---------------- the title (frame 0) ----------------
function title(ctx, t) {
  const a = 1 - seg(t, 1.75, 1.95);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const l1 = 'WHAT IF YOUR SNEEZE', l2 = 'WAS ', l3 = '100 KM/H', l4 = '?';
  const F1 = 66, F3 = 92;
  const w2 = textW(ctx, l2, F3, 900), w3 = textW(ctx, l3, F3, 900), w4 = textW(ctx, l4, F3, 900);
  const w = Math.max(textW(ctx, l1, F1, 900), w2 + w3 + w4 + 40) + 80, h = 262, x = MIDX - w / 2, y = 150;
  const pop = 1 + 0.07 * (1 - easeOut(seg(t, 0, 0.28)));
  ctx.translate(MIDX, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
  plate(ctx, x, y, w, h, 0.9);
  text(ctx, l1, MIDX, y + 72, { size: F1, weight: 900 });
  const x2 = MIDX - (w2 + w3 + w4 + 32) / 2;
  text(ctx, l2, x2, y + 182, { size: F3, weight: 900, align: 'left' });
  rr(ctx, x2 + w2 - 6, y + 128, w3 + 32, 106, 20, '#ffd23f');
  text(ctx, l3, x2 + w2 + 10, y + 184, { size: F3, weight: 900, color: '#1d1b2e', align: 'left' });
  text(ctx, l4, x2 + w2 + w3 + 32, y + 182, { size: F3, weight: 900, align: 'left' });
  ctx.restore();
}

// ---------------- subtitles (inner thoughts) ----------------
function subtitle(ctx, t) {
  const s = SUBS.find((x) => t >= x.t && t < x.end);
  if (!s) return;
  const a = ease(seg(t, s.t, s.t + 0.12)) * (1 - seg(t, s.end - 0.12, s.end));
  const size = s.size ?? 50, lines = wrap(ctx, s.text, size, 700, 820);
  const grow = s.size ? 1 + 0.08 * (1 - easeOut(seg(t, s.t, s.t + 0.25))) : 1;
  const lh = size * 1.4, w = Math.max(...lines.map((l) => textW(ctx, l, size, 700))) + 64, h = lines.length * lh + 34;
  const y = 1555 - h;
  ctx.save(); ctx.globalAlpha = a;
  ctx.translate(MIDX, y + h / 2); ctx.scale(grow, grow); ctx.translate(-MIDX, -(y + h / 2));
  rr(ctx, MIDX - w / 2, y, w, h, 20, 'rgba(10,10,16,0.74)');
  lines.forEach((l, i) => text(ctx, l, MIDX, y + 17 + lh / 2 + i * lh, { size, weight: 700 }));
  ctx.restore();
}

// ---------------- AH-CHOO! (bigger every time) ----------------
function choo(ctx, t) {
  const c = CHOOS.find((x) => t >= x.t && t < x.end);
  if (!c) return;
  const word = ['achoo.', 'AH-CHOOO!', 'AH-CHOOOOOO!!'][c.n - 1];   // small, bigger, huge
  const inn = easeOut(seg(t, c.t, c.t + 0.12)), out = seg(t, c.end - 0.3, c.end);
  const F = fitSize(ctx, word, [86, 140, 170][c.n - 1], 900, 840);
  const s = lerp(0.55, 1, inn);
  const shake = 12 * Math.exp(-(t - c.t) * 7) * Math.sin((t - c.t) * 55);
  ctx.save(); ctx.globalAlpha = inn * (1 - out);
  ctx.translate(MIDX + shake, 900); ctx.scale(s, s); ctx.rotate([-0.05, 0.04, -0.07][c.n - 1]);
  ctx.font = `900 ${F}px Inter`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = 22; ctx.strokeStyle = '#12131c'; ctx.strokeText(word, 0, 0);
  ctx.fillStyle = '#ffffff'; ctx.fillText(word, 0, 0);
  ctx.restore();
}

// ---------------- the speed readout (like a speed camera's sign) ----------------
function readout(ctx, t) {
  const r = READOUT.find((x) => t >= x.t && t < x.end);
  if (!r) return;
  const inn = easeOut(seg(t, r.t, r.t + 0.2)), out = seg(t, r.end - 0.25, r.end);
  const v = Math.round(SPEEDS[r.n - 1] * easeOut(seg(t, r.t, r.t + 0.35)));
  const w = 560, h = 190, x = MIDX - w / 2, y = 250 - (1 - inn) * 30;
  ctx.save(); ctx.globalAlpha = inn * (1 - out);
  plate(ctx, x, y, w, h, 0.92, 28);
  rr(ctx, x + 14, y + 14, w - 28, h - 28, 20, null, '#ff6b5b', 4);
  text(ctx, 'SNEEZE SPEED', MIDX, y + 48, { size: 32, weight: 800, color: '#ff8a6b', spacing: 4 });
  const num = String(v), unit = ' KM/H', F = 96;
  const wn = textW(ctx, '100', F, 900), wu = textW(ctx, unit, 50, 900);
  text(ctx, num, MIDX - (wn + wu) / 2 + wn, y + 122, { size: F, weight: 900, color: '#ffd23f', align: 'right' });
  text(ctx, unit, MIDX - (wn + wu) / 2 + wn, y + 138, { size: 50, weight: 900, color: '#ffd23f', align: 'left' });
  if (r.n > 1) { rr(ctx, x + w - 92, y - 26, 104, 64, 32, '#ff6b5b'); text(ctx, `x${r.n}`, x + w - 40, y + 7, { size: 40, weight: 900 }); }
  ctx.restore();
}

// ---------------- FOLLOW FOR MORE: small plate top-left, slides in, fades out ----------------
function followTag(ctx, t) {
  if (t < FOLLOW.t || t >= FOLLOW.end) return;
  const inn = easeOut(seg(t, FOLLOW.t, FOLLOW.t + 0.35)), out = seg(t, FOLLOW.end - 0.35, FOLLOW.end);
  const size = 34, tw = textW(ctx, FOLLOW.text, size, 800, 1), w = tw + 108, h = 72, x = 48 - (1 - inn) * 40, y = 120;
  ctx.save(); ctx.globalAlpha = inn * (1 - out);
  rr(ctx, x, y, w, h, 36, 'rgba(16,18,30,0.86)');
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x + 38, y + h / 2, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d1b2e'; ctx.fillRect(x + 29, y + h / 2 - 3, 18, 6); ctx.fillRect(x + 35, y + h / 2 - 9, 6, 18);
  text(ctx, FOLLOW.text, x + 72, y + h / 2 + 1, { size, weight: 800, align: 'left', spacing: 1 });
  ctx.restore();
}

// ---------------- the news banner ----------------
function banner(ctx, t) {
  if (t < BANNER.t || t >= BANNER.end) return;
  const inn = easeOut(seg(t, BANNER.t, BANNER.t + 0.35)), out = seg(t, BANNER.end - 0.25, BANNER.end);
  const x = 48 - (1 - inn) * 950, y = 1250, w = 854;
  ctx.save(); ctx.globalAlpha = 1 - out;
  ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  rr(ctx, x, y + 64, w, 196, 14, '#ffffff');
  ctx.shadowColor = 'transparent';
  rr(ctx, x, y, 420, 76, 14, '#d62f2f');
  text(ctx, 'BREAKING NEWS', x + 210, y + 39, { size: 42, weight: 900, spacing: 2 });
  const pulse = 0.5 + 0.5 * Math.sin(t * 8);
  ctx.fillStyle = `rgba(255,255,255,${0.5 + 0.5 * pulse})`; ctx.beginPath(); ctx.arc(x + 452, y + 38, 12, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'LIVE', x + 474, y + 39, { size: 32, weight: 900, color: '#d62f2f', align: 'left' });
  text(ctx, 'LOCAL STUDENT SNEEZES,', x + 34, y + 130, { size: 54, weight: 900, color: '#16181e', align: 'left' });
  text(ctx, 'SCHOOL EVACUATED', x + 34, y + 205, { size: 54, weight: 900, color: '#d62f2f', align: 'left' });
  ctx.restore();
}

// ---------------- the real numbers, the question ----------------
function fact(ctx, t) {
  if (t < FACT.t || t >= FACT.end) return;
  const a = ease(seg(t, FACT.t, FACT.t + 0.25)) * (1 - seg(t, FACT.end - 0.3, FACT.end));
  const w = 850, h = 430, x = MIDX - w / 2, y = 130;
  ctx.save(); ctx.globalAlpha = a;
  plate(ctx, x, y, w, h, 0.9);
  rr(ctx, x + 40, y + 34, 220, 50, 25, '#7ddc7a');
  text(ctx, 'REAL LIFE', x + 150, y + 60, { size: 30, weight: 900, color: '#12131c', spacing: 2 });
  text(ctx, 'REAL SNEEZES ARE', MIDX, y + 140, { size: 56, weight: 800, color: '#e9e6f2' });
  const s = 1 + 0.1 * (1 - easeOut(seg(t, FACT.t + 0.3, FACT.t + 0.6)));
  ctx.save(); ctx.translate(MIDX, y + 228); ctx.scale(s, s);
  const l = 'ABOUT 15-60 KM/H', tw = textW(ctx, l, 78, 900);
  rr(ctx, -tw / 2 - 22, -54, tw + 44, 108, 20, '#ffd23f');
  text(ctx, l, 0, 4, { size: 78, weight: 900, color: '#1d1b2e' });
  ctx.restore();
  const fa = ease(seg(t, FACT.t + 0.9, FACT.t + 1.2));
  text(ctx, 'Lab cameras: the air puff, about 16 km/h.', MIDX, y + 330, { size: 36, weight: 600, color: '#c9c6d6', a: fa });
  text(ctx, 'TV tests: about 60 km/h. Phew.', MIDX, y + 380, { size: 36, weight: 600, color: '#c9c6d6', a: fa });
  ctx.restore();
}
function ask(ctx, t) {
  if (t < ASK.t || t >= ASK.end) return;
  const a = ease(seg(t, ASK.t, ASK.t + 0.25)) * (1 - seg(t, ASK.end - 0.3, ASK.end));
  const pop = 1 + 0.08 * (1 - easeOut(seg(t, ASK.t, ASK.t + 0.3)));
  const w = 850, h = 230, x = MIDX - w / 2, y = 1250;
  ctx.save(); ctx.globalAlpha = a;
  ctx.translate(MIDX, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
  plate(ctx, x, y, w, h, 0.92);
  text(ctx, 'WHAT WOULD YOU', MIDX, y + 72, { size: 60, weight: 900 });
  const l2 = 'BLOW AWAY FIRST?', wl = textW(ctx, l2, 60, 900);
  text(ctx, l2, MIDX - 38, y + 156, { size: 60, weight: 900, color: '#ffd23f' });
  emoji(ctx, '👇', MIDX - 38 + wl / 2 + 12, y + 152 + 8 * Math.sin((t - ASK.t) * 6), 64);
  ctx.restore();
}

// eyelids: black closing in from the top and bottom
function lids(ctx, o) {
  if (o >= 0.999) return;
  const k = clamp(o), open = lerp(0, 1300, k);
  ctx.save();
  ctx.shadowColor = 'rgba(30,6,6,0.9)'; ctx.shadowBlur = 60; ctx.fillStyle = '#050304';
  const curve = (top) => {
    ctx.beginPath();
    const yc = H / 2 + (top ? -open : open), sag = 40 + 220 * (1 - k), ye = top ? -400 : H + 400;
    ctx.moveTo(-100, ye); ctx.lineTo(-100, yc + (top ? sag : -sag));
    ctx.quadraticCurveTo(W / 2, yc + (top ? -sag : sag), W + 100, yc + (top ? sag : -sag));
    ctx.lineTo(W + 100, ye); ctx.closePath(); ctx.fill();
  };
  curve(true); curve(false);
  if (k < 0.02) { ctx.shadowBlur = 0; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}

// ---------------- the picture ----------------
export function drawFrame(ctx, t, opts, world) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
  const S = shotAt(t);
  const fx = { ...S.fx, ...(opts.fx ?? {}) };
  if (opts.cam) Object.assign(S.cam, opts.cam(S));
  const { renderer, stage } = world;
  stage.apply(S);
  if (opts.noHands) { stage.hands.pose({ ...S, R: { hide: true }, L: { hide: true }, legs: null, props: {} }); }
  renderer.render(stage.scene, stage.camera);
  t1.filter = `saturate(${fx.sat})`; t1.drawImage(renderer.domElement, 0, 0, W, H); t1.filter = 'none';
  ctx.drawImage(T1, 0, 0);
  sm.filter = 'blur(3px)'; sm.drawImage(T1, 0, 0, 270, 480); sm.filter = 'none';
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.1; ctx.drawImage(SMALL, 0, 0, W, H); ctx.restore();
  // watery eyes before a sneeze: blurry edges
  const sleepy = clamp((0.6 - fx.lids) / 0.6);
  if (fx.blur > 0.5 || sleepy > 0) {
    mask.setTransform(1, 0, 0, 1, 0, 0); mask.globalCompositeOperation = 'source-over'; mask.clearRect(0, 0, W, H);
    sm.filter = `blur(${(fx.blur + 8 * sleepy) / 3}px)`; sm.drawImage(T1, 0, 0, 270, 480); sm.filter = 'none';
    mask.drawImage(SMALL, 0, 0, W, H);
    mask.globalCompositeOperation = 'destination-in';
    const g = mask.createRadialGradient(W / 2, H / 2, lerp(360, 60, sleepy), W / 2, H / 2, lerp(1000, 560, sleepy));
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    mask.fillStyle = g; mask.fillRect(0, 0, W, H);
    ctx.drawImage(MASK, 0, 0);
  }
  const vg = ctx.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 1150);
  vg.addColorStop(0, 'rgba(10,6,16,0)'); vg.addColorStop(1, `rgba(10,6,16,${fx.vignette})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  lids(ctx, fx.lids);
  if (opts.noText) return;
  title(ctx, t); subtitle(ctx, t); choo(ctx, t); readout(ctx, t); followTag(ctx, t); banner(ctx, t); fact(ctx, t); ask(ctx, t);
  if (opts.guides) { ctx.fillStyle = 'rgba(255,0,0,0.25)'; ctx.fillRect(RIGHT, 0, W - RIGHT, H); ctx.fillRect(0, BOTTOM, W, H - BOTTOM); }
}
export { DURATION };
