// The pilot's arms and gloved hands, drawn flat. Each hand follows a list of waypoints in time.
import { C, clamp, lerp, seg, easeIO, rr, circle, vnoise } from './draw.js';
import { L } from './cockpit.js';
import { BOOM } from './timeline.js';

// The fingertip of each pose, in the glove's own coordinates (wrist at 0,0, fingers pointing to -y).
const TIP = { point: [6, -205], grip: [0, -120], flat: [0, -190], pinch: [-4, -150] };

function glove(ctx, pose, side) {
  const m = side === 'L' ? -1 : 1;          // mirror the left hand
  ctx.save(); ctx.scale(m, 1);
  // cuff: the blue bearing ring of a pressure suit glove
  rr(ctx, -66, -22, 132, 50, 18, C.edge);
  rr(ctx, -62, -18, 124, 42, 15, C.cuff);
  rr(ctx, -62, -18, 124, 12, 8, C.cuffHi);
  rr(ctx, -62, 12, 124, 12, 6, C.cuffLo);
  for (let i = -2; i <= 2; i++) circle(ctx, i * 24, 3, 3.5, C.cuffLo);
  // back of the hand
  ctx.beginPath(); ctx.moveTo(-50, -14); ctx.bezierCurveTo(-60, -60, -58, -100, -50, -122); ctx.lineTo(50, -128); ctx.bezierCurveTo(58, -96, 58, -50, 48, -14); ctx.closePath();
  ctx.lineWidth = 8; ctx.strokeStyle = C.edge; ctx.stroke(); ctx.fillStyle = C.glove; ctx.fill();
  // shaded thumb side
  ctx.beginPath(); ctx.moveTo(-50, -14); ctx.bezierCurveTo(-60, -60, -58, -100, -50, -122); ctx.lineTo(-30, -122); ctx.bezierCurveTo(-36, -90, -36, -50, -28, -14); ctx.closePath(); ctx.fillStyle = C.gloveSh; ctx.fill();
  // wrist strap and a little patch
  rr(ctx, -46, -40, 92, 16, 6, C.gloveLo); rr(ctx, 14, -42, 26, 20, 4, '#8f969e');
  ctx.save(); ctx.strokeStyle = C.gloveSh; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-30, -108); ctx.quadraticCurveTo(0, -98, 34, -110); ctx.stroke(); ctx.restore();
  const finger = (x, y0, len, w, ang = 0) => {
    ctx.save(); ctx.translate(x, y0); ctx.rotate(ang);
    rr(ctx, -w / 2 - 4, -len - 4, w + 8, len + 10, w / 2 + 4, C.edge);
    rr(ctx, -w / 2, -len, w, len + 4, w / 2, C.glove);
    rr(ctx, w / 2 - 8, -len + 6, 6, len - 8, 3, C.gloveSh);
    rr(ctx, -w / 2 + 3, -len * 0.62, w - 6, 9, 4, C.gloveSh);   // knuckle pad
    ctx.restore();
  };
  const knuckles = (from, n) => { for (let i = 0; i < n; i++) { const x = from + i * 25; rr(ctx, x - 15, -146, 30, 34, 13, C.edge); rr(ctx, x - 12, -143, 24, 28, 11, C.glove); rr(ctx, x - 12, -125, 24, 10, 5, C.gloveSh); } };
  if (pose === 'point') {
    knuckles(-6, 3);
    finger(-34, -118, 92, 28, -0.02);                       // index finger out
    // thumb tucked along the side
    ctx.save(); ctx.translate(-50, -60); ctx.rotate(-0.5); rr(ctx, -16, -62, 32, 70, 15, C.edge); rr(ctx, -12, -58, 24, 62, 12, C.gloveSh); ctx.restore();
  } else if (pose === 'grip') {
    knuckles(-38, 4);
    ctx.save(); ctx.translate(-52, -70); ctx.rotate(-0.25); rr(ctx, -16, -58, 32, 66, 15, C.edge); rr(ctx, -12, -54, 24, 58, 12, C.gloveSh); ctx.restore();
  } else if (pose === 'pinch') {
    knuckles(-6, 3);
    finger(-34, -118, 44, 28, -0.1);
    ctx.save(); ctx.translate(-56, -76); ctx.rotate(-0.15); rr(ctx, -16, -76, 32, 84, 15, C.edge); rr(ctx, -12, -72, 24, 76, 12, C.gloveSh); ctx.restore();
  } else { // flat, fingers out
    finger(-36, -118, 76, 27, -0.08); finger(-10, -122, 84, 27, -0.02); finger(16, -122, 80, 27, 0.03); finger(40, -116, 64, 25, 0.1);
    ctx.save(); ctx.translate(-56, -60); ctx.rotate(-0.75); rr(ctx, -16, -66, 32, 74, 15, C.edge); rr(ctx, -12, -62, 24, 66, 12, C.gloveSh); ctx.restore();
  }
  ctx.restore();
}

