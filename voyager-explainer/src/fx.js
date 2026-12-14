// Whole-frame effects, worked out from the timeline so they land on the beat:
//   punch   - a quick zoom in that springs back (only in the loud first third)
//   shake   - the picture jolts in whole pixels (the launch)
//   smear   - fast moves leave a trail (the whip into each planet)
//   film    - 1977: the picture weaves a little in the gate, and a warm "film burn" ends the reel
// SAFETY: no strobing. tools/check.js counts full-screen flashes in every second (limit 3).
import { W, H, LOW_W, LOW_H, HITS, BURN, FPS } from './timeline.js';

const fract = (x) => ((x % 1) + 1) % 1;
const hash = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const clamp01 = (u) => Math.min(1, Math.max(0, u));

export function punchAt(t) {
  let zoom = 0;
  for (const [ht, s] of HITS) { const age = t - ht; if (age < -1e-6 || age > 0.3) continue; zoom += 0.06 * s * Math.exp(-age / 0.06); }
  return 1 + zoom;
}
const stage = document.createElement('canvas'); stage.width = W; stage.height = H;
const sctx = stage.getContext('2d');
const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
const tctx = tmp.getContext('2d');

export function compose(ctx, low, t, st, drawHud) {
  const f = Math.round(t * FPS);
  let z = st.shot.sec <= 2 ? punchAt(t) : 1;
  let dx = 0, dy = 0;
  if (st.shake) { dx = Math.round((hash(f, 1) - 0.5) * 2 * st.shake * 3) * 4; dy = Math.round((hash(f, 2) - 0.5) * 2 * st.shake * 3) * 4; z += 0.02 * st.shake; }
  if (st.old && hash(Math.floor(f / 2), 5) > 0.6) dy += 4;               // gate weave
  const sw = LOW_W / z, sh = LOW_H / z;
  const sx = (LOW_W - sw) / 2 - dx / 4 / z, sy = (LOW_H - sh) / 2 - dy / 4 / z;
  sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.globalAlpha = 1; sctx.imageSmoothingEnabled = false;
  sctx.drawImage(low, Math.max(0, Math.min(LOW_W - sw, sx)), Math.max(0, Math.min(LOW_H - sh, sy)), sw, sh, 0, 0, W, H);
  if (st.smear) {
    tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.globalAlpha = 1; tctx.imageSmoothingEnabled = false; tctx.drawImage(stage, 0, 0);
    for (let i = 1; i <= 6; i++) { sctx.globalAlpha = 0.4 * (1 - i / 7); sctx.drawImage(tmp, Math.round(st.smear[0] * i * 9) * 4, Math.round(st.smear[1] * i * 9) * 4); }
    sctx.globalAlpha = 1;
  }
  // the end of the 1977 reel: a warm burn creeps in from one corner (never a pure white flash)
  if (t >= BURN[0] && t < BURN[1]) {
    const u = (t - BURN[0]) / (BURN[1] - BURN[0]);
    const g = sctx.createRadialGradient(900, 300, 0, 900, 300, 200 + 1700 * u * u);
    g.addColorStop(0, `rgba(255,236,190,${(0.95 * u).toFixed(3)})`); g.addColorStop(0.5, `rgba(255,170,80,${(0.7 * u).toFixed(3)})`); g.addColorStop(1, 'rgba(120,40,10,0)');
    sctx.fillStyle = g; sctx.fillRect(0, 0, W, H);
  }
  // the words shake with the picture
  sctx.save(); sctx.translate(dx, dy); drawHud(sctx); sctx.restore();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(stage, 0, 0);
}
