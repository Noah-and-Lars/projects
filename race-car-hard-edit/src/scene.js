// The director. Every moment of the video is described by a small "state" (which models are on
// screen, how they are posed, where the camera is). apply(state) poses the 3D world.
// shots.js turns a time into a state; sheets.js holds fixed states for the model sheets.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H } from './timeline.js';
import { G, PAL, partMaterial } from './materials.js';
import { DEG, buildSpecks, cy, merge, blk } from './geo.js';
import { buildTrack, BOX } from './track.js';
import { buildCar } from './car.js';
import { buildPerson, buildWheelGun, buildJack, buildSpareWheel } from './people.js';
import { crewAt } from './pit.js';

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, LOW_W / LOW_H, 0.3, 2500);
  const track = buildTrack(); scene.add(track.group);
  const car = buildCar(); car.group.rotation.order = 'YZX'; scene.add(car.group);
  const shell = new THREE.Group(); scene.add(shell);          // whatever is in here can be made see-through (x-ray)
  car.group.remove(car.skin);
  const skinHolder = new THREE.Group(); skinHolder.rotation.order = 'YZX'; shell.add(skinHolder); skinHolder.add(car.skin);
  skinHolder.traverse((o) => o.layers.enable(1));
  // the pit crew, their wheel guns, jacks and wheels; they stand in the car's space (but on the ground)
  const crewRoot = new THREE.Group(); scene.add(crewRoot);
  const first = crewAt(-1);
  const crew = first.people.map((c) => {
    const p = buildPerson(c.kind); crewRoot.add(p.group);
    if (c.gun) { const gun = buildWheelGun(); p.group.add(gun); p.gun = gun; }
    if (c.ext) {
      const e = new THREE.Group();
      e.add(new THREE.Mesh(cy(0.09, 0.09, 0.5, 0, 0, 0, 'y', 10), partMaterial(PAL.red)));
      e.add(new THREE.Mesh(merge([blk(-0.03, 0.03, 0.25, 0.32, -0.03, 0.03), blk(-0.02, 0.02, 0.28, 0.31, 0.0, 0.18)]), partMaterial(PAL.ink)));
      e.position.set(0, 0.62, 0.32); p.group.add(e);
    }
    return p;
  });
  const jacks = [buildJack(), buildJack()]; for (const j of jacks) { j.rotation.order = 'YXZ'; crewRoot.add(j); }
  const spares = Array.from({ length: 8 }, () => buildSpareWheel()); for (const s of spares) crewRoot.add(s);
  // extra people for the model sheets (the driver standing, a line-up)
  const extras = [];
  const extraFor = (i, kind) => { while (extras.length <= i) extras.push(null); if (!extras[i] || extras[i].kind !== kind) { if (extras[i]) scene.remove(extras[i].p.group); const p = buildPerson(kind); scene.add(p.group); extras[i] = { kind, p }; } return extras[i].p; };

  // loose bits: glowing squares (sparks) and plain lumps (tyre smoke)
  const NSPECK = 200, NPUFF = 90;
  const specks = buildSpecks(NSPECK, 0xffffff, 0.08); scene.add(specks.mesh);
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), partMaterial(0xffffff, { id: 0 }), NPUFF); puffs.frustumCulled = false; scene.add(puffs);
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color();
  const v = new THREE.Vector3(), look = new THREE.Vector3();
  const project = (p) => { v.set(p[0], p[1], p[2]).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };
  const place = (g, o = {}) => {
    const p = o.pos ?? [0, 0, 0], r = o.rot ?? [0, 0, 0];
    g.position.set(p[0], p[1], p[2]); g.rotation.set(r[0] * DEG, r[1] * DEG, r[2] * DEG); g.scale.setScalar(o.scale ?? 1);
  };
  const anchorOf = (g, p) => { v.set(p[0], p[1], p[2]); g.updateMatrixWorld(); v.applyMatrix4(g.matrixWorld); return project([v.x, v.y, v.z]); };

  function apply(s) {
    G.uTime.value = s.clock ?? 0;
    const Ld = s.light ?? [-0.45, 0.75, 0.5]; G.uLightDir.value.set(Ld[0], Ld[1], Ld[2]).normalize();
    // --- the pit stop (decides the car's lift and which wheels are on) ---
    const pit = s.crew ? crewAt(s.crew.ph) : null;
    // --- the car ---
    car.group.visible = skinHolder.visible = !!s.car;
    if (s.car) {
      const c = { ...s.car, pos: [...(s.car.pos ?? [0, 0, 0])] };
      if (pit) c.pos[1] += pit.lift;
      place(car.group, c); place(skinHolder, c);
      skinHolder.visible = (s.car.skin ?? 1) > 0;
      car.set({ ...(s.car.set ?? {}), wheelsOn: pit ? pit.wheelsOn : s.car.set?.wheelsOn ?? [1, 1, 1, 1] });
      car.driver.group.visible = s.car.driver ?? true;
    }
    // --- the crew ---
    crewRoot.visible = !!pit;
    if (pit) {
      const sc = s.scroll ?? [BOX.x, 0, BOX.z];                 // the crew stand in our box on the circuit
      crewRoot.position.set(BOX.x - sc[0], 0, BOX.z - sc[2]); crewRoot.rotation.set(0, 0, 0);
      pit.people.forEach((c, i) => { crew[i].pose({ ...c, visible: !(s.crew.hide ?? []).includes(i) }); if (crew[i].gun) place(crew[i].gun, c.gun); });
      jacks.forEach((j, i) => { const J = pit.jacks[i]; j.position.set(...J.pos); j.rotation.set(J.tilt, J.rot[1] * DEG, 0); });
      spares.forEach((w, i) => { const sw = pit.wheels[i]; w.visible = !!sw; if (sw) { w.position.set(...sw.pos); w.scale.set(1, 1, sw.w / 0.15); } });
    }
    // --- extra people (model sheets) ---
    const ex = s.people ?? [];
    extras.forEach((e, i) => { if (e) e.p.group.visible = false; });
    ex.forEach((c, i) => { const p = extraFor(i, c.kind); p.pose(c); });
    // --- loose bits ---
    const sp = s.specks ?? [];
    for (let i = 0; i < NSPECK; i++) {
      const a = sp[i];
      if (a) { specks.set(i, a[0], a[1], a[2], a[3]); specks.mesh.setColorAt(i, col.set(a[4] ?? 0xffffff)); } else specks.set(i, 0, -99999, 0, 0.0001);
    }
    specks.done(); if (specks.mesh.instanceColor) specks.mesh.instanceColor.needsUpdate = true;
    const pf = s.puffs ?? [];
    for (let i = 0; i < NPUFF; i++) {
      const a = pf[i];
      if (a) { p3.set(a[0], a[1], a[2]); s3.setScalar(a[3]); q0.setFromAxisAngle(p3.clone().normalize(), i * 1.7 + (s.clock ?? 0) * 0.6); puffs.setMatrixAt(i, m4.compose(p3, q0, s3)); puffs.setColorAt(i, col.setScalar(a[4])); }
      else { p3.set(0, -99999, 0); s3.setScalar(0.0001); puffs.setMatrixAt(i, m4.compose(p3, q0, s3)); }
    }
    puffs.instanceMatrix.needsUpdate = true; if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true;
    // --- camera ---
    const c = s.cam;
    camera.fov = c.fov ?? 40; camera.near = c.near ?? 0.3;
    camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
    camera.up.set(0, 1, 0); look.set(c.look[0], c.look[1], c.look[2]);
    camera.lookAt(look);
    if (c.roll) camera.rotateZ(c.roll * DEG);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    track.update(camera, s.scroll ?? [0, 0, 0], { lights: s.lights ?? 0, release: s.release ?? 'off', skid: s.skid ?? 0 });
    scene.updateMatrixWorld(true);
    const where = (a) => (typeof a[0] === 'string' ? anchorOf({ car: car.group }[a[0]], a[1]) : project(a));
    const anchors = {};
    for (const k in s.anchors ?? {}) anchors[k] = where(s.anchors[k]);
    return { xray: s.xray ?? 0, tol: s.tol ?? 0.3, anchors };
  }
  return { scene, camera, shell, apply, project, anchorOf, car };
}
