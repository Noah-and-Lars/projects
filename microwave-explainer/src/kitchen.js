// The kitchen round the microwave: worktop, tiled wall, cupboards above and below, and the
// things that live on a worktop. Sizes in centimetres. The worktop's top is at y = -1
// (the oven's feet stand on it) and the wall behind is at z = -30.
import * as THREE from 'three';
import { PAL, surfaceMaterial } from './materials.js';
import { TAU, Kit, bx, blk, cy, ball, barGeo, pipeGeo, rng } from './geo.js';

const TOP = -1, WALL = -30, FLOOR = -92;

export function buildKitchen() {
  const group = new THREE.Group();
  const k = new Kit();
  const flat = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; group.add(m); return m; };

  // ---- room ----
  flat(blk(-176, 176, TOP, 54, WALL - 1, WALL), surfaceMaterial(PAL.tile, { kind: 'plank', cell: [15, 7.5], line: PAL.grout, lineW: 0.55 }));
  flat(blk(-176, 176, TOP - 4, TOP, WALL, 33), surfaceMaterial(PAL.wood, { kind: 'plank', cell: [46, 8], line: PAL.woodDark, lineW: 0.4 }));
  flat(blk(-260, 260, FLOOR - 1, FLOOR, WALL, 300), surfaceMaterial(PAL.floor, { kind: 'tile', cell: [30, 30], line: 0x5a5448, lineW: 0.8 }));
  k.add(PAL.wall, blk(-176, 176, 54, 150, WALL - 1, WALL));
  k.add(PAL.wall, blk(-177, -176, FLOOR, 150, WALL, 300));
  k.add(PAL.wall, blk(176, 177, FLOOR, 150, WALL, 300));
  k.add(0xf3eee2, blk(-177, 177, 150, 151, WALL, 300));

  // ---- cupboards: five below the worktop and five above, a tall larder on the left, a fridge on the right ----
  k.add(PAL.carcass, blk(-112.5, 112.5, -88, TOP - 4, WALL, 30));
  k.add(PAL.handle, blk(-112.5, 112.5, FLOOR, -88, WALL, 26));
  k.add(PAL.carcass, blk(-112.5, 112.5, 56, 126, WALL, 4));
  k.add(PAL.lamp, blk(-108, 108, 54.4, 56, -3, 1), { emissive: 0.7 }, 'strip');          // light strip under the wall cupboards
  for (let i = 0; i < 5; i++) {
    const x0 = -112.5 + i * 45 + 0.7, x1 = x0 + 45 - 1.4;
    // drawer, door, their sunken panels and handles
    k.add(PAL.cabinet, blk(x0, x1, -17, -6.5, 30, 32));
    k.add(PAL.cabinetDark, blk(x0 + 4, x1 - 4, -15, -8.5, 32, 32.3));
    k.add(PAL.handle, blk(x0 + 14, x1 - 14, -12.6, -11.2, 32.3, 34));
    k.add(PAL.cabinet, blk(x0, x1, -87, -18.5, 30, 32));
    k.add(PAL.cabinetDark, blk(x0 + 5, x1 - 5, -82, -23.5, 32, 32.3));
    k.add(PAL.handle, blk(i % 2 ? x0 + 2.4 : x1 - 3.8, i % 2 ? x0 + 3.8 : x1 - 2.4, -34, -22, 32.3, 34));
    k.add(PAL.cabinet, blk(x0, x1, 56.7, 125.3, 4, 6));
    k.add(PAL.cabinetDark, blk(x0 + 5, x1 - 5, 62, 120, 6, 6.3));
    k.add(PAL.handle, blk(i % 2 ? x0 + 2.4 : x1 - 3.8, i % 2 ? x0 + 3.8 : x1 - 2.4, 60, 72, 6.3, 8));
  }
  // larder
  k.add(PAL.carcass, blk(-176, -112.5, FLOOR, 126, WALL, 30));
  k.add(PAL.cabinet, blk(-175, -113.4, -87, 125.3, 30, 32));
  k.add(PAL.cabinetDark, blk(-169, -119.4, -80, 118, 32, 32.3));
  k.add(PAL.handle, blk(-118, -116.6, 4, 24, 32.3, 34));
  // fridge
  k.add(PAL.fridge, blk(113.5, 176, FLOOR + 2, 96, WALL, 32));
  k.add(PAL.fridge, blk(114.3, 175.2, FLOOR + 4, -22, 32, 34), null, 'fridgeDoor');
  k.add(PAL.fridge, blk(114.3, 175.2, -20, 95, 32, 34), null, 'fridgeDoor');
  k.add(PAL.handle, blk(117.5, 119.3, -48, -26, 34, 36));
  k.add(PAL.handle, blk(117.5, 119.3, -14, 30, 34, 36));
  k.add(PAL.carcass, blk(113.5, 176, 98, 126, WALL, 30));

  // ---- wall socket and the oven's cable ----
  k.add(PAL.socket, blk(34, 46, 10, 22, WALL, WALL + 0.8));
  k.add(PAL.cabinetDark, blk(42.2, 44.6, 17, 20, WALL + 0.8, WALL + 1.2));
  k.add(PAL.black, blk(36.2, 41, 12, 17.5, WALL + 0.8, WALL + 4));
  k.add(PAL.black, pipeGeo([[22, 3, -23], [22, 1.2, -26.2], [38.6, 1.2, -26.6], [38.6, 12.2, -26.6]], 1.3));

  // ---- on the worktop, left of the oven ----
  // mug
  k.add(PAL.pot, cy(3.6, 3.3, 8, -36, TOP + 4, 15));
  k.add(PAL.pot, pipeGeo([[-39, TOP + 6.4, 15], [-42, TOP + 6, 15], [-42, TOP + 2.6, 15], [-39, TOP + 2.2, 15]], 1.1));
  // kettle
  { const x = -47, z = 4;
    k.add(PAL.black, cy(9, 9, 1.6, x, TOP + 0.8, z, 'y', 16));
    k.add(PAL.kettle, cy(6.6, 8.6, 17, x, TOP + 10.1, z, 'y', 16));
    k.add(PAL.kettle, cy(6.2, 6.2, 1.2, x, TOP + 19.2, z, 'y', 16), null, 'lid');
    k.add(PAL.black, cy(1.3, 1.3, 1.4, x, TOP + 20.5, z));
    k.add(PAL.kettle, bx(5, 3, 3.4, x + 8, TOP + 16.4, z, [0, 0, 0.5]), null, 'lid');
    k.add(PAL.black, pipeGeo([[x - 6.4, TOP + 17.4, z], [x - 11.4, TOP + 16.4, z], [x - 11.4, TOP + 6.5, z], [x - 8, TOP + 5, z]], 1.7));
    k.add(PAL.wave, blk(x - 0.8, x + 0.8, TOP + 4, TOP + 13, z + 7.5, z + 8.3)); }                 // water window
  // jar of spoons
  { const x = -72, z = -14;
    k.add(PAL.pot, cy(5.4, 4.6, 13, x, TOP + 6.5, z));
    k.add(PAL.wood, barGeo([x - 1, TOP + 8, z], [x - 5, TOP + 27, z - 2], 1.3));
    k.add(PAL.wood, bx(3.6, 5.4, 1.2, x - 5.6, TOP + 28.6, z - 2.2, [0, 0, 0.2]));
    k.add(PAL.woodDark, barGeo([x + 1.5, TOP + 8, z + 1], [x + 4.5, TOP + 25, z], 1.3));
    k.add(PAL.woodDark, bx(4.4, 6, 1.2, x + 5, TOP + 27, z, [0, 0, -0.18]));
    k.add(PAL.steel, barGeo([x, TOP + 8, z - 1.5], [x + 0.6, TOP + 23, z - 3], 0.8));
    k.add(PAL.steel, ball(2.3, x + 0.8, TOP + 25, z - 3.2, 8)); }
  // chopping board leaning on the wall, and three spice jars
  k.add(PAL.woodDark, bx(27, 38, 1.8, -84, TOP + 18.6, WALL + 4.4, [-0.17, 0, 0]));
  for (let i = 0; i < 3; i++) { const x = -39 + i * 5.6, z = -22;
    k.add([0xb9603a, 0x8a9a3a, 0xd9b24a][i], cy(2.2, 2.2, 6, x, TOP + 3, z), null);
    k.add(PAL.handle, cy(2.3, 2.3, 1.6, x, TOP + 6.8, z)); }

  // ---- right of the oven ----
  // toaster
  { const x = 62, z = 2;
    k.add(PAL.toaster, blk(x - 14, x + 14, TOP + 1.2, TOP + 17, z - 8, z + 8));
    k.add(PAL.handle, blk(x - 14.3, x + 14.3, TOP, TOP + 1.6, z - 8.3, z + 8.3));
    k.add(PAL.black, blk(x - 10.5, x + 10.5, TOP + 17, TOP + 17.3, z - 4.6, z - 1.4));
    k.add(PAL.black, blk(x - 10.5, x + 10.5, TOP + 17, TOP + 17.3, z + 1.4, z + 4.6));
    k.add(PAL.handle, blk(x - 16.2, x - 14, TOP + 11, TOP + 13, z - 2.2, z + 2.2));
    k.add(PAL.handle, cy(1.6, 1.6, 1, x - 14.5, TOP + 5, z + 4, 'x')); }
  // plant
  { const x = 92, z = -13, r = rng(7);
    k.add(PAL.terracotta, cy(7.6, 5.6, 11, x, TOP + 5.5, z));
    k.add(PAL.terracotta, cy(8.2, 8.2, 2, x, TOP + 11, z), null, 'potRim');
    k.add(0x4a3626, cy(7, 7, 0.6, x, TOP + 12, z));
    for (let i = 0; i < 9; i++) {
      const a = r() * TAU, l = 9 + r() * 12, out = 3 + r() * 9;
      const tip = [x + Math.cos(a) * out, TOP + 12 + l, z + Math.sin(a) * out * 0.6];
      k.add(PAL.leafDark, barGeo([x + Math.cos(a) * 2, TOP + 12, z + Math.sin(a) * 2], tip, 0.8));
      k.add(i % 2 ? PAL.leaf : PAL.leafDark, bx(5 + r() * 3, 2.6, 5 + r() * 3, tip[0], tip[1], tip[2], [r() - 0.5, r() * 3, r() - 0.5]));
    } }
  // fruit bowl
  { const x = -92, z = 8;
    k.add(PAL.socket, cy(11.5, 6.5, 6, x, TOP + 3, z, 'y', 16));
    k.add(PAL.carrot, ball(3.8, x - 4, TOP + 7.4, z + 1));
    k.add(PAL.carrot, ball(3.8, x + 4, TOP + 7.2, z - 2), null);
    k.add(PAL.red, ball(3.5, x + 1, TOP + 8.2, z + 4.5));
    k.add(PAL.yellow, bx(12, 2.6, 2.8, x, TOP + 10.6, z - 1, [0, 0.5, 0.18])); }

  const M = k.build(group);
  return { group, M };
}
