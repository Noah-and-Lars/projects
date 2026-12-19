// Draws one frame: the 3D view through your eyes, the picture effects (soft glow, dark corners, a red edge on
// pain), and everything on top (title, the big running total, fact cards, the OVERUSE flash, follow tag,
// subtitles, the 365,000 stamp and the blue whale line).
import { clamp, lerp, seg, ease, easeOut, easeIO, bump, text, textW, rr, wrap, BOXES } from './kit.js';
import { SUBS, FACTS, FOLLOW, ZAP, STAMP, WHALE, sceneAt, totalAt, DURATION } from './timeline.js';
import { shotAt } from './shots.js';

const W = 1080, H = 1920, MIDX = 475;          // words are centred on the part of the screen clear of Instagram's buttons
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const T1 = mk(W, H), SMALL = mk(270, 480);
const t1 = T1.getContext('2d'), sm = SMALL.getContext('2d');
const INK = '#15172a', CYAN = '#38e1ff', CORAL = '#ff5a4f', WHALEB = '#2f6dff';
const fmt = (n) => n.toLocaleString('en-US');

// outlined sticker-style words (thick dark edge, then the fill)
function sticker(ctx, s, x, y, { size, color = '#fff', edge = INK, lw = 12, align = 'left', weight = 900, a = 1 }) {
  ctx.save(); ctx.globalAlpha *= a; ctx.font = `${weight} ${size}px Inter`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = lw; ctx.strokeStyle = edge; ctx.strokeText(s, x, y);
  ctx.restore();
  return text(ctx, s, x, y, { size, weight, color, align, a });
}

// ---------------- overlays ----------------
function title(ctx, t) {
  const a = 1 - seg(t, 1.45, 1.65);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const F1 = 66, F2 = 96;
  const l1 = 'POV: you do', l2 = '1,000 push-ups', l3 = 'a day for a year';
  const w2 = textW(ctx, l2, F2, 900);
  const w = Math.max(textW(ctx, l1, F1, 800), w2 + 40, textW(ctx, l3, F1, 800)) + 76, h = 330, x = MIDX - w / 2, y = 190;
  const pop = 1 + 0.07 * (1 - easeOut(seg(t, 0, 0.3)));
  ctx.translate(MIDX, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 34, 'rgba(18,20,38,0.88)');
  ctx.shadowColor = 'transparent';
  text(ctx, l1, MIDX, y + 70, { size: F1, weight: 800, color: '#ffffff' });
  rr(ctx, MIDX - w2 / 2 - 20, y + 116, w2 + 40, 106, 20, CYAN);
  text(ctx, l2, MIDX, y + 171, { size: F2, weight: 900, color: INK });
  text(ctx, l3, MIDX, y + 268, { size: F1, weight: 800, color: '#ffffff' });
  ctx.restore();
}

// the big running total, top-left: a coloured pill (DAY 1 / WEEK 3 ...), the number, "PUSH-UPS"
function counter(ctx, t) {
  if (t < 1.5) return;
  const sc = sceneAt(t), n = totalAt(t);
  const x = 52, y = 112;
  const pop = 1 + 0.12 * (1 - easeOut(seg(t, Math.max(sc.t, 1.5), Math.max(sc.t, 1.5) + 0.3)));
  const done = n >= 365000, slam = done ? 1 + 0.25 * (1 - easeOut(seg(t, STAMP.t, STAMP.t + 0.25))) : 1;
  // the number kicks a little every time it jumps
  const kick = 1 + 0.06 * Math.abs(Math.sin(t * 22)) * (sc.id === 'bed' && t < 1.6 ? 0 : 1) * (done ? 0 : 1);
  ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop);
  const pw = textW(ctx, sc.big, 34, 900, 2) + 40;
  rr(ctx, 0, 0, pw, 56, 28, sc.accent);
  text(ctx, sc.big, pw / 2, 29, { size: 34, weight: 900, color: INK, spacing: 2 });
  ctx.save(); ctx.translate(0, 136); ctx.scale(kick * slam, kick * slam);
  sticker(ctx, fmt(n), 0, 0, { size: 122, color: done ? '#ffe14f' : '#ffffff', lw: 16 });
  ctx.restore();
  sticker(ctx, 'PUSH-UPS', 4, 232, { size: 40, color: sc.accent, lw: 10, weight: 900 });
  ctx.restore();
}

