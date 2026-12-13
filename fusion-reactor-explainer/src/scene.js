// The director. Given a "state" (how far the machine is opened, how hot the plasma is,
// where the camera is) it poses everything and reports where things are on screen.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H, BEAT } from './timeline.js';
import { G } from './materials.js';
import { buildReactor, buildPlant, NS } from './models.js';

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const fract = (x) => ((x % 1) + 1) % 1;

// Which slices come off when the machine is opened (the ones facing the camera).
const OPEN_MACHINE = [1, 2, 3, 4, 5, 6, 7];
const OPEN_FLASK = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export const VIEWS = {
  hook: { pos: [5, 30, 50], look: [0, 3.5, 0], fov: 40, open: 1, hud: true },
  whole: { pos: [-10, 24, 70], look: [0, 0, 6], fov: 44, open: 0 },
  cutaway: { pos: [5, 30, 50], look: [0, -1.5, 0], fov: 40, open: 1 },
  plant: { pos: [10, 66, 82], look: [0, -6, 6], fov: 44, open: 1 },
  section: { pos: [-13, 7, 36], look: [5.6, -0.8, 2.3], fov: 32, open: 1 },
  magnets: { pos: [-20, 17, 30], look: [-1, -0.5, 1], fov: 34, open: 1 },
  heating: { pos: [40, 14, 34], look: [11, -1.5, 5], fov: 40, open: 1, beam: 1 },
  cold: { pos: [-36, 6, -40], look: [-22, -5.5, -13], fov: 42, open: 1 },
  power: { pos: [6, 8, 58], look: [1, -5.5, 27], fov: 44, open: 1 },
};

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, LOW_W / LOW_H, 0.5, 900);
  const R = buildReactor(); scene.add(R.root);
  const P = buildPlant(); scene.add(P.group);
  const shell = new THREE.Group(); scene.add(shell);
  const v = new THREE.Vector3();
  const project = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };

  function update(t, S = VIEWS.hook) {
    const open = S.open ?? 1;
    G.uTime.value = t;
    G.uBeat.value = Math.exp(-5 * fract(t / BEAT));
    // slices fly outwards as the machine opens
    for (const s of R.sectors) {
      const off = OPEN_MACHINE.includes(s.userData.i) ? open : 0;
      s.visible = off < 0.98; s.position.set(s.userData.dir[0] * off * 30, 0, s.userData.dir[1] * off * 30);
    }
    for (const c of R.cryoSecs) {
      const off = OPEN_FLASK.includes(c.userData.i) ? open : 0;
      c.visible = off < 0.98; c.position.set(c.userData.dir[0] * off * 34, 0, c.userData.dir[1] * off * 34);
    }
    R.lid.visible = open < 0.98; R.lid.position.y = open * 40;
    R.plasmaMat.uniforms.uHot.value = S.hot ?? 1;
    R.plasmaMat.uniforms.uOn.value = S.on ?? 1;
    for (const m of R.M.wall) m.uniforms.uHeat.value = S.heat ?? 0.25;
    P.beam.visible = !!S.beam;
    P.hotFlow.update(t * 0.2, 1); P.steamFlow.update(t * 0.3, 1); P.wireFlow.update(t * 0.4, 1); P.coldFlow.update(t * 0.2, 1); P.fuelFlow.update(t * 0.2, 1);
    P.shaft.rotation.x = t * 9;

    camera.fov = S.fov; camera.position.set(...S.pos); camera.up.set(0, 1, 0); camera.lookAt(new THREE.Vector3(...S.look));
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    return { t, xray: 0, anchors: {}, shake: 0, hud: !!S.hud };
  }
  return { scene, camera, update, shell };
}
