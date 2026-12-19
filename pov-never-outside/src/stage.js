// Puts a shot state (shots.js) onto the 3D world: the curtains, how many boxes are in, the door, the lights,
// the monitor and phone screens, the camera, your hands and what they hold.
import * as THREE from 'three';
import { buildFlat, paintMonitor } from './flat.js';
import { buildHands } from './hands.js';
import { camQ } from './shots.js';

export function buildStage(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');
  const camera = new THREE.PerspectiveCamera(72, 1080 / 1920, 0.02, 60);
  camera.rotation.order = 'YXZ';
  const F = buildFlat(scene);
  const hands = buildHands(scene);
  const phoneCtx = hands.P.phone.cv.getContext('2d');
  const monCtx = F.monCv.getContext('2d');
  let lastClock = null;

  function apply(S) {
    F.setCurtains(S.curtain ?? 1);
    F.boxes.forEach((b, i) => {
      const n = S.boxes ?? 0;
      b.visible = i < Math.ceil(n);
      // the newest box drops in (a quick fall and squash) during the time-lapse
      const land = S.boxLand?.[i];
      if (land !== undefined) { b.userData.y0 ??= b.position.y; b.position.y = b.userData.y0 + 0.25 * (1 - land) ** 2; b.scale.set(1, 0.85 + 0.15 * land, 1); }
      else if (b.userData.y0 !== undefined) { b.position.y = b.userData.y0; b.scale.set(1, 1, 1); }
    });
    F.messItems.forEach((it, i) => { it.visible = i < (S.mess ?? 0); });
    F.pl.visible = !S.deadPlant; F.plDead.visible = !!S.deadPlant;
    F.doorHinge.rotation.y = -(S.door ?? 0);
    F.handle.rotation.z = (S.handleDown ?? 0) * 0.45;
    const L = F.L, l = S.light;
    L.hemi.intensity = l.hemi; L.hemi.color.set(l.sky ?? '#9fb6e8'); L.hemi.groundColor.set(l.ground ?? '#2a2f45');
    L.sun.intensity = l.sun * Math.PI; L.monitor.intensity = l.monitor * Math.PI; L.ceil.intensity = (l.ceil ?? 0) * Math.PI; L.door.intensity = (l.door ?? 0) * Math.PI;
    F.screen.visible = true;
    if (S.clock !== lastClock) { paintMonitor(monCtx, 512, 300, S.clock); F.monTex.needsUpdate = true; lastClock = S.clock; }
    hands.P.phone.light.intensity = (l.phone ?? 0) * Math.PI;
    const cam = S.cam;
    if (cam) { camera.position.copy(cam.pos); camera.quaternion.copy(camQ(cam)); camera.fov = S.fov ?? 72; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
    hands.pose(S);
    if (S.phoneUI) { drawPhone(phoneCtx, S.phoneUI); hands.P.phone.tex.needsUpdate = true; }
  }
  return { scene, camera, apply, F, hands };
}

// the phone: a delivery app (made up, no name): "Delivered" with a tick and a box, and the order count
function drawPhone(c, ui) {
  const W = 300, H = 620;
  c.fillStyle = '#f3f6fb'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#2d4f7c'; c.fillRect(0, 0, W, 120);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '700 30px Inter'; c.fillText('Your orders', W / 2, 70);
  // the box
  c.fillStyle = '#c8955a'; c.fillRect(85, 170, 130, 100); c.fillStyle = '#e3c38e'; c.fillRect(140, 170, 20, 100);
  c.fillStyle = '#3fb950'; c.beginPath(); c.arc(215, 175, 34, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(200, 176); c.lineTo(211, 188); c.lineTo(232, 164); c.stroke();
  c.fillStyle = '#1d1b2e'; c.font = '800 40px Inter'; c.fillText('Delivered', W / 2, 330);
  c.fillStyle = '#6b6880'; c.font = '600 24px Inter'; c.fillText('Left at your door', W / 2, 375);
  c.fillStyle = '#e2e8f2'; c.beginPath(); c.roundRect(30, 430, 240, 110, 22); c.fill();
  c.fillStyle = '#2d4f7c'; c.font = '800 46px Inter'; c.fillText(`${ui.orders}`, W / 2, 470);
  c.fillStyle = '#6b6880'; c.font = '600 20px Inter'; c.fillText('orders this month', W / 2, 515);
}
