// The director. Every moment of the video is described by a small "state" (which models are
// on screen, how they are posed, where the camera is). apply(state) poses the 3D world.
// shots.js turns a time into a state; sheets.js holds fixed states for the model sheets.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H } from './timeline.js';
import { G } from './materials.js';
import { DEG, buildSpecks } from './geo.js';
import { partMaterial } from './materials.js';
import { buildWorld } from './world.js';
import { buildJet } from './jet.js';
import { buildMissile, buildDrone } from './missile.js';
import { buildEngine, ENGINE_SCALE } from './engine.js';
import { buildCockpit, COCKPIT_SCALE } from './cockpit.js';

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, LOW_W / LOW_H, 0.3, 30000);
  const world = buildWorld(); scene.add(world.group);
  const jet = buildJet(); jet.group.rotation.order = 'YZX'; scene.add(jet.group);
  const missile = buildMissile(true); missile.group.rotation.order = 'YZX'; scene.add(missile.group);
  const drone = buildDrone(); drone.group.rotation.order = 'YZX'; scene.add(drone.group);
  const engine = buildEngine(); scene.add(engine.group);
  const cockpit = buildCockpit(); scene.add(cockpit.group);
  const shell = new THREE.Group(); scene.add(shell);          // whatever is in here can be made see-through (x-ray)
  missile.group.remove(missile.nearSkin);
  const skinHolder = new THREE.Group(); skinHolder.rotation.order = 'YZX'; shell.add(skinHolder); skinHolder.add(missile.nearSkin);
  skinHolder.traverse((o) => o.layers.enable(1));
  const sets = { jet, missile, drone, engine, cockpit };
  // loose bits: glowing squares (sparks, fuel mist, radar pulses, fire) and plain lumps (smoke, debris)
  const NSPECK = 260, NPUFF = 64;
  const specks = buildSpecks(NSPECK, 0xffffff, 1); scene.add(specks.mesh);
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), partMaterial(0xffffff, { id: 0 }), NPUFF); puffs.frustumCulled = false; scene.add(puffs);
  const NFIRE = 80;
  const fire = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), partMaterial(0xffffff, { emissive: 0.95 }), NFIRE); fire.frustumCulled = false; scene.add(fire);
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color();
  const frame = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YZX');

  const v = new THREE.Vector3(), look = new THREE.Vector3(), scroll = new THREE.Vector3();
  const project = (p) => { v.set(p[0], p[1], p[2]).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };
  const place = (g, o = {}) => {
    const p = o.pos ?? [0, 0, 0], r = o.rot ?? [0, 0, 0];
    g.position.set(p[0], p[1], p[2]); g.rotation.set(r[0] * DEG, r[1] * DEG, r[2] * DEG); g.scale.setScalar(o.scale ?? 1);
  };
  /** A point given in a model's own space -> where it is on screen. */
  const anchorOf = (g, p) => { v.set(p[0], p[1], p[2]); g.updateMatrixWorld(); v.applyMatrix4(g.matrixWorld); return project([v.x, v.y, v.z]); };

  function apply(s) {
    G.uTime.value = s.clock ?? 0;
    const L = s.light ?? [-0.35, 0.55, 0.6]; G.uLightDir.value.set(L[0], L[1], L[2]).normalize();
    // --- the jet ---
    jet.group.visible = !!s.jet;
    if (s.jet) { place(jet.group, s.jet); jet.set(s.jet.ctl ?? {}); }
    // --- the missile ---
    missile.group.visible = !!s.missile; skinHolder.visible = !!s.missile && (s.missile.skin ?? 1) > 0;
    if (s.missile) {
      place(missile.group, s.missile); place(skinHolder, s.missile);
      missile.burn(s.missile.burn ?? 0, s.missile.plume ?? 2.2, s.missile.plumeW ?? 0.16);
      const st = s.missile.steer ?? [0, 0]; missile.steer(st[0], st[1]);
      const gm = s.missile.gimbal ?? [0, 0]; missile.M.gimbal.rotation.set(0, gm[1], gm[0]);
    }
    // --- the drone ---
    drone.group.visible = !!s.drone;
    if (s.drone) place(drone.group, s.drone);
    // --- the engine cut-away ---
    engine.group.visible = !!s.engine;
    if (s.engine) { place(engine.group, { ...s.engine, scale: ENGINE_SCALE }); engine.set(s.engine); }
    // --- the cockpit. The camera sits in the cockpit's own frame, so when the jet banks the horizon tilts ---
    cockpit.group.visible = !!s.cockpit;
    if (s.cockpit) { place(cockpit.group, { rot: s.cockpit.rot, scale: COCKPIT_SCALE }); cockpit.set(s.cockpit); cockpit.tick(s.clock ?? 0, s.cockpit.info ?? {}); }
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
      if (a) { p3.set(a[0], a[1], a[2]); s3.setScalar(a[3]); q0.setFromAxisAngle(p3.clone().normalize(), i * 1.7 + (s.clock ?? 0) * (a[5] ? 6 : 0.4)); puffs.setMatrixAt(i, m4.compose(p3, q0, s3)); puffs.setColorAt(i, a[5] ? col.set(0xf07a1e).multiplyScalar(a[4] + 0.4) : col.setScalar(a[4])); }
      else { p3.set(0, -99999, 0); s3.setScalar(0.0001); puffs.setMatrixAt(i, m4.compose(p3, q0, s3)); }
    }
    puffs.instanceMatrix.needsUpdate = true; if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true;
    const fr = s.fire ?? []; q0.identity();
    for (let i = 0; i < NFIRE; i++) {
      const a = fr[i];
      if (a) { p3.set(a[0], a[1], a[2]); s3.setScalar(a[3]); fire.setMatrixAt(i, m4.compose(p3, q0, s3)); fire.setColorAt(i, col.set(a[4])); }
      else { p3.set(0, -99999, 0); s3.setScalar(0.0001); fire.setMatrixAt(i, m4.compose(p3, q0, s3)); }
    }
    fire.instanceMatrix.needsUpdate = true; if (fire.instanceColor) fire.instanceColor.needsUpdate = true;
    // --- camera ---
    const c = s.cam;
    camera.fov = c.fov ?? 40; camera.near = c.near ?? 0.3;
    camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
    camera.up.set(0, 1, 0); look.set(c.look[0], c.look[1], c.look[2]);
    if (s.cockpit && s.cockpit.rot) {
      const r = s.cockpit.rot; frame.setFromEuler(eul.set(r[0] * DEG, r[1] * DEG, r[2] * DEG));
      camera.position.applyQuaternion(frame); look.applyQuaternion(frame); camera.up.applyQuaternion(frame);
    }
    camera.lookAt(look);
    if (c.roll) camera.rotateZ(c.roll * DEG);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const sc = s.scroll ?? [0, 0, 0];
    world.update(camera, scroll.set(sc[0], sc[1], sc[2]), { showNear: s.nearClouds ?? true, deckDrop: s.deckDrop ?? 0 });
    scene.updateMatrixWorld(true);
    // where the named things are on screen (for labels, brackets and the cockpit HUD)
    const where = (a) => (typeof a[0] === 'string' ? anchorOf(sets[a[0]].group, a[1]) : project(a));
    const anchors = {};
    for (const k in s.anchors ?? {}) anchors[k] = where(s.anchors[k]);
    let glass = null;
    if (s.hudGlass) glass = { c: where(s.hudGlass.c), a: where(s.hudGlass.a), b: where(s.hudGlass.b), roll: s.hudGlass.roll, pitch: s.hudGlass.pitch };
    return { xray: s.xray ?? 0, tol: s.tol ?? 0.5, anchors, glass };
  }
  return { scene, camera, shell, apply, project, anchorOf, sets };
}
