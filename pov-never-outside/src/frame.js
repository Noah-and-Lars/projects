// Draws one frame: the 3D view through your eyes, the picture effects (headache throb, blur, dark corners,
// eyelids), and everything on top (title, counter, stamp, fact cards, follow tag, subtitles, end card).
import { clamp, lerp, seg, ease, easeOut, easeIO, bump, text, textW, rr, wrap, BOXES } from './kit.js';
import { SUBS, FACTS, FOLLOW, DOOR, sceneAt, dayAt, LAPSE, DURATION } from './timeline.js';
import { shotAt } from './shots.js';

const W = 1080, H = 1920, MIDX = 475;          // words are centred on the part of the screen clear of Instagram's buttons
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const T1 = mk(W, H), SMALL = mk(270, 480), MASK = mk(W, H);
const t1 = T1.getContext('2d'), sm = SMALL.getContext('2d'), mask = MASK.getContext('2d');
const INK = '#1d1b2e', YEL = '#ffd23f', RED = '#ff4d4d', GRN = '#7ddc7a';

// ---------------- overlays ----------------
const SKY = '#5ec8ff', NAVY = 'rgba(12,20,40,0.86)';
function title(ctx, t) {
  const a = 1 - seg(t, 1.45, 1.65);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const F1 = 70, F2 = 96;
  const l1 = 'POV: you never go', l2 = 'OUTSIDE', l3 = 'for a year';
  const w2 = textW(ctx, l2, F2, 900, 4);
  const w = Math.max(textW(ctx, l1, F1, 800), w2 + 40, textW(ctx, l3, F1, 800)) + 80, h = 336, x = MIDX - w / 2, y = 190;
  // moving from the first frame: a pop, and the OUTSIDE plate swings into place
  const pop = 1 + 0.08 * (1 - easeOut(seg(t, 0, 0.35)));
  ctx.translate(MIDX, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 34, NAVY);
  ctx.shadowColor = 'transparent';
  text(ctx, l1, MIDX, y + 72, { size: F1, weight: 800, color: '#ffffff' });
  ctx.save(); ctx.translate(MIDX, y + 172); ctx.rotate(-0.06 * (1 - easeOut(seg(t, 0.1, 0.55))) - 0.025);
  rr(ctx, -w2 / 2 - 22, -54, w2 + 44, 108, 20, SKY);
  text(ctx, l2, 0, 2, { size: F2, weight: 900, color: INK, spacing: 4 });
  ctx.restore();
  text(ctx, l3, MIDX, y + 276, { size: F1, weight: 800, color: '#ffffff' });
  ctx.restore();
}

