// Glue: sets up the renderer and exposes drawing functions for tools/render.js.
import * as THREE from 'three';
import { W, H, LOW_W, LOW_H } from './timeline.js';
import { buildScene } from './scene.js';
import { createPixelPass } from './pixelpass.js';
import { initHud, heroCard, viewfinder, sheetCell, text, textW, emblem, C } from './hud.js';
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

/** One hero-shot frame. age = seconds since the shot began; len = how long the shot lasts. */
function drawHero(id, age, len = 4, cam = 0, opts = {}) {
  const state = director.showRole(id, 'hero', age / len, cam, age);
  pixel.render(director.scene, director.camera, director.shell, 0, 0, age);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(low, 0, 0, W, H);
  if (!opts.noHud) { viewfinder(ctx, age, 'SITE-[REDACTED] // ' + state.role.name); heroCard(ctx, age, state, age); }
}

await initHud();
window.renderHero = (id, age, len, cam, opts) => { drawHero(id, age, len, cam, opts); return out.toDataURL('image/png'); };
/** A line-up sheet: 3 columns of characters at 2x pixel size. */
window.renderSheet = (ids, title, first = 1) => {
  const cols = 3, rows = Math.ceil(ids.length / cols), cw = 540, ch = 840, head = 110;
  const c = document.createElement('canvas'); c.width = cols * cw; c.height = head + rows * ch;
  const g = c.getContext('2d');
  g.fillStyle = C.dark; g.fillRect(0, 0, c.width, c.height);
  emblem(g, 56, 55, 34, C.white, C.dark);
  text(g, title, 110, 28, 5, C.white);
  text(g, 'ORIGINAL BLOCKY DESIGNS - CHARACTER LINE-UP', 110, 76, 2, C.grey);
  ids.forEach((id, i) => {
    director.showRole(id, 'sheet');
    pixel.render(director.scene, director.camera, director.shell, 0, 0, 0);
    sheetCell(g, low, (i % cols) * cw, head + Math.floor(i / cols) * ch, roleById[id], first + i);
  });
  return c.toDataURL('image/png');
};
window.roleIds = ROLES.map((r) => r.id);
window.ready = true;

if (!navigator.webdriver) {
  const start = performance.now();
  const loop = () => { const t = (performance.now() - start) / 1000, i = Math.floor(t / 4) % ROLES.length; drawHero(ROLES[i].id, t % 4, 4, i); requestAnimationFrame(loop); };
  loop();
}
