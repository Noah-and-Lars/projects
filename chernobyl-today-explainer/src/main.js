// Glue: sets up the renderer and exposes drawing functions for tools/render.js.
import * as THREE from 'three';
import { W, H, LOW_W, LOW_H } from './timeline.js';
import { buildScene } from './scene.js';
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
window.sheetNames = SHEETS.map((s) => s.name);
window.renderSheet = (name, noHud) => { const sheet = SHEETS.find((s) => s.name === name); const st = drawShot({ t: 2.3, ...sheet }); if (!noHud) drawSheetHud(ctx, sheet, st); return out.toDataURL('image/png'); };
window.ready = true;
if (!navigator.webdriver) { let i = 0; setInterval(() => { window.renderSheet(SHEETS[i++ % SHEETS.length].name); }, 2500); window.renderSheet(SHEETS[0].name); }
