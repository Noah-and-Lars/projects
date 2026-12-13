// The director. Given a "state" (how far the machine is opened, how hot the plasma is,
// where the camera is) it poses everything and reports where things are on screen.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H, BEAT } from './timeline.js';
import { G } from './materials.js';
import { buildReactor } from './models.js';
import { buildPlant } from './plant.js';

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
  hall: { pos: [34, 8, 74], look: [-4, 2, 0], fov: 50, open: 0 },
  // one close-up per component
  section: { pos: [-8, 6, 30], look: [6.0, -0.8, 2.3], fov: 32, open: 1 },
  wall: { pos: [-2, 2.5, 18], look: [9.0, -1.2, 3.2], fov: 30, open: 1, on: 0 },
  exhaust: { pos: [-3, 1.5, 14], look: [6.4, -4.2, 2.4], fov: 26, open: 1, on: 0 },
  dmagnets: { pos: [-22, 9, 27], look: [-7, -0.5, 4], fov: 34, open: 1 },
  centre: { pos: [4, 17, 31], look: [0, 0.8, 0], fov: 32, open: 1 },
  rings: { pos: [22, 20, 30], look: [8, 1.5, 3], fov: 32, open: 1 },
  ports: { pos: [24, 3, 22], look: [11.5, -1.5, 4.5], fov: 34, open: 1 },
  flask: { pos: [-34, 14, 48], look: [-4, 1, 6], fov: 40, open: 0 },
  beam: { pos: [42, 5, 21], look: [20, -2.5, -1], fov: 44, open: 1, beam: 1 },
  microwaves: { pos: [-43, 4, 19], look: [-24, -2, -3], fov: 44, open: 1 },
  cold: { pos: [-3, 11, 3], look: [-27, -6, -17], fov: 44, open: 1, hideFlask: 1 },
  fuel: { pos: [8, 6, -1], look: [23, -6.5, -15.5], fov: 44, open: 1, hideFlask: 1 },
  boiler: { pos: [-32, 5, 44], look: [-15.5, -4.5, 26], fov: 40, open: 1 },
  turbine: { pos: [-9, 1, 48], look: [-4.5, -6.3, 27], fov: 38, open: 1 },
  generator: { pos: [25, 3, 47], look: [11, -5.5, 27], fov: 40, open: 1 },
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
      s.visible = off < 0.98 && !S.hideFlask; s.position.set(s.userData.dir[0] * off * 30, 0, s.userData.dir[1] * off * 30);
    }
    for (const c of R.cryoSecs) {
      const off = OPEN_FLASK.includes(c.userData.i) ? open : 0;
      c.visible = off < 0.98 && !S.hideFlask; c.position.set(c.userData.dir[0] * off * 34, 0, c.userData.dir[1] * off * 34);
    }
    R.lid.visible = open < 0.98; R.lid.position.y = open * 40;
    R.plasmaMat.uniforms.uHot.value = S.hot ?? 1;
    R.plasmaMat.uniforms.uOn.value = S.on ?? 1; R.legs.visible = (S.on ?? 1) > 0;
    for (const m of R.M.wall) m.uniforms.uHeat.value = S.heat ?? 0.25;
    P.beam.visible = !!S.beam;
    P.hotFlow.update(t * 0.2, 1); P.steamFlow.update(t * 0.3, 1); P.wireFlow.update(t * 0.4, 1); P.coldFlow.update(t * 0.2, 1); P.fuelFlow.update(t * 0.2, 1);
    P.shaft.rotation.x = t * 9; P.rotor.rotation.x = t * 9;

    camera.fov = S.fov; camera.position.set(...S.pos); camera.up.set(0, 1, 0); camera.lookAt(new THREE.Vector3(...S.look));
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    return { t, xray: 0, anchors: {}, shake: 0, hud: !!S.hud };
  }
  return { scene, camera, update, shell };
}
