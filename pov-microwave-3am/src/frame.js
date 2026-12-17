// Draws one frame: the 3D view through your eyes, a soft glow, dark corners, blinks, then everything on top
// (the title, plain subtitles, comic sound words, the follow tag, the comment prompt).
import { clamp, lerp, seg, ease, easeOut, text, textW, rr, wrap, record, BOXES, SANS } from './kit.js';
import { SUBS, PROMPT, FOLLOW, POPS, sceneAt, DURATION } from './timeline.js';
import { shotAt } from './shots.js';

const W = 1080, H = 1920, MIDX = 475;          // words are centred on the part of the screen clear of Instagram's buttons
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const T1 = mk(W, H), SMALL = mk(270, 480);
const t1 = T1.getContext('2d'), sm = SMALL.getContext('2d');

// ---------------- overlays ----------------
function title(ctx, t) {
  const a = 1 - seg(t, 2.1, 2.3);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const l1 = 'POV: it\'s 3 AM', l2 = 'and you\'re', l3 = 'STARVING';
  const F1 = 68, F3 = 86;
  const w = Math.max(textW(ctx, l1, F1, 800), textW(ctx, l3, F3, 900) + 40) + 76, h = 318, x = MIDX - w / 2, y = 150;
  const pop = 1 + 0.08 * (1 - easeOut(seg(t, 0, 0.28)));
  const shake = 7 * Math.exp(-t * 9) * Math.sin(t * 70);
  ctx.translate(MIDX + shake, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 34, 'rgba(16,18,34,0.88)');
  ctx.shadowColor = 'transparent';
  text(ctx, l1, MIDX, y + 66, { size: F1, weight: 800, color: '#ffffff' });
  text(ctx, l2, MIDX, y + 146, { size: F1, weight: 800, color: '#ffffff' });
  const w3 = textW(ctx, l3, F3, 900);
  rr(ctx, MIDX - w3 / 2 - 24, y + 190, w3 + 48, 108, 20, '#ffd23f');
  text(ctx, l3, MIDX, y + 246, { size: F3, weight: 900, color: '#1d1b2e', spacing: 2 });
  ctx.restore();
}

function subtitle(ctx, t) {
  const s = SUBS.find((x) => t >= x.t && t < x.end);
  if (!s) return;
  const a = ease(seg(t, s.t, s.t + 0.1)) * (1 - seg(t, s.end - 0.1, s.end));
  const size = s.voice ? 58 : s.sfx ? 46 : 52, weight = s.sfx || s.voice ? 800 : 700, lines = wrap(ctx, s.text, size, weight, 840);
  const words = s.text.split(' ').filter(Boolean);
  const shown = s.rate ? Math.min(words.length, 1 + Math.floor((t - s.t) / s.rate)) : words.length;
  const lh = 70, w = Math.max(...lines.map((l) => textW(ctx, l, size, weight))) + 64, h = lines.length * lh + 34;
  const y = 1480 - h;
  ctx.save(); ctx.globalAlpha = a;
  rr(ctx, MIDX - w / 2, y, w, h, 20, 'rgba(10,10,16,0.74)');
  let left = shown;
  lines.forEach((l, i) => {
    const ws = l.split(' ').filter(Boolean); const vis = ws.slice(0, Math.max(0, left)).join(' '); left -= ws.length;
    const full = textW(ctx, l, size, weight);
    if (vis) text(ctx, vis, MIDX - full / 2, y + 17 + lh / 2 + i * lh, { size, weight, color: s.voice ? '#9fd8ff' : s.sfx ? '#ffd23f' : '#ffffff', align: 'left', spacing: s.sfx || s.voice ? 2 : 0 });
  });
  ctx.restore();
}

// comic sound words ("creak", "BEEP!") that pop up where the sound comes from: yellow with a dark outline
function pops(ctx, t) {
  for (const p of POPS) {
    if (t < p.t || t >= p.end) continue;
    const u = t - p.t;
    const a = ease(seg(u, 0, 0.06)) * (1 - seg(t, p.end - 0.12, p.end));
    const sc = 1 + 0.25 * (1 - easeOut(seg(u, 0, 0.16)));
    const rot = p.rot + (p.wobble ? 0.035 * Math.sin(t * 31) : 0);
    const jx = p.wobble ? 4 * Math.sin(t * 43) : 0, jy = p.wobble ? 3 * Math.sin(t * 37 + 1) : 0;
    ctx.save(); ctx.globalAlpha = a;
    ctx.translate(p.x + jx, p.y + jy); ctx.rotate(rot); ctx.scale(sc, sc);
    ctx.font = `900 ${p.size}px ${SANS}`; ctx.letterSpacing = '2px'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(p.text).width;
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(8, p.size * 0.16);
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    ctx.strokeStyle = '#1d1b2e'; ctx.strokeText(p.text, 0, 0);
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = '#ffd23f'; ctx.fillText(p.text, 0, 0);
    record(ctx, -w / 2 - ctx.lineWidth / 2, -p.size * 0.62, w + ctx.lineWidth, p.size * 1.24, p.text);
    ctx.restore();
  }
}

