// The one small window: what the crew can see outside. Everything inside is a function of t.
import { C, clamp, lerp, seg, ease, easeIO, hash, vnoise, mixHex, circle } from './draw.js';
import { ALT } from './timeline.js';

export const WIN = { cx: 540, cy: 330, top: 152, bot: 506, wt: 188, wb: 230, r: 40 };

export function winPath(ctx, grow = 0) {
  const { cx, top, bot, wt, wb, r } = WIN;
  const g = grow, T = top - g, B = bot + g, a = wt + g, b = wb + g;
  ctx.beginPath();
  ctx.moveTo(cx - a + r, T); ctx.lineTo(cx + a - r, T); ctx.quadraticCurveTo(cx + a, T, cx + a + (b - a) * (r / (B - T)), T + r);
  ctx.lineTo(cx + b - (b - a) * (r / (B - T)), B - r); ctx.quadraticCurveTo(cx + b, B, cx + b - r, B);
  ctx.lineTo(cx - b + r, B); ctx.quadraticCurveTo(cx - b, B, cx - b + (b - a) * (r / (B - T)), B - r);
  ctx.lineTo(cx - a - (b - a) * (r / (B - T)), T + r); ctx.quadraticCurveTo(cx - a, T, cx - a + r, T);
  ctx.closePath();
}

const SKY = [ // altitude km, top colour, bottom colour
  [0, '#5aa6e8', '#cbe6f8'], [6, '#3478cc', '#9fcdf0'], [13, '#183f8f', '#5d98dc'], [20, '#0a1d4f', '#2f66b8'], [28, '#02050f', '#123473'],
];
export function skyAt(alt) {
  for (let i = 0; i < SKY.length - 1; i++) {
    const [a0, t0, b0] = SKY[i], [a1, t1, b1] = SKY[i + 1];
    if (alt <= a1) { const x = clamp((alt - a0) / (a1 - a0)); return [mixHex(t0, t1, x), mixHex(b0, b1, x)]; }
  }
  return [SKY[SKY.length - 1][1], SKY[SKY.length - 1][2]];
}

