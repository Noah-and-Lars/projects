// Puts a shot state (shots.js) onto the 3D world: the lamp, the marks on the wall, the tins, the door and the
// light behind it, the researcher, the camera, your hands and the chalk.
import * as THREE from 'three';
import { buildFlat } from './flat.js';
import { buildHands } from './hands.js';
import { M } from './geo.js';
import { camQ } from './shots.js';

export function buildStage(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');
  const camera = new THREE.PerspectiveCamera(74, 1080 / 1920, 0.02, 40);
  camera.rotation.order = 'YXZ';
  const F = buildFlat(scene);
  const hands = buildHands(scene);
  const bulbOn = M('#ffe2b0', { emissive: new THREE.Color('#ffc070'), emissiveIntensity: 1 }), bulbOff = M('#6a6258');

  function apply(S) {
    const L = S.lamp ?? 1, D = S.doorLight ?? 0;
    F.lamp.spot.intensity = 1.7 * L * Math.PI;
    F.lamp.glow.intensity = 0.35 * L * Math.PI;
    F.lamp.bulb.material = L > 0.5 ? bulbOn : bulbOff;
    F.hemi.intensity = 0.18 * L + 0.6 * D;
    F.door.sun.intensity = 40 * D * Math.PI;
    F.door.hinge.rotation.y = 1.45 * (S.doorOpen ?? 0);
    F.door.wheel.rotation.x = S.wheel ?? 0;
    F.door.glare.visible = (S.doorOpen ?? 0) > 0.002;
    F.man.visible = !!S.man;
    if (S.man) F.man.position.x = S.man.x;
    F.slab.set(S.marks ?? 0, S.markPart ?? 0);
    F.tins.forEach((tn, i) => { tn.visible = i < (S.tins ?? 0); });
    const cam = S.cam;
    camera.position.copy(cam.pos); camera.quaternion.copy(camQ(cam)); camera.fov = S.fov ?? 74; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    hands.pose(S);
  }
  return { scene, camera, apply, F, hands };
}
