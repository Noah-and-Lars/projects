// The director. Every moment of the video is described by a small "state" (which models are on
// screen, how they are posed, where the camera is). apply(state) poses the 3D world.
// shots.js turns a time into a state; sheets.js holds fixed states for the model sheets.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H } from './timeline.js';
import { G } from './materials.js';
import { DEG, rng } from './geo.js';
import { partMaterial } from './materials.js';
import { buildSpace, buildRedDwarf } from './space.js';
import { buildProbe } from './probe.js';
import { buildRecord, REC_SCALE } from './record.js';
import { buildJupiter, buildSaturn } from './planets.js';
import { buildLaunch } from './launch.js';

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, LOW_W / LOW_H, 0.3, 60000);
  const space = buildSpace(); scene.add(space.group);
  const probe = buildProbe(); probe.group.rotation.order = 'YXZ'; scene.add(probe.group);
  const record = buildRecord(); scene.add(record.group);
  const jupiter = buildJupiter(); scene.add(jupiter.group);
  const saturn = buildSaturn(); scene.add(saturn.group);
  const dwarf = buildRedDwarf(); scene.add(dwarf.group);
  const launch = buildLaunch(); scene.add(launch.group);
  const shell = new THREE.Group(); scene.add(shell);          // (unused here: the x-ray pass from earlier videos)
  const sets = { probe, record, jupiter, saturn, dwarf };

  // dust: a few dim specks near the camera that drift past, so a moving shot reads as moving.
  // (Real space dust is far too fine to see; these are a gentle hint, never bright.)
  const ND = 140, DS = 40, dr = rng(5);
  const dust = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), partMaterial(0x6a6e78, { emissive: 0.0001, id: 0 }), ND);
  dust.frustumCulled = false; scene.add(dust);
  const dustSeed = Array.from({ length: ND }, () => [dr() * DS, dr() * DS, dr() * DS]);
  const dm = new THREE.Matrix4(), dq = new THREE.Quaternion(), dp = new THREE.Vector3(), dsc = new THREE.Vector3();
  const v = new THREE.Vector3(), look = new THREE.Vector3();
  const project = (p) => { v.set(p[0], p[1], p[2]).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };
  const place = (g, o = {}) => {
    const p = o.pos ?? [0, 0, 0], r = o.rot ?? [0, 0, 0];
    g.position.set(p[0], p[1], p[2]); g.rotation.set(r[0] * DEG, r[1] * DEG, r[2] * DEG); g.scale.setScalar(o.scale ?? 1);
  };
  const anchorOf = (g, p) => { v.set(p[0], p[1], p[2]); g.updateMatrixWorld(); v.applyMatrix4(g.matrixWorld); return project([v.x, v.y, v.z]); };

  function apply(s) {
    G.uTime.value = s.clock ?? 0;
    const L = s.light ?? [-0.35, 0.55, 0.6]; G.uLightDir.value.set(L[0], L[1], L[2]).normalize();
    G.uAmbient.value = s.ambient ?? 0;
    probe.group.visible = !!s.probe; if (s.probe) place(probe.group, s.probe);
    record.group.visible = !!s.record; if (s.record) { place(record.group, s.record); record.set(s.record); }
    jupiter.group.visible = !!s.jupiter; if (s.jupiter) { place(jupiter.group, s.jupiter); jupiter.set(s.jupiter); }
    saturn.group.visible = !!s.saturn; if (s.saturn) { place(saturn.group, s.saturn); saturn.set(s.saturn); }
    dwarf.group.visible = !!s.dwarf; if (s.dwarf) place(dwarf.group, s.dwarf);
    launch.group.visible = !!s.launch; if (s.launch) launch.set(s.launch);
    space.group.visible = !s.launch;
    // camera
    const c = s.cam;
    camera.fov = c.fov ?? 40; camera.near = c.near ?? 0.3; camera.far = s.launch ? 20000 : 60000;
    camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
    camera.up.set(0, 1, 0); look.set(c.look[0], c.look[1], c.look[2]);
    camera.lookAt(look);
    if (c.roll) camera.rotateZ(c.roll * DEG);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    if (!s.launch) space.update(camera, s.space ?? {});
    dust.visible = !!s.dust && !s.launch;
    if (dust.visible) {
      const d = s.dustDir ?? [0, 1, 0], k = (s.clock ?? 0) * 2.5 * s.dust;
      const wrap = (x, c) => c + ((((x - c + DS / 2) % DS) + DS) % DS) - DS / 2;
      dustSeed.forEach((q, i) => {
        dp.set(wrap(q[0] + d[0] * k, camera.position.x), wrap(q[1] + d[1] * k, camera.position.y), wrap(q[2] + d[2] * k, camera.position.z));
        dsc.setScalar(0.6 + (i % 3) * 0.4); dust.setMatrixAt(i, dm.compose(dp, dq, dsc));
      });
      dust.instanceMatrix.needsUpdate = true;
    }
    else launch.sky.position.copy(camera.position);
    scene.updateMatrixWorld(true);
    const where = (a) => (typeof a[0] === 'string' ? anchorOf(sets[a[0]].group, a[1]) : project(a));
    const anchors = {};
    for (const k in s.anchors ?? {}) anchors[k] = where(s.anchors[k]);
    return { xray: 0, tol: s.tol ?? 0.5, old: s.old ?? 0, anchors, recordAt: s.record ? anchorOf(record.group, [0, 0.4, 0]) : null };
  }
  return { scene, camera, shell, apply, project, anchorOf, sets, points: probe.points, REC_SCALE };
}
