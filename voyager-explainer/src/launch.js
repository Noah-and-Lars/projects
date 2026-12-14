// 5 September 1977, Cape Canaveral: the launch. A generic model of the rocket type used
// (a two-stage core with two big striped solid boosters strapped on, and a wide white nose
// shroud holding the upper stage and the probe), about 49 m tall, on its launch platform beside a
// lattice umbilical tower, with fire and rolling smoke. Shown in the old-film look.
// The rocket stands on y = 0 (the top of the launch platform); +x points out to sea.
import * as THREE from 'three';
import { PAL, partMaterial, flameMaterial, daySkyMaterial, coastMaterial } from './materials.js';
import { Kit, bx, blk, cy, barGeo, rng, TAU } from './geo.js';

function buildRocket() {
  const g = new THREE.Group(), k = new Kit();
  // core: first and second stage, 3 m wide, with ring seams
  k.add(PAL.core, cy(1.52, 1.52, 29, 0, 3 + 14.5, 0, 'y', 16));
  for (const y of [6, 12, 18, 24.5, 31]) k.add(PAL.coreDark, cy(1.56, 1.56, 0.35, 0, y, 0, 'y', 16));
  k.add(PAL.coreDark, blk(-0.2, 0.2, 4, 30, 1.45, 1.62));                      // a cable run down the side
  // the nose shroud: wider than the core, white, a cylinder then a cone
  k.add(PAL.shroud, cy(2.15, 1.52, 1.5, 0, 32.75, 0, 'y', 16));
  k.add(PAL.shroud, cy(2.15, 2.15, 9.5, 0, 38.25, 0, 'y', 16));
  k.add(PAL.shroud, cy(1.1, 2.15, 4.5, 0, 45.25, 0, 'y', 16));
  k.add(PAL.shroud, cy(0.25, 1.1, 2.6, 0, 48.8, 0, 'y', 16));
  for (const y of [34, 41]) k.add(PAL.steel, cy(2.19, 2.19, 0.25, 0, y, 0, 'y', 16));
  // two solid boosters, five segments each with dark bands, nose cones and struts
  for (const s of [-1, 1]) {
    const x = s * 3.35;
    k.add(PAL.srb, cy(1.52, 1.52, 25.5, x, 12.75, 0, 'y', 16));
    for (let i = 0; i < 6; i++) k.add(PAL.srbBand, cy(1.57, 1.57, 0.7, x, 1.2 + i * 4.6, 0, 'y', 16));
    k.add(PAL.srb, cy(0.35, 1.52, 4.2, x, 27.6, 0, 'y', 16));
    k.add(PAL.srbBand, cy(1.2, 1.6, 1.6, x, -0.4, 0, 'y', 12));               // the nozzle skirt
    for (const y of [4, 23]) k.add(PAL.steelDark, barGeo([x - s * 1.4, y, 0], [s * 1.4, y, 0], 0.35));
    // small steering-fluid tank on the outside of each booster
    k.add(PAL.srbBand, cy(0.3, 0.3, 8, x + s * 1.6, 10, 0, 'y', 8));
  }
  k.build(g);
  return g;
}

/** the umbilical tower: a red-painted steel lattice with swing arms reaching to the rocket */
function buildTower() {
  const g = new THREE.Group(), k = new Kit();
  const W = 7, H = 62, x0 = -14;                   // the tower stands to the west of the rocket
  const C = [[x0 - W / 2, -W / 2], [x0 + W / 2, -W / 2], [x0 + W / 2, W / 2], [x0 - W / 2, W / 2]];
  for (const [x, z] of C) k.add(PAL.tower, barGeo([x, 0, z], [x, H, z], 0.6));
  for (let y = 0; y < H; y += 4) for (let i = 0; i < 4; i++) {
    const a = C[i], b = C[(i + 1) % 4];
    k.add(PAL.tower, barGeo([a[0], y, a[1]], [b[0], y, b[1]], 0.35));
    k.add(PAL.towerDark, barGeo([a[0], y, a[1]], [b[0], y + 4, b[1]], 0.25));
  }
  k.add(PAL.towerDark, blk(x0 - W / 2 - 0.5, x0 + W / 2 + 0.5, H, H + 1, -W / 2 - 0.5, W / 2 + 0.5));
  k.add(PAL.steel, cy(0.25, 0.25, 8, x0, H + 5, 0, 'y', 6));          // lightning mast
  // swing arms, pulled back towards the tower at launch
  for (const y of [16, 27, 36, 42]) { k.add(PAL.towerDark, blk(x0 + W / 2, x0 + W / 2 + 5, y, y + 1.6, -1.2, 1.2)); k.add(PAL.steelDark, blk(x0 + W / 2 + 4.6, x0 + W / 2 + 5.4, y - 0.6, y + 2.2, -1.6, 1.6)); }
  // the launch platform under the rocket and the concrete pad
  // (two halves with the dark opening the flames go down through between them)
  for (const [z0, z1] of [[-8, -2.4], [2.4, 8]]) { k.add(PAL.steelDark, blk(-8, 9, -7, 0, z0, z1)); k.add(PAL.towerDark, blk(-8.12, 9.12, -1.2, -0.5, z0 - 0.12, z1 + 0.12)); }
  k.add(PAL.steelDark, blk(-8, -5.5, -7, 0, -2.4, 2.4));
  k.add(PAL.steelDark, blk(5.5, 9, -7, 0, -2.4, 2.4));
  k.add(PAL.outline, blk(-5.5, 5.5, -7, -2.5, -2.4, 2.4));
  k.add(PAL.concrete, blk(-40, 40, -9.2, -7, -30, 30));
  k.add(PAL.concrete, blk(-6, 6, -9.2 - 0.3, -7.2, 8, 60));              // the flame trench's walls
  // water tower and a lamp mast round the pad
  k.add(PAL.steelDark, cy(0.5, 0.5, 30, 50, 6, -40, 'y', 6)); k.add(PAL.concrete, cy(5, 5, 6, 50, 24, -40, 'y', 12));
  k.add(PAL.steel, cy(0.4, 0.4, 40, -45, 11, 35, 'y', 6));
  k.build(g);
  return g;
}

