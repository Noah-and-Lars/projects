// Glue for the renderer: window.renderTime(t), window.renderFrame(n), window.renderStill(name).
import * as THREE from 'three';
import { FPS } from './timeline.js';
import { drawFrame, BOXES } from './frame.js';
import { STILLS } from './stills.js';
import { buildStage } from './stage.js';
import { renderCover } from './cover.js';

THREE.ColorManagement.enabled = false;
const canvas = document.getElementById('out');
const ctx = canvas.getContext('2d');
await Promise.all([500, 600, 700, 800].map(async (w) => { const f = new FontFace('Inter', `url(assets/inter-latin-${w}-normal.woff2)`, { weight: String(w) }); await f.load(); document.fonts.add(f); }));
// Inter 900 is drawn with the 800 file
{ const f = new FontFace('Inter', 'url(assets/inter-latin-800-normal.woff2)', { weight: '900' }); await f.load(); document.fonts.add(f); }

const gl = document.createElement('canvas'); gl.width = 1080; gl.height = 1920;
const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(1); renderer.setSize(1080, 1920, false);
const stage = buildStage(renderer);
const world = { renderer, stage };
const shot = () => canvas.toDataURL('image/png');
window.renderTime = (t, o = {}) => { drawFrame(ctx, t, o, world); return shot(); };
window.renderFrame = (n) => window.renderTime(n / FPS);
window.stillNames = Object.keys(STILLS);
window.renderStill = (name) => { const [t, o] = STILLS[name]; drawFrame(ctx, t, o, world); return shot(); };
// safe-area check: draw only the words at time t and return every box that was drawn
window.boxesAt = (t) => { BOXES.on = true; BOXES.list = []; drawFrame(ctx, t, { overlayOnly: true }, world); BOXES.on = false; return BOXES.list; };
window.renderCover = () => { renderCover(ctx, world); return shot(); };
window.ready = true;
