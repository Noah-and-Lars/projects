// The director. Every moment of the video is described by a small "state" (what is on screen, how it
// is placed, where the camera is). apply(state) poses the 3D world. shots.js turns a time into a state;
// sheets.js holds fixed states for the model sheets.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H } from './timeline.js';
import { G, sunMaterial, haloMaterial } from './materials.js';
import { DEG } from './geo.js';
import { buildSpace } from './space.js';
import { buildLand } from './land.js';
import { buildGalaxies } from './galaxies.js';

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, LOW_W / LOW_H, 0.5, 60000);
  const space = buildSpace(); scene.add(space.group);
  const land = buildLand(); scene.add(land.group);
  const gal = buildGalaxies(); scene.add(gal.group);

  // two stars, for the close-up of stars gliding past each other
  const star = (core, inner, outer) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), sunMaterial(core)));
    g.add(new THREE.Mesh(new THREE.SphereGeometry(1.9, 24, 18), haloMaterial(inner, outer)));
    scene.add(g); return g;
  };
  const starA = star(0xffd27a, 0xffe6a8, 0x6a4a1c), starB = star(0xa8c4ff, 0xcfe0ff, 0x24345a);

  const v = new THREE.Vector3(), look = new THREE.Vector3();
  const project = (p) => { v.set(p[0], p[1], p[2]).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };

  function apply(s) {
    G.uTime.value = s.clock ?? 0;
    const L = s.light ?? [-0.35, 0.55, 0.6]; G.uLightDir.value.set(L[0], L[1], L[2]).normalize();
    G.uAmbient.value = s.ambient ?? 0;
    G.uNight.value = s.land ? 1 : 0;
    land.group.visible = !!s.land;
    gal.set(s.gal);
    starA.visible = starB.visible = !!s.stars;
    if (s.stars) {
      starA.position.set(...s.stars.a); starA.scale.setScalar(s.stars.ra ?? 1);
      starB.position.set(...s.stars.b); starB.scale.setScalar(s.stars.rb ?? 0.8);
    }
    const c = s.cam;
    camera.fov = c.fov ?? 40; camera.near = c.near ?? 0.5; camera.far = c.far ?? 60000;
    camera.position.set(c.pos[0], c.pos[1], c.pos[2]);
    camera.up.set(0, 1, 0); look.set(c.look[0], c.look[1], c.look[2]);
    camera.lookAt(look);
    if (c.roll) camera.rotateZ(c.roll * DEG);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    space.update(camera, s.sky ?? {});
    scene.updateMatrixWorld(true);
    const anchors = {};
    for (const k in s.anchors ?? {}) if (k !== 'crash') anchors[k] = project(s.anchors[k]);
    if (s.anchors?.crash) {
      const [a, b] = gal.crash.centres(s.gal.t);
      anchors.mw = project(gal.toWorld(a)); anchors.m31 = project(gal.toWorld(b));
      anchors.mid = project(gal.toWorld(a.map((x, i) => (x + b[i]) / 2)));
    }
    return { anchors, pass: { tol: s.tol ?? 0.5, exposure: s.exposure ?? 1, dust: s.dust ?? 1, sat: s.sat } };
  }
  return { scene, camera, apply, project, crash: gal.crash };
}
