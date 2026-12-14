// Glue: sets up the renderer and exposes drawing functions for tools/render.js.
// Opened in a normal browser (npm run serve) it simply plays the video on a loop.
import * as THREE from 'three';
import { W, H, LOW_W, LOW_H, FPS, DURATION } from './timeline.js';
import { buildScene } from './scene.js';
import { stateAt } from './shots.js';
import { createPixelPass } from './pixelpass.js';
import { initHud } from './pixfont.js';
import { drawHud, sheetCaption } from './hud.js';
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
await initHud();
await document.fonts.load('16px PressStart2P');
const stage = buildScene();
const pixel = createPixelPass(renderer);
const noShell = new THREE.Group();

function drawState(st) {
  const r = stage.apply(st);
  pixel.render(stage.scene, stage.camera, noShell, 0, r.tol, 0, st.clock ?? 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(low, 0, 0, W, H);
  return r;
}
function renderLow(st) {
  const r = stage.apply(st);
  pixel.render(stage.scene, stage.camera, noShell, 0, r.tol, 0, st.clock ?? 0);
  return r;
}
function draw(t, opts = {}) {
  const st = stateAt(t);
  let r;
  if (st.split) {
    // two worlds side by side: each half is its own render, and only the middle of each is kept
    ctx.imageSmoothingEnabled = false;
    renderLow(st.split[0]); ctx.drawImage(low, LOW_W / 4, 0, LOW_W / 2, LOW_H, 0, 0, W / 2, H);
    renderLow(st.split[1]); ctx.drawImage(low, LOW_W / 4, 0, LOW_W / 2, LOW_H, W / 2, 0, W / 2, H);
    r = { anchors: {}, split: true };
  } else r = drawState(st);
  if (!opts.noHud) drawHud(ctx, t, r, opts);
  return r;
}

window.renderFrame = (frame, opts) => { draw(frame / FPS, opts); return out.toDataURL('image/png'); };
window.renderTime = (t, opts) => { draw(t, opts); return out.toDataURL('image/png'); };
window.debugState = (t) => ({ anchors: draw(t).anchors });
window.sheetNames = SHEETS.map((s) => s.name);
window.renderSheet = (name, noHud) => {
  const sheet = SHEETS.find((s) => s.name === name);
  const r = drawState(sheet);
  if (sheet.title !== undefined) drawHud(ctx, sheet.title, r, {}); else if (!noHud) sheetCaption(ctx, sheet.caption ?? '');
  return out.toDataURL('image/png');
};
window.sheetAnchors = (name) => { const sheet = SHEETS.find((s) => s.name === name); return drawState(sheet).anchors; };
window.ready = true;
if (!navigator.webdriver) { const start = performance.now(); const loop = () => { draw(((performance.now() - start) / 1000) % DURATION); requestAnimationFrame(loop); }; loop(); }
