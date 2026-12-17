// Draws one frame: the 3D view through your eyes, a soft glow, dark corners, blinks, then everything on top
// (title, day counter, plain subtitles, fact cards, the OVERUSE label, the stamp, the follow tag, end lines).
import { clamp, lerp, seg, ease, easeOut, bump, text, textW, rr, wrap, BOXES } from './kit.js';
import { SUBS, FACTS, FOLLOW, OUCH, STAMP, END, sceneAt, dayAt, DURATION } from './timeline.js';
import { shotAt } from './shots.js';

const W = 1080, H = 1920, MIDX = 475;          // words are centred on the part of the screen clear of Instagram's buttons
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const T1 = mk(W, H), SMALL = mk(270, 480);
const t1 = T1.getContext('2d'), sm = SMALL.getContext('2d');
const YEL = '#ffd23f', INK = '#1d1b2e';

// ---------------- overlays ----------------
function title(ctx, t) {
  const a = 1 - seg(t, 2.15, 2.3);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const l1 = 'POV: you train upper body', l2 = 'EVERY DAY', l3 = 'for a year, no rest days';
  const F1 = 56, F2 = 92;
  const w = Math.max(textW(ctx, l1, F1, 800), textW(ctx, l3, F1, 800), textW(ctx, l2, F2, 900) + 40) + 70, h = 330, x = MIDX - w / 2, y = 140;
  const pop = 1 + 0.07 * (1 - easeOut(seg(t, 0, 0.28)));
  ctx.translate(MIDX, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 34, 'rgba(16,18,34,0.88)');
  ctx.shadowColor = 'transparent';
  text(ctx, l1, MIDX, y + 62, { size: F1, weight: 800, color: '#ffffff' });
  const w2 = textW(ctx, l2, F2, 900);
  rr(ctx, MIDX - w2 / 2 - 20, y + 108, w2 + 40, 112, 22, YEL);
  text(ctx, l2, MIDX, y + 166, { size: F2, weight: 900, color: INK });
  text(ctx, l3, MIDX, y + 272, { size: F1, weight: 800, color: '#ffffff' });
  ctx.restore();
}

// top-left: the day, and the rest days you took (always 0)
function counter(ctx, t) {
  const sc = sceneAt(t);
  if (t < 2.3 || t >= END.t) return;
  const pop = 1 + 0.1 * (1 - easeOut(seg(t, sc.t, sc.t + 0.3)));
  const x = 48, y = 112, w = 330, h = 150;
  ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop);
  rr(ctx, 0, 0, w, h, 26, 'rgba(16,18,34,0.82)');
  text(ctx, `DAY ${dayAt(t)}`, 28, 54, { size: 58, weight: 900, color: '#ffffff', align: 'left' });
  text(ctx, 'rest days taken:', 28, 112, { size: 28, weight: 600, color: 'rgba(255,255,255,0.75)', align: 'left' });
  text(ctx, '0', 300, 112, { size: 40, weight: 900, color: '#ff6b5b', align: 'right' });
  ctx.restore();
}

function subtitle(ctx, t) {
  const s = SUBS.find((x) => t >= x.t && t < x.end);
  if (!s) return;
  const a = ease(seg(t, s.t, s.t + 0.1)) * (1 - seg(t, s.end - 0.1, s.end));
  const size = 52, weight = 700, lines = wrap(ctx, s.text, size, weight, 840);
  const lh = 70, w = Math.max(...lines.map((l) => textW(ctx, l, size, weight))) + 64, h = lines.length * lh + 34;
  const y = s.top ? 640 : 1480 - h;
  ctx.save(); ctx.globalAlpha = a;
  rr(ctx, MIDX - w / 2, y, w, h, 20, 'rgba(10,10,16,0.74)');
  lines.forEach((l, i) => text(ctx, l, MIDX, y + 17 + lh / 2 + i * lh, { size, weight, color: '#ffffff' }));
  ctx.restore();
}