// a little sun for the counter; crossed out until the very end
function sunIcon(ctx, x, y, crossed, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = crossed ? '#8b93a8' : YEL; ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 16, Math.sin(a) * 16); ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22); ctx.stroke(); }
  if (crossed) { ctx.strokeStyle = RED; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-22, 22); ctx.lineTo(22, -22); ctx.stroke(); }
  ctx.restore();
  rr(ctx, x - 24 * s, y - 24 * s, 48 * s, 48 * s, 0, null);
}
function counter(ctx, t) {
  const sc = sceneAt(t);
  if (t < 1.5) return;
  const fade = 1 - seg(t, DOOR.white0 + 0.6, DOOR.white1 - 0.2);
  if (fade <= 0) return;
  const d = dayAt(t);
  const pop = 1 + 0.12 * (1 - easeOut(seg(t, Math.max(sc.t, 1.5), Math.max(sc.t, 1.5) + 0.3)));
  const lapse = t >= LAPSE[0] && t < LAPSE[1];
  const kick = lapse ? 1 + 0.1 * (1 - easeOut(clamp((t * 12) % 1))) : 1;
  const x = 48, y = 118, w = 430, h = 150;
  ctx.save(); ctx.globalAlpha = fade; ctx.translate(x, y); ctx.scale(pop, pop);
  rr(ctx, 0, 0, w, h, 26, NAVY);
  ctx.save(); ctx.translate(28, 54); ctx.scale(kick, kick);
  text(ctx, `DAY ${d}`, 0, 0, { size: 56, weight: 900, color: d >= 365 ? YEL : '#ffffff', align: 'left' });
  ctx.restore();
  if (lapse) text(ctx, '>> FAST', w - 26, 54, { size: 26, weight: 800, color: SKY, align: 'right' });
  const finally_ = t >= DOOR.open0 + 0.3;
  sunIcon(ctx, 50, 110, !finally_, 0.9);
  if (finally_) text(ctx, 'Daylight: FINALLY', 86, 112, { size: 34, weight: 800, color: YEL, align: 'left' });
  else text(ctx, 'Daylight seen: 0 h', 86, 112, { size: 34, weight: 700, color: 'rgba(255,255,255,0.85)', align: 'left' });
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

const LINE = { huge: [150, 900, YEL, 160], big: [58, 900, '#ffffff', 72], red: [40, 800, '#ff7a7a', 54], mid: [40, 700, '#dbe6f5', 54], note: [27, 600, '#93a3bd', 46] };
function factCard(ctx, t) {
  const f = FACTS.find((x) => t >= x.t && t < x.end);
  if (!f) return;
  const inn = easeOut(seg(t, f.t, f.t + 0.35)), out = seg(t, f.end - 0.2, f.end);
  const w = 860, x = 48 - (1 - inn) * 40, y = f.shock ? 330 : 395;
  const h = 102 + f.lines.reduce((a, [, k]) => a + LINE[k][3], 0) + 16;
  ctx.save(); ctx.globalAlpha = inn * (1 - out);
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, 26, 'rgba(12,20,40,0.9)');
  ctx.shadowColor = 'transparent';
  rr(ctx, x, y, 14, h, 7, f.shock ? YEL : SKY);
  const tw = textW(ctx, f.head, 26, 800, 2) + 32;
  rr(ctx, x + 40, y + 24, tw, 42, 21, f.shock ? YEL : SKY);
  text(ctx, f.head, x + 40 + tw / 2, y + 46, { size: 26, weight: 800, color: INK, spacing: 2 });
  let yy = y + 96;
  f.lines.forEach(([l, k], i) => {
    const [size, weight, color, lh] = LINE[k];
    if (k === 'huge') {
      const s = lerp(1.4, 1, easeOut(seg(t, f.t + 0.15, f.t + 0.45)));
      ctx.save(); ctx.translate(x + 42, yy + lh / 2); ctx.scale(s, s);
      text(ctx, l, 0, 0, { size, weight, color, align: 'left' });
      ctx.restore();
    } else text(ctx, l, x + 42, yy + lh / 2, { size, weight, color, align: 'left' });
    yy += lh;
  });
  ctx.restore();
}

// "FOLLOW FOR MORE": a small plate that slides in from the left, under the counter, and fades out
function followTag(ctx, t) {
  if (t < FOLLOW.t || t >= FOLLOW.end) return;
  const inn = easeOut(seg(t, FOLLOW.t, FOLLOW.t + 0.35)), out = seg(t, FOLLOW.end - 0.35, FOLLOW.end);
  const size = 32, tw = textW(ctx, FOLLOW.text, size, 800, 1), w = tw + 104, h = 68, x = 48 - (1 - inn) * 40, y = 290;
  ctx.save(); ctx.globalAlpha = inn * (1 - out);
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  rr(ctx, x, y, w, h, 34, NAVY);
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = SKY; ctx.beginPath(); ctx.arc(x + 36, y + h / 2, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK; ctx.fillRect(x + 27, y + h / 2 - 3, 18, 6); ctx.fillRect(x + 33, y + h / 2 - 9, 6, 18);
  text(ctx, FOLLOW.text, x + 68, y + h / 2 + 1, { size, weight: 800, color: '#ffffff', align: 'left', spacing: 1 });
  ctx.restore();
}

// eyelids: black closing in from the top and bottom, with a soft edge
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
  ctx.restore();
}

export function overlays(ctx, t) {
  title(ctx, t); counter(ctx, t); followTag(ctx, t); factCard(ctx, t); if (!overlays.noSub) subtitle(ctx, t);
}

