// Draws one frame: the 3D view through your eyes, the picture effects (warm glow, grain, dark corners, blur in
// the time-lapses, eyelids), and everything on top (title, the two day counters, cards, follow tag, subtitles,
// the reveal).
import { clamp, lerp, seg, ease, easeOut, easeIO, bump, hash, text, textW, rr, wrap, BOXES } from './kit.js';
import { SUBS, FACTS, FOLLOW, REVEAL, LAMP_ON, LAPSE, LAPSE2, REAL60, sceneAt, myDay, realDay, DURATION } from './timeline.js';
import { shotAt } from './shots.js';

const W = 1080, H = 1920, MIDX = 475;          // words are centred on the part of the screen clear of Instagram's buttons
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const T1 = mk(W, H), SMALL = mk(270, 480), MASK = mk(W, H), GRAIN = mk(270, 480);
const t1 = T1.getContext('2d'), sm = SMALL.getContext('2d'), mask = MASK.getContext('2d'), gr = GRAIN.getContext('2d');
const AMB = '#ffab4a', AMBd = '#c8741f', COLD = '#cfe3ff', RED = '#ff5a4a', PLATE = 'rgba(14,9,6,0.84)';

// ---------------- overlays ----------------
function title(ctx, t) {
  if (t < LAMP_ON) return;
  const a = 1 - seg(t, 2.85, 3.05);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const F1 = 62, F2 = 84;
  const l1 = 'POV: you live in a', l2 = 'DARK ROOM', l3 = 'with no clocks', l4 = 'for 2 months';
  const w2 = textW(ctx, l2, F2, 900, 4);
  const w = Math.max(textW(ctx, l1, F1, 800), w2 + 40, textW(ctx, l3, F1, 800)) + 80, h = 390, x = MIDX - w / 2, y = 170;
  const pop = 1 + 0.08 * (1 - easeOut(seg(t, LAMP_ON, LAMP_ON + 0.3)));
  ctx.translate(MIDX, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 30, PLATE, AMBd, 3);
  ctx.shadowColor = 'transparent';
  text(ctx, l1, MIDX, y + 64, { size: F1, weight: 800, color: '#ffffff' });
  rr(ctx, MIDX - w2 / 2 - 20, y + 104, w2 + 40, 100, 18, AMB);
  text(ctx, l2, MIDX, y + 156, { size: F2, weight: 900, color: '#1a0f06', spacing: 4 });
  text(ctx, l3, MIDX, y + 250, { size: F1, weight: 800, color: '#ffffff' });
  text(ctx, l4, MIDX, y + 330, { size: F1, weight: 800, color: AMB });
  ctx.restore();
}

// the two day counters: yours (big, amber) and the real one (cold, "hidden" from you)
function counters(ctx, t) {
  if (t < 2.95) return;
  const a = ease(seg(t, 2.95, 3.2)) * (1 - seg(t, REVEAL.t - 0.15, REVEAL.t + 0.05));
  if (a <= 0) return;
  const mine = myDay(t), real = realDay(t);
  const x = 48 - 30 * (1 - ease(seg(t, 2.95, 3.2))), y = 112, w = 470, h = 206;
  const fast = (t >= LAPSE[0] && t < LAPSE[1]) || (t >= LAPSE2[0] && t < LAPSE2[1]);
  ctx.save(); ctx.globalAlpha = a;
  rr(ctx, x, y, w, h, 24, PLATE, AMBd, 2);
  text(ctx, 'YOU THINK', x + 28, y + 36, { size: 26, weight: 800, color: AMB, align: 'left', spacing: 2 });
  text(ctx, `DAY ${mine}`, x + 28, y + 86, { size: 62, weight: 900, color: '#ffffff', align: 'left' });
  if (fast) text(ctx, '>> FAST', x + w - 24, y + 36, { size: 24, weight: 800, color: AMB, align: 'right' });
  // a divider and the real count, colder and smaller, with a little crossed-out eye: you can't see it
  ctx.fillStyle = 'rgba(255,171,74,0.25)'; ctx.fillRect(x + 24, y + 128, w - 48, 2);
  const hit = t >= REAL60 ? 1 - seg(t, REAL60, REAL60 + 0.5) : 0;
  const rc = t >= REAL60 ? RED : COLD;
  text(ctx, 'REALLY', x + 28, y + 168, { size: 26, weight: 800, color: 'rgba(207,227,255,0.75)', align: 'left', spacing: 2 });
  ctx.save(); ctx.translate(x + 166, y + 168); const s = 1 + 0.25 * hit; ctx.scale(s, s);
  text(ctx, `DAY ${real}`, 0, 0, { size: 44, weight: 900, color: rc, align: 'left' });
  ctx.restore();
  eyeOff(ctx, x + w - 46, y + 166);
  ctx.restore();
}
function eyeOff(ctx, x, y) {
  ctx.save(); ctx.strokeStyle = 'rgba(207,227,255,0.7)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.ellipse(x, y, 20, 11, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(207,227,255,0.7)'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - 20, y + 15); ctx.lineTo(x + 20, y - 15); ctx.stroke();
  ctx.restore();
}