// a flat cloud: overlapping circles in two tones (lit top, shaded bottom)
function cloud(ctx, x, y, s, seed, stretch, col, shade) {
  const n = 12;
  const puffs = Array.from({ length: n }, (_, i) => { const u = i / (n - 1) - 0.5; return { dx: u * 300 * s + (hash(seed + i) - 0.5) * 40 * s, dy: (hash(seed + i * 3.1) - 0.3) * 30 * s - (0.25 - u * u) * 70 * s, r: (22 + hash(seed + i * 7.7) * 30) * s * (1.2 - Math.abs(u)) }; });
  ctx.save(); ctx.translate(x, y); ctx.scale(1, stretch);
  ctx.fillStyle = shade; for (const p of puffs) { ctx.beginPath(); ctx.arc(p.dx, p.dy + p.r * 0.25, p.r, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = col; for (const p of puffs) { ctx.beginPath(); ctx.arc(p.dx - p.r * 0.08, p.dy - p.r * 0.05, p.r * 0.86, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

// the launch tower: a red-brown lattice with a swing arm, seen to the side of the window
function tower(ctx, x, top, h) {
  const w = 120, col = '#7a3424', lo = '#5a2519', hi = '#9a4a33';
  ctx.fillStyle = lo; ctx.fillRect(x - w / 2, top, w, h);
  ctx.save(); ctx.beginPath(); ctx.rect(x - w / 2, top, w, h); ctx.clip();
  ctx.strokeStyle = col; ctx.lineWidth = 7;
  for (let y = top; y < top + h; y += 80) { ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.lineTo(x + w / 2, y + 80); ctx.moveTo(x + w / 2, y); ctx.lineTo(x - w / 2, y + 80); ctx.stroke(); }
  ctx.fillStyle = hi; for (let y = top; y < top + h; y += 80) ctx.fillRect(x - w / 2, y - 5, w, 10);
  ctx.restore();
  ctx.fillStyle = hi; ctx.fillRect(x - w / 2 - 6, top, 14, h); ctx.fillStyle = col; ctx.fillRect(x + w / 2 - 8, top, 14, h);
  // swing arm and its walkway, folded away from the rocket
  ctx.fillStyle = '#6f6f70'; ctx.fillRect(x - w / 2 - 150, top + 150, 150, 26); ctx.fillStyle = '#8b8b8c'; ctx.fillRect(x - w / 2 - 150, top + 150, 150, 8);
  ctx.fillStyle = '#5a5a5b'; for (let i = 0; i < 6; i++) ctx.fillRect(x - w / 2 - 145 + i * 25, top + 176, 6, 34);
  // beacon on top
  ctx.fillStyle = '#4b4b4c'; ctx.fillRect(x - 10, top - 40, 20, 40);
  circle(ctx, x, top - 46, 9, '#ff5a3c');
}

export function drawWindowView(ctx, t, shakeX, shakeY) {
  const alt = ALT(t);
  const { cx, cy } = WIN;
  ctx.save();
  winPath(ctx); ctx.clip();
  // the view itself shakes a little more than the cabin, so the cabin seems to rattle against the outside
  ctx.translate(cx + shakeX * 0.6, cy + shakeY * 0.6);
  const roll = -0.32 * easeIO(seg(t, 4.9, 8.2)) + 0.012 * vnoise(t * 3);
  ctx.rotate(roll);
  const [top, bot] = skyAt(alt);
  const g = ctx.createLinearGradient(0, -420, 0, 300); g.addColorStop(0, top); g.addColorStop(1, bot);
  ctx.fillStyle = g; ctx.fillRect(-700, -700, 1400, 1400);
  // stars come out as the sky goes black
  const starA = seg(t, 15, 21);
  if (starA > 0) {
    for (let i = 0; i < 70; i++) {
      const sx = (hash(i * 1.7) - 0.5) * 900, sy = (hash(i * 9.1) - 0.5) * 900 - 100;
      ctx.globalAlpha = starA * (0.35 + 0.65 * hash(i * 4.3)) * (0.8 + 0.2 * Math.sin(t * 7 + i));
      ctx.fillStyle = '#ffffff'; ctx.fillRect(sx, sy, hash(i) > 0.85 ? 3 : 2, hash(i) > 0.85 ? 3 : 2);
    }
    ctx.globalAlpha = 1;
  }
  // the ground falls away below the window, then returns far below as the curved edge of the Earth
  const hy = t < 9 ? lerp(70, 330, easeIO(seg(t, 0, 7))) : lerp(330, 80, easeIO(seg(t, 9, 17)));
  const R = t < 9 ? 60000 : lerp(60000, 1500, Math.pow(seg(t, 9, 21), 0.35));
  const late = seg(t, 9, 18);
  const land = mixHex('#5e7d45', '#2c5a96', late), haze = mixHex('#b9d3df', '#8fc4f2', late);
  ctx.fillStyle = haze; ctx.beginPath(); ctx.arc(0, hy + R - 10, R + 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = land; ctx.beginPath(); ctx.arc(0, hy + R, R, 0, Math.PI * 2); ctx.fill();
  // fields and roads near the pad, cloud flecks on the far-away Earth
  ctx.save(); ctx.beginPath(); ctx.arc(0, hy + R, R, 0, Math.PI * 2); ctx.clip();
  if (late < 1) {
    ctx.globalAlpha = 1 - late;
    for (let i = 0; i < 14; i++) { ctx.fillStyle = i % 3 ? '#557341' : '#6b8b4f'; ctx.fillRect(-500 + hash(i) * 900, hy + 10 + hash(i * 3) * 180, 60 + hash(i * 5) * 160, 18 + hash(i * 7) * 40); }
    ctx.fillStyle = '#9a9a92'; ctx.fillRect(-600, hy + 46, 1200, 6);
  }
  if (late > 0) {
    ctx.globalAlpha = late * 0.85; ctx.fillStyle = '#e8f1fb';
    for (let i = 0; i < 26; i++) { const x = -420 + hash(i * 2.3) * 840, y = hy + 8 + Math.pow(hash(i * 6.1), 1.6) * 160; ctx.beginPath(); ctx.ellipse(x, y, 16 + hash(i) * 40, 3 + hash(i * 3) * 5, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore(); ctx.globalAlpha = 1;
  // launch tower and smoke, only in the first seconds
  if (t < 3.4) {
    const fall = 70 * t * t + 40 * t;
    tower(ctx, 190, -190 + fall, 900);
    ctx.globalAlpha = clamp(1 - t / 3.2);
    for (let i = 0; i < 9; i++) cloud(ctx, -300 + i * 80, 175 + fall * 0.7 + (i % 2) * 30, 0.9, 50 + i, 0.75, '#eeeeea', '#c9c8c1');
    ctx.globalAlpha = 1;
  }
  // clouds rushing past (downwards: we are climbing). Most of them in the layer at 6 to 9 s.
  for (let i = 0; i < 16; i++) {
    const tc = 2.6 + i * 0.62 + hash(i * 3.3) * 0.5;          // the moment this cloud crosses the middle
    const dur = lerp(1.0, 0.45, clamp((tc - 3) / 8));          // faster and faster
    const p = (t - tc) / dur;
    if (p < -1.2 || p > 1.2) continue;
    const x = (hash(i * 5.5) - 0.5) * 460, y = p * 460;
    const thin = tc > 11;
    ctx.globalAlpha = thin ? 0.55 : 0.95;
    cloud(ctx, x, y, thin ? 0.7 : 1.1, 100 + i * 13, 1.0 + 0.6 * clamp((tc - 4) / 6), '#f7f9fb', '#cfdbe6');
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // engine light on the lower edge of the glass, flickering
  ctx.save(); winPath(ctx); ctx.clip();
  const fl = 0.55 + 0.25 * vnoise(t * 23) + 0.2 * vnoise(t * 61 + 4);
  const eg = ctx.createRadialGradient(cx, WIN.bot + 40, 10, cx, WIN.bot + 40, 260);
  eg.addColorStop(0, `rgba(255,170,70,${0.38 * fl})`); eg.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = eg; ctx.fillRect(cx - 300, WIN.top, 600, 400);
  // glass: flat reflection bands and a soft inner shadow under the frame
  ctx.globalAlpha = 0.08; ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(cx - 120, WIN.top - 10); ctx.lineTo(cx - 40, WIN.top - 10); ctx.lineTo(cx - 230, WIN.bot + 10); ctx.lineTo(cx - 310, WIN.bot + 10); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx - 10, WIN.top - 10); ctx.lineTo(cx + 15, WIN.top - 10); ctx.lineTo(cx - 175, WIN.bot + 10); ctx.lineTo(cx - 200, WIN.bot + 10); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 22; ctx.strokeStyle = 'rgba(0,0,0,0.28)'; winPath(ctx, 6); ctx.stroke();
  ctx.restore();
}

export function drawWindowFrame(ctx) {
  // thick frame, a raised ring and bolts
  ctx.save();
  winPath(ctx, 46); ctx.fillStyle = C.edge; ctx.fill();
  winPath(ctx, 42); ctx.fillStyle = '#3a414b'; ctx.fill();
  winPath(ctx, 30); ctx.fillStyle = '#4a525d'; ctx.fill();
  winPath(ctx, 26); ctx.fillStyle = '#353c45'; ctx.fill();
  winPath(ctx, 10); ctx.fillStyle = '#20252c'; ctx.fill();
  winPath(ctx, 3); ctx.fillStyle = C.edge; ctx.fill();
  ctx.restore();
}
export function windowBolts(ctx, screw) {
  const { cx, top, bot, wt, wb } = WIN;
  const pts = [];
  for (let i = 0; i <= 4; i++) { const x = lerp(-wt + 10, wt - 10, i / 4); pts.push([cx + x, top - 36]); }
  for (let i = 0; i <= 4; i++) { const x = lerp(-wb + 10, wb - 10, i / 4); pts.push([cx + x, bot + 36]); }
  for (let i = 1; i < 4; i++) { const y = lerp(top, bot, i / 4), w = lerp(wt, wb, i / 4); pts.push([cx - w - 36, y], [cx + w + 36, y]); }
  for (const [x, y] of pts) screw(ctx, x, y, 5.5, x * 0.1);
}