function sleeve(ctx, sx, sy, wx, wy, scale) {
  const dx = wx - sx, dy = wy - sy, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
  const w0 = 150 * scale, w1 = 230;
  const P = [[wx + nx * w0 / 2, wy + ny * w0 / 2], [sx + nx * w1 / 2, sy + ny * w1 / 2], [sx - nx * w1 / 2, sy - ny * w1 / 2], [wx - nx * w0 / 2, wy - ny * w0 / 2]];
  ctx.beginPath(); P.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath();
  ctx.lineWidth = 8; ctx.strokeStyle = C.edge; ctx.stroke(); ctx.fillStyle = C.sleeve; ctx.fill();
  // shaded half and fabric folds
  ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(P[0][0], P[0][1]); ctx.lineTo(P[1][0], P[1][1]); ctx.lineTo(sx, sy); ctx.closePath(); ctx.fillStyle = C.sleeveSh; ctx.fill();
  ctx.save(); ctx.strokeStyle = '#b3afa2'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const f of [0.22, 0.38, 0.55]) { const cx = lerp(wx, sx, f), cy = lerp(wy, sy, f), w = lerp(w0, w1, f) * 0.42; ctx.beginPath(); ctx.moveTo(cx - nx * w, cy - ny * w); ctx.quadraticCurveTo(cx + dx / len * 14, cy + dy / len * 14, cx + nx * w * 0.2, cy + ny * w * 0.2); ctx.stroke(); }
  ctx.restore();
  // a blue stripe around the forearm
  const f = 0.12, cx = lerp(wx, sx, f), cy = lerp(wy, sy, f), w = lerp(w0, w1, f) / 2;
  ctx.save(); ctx.lineWidth = 16; ctx.strokeStyle = C.cuffLo; ctx.beginPath(); ctx.moveTo(cx + nx * w, cy + ny * w); ctx.lineTo(cx - nx * w, cy - ny * w); ctx.stroke(); ctx.restore();
}

// ---- where each hand is over time ----
// waypoints: { t, x, y, pose } = at time t the fingertip is at (x, y). Moves are eased between waypoints.
const T = L.toggles.items.reduce((o, it) => ((o[it.id] = it.x), o), {});
const TY = L.toggles.y;
const RREST = { x: L.rhc.x + 10, y: L.rhc.y - 110, pose: 'grip' };
const LREST = { x: 330, y: 1690, pose: 'flat' };
const LBRACE = { x: 120, y: 1830, pose: 'grip' };   // gripping the shoulder strap
const R = [
  { t: 0, ...RREST }, { t: 0.55, ...RREST },
  { t: 1.15, x: L.evtBtn.x + 4, y: L.evtBtn.y + 2, pose: 'point' }, { t: 1.3, x: L.evtBtn.x + 4, y: L.evtBtn.y + 9, pose: 'point' }, { t: 1.5, x: L.evtBtn.x + 4, y: L.evtBtn.y + 2, pose: 'point' },
  { t: 2.3, ...RREST }, { t: 9.9, ...RREST },
  // PUMP B: finger under the lever, push it up
  { t: 10.55, x: T.pumpB + 2, y: TY + 52, pose: 'point' }, { t: 10.62, x: T.pumpB + 2, y: TY + 50, pose: 'point' }, { t: 10.82, x: T.pumpB + 2, y: TY - 30, pose: 'point' },
  // COOL 2
  { t: 11.4, x: T.cool2 + 2, y: TY + 52, pose: 'point' }, { t: 11.47, x: T.cool2 + 2, y: TY + 50, pose: 'point' }, { t: 11.67, x: T.cool2 + 2, y: TY - 30, pose: 'point' },
  { t: 12.5, ...RREST }, { t: 15.95, ...RREST },
  // MASTER CAUTION press
  { t: 16.55, x: L.mCaution.x - 6, y: L.mCaution.y + 16, pose: 'point' }, { t: 16.7, x: L.mCaution.x - 6, y: L.mCaution.y + 24, pose: 'point' }, { t: 16.9, x: L.mCaution.x - 6, y: L.mCaution.y + 16, pose: 'point' },
  { t: 17.6, ...RREST }, { t: 19.05, ...RREST },
  // ABORT: under the guard's lower edge, flip it up, then onto the switch
  { t: 19.85, x: L.abort.x + 4, y: L.abort.y + 58, pose: 'point' }, { t: 20.25, x: L.abort.x + 4, y: L.abort.y + 54, pose: 'point' },
  { t: 20.85, x: L.abort.x + 4, y: L.abort.y - 50, pose: 'point' }, { t: 21.0, x: L.abort.x + 4, y: L.abort.y - 52, pose: 'point' },
  { t: 21.45, x: L.abort.x + 4, y: L.abort.y + 50, pose: 'point' }, { t: 21.6, x: L.abort.x + 4, y: L.abort.y + 46, pose: 'point' },
  { t: BOOM, x: L.abort.x + 4, y: L.abort.y + 24, pose: 'point' },
];
const Lw = [
  { t: 0, ...LREST }, { t: 4.9, ...LREST },
  { t: 5.5, x: L.display.x + 4, y: L.display.y - 30, pose: 'pinch' }, { t: 5.65, x: L.display.x + 4, y: L.display.y - 30, pose: 'pinch' },
  { t: 6.2, x: L.display.x + 18, y: L.display.y - 28, pose: 'pinch' }, { t: 6.35, x: L.display.x + 18, y: L.display.y - 28, pose: 'pinch' },
  { t: 7.0, ...LREST }, { t: 13.0, ...LREST },
  { t: 13.5, ...LBRACE }, { t: 99, ...LBRACE },
];
export const HAND_PATHS = { R, L: Lw };

