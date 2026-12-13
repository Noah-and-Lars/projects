// The stage. It builds everything once, then poses it from a plain description (a "state"):
// where the camera is, how far the door is open, where the meal is, what is see-through,
// what the display says, where the waves have got to. Model sheets (sheets.js) and the
// video's shots both hand it states, so they share all of this code.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H } from './timeline.js';
import { G, PAL } from './materials.js';
import { TAU, buildSpecks } from './geo.js';
import { buildMicrowave, MW } from './microwave.js';
import { buildKitchen } from './kitchen.js';
import { buildMeal, buildArm } from './food.js';
import { buildMicro, buildMeshSet, buildRibbon, buildSteam, MICRO_AT, MESH_AT } from './micro.js';

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const fract = (x) => ((x % 1) + 1) % 1;
export const WAVELENGTH = 12.2;      // cm: the real length of one wave, drawn to scale

// The path a wave takes: up from the aerial, along the tunnel, down through the roof, then bouncing round the box.
const { cav, tt, mag, guide, port } = MW;
const PX = (port.x0 + port.x1) / 2;
export const WAVE_PATH = [
  [mag.x, 27.2, mag.z], [PX, 27.2, mag.z], [PX, 24.2, mag.z],
  [cav.x0 + 0.6, 18.5, 0], [cav.x1 - 0.6, 14.5, 2], [cav.x0 + 0.6, 10.5, 3], [tt.x + 1, 8, tt.z],
].map((p) => new THREE.Vector3(...p));
const SEG_LEN = WAVE_PATH.slice(1).map((p, i) => p.distanceTo(WAVE_PATH[i]));
export const WAVE_LEN = SEG_LEN.reduce((a, b) => a + b, 0);
export const GUIDE_LEN = SEG_LEN[0] + SEG_LEN[1];

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, LOW_W / LOW_H, 2, 2500);
  const K = buildKitchen(); scene.add(K.group);
  const O = buildMicrowave(); scene.add(O.root);
  const meal = buildMeal(); scene.add(meal.group);
  const arm = buildArm(); scene.add(arm.group);
  const micro = buildMicro(); scene.add(micro.group);
  const meshSet = buildMeshSet(); scene.add(meshSet.group);
  const steam = buildSteam(); scene.add(steam.mesh);
  const wave = buildRibbon(520, PAL.wave, 0.7, 0.75); scene.add(wave.mesh);
  const NS = 30, spots = buildSpecks(NS, PAL.hot, 1, { emissive: 0.8, alpha: 0.8 }, new THREE.SphereGeometry(1, 10, 7)); scene.add(spots.mesh);

  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), side = new THREE.Vector3(), front = new THREE.Vector3(0, 0, 1);
  const project = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };

  /** A point s centimetres along the wave's path, pushed sideways by the wave's own wiggle. */
  function wavePoint(s, phase, amp) {
    let i = 0, d = s;
    while (i < SEG_LEN.length - 1 && d > SEG_LEN[i]) { d -= SEG_LEN[i]; i++; }
    a.copy(WAVE_PATH[i]); b.copy(WAVE_PATH[i + 1]);
    const dir = b.clone().sub(a).normalize();
    side.crossVectors(dir, front).normalize();                       // the wiggle stays in the plane that faces the door, so it shows from the front
    const w = amp * Math.sin(TAU * (s / WAVELENGTH - phase));
    return [a.x + dir.x * d + side.x * w, a.y + dir.y * d + side.y * w, a.z + dir.z * d + side.z * w];
  }

  /**
   * st = {
   *   cam: { pos, look, fov },      t: seconds (for steam, jostling)
   *   door: 0 shut .. 1 open,        spin: turntable angle,   fan: fan angle,   lamp: 0/1,   display: '12:00'
   *   plateLift: cm the glass plate is lifted (to show what is under it)
   *   ghost: ['case', 'panel', 'board', 'cavOut', 'cavFloor', 'guide', 'door'] parts drawn see-through,   xray: 0..1 how see-through
   *   meal: { on: 'plate' | 'free', pos, ry, frost, heat, steam } or null
   *   arm: { pos, ry } or null
   *   wave: { from, to, phase, amp }   centimetres along WAVE_PATH
   *   spots: 0..1 hot and cold spots in the box
   *   micro: { phase, heat, on },   mesh: { phase }
   * }
   */
  function update(st) {
    const t = st.t ?? 0;
    G.uTime.value = t;
    // ---- the oven ----
    O.door.rotation.y = -(st.door ?? 0) * 1.95;
    O.turntable.rotation.y = st.spin ?? 0;
    O.glass.position.y = st.plateLift ?? 0;
    O.fanBlades.rotation.z = st.fan ?? 0;
    O.setLamp(st.lamp ?? 0);
    O.setDisplay(st.display ?? '12:00');
    const ghost = st.ghost ?? [];
    for (const name of Object.keys(O.parts)) O.setGhost(name, ghost.includes(name));
    const xray = ghost.length ? (st.xray ?? 1) : 0;

    // ---- the meal and the arm ----
    const m = st.meal;
    meal.group.visible = !!m;
    let mealAt = [0, -999, 0];
    if (m) {
      const spin = st.spin ?? 0;
      if ((m.on ?? 'plate') === 'plate') { const o = m.pos ?? [0, 0, 0]; mealAt = [tt.x + o[0] * Math.cos(spin) + o[2] * Math.sin(spin), tt.y + 0.02, tt.z - o[0] * Math.sin(spin) + o[2] * Math.cos(spin)]; meal.group.rotation.y = spin + (m.ry ?? 0); }
      else { mealAt = m.pos; meal.group.rotation.y = m.ry ?? 0; }
      meal.group.position.set(...mealAt);
      meal.set(m.frost ?? 1, m.heat ?? 0);
    }
    steam.update([mealAt[0], mealAt[1] + 3, mealAt[2]], m ? (m.steam ?? 0) : 0, t);
    arm.group.visible = !!st.arm;
    if (st.arm) { arm.group.position.set(...st.arm.pos); arm.group.rotation.set(st.arm.rx ?? 0, st.arm.ry ?? 0, 0, 'YXZ'); }

    // ---- waves ----
    const wv = st.wave;
    wave.mesh.visible = !!wv;
    if (wv) wave.draw((u) => { const s = wv.from + (wv.to - wv.from) * u; return wv.to > wv.from ? wavePoint(s, wv.phase ?? 0, (wv.amp ?? 2.1) * (s < GUIDE_LEN + 3 ? 0.55 : 1)) : null; });
    // hot spots: where waves bouncing round the box add up. They sit about half a wave apart.
    const sp = st.spots ?? 0;
    spots.mesh.visible = sp > 0.01;
    if (sp > 0.01) {
      let n = 0; const h = WAVELENGTH / 2;
      for (let i = 0; i < 6 && n < NS; i++) for (let j = 0; j < 6 && n < NS; j++) {
        if ((i + j) % 2) continue;
        spots.set(n++, cav.x0 + 1.2 + i * h, 9.2, cav.z0 + 2.4 + j * h, sp * (1.5 + 0.25 * Math.sin(t * 9 + i * 2 + j)));
      }
      for (; n < NS; n++) spots.set(n, 0, -999, 0, 0);
      spots.done();
    }

    // ---- close-up worlds ----
    micro.group.visible = !!st.micro; if (st.micro) micro.update({ t, ...st.micro });
    meshSet.group.visible = !!st.mesh; if (st.mesh) meshSet.update(st.mesh);
    K.group.visible = !(st.micro || st.mesh);

    // ---- camera ----
    const c = st.cam;
    camera.fov = c.fov ?? 40; camera.position.set(...c.pos); camera.up.set(0, 1, 0); camera.lookAt(...c.look);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();

    const P = (p) => project(p[0], p[1], p[2]);
    const anchors = {
      display: P([19, 26, 23.6]), door: P([-7, 15, 23.5]), handle: P([9.5, 15, 25]), panel: P([19, 14, 23.6]),
      magnetron: P([mag.x, 20.5, mag.z + 4]), aerial: P([mag.x, 27, mag.z]), transformer: P([MW.trans.x, 7, 14]), capacitor: P([20.5, 6, -11]),
      fan: P([MW.fan.x, MW.fan.y, MW.fan.z]), guide: P([6, guide.y1, mag.z]), port: P([PX, cav.y1, mag.z]),
      turntable: P([tt.x + 12, tt.y, tt.z + 6]), motor: P([tt.x, 1.7, tt.z]), lamp: P([11.5, 21, 11.5]), board: P([18, 20, 18.4]),
      meal: P([mealAt[0], mealAt[1] + 3, mealAt[2]]), cavity: P([tt.x, 16, cav.z0]),
      molecule: P([MICRO_AT[0], MICRO_AT[1], MICRO_AT[2] + 4]), screen: P([MESH_AT[0], MESH_AT[1] + 21, MESH_AT[2]]),
    };
    return { t, xray, anchors };
  }
  return { scene, camera, update, shell: O.shell };
}
