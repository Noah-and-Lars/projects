// The missile (an AIM-120 type: radar seeker, guidance, warhead, rocket motor, steering fins)
// and the unmanned target drone it is fired at.
// Missile space: x = forwards, nose tip at x = +1.825 m, tail at x = -1.825 m. Real size:
// 3.65 m long and 18 cm across. For the close-up shots the whole group is simply scaled up.
import * as THREE from 'three';
import { PAL, partMaterial, flameMaterial } from './materials.js';
import { TAU, DEG, loft, ring, prism, merge, tf, boxG, cylG, mesh, hinged } from './geo.js';

export const ML = 3.65, MR = 0.089;
// where each section starts and ends along the body (x, metres)
export const SECTIONS = { radome: [1.825, 1.35], guidance: [1.35, 0.75], warhead: [0.75, 0.35], motor: [0.35, -1.45], control: [-1.45, -1.825] };

// a half tube: side = +1 (z > 0, the side facing the camera) or -1
function halfSkin(stations, side) {
  const secs = stations.map(([x, r]) => ({ x, pts: Array.from({ length: 7 }, (_, i) => { const a = -Math.PI / 2 + (i / 6) * Math.PI; return [side * Math.cos(a) * r, Math.sin(a) * r]; }) }));
  return loft(secs, { caps: false, skip: (k, i) => i === 6 });
}
// a fin: a clipped triangle standing on the body. root: [x0, x1], tip: [x0, x1], span
function finG(root, tip, span, thick = 0.012) {
  const g = prism([[root[0], 0], [tip[0], span], [tip[1], span], [root[1], 0]], -thick, thick);
  g.rotateX(-Math.PI / 2);        // now it stands up along +y
  return g;
}

