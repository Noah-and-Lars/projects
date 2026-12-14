// Glue: sets up the renderer and exposes drawing functions for tools/render.js.
// Opened in a normal browser (npm run serve) it simply plays the video on a loop.
import * as THREE from 'three';
import { W, H, LOW_W, LOW_H, FPS, DURATION } from './timeline.js';
import { buildScene } from './scene.js';
import { stateAt } from './shots.js';
import { createPixelPass } from './pixelpass.js';
import { initHud } from './pixfont.js';
import { drawHud, setMap } from './hud.js';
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
const stage = buildScene();
const pixel = createPixelPass(renderer);

function drawState(st) {
  const state = stage.update(st);
  pixel.render(stage.scene, stage.camera, stage.shell, state.xray, 0, 0, state.bg);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(low, 0, 0, W, H);
  return state;
}
function draw(t, opts = {}) {
  const state = drawState(stateAt(t));
  if (!opts.noHud) drawHud(ctx, t, state, opts);
  return state;
}

await initHud();
// the "you are here" map: draw the whole drive from above once, keep the picture and where its parts sit
{
  const st = drawState({ cam: { pos: [0, 330, 62], look: [0, 10, 40], fov: 34 }, spin: 0.5, arm: 30, t: 0 });
  const cam = stage.camera, v = new THREE.Vector3();
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const x of [-52, 52]) for (const y of [0, 27]) for (const z of [-35, 115]) {
    v.set(x, y + 3, z + 0).project(cam); const px = (v.x * 0.5 + 0.5) * W, py = (-v.y * 0.5 + 0.5) * H;
    x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
  }
  const map = document.createElement('canvas'); map.width = 200; map.height = 286;
  const g = map.getContext('2d'); g.imageSmoothingEnabled = false;
  g.drawImage(out, x0, y0, x1 - x0, y1 - y0, 0, 0, map.width, map.height);
  const spots = {};
  for (const [k, a] of Object.entries(st.anchors)) spots[k] = [(a[0] - x0) / (x1 - x0), (a[1] - y0) / (y1 - y0)];
  setMap(map, spots);
}
window.renderFrame = (frame, opts) => { draw(frame / FPS, opts); return out.toDataURL('image/png'); };
window.renderTime = (t, opts) => { draw(t, opts); return out.toDataURL('image/png'); };
window.debugState = (t) => ({ anchors: draw(t).anchors });
window.sheetNames = SHEETS.map((s) => s.name);
window.renderSheet = (name, noHud) => { const sheet = SHEETS.find((s) => s.name === name); drawState(sheet); if (!noHud) drawSheetHud(ctx, sheet); return out.toDataURL('image/png'); };
window.ready = true;
if (!navigator.webdriver) { const start = performance.now(); const loop = () => { draw(((performance.now() - start) / 1000) % DURATION); requestAnimationFrame(loop); }; loop(); }
