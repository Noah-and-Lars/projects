// Draws one frame: the 3D view through your eyes, a light 1989 home-video look (grain, soft dark corners,
// faint scan lines, a gentle tape glitch now and then: never a flash), then the title, the subtitles and
// the end card.
import { clamp, lerp, seg, ease, easeOut, hash, text, textW, rr, wrap } from './kit.js';
import { LINES, END, END_OUT, JUMP, FREEZE, EYES, sceneAt, DURATION } from './timeline.js';
import { shotAt, hallShot } from './shots.js';

const W = 1080, H = 1920, MIDX = 475;          // words centred on the part of the screen clear of Instagram's buttons
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const T1 = mk(W, H), t1 = T1.getContext('2d');
// four grain tiles, picked per frame
const GRAIN = Array.from({ length: 4 }, (_, k) => {
  const c = mk(360, 640), g = c.getContext('2d'), im = g.createImageData(360, 640);
  for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (hash(i * 0.37 + k * 1000) - 0.5) * 120; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
});
const SCAN = (() => { const c = mk(W, H), g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,0.12)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.5); return c; })();

function title(ctx, t) {
  const a = ease(seg(t, 0.03, 0.25)) * (1 - seg(t, 1.75, 1.98));
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const y = 330, drift = 6 * t;                  // the words drift up very slightly while the camera pushes in
  ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 24;
  text(ctx, 'HOLLOW CREEK,', MIDX, y - drift, { size: 92, weight: 800, color: '#f2efe6', spacing: 6 });
  text(ctx, '1989', MIDX, y + 112 - drift, { size: 118, weight: 800, color: '#f2efe6', spacing: 14 });
  ctx.restore();
}

function subtitle(ctx, t) {
  const s = LINES.find((x) => t >= x.t && t < x.end);
  if (!s) return;
  const a = ease(seg(t, s.t, s.t + 0.15)) * (1 - seg(t, s.end - 0.15, s.end));
  const size = 50, lines = wrap(ctx, s.text, size, 700, 840);
  const lh = 68, w = Math.max(...lines.map((l) => textW(ctx, l, size, 700)), textW(ctx, s.who, 26, 800, 3)) + 64, h = lines.length * lh + 34;
  const y = 1480 - h;
  ctx.save(); ctx.globalAlpha = a;
  rr(ctx, MIDX - w / 2, y, w, h, 20, 'rgba(8,8,10,0.74)');
  // who is speaking, a small tag on the plate's top edge
  const tw = textW(ctx, s.who, 26, 800, 3) + 30;
  rr(ctx, MIDX - tw / 2, y - 22, tw, 42, 21, s.who === 'YOUR VOICE' ? '#c9d6c4' : '#e8e2d2');
  text(ctx, s.who, MIDX, y - 1, { size: 26, weight: 800, color: '#141414', spacing: 3 });
  lines.forEach((l, i) => text(ctx, l, MIDX, y + 17 + lh / 2 + i * lh + 6, { size, weight: 700, color: '#ffffff' }));
  ctx.restore();
}

function endCard(ctx, t, world) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const size = 66, lh = 86;
  const blocks = END.map((e) => ({ ...e, lines: wrap(ctx, e.text, size, 700, 800) }));
  const out = 1 - ease(seg(t, END_OUT[0], END_OUT[1]));
  if (t >= EYES[0]) { eyes(ctx, t, world); return; }
  const total = blocks.reduce((n, b) => n + b.lines.length, 0) * lh + 60;
  let y = 900 - total / 2;
  for (const b of blocks) {
    const a = ease(seg(t, b.t, b.t + b.fade)) * out;
    b.lines.forEach((l) => { text(ctx, l, MIDX, y + lh / 2, { size, weight: 700, color: '#f4f2ec', a }); y += lh; });
    y += 60;
  }
}

// a gentle tape glitch: a few bands slide sideways, a thin line of tape noise. Brightness stays the same.
function glitch(ctx, k, t) {
  if (k <= 0.01) return;
  const f = Math.floor(t * 30);
  t1.drawImage(ctx.canvas, 0, 0);
  for (let i = 0; i < 6; i++) {
    const y = Math.floor(hash(f * 7 + i) * H), h = 20 + Math.floor(hash(f * 3 + i * 11) * 90);
    const dx = (hash(f * 5 + i * 13) - 0.5) * 70 * k;
    ctx.drawImage(T1, 0, y, W, h, dx, y, W, h);
  }
  const ly = Math.floor(hash(f * 17) * H);
  ctx.save(); ctx.globalAlpha = 0.35 * k; ctx.drawImage(GRAIN[f % 4], 0, (ly / 3) % 600, 360, 6, 0, ly, W, 14); ctx.restore();
}

