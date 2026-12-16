// Glue for the renderer: window.renderTime(t), window.renderFrame(n), window.renderStill(name).
import * as THREE from 'three';
import { FPS } from './timeline.js';
import { drawFrame } from './frame.js';
import { STILLS } from './stills.js';
import { buildStage } from './stage.js';
import { shotAt } from './shots.js';

THREE.ColorManagement.enabled = false;
const canvas = document.getElementById('out');
const ctx = canvas.getContext('2d');
await Promise.all([500, 600, 700, 800].map(async (w) => { const f = new FontFace('Inter', `url(assets/inter-latin-${w}-normal.woff2)`, { weight: String(w) }); await f.load(); document.fonts.add(f); }));
// Inter 900 is drawn with the 800 file
{ const f = new FontFace('Inter', 'url(assets/inter-latin-800-normal.woff2)', { weight: '900' }); await f.load(); document.fonts.add(f); }

const gl = document.createElement('canvas'); gl.width = 1080; gl.height = 1920;
const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;      // PCF honours shadow.radius: soft, blurry shadow edges
renderer.setPixelRatio(1); renderer.setSize(1080, 1920, false);
const stage = buildStage(renderer);
const world = { renderer, stage };
const shot = () => canvas.toDataURL('image/png');
window.renderTime = (t, o = {}) => { drawFrame(ctx, t, o, world); return shot(); };
window.renderFrame = (n) => window.renderTime(n / FPS);
window.stillNames = Object.keys(STILLS);
window.renderStill = (name) => { const [t, o] = STILLS[name]; drawFrame(ctx, t, o, world); return shot(); };
window.ready = true;
// where things are at time t (for placing the monster and the cameras)
window.debugState = (t) => {
  const S = shotAt(t); stage.apply(S);
  const v = (o) => { const p = new THREE.Vector3(); o.getWorldPosition(p); return p.toArray().map((x) => +x.toFixed(3)); };
  return { cam: S.cam && S.cam.pos.toArray().map((x) => +x.toFixed(3)), card: v(stage.mon.card.mesh), head: v(stage.mon.head), phone: v(stage.hands.phone.scr) };
};
// the face on its own (for the face design rounds): window.renderFace(F, view) -> a 1080x1920 picture on black
window.renderFace = (F = {}, view = {}) => {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = 'none'; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  stage.face.toScreen({ seed: 7, ...F }, view);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1080, 1920);
  // F.blur: a soft, smeary camcorder picture (pixels blurred, then contrast pushed back up)
  if (F.blur) { ctx.filter = `blur(${F.blur}px) contrast(${F.contrast ?? 1.5}) brightness(${F.bright ?? 1})`; ctx.drawImage(gl, 0, 0); ctx.filter = 'none'; }
  else { ctx.imageSmoothingEnabled = false; ctx.drawImage(gl, 0, 0); ctx.imageSmoothingEnabled = true; }
  // F.spot: a round pool of light (everything outside it black), and old-film dust and scratches
  if (F.spot) {
    const [sx, sy, sr] = F.spot;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g1 = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr); g1.addColorStop(0, 'rgba(150,146,132,0.55)'); g1.addColorStop(0.8, 'rgba(120,116,104,0.4)'); g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1; ctx.fillRect(0, 0, 1080, 1920); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'destination-in';
    const g2 = ctx.createRadialGradient(sx, sy, sr * 0.82, sx, sy, sr * 1.05); g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2; ctx.fillRect(0, 0, 1080, 1920); ctx.restore();
    ctx.save(); ctx.globalCompositeOperation = 'destination-over'; ctx.fillStyle = '#050606'; ctx.fillRect(0, 0, 1080, 1920); ctx.restore();
    let sd = 11; const rn = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    ctx.fillStyle = 'rgba(230,228,215,0.7)'; for (let i = 0; i < 90; i++) ctx.fillRect(rn() * 1080, rn() * 1920, 1 + rn() * 3, 1 + rn() * 3);
    ctx.strokeStyle = 'rgba(230,228,215,0.3)'; ctx.lineWidth = 1.5; for (let i = 0; i < 9; i++) { const x = rn() * 1080, y = rn() * 1920; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + rn() * 60 - 30, y + rn() * 80, x + rn() * 90 - 45, y + 60 + rn() * 160); ctx.stroke(); }
  }
  return shot();
};
