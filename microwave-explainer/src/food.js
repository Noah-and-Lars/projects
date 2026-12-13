// The frozen meal (a tray of pasta bake with peas and carrots) and the arm that puts it in.
// The meal is made of 8 patches that can each be frosty, thawed or hot on their own,
// which is how the video shows hot and cold spots.
import * as THREE from 'three';
import { PAL, partMaterial, newId } from './materials.js';
import { TAU, Kit, bx, blk, cy, ball, merge, rng } from './geo.js';

export function buildMeal() {
  const group = new THREE.Group();
  const k = new Kit();
  k.add(PAL.tray, blk(-8.5, 8.5, 0, 0.4, -6.2, 6.2));
  k.add(PAL.tray, blk(-8.5, -8, 0, 2.7, -6.2, 6.2));
  k.add(PAL.tray, blk(8, 8.5, 0, 2.7, -6.2, 6.2));
  k.add(PAL.tray, blk(-8.5, 8.5, 0, 2.7, -6.2, -5.7));
  k.add(PAL.tray, blk(-8.5, 8.5, 0, 2.7, 5.7, 6.2));
  k.add(PAL.tray, blk(2.8, 3.3, 0, 2.7, -6.2, 6.2));
  // the lip round the top
  k.add(0x30333b, blk(-9.2, 9.2, 2.7, 3.0, -6.9, -5.7));
  k.add(0x30333b, blk(-9.2, 9.2, 2.7, 3.0, 5.7, 6.9));
  k.add(0x30333b, blk(-9.2, -8, 2.7, 3.0, -5.7, 5.7));
  k.add(0x30333b, blk(8, 9.2, 2.7, 3.0, -5.7, 5.7));
  k.build(group);

  const r = rng(11);
  const ids = { sauce: newId(), pasta: newId(), cheese: newId(), pea: newId(), carrot: newId() };
  const patches = [];
  const add = (color, id, geos) => { const m = partMaterial(color, { id }); const mesh = new THREE.Mesh(merge(geos), m); mesh.frustumCulled = false; group.add(mesh); return m; };
  // pasta bake: 2 x 3 patches
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
    const x0 = -8 + i * 5.4, x1 = x0 + 5.4, z0 = -5.7 + j * 3.8, z1 = z0 + 3.8;
    const tubes = [], blobs = [];
    for (let n = 0; n < 4; n++) {
      const x = x0 + 1 + r() * 3.4, z = z0 + 0.8 + r() * 2.2;
      tubes.push(cy(0.6, 0.6, 2.3, 0, 0, 0, 'x', 8).rotateZ((r() - 0.5) * 0.5).rotateY(r() * TAU).translate(x, 2.45 + r() * 0.3, z));
    }
    for (let n = 0; n < 2; n++) blobs.push(bx(1.5 + r(), 0.5, 1.2 + r(), x0 + 1 + r() * 3.4, 2.6, z0 + 0.8 + r() * 2.2, [0, r() * 3, 0]));
    patches.push({
      at: [(x0 + x1) / 2, 3, (z0 + z1) / 2],
      mats: [add(PAL.sauce, ids.sauce, [blk(x0, x1, 0.4, 2.2 + r() * 0.3, z0, z1)]), add(PAL.pasta, ids.pasta, tubes), add(PAL.cheese, ids.cheese, blobs)],
    });
  }
  // peas and carrots: 2 patches
  for (let j = 0; j < 2; j++) {
    const z0 = -5.7 + j * 5.7, peas = [], cubes = [];
    for (let n = 0; n < 12; n++) peas.push(ball(0.62, 3.9 + r() * 3.5, 0.9 + r() * 1.3, z0 + 0.7 + r() * 4.3, 6));
    for (let n = 0; n < 6; n++) cubes.push(bx(1, 1, 1, 3.9 + r() * 3.5, 1.4 + r() * 1.1, z0 + 0.7 + r() * 4.3, [r(), r(), r()]));
    patches.push({ at: [5.6, 3, z0 + 2.85], mats: [add(PAL.pea, ids.pea, peas), add(PAL.carrot, ids.carrot, cubes)] });
  }
  /** frost and heat: one number for the whole meal, or a list with one number per patch (0..1). */
  function set(frost, heat = 0) {
    patches.forEach((p, i) => {
      const f = Array.isArray(frost) ? frost[i] : frost, h = Array.isArray(heat) ? heat[i] : heat;
      for (const m of p.mats) { m.uniforms.uFrost.value = f; m.uniforms.uHeat.value = h; }
    });
  }
  set(1, 0);
  return { group, patches, set };
}

/** A forearm and hand reaching in from the front. The hand's grip is at the origin, the arm runs back along +z. */
export function buildArm() {
  const group = new THREE.Group();
  const k = new Kit();
  k.add(PAL.sleeve, blk(-3.4, 3.4, -3.4, 3.2, 8, 60));
  k.add(0x2f5590, blk(-3.8, 3.8, -3.8, 3.6, 6.5, 9));
  k.add(PAL.skin, blk(-3.2, 3.2, -1.6, 1.6, -1, 7));
  k.add(PAL.skin, blk(-3.2, 3.2, -1.9, -0.6, -4.5, -1), null, 'fingers');
  k.add(PAL.skin, blk(-4.6, -3.2, -0.2, 1.4, -3, 3), null, 'thumb');
  k.build(group);
  return { group };
}
