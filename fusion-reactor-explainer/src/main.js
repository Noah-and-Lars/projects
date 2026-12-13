// Glue: sets up the renderer and exposes window.renderFrame(n) for tools/render.js.
// Opened in a normal browser (npm run serve) it simply plays the video on a loop.
import * as THREE from 'three';
import { W, H, LOW_W, LOW_H, FPS, DURATION } from './timeline.js';
import { buildScene, VIEWS } from './scene.js';
import { createPixelPass } from './pixelpass.js';
import { initHud, drawHud } from './hud.js';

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

function draw(t, opts = {}) {
  const state = director.update(t, opts.view ? VIEWS[opts.view] : undefined);
  pixel.render(director.scene, director.camera, director.shell, state.xray);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(low, 0, 0, W, H);
  if (!opts.noHud && state.hud) drawHud(ctx, t, state, opts);
  return state;
}

await initHud();
window.renderFrame = (frame, opts) => { draw(frame / FPS, opts); return out.toDataURL('image/png'); };
window.renderTime = (t, opts) => { draw(t, opts); return out.toDataURL('image/png'); };
window.debugState = (t) => { const s = draw(t); return { anchors: s.anchors }; };
window.views = Object.keys(VIEWS);
window.ready = true;

if (!navigator.webdriver) {
  const start = performance.now();
  const loop = () => { draw(((performance.now() - start) / 1000) % DURATION); requestAnimationFrame(loop); };
  loop();
}
