// Puts a shot state (shots.js) onto the 3D world: which set shows, its lights, the doors, the cat and the pan,
// the camera, your hands and what they hold, and the phone screen.
import * as THREE from 'three';
import { buildFlat } from './flat.js';
import { buildHands } from './hands.js';
import { M } from './geo.js';
import { camQ } from './shots.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function buildStage(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');
  const camera = new THREE.PerspectiveCamera(72, 1080 / 1920, 0.02, 60);
  camera.rotation.order = 'YXZ';
  const F = buildFlat(scene);
  const hands = buildHands(scene);
  const phoneCtx = hands.P.phone.cv.getContext('2d');
  const bulbOn = M('#fff1c2', { emissive: new THREE.Color('#ffe7a8') }), bulbOff = M('#9a927e');

  function apply(S) {
    F.bed.g.visible = S.room === 'bed';
    F.home.g.visible = S.room === 'house';
    const Lb = S.light.bed, Lh = S.light.house;
    if (Lb) { const L = F.bed.L; L.hemi.intensity = Lb.hemi; L.moon.intensity = Lb.moon * Math.PI; L.night.intensity = Lb.night * Math.PI; }
    if (Lh) {
      const L = F.home.L;
      L.hemi.intensity = Lh.hemi; L.moon.intensity = Lh.moon * Math.PI; L.fridge.intensity = Lh.fridge * Math.PI; L.fridgeIn.intensity = Lh.fridgeIn * Math.PI;
      L.pend.intensity = Lh.pend * Math.PI; L.stairGlow.intensity = Lh.stair * Math.PI; L.landing.intensity = (Lh.landing ?? 0.35) * Math.PI;
      F.home.bulb.material = Lh.pend > 0.1 ? bulbOn : bulbOff;
    }
    hands.P.phone.light.intensity = (S.light.phone ?? 0) * Math.PI;
    // doors
    F.bed.door.rotation.y = Math.PI + (S.bedDoor ?? 0);
    F.home.doorHinge.rotation.y = S.fridgeDoor ?? 0;
    // the pan
    if (S.pan) { F.home.pan.position.copy(S.pan.pos); F.home.pan.quaternion.copy(S.pan.quat); }
    else { F.home.pan.position.set(0.72, 0.94, -1.2).add(V(30, 0, 0)); F.home.pan.rotation.set(0, -Math.PI / 2 + 0.2, 0); }
    F.home.pan.position.sub(F.home.g.position);             // pan lives in the house group
    // the cat
    const C = S.cat, cat = F.home.cat;
    if (C) {
      cat.jaw.rotation.x = C.jaw;
      cat.neck.rotation.set(-0.15 * C.stretch, 0, 0);
      cat.body.position.y = 0.07 + 0.05 * C.stretch; cat.body.rotation.x = -0.25 * C.stretch;
      cat.legs.forEach((l, i) => { l.rotation.set(0, 0, 0); if (i === 0) { l.rotation.x = 1.2 * C.swipe; l.rotation.z = -0.9 * C.swipe; } });
      cat.legs[0].position.y = 0.02 + 0.05 * C.swipe;
      cat.tail.forEach((s, i) => { s.rotation.set(i === 0 ? -0.9 : -0.25, C.tail * (0.25 + 0.1 * i), 0); });
      cat.lids.forEach((l) => { l.scale.y = Math.max(0.01, C.blink); l.position.y = 0.035 - 0.07 * C.blink; });
      cat.eyes.forEach((e) => e.scale.setScalar(C.wide));
      // head: eating pose, then turn to stare at you
      cat.head.quaternion.setFromEuler(new THREE.Euler(C.headPitch, C.headYaw, C.tilt, 'YXZ'));
      if (C.look > 0 && C.lookAt) {
        cat.neck.updateMatrixWorld(true);
        const hp = new THREE.Vector3(); cat.head.getWorldPosition(hp);
        const dir = C.lookAt.clone().sub(hp).normalize();
        const want = new THREE.Quaternion().setFromUnitVectors(V(0, 0, -1), dir).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, C.tilt)));
        const pw = new THREE.Quaternion(); cat.neck.getWorldQuaternion(pw);
        const local = pw.invert().multiply(want);
        cat.head.quaternion.slerp(local, C.look);
      }
    }
    // camera
    const cam = S.cam;
    camera.position.copy(cam.pos); camera.quaternion.copy(camQ(cam)); camera.fov = S.fov ?? 72; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    hands.pose(S);
    if (S.phoneUI) { drawPhone(phoneCtx, S.phoneUI); hands.P.phone.tex.needsUpdate = true; }
  }
  return { scene, camera, apply, F, hands };
}

