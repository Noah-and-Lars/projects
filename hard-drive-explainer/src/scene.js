// The stage. It builds everything once, then poses it from a plain description (a "state"):
// where the camera is, how fast the disk has turned, where the arm is, whether the lid is on,
// what is see-through. Model sheets (sheets.js) and the video's shots both hand it states.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H } from './timeline.js';
import { G, PAL } from './materials.js';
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
    let look = typeof c.look === 'string' ? special[c.look]() : c.look;
    let pos = c.rel ? [look[0] + c.rel[0], look[1] + c.rel[1], look[2] + c.rel[2]] : c.pos;
    if (c.to) {
      // fly from (pos, look) to a spot beside the head, level with it, looking along the disk's surface
      const h = D.headAt(5), pv = a.set(HD.pivot.x, 0, HD.pivot.z).applyMatrix4(D.root.matrixWorld).toArray();
      let dx = h[0] - pv[0], dz = h[2] - pv[2]; const dl = Math.hypot(dx, dz); dx /= dl; dz /= dl;
      let sx = -dz, sz = dx; if (sz < 0) { sx = -sx; sz = -sz; }
      const [side, up, back] = c.to.orbit;
      const tLook = [h[0], h[1] - 0.2, h[2]], tPos = [h[0] + sx * side - dx * back, h[1] + up, h[2] + sz * side - dz * back];
      // the distance shrinks on a log scale, so the flight feels even all the way in
      const u = c.to.u, la = Math.hypot(...pos.map((x, i) => x - look[i])), lb = Math.hypot(...tPos.map((x, i) => x - tLook[i]));
      const len = Math.exp(Math.log(la) + (Math.log(lb) - Math.log(la)) * u), w = Math.abs(lb - la) < 1e-6 ? u : (len - la) / (lb - la);
      look = look.map((x, i) => x + (tLook[i] - x) * w);
      const da = pos.map((x, i) => (x - (look[i])) ), db = tPos.map((x, i) => x - tLook[i]);
      const dir = pos.map((x, i) => da[i] / la + (db[i] / lb - da[i] / la) * w), dn = Math.hypot(...dir);
      pos = look.map((x, i) => x + (dir[i] / dn) * len);
      camera.near = Math.max(0.05, len * 0.05);
    }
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
      gapHead: G3(-582, 12, 0), gapGap: G3(-575, 1.5, 0), belowHead: project([head[0], head[1] - 0.9, head[2]]), gapDisk: G3(-575, -8, 0), gapSmoke: G3(-1200, 380, -300), gapDust: G3(-2500, 1700, -1300),
      gapHair: G3(-70000, 62000, -35000), gapL: G3(-600, 1.5, 0.45), gapR: G3(60000, 1.5, 0.45), gapHeadFar: G3(-600, 0, 0),
      bitsTip: project([BITS_AT[0] + (st.bits?.tipX ?? 0), BITS_AT[1] + 60, BITS_AT[2]]), bitsDisk: project([BITS_AT[0] + 40, BITS_AT[1], BITS_AT[2] + 22]),
    };
    return { t, xray, anchors, gapOn: !!st.gap, bg: close ? 0xa9b2c0 : PAL.void, camDist: camera.position.distanceTo(v.set(...look)) * (close ? 1e-6 : 1) };
  }
  return { scene, camera, update, shell: D.shell };
}