// ---------------- the picture ----------------
export function drawFrame(ctx, t, opts, world) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
  if (opts.overlayOnly) { ctx.clearRect(0, 0, W, H); overlays(ctx, t); return; }
  const sc = sceneAt(t);
  const S = shotAt(t);
  if (opts.cam) Object.assign(S.cam, opts.cam(S));
  if (opts.noHands) { S.R = { hide: true }; S.L = { hide: true }; S.legs = null; S.props = {}; }
  if (opts.fov) S.fov = opts.fov;
  const { renderer, stage } = world;
  stage.apply(S);
  renderer.render(stage.scene, stage.camera);
  const fx = { ...S.fx, ...(opts.fx ?? {}) };
  // 1. colour (saturation) into T1
  t1.filter = `saturate(${fx.sat}) hue-rotate(${fx.hue}deg)`;
  t1.drawImage(renderer.domElement, 0, 0, W, H);
  t1.filter = 'none';
  // 2. the headache wobble: thin horizontal strips shifted sideways
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (fx.wobble > 0.01) {
    const st = 12;
    for (let y = 0; y < H; y += st) {
      const dx = fx.wobble * Math.sin(y * 0.0065 + t * 4.2) + 0.4 * fx.wobble * Math.sin(y * 0.017 - t * 2.7);
      ctx.drawImage(T1, 0, y, W, st, dx - Math.abs(fx.wobble), y, W + 2 * Math.abs(fx.wobble), st);
    }
  } else ctx.drawImage(T1, 0, 0);
  // 3. a soft glow over everything (the cosy look of the series)
  sm.filter = 'blur(3px)'; sm.drawImage(T1, 0, 0, 270, 480); sm.filter = 'none';
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.1; ctx.drawImage(SMALL, 0, 0, W, H); ctx.restore();
  // 4. blurry edges (tired, or the headache)
  const sleepy = clamp((0.6 - fx.lids) / 0.6);
  if (fx.blur > 0.5 || sleepy > 0) {
    mask.setTransform(1, 0, 0, 1, 0, 0); mask.globalCompositeOperation = 'source-over'; mask.clearRect(0, 0, W, H);
    sm.filter = `blur(${(fx.blur + 10 * sleepy) / 3}px)`; sm.drawImage(T1, 0, 0, 270, 480); sm.filter = 'none';
    mask.drawImage(SMALL, 0, 0, W, H);
    mask.globalCompositeOperation = 'destination-in';
    const g = mask.createRadialGradient(W / 2, H / 2, lerp(330, 0, sleepy), W / 2, H / 2, lerp(1000, 500, sleepy));
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    mask.fillStyle = g; mask.fillRect(0, 0, W, H);
    ctx.drawImage(MASK, 0, 0);
  }
  // 5. dark corners; a dull red edge with each throb of the headache
  const vg = ctx.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 1150);
  vg.addColorStop(0, 'rgba(10,6,16,0)'); vg.addColorStop(1, `rgba(10,6,16,${fx.vignette})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (fx.red > 0.005) {
    const rg = ctx.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 1100);
    rg.addColorStop(0, 'rgba(120,10,10,0)'); rg.addColorStop(1, `rgba(120,10,10,${fx.red})`);
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
  }
  // 6. the cool screen-blue cast that deepens over the year
  if (fx.tint > 0.005) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgba(70,110,200,${fx.tint * 2})`; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  // 7. eyelids
  lids(ctx, fx.lids);
  // 8. the glare from the open door: a soft bright bloom from the middle that grows
  if (fx.glare > 0.005) {
    const gg = ctx.createRadialGradient(W * 0.5, H * 0.42, 50, W * 0.5, H * 0.42, lerp(500, 1500, fx.glare));
    gg.addColorStop(0, `rgba(255,252,236,${0.85 * fx.glare})`); gg.addColorStop(1, 'rgba(255,252,236,0)');
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = gg; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  // 9. the slow fade to white (end) and out of white (start): the loop joins here
  const wo = fx.white;
  if (opts.noText) { if (wo > 0.001) { ctx.fillStyle = `rgba(255,253,245,${wo})`; ctx.fillRect(0, 0, W, H); } return; }
  if (t < 1) { if (wo > 0.001) { ctx.fillStyle = `rgba(255,253,245,${wo})`; ctx.fillRect(0, 0, W, H); } overlays(ctx, t); }
  else { overlays.noSub = true; overlays(ctx, t); overlays.noSub = false; if (wo > 0.001) { ctx.fillStyle = `rgba(255,253,245,${wo})`; ctx.fillRect(0, 0, W, H); } subtitle(ctx, t); }
}
export { DURATION, BOXES };