function subtitle(ctx, t) {
  const s = SUBS.find((x) => t >= x.t && t < x.end);
  if (!s) return;
  const a = ease(seg(t, s.t, s.t + 0.12)) * (1 - seg(t, s.end - 0.12, s.end));
  const size = 50, lines = wrap(ctx, s.text, size, 700, 800);
  const lh = 70, w = Math.max(...lines.map((l) => textW(ctx, l, size, 700))) + 64, h = lines.length * lh + 34;
  const y = 1500 - h;
  ctx.save(); ctx.globalAlpha = a;
  rr(ctx, MIDX - w / 2, y, w, h, 20, s.voice ? 'rgba(220,234,255,0.9)' : 'rgba(10,8,6,0.76)');
  lines.forEach((l, i) => text(ctx, l, MIDX, y + 17 + lh / 2 + i * lh, { size, weight: 700, color: s.voice ? '#14202e' : '#ffffff' }));
  ctx.restore();
}

const LINE = { big: [50, 900, '#ffffff', 66], mid: [40, 700, '#f3e6d6', 54] };
function factCard(ctx, t) {
  const f = FACTS.find((x) => t >= x.t && t < x.end);
  if (!f) return;
  const inn = easeOut(seg(t, f.t, f.t + 0.35)), out = seg(t, f.end - 0.2, f.end);
  const w = 860, x = 48 - (1 - inn) * 40, y = 430;
  const h = 100 + f.lines.reduce((a, [, k]) => a + LINE[k][3], 0) + 14;
  ctx.save(); ctx.globalAlpha = inn * (1 - out);
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, 24, 'rgba(20,13,8,0.9)');
  ctx.shadowColor = 'transparent';
  rr(ctx, x, y, 12, h, 6, AMB);
  const tw = textW(ctx, f.head, 26, 800, 2) + 32;
  rr(ctx, x + 40, y + 24, tw, 42, 21, AMB);
  text(ctx, f.head, x + 40 + tw / 2, y + 46, { size: 26, weight: 800, color: '#1a0f06', spacing: 2 });
  let yy = y + 92;
  for (const [l, k] of f.lines) { const [size, weight, color, lh] = LINE[k]; text(ctx, l, x + 42, yy + lh / 2, { size, weight, color, align: 'left' }); yy += lh; }
  ctx.restore();
}

function followTag(ctx, t) {
  if (t < FOLLOW.t || t >= FOLLOW.end) return;
  const inn = easeOut(seg(t, FOLLOW.t, FOLLOW.t + 0.35)), out = seg(t, FOLLOW.end - 0.35, FOLLOW.end);
  const size = 30, tw = textW(ctx, FOLLOW.text, size, 800, 1), w = tw + 100, h = 64, x = 48 - (1 - inn) * 40, y = 340;
  ctx.save(); ctx.globalAlpha = inn * (1 - out);
  rr(ctx, x, y, w, h, 32, PLATE, AMBd, 2);
  ctx.fillStyle = AMB; ctx.beginPath(); ctx.arc(x + 34, y + h / 2, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1a0f06'; ctx.fillRect(x + 25, y + h / 2 - 3, 18, 6); ctx.fillRect(x + 31, y + h / 2 - 9, 6, 18);
  text(ctx, FOLLOW.text, x + 66, y + h / 2 + 1, { size, weight: 800, color: '#ffffff', align: 'left', spacing: 1 });
  ctx.restore();
}

// the payoff: your count against the real one, then the stamp, then where it comes from
function reveal(ctx, t) {
  if (t < REVEAL.t) return;
  const u = easeOut(seg(t, REVEAL.t, REVEAL.t + 0.3));
  const x = 70, y = 330, w = 810, h = 380;
  ctx.save(); ctx.globalAlpha = u;
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, x, y - 20 * (1 - u), w, h, 28, 'rgba(14,9,6,0.9)');
  ctx.shadowColor = 'transparent';
  text(ctx, 'YOU COUNTED', x + 44, y + 70, { size: 34, weight: 800, color: AMB, align: 'left', spacing: 2 });
  text(ctx, '35 DAYS', x + w - 44, y + 70, { size: 64, weight: 900, color: '#ffffff', align: 'right' });
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 40, y + 128, w - 80, 2);
  const r2 = ease(seg(t, REVEAL.t + 0.25, REVEAL.t + 0.45));
  ctx.globalAlpha = u * r2;
  text(ctx, 'REALLY', x + 44, y + 190, { size: 34, weight: 800, color: COLD, align: 'left', spacing: 2 });
  text(ctx, '60 DAYS', x + w - 44, y + 190, { size: 64, weight: 900, color: COLD, align: 'right' });
  ctx.restore();
  // the stamp
  if (t >= REVEAL.stamp) {
    const v = easeOut(seg(t, REVEAL.stamp, REVEAL.stamp + 0.2));
    ctx.save(); ctx.globalAlpha = v; ctx.translate(MIDX, y + 300); ctx.rotate(-0.04); const s = lerp(1.3, 1, v); ctx.scale(s, s);
    const tw = textW(ctx, '25 DAYS GONE', 76, 900);
    ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
    rr(ctx, -tw / 2 - 30, -56, tw + 60, 112, 22, RED);
    ctx.shadowColor = 'transparent';
    text(ctx, '25 DAYS GONE', 0, 4, { size: 76, weight: 900, color: '#ffffff' });
    ctx.restore();
  }
  if (t >= REVEAL.note) {
    const v = ease(seg(t, REVEAL.note, REVEAL.note + 0.3));
    ctx.save(); ctx.globalAlpha = v;
    const msg = 'This really happened in a 1962 cave experiment.';
    const lines = wrap(ctx, msg, 38, 700, 760), lh = 52, hh = lines.length * lh + 30, yy = y + 400;
    const ww = Math.max(...lines.map((l) => textW(ctx, l, 38, 700))) + 56;
    rr(ctx, MIDX - ww / 2, yy, ww, hh, 18, 'rgba(14,9,6,0.85)');
    lines.forEach((l, i) => text(ctx, l, MIDX, yy + 15 + lh / 2 + i * lh, { size: 38, weight: 700, color: '#ffffff' }));
    ctx.restore();
  }
}