function subtitle(ctx, t) {
  const s = SUBS.find((x) => t >= x.t && t < x.end);
  if (!s) return;
  const a = ease(seg(t, s.t, s.t + 0.12)) * (1 - seg(t, s.end - 0.12, s.end));
  const size = 50, lines = wrap(ctx, s.text, size, 700, 820);
  const lh = 70, w = Math.max(...lines.map((l) => textW(ctx, l, size, 700))) + 64, h = lines.length * lh + 34;
  const y = 1500 - h;
  ctx.save(); ctx.globalAlpha = a;
  rr(ctx, MIDX - w / 2, y, w, h, 20, 'rgba(10,10,16,0.74)');
  lines.forEach((l, i) => text(ctx, l, MIDX, y + 17 + lh / 2 + i * lh, { size, weight: 700, color: '#ffffff' }));
  ctx.restore();
}

const LINE = { big: [62, 900, INK, 74], red: [42, 800, '#d93636', 58], mid: [42, 700, '#25233a', 56] };
function factCard(ctx, t) {
  const f = FACTS.find((x) => t >= x.t && t < x.end);
  if (!f) return;
  const inn = easeOut(seg(t, f.t, f.t + 0.3)), out = seg(t, f.end - 0.2, f.end);
  const w = 860, x = 48 - (1 - inn) * 40, y = 430;
  const h = 102 + f.lines.reduce((a, [, k]) => a + LINE[k][3], 0) + 14;
  ctx.save(); ctx.globalAlpha = inn * (1 - out);
  ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, 26, '#f6fbff');
  ctx.shadowColor = 'transparent';
  rr(ctx, x, y, 14, h, 7, CYAN);
  const tw = textW(ctx, f.head, 26, 800, 2) + 32;
  rr(ctx, x + 40, y + 24, tw, 42, 21, INK);
  text(ctx, f.head, x + 40 + tw / 2, y + 46, { size: 26, weight: 800, color: CYAN, spacing: 2 });
  let yy = y + 96;
  for (const [l, k] of f.lines) { const [size, weight, color, lh] = LINE[k]; text(ctx, l, x + 42, yy + lh / 2, { size, weight, color, align: 'left' }); yy += lh; }
  ctx.restore();
}

function followTag(ctx, t) {
  if (t < FOLLOW.t || t >= FOLLOW.end) return;
  const inn = easeOut(seg(t, FOLLOW.t, FOLLOW.t + 0.35)), out = seg(t, FOLLOW.end - 0.35, FOLLOW.end);
  const size = 32, tw = textW(ctx, FOLLOW.text, size, 800, 1), w = tw + 104, h = 68, x = 52 - (1 - inn) * 40, y = 400;
  ctx.save(); ctx.globalAlpha = inn * (1 - out);
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  rr(ctx, x, y, w, h, 34, 'rgba(16,18,34,0.84)');
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = CYAN; ctx.beginPath(); ctx.arc(x + 36, y + h / 2, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK; ctx.fillRect(x + 27, y + h / 2 - 3, 18, 6); ctx.fillRect(x + 33, y + h / 2 - 9, 6, 18);
  text(ctx, FOLLOW.text, x + 68, y + h / 2 + 1, { size, weight: 800, color: '#ffffff', align: 'left', spacing: 1 });
  ctx.restore();
}

// OVERUSE: a red pain burst at the left wrist with a label
function zap(ctx, t, S, world) {
  if (S.scene.id !== 'beach' || t < ZAP.t || t >= ZAP.end) return;
  const p = world.stage.wristL();
  const k = seg(t, ZAP.t, ZAP.t + 0.25), a = 1 - seg(t, ZAP.end - 0.2, ZAP.end);
  const px = clamp(p.x, 240, 700), py = clamp(p.y, 700, 1250);
  ctx.save(); ctx.globalAlpha = a;
  // burst rays
  ctx.strokeStyle = CORAL; ctx.lineWidth = 10; ctx.lineCap = 'round';
  const r0 = 40 + 30 * easeOut(k), r1 = r0 + 40 * (1 - 0.5 * Math.abs(Math.sin(t * 9)));
  for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4 + 0.2; ctx.beginPath(); ctx.moveTo(px + Math.cos(an) * r0, py + Math.sin(an) * r0); ctx.lineTo(px + Math.cos(an) * r1, py + Math.sin(an) * r1); ctx.stroke(); }
  // label above the burst
  const s = lerp(1.3, 1, easeOut(k));
  ctx.translate(px + 30, py - 170); ctx.scale(s, s); ctx.rotate(-0.06);
  const tw = textW(ctx, 'OVERUSE', 54, 900, 2);
  rr(ctx, -tw / 2 - 26, -42, tw + 52, 84, 18, CORAL);
  text(ctx, 'OVERUSE', 0, 2, { size: 54, weight: 900, color: '#ffffff', spacing: 2 });
  ctx.restore();
}

