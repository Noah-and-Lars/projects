// Draws one frame: the 3D view through your eyes, the picture effects (headache throb, blur, dark corners,
// eyelids), and everything on top (title, counter, stamp, fact cards, follow tag, subtitles, end card).
import { clamp, lerp, seg, ease, easeOut, easeIO, bump, text, textW, rr, wrap, BOXES } from './kit.js';
import { SUBS, FACTS, END, STAMP, FOLLOW, sceneAt, cansAt, LAPSE, DURATION } from './timeline.js';
import { shotAt } from './shots.js';

const W = 1080, H = 1920, MIDX = 475;          // words are centred on the part of the screen clear of Instagram's buttons
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const T1 = mk(W, H), SMALL = mk(270, 480), MASK = mk(W, H);
const t1 = T1.getContext('2d'), sm = SMALL.getContext('2d'), mask = MASK.getContext('2d');
const INK = '#1d1b2e', YEL = '#ffd23f', RED = '#ff4d4d', GRN = '#7ddc7a';

// ---------------- overlays ----------------
function title(ctx, t) {
  const a = 1 - seg(t, 1.45, 1.65);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const F1 = 70, F2 = 92;
  const l1 = 'POV: you only drink', l2 = 'energy drinks', l3 = 'for 3 months';
  const w2 = textW(ctx, l2, F2, 900);
  const w = Math.max(textW(ctx, l1, F1, 800), w2 + 40, textW(ctx, l3, F1, 800)) + 80, h = 330, x = MIDX - w / 2, y = 190;
  const pop = 1 + 0.07 * (1 - easeOut(seg(t, 0, 0.3)));
  ctx.translate(MIDX, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 34, 'rgba(22,24,40,0.88)');
  ctx.shadowColor = 'transparent';
  text(ctx, l1, MIDX, y + 72, { size: F1, weight: 800, color: '#ffffff' });
  rr(ctx, MIDX - w2 / 2 - 20, y + 118, w2 + 40, 104, 20, '#7ee03a');
  text(ctx, l2, MIDX, y + 172, { size: F2, weight: 900, color: INK });
  text(ctx, l3, MIDX, y + 270, { size: F1, weight: 800, color: '#ffffff' });
  ctx.restore();
}

// a little can icon for the counter
function canIcon(ctx, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  rr(ctx, -13, -26, 26, 52, 6, '#7ee03a');
  ctx.fillStyle = '#1a2716'; ctx.fillRect(-13, -26, 26, 6); ctx.fillRect(-13, 20, 26, 6);
  ctx.fillStyle = '#f4ff5a'; ctx.beginPath(); ctx.moveTo(3, -16); ctx.lineTo(-7, 3); ctx.lineTo(0, 3); ctx.lineTo(-3, 17); ctx.lineTo(8, -3); ctx.lineTo(1, -3); ctx.lineTo(5, -16); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function counter(ctx, t) {
  const sc = sceneAt(t);
  if (t < 1.5 || !sc.big) return;
  const pop = 1 + 0.12 * (1 - easeOut(seg(t, Math.max(sc.t, 1.5), Math.max(sc.t, 1.5) + 0.3)));
  const x = 48, y = 118, w = 380, h = 150;
  ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop);
  rr(ctx, 0, 0, w, h, 26, 'rgba(22,24,40,0.82)');
  text(ctx, sc.big, 28, 54, { size: 54, weight: 900, color: '#ffffff', align: 'left' });
  if (sc.after) {
    text(ctx, sc.small, 28, 113, { size: 34, weight: 700, color: GRN, align: 'left' });
  } else if (sc.id === 'drink') {
    const n = cansAt(t), lapse = t >= LAPSE[0] && t < LAPSE[1];
    const kick = 1 + 0.18 * (1 - easeOut(clamp((t * 15) % 1)));
    canIcon(ctx, 44, 112, 0.9);
    ctx.save(); ctx.translate(76, 113); if (lapse) ctx.scale(kick, kick);
    text(ctx, `${n}`, 0, 0, { size: 48, weight: 900, color: n >= 18 ? RED : YEL, align: 'left' });
    ctx.restore();
    text(ctx, n === 1 ? 'can' : 'cans', 76 + textW(ctx, `${n}`, 48, 900) * (lapse ? kick : 1) + 12, 115, { size: 34, weight: 700, color: 'rgba(255,255,255,0.8)', align: 'left' });
    if (lapse) text(ctx, '>> FAST', w - 26, 54, { size: 26, weight: 800, color: YEL, align: 'right' });
  } else {
    canIcon(ctx, 44, 112, 0.9);
    text(ctx, sc.small, 76, 113, { size: 34, weight: 700, color: YEL, align: 'left' });
  }
  ctx.restore();
}

