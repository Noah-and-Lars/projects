// Draws one frame: the 3D view through your eyes, the eye effects (watery blur, dark corners, eyelids,
// the black while your eyes are shut) and the words on top (title, subtitles, AH-CHOO, the metre
// counter, the follow tag, the payoff and the end question).
import { clamp, lerp, seg, ease, easeOut, easeIO, bump, text, textW, rr, wrap } from './kit.js';
import { SUBS, CHOO, FOLLOW, PAYOFF, LENGTHS, ASK, T_SHUT, T_OPEN, C0, C1, counterAt, DURATION } from './timeline.js';
import { shotAt } from './shots.js';

const W = 1080, H = 1920, MIDX = 475;          // words centred on the part of the screen clear of Instagram's buttons
const RIGHT = 950, BOTTOM = 1574;              // nothing written right of / below these (right 12%, bottom 18%)
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const T1 = mk(W, H), SMALL = mk(270, 480), MASK = mk(W, H);
const t1 = T1.getContext('2d'), sm = SMALL.getContext('2d'), mask = MASK.getContext('2d');
const EMOJI = '"Noto Color Emoji"';
const BLIND_M = 28;                            // 27.8 m, rounded

function plate(ctx, x, y, w, h, a = 0.86) {
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 34, `rgba(16,18,30,${a})`); ctx.restore();
}
function emoji(ctx, ch, x, y, size) { ctx.save(); ctx.font = `${size}px ${EMOJI}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(ch, x, y); ctx.restore(); }

// ---------------- the title (frame 0) ----------------
function title(ctx, t) {
  const a = 1 - seg(t, 1.75, 1.95);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const l1 = 'POV: you sneeze', l2 = 'at ', l3 = '100 km/h';
  const F1 = 82, F3 = 96;
  const w2 = textW(ctx, l2, F1, 800), w3 = textW(ctx, l3, F3, 900);
  const w = Math.max(textW(ctx, l1, F1, 800), w2 + w3 + 40) + 84, h = 266, x = MIDX - w / 2, y = 150;
  const pop = 1 + 0.07 * (1 - easeOut(seg(t, 0, 0.28)));
  ctx.translate(MIDX, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
  plate(ctx, x, y, w, h, 0.88);
  text(ctx, l1, MIDX, y + 78, { size: F1, weight: 800 });
  const x2 = MIDX - (w2 + w3 + 28) / 2;
  text(ctx, l2, x2, y + 186, { size: F1, weight: 800, align: 'left' });
  rr(ctx, x2 + w2 - 4, y + 134, w3 + 32, 106, 20, '#ffd23f');
  text(ctx, l3, x2 + w2 + 12, y + 189, { size: F3, weight: 900, color: '#1d1b2e', align: 'left' });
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

// ---------------- AH-CHOO ----------------
function choo(ctx, t) {
  if (t < CHOO.t || t >= CHOO.end) return;
  const inn = easeOut(seg(t, CHOO.t, CHOO.t + 0.14)), out = seg(t, CHOO.end - 0.35, CHOO.end);
  const s = lerp(0.6, 1, inn) * (1 + 0.04 * out);
  ctx.save(); ctx.globalAlpha = inn * (1 - out);
  const shake = 10 * Math.exp(-(t - CHOO.t) * 7) * Math.sin((t - CHOO.t) * 55);
  ctx.translate(MIDX + shake, 860); ctx.scale(s, s); ctx.rotate(-0.05);
  ctx.font = '900 150px Inter'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = 22; ctx.strokeStyle = '#12131c'; ctx.strokeText('AH-CHOO!', 0, 0);
  ctx.fillStyle = '#ffffff'; ctx.fillText('AH-CHOO!', 0, 0);
  ctx.restore();
}

// ---------------- the metre counter on black ----------------
function closedEye(ctx, x, y, s, col) {
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x, y - 18 * s, 34 * s, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
  for (const k of [-2, -1, 0, 1, 2]) { const a = Math.PI / 2 + k * 0.28; const px = x + Math.cos(a) * 34 * s, py = y - 18 * s + Math.sin(a) * 34 * s; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * 14 * s, py + Math.sin(a) * 14 * s); ctx.stroke(); }
  ctx.restore();
}
function carIcon(ctx, x, y, w, col) {        // a little side-on car, x = left end, y = wheel line
  const h = w * 0.3;
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.roundRect(x, y - h * 0.85, w, h * 0.55, h * 0.2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + w * 0.22, y - h * 0.8); ctx.lineTo(x + w * 0.34, y - h * 1.35); ctx.lineTo(x + w * 0.68, y - h * 1.35); ctx.lineTo(x + w * 0.82, y - h * 0.8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#12131c'; for (const k of [0.24, 0.76]) { ctx.beginPath(); ctx.arc(x + w * k, y - h * 0.3, h * 0.3, 0, Math.PI * 2); ctx.fill(); }
}
function counter(ctx, t) {
  if (t < C0 - 0.2 || t >= T_OPEN) return;
  const a = ease(seg(t, C0 - 0.2, C0 + 0.15)) * (1 - seg(t, T_OPEN - 0.25, T_OPEN));
  const k = counterAt(t), m = Math.min(BLIND_M, Math.floor(k * 27.8 + 1e-6 + (k >= 1 ? 1 : 0)));
  const done = t >= C1;
  ctx.save(); ctx.globalAlpha = a;
  // "EYES CLOSED" with a closed-eye mark, and the real time ticking
  closedEye(ctx, MIDX, 520, 1.2, '#ff8a6b');
  text(ctx, 'EYES CLOSED', MIDX, 620, { size: 46, weight: 800, color: '#ff8a6b', spacing: 4 });
  // the big number, popping on every metre
  const ph = (k * 27.8) % 1, pop = 1 + (done ? 0.18 * (1 - easeOut(seg(t, C1, C1 + 0.3))) : 0.06 * (1 - easeOut(clamp(ph * 3))));
  ctx.save(); ctx.translate(MIDX, 840); ctx.scale(pop, pop);
  const num = String(m), F = 250;
  const wn = textW(ctx, num, F, 900), wu = textW(ctx, ' m', 120, 800);
  text(ctx, num, -(wn + wu) / 2, 0, { size: F, weight: 900, color: done ? '#ffd23f' : '#ffffff', align: 'left' });
  text(ctx, ' m', -(wn + wu) / 2 + wn, 38, { size: 120, weight: 800, color: done ? '#ffd23f' : '#ffffff', align: 'left' });
  ctx.restore();
  text(ctx, 'driving blind at 100 km/h', MIDX, 1015, { size: 44, weight: 700, color: '#c9c6d6' });
  text(ctx, `${(k * 1.0).toFixed(1)} s`, MIDX, 1085, { size: 40, weight: 700, color: '#8f8ba3' });
  // a ruler: your car creeping along 28 m, with a faint tick every car length (4.5 m)
  const x0 = 110, x1 = 840, y = 1235, px = (d) => lerp(x0, x1, d / BLIND_M);
  ctx.fillStyle = '#2a2633'; ctx.fillRect(x0, y, x1 - x0, 8);
  ctx.fillStyle = '#ff8a6b'; ctx.fillRect(x0, y, px(k * 27.8) - x0, 8);
  for (let d = 0; d <= BLIND_M + 0.01; d += 4.5) { ctx.fillStyle = '#4a4458'; ctx.fillRect(px(d) - 2, y - 14, 4, 36); }
  carIcon(ctx, px(k * 27.8) - 70, y - 10, 70, '#e9e6f2');
  text(ctx, '0 m', x0, y + 56, { size: 30, weight: 600, color: '#6f6a82' });
  text(ctx, `${BLIND_M} m`, x1, y + 56, { size: 30, weight: 600, color: '#6f6a82' });
  ctx.restore();
}

// ---------------- FOLLOW FOR MORE: small plate top-left, slides in, fades out ----------------
function followTag(ctx, t) {
  if (t < FOLLOW.t || t >= FOLLOW.end) return;
  const inn = easeOut(seg(t, FOLLOW.t, FOLLOW.t + 0.35)), out = seg(t, FOLLOW.end - 0.35, FOLLOW.end);
  const size = 34, tw = textW(ctx, FOLLOW.text, size, 800, 1), w = tw + 108, h = 72, x = 48 - (1 - inn) * 40, y = 120;
  ctx.save(); ctx.globalAlpha = inn * (1 - out);
  rr(ctx, x, y, w, h, 36, 'rgba(40,38,52,0.9)');
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x + 38, y + h / 2, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d1b2e'; ctx.fillRect(x + 29, y + h / 2 - 3, 18, 6); ctx.fillRect(x + 35, y + h / 2 - 9, 6, 18);
  text(ctx, FOLLOW.text, x + 72, y + h / 2 + 1, { size, weight: 800, align: 'left', spacing: 1 });
  ctx.restore();
}

// ---------------- the payoff ----------------
function payoff(ctx, t) {
  if (t < PAYOFF.t || t >= PAYOFF.end) return;
  const a = ease(seg(t, PAYOFF.t, PAYOFF.t + 0.15)) * (1 - seg(t, PAYOFF.end - 0.2, PAYOFF.end));
  const l1 = 'YOU JUST DROVE', l2 = '28 METRES', l3 = 'BLIND';
  const in2 = seg(t, PAYOFF.t + 0.25, PAYOFF.t + 0.4), in3 = seg(t, PAYOFF.t + 0.55, PAYOFF.t + 0.7);
  const w = textW(ctx, l2, 120, 900) + 140, h = 400, x = MIDX - w / 2, y = 140;
  ctx.save(); ctx.globalAlpha = a;
  plate(ctx, x, y, w, h, 0.9);
  text(ctx, l1, MIDX, y + 72, { size: 62, weight: 800 });
  if (in2 > 0) {
    ctx.save(); const s = 1 + 0.25 * (1 - easeOut(in2)); ctx.globalAlpha = a * easeOut(in2);
    ctx.translate(MIDX, y + 196); ctx.scale(s, s);
    const tw = textW(ctx, l2, 120, 900); rr(ctx, -tw / 2 - 26, -74, tw + 52, 148, 24, '#ffd23f');
    text(ctx, l2, 0, 6, { size: 120, weight: 900, color: '#1d1b2e' }); ctx.restore();
  }
  if (in3 > 0) {
    ctx.save(); const s = 1 + 0.25 * (1 - easeOut(in3)); ctx.globalAlpha = a * easeOut(in3);
    ctx.translate(MIDX, y + 330); ctx.scale(s, s); text(ctx, l3, 0, 0, { size: 96, weight: 900, color: '#ff6b5b', spacing: 6 }); ctx.restore();
  }
  ctx.restore();
}

// ---------------- the end: car lengths, the facts, the question ----------------
function lengths(ctx, t) {
  if (t < LENGTHS.t || t >= LENGTHS.end) return;
  const a = ease(seg(t, LENGTHS.t, LENGTHS.t + 0.2)) * (1 - seg(t, LENGTHS.end - 0.3, LENGTHS.end));
  const w = 850, h = 560, x = MIDX - w / 2, y = 130;
  ctx.save(); ctx.globalAlpha = a;
  plate(ctx, x, y, w, h, 0.9);
  text(ctx, 'THAT\'S ABOUT', MIDX, y + 70, { size: 56, weight: 800, color: '#e9e6f2' });
  const l = '6 CAR LENGTHS', F = 84, wl = textW(ctx, l, F, 900);
  text(ctx, l, MIDX - 40, y + 160, { size: F, weight: 900, color: '#ffd23f' });
  emoji(ctx, '😳', MIDX - 40 + wl / 2 + 14, y + 158, 80);
  // six cars popping in one by one, end to end (6 x 4.5 m = 27 m)
  const cw = 118, gx = MIDX - (6 * cw) / 2;
  for (let i = 0; i < 6; i++) {
    const p = easeOut(seg(t, LENGTHS.t + 0.25 + i * 0.12, LENGTHS.t + 0.4 + i * 0.12));
    if (p <= 0) continue;
    ctx.save(); ctx.globalAlpha = a * p; ctx.translate(0, (1 - p) * 30);
    carIcon(ctx, gx + i * cw + 4, y + 300, cw - 8, ['#4fc3ff', '#ff8a6b', '#7ddc7a', '#ffd23f', '#c49bff', '#ff6b9a'][i]);
    ctx.restore();
  }
  ctx.fillStyle = '#6f6a82'; ctx.fillRect(gx, y + 312, 6 * cw, 4);
  const fa = ease(seg(t, LENGTHS.t + 1.2, LENGTHS.t + 1.5));
  const lines = ['At 100 km/h you cover about 28 m', 'every second. A sneeze can shut your', 'eyes for up to about 1 second.'];
  lines.forEach((s, i) => text(ctx, s, MIDX, y + 385 + i * 52, { size: 38, weight: 600, color: '#c9c6d6', a: fa }));
  ctx.restore();
}
function ask(ctx, t) {
  if (t < ASK.t || t >= ASK.end) return;
  const a = ease(seg(t, ASK.t, ASK.t + 0.25)) * (1 - seg(t, ASK.end - 0.3, ASK.end));
  const pop = 1 + 0.08 * (1 - easeOut(seg(t, ASK.t, ASK.t + 0.3)));
  const w = 850, h = 230, x = MIDX - w / 2, y = 1220;
  ctx.save(); ctx.globalAlpha = a;
  ctx.translate(MIDX, y + h / 2); ctx.scale(pop, pop); ctx.translate(-MIDX, -(y + h / 2));
  plate(ctx, x, y, w, h, 0.92);
  text(ctx, 'DO YOU CLOSE YOUR EYES', MIDX, y + 72, { size: 58, weight: 900 });
  const l2 = 'WHEN YOU SNEEZE?', wl = textW(ctx, l2, 58, 900);
  text(ctx, l2, MIDX - 38, y + 156, { size: 58, weight: 900, color: '#ffd23f' });
  const bob = 8 * Math.sin((t - ASK.t) * 6);
  emoji(ctx, '👇', MIDX - 38 + wl / 2 + 12, y + 152 + bob, 64);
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
  if (S.blind && !opts.see) {
    // eyes shut: almost black, the faintest warm glow of daylight through the eyelids
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(W / 2, H * 0.42, 100, W / 2, H * 0.42, 1100);
    g.addColorStop(0, 'rgba(46,10,8,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else {
    if (opts.cam) Object.assign(S.cam, opts.cam(S));
    if (opts.noHands) { S.R = { hide: true }; S.L = { hide: true }; }
    const { renderer, stage } = world;
    stage.apply(S);
    renderer.render(stage.scene, stage.camera);
    t1.filter = `saturate(${fx.sat})`; t1.drawImage(renderer.domElement, 0, 0, W, H); t1.filter = 'none';
    ctx.drawImage(T1, 0, 0);
    // brake lights bloom (so they read even when the truck is far away)
    for (const g of S.glows ?? []) {
      const rg = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, g.r);
      rg.addColorStop(0, 'rgba(255,60,40,0.75)'); rg.addColorStop(0.35, 'rgba(255,40,30,0.3)'); rg.addColorStop(1, 'rgba(255,30,20,0)');
      ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = rg; ctx.fillRect(g.x - g.r, g.y - g.r, 2 * g.r, 2 * g.r); ctx.restore();
    }
    // a soft glow over everything (bright things bloom a little: brake lights, sky)
    sm.filter = 'blur(3px)'; sm.drawImage(T1, 0, 0, 270, 480); sm.filter = 'none';
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.12; ctx.drawImage(SMALL, 0, 0, W, H); ctx.restore();
    // watery eyes: blurry edges (more as the sneeze builds)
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
  }
  if (opts.noText) return;
  title(ctx, t); subtitle(ctx, t); choo(ctx, t); counter(ctx, t); followTag(ctx, t); payoff(ctx, t); lengths(ctx, t); ask(ctx, t);
  if (opts.guides) { ctx.fillStyle = 'rgba(255,0,0,0.25)'; ctx.fillRect(RIGHT, 0, W - RIGHT, H); ctx.fillRect(0, BOTTOM, W, H - BOTTOM); }
}
export { DURATION };