// the payoff: the total slams, then "= the weight of 120 BLUE WHALES"
function payoff(ctx, t) {
  if (t < WHALE.line) return;
  const u = seg(t, WHALE.line, WHALE.line + 0.22), a = ease(u);
  ctx.save(); ctx.globalAlpha = a;
  ctx.translate(MIDX, 1180);
  const s = lerp(1.12, 1, easeOut(u)); ctx.scale(s, s); ctx.rotate(-0.03);
  const big = '120 BLUE WHALES', bw = textW(ctx, big, 84, 900), w = Math.max(bw + 70, 820);
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, -w / 2, -110, w, 300, 30, 'rgba(14,16,32,0.92)');
  ctx.shadowColor = 'transparent';
  text(ctx, '= pushing the weight of', 0, -56, { size: 46, weight: 800, color: '#ffffff' });
  rr(ctx, -bw / 2 - 26, -2, bw + 52, 108, 22, WHALEB);
  text(ctx, big, 0, 52, { size: 84, weight: 900, color: '#ffffff' });
  text(ctx, 'each push-up moves about 50 kg', 0, 152, { size: 34, weight: 600, color: 'rgba(255,255,255,0.75)' });
  ctx.restore();
}

export function overlays(ctx, t, S, world) {
  title(ctx, t); counter(ctx, t); followTag(ctx, t); factCard(ctx, t); subtitle(ctx, t);
  if (S && world) zap(ctx, t, S, world);
  payoff(ctx, t);
}

// ---------------- the picture ----------------
export function drawFrame(ctx, t, opts, world) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
  const S = shotAt(t);
  if (opts.overlayOnly) { ctx.clearRect(0, 0, W, H); world.stage.apply(S); overlays(ctx, t, S, world); return; }
  if (opts.cam) Object.assign(S.cam, opts.cam(S));
  if (opts.fov) S.fov = opts.fov;
  const { renderer, stage } = world;
  stage.apply(S);
  if (opts.noHands) { stage.hands.H.R.root.visible = false; stage.hands.H.L.root.visible = false; }
  renderer.render(stage.scene, stage.camera);
  const fx = { ...S.fx, ...(opts.fx ?? {}) };
  t1.filter = `saturate(${fx.sat})`;
  t1.drawImage(renderer.domElement, 0, 0, W, H);
  t1.filter = 'none';
  ctx.drawImage(T1, 0, 0);
  // a soft glow over everything (the cosy look of the series)
  sm.filter = 'blur(3px)'; sm.drawImage(T1, 0, 0, 270, 480); sm.filter = 'none';
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.12; ctx.drawImage(SMALL, 0, 0, W, H); ctx.restore();
  // dark corners; a red edge on pain
  const vg = ctx.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 1150);
  vg.addColorStop(0, 'rgba(10,6,16,0)'); vg.addColorStop(1, `rgba(10,6,16,${fx.vignette})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (fx.red > 0.005) {
    const rg = ctx.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 1100);
    rg.addColorStop(0, 'rgba(160,10,10,0)'); rg.addColorStop(1, `rgba(160,10,10,${fx.red * 2})`);
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
  }
  if (opts.noText) return;
  overlays(ctx, t, S, world);
}
export { DURATION, BOXES };
