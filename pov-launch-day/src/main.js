// Glue for the renderer: window.renderTime(t), window.renderFrame(n), window.renderStill(name).
import * as THREE from 'three';
import { FPS } from './timeline.js';
import { drawFrame, STILLS, stateAt } from './frame.js';
import { buildCockpit3D } from './scene3d.js';
import { buildHands } from './hands3d.js';

THREE.ColorManagement.enabled = false;
const canvas = document.getElementById('out');
const ctx = canvas.getContext('2d');
const FONTS = [['Inter', 500], ['Inter', 600], ['Inter', 700], ['Inter', 800], ['Plex', 400], ['Plex', 500]];
const file = (fam, w) => fam === 'Inter' ? `assets/inter-latin-${w}-normal.woff2` : `assets/ibm-plex-mono-latin-${w}-normal.woff2`;
await Promise.all(FONTS.map(async ([fam, w]) => { const f = new FontFace(fam, `url(${file(fam, w)})`, { weight: String(w) }); await f.load(); document.fonts.add(f); }));

const gl = document.createElement('canvas'); gl.width = 1080; gl.height = 1920;
const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(1); renderer.setSize(1080, 1920, false);
const w = buildCockpit3D(renderer);
w.update(stateAt(0));
const hands = buildHands(w.scene, w.frameAt, w.rhcGrip, w.side.target);
const world = { renderer, w, hands };
const shot = () => canvas.toDataURL('image/png');
window.renderTime = (t, o = {}) => { drawFrame(ctx, t, o, world); return shot(); };
window.renderFrame = (n) => window.renderTime(n / FPS);
window.stillNames = Object.keys(STILLS);
window.renderStill = (name) => { const [t, o] = STILLS[name]; drawFrame(ctx, t, o, world); return shot(); };
window.ready = true;
