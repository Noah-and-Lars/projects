// Draws one frame: the 3D view through your eyes, the tiredness effects (colour drift, wobble, double
// vision, breathing walls, blurry edges, dark corners, eyelids, soft fades), and everything on top
// (title, hour counter, follow tag, subtitles, fact cards, the microsleep label, end lines).
import { clamp, lerp, seg, ease, easeOut, easeIO, bump, vnoise, text, textW, rr, wrap, melt, BOXES } from './kit.js';
import { SUBS, FACTS, END, FOLLOW, MICRO, LOOP_FADE, sceneAt, SCENES, DURATION } from './timeline.js';
import { shotAt } from './shots.js';

const W = 1080, H = 1920, MIDX = 475;          // words are centred on the part of the screen clear of Instagram's buttons
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const T1 = mk(W, H), SMALL = mk(270, 480), MASK = mk(W, H), LOOPC = mk(W, H), HUDC = mk(300, 100);
const t1 = T1.getContext('2d'), sm = SMALL.getContext('2d'), mask = MASK.getContext('2d'), lc = LOOPC.getContext('2d'), hc = HUDC.getContext('2d');

// ---------------- overlays ----------------
function title(ctx, t) {
  const a = 1 - seg(t, 1.05, 1.25);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha *= a;
  const F1 = 70, F2 = 92;
  const l1 = 'POV: you stay awake', l2a = 'for ', l2b = '72 hours';
  const w1 = textW(ctx, l1, F1, 800), w2a = textW(ctx, l2a, F2, 800), w2b = textW(ctx, l2b, F2, 900);
  const w = Math.max(w1, w2a + w2b + 28) + 80, h = 240, x = MIDX - w / 2, y = 205;
  const pop = 1 + 0.07 * (1 - easeOut(seg(t, -0.4, 0.1)));
  ctx.translate(MIDX, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 34, 'rgba(22,24,40,0.86)');
  ctx.shadowColor = 'transparent';
  text(ctx, l1, MIDX, y + 74, { size: F1, weight: 800, color: '#ffffff' });
  const x2 = MIDX - (w2a + w2b + 28) / 2;
  text(ctx, l2a, x2, y + 172, { size: F2, weight: 800, color: '#ffffff', align: 'left' });
  // "72 hours" on a yellow highlight
  rr(ctx, x2 + w2a, y + 122, w2b + 28, 98, 20, '#ffd23f');
  text(ctx, l2b, x2 + w2a + 14, y + 172, { size: F2, weight: 900, color: '#1d1b2e', align: 'left' });
  ctx.restore();
}

function battery(ctx, x, y, level) {
  const col = level > 0.5 ? '#7ddc7a' : level > 0.25 ? '#ffd23f' : '#ff6b5b';
  rr(ctx, x, y, 74, 36, 8, null, '#ffffff', 4); rr(ctx, x + 75, y + 11, 6, 14, 2, '#ffffff');
  rr(ctx, x + 6, y + 6, Math.max(4, 62 * level), 24, 4, col);
}
const LEVEL = { 1: 0.95, 12: 0.75, 24: 0.42, 48: 0.18, 72: 0.06 };
// the hour counter, top left: the number rolls up at every jump; in hour 48 its digits melt too
function hourCounter(ctx, t) {
  const sc = sceneAt(t);
  if (t < 1.25 || !sc.room) return;
  const prev = SCENES[SCENES.indexOf(sc) - 1];
  const t0 = sc.id === 'h12' ? 1.25 : sc.t;
  const roll = easeOut(seg(t, t0, t0 + 0.45));
  const hour = Math.round(lerp(prev ? prev.hour : sc.hour, sc.hour, roll));
  const pop = 1 + 0.12 * (1 - easeOut(seg(t, t0 + 0.3, t0 + 0.6)));
  const x = 48, y = 118, w = 410, h = 150;
  ctx.save(); ctx.translate(x, y); ctx.scale(pop, pop);
  rr(ctx, 0, 0, w, h, 26, 'rgba(22,24,40,0.8)');
  const m = sc.id === 'h48' ? 0.7 * easeIO(seg(t, 11.25, 12.85)) : sc.id === 'h72' ? 0.7 : 0;
  hc.clearRect(0, 0, 300, 100);
  text(hc, `HOUR ${hour}`, 28, 52, { size: 54, weight: 900, color: '#ffffff', align: 'left' });
  if (m > 0) melt(ctx, HUDC, 0, 0, 290, 88, m, { col: 3, drip: 0.45, seed: 11 });
  else ctx.drawImage(HUDC, 0, 0);
  if (BOXES.on) text(ctx, `HOUR ${hour}`, 28, 52, { size: 54, weight: 900, a: 0.001 });
  battery(ctx, 306, 34, LEVEL[sc.hour]);
  text(ctx, 'AWAKE', 28, 112, { size: 36, weight: 800, color: '#ffd23f', align: 'left', spacing: 1 });
  text(ctx, 'sleep: 0 h', 386, 113, { size: 28, weight: 600, color: 'rgba(255,255,255,0.75)', align: 'right' });
  ctx.restore();
}