// ---------------- the phone screen ----------------
function bg(c, W, H, a = '#1d2350', b = '#4a2f5e') { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, W, H); }
const EMO = '"Noto Color Emoji"';
function drawPhone(c, ui) {
  const W = 300, H = 620;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  if (ui.mode === 'lock') {
    bg(c, W, H);
    c.fillStyle = '#fff'; c.globalAlpha = 0.8; c.font = '600 20px Inter'; c.fillText('Saturday', W / 2, 70); c.globalAlpha = 1;
    c.font = '800 108px Inter'; c.fillText('2:47', W / 2, 145);
    c.font = '700 30px Inter'; c.fillText('AM', W / 2, 212);
    // the notification
    const a = ui.notif ?? 1;
    if (a > 0) {
      c.save(); c.globalAlpha = a; c.translate(0, (1 - a) * -30);
      c.fillStyle = 'rgba(255,255,255,0.92)'; c.beginPath(); c.roundRect(16, 270, W - 32, 170, 26); c.fill();
      c.fillStyle = '#ffd23f'; c.beginPath(); c.roundRect(34, 288, 44, 44, 12); c.fill();
      c.font = `30px ${EMO}`; c.fillText('🏠', 56, 312);
      c.fillStyle = '#5a5870'; c.textAlign = 'left'; c.font = '700 20px Inter'; c.fillText('FAMILY', 92, 302); c.font = '600 18px Inter'; c.fillText('9:05 PM', 92, 326);
      c.fillStyle = '#1d1b2e'; c.font = '800 27px Inter'; c.fillText('Home alone till', 34, 368); c.fillText('11 PM tomorrow!', 34, 402);
      c.font = '600 20px Inter'; c.fillStyle = '#5a5870'; c.fillText('Pizza\'s in the fridge ', 34, 428); c.font = `20px ${EMO}`; c.fillText('🍕', 230, 428);
      c.restore(); c.textAlign = 'center';
    }
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.font = '600 18px Inter'; c.fillText('swipe up to open', W / 2, 585);
  } else if (ui.mode === 'torchBtn') {
    bg(c, W, H, '#2a2c3a', '#1c1d27');
    c.fillStyle = '#fff'; c.font = '700 22px Inter'; c.fillText('2:47 AM', W / 2, 60);
    // quick settings tiles; the torch one gets pressed
    const tiles = [[40, 120], [160, 120], [40, 240], [160, 240]];
    tiles.forEach(([x, y], i) => {
      const torch = i === 3, p = torch ? (ui.press ?? 0) : 0;
      c.fillStyle = torch && p > 0 ? '#ffd23f' : 'rgba(255,255,255,0.16)'; c.beginPath(); c.roundRect(x - p * 4, y - p * 4, 100 + p * 8, 100 + p * 8, 24); c.fill();
      c.font = `44px ${EMO}`; c.fillText(['📶', '🔆', '🔕', '🔦'][i], x + 50, y + 52);
    });
    c.fillStyle = 'rgba(255,255,255,0.8)'; c.font = '700 22px Inter'; c.fillText('Torch', 260 - 50, 372);
  } else {
    // torch on: a bright screen with the big torch button lit
    bg(c, W, H, '#262838', '#1a1b25');
    c.fillStyle = '#fff'; c.font = '700 22px Inter'; c.fillText('2:48 AM', W / 2, 60);
    const g = c.createRadialGradient(W / 2, 300, 20, W / 2, 300, 140); g.addColorStop(0, 'rgba(255,210,63,0.55)'); g.addColorStop(1, 'rgba(255,210,63,0)');
    c.fillStyle = g; c.fillRect(0, 140, W, 320);
    c.fillStyle = '#ffd23f'; c.beginPath(); c.roundRect(W / 2 - 70, 230, 140, 140, 36); c.fill();
    c.font = `72px ${EMO}`; c.fillText('🔦', W / 2, 304);
    c.fillStyle = '#ffd23f'; c.font = '800 34px Inter'; c.fillText('TORCH ON', W / 2, 430);
  }
}
