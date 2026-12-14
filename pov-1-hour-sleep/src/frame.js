// Draws one frame: the 3D view through your eyes, the tiredness effects (colour drift, wobble, blurry
// edges, dark corners, eyelids), and everything on top (title, day counter, subtitles, fact cards, end lines).
import { clamp, lerp, seg, ease, easeOut, easeIO, bump, text, textW, rr, wrap } from './kit.js';
import { SUBS, FACTS, END, sceneAt, DURATION } from './timeline.js';
import { shotAt } from './shots.js';

const W = 1080, H = 1920, MIDX = 475;          // words are centred on the part of the screen clear of Instagram's buttons
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const T1 = mk(W, H), SMALL = mk(270, 480), MASK = mk(W, H);
const t1 = T1.getContext('2d'), sm = SMALL.getContext('2d'), mask = MASK.getContext('2d');

// ---------------- the clock in the corner ----------------
const RATE = { alarm: 0, coffee: 3, fridge: 1.2, mirror: 0.6, lamp: 0.4, pillow: 0.4 };
export function clockAt(t) {
  const sc = sceneAt(t);
  if (!sc.clock) return null;
  let m = sc.clock[0] * 60 + sc.clock[1] + (t - sc.t) * (RATE[sc.id] ?? 0);
  if (sc.id === 'mirror' && t >= 13.65) m += 17;           // the microsleep ate 17 minutes
  m = Math.floor(m);
  return [Math.floor(m / 60) % 24, m % 60];
}
const fmt = ([h, m]) => `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;

// ---------------- overlays ----------------
function title(ctx, t) {
  const a = 1 - seg(t, 1.85, 2.0);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const F1 = 76, F2 = 96;
  const l1 = 'POV: you only slept', l2a = '1 hour', l2b = ' a night';
  const w1 = textW(ctx, l1, F1, 800), w2a = textW(ctx, l2a, F2, 900), w2b = textW(ctx, l2b, F2, 800);
  const w = Math.max(w1, w2a + w2b) + 84, h = 250, x = MIDX - w / 2, y = 205;
  const pop = 1 + 0.07 * (1 - easeOut(seg(t, 0, 0.3)));
  ctx.translate(MIDX, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 34, 'rgba(22,24,40,0.86)');
  ctx.shadowColor = 'transparent';
  text(ctx, l1, MIDX, y + 78, { size: F1, weight: 800, color: '#ffffff' });
  const x2 = MIDX - (w2a + w2b) / 2;
  // "1 hour" on a yellow highlight
  rr(ctx, x2 - 14, y + 128, w2a + 28, 98, 20, '#ffd23f');
  text(ctx, l2a, x2, y + 180, { size: F2, weight: 900, color: '#1d1b2e', align: 'left' });
  text(ctx, l2b, x2 + w2a + 6, y + 180, { size: F2, weight: 800, color: '#ffffff', align: 'left' });
  ctx.restore();
}

function battery(ctx, x, y, level) {
  const col = level > 0.5 ? '#7ddc7a' : level > 0.25 ? '#ffd23f' : '#ff6b5b';
  rr(ctx, x, y, 74, 36, 8, null, '#ffffff', 4); rr(ctx, x + 75, y + 11, 6, 14, 2, '#ffffff');
  rr(ctx, x + 6, y + 6, Math.max(4, 62 * level), 24, 4, col);
}
function dayCounter(ctx, t) {
  const sc = sceneAt(t);
  if (t < 2.0 || !sc.clock) return;
  const pop = 1 + 0.12 * (1 - easeOut(seg(t, sc.t, sc.t + 0.3)));
  const cl = clockAt(t);
  const x = 48, y = 118, w = 360, h = 150;
  const level = { 1: 0.85, 3: 0.45, 5: 0.2, 7: 0.06 }[sc.day];
  ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop);
  rr(ctx, 0, 0, w, h, 26, 'rgba(22,24,40,0.8)');
  text(ctx, `DAY ${sc.day}`, 28, 52, { size: 54, weight: 900, color: '#ffffff', align: 'left' });
  battery(ctx, 252, 34, level);
  text(ctx, fmt(cl), 28, 112, { size: 38, weight: 700, color: '#ffd23f', align: 'left' });
  text(ctx, 'slept 1 h', 334, 113, { size: 28, weight: 600, color: 'rgba(255,255,255,0.75)', align: 'right' });
  ctx.restore();
}

function subtitle(ctx, t) {
  const s = SUBS.find((x) => t >= x.t && t < x.end);
  if (!s) return;
  const a = ease(seg(t, s.t, s.t + 0.12)) * (1 - seg(t, s.end - 0.12, s.end));
  const size = 50, lines = wrap(ctx, s.text, size, 700, 860);
  const words = s.text.split(' ');
  const shown = s.rate ? Math.min(words.length, 1 + Math.floor((t - s.t) / s.rate)) : words.length;
  const lh = 70, w = Math.max(...lines.map((l) => textW(ctx, l, size, 700))) + 64, h = lines.length * lh + 34;
  const y = 1490 - h;
  ctx.save(); ctx.globalAlpha = a;
  rr(ctx, MIDX - w / 2, y, w, h, 20, 'rgba(10,10,16,0.72)');
  let left = shown;
  lines.forEach((l, i) => {
    const ws = l.split(' '); const vis = ws.slice(0, Math.max(0, left)).join(' '); left -= ws.length;
    const full = textW(ctx, l, size, 700);
    text(ctx, vis, MIDX - full / 2, y + 17 + lh / 2 + i * lh, { size, weight: 700, color: '#ffffff', align: 'left' });
  });
  ctx.restore();
}

function factCard(ctx, t) {
  const f = FACTS.find((x) => t >= x.t && t < x.end);
  if (!f) return;
  const inn = easeOut(seg(t, f.t, f.t + 0.35)), out = seg(t, f.end - 0.2, f.end);
  const x = 48 - (1 - inn) * 900, y = 300, w = 820, lh = 52, h = 96 + f.lines.length * lh;
  ctx.save(); ctx.globalAlpha = 1 - out;
  ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, 26, '#fffaf0');
  ctx.shadowColor = 'transparent';
  rr(ctx, x, y, 14, h, 7, '#ff8a3d');
  const tw = textW(ctx, f.head, 26, 800, 2) + 32;
  rr(ctx, x + 40, y + 24, tw, 42, 21, '#ff8a3d');
  text(ctx, f.head, x + 40 + tw / 2, y + 46, { size: 26, weight: 800, color: '#ffffff', spacing: 2 });
  f.lines.forEach((l, i) => text(ctx, l, x + 42, y + 108 + i * lh, { size: 42, weight: 700, color: '#25233a', align: 'left' }));
  ctx.restore();
}

function endCard(ctx, t) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const [e1, e2] = END;
  const a1 = ease(seg(t, e1.t, e1.t + 0.45));
  const a2 = ease(seg(t, e2.t, e2.t + 0.4));
  text(ctx, 'Adults need about', MIDX, 760, { size: 64, weight: 700, color: '#e9e6f2', a: a1 });
  // "7-9 hours" big, on yellow
  if (a1 > 0) {
    ctx.save(); ctx.globalAlpha = a1;
    const s = 1 + 0.12 * (1 - easeOut(seg(t, e1.t, e1.t + 0.35)));
    ctx.translate(MIDX, 875); ctx.scale(s, s);
    const tw = textW(ctx, '7-9 hours', 104, 900);
    rr(ctx, -tw / 2 - 26, -66, tw + 52, 132, 26, '#ffd23f');
    text(ctx, '7-9 hours', 0, 4, { size: 104, weight: 900, color: '#1d1b2e' });
    ctx.restore();
  }
  if (a2 > 0) {
    ctx.save(); ctx.globalAlpha = a2;
    const p1 = 'How many do ', p2 = 'YOU', p3 = ' get?', S = 68;
    const w1 = textW(ctx, p1, S, 800), w2 = textW(ctx, p2, S, 900), w3 = textW(ctx, p3, S, 800);
    const x0 = MIDX - (w1 + w2 + w3) / 2, y = 1065;
    text(ctx, p1, x0, y, { size: S, weight: 800, color: '#ffffff', align: 'left' });
    text(ctx, p2, x0 + w1, y, { size: S, weight: 900, color: '#ffd23f', align: 'left' });
    text(ctx, p3, x0 + w1 + w2, y, { size: S, weight: 800, color: '#ffffff', align: 'left' });
    // a drawn arrow pointing down to the comments, bobbing
    const bob = 14 * Math.sin((t - e2.t) * 6);
    ctx.translate(MIDX, 1150 + bob);
    ctx.fillStyle = '#ffd23f'; ctx.beginPath();
    ctx.moveTo(-22, 0); ctx.lineTo(22, 0); ctx.lineTo(22, 90); ctx.lineTo(58, 90); ctx.lineTo(0, 165); ctx.lineTo(-58, 90); ctx.lineTo(-22, 90); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// eyelids: black closing in from the top and bottom, with a soft warm edge
function lids(ctx, o) {
  if (o >= 0.999) return;
  const k = clamp(o);
  const open = lerp(0, 1300, k);                    // half-height of the open gap at the centre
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
export function drawFrame(ctx, t, opts, world) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
  const sc = sceneAt(t);
  if (sc.id === 'black') { endCard(ctx, t); return; }
  const S = shotAt(t);
  S.clock = clockAt(t);
  if (opts.cam) Object.assign(S.cam, opts.cam(S));
  if (opts.noHands) { S.R = { hide: true }; S.L = { hide: true }; S.legs = null; }
  if (opts.noProps) S.props = {};
  if (opts.fov) S.fov = opts.fov;
  const { renderer, stage } = world;
  stage.apply(S);
  renderer.render(stage.scene, stage.camera);
  const fx = { ...S.fx, ...(opts.fx ?? {}) };
  // 1. colour drift (saturation, hue) into T1
  t1.filter = `saturate(${fx.sat}) hue-rotate(${fx.hue}deg)`;
  t1.drawImage(renderer.domElement, 0, 0, W, H);
  t1.filter = 'none';
  // 2. wobbly walls: shift thin horizontal strips sideways in a slow wave
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (fx.wobble > 0.01) {
    const st = 12;
    for (let y = 0; y < H; y += st) {
      const dx = fx.wobble * Math.sin(y * 0.0065 + t * 4.2) + 0.4 * fx.wobble * Math.sin(y * 0.017 - t * 2.7);
      ctx.drawImage(T1, 0, y, W, st, dx - Math.abs(fx.wobble), y, W + 2 * Math.abs(fx.wobble), st);
    }
  } else ctx.drawImage(T1, 0, 0);
  // 3. a soft glow over everything (the cosy, soft-lit look)
  sm.filter = 'blur(3px)'; sm.drawImage(T1, 0, 0, 270, 480); sm.filter = 'none';
  ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.1; ctx.drawImage(SMALL, 0, 0, W, H); ctx.restore();
  // 4. tired eyes: edges go blurry (and the whole view while the eyes are nearly shut)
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
  // 5. dark corners
  const vg = ctx.createRadialGradient(W / 2, H / 2, 420, W / 2, H / 2, 1150);
  vg.addColorStop(0, 'rgba(10,6,16,0)'); vg.addColorStop(1, `rgba(10,6,16,${fx.vignette})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  // 6. eyelids
  lids(ctx, fx.lids);
  if (opts.noText) return;
  title(ctx, t); dayCounter(ctx, t); factCard(ctx, t); subtitle(ctx, t);
}
export { DURATION };