// "18 CANS A DAY": slams in when the count reaches 18
function stamp(ctx, t) {
  if (t < STAMP.t || t >= STAMP.end) return;
  const inn = easeOut(seg(t, STAMP.t, STAMP.t + 0.22)), out = seg(t, STAMP.end - 0.15, STAMP.end);
  const s = lerp(1.25, 1, inn), y = 640;
  ctx.save(); ctx.globalAlpha = inn * (1 - out);
  ctx.translate(MIDX, y); ctx.rotate(-0.05); ctx.scale(s, s);
  const tw = textW(ctx, STAMP.big, 84, 900);
  ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, -tw / 2 - 34, -80, tw + 68, 210, 28, RED);
  ctx.shadowColor = 'transparent';
  text(ctx, STAMP.big, 0, -18, { size: 84, weight: 900, color: '#ffffff' });
  text(ctx, STAMP.small, 0, 70, { size: 36, weight: 700, color: '#ffe3e3' });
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

// tick / cross / tilde marks for the "1 month later" list
function mark(ctx, kind, x, y) {
  const col = { yes: '#3fb950', some: '#e0a000', no: '#e5484d' }[kind];
  ctx.save(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
  if (kind === 'yes') { ctx.moveTo(x - 9, y + 1); ctx.lineTo(x - 2, y + 8); ctx.lineTo(x + 10, y - 7); }
  else if (kind === 'no') { ctx.moveTo(x - 7, y - 7); ctx.lineTo(x + 7, y + 7); ctx.moveTo(x + 7, y - 7); ctx.lineTo(x - 7, y + 7); }
  else { ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); }
  ctx.stroke(); ctx.restore();
}
const LINE = { big: [62, 900, INK, 74], red: [40, 800, '#d93636', 56], mid: [40, 700, '#25233a', 52], note: [30, 600, '#6b6880', 46], yes: [36, 700, '#25233a', 58], some: [36, 700, '#25233a', 58], no: [36, 800, '#d93636', 58] };
function factCard(ctx, t) {
  const f = FACTS.find((x) => t >= x.t && t < x.end);
  if (!f) return;
  const inn = easeOut(seg(t, f.t, f.t + 0.35)), out = seg(t, f.end - 0.2, f.end);
  const w = 860, x = 48 - (1 - inn) * 40, y = f.check ? 330 : 395;
  const h = 102 + f.lines.reduce((a, [, k]) => a + LINE[k][3], 0) + 12;
  ctx.save(); ctx.globalAlpha = inn * (1 - out);
  ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, 26, '#fffaf0');
  ctx.shadowColor = 'transparent';
  rr(ctx, x, y, 14, h, 7, '#ff8a3d');
  const tw = textW(ctx, f.head, 26, 800, 2) + 32;
  rr(ctx, x + 40, y + 24, tw, 42, 21, '#ff8a3d');
  text(ctx, f.head, x + 40 + tw / 2, y + 46, { size: 26, weight: 800, color: '#ffffff', spacing: 2 });
  let yy = y + 96;
  f.lines.forEach(([l, k], i) => {
    const [size, weight, color, lh] = LINE[k];
    const li = f.check ? ease(seg(t, f.t + 0.2 + i * 0.25, f.t + 0.4 + i * 0.25)) : 1;      // the list ticks in line by line
    ctx.save(); ctx.globalAlpha *= li;
    if (f.check) { mark(ctx, k, x + 62, yy + lh / 2); text(ctx, l, x + 96, yy + lh / 2, { size, weight, color, align: 'left' }); }
    else text(ctx, l, x + 42, yy + lh / 2, { size, weight, color, align: 'left' });
    ctx.restore();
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
  rr(ctx, x, y, w, h, 34, 'rgba(16,18,34,0.84)');
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = YEL; ctx.beginPath(); ctx.arc(x + 36, y + h / 2, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = INK; ctx.fillRect(x + 27, y + h / 2 - 3, 18, 6); ctx.fillRect(x + 33, y + h / 2 - 9, 6, 18);
  text(ctx, FOLLOW.text, x + 68, y + h / 2 + 1, { size, weight: 800, color: '#ffffff', align: 'left', spacing: 1 });
  ctx.restore();
}

function endCard(ctx, t) {
  ctx.fillStyle = '#0b0a12'; ctx.fillRect(0, 0, W, H);
  const a1 = ease(seg(t, END.warn, END.warn + 0.4)), a3 = ease(seg(t, END.ask, END.ask + 0.4));
  const s2 = seg(t, END.dont, END.dont + 0.25);
  text(ctx, 'Doctors warn: this much', MIDX, 600, { size: 54, weight: 700, color: '#e9e6f2', a: a1 });
  text(ctx, 'caffeine can put you', MIDX, 672, { size: 54, weight: 700, color: '#e9e6f2', a: a1 });
  text(ctx, 'in hospital.', MIDX, 744, { size: 54, weight: 800, color: '#ffffff', a: a1 });
  if (s2 > 0) {
    ctx.save(); ctx.globalAlpha = ease(s2);
    const s = lerp(1.12, 1, easeOut(s2));
    ctx.translate(MIDX, 905); ctx.rotate(-0.03); ctx.scale(s, s);
    const tw = textW(ctx, 'DON\'T TRY THIS.', 92, 900);
    rr(ctx, -tw / 2 - 30, -72, tw + 60, 144, 26, RED);
    text(ctx, 'DON\'T TRY THIS.', 0, 4, { size: 92, weight: 900, color: '#ffffff' });
    ctx.restore();
  }
  if (a3 > 0) {
    ctx.save(); ctx.globalAlpha = a3;
    const p1 = 'How many do ', p2 = 'YOU', S = 64;
    const w1 = textW(ctx, p1, S, 800), w2 = textW(ctx, p2, S, 900);
    const x0 = MIDX - (w1 + w2) / 2;
    text(ctx, p1, x0, 1085, { size: S, weight: 800, color: '#ffffff', align: 'left' });
    text(ctx, p2, x0 + w1, 1085, { size: S, weight: 900, color: YEL, align: 'left' });
    text(ctx, 'drink a day?', MIDX, 1165, { size: S, weight: 800, color: '#ffffff' });
    const bob = 12 * Math.sin((t - END.ask) * 6);
    text(ctx, '👇', MIDX, 1290 + bob, { size: 96, weight: 400 });
    ctx.restore();
  }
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
  if (sceneAt(t).id === 'black') { endCard(ctx, t); return; }
  title(ctx, t); counter(ctx, t); followTag(ctx, t); factCard(ctx, t); stamp(ctx, t); subtitle(ctx, t);
}

// ---------------- the picture ----------------
export function drawFrame(ctx, t, opts, world) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
  if (opts.overlayOnly) { ctx.clearRect(0, 0, W, H); overlays(ctx, t); return; }
  const sc = sceneAt(t);
  if (sc.id === 'black') { endCard(ctx, t); return; }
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
  // 6. eyelids
  lids(ctx, fx.lids);
  if (opts.noText) return;
  overlays(ctx, t);
}
export { DURATION, BOXES };