function factCard(ctx, t) {
  const f = FACTS.find((x) => t >= x.t && t < x.end);
  if (!f) return;
  const inn = easeOut(seg(t, f.t, f.t + 0.35)), out = seg(t, f.end - 0.2, f.end);
  const x = 48 + (1 - inn) * 40, y = f.y, w = 780, lh = 56, h = 100 + f.lines.length * lh;
  ctx.save(); ctx.globalAlpha = inn * (1 - out);
  ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, 26, '#fffaf0');
  ctx.shadowColor = 'transparent';
  rr(ctx, x, y, 14, h, 7, '#ff8a3d');
  const tw = textW(ctx, f.head, 26, 800, 2) + 32;
  rr(ctx, x + 40, y + 24, tw, 42, 21, '#ff8a3d');
  text(ctx, f.head, x + 40 + tw / 2, y + 46, { size: 26, weight: 800, color: '#ffffff', spacing: 2 });
  f.lines.forEach((l, i) => text(ctx, l, x + 42, y + 112 + i * lh, { size: 46, weight: 800, color: '#25233a', align: 'left' }));
  ctx.restore();
}

// "OVERUSE": a red tag with a line to the sore shoulder
function ouch(ctx, t, anchors) {
  if (t < OUCH.t || t >= OUCH.end) return;
  const a = easeOut(seg(t, OUCH.t, OUCH.t + 0.15)) * (1 - seg(t, OUCH.end - 0.15, OUCH.end));
  let [ax, ay] = anchors.ouch ?? [760, 1300];
  ax = clamp(ax, 120, 900); ay = clamp(ay, 600, 1500);
  const size = 46, tw = textW(ctx, OUCH.text, size, 900, 2) + 44, th = 76;
  const bx = clamp(ax - tw - 40, 60, 930 - tw), by = clamp(ay - 300, 560, 1200);
  ctx.save(); ctx.globalAlpha = a;
  ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(bx + tw / 2, by + th); ctx.lineTo(ax, ay); ctx.stroke();
  ctx.fillStyle = '#ff3b30'; ctx.beginPath(); ctx.arc(ax, ay, 12, 0, Math.PI * 2); ctx.fill();
  const pop = 1 + 0.12 * (1 - easeOut(seg(t, OUCH.t, OUCH.t + 0.2)));
  ctx.translate(bx + tw / 2, by + th / 2); ctx.scale(pop, pop); ctx.translate(-(bx + tw / 2), -(by + th / 2));
  rr(ctx, bx, by, tw, th, 18, '#ff3b30');
  text(ctx, OUCH.text, bx + tw / 2, by + th / 2 + 2, { size, weight: 900, color: '#ffffff', spacing: 2 });
  ctx.restore();
}

// the comic stamp when you look down
function stamp(ctx, t) {
  if (t < STAMP.t || t >= STAMP.end) return;
  const u = t - STAMP.t;
  const a = (1 - seg(t, STAMP.end - 0.15, STAMP.end));
  const s = lerp(1.18, 1, easeOut(seg(u, 0, 0.14)));
  ctx.save(); ctx.globalAlpha = a;
  ctx.translate(MIDX, 520); ctx.rotate(-0.08); ctx.scale(s, s);
  const size = 90, tw = textW(ctx, STAMP.text, size, 900, 2) + 60;
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
  rr(ctx, -tw / 2, -78, tw, 156, 26, YEL);
  ctx.shadowColor = 'transparent';
  rr(ctx, -tw / 2 + 10, -68, tw - 20, 136, 20, null, INK, 6);
  text(ctx, STAMP.text, 0, 4, { size, weight: 900, color: INK, spacing: 2 });
  ctx.restore();
  // small print under it
  const a2 = a * ease(seg(u, 0.35, 0.55));
  if (a2 > 0) {
    ctx.save(); ctx.globalAlpha = a2;
    const sw = textW(ctx, STAMP.small, 34, 700) + 40;
    rr(ctx, MIDX - sw / 2, 640, sw, 56, 16, 'rgba(16,18,34,0.8)');
    text(ctx, STAMP.small, MIDX, 669, { size: 34, weight: 700, color: '#ffffff' });
    ctx.restore();
  }
}