/** detail: false = the plain ones resting in the bay; true = the one we follow, with its insides. */
export function buildMissile(detail = false) {
  const group = new THREE.Group();
  const M = {};
  const skinStations = [[1.825, 0.004], [1.74, 0.035], [1.62, 0.062], [1.48, 0.081], [1.35, MR], [-1.74, MR], [-1.825, 0.07]];
  const white = partMaterial(PAL.missile, { side: THREE.DoubleSide }), grey = partMaterial(PAL.missileGrey, { side: THREE.DoubleSide });
  const body = (side, m0, m1) => {
    const g = new THREE.Group();
    g.add(mesh(halfSkin(skinStations.slice(0, 5), side), 0, { mat: m1 }));           // radome
    g.add(mesh(halfSkin(skinStations.slice(4), side), 0, { mat: m0 }));
    // colour bands: yellow by the warhead, brown by the motor (as on the real thing)
    g.add(mesh(halfSkin([[0.72, MR + 0.004], [0.66, MR + 0.004]], side), PAL.band, { side: THREE.DoubleSide }));
    g.add(mesh(halfSkin([[0.30, MR + 0.004], [0.24, MR + 0.004]], side), PAL.bandBrown, { side: THREE.DoubleSide }));
    return g;
  };
  const far = body(-1, white, grey); group.add(far);
  const nearSkin = body(1, partMaterial(PAL.missile, { side: THREE.DoubleSide }), partMaterial(PAL.missileGrey, { side: THREE.DoubleSide }));
  group.add(nearSkin);

  // four fixed wings in the middle and four steering fins at the tail, set as an X
  const finMat = partMaterial(PAL.missileGrey), wingMat = partMaterial(PAL.missileGrey);
  const fins = [];
  for (let i = 0; i < 4; i++) {
    const a = (45 + i * 90) * DEG;
    const w = new THREE.Group(); w.rotation.x = a; group.add(w);
    const wg = finG([0.10, -0.42], [-0.22, -0.42], 0.20); wg.translate(0, MR - 0.01, 0);
    w.add(new THREE.Mesh(wg, wingMat));
    const f = new THREE.Group(); f.rotation.x = a; group.add(f);
    const fg = finG([-1.46, -1.79], [-1.66, -1.79], 0.22); fg.translate(0, MR - 0.01, 0);
    fins.push(hinged(f, fg, [-1.64, MR, 0], [-1.64, MR + 0.2, 0], finMat));
  }

  // the rocket plume and a glow in the nozzle
  const plumeMat = flameMaterial(0xffb45a, 7);
  const cone = new THREE.CylinderGeometry(1, 0.12, 1, 10, 6, true); cone.rotateZ(-Math.PI / 2); cone.translate(-0.5, 0, 0);
  const plume = new THREE.Mesh(cone, plumeMat); plume.position.x = -1.80; plume.frustumCulled = false; group.add(plume);
  const nozzleGlow = mesh(cylG(0.06, 0.06, 0.02, { x: -1.83 }, 8), PAL.yellow, { emissive: 0.95 }); group.add(nozzleGlow);

  if (detail) {
    const inside = new THREE.Group(); group.add(inside);
    // --- seeker: a flat round radar dish on a gimbal, inside the nose cone ---
    const gimbal = new THREE.Group(); gimbal.position.set(1.46, 0, 0); inside.add(gimbal);
    gimbal.add(mesh(merge([cylG(0.066, 0.066, 0.014, { x: 0.03 }, 12), cylG(0.02, 0.03, 0.05, { x: 0 }, 8)]), PAL.copper));
    gimbal.add(mesh(merge([boxG(0.012, 0.11, 0.012, { x: 0.04 }), boxG(0.012, 0.012, 0.11, { x: 0.04 })]), PAL.chip));
    inside.add(mesh(merge([cylG(0.075, 0.075, 0.02, { x: 1.40 }, 12), boxG(0.03, 0.16, 0.02, { x: 1.42 })]), PAL.steelDark));      // the gimbal's frame
    // --- guidance: radio transmitter, a stack of circuit boards, the gyro box, a battery ---
    inside.add(mesh(cylG(0.07, 0.07, 0.10, { x: 1.30 }, 10), PAL.steel));
    const boards = [], chips = [];
    for (let i = 0; i < 5; i++) { boards.push(boxG(0.012, 0.15, 0.15, { x: 1.19 - i * 0.045 })); chips.push(boxG(0.014, 0.05, 0.05, { x: 1.196 - i * 0.045, y: 0.03 * (i % 2 ? 1 : -1), z: 0.03 }), boxG(0.014, 0.03, 0.06, { x: 1.196 - i * 0.045, y: -0.03 * (i % 2 ? 1 : -1), z: -0.02 })); }
    inside.add(mesh(merge(boards), PAL.board)); inside.add(mesh(merge(chips), PAL.chip));
    inside.add(mesh(boxG(0.11, 0.11, 0.11, { x: 0.90 }), PAL.comp));                                                     // gyros
    inside.add(mesh(cylG(0.05, 0.05, 0.09, { x: 0.80 }, 8), PAL.pipe));                                                  // battery
    // --- warhead: shown only as a plain block ---
    M.warhead = partMaterial(0x4a4f45);
    inside.add(mesh(cylG(0.078, 0.078, 0.36, { x: 0.55 }, 12), 0, { mat: M.warhead }));
    // --- rocket motor: a long tube of solid fuel with a hollow middle that burns from the inside out ---
    // (drawn sliced down the middle: grey fuel above and below, the burning channel between)
    const halfTube = new THREE.CylinderGeometry(0.08, 0.08, 1.70, 12, 1, false, Math.PI / 2, Math.PI); halfTube.rotateZ(-Math.PI / 2); halfTube.translate(-0.52, 0, 0);
    inside.add(mesh(merge([halfTube, boxG(1.70, 0.16, 0.006, { x: -0.52, z: -0.003 })]), PAL.grain));
    M.bore = partMaterial(PAL.hot, { emissive: 0 });
    inside.add(mesh(boxG(1.66, 0.05, 0.008, { x: -0.52, z: 0.004 }), 0, { mat: M.bore }));
    inside.add(mesh(cylG(0.03, 0.07, 0.12, { x: -1.76 }, 10), PAL.nozzle));                                                // the nozzle
    // --- control: four little motors that turn the fins ---
    const acts = [], shafts = [];
    for (let i = 0; i < 4; i++) { const a = (45 + i * 90) * DEG, y = Math.cos(a) * 0.045, z = Math.sin(a) * 0.045; acts.push(boxG(0.14, 0.045, 0.045, { x: -1.60, y, z })); shafts.push(boxG(0.03, 0.03, 0.03, { x: -1.64, y: y * 1.7, z: z * 1.7 })); }
    inside.add(mesh(merge(acts), PAL.steelDark)); inside.add(mesh(merge(shafts), PAL.copper));
    inside.add(mesh(cylG(0.082, 0.082, 0.02, { x: -1.47 }, 12), PAL.steel));
    // bulkheads between the sections, so the cut-away reads as four separate parts
    inside.add(mesh(merge([0.75, 0.35].map((x) => cylG(0.084, 0.084, 0.015, { x }, 12))), PAL.steel));
    Object.assign(M, { gimbal, inside });
  }
  const api = {
    group, nearSkin, fins, plume, plumeMat, nozzleGlow, M,
    /** power 0..1, length in body lengths */
    burn(power, length = 2.2, width = 0.16) { plume.visible = power > 0.01; plumeMat.uniforms.uPower.value = power; plume.scale.set(ML * length, width, width); nozzleGlow.visible = power > 0.01; if (M.bore) M.bore.uniforms.uEmissive.value = power > 0.01 ? 0.9 : 0; if (M.bore) M.bore.uniforms.uColor.value.set(power > 0.01 ? 0xffc65a : 0x2a2c34); },
    /** pitch and yaw commands in radians: the four fins twist together */
    steer(pitch, yaw) { fins.forEach((f, i) => f.userData.turn((i === 0 || i === 3 ? 1 : -1) * yaw * 0.7 + (i < 2 ? 1 : -1) * pitch * 0.7)); },
  };
  api.burn(0);
  return api;
}