// "FOLLOW FOR MORE": a small plate that slides in from the left under the counter, and fades out
function followTag(ctx, t) {
  if (t < FOLLOW.t || t >= FOLLOW.end) return;
  const inn = easeOut(seg(t, FOLLOW.t, FOLLOW.t + 0.35)), out = seg(t, FOLLOW.end - 0.35, FOLLOW.end);
  const a = inn * (1 - out);
  const size = 34, tw = textW(ctx, FOLLOW.text, size, 800, 1), w = tw + 108, h = 72, x = 48 - (1 - inn) * 40, y = 290;
  ctx.save(); ctx.globalAlpha *= a;
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  rr(ctx, x, y, w, h, 36, 'rgba(16,18,34,0.84)');
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x + 38, y + h / 2, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d1b2e'; ctx.fillRect(x + 29, y + h / 2 - 3, 18, 6); ctx.fillRect(x + 35, y + h / 2 - 9, 6, 18);
  text(ctx, FOLLOW.text, x + 72, y + h / 2 + 1, { size, weight: 800, color: '#ffffff', align: 'left', spacing: 1 });
  ctx.restore();
}

function subtitle(ctx, t) {
  const s = SUBS.find((x) => t >= x.t && t < x.end);
  if (!s) return;
  const a = ease(seg(t, s.t, s.t + 0.12)) * (1 - seg(t, s.end - 0.12, s.end));
  const size = 50, lines = wrap(ctx, s.text, size, 700, 820);
  const words = s.text.split(' ');
  const shown = s.rate ? Math.min(words.length, 1 + Math.floor((t - s.t) / s.rate)) : words.length;
  const lh = 70, w = Math.max(...lines.map((l) => textW(ctx, l, size, 700))) + 64, h = lines.length * lh + 34;
  const y = 1490 - h;
  ctx.save(); ctx.globalAlpha *= a;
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
  const x = 48 - (1 - inn) * 40, y = 300, w = 820, lh = 52, h = 96 + f.lines.length * lh;
  ctx.save(); ctx.globalAlpha *= inn * (1 - out);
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

// the microsleep: a quiet label while the picture fades out and back
function microLabel(ctx, t) {
  if (t < MICRO.t || t >= MICRO.end) return;
  const a = ease(seg(t, MICRO.t, MICRO.t + 0.25)) * (1 - seg(t, MICRO.end - 0.2, MICRO.end));
  ctx.save(); ctx.globalAlpha *= a;
  text(ctx, 'MICROSLEEP', MIDX, 900, { size: 72, weight: 900, color: '#ffffff', spacing: 3 });
  text(ctx, 'a few seconds of sleep', MIDX, 985, { size: 40, weight: 600, color: 'rgba(255,255,255,0.85)' });
  text(ctx, 'you don\'t even notice', MIDX, 1035, { size: 40, weight: 600, color: 'rgba(255,255,255,0.85)' });
  ctx.restore();
}

function endText(ctx, t) {
  const [e1, e2] = END;
  const out = 1 - seg(t, LOOP_FADE[0] - 0.25, LOOP_FADE[0]);
  const a1 = ease(seg(t, e1.t, e1.t + 0.45)) * out, a2 = ease(seg(t, e2.t, e2.t + 0.4)) * out;
  if (a1 > 0) {
    ctx.save(); ctx.globalAlpha *= a1;
    const s = 1 + 0.12 * (1 - easeOut(seg(t, e1.t, e1.t + 0.35)));
    ctx.translate(MIDX, 700); ctx.scale(s, s);
    const tw = textW(ctx, e1.text, 84, 900);
    rr(ctx, -tw / 2 - 28, -70, tw + 56, 140, 28, '#ffd23f');
    text(ctx, e1.text, 0, 4, { size: 84, weight: 900, color: '#1d1b2e' });
    const wob = 0.12 * Math.sin((t - e1.t) * 5);
    ctx.translate(0, 190); ctx.rotate(wob);
    text(ctx, '😵', 0, 0, { size: 130, weight: 400 });
    ctx.restore();
  }
  if (a2 > 0) {
    ctx.save(); ctx.globalAlpha *= a2;
    const S = 66;
    text(ctx, 'HOW LONG HAVE', MIDX, 1080, { size: S, weight: 900, color: '#ffffff' });
    const p1 = 'YOU ', p2 = 'STAYED UP?';
    const w1 = textW(ctx, p1, S, 900), w2 = textW(ctx, p2, S, 900), x0 = MIDX - (w1 + w2) / 2;
    text(ctx, p1, x0, 1165, { size: S, weight: 900, color: '#ffffff', align: 'left' });
    text(ctx, p2, x0 + w1, 1165, { size: S, weight: 900, color: '#ffd23f', align: 'left' });
    const bob = 14 * Math.sin((t - e2.t) * 6);
    text(ctx, '👇', MIDX, 1310 + bob, { size: 104, weight: 400 });
    ctx.restore();
  }
}

function overlays(ctx, t) {
  const sc = sceneAt(t);
  if (sc.id === 'black') { endText(ctx, t); return; }
  title(ctx, t); hourCounter(ctx, t); followTag(ctx, t); factCard(ctx, t); subtitle(ctx, t); microLabel(ctx, t);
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
  if (opts.overlayOnly) { ctx.clearRect(0, 0, W, H); overlays(ctx, t); return; }
  const sc = sceneAt(t);
  if (sc.id === 'black') {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    endText(ctx, t);
    // the loop: the first shot fades in over the last 0.4 s (drawn at t - DURATION, i.e. just before frame 0)
    const k = seg(t, LOOP_FADE[0], LOOP_FADE[1]);
    if (k > 0) {
      drawFrame(lc, t - DURATION, opts, world);
      ctx.globalAlpha = easeIO(k); ctx.drawImage(LOOPC, 0, 0); ctx.globalAlpha = 1;
    }
    return;
  }
  const S = shotAt(t);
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
  // 2. the picture: breathing zoom (hour 48), jitter (hour 12), wobbly walls in thin strips
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const sh = 3.5 * (fx.shake ?? 0), z = 1 + 0.03 * (fx.breathe ?? 0) + 0.008 * (fx.shake ?? 0);
  const ox = sh * vnoise(t * 37), oy = sh * vnoise(t * 41 + 7);
  ctx.save(); ctx.translate(W / 2 + ox, H / 2 + oy); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  if (fx.wobble > 0.01) {
    const st = 12;
    for (let y = 0; y < H; y += st) {
      const dx = fx.wobble * Math.sin(y * 0.0065 + t * 4.2) + 0.4 * fx.wobble * Math.sin(y * 0.017 - t * 2.7);
      ctx.drawImage(T1, 0, y, W, st, dx - Math.abs(fx.wobble), y, W + 2 * Math.abs(fx.wobble), st);
    }
  } else ctx.drawImage(T1, 0, 0);
  ctx.restore();
  // 2b. double vision (hour 24): a faint second copy, drifting sideways
  if (fx.ghost > 0.01) {
    ctx.save(); ctx.globalAlpha = fx.ghost;
    ctx.drawImage(T1, 22 + 10 * Math.sin(t * 1.3), 6 * Math.sin(t * 0.9));
    ctx.restore();
  }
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
  // 6. eyelids, then the soft fade to black (microsleep, the end)
  lids(ctx, fx.lids);
  if (fx.dim > 0.001) { ctx.fillStyle = `rgba(0,0,0,${fx.dim})`; ctx.fillRect(0, 0, W, H); }
  if (opts.noText) return;
  overlays(ctx, t);
}
export { DURATION, sceneAt, BOXES };
