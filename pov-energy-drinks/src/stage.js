// Puts a shot state (shots.js) onto the 3D world: which room shows, its lights, the moving parts of the
// rooms (fridge door, the cans already drunk, day or night outside), the camera, your hands and what they hold.
import * as THREE from 'three';
import { buildFlat } from './flat.js';
import { buildHands } from './hands.js';
import { M } from './geo.js';
import { camQ } from './shots.js';

export function buildStage(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');
  const camera = new THREE.PerspectiveCamera(72, 1080 / 1920, 0.02, 60);
  camera.rotation.order = 'YXZ';
  const F = buildFlat(scene);
  const hands = buildHands(scene);
  const phoneCtx = hands.P.phone.cv.getContext('2d');
  const canBodies = [hands.P.can.g.children[0]];
  const canMats = [0, 1, 2].map((i) => F.kit.cans[i].children[0].material);   // the three can designs

  function apply(S) {
    const rooms = { bed: F.bed, kitchen: F.kit, bath: F.bath };
    for (const [k, r] of Object.entries(rooms)) r.g.visible = S.room === k;
    // lights
    const Lb = S.light.bed, Lk = S.light.kitchen, La = S.light.bath;
    if (Lb) {
      const L = F.bed.L;
      L.hemi.intensity = Lb.hemi; L.hemi.color.set(Lb.hemiSky); L.hemi.groundColor.set(Lb.hemiGround);
      L.moon.intensity = Lb.moon * Math.PI; L.moon.color.set(Lb.moonCol ?? '#8aa2f0'); L.lamp.intensity = Lb.lamp * Math.PI; L.fill.intensity = Lb.fill * Math.PI;
      F.bed.lamp.bulb.material = M('#cfc6b0');
      F.bed.night.visible = !S.bedDay; F.bed.day.visible = !!S.bedDay;
    }
    hands.P.phone.light.intensity = (S.light.phone ?? 0) * Math.PI;
    if (Lk) { const L = F.kit.L; L.hemi.intensity = Lk.hemi; L.sun.intensity = Lk.sun * Math.PI; L.fill.intensity = Lk.fill * Math.PI; L.fridge.intensity = Lk.fridge * Math.PI; }
    if (La) { const L = F.bath.L; L.hemi.intensity = La.hemi; L.bar.intensity = La.bar * Math.PI; L.top.intensity = La.top * Math.PI; }
    F.bed.lamp.rest(); F.bed.lamp.head.quaternion.identity();
    // kitchen: fridge door and the cans already taken
    F.kit.doorHinge.rotation.y = S.fridgeDoor ?? 0;
    F.kit.cans.forEach((c, j) => { c.visible = !(S.fridgeGone && S.fridgeGone.has(j)); });
    for (const b of canBodies) b.material = canMats[(S.canStyle ?? 0) % 3];
    // camera
    const cam = S.cam;
    if (cam) { camera.position.copy(cam.pos); camera.quaternion.copy(camQ(cam)); camera.fov = S.fov ?? 72; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
    // hands and props
    hands.pose(S);
    F.me.g.visible = false;                 // never shown: strictly first person, no face
    if (S.phoneUI) { drawPhone(phoneCtx, S.phoneUI); hands.P.phone.tex.needsUpdate = true; }
  }
  return { scene, camera, apply, F, hands };
}

// the phone screen: the time, very late (or very late in the day)
function drawPhone(c, ui) {
  const W = 300, H = 620;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a2f5a'); g.addColorStop(1, '#5a3d6b');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '600 24px Inter'; c.globalAlpha = 0.85; c.fillText(ui.day, W / 2, 110); c.globalAlpha = 1;
  c.font = '800 104px Inter'; c.fillText(ui.time, W / 2, 200);
  c.font = '700 34px Inter'; c.fillText(ui.ampm, W / 2, 275);
  c.fillStyle = 'rgba(255,255,255,0.14)'; c.beginPath(); c.roundRect(30, 380, 240, 120, 22); c.fill();
  c.fillStyle = '#fff'; c.font = '700 22px Inter'; c.globalAlpha = 0.8; c.fillText(ui.time === '4:12' ? 'Sleep: 0 h 0 min' : '3 missed calls', W / 2, 440); c.globalAlpha = 1;
}
