// The stage. It builds everything once, then poses it from a plain description (a "state"):
// where the camera is, how far the door is open, where the meal is, what is see-through,
// what the display says, where the waves have got to. Model sheets (sheets.js) and the
// video's shots both hand it states, so they share all of this code.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H, SPOT_GAP, spotAt } from './timeline.js';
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

// the wires that carry power from the transformer to the capacitor and the magnetron
const WIRES = [
  [[20, 8.8, 4.2], [23.2, 11, 0], [23.2, 10.5, -9], [21.4, 9.2, -11]],
  [[15, 8.8, 4.2], [12.2, 11.5, 2], [12.2, 14.4, 0.8], [16.1, 14.4, 0.8]],
  [[19.5, 8.8, 4.2], [19.5, 12, 2.5], [18.9, 14.4, 0.8]],
];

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
  const wave = buildRibbon(560, PAL.wave, 0.6, 0.62); scene.add(wave.mesh);
  const sparks = buildRibbon(12, PAL.yellow, 0.75, 0.7); scene.add(sparks.mesh);
  // hot and cold spots: flat see-through discs that hover just over the food and stay put while the plate turns
  const disc = () => new THREE.CylinderGeometry(1, 1, 0.1, 14);
  const hotSpots = buildSpecks(12, PAL.hot, 1, { emissive: 0.45, alpha: 0.6 }, disc()), coldSpots = buildSpecks(12, 0x8fd6ff, 1, { emissive: 0.3, alpha: 0.6 }, disc());
  scene.add(hotSpots.mesh, coldSpots.mesh);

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
   *   guideSee: 0..1 how see-through the tunnel's walls are
   *   magnetron: 0/1 glowing,   power: phase of the sparks on the wires (leave out for none),   shake: camera shake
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
    O.setGuideSee(st.guideSee ?? 0);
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

    // ---- the magnetron glows while it works, and sparks run along the wires that feed it ----
    const on = st.magnetron ?? 0;
    O.M.anode.uniforms.uHeat.value = on * (0.45 + 0.12 * Math.sin(t * 20));
    O.M.aerial.uniforms.uEmissive.value = on ? 0.8 : 0; O.M.aerial.uniforms.uColor.value.set(on ? PAL.wave : PAL.steel);
    sparks.mesh.visible = st.power !== undefined;
    if (st.power !== undefined) sparks.draw((u, i) => { const w = WIRES[i % WIRES.length], k = fract(st.power + Math.floor(i / WIRES.length) / 4); if (st.power + k < 1) return null; const f = k * (w.length - 1), j = Math.min(w.length - 2, Math.floor(f)); return [w[j][0] + (w[j + 1][0] - w[j][0]) * (f - j), w[j][1] + (w[j + 1][1] - w[j][1]) * (f - j), w[j][2] + (w[j + 1][2] - w[j][2]) * (f - j)]; });

    // ---- waves ----
    const wv = st.wave;
    wave.mesh.visible = !!wv;
    if (wv) wave.draw((u) => { const s = wv.from + (wv.to - wv.from) * u; return wv.to > wv.from ? wavePoint(s, wv.phase ?? 0, (wv.amp ?? 2.1) * (s < GUIDE_LEN + 3 ? 0.55 : 1)) : null; });
    // hot and cold spots: where waves bouncing round the box add up or cancel. About half a wave apart.
    const sp = st.spots ?? 0;
    hotSpots.mesh.visible = coldSpots.mesh.visible = sp > 0.01;
    if (sp > 0.01) {
      let nh = 0, nc = 0;
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        const x = i * SPOT_GAP, z = j * SPOT_GAP;
        if (Math.hypot(x, z) > 11) continue;
        const hot = spotAt(x, z) > 0, set = hot ? hotSpots : coldSpots;
        set.set(hot ? nh++ : nc++, tt.x + x, tt.y + 3.5 + (hot ? 0.06 : 0), tt.z + z, sp * (hot ? 2.5 + 0.2 * Math.sin(t * 8 + i + j) : 2.3));
      }
      for (; nh < 12; nh++) hotSpots.set(nh, 0, -999, 0, 0);
      for (; nc < 12; nc++) coldSpots.set(nc, 0, -999, 0, 0);
      hotSpots.done(); coldSpots.done();
    }

    // ---- close-up worlds ----
    micro.group.visible = !!st.micro; if (st.micro) micro.update({ t, ...st.micro });
    meshSet.group.visible = !!st.mesh; const big = st.mesh ? meshSet.update(st.mesh) : [0, 0, 0];
    K.group.visible = !(st.micro || st.mesh);

    // ---- camera ----
    const c = st.cam;
    camera.fov = c.fov ?? 40; camera.position.set(...c.pos); camera.up.set(0, 1, 0); camera.lookAt(...c.look);
    const shake = st.shake ?? 0;
    if (shake > 0.01) {
      const dist = Math.min(160, camera.position.distanceTo(v.set(...c.look)));
      camera.updateMatrixWorld();
      a.setFromMatrixColumn(camera.matrixWorld, 0); b.setFromMatrixColumn(camera.matrixWorld, 1);
      const sx = shake * 0.011 * dist * Math.sin(t * 173), sy = shake * 0.011 * dist * Math.cos(t * 131);
      camera.position.addScaledVector(a, sx).addScaledVector(b, sy);
      camera.lookAt(c.look[0] + a.x * sx + b.x * sy, c.look[1] + a.y * sx + b.y * sy, c.look[2] + a.z * sx + b.z * sy);
    }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();

    const P = (p) => project(p[0], p[1], p[2]);
    const anchors = {
      display: P([19, 26, 23.6]), door: P([-7, 15, 23.5]), handle: P([9.5, 15, 25]), panel: P([19, 14, 23.6]),
      magnetron: P([mag.x, 20.5, mag.z + 4]), aerial: P([mag.x, 27, mag.z]), transformer: P([MW.trans.x, 7, 14]), capacitor: P([20.5, 6, -11]),
      fan: P([MW.fan.x, MW.fan.y, MW.fan.z]), guide: P([6, guide.y1, mag.z]), port: P([PX, cav.y1, mag.z]),
      turntable: P([tt.x + 12, tt.y, tt.z + 6]), plateRim: P([tt.x + 9, tt.y + 0.5, tt.z - 10.5]), motor: P([tt.x, 1.7, tt.z]), lamp: P([11.5, 21, 11.5]), board: P([18, 20, 18.4]),
      meal: P([mealAt[0], mealAt[1] + 3, mealAt[2]]), cavity: P([tt.x, 16, cav.z0]),
      wallL: P([cav.x0, 20, 2]), hotSpot: P([tt.x - SPOT_GAP, tt.y + 3.6, tt.z - SPOT_GAP]), coldSpot: P([tt.x + SPOT_GAP, tt.y + 3.6, tt.z]),
      molecule: P([MICRO_AT[0], MICRO_AT[1] + 6, MICRO_AT[2] + 4]), plusEnd: P([MICRO_AT[0] + 4.6, MICRO_AT[1] + 3, MICRO_AT[2] + 8]), minusEnd: P([MICRO_AT[0], MICRO_AT[1] - 3.2, MICRO_AT[2] + 9]),
      arrow: P([MICRO_AT[0] + 11, MICRO_AT[1] - 6, MICRO_AT[2] - 20]),
      bigWave: P([MESH_AT[0] + big[0], MESH_AT[1] + big[1], MESH_AT[2] + big[2]]), hole: P([MESH_AT[0] - 15, MESH_AT[1] + 15, MESH_AT[2] + 0.6]), light: P([MESH_AT[0] + 3, MESH_AT[1] + 15, MESH_AT[2] - 50]),
    };
    return { t, xray, anchors, shake };
  }
  return { scene, camera, update, shell: O.shell };
}