// "WHAT WOULD YOU DO? 👇" over the darkened, frozen shot
function promptCard(ctx, t) {
  if (t < PROMPT.t || t >= PROMPT.end) return;
  const u = t - PROMPT.t;
  const a = ease(seg(u, 0, 0.18)) * (1 - seg(t, PROMPT.end - 0.08, PROMPT.end));
  const S = 74, lh = 92;
  const pop = 1 + 0.05 * (1 - easeOut(seg(u, 0, 0.3)));
  const w = Math.max(...PROMPT.lines.map((l) => textW(ctx, l, S, 900))) + 80, h = PROMPT.lines.length * lh + 56, y = 300;
  ctx.save(); ctx.globalAlpha = a;
  ctx.translate(MIDX, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, MIDX - w / 2, y, w, h, 34, '#ffd23f');
  ctx.shadowColor = 'transparent';
  PROMPT.lines.forEach((l, i) => text(ctx, l, MIDX, y + 30 + lh / 2 + i * lh + 4, { size: S, weight: 900, color: '#1d1b2e' }));
  ctx.restore();
}

// "FOLLOW FOR MORE": a small plate that slides in from the left and fades out
function followTag(ctx, t) {
  if (t < FOLLOW.t || t >= FOLLOW.end) return;
  const inn = easeOut(seg(t, FOLLOW.t, FOLLOW.t + 0.35)), out = seg(t, FOLLOW.end - 0.35, FOLLOW.end);
  const a = inn * (1 - out);
  const size = 34, tw = textW(ctx, FOLLOW.text, size, 800, 1), w = tw + 108, h = 72, x = 48 - (1 - inn) * 40, y = 120;
  ctx.save(); ctx.globalAlpha = a;
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  rr(ctx, x, y, w, h, 36, 'rgba(16,18,34,0.84)');
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x + 38, y + h / 2, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d1b2e'; ctx.fillRect(x + 29, y + h / 2 - 3, 18, 6); ctx.fillRect(x + 35, y + h / 2 - 9, 6, 18);
  text(ctx, FOLLOW.text, x + 72, y + h / 2 + 1, { size, weight: 800, color: '#ffffff', align: 'left', spacing: 1 });
  ctx.restore();
}

// eyelids for quick blinks: black closing in from the top and bottom
function lids(ctx, o) {
  if (o >= 0.999) return;
  const k = clamp(o);
  const open = lerp(0, 1300, k);
  ctx.save();
  ctx.shadowColor = 'rgba(10,6,16,0.9)'; ctx.shadowBlur = 60;
  ctx.fillStyle = '#05040a';
  const curve = (top) => {
    ctx.beginPath();
    const yc = H / 2 + (top ? -open : open), sag = 40 + 220 * (1 - k);
    const ye = top ? -400 : H + 400;
    ctx.moveTo(-100, ye); ctx.lineTo(-100, yc + (top ? sag : -sag));
    ctx.quadraticCurveTo(W / 2, yc + (top ? -sag : sag), W + 100, yc + (top ? sag : -sag));
    ctx.lineTo(W + 100, ye); ctx.closePath(); ctx.fill();
  };
  curve(true); curve(false);
  ctx.restore();
}

export function overlays(ctx, t) { title(ctx, t); followTag(ctx, t); pops(ctx, t >= 24.6 ? t - 25 : t); subtitle(ctx, t); promptCard(ctx, t); }

// ---------------- the picture ----------------
export function drawFrame(ctx, t, opts, world) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
  if (opts.overlayOnly) { ctx.clearRect(0, 0, W, H); overlays(ctx, t); return; }
  const S = shotAt(t);
  if (opts.cam) Object.assign(S.cam, opts.cam(S));
  if (opts.noHands) { S.R = { hide: true }; S.L = { hide: true }; S.props = {}; }
  if (opts.fov) S.fov = opts.fov;
  if (opts.light) Object.assign(S.light[S.room === 'bed' ? 'bed' : 'house'], opts.light);
  const { renderer, stage } = world;
  stage.apply(S);
  renderer.render(stage.scene, stage.camera);
  const fx = { ...S.fx, ...(opts.fx ?? {}) };
  t1.filter = `saturate(${fx.sat})`;
  t1.drawImage(renderer.domElement, 0, 0, W, H);
  t1.filter = 'none';
  ctx.drawImage(T1, 0, 0);
  // a soft glow over everything (the cosy, soft-lit look of the series)
  sm.filter = 'blur(3px)'; sm.drawImage(T1, 0, 0, 270, 480); sm.filter = 'none';
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.14; ctx.drawImage(SMALL, 0, 0, W, H); ctx.restore();
  // dark corners (night), and the dim behind the comment prompt
  const vg = ctx.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 1150);
  vg.addColorStop(0, 'rgba(6,6,16,0)'); vg.addColorStop(1, `rgba(6,6,16,${fx.vignette})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (fx.dim > 0) { ctx.fillStyle = `rgba(6,6,16,${fx.dim})`; ctx.fillRect(0, 0, W, H); }
  lids(ctx, fx.lids);
  if (opts.noText) return;
  overlays(ctx, t);
}
export { DURATION, sceneAt, BOXES };
