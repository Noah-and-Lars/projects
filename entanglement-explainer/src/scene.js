// The director. Every moment is described by a small "state" (which models are on screen, how they
// are posed, where the camera is). apply(state) poses the 3D world. shots.js turns a time into a
// state; sheets.js holds fixed states for the model sheets, so sheets and video share all the code.
//
// state = {
//   clock, cam: { pos, look, fov, near, roll }, light: [x,y,z], space: { band, starFade, sunDir },
//   galaxy: { pos, rot, scale, fade },  burst: { pos, age },
//   pA / pB: { pos, scale, trail: [[x,y,z] newest first] },  link: { a, b, pulse, gap, size },
//   coinA / coinB: { pos, rot, spin, scale },  detA / detB: { pos, rot, scale, text, lamp, color, blink },
//   earth / far: { pos, scale, spin, sun, clouds },  star: { pos, scale },
//   anchors: { name: [x,y,z] | ['coinA', [x,y,z] in its own space] }
// }
import * as THREE from 'three';
import { W, H, LOW_W, LOW_H } from './timeline.js';
import { G } from './materials.js';
import { DEG } from './geo.js';
import { buildSpace, buildGalaxy, buildStar } from './space.js';
import { buildParticle, buildLink, buildBurst, buildCoin, buildDetector, buildPlanet } from './models.js';

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, LOW_W / LOW_H, 0.1, 60000);
  const space = buildSpace(); scene.add(space.group);
  const galaxy = buildGalaxy(); scene.add(galaxy.group);
  const pA = buildParticle('cool'), pB = buildParticle('warm');
  for (const p of [pA, pB]) scene.add(p.group, p.trail, p.tail);
  const link = buildLink(); scene.add(link.mesh);
  const burst = buildBurst(); scene.add(burst.group);
  const coinA = buildCoin('silver'), coinB = buildCoin('gold'); scene.add(coinA.group, coinB.group);
  const detA = buildDetector(), detB = buildDetector(); scene.add(detA.group, detB.group);
  const earth = buildPlanet(0), far = buildPlanet(1); scene.add(earth.group, far.group);
  const star = buildStar(); scene.add(star.group);
  const sets = { pA, pB, coinA, coinB, detA, detB, earth, far, star, galaxy, burst };

  const v = new THREE.Vector3(), look = new THREE.Vector3();
  const project = (p) => { v.set(p[0], p[1], p[2]).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };
  const place = (g, o = {}) => {
    const p = o.pos ?? [0, 0, 0], r = o.rot ?? [0, 0, 0];
    g.position.set(p[0], p[1], p[2]); g.rotation.set(r[0] * DEG, r[1] * DEG, r[2] * DEG);
    if (Array.isArray(o.scale)) g.scale.set(...o.scale); else g.scale.setScalar(o.scale ?? 1);
  };
  const anchorOf = (g, p) => { v.set(p[0], p[1], p[2]); g.updateMatrixWorld(); v.applyMatrix4(g.matrixWorld); return project([v.x, v.y, v.z]); };

  function apply(s) {
    G.uTime.value = s.clock ?? 0;
    const L = s.light ?? [-0.5, 0.45, 0.75]; G.uLightDir.value.set(L[0], L[1], L[2]).normalize();
    G.uAmbient.value = s.ambient ?? 0;

    galaxy.group.visible = !!s.galaxy;
    if (s.galaxy) { place(galaxy.group, s.galaxy); galaxy.mat.uniforms.uFade.value = s.galaxy.fade ?? 1; }
    burst.group.visible = !!s.burst;
    if (s.burst) { place(burst.group, { pos: s.burst.pos, scale: s.burst.scale ?? 1 }); burst.set(s.burst.age); }
    for (const [k, p] of [['pA', pA], ['pB', pB]]) {
      const o = s[k];
      p.group.visible = p.trail.visible = p.tail.visible = !!o;
      if (!o) continue;
      place(p.group, o);
      p.setTrail(o.trail ?? [], o.scale ?? 1);
      p.trail.visible = p.tail.visible = !!(o.trail && o.trail.length);
    }
    link.mesh.visible = !!s.link;
    if (s.link) link.set(s.link.a, s.link.b, s.link);
    for (const [k, c] of [['coinA', coinA], ['coinB', coinB]]) {
      const o = s[k];
      c.group.visible = !!o;
      if (!o) continue;
      place(c.group, o);
      c.spinner.rotation.set(0, (o.spin ?? 0) * DEG, 0);
    }
    for (const [k, d] of [['detA', detA], ['detB', detB]]) {
      const o = s[k];
      d.group.visible = !!o;
      if (!o) continue;
      place(d.group, o); d.set(o);
    }
    for (const [k, p] of [['earth', earth], ['far', far]]) {
      const o = s[k];
      p.group.visible = !!o;
      if (!o) continue;
      place(p.group, o); p.set(o);
    }
    star.group.visible = !!s.star;
    if (s.star) place(star.group, s.star);

    // camera
    const c = s.cam;
    camera.fov = c.fov ?? 40; camera.near = c.near ?? 0.1; camera.far = c.far ?? 60000;
    camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
    camera.up.set(0, 1, 0); look.set(c.look[0], c.look[1], c.look[2]);
    camera.lookAt(look);
    if (c.roll) camera.rotateZ(c.roll * DEG);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    space.update(camera, s.space ?? {});
    scene.updateMatrixWorld(true);
    const where = (a) => (typeof a[0] === 'string' ? anchorOf(sets[a[0]].group, a[1]) : project(a));
    const anchors = {};
    for (const k in s.anchors ?? {}) anchors[k] = where(s.anchors[k]);
    return { xray: 0, tol: s.tol ?? 0.3, anchors };
  }
  return { scene, camera, apply, project, sets };
}
