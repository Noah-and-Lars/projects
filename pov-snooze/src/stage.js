// Puts a shot state (shots.js) onto the 3D world: lights, the view outside, the plant on the sill,
// the camera, your hand and the phone (and draws the phone's screen).
import * as THREE from 'three';
import { buildFlat } from './flat.js';
import { buildHands } from './hands.js';
import { makeOutside } from './outside.js';
import { clamp, lerp, ease } from './kit.js';
import { camQ } from './shots.js';

export function buildStage(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');
  const camera = new THREE.PerspectiveCamera(66, 1080 / 1920, 0.02, 60);
  camera.rotation.order = 'YXZ';
  const OUT = makeOutside();
  const outTex = new THREE.CanvasTexture(OUT.cv); outTex.colorSpace = THREE.NoColorSpace; outTex.anisotropy = 8;
  const F = buildFlat(scene, outTex);
  const hands = buildHands(scene);
  const phoneCtx = hands.P.phone.cv.getContext('2d');
  // a warm glow from the little bedside lamp
  const lampLight = new THREE.PointLight('#ffc98a', 0, 3.5, 1.6);
  lampLight.position.set(-1.88, 0.86, -1.82); scene.add(lampLight);

  function apply(S) {
    // the view outside (and how much daylight it lets in)
    const day = OUT.paint(S.outside.d, S.outside.span);
    outTex.needsUpdate = true;
    const L = F.bed.L;
    L.hemi.intensity = 0.85 + 0.35 * day;
    L.sun.intensity = (0.5 + 2.4 * day) * Math.PI;
    L.sun.color.set(day > 0.6 ? '#fff0d8' : '#ffc995');
    L.fill.intensity = 0.55 * Math.PI;
    lampLight.intensity = (0.5 - 0.25 * day) * Math.PI;
    hands.P.phone.light.intensity = (S.light.phone ?? 0) * Math.PI;
    // the plant on the sill grows over the years
    F.bed.sillPlant.scale.setScalar(0.5 + 0.55 * ease(clamp((S.years ?? 0) / 50)));
    // camera
    const cam = S.cam;
    camera.position.copy(cam.pos); camera.quaternion.copy(camQ(cam)); camera.fov = S.fov ?? 66; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    // hands and props
    hands.pose(S);
    if (S.phoneUI) { drawPhone(phoneCtx, S.phoneUI); hands.P.phone.tex.needsUpdate = true; }
  }
  return { scene, camera, apply, F, hands };
}

// the phone screen (300 x 620): a ringing alarm with a huge SNOOZE button, snoozing, or awake at 7:15
function drawPhone(c, ui) {
  const W = 300, H = 620;
  c.save();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (ui.mode === 'ring' || ui.mode === 'lapse') {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ff9a62'); g.addColorStop(1, '#b8467e');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#fff';
    c.font = '700 24px Inter'; c.globalAlpha = 0.9; c.fillText(ui.mode === 'lapse' ? ui.date : 'Alarm', W / 2, 52); c.globalAlpha = 1;
    c.font = '800 96px Inter'; c.fillText(ui.time, W / 2, 128);
    // the bell, shaking
    c.save(); c.translate(W / 2, 222); c.rotate(ui.mode === 'ring' ? 0.4 * Math.sin(ui.t * 42) : 0);
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-26, 18); c.quadraticCurveTo(-26, -30, 0, -32); c.quadraticCurveTo(26, -30, 26, 18); c.closePath(); c.fill();
    c.fillRect(-32, 15, 64, 9); c.beginPath(); c.arc(0, 30, 7, 0, Math.PI * 2); c.fill(); c.restore();
    // the huge SNOOZE button
    const p = clamp(ui.press ?? 0), s = 1 - 0.05 * p;
    c.save(); c.translate(W / 2, 372); c.scale(s, s);
    c.fillStyle = p > 0.01 ? '#fff6c8' : '#ffd23f'; c.beginPath(); c.roundRect(-128, -82, 256, 164, 34); c.fill();
    c.fillStyle = '#2a1d33'; c.font = '900 58px Inter'; c.fillText('SNOOZE', 0, 0);
    c.font = '700 22px Inter'; c.globalAlpha = 0.75; c.fillText('5 min', 0, 50); c.restore();
    // Stop, small
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.roundRect(70, 500, 160, 52, 26); c.fill();
    c.fillStyle = '#fff'; c.font = '700 24px Inter'; c.fillText('Stop', W / 2, 527);
  } else if (ui.mode === 'snoozing') {
    c.fillStyle = '#17192a'; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.font = '800 80px Inter'; c.fillText(ui.time, W / 2, 150);
    c.font = '700 26px Inter'; c.fillText('Snoozing… z z z', W / 2, 250);
    c.font = '600 22px Inter'; c.fillText(`Alarm again at ${ui.next}`, W / 2, 292);
  } else {   // awake: 7:15 and a little note
    c.fillStyle = '#1d2036'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#ff7a5c'; c.font = '800 96px Inter'; c.fillText(ui.time, W / 2, 140);
    c.fillStyle = 'rgba(255,255,255,0.92)'; c.beginPath(); c.roundRect(22, 250, 256, 120, 22); c.fill();
    c.fillStyle = '#2a1d33'; c.font = '800 30px Inter'; c.fillText('Snoozed 3×', W / 2, 292);
    c.font = '600 22px Inter'; c.fillStyle = '#5a5070'; c.fillText('15 minutes gone', W / 2, 334);
  }
  c.restore();
}
void lerp;
