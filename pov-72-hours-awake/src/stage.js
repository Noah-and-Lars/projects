// Puts a shot state (shots.js) onto the 3D world: which room shows, its lights, the moving parts of the
// rooms, the camera, your hands and what they hold, and your reflection in the bathroom mirror.
import * as THREE from 'three';
import { buildFlat, mugMesh, ROOM_AT, SELF_LAYER } from './flat.js';
import { buildHands } from './hands.js';
import { M } from './geo.js';
import { clamp, lerp, melt } from './kit.js';
import { camQ } from './shots.js';

export function buildStage(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');
  const camera = new THREE.PerspectiveCamera(72, 1080 / 1920, 0.02, 60);
  camera.rotation.order = 'YXZ';
  const F = buildFlat(scene);
  const hands = buildHands(scene);
  // spare mugs for the worktop (finished ones and the clean ones waiting)
  const pool = Array.from({ length: 6 }, () => { const m = mugMesh('#ffffff'); scene.add(m); m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return m; });
  const setMugCol = (g, col) => { g.children[0].material = M(col); g.children[2].material = M(col); };
  const phoneCtx = hands.P.phone.cv.getContext('2d');

  function apply(S) {
    const rooms = { bed: F.bed, kitchen: F.kit, bath: F.bath };
    for (const [k, r] of Object.entries(rooms)) r.g.visible = S.room === k;
    // lights
    const Lb = S.light.bed, Lk = S.light.kitchen, La = S.light.bath;
    if (Lb) {
      const L = F.bed.L;
      L.hemi.intensity = Lb.hemi; L.hemi.color.set(Lb.hemiSky); L.hemi.groundColor.set(Lb.hemiGround);
      L.moon.intensity = Lb.moon * Math.PI; L.lamp.intensity = Lb.lamp * Math.PI; L.fill.intensity = Lb.fill * Math.PI;
      L.shade.intensity = (Lb.shade ?? 0) * Math.PI;
      F.bed.lamp.bulb.material = M(Lb.lamp > 0 ? '#fff1c2' : '#cfc6b0', Lb.lamp > 0 ? { emissive: new THREE.Color('#fff1c2') } : {});
    }
    hands.P.phone.light.intensity = (S.light.phone ?? 0) * Math.PI;
    if (Lk) { const L = F.kit.L; L.hemi.intensity = Lk.hemi; L.sun.intensity = Lk.sun * Math.PI; L.fill.intensity = Lk.fill * Math.PI; L.fridge.intensity = Lk.fridge * Math.PI; }
    if (La) { const L = F.bath.L; L.hemi.intensity = La.hemi; L.bar.intensity = La.bar * Math.PI; L.top.intensity = La.top * Math.PI; }
    // lamp joints (the real lamp, and the invisible twin that only throws a shadow in hour 48)
    poseLamp(F.bed.lamp, S.lampPose);
    poseLamp(F.bed.twin, S.twinPose ?? S.lampPose);
    for (const o of F.bed.lamp.meshes) if (o !== F.bed.lamp.bulb) o.castShadow = !S.shadowTwin;
    for (const o of F.bed.twin.meshes) o.castShadow = !!S.shadowTwin;
    // breathing walls
    for (const w of F.bed.walls) w.m.position.copy(w.p0).addScaledVector(new THREE.Vector3(...w.n), 0.075 * (S.breath ?? 0));
    // kitchen: fridge door, coffee stream, button, mugs, clock
    F.kit.doorHinge.rotation.y = S.fridgeDoor ?? 0;
    const c = S.coffee;
    F.kit.stream.scale.y = c && c.stream > 0 ? 0.25 * c.stream : 0.001;
    F.kit.stream.position.y = 0.32 - (c && c.stream > 0 ? 0.25 * c.stream : 0);
    F.kit.btn.position.z = 0.268 - 0.008 * (c?.btn ?? 0);
    const mugs = [...(S.counterMugs ?? []), ...(S.rackMugs ?? [])];
    pool.forEach((m, i) => {
      const it = mugs[i]; m.visible = !!it && S.room === 'kitchen';
      if (it) { m.position.copy(it.pos); m.rotation.set(0, 0.25, 0); setMugCol(m, it.col); }
    });
    if (S.mugCol) setMugCol(hands.P.mug.g, S.mugCol);
    if (S.clock) {
      const [h, mi] = S.clock;
      F.kit.clock.hMin.rotation.z = -(mi / 60) * Math.PI * 2; F.kit.clock.hHour.rotation.z = -((h % 12) / 12 + mi / 720) * Math.PI * 2;
    }
    F.bath.duck.visible = S.duckOnBath !== false;
    // camera
    const cam = S.cam;
    if (cam) {
      camera.position.copy(cam.pos); camera.quaternion.copy(camQ(cam)); camera.fov = S.fov ?? 72; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    }
    // hands and props
    hands.pose(S);
    // the reflection of you: head turns with the camera, body with the body
    const me = F.me;
    me.g.visible = false;                 // never shown: strictly first person, no face
    if (cam && S.room === 'bath') {
      me.head.position.copy(cam.pos); me.head.quaternion.copy(camQ(cam));
      me.body.position.copy(cam.pos); me.body.quaternion.copy(S.body.quat);
      const o = clamp(S.fx.lids);
      me.eyes.forEach((lid) => { lid.scale.y = lerp(1.6, 0.35, o); lid.position.y = lerp(-0.006, 0.02, o); });
      me.foam.visible = !!S.selfFoam;
    }
    if (S.phoneUI) drawPhone(phoneCtx, S.phoneUI), hands.P.phone.tex.needsUpdate = true;
  }
  return { scene, camera, apply, F, hands };
}

