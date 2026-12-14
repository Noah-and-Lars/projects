// Puts a shot state (shots.js) onto the 3D world: which room shows, its lights, the moving parts of the
// rooms, the camera, your hands and what they hold, and your reflection in the bathroom mirror.
import * as THREE from 'three';
import { buildFlat, mugMesh, ROOM_AT, SELF_LAYER } from './flat.js';
import { buildHands } from './hands.js';
import { M } from './geo.js';
import { clamp, lerp } from './kit.js';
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
      F.bed.lamp.bulb.material = M(Lb.lamp > 0 ? '#fff1c2' : '#cfc6b0', Lb.lamp > 0 ? { emissive: new THREE.Color('#fff1c2') } : {});
    }
    hands.P.phone.light.intensity = (S.light.phone ?? 0) * Math.PI;
    if (Lk) { const L = F.kit.L; L.hemi.intensity = Lk.hemi; L.sun.intensity = Lk.sun * Math.PI; L.fill.intensity = Lk.fill * Math.PI; L.fridge.intensity = Lk.fridge * Math.PI; }
    if (La) { const L = F.bath.L; L.hemi.intensity = La.hemi; L.bar.intensity = La.bar * Math.PI; L.top.intensity = La.top * Math.PI; }
    // lamp joints
    const lp = S.lampPose, lamp = F.bed.lamp;
    if (lp) {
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
    } else { lamp.rest(); lamp.head.quaternion.identity(); }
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

// the phone screen: a ringing alarm with Snooze / Stop, then just the time
function drawPhone(c, ui) {
  const W = 300, H = 620;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a2f5a'); g.addColorStop(1, '#5a3d6b');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '600 22px Inter'; c.globalAlpha = 0.85; c.fillText(ui.ring ? 'Alarm' : 'Tuesday', W / 2, 92); c.globalAlpha = 1;
  c.font = '800 104px Inter'; c.fillText('3:00', W / 2, 175);
  c.font = '700 30px Inter'; c.fillText('AM', W / 2, 245);
  if (ui.ring) {
    // a bell that shakes, with sound waves
    c.save(); c.translate(W / 2, 345); c.rotate(0.35 * Math.sin(ui.t * 40));
    c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(-30, 22); c.quadraticCurveTo(-30, -34, 0, -36); c.quadraticCurveTo(30, -34, 30, 22); c.closePath(); c.fill();
    c.fillRect(-36, 18, 72, 10); c.beginPath(); c.arc(0, 34, 8, 0, Math.PI * 2); c.fill(); c.restore();
    c.strokeStyle = '#ffd23f'; c.lineWidth = 5; c.lineCap = 'round';
    for (const s of [-1, 1]) for (let i = 1; i <= 2; i++) { c.beginPath(); c.arc(W / 2, 340, 36 + i * 16, s > 0 ? -0.5 : Math.PI - 0.5, s > 0 ? 0.5 : Math.PI + 0.5); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.roundRect(30, 450, 240, 56, 28); c.fill();
    c.fillStyle = '#fff'; c.font = '700 26px Inter'; c.fillText('Snooze', W / 2, 479);
  }
  const press = ui.stopPress ?? 0;
  c.fillStyle = ui.ring || press > 0 ? (press > 0 ? '#ff8a6b' : '#ff6b4f') : 'rgba(255,255,255,0.12)';
  c.beginPath(); c.roundRect(30, 525, 240, 60, 30); c.fill();
  c.fillStyle = '#fff'; c.font = '800 28px Inter'; c.fillText(ui.ring || press > 0 ? 'Stop' : 'Alarm off', W / 2, 556);
}