/** An unmanned target drone: small, orange so it is easy to see, a jet pod under the belly. No cockpit. */
export function buildDrone() {
  const group = new THREE.Group();
  const orange = partMaterial(PAL.drone), dark = partMaterial(PAL.droneDark);
  const st = [[3.0, 0.02], [2.6, 0.16], [1.9, 0.27], [0.4, 0.30], [-1.6, 0.28], [-2.6, 0.17], [-3.0, 0.10]];
  group.add(mesh(loft(st.map(([x, r]) => ({ x, pts: ring(0, 0, r, r, 10) }))), 0, { mat: orange }));
  group.add(mesh(loft([[1.2, 0.02], [0.9, 0.17], [-1.2, 0.19], [-1.7, 0.12]].map(([x, r]) => ({ x, pts: ring(0, -0.36, r, r, 8) }))), PAL.steelDark));   // engine pod
  group.add(mesh(cylG(0.12, 0.12, 0.04, { x: 1.0, y: -0.36 }, 8), PAL.nozzleIn));
  group.add(mesh(cylG(0.1, 0.1, 0.04, { x: -1.72, y: -0.36 }, 8), PAL.hot, { emissive: 0.8 }));
  // swept wings and a V tail
  const wing = (s) => prism([[0.6, 0.25 * s], [-0.5, 1.9 * s], [-1.0, 1.9 * s], [-0.7, 0.25 * s]], -0.03, 0.03);
  group.add(mesh(merge([wing(1), wing(-1)]), 0, { mat: dark }));
  for (const s of [1, -1]) {
    const f = prism([[-1.9, 0], [-2.7, 0.95], [-3.05, 0.95], [-2.9, 0]], -0.025, 0.025); f.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(f, dark); m.rotation.x = s * 38 * DEG; m.position.set(0, 0.2, s * 0.12); group.add(m);
  }
  group.add(mesh(merge([cylG(0.305, 0.305, 0.25, { x: 0.9 }, 10), cylG(0.285, 0.285, 0.2, { x: -1.5 }, 10)]), PAL.white));        // white bands
  group.add(mesh(loft([[3.0, 0.02], [2.6, 0.165], [2.3, 0.22]].map(([x, r]) => ({ x, pts: ring(0, 0, r, r, 10) }))), PAL.ink));      // dark nose cap
  return { group };
}
