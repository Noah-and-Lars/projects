// The cockpit, seen from over the pilot's right shoulder: seat, pilot, side-stick on the right,
// throttle on the left, the instrument panel with its screens, and the head-up display (HUD) glass.
// Built in metres (x = forwards) and scaled up for the camera. The HUD's green symbols and the
// pictures on the screens are drawn by screens.js; this file only builds the hardware.
import * as THREE from 'three';
import { PAL, partMaterial, screenMaterial } from './materials.js';
import { DEG, loft, prism, merge, boxG, cylG, mesh, lerp } from './geo.js';
import { drawScreens } from './screens.js';

export const COCKPIT_SCALE = 6;
// corners of the HUD glass in cockpit space (the 2D HUD symbols are pinned to these)
export const HUD_GLASS = { x: 0.86, y0: 1.02, y1: 1.27, z: 0.115 };

export function buildCockpit() {
  const group = new THREE.Group(); group.scale.setScalar(COCKPIT_SCALE); group.rotation.order = 'YZX';
  const add = (g, color, opts, parent = group) => { const o = mesh(g, color, opts); parent.add(o); return o; };

  // ---- the tub: floor, side consoles, sills, and the nose stretching away in front ----
  add(merge([boxG(1.9, 0.06, 0.9, { x: 0.15, y: 0.2 }), boxG(1.9, 0.38, 0.2, { x: 0.15, y: 0.42, z: 0.36 }), boxG(1.9, 0.38, 0.2, { x: 0.15, y: 0.42, z: -0.36 })]), PAL.tub);
  add(merge([boxG(2.6, 0.1, 0.1, { x: 0.5, y: 0.66, z: 0.47 }), boxG(2.6, 0.1, 0.1, { x: 0.5, y: 0.66, z: -0.47 })]), PAL.jetDark);            // canopy sills
  add(loft([[1.0, 0.52, 0.72, 0.4], [1.7, 0.5, 0.66, 0.3], [3.2, 0.32, 0.42, 0.1], [4.9, 0.03, 0.1, 0.0]].map(([x, w, yt, yb]) => ({ x, pts: [[w * 0.55, yt], [w, yt - 0.14], [w * 0.5, yb - 0.3], [-w * 0.5, yb - 0.3], [-w, yt - 0.14], [-w * 0.55, yt]] }))), PAL.jet);   // the nose ahead
  // switch panels on the consoles: rows of little knobs
  const knobs = [];
  for (let i = 0; i < 9; i++) for (const s of [1, -1]) { if (s > 0 && i > 2 && i < 6) continue; knobs.push(boxG(0.05, 0.03, 0.05, { x: -0.25 + i * 0.11, y: 0.625, z: s * (0.33 + (i % 2) * 0.06) })); }
  add(merge(knobs), PAL.steel);

  // ---- seat and pilot ----
  add(merge([boxG(0.12, 0.8, 0.5, { x: -0.42, y: 0.62 }), boxG(0.5, 0.1, 0.48, { x: -0.15, y: 0.3 }), boxG(0.1, 0.2, 0.22, { x: -0.43, y: 1.08 })]), PAL.seat);
  const suit = partMaterial(PAL.suit);
  add(merge([boxG(0.26, 0.5, 0.42, { x: -0.25, y: 0.62 }), boxG(0.3, 0.12, 0.5, { x: -0.24, y: 0.86 }), boxG(0.45, 0.16, 0.18, { x: 0.0, y: 0.4, z: 0.12 }), boxG(0.45, 0.16, 0.18, { x: 0.0, y: 0.4, z: -0.12 })]), 0, { mat: suit });
  add(merge([boxG(0.2, 0.3, 0.3, { x: -0.2, y: 0.7 }), boxG(0.04, 0.5, 0.05, { x: -0.11, y: 0.66, z: 0.13 }), boxG(0.04, 0.5, 0.05, { x: -0.11, y: 0.66, z: -0.13 })]), 0x2f3a30);       // harness and survival vest
  const head = new THREE.Group(); head.position.set(-0.2, 1.08, 0); group.add(head);
  add(merge([new THREE.IcosahedronGeometry(0.135, 1), boxG(0.1, 0.06, 0.29, { x: 0, y: 0.02 })]), PAL.helmet, {}, head);
  add(boxG(0.07, 0.1, 0.22, { x: 0.105, y: 0.0 }), PAL.visor, {}, head);
  add(merge([boxG(0.09, 0.09, 0.1, { x: 0.12, y: -0.09 }), boxG(0.05, 0.2, 0.05, { x: 0.1, y: -0.2, z: 0.04 })]), PAL.chip, {}, head);     // oxygen mask and hose

  // ---- side-stick (right) and throttle (left) ----
  const stickBase = [0.26, 0.64, 0.36];
  add(merge([boxG(0.16, 0.05, 0.16, { x: stickBase[0], y: 0.635, z: stickBase[2] }), cylG(0.05, 0.065, 0.04, { x: stickBase[0], y: 0.67, z: stickBase[2] }, 8, 'y')]), PAL.steelDark);
  const stick = new THREE.Group(); stick.position.set(stickBase[0], 0.68, stickBase[2]); group.add(stick);
  add(merge([cylG(0.022, 0.026, 0.1, { y: 0.05 }, 6, 'y'), boxG(0.055, 0.14, 0.055, { y: 0.15 }), boxG(0.07, 0.04, 0.06, { x: 0.012, y: 0.235 })]), PAL.chip, {}, stick);
  add(merge([boxG(0.025, 0.025, 0.025, { x: 0.03, y: 0.265, z: -0.012 }), boxG(0.02, 0.02, 0.02, { x: -0.01, y: 0.262, z: 0.015 })]), PAL.red, {}, stick);       // buttons on top
  const glove = partMaterial(PAL.glove);
  add(merge([boxG(0.1, 0.1, 0.085, { x: -0.005, y: 0.15 }), boxG(0.05, 0.035, 0.07, { x: 0.02, y: 0.215, z: -0.005 })]), 0, { mat: glove }, stick);            // the hand on the grip
  const throttle = new THREE.Group(); throttle.position.set(0.3, 0.64, -0.36); group.add(throttle);
  add(boxG(0.5, 0.03, 0.12, { x: 0.3, y: 0.635, z: -0.36 }), PAL.steelDark);                              // the throttle's rail
  add(merge([boxG(0.07, 0.11, 0.1, { y: 0.07 }), boxG(0.09, 0.05, 0.12, { y: 0.14 })]), PAL.chip, {}, throttle);
  add(boxG(0.1, 0.09, 0.09, { x: -0.005, y: 0.14 }), 0, { mat: glove }, throttle);
  // arms: upper arm from the shoulder to the elbow, forearm from the elbow to the hand (re-aimed every frame)
  const X = new THREE.Vector3(1, 0, 0), va = new THREE.Vector3(), vb = new THREE.Vector3();
  const limb = () => { const m = mesh(boxG(1, 0.095, 0.095), 0, { mat: suit }); group.add(m); return m; };
  const aim = (m, a, b) => { va.set(...a); vb.set(...b); m.scale.x = va.distanceTo(vb) + 0.04; m.position.copy(va).add(vb).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(X, vb.sub(va).normalize()); };
  const arms = { ru: limb(), rf: limb(), lu: limb(), lf: limb() };

  // ---- instrument panel: a hooded board with screens (the pictures come from screens.js) ----
  add(merge([boxG(0.08, 0.5, 0.86, { x: 0.74, y: 0.66 }), boxG(0.2, 0.05, 0.9, { x: 0.75, y: 0.945 }), boxG(0.1, 0.3, 0.3, { x: 0.7, y: 0.36 })]), PAL.panel);   // board, glare shield, centre pedestal
  const scr = drawScreens();
  const screens = {};
  const face = (name, w, h, y, z) => { const g = new THREE.PlaneGeometry(w, h); g.rotateY(-Math.PI / 2); const m = new THREE.Mesh(g, screenMaterial(scr[name])); m.position.set(0.690, y, z); group.add(m); screens[name] = m; add(boxG(0.012, h + 0.03, w + 0.03, { x: 0.703, y, z }), PAL.chip); };
  // the plane faces -x (towards the pilot); uv.x runs along z, uv.y up
  face('centre', 0.2, 0.2, 0.69, 0); face('left', 0.15, 0.15, 0.7, -0.22); face('right', 0.15, 0.15, 0.7, 0.22); face('lower', 0.15, 0.15, 0.5, 0);
  face('upL', 0.09, 0.06, 0.86, -0.1); face('upR', 0.09, 0.06, 0.86, 0.1);
  add(merge([boxG(0.02, 0.07, 0.07, { x: 0.7, y: 0.86, z: 0 })]), PAL.steelDark);                      // keypad between the two small displays
  // ---- HUD: a tilted sheet of glass on two posts above the panel ----
  const { x: hx, y0, y1, z: hz } = HUD_GLASS;
  add(merge([boxG(0.03, y1 - y0 + 0.08, 0.02, { x: hx, y: (y0 + y1) / 2 - 0.03, z: hz + 0.015 }), boxG(0.03, y1 - y0 + 0.08, 0.02, { x: hx, y: (y0 + y1) / 2 - 0.03, z: -hz - 0.015 }), boxG(0.16, 0.07, 0.3, { x: hx - 0.03, y: y0 - 0.06 })]), PAL.chip);
  add(boxG(0.006, y1 - y0, hz * 2, { x: hx, y: (y0 + y1) / 2 }), 0x9fe8b0, { alpha: 0.2, id: 0 });

  const api = {
    group, head,
    /** stick: [roll, pitch] -1..1 (pitch > 0 = pulled back); throttle 0..1; look: head turn in degrees */
    set({ stick: st = [0, 0], throttle: th = 0.6, look = 0 } = {}) {
      stick.rotation.set(st[0] * 0.3, 0, st[1] * 0.3);
      throttle.position.x = 0.14 + th * 0.3;
      head.rotation.y = look * DEG;
      // hands in cockpit space
      const hr = [stickBase[0] - 0.02 - st[1] * 0.045, 0.68 + 0.15, stickBase[2] - 0.045 * st[0] + 0.0];
      aim(arms.ru, [-0.22, 0.86, 0.25], [-0.04, 0.72, 0.42]); aim(arms.rf, [-0.04, 0.72, 0.42], [hr[0] - 0.04, hr[1], hr[2] + 0.03]);
      const hl = [throttle.position.x - 0.03, 0.78, -0.36];
      aim(arms.lu, [-0.22, 0.86, -0.25], [-0.05, 0.7, -0.42]); aim(arms.lf, [-0.05, 0.7, -0.42], [hl[0] - 0.04, hl[1], hl[2] - 0.02]);
    },
    /** redraw the moving parts of the screens */
    tick(t, info) { drawScreens(scr, t, info); for (const k in screens) screens[k].material.userData.tex.needsUpdate = true; },
  };
  api.set({});
  return api;
}