/** how high the rocket has climbed (metres) t seconds after the boosters light: slow at first */
export const liftAt = (t) => (t > 0.6 ? 0.5 * 2.2 * (t - 0.6) ** 2 : 0);

export function buildLaunch() {
  const group = new THREE.Group();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 24, 16), daySkyMaterial()); sky.frustumCulled = false; sky.renderOrder = -10; group.add(sky);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2), coastMaterial()); ground.position.y = -9.25; group.add(ground);
  const tower = buildTower(); group.add(tower);
  const rocket = buildRocket(); group.add(rocket);
  // flames: one plume under each booster
  const fmat = flameMaterial(0xff9a3c);
  const cone = new THREE.ConeGeometry(1, 1, 14, 1, true).rotateX(Math.PI).translate(0, -0.5, 0);
  const plumes = [-1, 1].map((s) => { const m = new THREE.Mesh(cone, fmat); m.position.set(s * 3.35, -1.2, 0); rocket.add(m); return m; });
  // smoke and steam: puffs that roll out sideways along the ground and climb behind the rocket
  const NP = 90, r = rng(1977);
  const puffMat = partMaterial(0xe4e0d8, { id: 0 });
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), puffMat, NP); puffs.frustumCulled = false; group.add(puffs);
  const seeds = Array.from({ length: NP }, (_, i) => ({ a: r() * TAU, sp: 3 + r() * 7, up: r() * 2, s: 1.6 + r() * 2.6, d: r() * 1.5, side: i % 3 === 0, grey: 0.72 + r() * 0.28, e: i % 2 ? 1 : -1 }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  return {
    group, rocket, sky,
    /** t = seconds after the boosters light */
    set({ t = 0 } = {}) {
      const lift = liftAt(t);
      rocket.position.y = lift;
      fmat.uniforms.uPower.value = t > 0 ? Math.min(1, t * 3) : 0;
      for (const pl of plumes) { pl.visible = t > 0; const L = 24 + Math.min(lift, 40) * 0.9; pl.scale.set(2.3, L, 2.3); }
      seeds.forEach((s, i) => {
        const age = t - s.d;
        if (age <= 0) { p.set(0, -9999, 0); sc.setScalar(0.001); }
        else {
          // smoke and steam roll out of the flame trench both ways along the ground (east and west); some boils up round the pad
          const dist = s.sp * Math.sqrt(age) * 2.4;
          const dir = s.side ? s.a : (s.e > 0 ? 0 : Math.PI) + (s.a - Math.PI) * 0.22;
          p.set(Math.cos(dir) * dist * (s.side ? 0.5 : 1), -7 + s.up + age * (s.side ? 2.2 : 0.9), Math.sin(dir) * dist * (s.side ? 0.5 : 0.6) - 4);
          sc.setScalar(s.s * (0.5 + Math.min(1.4, age * 0.4)));
        }
        q.setFromAxisAngle(p.clone().normalize(), i);
        puffs.setMatrixAt(i, m4.compose(p, q, sc)); puffs.setColorAt(i, col.setScalar(s.grey));
      });
      puffs.instanceMatrix.needsUpdate = true; if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true;
    },
  };
}
