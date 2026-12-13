// The "hard edit" effects, all worked out from the timeline so they land on the beat:
//   punch   - a quick zoom in that springs back, on every beat
//   shake   - the picture jolts, in whole pixels
//   impact  - one frame blown out to black and white on the five biggest hits
//   glitch  - the colours split apart and strips of the picture slide sideways
//   smear   - fast moves leave a trail
//   whiteout, freeze border, and the slow-motion bars
//
// SAFETY: a full-screen flash can trigger seizures in some people. The rule used here is
// stricter than the usual limit (no more than three flashes in any one second): there is at
// most ONE impact frame in any 0.8 s, nothing strobes, and nothing flashes red.
// tools/check.js measures the finished video to prove it.
import { W, H, LOW_W, LOW_H, HITS, BIG, GLITCH, FPS } from './timeline.js';

const fract = (x) => ((x % 1) + 1) % 1;
const hash = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const clamp01 = (u) => Math.min(1, Math.max(0, u));

/** How much the picture is zoomed and shifted at time t. */
export function punchAt(t, calm = false) {
  let zoom = 0, amp = 0;
  for (const [ht, s] of HITS) {
    const age = t - ht;
    if (age < -1e-6 || age > 0.3) continue;
    zoom += 0.13 * s * Math.exp(-age / 0.055);
    amp += 34 * s * s * Math.exp(-age / 0.07);
  }
  if (globalThis.CALM) { zoom *= 0.45; amp *= 0.2; }
  if (calm) { zoom *= 0.3; amp = 0; }                       // a calm stretch (the engine tour): a breath of zoom on the beat, no shake        // the calmer cut: a little zoom, almost no shake
  const f = Math.round(t * FPS);
  const q = (v) => Math.round(v / 4) * 4;                 // whole low-res pixels
  return { zoom: 1 + zoom, dx: amp > 2 ? q((hash(f, 1) - 0.5) * 2 * amp) : 0, dy: amp > 2 ? q((hash(f, 2) - 0.5) * 2 * amp) : 0 };
}
/** Is this frame an impact frame? (the first frame of a big hit) */
export const impactAt = (t) => BIG.some((b) => t - b > -1e-6 && t - b < 1 / FPS - 1e-6);
export function glitchAt(t) {
  for (const [g, len] of GLITCH) { const age = t - g, l = globalThis.CALM ? Math.min(len, 0.07) : len; if (age > -1e-6 && age < l) return (1 - age / l) * (globalThis.CALM ? 0.5 : 1); }
  return 0;
}

const stage = document.createElement('canvas'); stage.width = W; stage.height = H;
const sctx = stage.getContext('2d');
const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
const tctx = tmp.getContext('2d');
const probe = document.createElement('canvas'); probe.width = 8; probe.height = 14;
const pctx = probe.getContext('2d', { willReadFrequently: true });

/**
 * Builds the final frame. low = the small 3D picture, drawHud = callback that draws the words.
 * st = the shot state (smear, whiteout), speed = 0..1.
 */
export function compose(ctx, low, t, st, drawHud) {
  const p = punchAt(t, st.calm);
  sctx.imageSmoothingEnabled = false;
  // 1. the picture, zoomed about the middle and shifted by the shake
  const z = p.zoom + (p.dx || p.dy ? 0.035 : 0);
  const sw = LOW_W / z, sh = LOW_H / z;
  const sx = (LOW_W - sw) / 2 - p.dx / 4 / z, sy = (LOW_H - sh) / 2 - p.dy / 4 / z;
  sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.globalAlpha = 1; sctx.filter = 'none';
  sctx.drawImage(low, Math.max(0, Math.min(LOW_W - sw, sx)), Math.max(0, Math.min(LOW_H - sh, sy)), sw, sh, 0, 0, W, H);
  // 2. smear: copies of the picture trailing off behind a fast move
  if (st.smear) {
    tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.globalAlpha = 1; tctx.imageSmoothingEnabled = false; tctx.drawImage(stage, 0, 0);
    for (let i = 1; i <= 7; i++) { sctx.globalAlpha = 0.42 * (1 - i / 8); sctx.drawImage(tmp, Math.round(st.smear[0] * i * 9) * 4, Math.round(st.smear[1] * i * 9) * 4); }
    sctx.globalAlpha = 1;
  }
  // 3. the dive into the nozzle ends in a warm white-out
  if (st.whiteout) { sctx.fillStyle = `rgba(255,236,196,${(st.whiteout * (globalThis.CALM ? 0 : 0.92)).toFixed(3)})`; sctx.fillRect(0, 0, W, H); }
  // 4. slow motion: cinema bars slide in at the top and bottom
  const bars = clamp01((1 - st.speed) * 1.6) * 64;
  if (bars > 1) { sctx.fillStyle = '#06070c'; sctx.fillRect(0, 0, W, Math.round(bars / 4) * 4); sctx.fillRect(0, H - Math.round(bars / 4) * 4, W, 80); }
  // 5. the words, which shake with the picture
  sctx.save(); sctx.translate(p.dx, p.dy); drawHud(sctx); sctx.restore();

  // 6. whole-frame effects
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = false;
  const g = st.calm ? 0 : glitchAt(t);
  if (impactAt(t)) {
    // one frame of pure black and white, like an impact frame in animation
    // (whichever way round keeps most of the screen dark, so the frame hits hard without being a big white flash)
    pctx.drawImage(stage, 0, 0, 8, 14);
    const d = pctx.getImageData(0, 0, 8, 14).data, lum = []; let mean = 0;
    for (let i = 0; i < d.length; i += 4) { const l = d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722; lum.push(l); mean += l / 112; }
    const bright = lum.filter((l) => l > mean).length;
    // the split between black and white sits at the picture's average brightness, so about half goes each way
    ctx.filter = `grayscale(1) brightness(${(128 / Math.max(40, mean)).toFixed(3)}) contrast(9)${bright > 50 ? ' invert(1)' : ''}`; ctx.drawImage(stage, 0, 0); ctx.filter = 'none';
  } else if (g > 0) {
    // colour split: the red picture slides one way, the green-blue picture the other
    const d = Math.round(g * 5) * 4;
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    for (const [col, off] of [['#ff0000', -d], ['#00ffff', d]]) {
      tctx.globalCompositeOperation = 'source-over'; tctx.globalAlpha = 1; tctx.drawImage(stage, 0, 0);
      tctx.globalCompositeOperation = 'multiply'; tctx.fillStyle = col; tctx.fillRect(0, 0, W, H); tctx.globalCompositeOperation = 'source-over';
      ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(tmp, off, 0);
    }
    ctx.globalCompositeOperation = 'source-over';
    // strips of the picture knocked sideways
    const f = Math.round(t * FPS);
    for (let i = 0; i < 5; i++) {
      const y = Math.floor(hash(f, i) * (H - 200) / 8) * 8, h = 24 + Math.floor(hash(i, f) * 10) * 8;
      const dx = (Math.floor(hash(f * 3 + i, 9) * 14) - 7) * 12 * g;
      ctx.drawImage(ctx.canvas, 0, y, W, h, Math.round(dx / 4) * 4, y, W, h);
    }
  } else ctx.drawImage(stage, 0, 0);
}
