// Puts a shot state (shots.js) onto the 3D world: which place shows, the camera, your arms, the whale,
// breath and sweat; and reports where a few things land on screen (for labels).
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { buildHands } from './hands.js';
import { camQ } from './shots.js';
import { clamp, seg, hash } from './kit.js';

export function buildStage(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');
  const camera = new THREE.PerspectiveCamera(86, 1080 / 1920, 0.02, 120);
  camera.rotation.order = 'YXZ';
  const W = buildWorld(scene);
  const hands = buildHands(scene);
  const drops = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.0045, 1), new THREE.MeshLambertMaterial({ color: '#bfe6ff', emissive: '#4a90c0', emissiveIntensity: 0.6 })); m.scale.set(1, 1.6, 1); scene.add(m); return m; });

  function apply(S) {
    for (const [k, p] of Object.entries(W.P)) p.g.visible = S.place === k;
    scene.background.set({ bed: '#6c74d8', rain: '#0b0e22', snow: '#9cc4ef', beach: '#3c2a7a', airport: '#7fbfff' }[S.place]);
    const P = W.P[S.place];
    P.update(S.t);
    // camera
    const c = S.cam;
    camera.position.copy(c.pos); camera.quaternion.copy(camQ(c)); camera.fov = S.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    hands.pose(S);
    // whale
    const wh = W.whale;
    wh.g.visible = !!S.whale;
    if (S.whale) {
      wh.g.position.set(0.45, S.whale.y + S.whale.bounce, S.whale.z); wh.g.rotation.y = Math.PI / 2;   // lying across your back: head to your left, tail to your right
      wh.eyes.forEach((e) => { e.scale.y = S.whale.blink ? 0.15 : 1; });
      const pivY = S.whale.y + 0.25;
      wh.fins.forEach((pv, i) => { const s = i ? 1 : -1; const droop = Math.asin(clamp((pivY - 0.06) / 0.92, 0, 1)); pv.rotation.set(0, 0, -s * (0.15 + (droop - 0.15) * S.whale.finOpen)); });
      wh.tail.rotation.x = S.whale.tail;
    }
    // breath clouds (snow)
    if (P.puffs) P.puffs.forEach((m, i) => {
      m.visible = i === 0 && S.breath !== undefined && S.breath < 0.55;
      if (!m.visible) return;
      const x = S.breath / 0.55;
      const fwd = new THREE.Vector3(0, -0.35, -1).applyQuaternion(camera.quaternion);
      m.position.copy(camera.position).addScaledVector(fwd, 0.12 + 0.22 * x).add(new THREE.Vector3(-0.2 + 0.4 * 0, 0, 0)).sub(P.g.position);
      m.scale.setScalar(0.8 + 2.2 * x); m.material.opacity = 0.35 * Math.sin(Math.PI * Math.min(1, x * 1.2));
    });
    // sweat drips from your face to the floor
    drops.forEach((m, i) => {
      const cyc = 0.7, ph = ((S.t + hash(i) * cyc) % cyc) / cyc;
      m.visible = S.sweat > hash(i * 3) * 0.9 && ph < 0.95;
      const start = camera.position.clone().add(new THREE.Vector3((hash(i + 5) - 0.5) * 0.08, -0.1, -0.08 - hash(i + 2) * 0.05));
      m.position.set(start.x, start.y * (1 - ph * ph), start.z);
    });
    scene.updateMatrixWorld(true);
  }
  // where a point lands on the 1080 x 1920 frame
  function project(v) { const p = v.clone().project(camera); return { x: (p.x * 0.5 + 0.5) * 1080, y: (-p.y * 0.5 + 0.5) * 1920, z: p.z }; }
  const wristL = () => { const v = new THREE.Vector3(); hands.H.L.wrist.getWorldPosition(v); return project(v); };
  return { scene, camera, apply, W, hands, project, wristL };
}