// the jump scare: the face fills the screen, off-centre and tilted, creeping closer (about half a second);
// then it FREEZES: centred, straight at you, completely still (even the grain stops), silent, until the cut.
function closeUp(ctx, t, world) {
  const f = Math.floor(t * 30), face = world.stage.face;
  if (t < JUMP[1]) {
    const x = (t - JUMP[0]) / (JUMP[1] - JUMP[0]);
    const jx = (hash(f) - 0.5) * 0.012, jy = (hash(f + 3) - 0.5) * 0.012;      // a small tremble
    face.toScreen({ open: 0.9, smile: 0.85, k: 1, yaw: 0.2, pitch: -0.08, roll: 0.05, seed: f },
      { dist: lerp(0.62, 0.5, x), tan: 0.5, cx: 0.08 + jx, cy: 0.02 + jy, roll: -0.17, ty: -0.07 });
  } else face.toScreen({ open: 0.9, smile: 0.85, k: 1, seed: 424 }, { dist: 0.56, tan: 0.5, cx: -0.03, cy: 0.0, ty: -0.08 });
  ctx.imageSmoothingEnabled = false; ctx.drawImage(world.renderer.domElement, 0, 0, W, H); ctx.imageSmoothingEnabled = true;
}
// after the end card: the two pinpricks (and the grin, faintly) slowly appear in the black, then cut
function eyes(ctx, t, world) {
  const a = ease(seg(t, EYES[0], EYES[1] - 0.05));
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (a <= 0) return;
  world.stage.face.toScreen({ open: 0.25, smile: 0.9, k: 0.9, skin: 0.08, amb: 0.02, vhs: 0, seed: Math.floor(t * 10) }, { dist: 1.0, tan: 0.5, cx: -0.03, cy: 0.05, ty: -0.05 });
  ctx.save(); ctx.globalAlpha = a; ctx.imageSmoothingEnabled = false; ctx.drawImage(world.renderer.domElement, 0, 0, W, H); ctx.restore(); ctx.imageSmoothingEnabled = true;
}

// the old-tape look over everything: slight blur, a faint sideways wobble, grain, scan lines, dark corners.
// grade: 'cold' (kitchen: blue-grey, the candle stays the only warm thing), 'mono' (faces: black-and-white
// photocopy, high contrast, heavy grain), or none.
function tape(ctx, src, t, grade) {
  t1.save(); t1.clearRect(0, 0, W, H);
  t1.filter = grade === 'mono' ? 'grayscale(1) contrast(1.25) brightness(1.05) blur(0.9px)' : grade === 'cold' ? 'saturate(0.62) contrast(1.06) blur(1px)' : 'saturate(0.85) blur(1px)';
  t1.drawImage(src, 0, 0, W, H); t1.restore();
  if (grade === 'cold') {
    t1.save(); t1.globalCompositeOperation = 'soft-light'; t1.fillStyle = 'rgba(60,92,150,0.7)'; t1.fillRect(0, 0, W, H); t1.restore();
  }
  // faint wobble: thin strips shifted sideways by a slow wave (a couple of pixels)
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const st = 16;
  for (let y = 0; y < H; y += st) {
    const dx = 1.8 * Math.sin(y * 0.004 + t * 2.1) + 0.9 * Math.sin(y * 0.021 - t * 5.3);
    ctx.drawImage(T1, 0, y, W, st, dx, y, W, st);
  }
}

export function drawFrame(ctx, t, opts, world) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.filter = 'none';
  if (opts.test === 'hall') { const S = hallShot(t); world.stage.render(S); tape(ctx, world.renderer.domElement, t, 'cold'); filmLook(ctx, t, 1); return; }
  const sc = sceneAt(t);
  if (sc.id === 'black') { endCard(ctx, t, world); filmLook(ctx, t, 0.6); return; }
  if (t >= JUMP[0] && t < FREEZE[1]) { closeUp(ctx, t, world); filmLook(ctx, t < FREEZE[0] ? t : FREEZE[0], 1.6, true); return; }
  const S = shotAt(t);
  if (opts.cam) Object.assign(S.cam, opts.cam(S));
  if (opts.fov) S.fov = opts.fov;
  if (opts.light) Object.assign(S.light.kitchen, opts.light);
  if (opts.debugRefl) S.debugRefl = true;
  if (opts.noPeep) S.peep = false;
  const { renderer, stage } = world;
  stage.render(S);
  tape(ctx, renderer.domElement, t, S.mono ? 'mono' : S.room === 'kitchen' ? 'cold' : null);
  if (!opts.clean) glitch(ctx, S.glitch, t);
  filmLook(ctx, t, opts.clean ? 0 : S.mono ? 1.6 : 1, S.peep);
  if (opts.noText) return;
  title(ctx, t); subtitle(ctx, t);
}

function filmLook(ctx, t, k, peep = false) {
  // dark corners
  const vg = ctx.createRadialGradient(W / 2, H / 2, 360, W / 2, H / 2, 1100);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(0,0,0,${peep ? 0.3 : 0.62})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (k <= 0) return;
  // grain and faint scan lines
  ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = Math.min(1, 0.15 * k);
  ctx.drawImage(GRAIN[Math.floor(t * 30) % 4], 0, 0, W, H); ctx.restore();
  ctx.save(); ctx.globalAlpha = Math.min(1, 0.5 * k); ctx.drawImage(SCAN, 0, 0); ctx.restore();
}
export { DURATION };
