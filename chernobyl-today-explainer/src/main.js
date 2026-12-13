// Glue: sets up the renderer and exposes drawing functions for tools/render.js.
import * as THREE from 'three';
import { W, H, LOW_W, LOW_H, FPS } from './timeline.js';
import { buildScene, shotAt } from './scene.js';
import { drawPartHud } from './hudparts.js';
import { createPixelPass } from './pixelpass.js';
import { initHud } from './hud.js';
import { SHEETS, drawSheetHud } from './sheets.js';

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

function drawShot(shot) {
  const state = director.update(shot);
  pixel.render(director.scene, director.camera, director.shell, 0, state.nv, state.t, state.old);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(low, 0, 0, W, H);
  return state;
}

await initHud();
// which part? index.html?part=1 (default 1)
const partNo = Number(new URLSearchParams(location.search).get('part') ?? 1);
const PART = await import(`./parts/part${partNo}.js`);
function drawPart(t, opts = {}) { const st = drawShot(shotAt(PART, t)); if (!opts.noHud) drawPartHud(ctx, t, st, PART, opts); return st; }
window.renderFrame = (frame, opts) => { drawPart(frame / FPS, opts); return out.toDataURL('image/png'); };
window.renderTime = (t, opts) => { drawPart(t, opts); return out.toDataURL('image/png'); };
window.debugState = (t) => ({ anchors: drawPart(t).anchors });
window.partDuration = PART.DURATION;
window.sheetNames = SHEETS.map((s) => s.name);
window.renderSheet = (name, noHud) => { const sheet = SHEETS.find((s) => s.name === name); const st = drawShot({ t: 2.3, ...sheet }); if (!noHud) drawSheetHud(ctx, sheet, st); return out.toDataURL('image/png'); };
window.ready = true;
if (!navigator.webdriver) { const start = performance.now(); const loop = () => { drawPart(((performance.now() - start) / 1000) % PART.DURATION); requestAnimationFrame(loop); }; loop(); }
