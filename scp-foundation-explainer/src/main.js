// Glue: sets up the renderer and exposes drawing functions for tools/render.js.
import * as THREE from 'three';
import { W, H, LOW_W, LOW_H, FPS, DURATION } from './timeline.js';
import { buildScene } from './scene.js';
import { createPixelPass } from './pixelpass.js';
import { initHud, drawHud, sheetCell, text, emblem, C } from './hud.js';
import { ROLES, roleById } from './roles.js';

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

const POSE = { xray: 0, nv: 0 };
/** One frame of the video at time t (seconds). */
function draw(t, opts = {}) {
  const state = director.update(t);
  pixel.render(director.scene, director.camera, director.shell, 0, 0, t);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(low, 0, 0, W, H);
  if (!opts.noHud) drawHud(ctx, t, state, opts);
  return state;
}
/** A line-up sheet: 3 columns of characters at 2x pixel size (design check, not part of the video). */
function sheet(ids, title, first = 1) {
  const cols = 3, rows = Math.ceil(ids.length / cols), cw = 540, ch = 840, head = 110;
  const c = document.createElement('canvas'); c.width = cols * cw; c.height = head + rows * ch;
  const g = c.getContext('2d');
  g.fillStyle = C.dark; g.fillRect(0, 0, c.width, c.height);
  emblem(g, 56, 55, 34, C.white, C.dark);
  text(g, title, 110, 28, 5, C.white);
  text(g, 'ORIGINAL BLOCKY DESIGNS - CHARACTER LINE-UP', 110, 76, 2, C.grey);
  ids.forEach((id, i) => {
    director.sheetPose(id);
    pixel.render(director.scene, director.camera, director.shell, 0, 0, 0);
    sheetCell(g, low, (i % cols) * cw, head + Math.floor(i / cols) * ch, roleById[id], first + i);
  });
  return c.toDataURL('image/png');
}

await initHud();
window.renderFrame = (frame, opts) => { draw(frame / FPS, opts); return out.toDataURL('image/png'); };
window.renderTime = (t, opts) => { draw(t, opts); return out.toDataURL('image/png'); };
window.debugState = (t) => { const s = draw(t); return { anchors: s.anchors }; };
window.renderSheet = sheet;
window.roleIds = ROLES.map((r) => r.id);
window.ready = true;

if (!navigator.webdriver) {
  const start = performance.now();
  const loop = () => { draw(((performance.now() - start) / 1000) % DURATION); requestAnimationFrame(loop); };
  loop();
}