// "FOLLOW FOR MORE": a small plate that slides in from the left (under the day counter) and fades out
function followTag(ctx, t) {
  if (t < FOLLOW.t || t >= FOLLOW.end) return;
  const inn = easeOut(seg(t, FOLLOW.t, FOLLOW.t + 0.35)), out = seg(t, FOLLOW.end - 0.35, FOLLOW.end);
  const a = inn * (1 - out);
  const size = 34, tw = textW(ctx, FOLLOW.text, size, 800, 1), w = tw + 108, h = 72, x = 48 - (1 - inn) * 40, y = 286;
  ctx.save(); ctx.globalAlpha = a;
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  rr(ctx, x, y, w, h, 36, 'rgba(16,18,34,0.84)');
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = YEL; ctx.beginPath(); ctx.arc(x + 38, y + h / 2, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK; ctx.fillRect(x + 29, y + h / 2 - 3, 18, 6); ctx.fillRect(x + 35, y + h / 2 - 9, 6, 18);
  text(ctx, FOLLOW.text, x + 72, y + h / 2 + 1, { size, weight: 800, color: '#ffffff', align: 'left', spacing: 1 });
  ctx.restore();
}

// the two end lines over the dimmed shadow
function endLines(ctx, t) {
  if (t < END.t || t >= END.end) return;
  const out = seg(t, END.end - 0.2, END.end);
  END.lines.forEach((ln, i) => {
    const a = ease(seg(t, ln.t, ln.t + 0.18)) * (1 - out);
    if (a <= 0) return;
    const pop = 1 + 0.06 * (1 - easeOut(seg(t, ln.t, ln.t + 0.3)));
    const S = 76, lh = 94, y = i === 0 ? 430 : 820;
    const w = Math.max(...ln.text.map((l) => textW(ctx, l, S, 900))) + 80, h = ln.text.length * lh + 50;
    ctx.save(); ctx.globalAlpha = a;
    ctx.translate(MIDX, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
    rr(ctx, MIDX - w / 2, y, w, h, 34, i === 0 ? '#ffffff' : YEL);
    ctx.shadowColor = 'transparent';
    ln.text.forEach((l, j) => text(ctx, l, MIDX, y + 25 + lh / 2 + j * lh + 4, { size: S, weight: 900, color: INK }));
    ctx.restore();
  });
}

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

let lastAnchors = {};
export function overlays(ctx, t, anchors = lastAnchors) { title(ctx, t); counter(ctx, t); followTag(ctx, t); factCard(ctx, t); ouch(ctx, t, anchors); stamp(ctx, t); subtitle(ctx, t); endLines(ctx, t); }

// ---------------- the picture ----------------
export function drawFrame(ctx, t, opts, world) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
  if (opts.overlayOnly) { ctx.clearRect(0, 0, W, H); overlays(ctx, t, { ouch: [760, 1300] }); return; }
  const S = shotAt(t);
  if (opts.cam) Object.assign(S.cam, opts.cam(S));
  if (opts.noHands) { S.R = { hide: true }; S.L = { hide: true }; }
  if (opts.fov) S.fov = opts.fov;
  const { renderer, stage } = world;
  const anchors = stage.apply(S);
  lastAnchors = anchors;
  renderer.render(stage.scene, stage.camera);
  const fx = { ...S.fx, ...(opts.fx ?? {}) };
  t1.filter = `saturate(${fx.sat})`;
  t1.drawImage(renderer.domElement, 0, 0, W, H);
  t1.filter = 'none';
  ctx.drawImage(T1, 0, 0);
  sm.filter = 'blur(3px)'; sm.drawImage(T1, 0, 0, 270, 480); sm.filter = 'none';
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.12; ctx.drawImage(SMALL, 0, 0, W, H); ctx.restore();
  const vg = ctx.createRadialGradient(W / 2, H / 2, 400, W / 2, H / 2, 1150);
  vg.addColorStop(0, 'rgba(10,8,16,0)'); vg.addColorStop(1, `rgba(10,8,16,${fx.vignette})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (S.dimEnd > 0) { ctx.fillStyle = `rgba(8,8,16,${0.5 * S.dimEnd})`; ctx.fillRect(0, 0, W, H); }
  lids(ctx, fx.lids);
  if (opts.noText) return;
  overlays(ctx, t, anchors);
}
export { DURATION, sceneAt, BOXES };