function lids(ctx, o) {
  if (o >= 0.999) return;
  const k = clamp(o), open = lerp(0, 1300, k);
  ctx.save(); ctx.shadowColor = 'rgba(20,10,4,0.9)'; ctx.shadowBlur = 60; ctx.fillStyle = '#050302';
  const curve = (top) => {
    ctx.beginPath();
    const yc = H / 2 + (top ? -open : open), sag = 40 + 220 * (1 - k), ye = top ? -400 : H + 400;
    ctx.moveTo(-100, ye); ctx.lineTo(-100, yc + (top ? sag : -sag));
    ctx.quadraticCurveTo(W / 2, yc + (top ? -sag : sag), W + 100, yc + (top ? sag : -sag));
    ctx.lineTo(W + 100, ye); ctx.closePath(); ctx.fill();
  };
  curve(true); curve(false); ctx.restore();
}

export function overlays(ctx, t) {
  title(ctx, t); counters(ctx, t); followTag(ctx, t); factCard(ctx, t); subtitle(ctx, t); reveal(ctx, t);
}

// ---------------- the picture ----------------
export function drawFrame(ctx, t, opts, world) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
  if (opts.overlayOnly) { ctx.clearRect(0, 0, W, H); overlays(ctx, t); return; }
  const S = shotAt(t);
  if (opts.cam) Object.assign(S.cam, opts.cam(S));
  if (opts.noHands) { S.R = { hide: true }; S.L = { hide: true }; S.props = {}; }
  if (opts.fov) S.fov = opts.fov;
  if (opts.lamp != null) S.lamp = opts.lamp;
  const { renderer, stage } = world;
  stage.apply(S);
  renderer.render(stage.scene, stage.camera);
  const fx = { ...S.fx, ...(opts.fx ?? {}) };
  t1.filter = `saturate(${fx.sat})`;
  t1.drawImage(renderer.domElement, 0, 0, W, H);
  t1.filter = 'none';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(T1, 0, 0);
  // warm glow over the bright parts
  sm.filter = 'blur(4px)'; sm.drawImage(T1, 0, 0, 270, 480); sm.filter = 'none';
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.16; ctx.drawImage(SMALL, 0, 0, W, H); ctx.restore();
  // blurred edges while time races
  if (fx.blur > 0.3) {
    mask.setTransform(1, 0, 0, 1, 0, 0); mask.globalCompositeOperation = 'source-over'; mask.clearRect(0, 0, W, H);
    sm.filter = `blur(${fx.blur / 2}px)`; sm.drawImage(T1, 0, 0, 270, 480); sm.filter = 'none';
    mask.drawImage(SMALL, 0, 0, W, H);
    mask.globalCompositeOperation = 'destination-in';
    const g = mask.createRadialGradient(W / 2, H / 2, 250, W / 2, H / 2, 900);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    mask.fillStyle = g; mask.fillRect(0, 0, W, H);
    ctx.drawImage(MASK, 0, 0);
  }
  // dark corners
  const vg = ctx.createRadialGradient(W / 2, H * 0.46, 380, W / 2, H * 0.46, 1150);
  vg.addColorStop(0, 'rgba(4,2,1,0)'); vg.addColorStop(1, `rgba(4,2,1,${fx.vignette})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  // film grain (changes every frame, low contrast)
  if (fx.grain > 0) {
    const img = gr.createImageData(270, 480), d = img.data, f = Math.round(t * 30);
    for (let i = 0; i < 270 * 480; i++) { const v = hash(i * 0.731 + f * 17.13) * 255; d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
    gr.putImageData(img, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = fx.grain; ctx.imageSmoothingEnabled = false; ctx.drawImage(GRAIN, 0, 0, W, H); ctx.restore();
  }
  lids(ctx, fx.lids);
  if (opts.noText) return;
  overlays(ctx, t);
}
export { DURATION, BOXES };
