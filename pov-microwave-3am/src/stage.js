// Puts a shot state (shots.js) onto the 3D world: which set shows, its lights, the microwave (door, keys, turntable,
// display), the plate, the upstairs lamps, the parent, the camera and your hands.
import * as THREE from 'three';
import { buildFlat } from './flat.js';
import { buildHands } from './hands.js';
import { M } from './geo.js';
import { camQ, turnAngle } from './shots.js';
import { display } from './timeline.js';

export function buildStage(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');
  const camera = new THREE.PerspectiveCamera(72, 1080 / 1920, 0.02, 60);
  camera.rotation.order = 'YXZ';
  const F = buildFlat(scene);
  const hands = buildHands(scene);
  const H = F.home, mw = H.mw;
  const lampOn = M('#fff1c2', { emissive: new THREE.Color('#ffe7a8') }), lampOff = M('#d8d0bc');
  const dctx = mw.disp.cv.getContext('2d');
  void renderer;

  function apply(S) {
    F.bed.g.visible = S.room === 'bed';
    H.g.visible = S.room === 'house';
    const Lb = S.light.bed, Lh = S.light.house;
    if (Lb) { const L = F.bed.L; L.hemi.intensity = Lb.hemi; L.moon.intensity = Lb.moon * Math.PI; L.night.intensity = Lb.night * Math.PI; }
    if (Lh) {
      const L = H.L;
      L.hemi.intensity = Lh.hemi; L.moon.intensity = (Lh.moon ?? 0) * Math.PI; L.hallMoon.intensity = (Lh.hallMoon ?? 0) * Math.PI;
      L.hallMoon.visible = (Lh.hallMoon ?? 0) > 0;
      L.pend.intensity = 0; L.stairGlow.intensity = (Lh.stair ?? 0) * Math.PI; L.landing.intensity = (Lh.landing ?? 0) * Math.PI;
      L.mw.intensity = (Lh.mw ?? 0) * Math.PI; L.mw.visible = (Lh.mw ?? 0) > 0; L.mwGlow.intensity = (Lh.mwGlow ?? 0) * Math.PI;
      const up = Lh.up ?? [0, 0, 0];
      L.up1.intensity = up[0] * 2.2 * Math.PI; L.up1.visible = up[0] > 0;
      L.up2.intensity = up[1] * 1.1 * Math.PI; L.up3.intensity = up[2] * 1.2 * Math.PI;
      H.upLamps.forEach((m, i) => { m.material = up[i] > 0 ? lampOn : lampOff; });
      H.bulb.material = M('#9a927e');
    }
    F.bed.door.rotation.y = Math.PI + (S.bedDoor ?? 0);
    H.doorHinge.rotation.y = 0;                                  // the fridge stays shut
    // the microwave
    mw.hinge.rotation.y = -(S.door ?? 0);
    mw.tt.rotation.y = turnAngle(S.t);
    for (const [lab, m] of Object.entries(mw.keys)) m.position.z = m.userData.z0 - 0.006 * (S.keys?.[lab] ?? 0);
    drawDisplay(dctx, display(S.t)); mw.disp.tex.needsUpdate = true;
    // the plate (world pose -> the house group's frame)
    const pl = H.plate;
    pl.g.visible = !!S.plate && S.room === 'house';
    if (S.plate) { pl.g.position.copy(S.plate.pos).sub(H.g.position); pl.g.quaternion.copy(S.plate.quat); }
    // the parent at the top of the stairs
    const P = S.parent, pa = H.parent;
    pa.g.visible = !!P && P.visible && S.room === 'house';
    if (P) {
      pa.g.position.copy(P.pos).sub(H.g.position); pa.g.rotation.y = P.yaw;
      pa.legs.forEach((l, i) => { l.rotation.x = 0.35 * P.swing * (i ? 1 : -1); });
    }
    // camera
    const cam = S.cam;
    camera.position.copy(cam.pos); camera.quaternion.copy(camQ(cam)); camera.fov = S.fov ?? 72; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    hands.pose(S);
  }
  return { scene, camera, apply, F, hands };
}

// ---------------- the microwave's display: green seven-bar digits, unlit bars drawn dim ----------------
const SEGS = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  E: 'afged', n: 'ceg', d: 'bcdeg', ' ': '',
};
function digit(c, ch, x, y, w, h, t) {
  const on = SEGS[ch] ?? '';
  const bars = {
    a: [x + t, y, w - 2 * t, t], g: [x + t, y + h / 2 - t / 2, w - 2 * t, t], d: [x + t, y + h - t, w - 2 * t, t],
    f: [x, y + t, t, h / 2 - 1.5 * t], b: [x + w - t, y + t, t, h / 2 - 1.5 * t],
    e: [x, y + h / 2 + t / 2, t, h / 2 - 1.5 * t], c: [x + w - t, y + h / 2 + t / 2, t, h / 2 - 1.5 * t],
  };
  for (const [k, r] of Object.entries(bars)) { c.fillStyle = on.includes(k) ? '#8dffb8' : 'rgba(141,255,184,0.07)'; c.beginPath(); c.roundRect(r[0], r[1], r[2], r[3], t / 2); c.fill(); }
}
function drawDisplay(c, d) {
  const W = 256, Hh = 100;
  c.fillStyle = '#0b1210'; c.fillRect(0, 0, W, Hh);
  // four digit places and a colon: right-aligned text such as "3:02", "1", "10", "1:00", "End"
  const s = d.text.replace(':', '');
  const chars = (' '.repeat(4) + s).slice(-4).split('');
  const dw = 40, dh = 68, gap = 14, t = 9, y = 16;
  const xs = [26, 26 + dw + gap, 26 + 2 * (dw + gap) + 16, 26 + 3 * (dw + gap) + 16];
  c.shadowColor = 'rgba(141,255,184,0.7)'; c.shadowBlur = 8;
  chars.forEach((ch, i) => digit(c, ch, xs[i], y, dw, dh, t));
  const colon = d.text.includes(':');
  c.fillStyle = colon ? '#8dffb8' : 'rgba(141,255,184,0.07)';
  c.beginPath(); c.arc(xs[2] - 15, y + 22, 5, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(xs[2] - 15, y + 46, 5, 0, Math.PI * 2); c.fill();
  c.shadowBlur = 0;
  if (d.clock) { c.fillStyle = 'rgba(141,255,184,0.75)'; c.font = '700 13px Inter'; c.textAlign = 'right'; c.fillText('AM', W - 6, Hh - 6); }
}