function poseLamp(lamp, lp) {
  if (!lp) { lamp.rest(); lamp.head.quaternion.identity(); return; }
  lamp.j1.rotation.set(lp.j1x, lp.j1y, lp.j1z, 'YXZ'); lamp.j2.rotation.set(lp.j2x, 0, lp.j2z); lamp.j3.rotation.set(lp.j3x, 0, lp.j3z);
  lamp.head.quaternion.identity();
  if (lp.look > 0) {
    // turn the shade's open end (local -y) towards you, then nod and tilt like a head
    lamp.j3.updateMatrixWorld(true);
    const hp = new THREE.Vector3(); lamp.head.getWorldPosition(hp);
    const dir = lp.lookAt.clone().sub(hp).normalize();
    const want = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    want.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(lp.nod * 0.5, 0, lp.tilt)));
    const pw = new THREE.Quaternion(); lamp.j3.getWorldQuaternion(pw);
    lamp.head.quaternion.copy(pw.invert().multiply(want)).slerp(new THREE.Quaternion(), 1 - lp.look);
  }
}

// the phone screen: an "awake for" counter. Before the jump it ticks 00:59:5x, then HOUR n; in hour 48 the digits melt
const DIG = document.createElement('canvas'); DIG.width = 300; DIG.height = 260;
const dg = DIG.getContext('2d');
function drawPhone(c, ui) {
  const W = 300, H = 620;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#24295a'); g.addColorStop(1, '#4b3569');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.globalAlpha = 0.8; c.font = '700 26px Inter'; c.fillText('AWAKE FOR', W / 2, 92); c.globalAlpha = 1;
  // the big digits are drawn on their own canvas first, so they can melt
  dg.clearRect(0, 0, 300, 260);
  dg.fillStyle = '#ffd23f'; dg.textAlign = 'center'; dg.textBaseline = 'middle';
  if (ui.hour === 0) {
    const s = 58 + Math.floor((ui.t + 0.4) * 2.5);
    dg.font = '800 62px Inter'; dg.fillText(`00:59:${String(Math.min(59, s)).padStart(2, '0')}`, 150, 120);
  } else {
    const sc = 1 + 0.25 * (ui.pop ?? 0);
    dg.save(); dg.translate(150, 130); dg.scale(sc, sc);
    dg.font = '800 40px Inter'; dg.fillText('HOUR', 0, -82);
    dg.font = '900 150px Inter'; dg.fillText(String(ui.hour), 0, 22);
    dg.restore();
  }
  melt(c, DIG, 0, 140, 300, 260, ui.melt ?? 0, { col: 3, drip: 0.75, seed: 3 });
  // a little progress ring and "no sleep" line
  c.fillStyle = 'rgba(255,255,255,0.14)'; c.beginPath(); c.roundRect(40, 500, 220, 54, 27); c.fill();
  c.fillStyle = '#fff'; c.font = '700 24px Inter'; c.fillText('sleep: 0 h', W / 2, 528);
}