function at(path, t) {
  let i = 0; while (i < path.length - 2 && path[i + 1].t <= t) i++;
  const a = path[i], b = path[i + 1];
  const x = easeIO(seg(t, a.t, b.t));
  const pose = a.pose === b.pose ? a.pose : (x < 0.5 ? a.pose : b.pose);
  // a moving hand rises a little off the panel (arc), so it does not slide flat
  const lift = Math.sin(Math.PI * x) * Math.min(60, Math.hypot(b.x - a.x, b.y - a.y) * 0.15);
  return { x: lerp(a.x, b.x, x), y: lerp(a.y, b.y, x) + lift, pose };
}

// draw one arm: shoulder off the bottom of the frame, wrist placed so the fingertip lands on target
export function drawHand(ctx, side, t, shake) {
  const p = at(side === 'R' ? R : Lw, t);
  const sh = side === 'R' ? { x: 1000, y: 2250 } : { x: 70, y: 2250 };
  const scale = clamp(0.92 + ((p.y - 900) / 1000) * 0.42, 0.88, 1.3);
  const tip = TIP[p.pose];
  let rot = 0, wx = p.x, wy = p.y;
  for (let k = 0; k < 4; k++) {
    rot = Math.atan2(wy - sh.y, wx - sh.x) + Math.PI / 2;
    const tx = (side === 'L' ? -tip[0] : tip[0]) * scale, ty = tip[1] * scale;
    wx = p.x - (Math.cos(rot) * tx - Math.sin(rot) * ty);
    wy = p.y - (Math.sin(rot) * tx + Math.cos(rot) * ty);
  }
  // the body shakes with the seat; hands lag a little behind the panel
  const jx = shake.x * 0.7 + vnoise(t * 9 + (side === 'R' ? 3 : 7)) * shake.amp * 0.4, jy = shake.y * 0.7 + vnoise(t * 11 + 1) * shake.amp * 0.4;
  ctx.save(); ctx.translate(jx, jy);
  // flat shadow on the panel
  ctx.save(); ctx.globalAlpha = 0.28; ctx.translate(16, 22); ctx.filter = 'none';
  ctx.fillStyle = '#000'; ctx.beginPath(); const dx = wx - sh.x, dy = wy - sh.y, ln = Math.hypot(dx, dy), nx = -dy / ln, ny = dx / ln;
  ctx.moveTo(wx + nx * 70, wy + ny * 70); ctx.lineTo(sh.x + nx * 115, sh.y + ny * 115); ctx.lineTo(sh.x - nx * 115, sh.y - ny * 115); ctx.lineTo(wx - nx * 70, wy - ny * 70); ctx.fill();
  ctx.translate(wx, wy); ctx.rotate(rot); ctx.scale(scale, scale); ctx.beginPath(); ctx.ellipse(0, -90, 66, 90, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  sleeve(ctx, sh.x, sh.y, wx, wy, scale);
  ctx.save(); ctx.translate(wx, wy); ctx.rotate(rot); ctx.scale(scale, scale); glove(ctx, p.pose, side); ctx.restore();
  ctx.restore();
}
