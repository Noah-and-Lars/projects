// The stage. It builds everything once, then poses it from a plain description (a "state"):
// where the camera is, how fast the disk has turned, where the arm is, whether the lid is on,
// what is see-through. Model sheets (sheets.js) and the video's shots both hand it states.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H } from './timeline.js';
import { G } from './materials.js';
import { buildDrive, HD } from './drive.js';
import { buildDesk, DESK } from './desk.js';
import { buildMicro, GAP_AT, BITS_AT } from './micro.js';

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, LOW_W / LOW_H, 2, 8000);
  const desk = buildDesk(); scene.add(desk.group);
  const D = buildDrive(); scene.add(D.root);
  const micro = buildMicro(); scene.add(micro.group);
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const project = (p) => { v.set(p[0], p[1], p[2]).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };
  const lidHome = new THREE.Group(); scene.add(lidHome);
  lidHome.position.set(...DESK.lid); lidHome.rotation.y = Math.PI / 2 + 0.25;

  /**
   * st = {
   *   cam: { pos, look, fov, near, far, roll },   t: seconds
   *   spin: disk angle (radians),   arm: head radius on the disk in mm (18..45.5 over the data, 52 parked)
   *   lid: 'on' | 'off' (lying on the desk),   flip: true = the drive turned over to show the board
   *   ghost: ['lid', 'magTop', 'base'] parts drawn see-through,   xray: 0..1
   *   gap: { air } the head-height close-up,   bits: { slide, write, tipX } the magnetic bits close-up
   * }
   */
  function update(st) {
    const t = st.t ?? 0;
    G.uTime.value = t;
    // ---- the drive ----
    D.root.position.set(...DESK.drive);
    D.root.rotation.set(0, Math.PI / 2, 0);
    if (st.flip) { D.root.rotation.set(Math.PI, Math.PI / 2, 0); D.root.position.y += HD.Hh + 1.5; }
    D.platters.rotation.y = -(st.spin ?? 0);
    D.setArm(st.arm ?? 52);
    const lidOn = (st.lid ?? 'off') === 'on';
    const ghost = st.ghost ?? [];
    if (!lidOn) {
      if (D.lid.parent !== lidHome) { D.setGhost('lid', false); lidHome.add(D.lid); }
      D.lid.position.set(0, -HD.Hh + 1 + 0.5, 0);
    } else {
      if (D.lid.parent === lidHome) D.root.add(D.lid);
      D.lid.position.set(0, 0, 0);
      D.setGhost('lid', ghost.includes('lid'));
    }
    for (const name of ['magTop', 'base']) D.setGhost(name, ghost.includes(name));
    const xray = ghost.length ? (st.xray ?? 1) : 0;
    D.updateCentre();

    // ---- close-ups ----
    micro.update(st);
    const close = !!(st.gap || st.bits);
    desk.group.visible = D.root.visible = lidHome.visible = !close;

    // ---- camera ----
    const c = st.cam;
    camera.fov = c.fov ?? 40; camera.near = c.near ?? 2; camera.far = c.far ?? 8000;
    D.root.updateMatrixWorld(true);
    const special = { head: () => D.headAt(5), ramp: () => a.set(...HD.rampAt).applyMatrix4(D.root.matrixWorld).toArray(), coil: () => a.set(HD.pivot.x, HD.stack[1] + 2, HD.pivot.z).applyMatrix4(D.root.matrixWorld).toArray() };
    const look = typeof c.look === 'string' ? special[c.look]() : c.look;
    const pos = c.rel ? [look[0] + c.rel[0], look[1] + c.rel[1], look[2] + c.rel[2]] : c.pos;
    camera.position.set(...pos);
    camera.up.set(Math.sin(c.roll ?? 0), Math.cos(c.roll ?? 0), 0);
    camera.lookAt(...look);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();

    D.root.updateMatrixWorld(true);
    const L = (x, y, z) => project(a.set(x, y, z).applyMatrix4(D.root.matrixWorld).toArray());
    const head = D.headAt(5);
    const G3 = (x, y, z) => project([GAP_AT[0] + x, GAP_AT[1] + y, GAP_AT[2] + z]);
    const anchors = {
      platter: L(HD.disk.x + 30, HD.stack[2] + 1.3, HD.disk.z + 20), hub: L(HD.disk.x, HD.stack[2] + 3, HD.disk.z),
      arm: L(HD.pivot.x - 10, HD.stack[2] + 3, HD.pivot.z + 24), pivot: L(HD.pivot.x, HD.Hh - 2, HD.pivot.z),
      head: project(head), coil: project(D.coilAt()), ramp: L(...(HD.rampAt ?? [0, 0, 0])),
      connector: L(HD.L / 2, 4, 0), pcb: L(20, -3, 0), filter: L(-HD.L / 2 + 11, 15, HD.Wd / 2 - 16),
      gapHead: G3(-582, 12, 0), gapGap: G3(-575, 1.5, 0), gapDisk: G3(-575, -8, 0), gapSmoke: G3(-2200, 300, -600), gapDust: G3(-6500, 1500, -2200),
      gapHair: G3(-110000, 62000, -70000), gapHeadFar: G3(-600, 0, 0),
      bitsTip: project([BITS_AT[0] + (st.bits?.tipX ?? 0), BITS_AT[1] + 80, BITS_AT[2]]),
    };
    return { t, xray, anchors, camDist: camera.position.distanceTo(v.set(...look)) * (close ? 1e-6 : 1) };
  }
  return { scene, camera, update, shell: D.shell };
}
