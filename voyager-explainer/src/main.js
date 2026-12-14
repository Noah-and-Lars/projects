// Glue: sets up the renderer and exposes window.renderFrame(n) / renderTime(t) / renderSheet(i) for tools/render.js.
// Opened in a normal browser (npm run serve) it simply plays the video on a loop.
import * as THREE from 'three';
import { W, H, LOW_W, LOW_H, FPS, DURATION } from './timeline.js';
import { buildScene } from './scene.js';
import { createPixelPass } from './pixelpass.js';
import { initHud, drawHud, sheetCaption } from './hud.js';
import { stateAt } from './shots.js';
import { compose } from './fx.js';
import { SHEETS } from './sheets.js';

THREE.ColorManagement.enabled = false;
const low = document.createElement('canvas');
low.width = LOW_W; low.height = LOW_H;
const renderer = new THREE.WebGLRenderer({ canvas: low, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false, alpha: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setPixelRatio(1);
renderer.setSize(LOW_W, LOW_H, false);
renderer.autoClear = false;

const out = document.getElementById('out');
const ctx = out.getContext('2d');
const director = buildScene();
const pixel = createPixelPass(renderer);

function picture(s) {
  const r = director.apply(s);
  pixel.render(director.scene, director.camera, director.shell, r.xray, r.tol, r.old, s.clock ?? 0);
  return r;
}
function draw(t, opts = {}) {
  const st = stateAt(t);
  // old film runs at a jerkier 15 pictures a second
  if (st.old) { const q = Math.floor(t * 15) / 15; Object.assign(st, stateAt(Math.max(st.shot.t0, q)), { t: st.t }); }
  const r = picture(st);
  if (opts.clean) { ctx.imageSmoothingEnabled = false; ctx.drawImage(low, 0, 0, W, H); return r; }
  compose(ctx, low, st.t, st, (c) => drawHud(c, st.t + 1e-4));
  return r;
}
await initHud();
window.renderFrame = (frame, opts) => { draw(frame / FPS, opts); return out.toDataURL('image/png'); };
window.renderTime = (t, opts) => { draw(t, opts); return out.toDataURL('image/png'); };
window.debugState = (t) => { const r = draw(t); return { anchors: r.anchors, recordAt: r.recordAt }; };
window.sheetNames = SHEETS.map((s) => s.name);
window.renderSheet = (i) => { picture(SHEETS[i]); ctx.imageSmoothingEnabled = false; ctx.drawImage(low, 0, 0, W, H); sheetCaption(ctx, i + 1, SHEETS.length, SHEETS[i].caption ?? ''); return out.toDataURL('image/png'); };
window.ready = true;

if (!navigator.webdriver) {
  const start = performance.now();
  const loop = () => { draw(((performance.now() - start) / 1000) % DURATION); requestAnimationFrame(loop); };
  loop();
}
