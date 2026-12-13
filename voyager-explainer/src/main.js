// Glue: sets up the renderer and exposes window.renderFrame(n) / renderSheet(i) for tools/render.js.
import * as THREE from 'three';
import { W, H, LOW_W, LOW_H, FPS } from './timeline.js';
import { buildScene } from './scene.js';
import { createPixelPass } from './pixelpass.js';
import { initHud, sheetCaption } from './hud.js';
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
  ctx.imageSmoothingEnabled = false; ctx.drawImage(low, 0, 0, W, H);
  return r;
}
await initHud();
window.sheetNames = SHEETS.map((s) => s.name);
window.renderSheet = (i) => { picture(SHEETS[i]); sheetCaption(ctx, i + 1, SHEETS.length, SHEETS[i].caption ?? ''); return out.toDataURL('image/png'); };
window.ready = true;
