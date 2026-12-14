// Glue: sets up the renderer and exposes drawing functions for tools/render.js.
// Opened in a normal browser (npm run serve) it simply plays the video on a loop.
import * as THREE from 'three';
import { W, H, LOW_W, LOW_H, FPS, DURATION } from './timeline.js';
import { buildScene } from './scene.js';
import { stateAt } from './shots.js';
import { createPixelPass } from './pixelpass.js';
import { initHud } from './pixfont.js';
import { drawHud } from './hud.js';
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
await initHud();
const stage = buildScene();
const pixel = createPixelPass(renderer);

function drawState(st) {
  const state = stage.update(st);
  pixel.render(stage.scene, stage.camera, state.shells, state.xray, 0, 0, state.bg);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(low, 0, 0, W, H);
  return state;
}
function draw(t, opts = {}) {
  const state = drawState(stateAt(t));
  if (!opts.noHud) drawHud(ctx, t, state, opts);
  return state;
}

window.renderFrame = (frame, opts) => { draw(frame / FPS, opts); return out.toDataURL('image/png'); };
window.renderTime = (t, opts) => { draw(t, opts); return out.toDataURL('image/png'); };
window.debugState = (t) => ({ anchors: draw(t).anchors });
window.sheetNames = SHEETS.map((s) => s.name);
window.renderSheet = (name, noHud) => { const sheet = SHEETS.find((s) => s.name === name); const st = drawState(sheet); if (sheet.title !== undefined) drawHud(ctx, sheet.title, st, {}); else if (!noHud) drawSheetHud(ctx, sheet); return out.toDataURL('image/png'); };
window.ready = true;
if (!navigator.webdriver) { const start = performance.now(); const loop = () => { draw(((performance.now() - start) / 1000) % DURATION); requestAnimationFrame(loop); }; loop(); }
