// The bedroom at night: a bed, a bedside table with a lamp, a window with the night sky,
// curtains, a framed print, a shelf, a wardrobe, a rug, a plant. Sizes in metres, floor y = 0.
// The person sits on the edge of the bed at ROOM.seat, facing +z.
import * as THREE from 'three';
import { PAL, surfaceMaterial } from './materials.js';
import { Kit, blk, cy, bx, barGeo, ball, pipeGeo, rng } from './geo.js';

export const ROOM = {
  seat: [-0.35, 0, 0.3],          // where the person sits (feet on the floor)
  lamp: [-1.42, 1.0, 0.8],        // the bulb
  x0: -1.75, x1: 2.3, back: -1.15,
};

export function buildRoom() {
  const group = new THREE.Group();
  const k = new Kit();
  const surf = (mat, geo) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; group.add(m); return m; };
  const { x0, x1, back } = ROOM;
  // ---- floor, walls (the back wall is built round the window hole) ----
  surf(surfaceMaterial(PAL.floor, { kind: 'plank', cell: [1.2, 0.16], line: PAL.floorLine, lineW: 0.006 }), blk(x0 - 1, x1 + 1, -0.1, 0, back - 1, 4));
  const wall = surfaceMaterial(PAL.wall, { kind: 'tile', cell: [0.14, 10], line: PAL.wallLow, lineW: 0.035 });   // faint wallpaper stripes
  const wx0 = -1.05, wx1 = 0.35, wy0 = 1.05, wy1 = 2.05;
  surf(wall, blk(x0, wx0, 0, 2.7, back - 0.1, back));
  surf(wall, blk(wx1, x1, 0, 2.7, back - 0.1, back));
  surf(wall, blk(wx0, wx1, 0, wy0, back - 0.1, back));
  surf(wall, blk(wx0, wx1, wy1, 2.7, back - 0.1, back));
  surf(wall, blk(x0 - 0.1, x0, 0, 2.7, back - 0.1, 4));          // left wall
  surf(wall, blk(x1, x1 + 0.1, 0, 2.7, back - 0.1, 4));          // right wall
  k.add(PAL.frameWhite, blk(x0, x1, 0, 0.09, back, back + 0.018));                          // skirting boards
  k.add(PAL.frameWhite, blk(x0, x0 + 0.018, 0, 0.09, back, 4));
  k.add(PAL.frameWhite, blk(x1 - 0.018, x1, 0, 0.09, back, 4));
  k.add(PAL.frameWhite, blk(x0, x1, 2.62, 2.7, back, back + 0.06));                          // cornice

  // ---- the window: frame, sill, the night outside, curtains ----
  for (const [a, b, c, d] of [[wx0, wx1, wy0 - 0.05, wy0], [wx0, wx1, wy1, wy1 + 0.05], [wx0 - 0.05, wx0, wy0 - 0.05, wy1 + 0.05], [wx1, wx1 + 0.05, wy0 - 0.05, wy1 + 0.05]]) k.add(PAL.frameWhite, blk(a, b, c, d, back - 0.1, back + 0.03));
  k.add(PAL.frameWhite, blk((wx0 + wx1) / 2 - 0.025, (wx0 + wx1) / 2 + 0.025, wy0, wy1, back - 0.08, back - 0.03));   // middle bar
  k.add(PAL.frameWhite, blk(wx0, wx1, (wy0 + wy1) / 2 + 0.1, (wy0 + wy1) / 2 + 0.14, back - 0.08, back - 0.03));
  k.add(PAL.frameWhite, blk(wx0 - 0.1, wx1 + 0.1, wy0 - 0.08, wy0 - 0.04, back, back + 0.12));                      // sill
  // outside: sky, moon, far rooftops with a few warm windows
  k.add(PAL.sky, blk(wx0 - 1, wx1 + 1, wy0 - 1, wy1 + 1.2, back - 2.6, back - 2.5), { emissive: 0.25, dark: 1 }, 'sky');
  k.add(PAL.moon, ball(0.11, wx0 + 0.35, wy1 + 0.05, back - 2.4, 12), { emissive: 0.9, dark: 1 }, 'moon');
  const r = rng(5);
  for (let i = 0; i < 9; i++) {
    const bx0 = wx0 - 0.9 + i * 0.36, h = 0.2 + r() * 0.55, z = back - 2.0 - r() * 0.3;
    k.add(0x10142a, blk(bx0, bx0 + 0.32, wy0 - 1, wy0 - 0.5 + h, z - 0.1, z));
    for (let j = 0; j < 3; j++) if (r() < 0.45) { const wy = wy0 - 0.55 + h - 0.08 - j * 0.1, wxx = bx0 + 0.05 + r() * 0.2; k.add(0xffc860, blk(wxx, wxx + 0.035, wy, wy + 0.04, z, z + 0.01), { emissive: 0.6, dark: 1 }, 'lit'); }
  }
  for (let i = 0; i < 30; i++) k.add(0xe8e8ff, blk(0, 0.012, 0, 0.012, 0, 0.01).translate(wx0 - 0.8 + r() * 2.8, wy0 + 0.3 + r() * 1.4, back - 2.48), { emissive: 0.7, dark: 1 }, 'star');
  // curtains: folds as alternating light and dark strips, and a rail
  k.add(PAL.lampBase, cy(0.015, 0.015, wx1 - wx0 + 0.9, (wx0 + wx1) / 2, wy1 + 0.18, back + 0.08, 'x', 6));
  for (const [cx0, cx1] of [[wx0 - 0.42, wx0 + 0.06], [wx1 - 0.06, wx1 + 0.42]]) for (let i = 0; i < 6; i++) {
    const a = cx0 + ((cx1 - cx0) / 6) * i, b = a + (cx1 - cx0) / 6;
    k.add(i % 2 ? PAL.curtainDark : PAL.curtain, blk(a, b, 0.55, wy1 + 0.16, back + 0.06 + (i % 2) * 0.03, back + 0.1 + (i % 2) * 0.03));
  }

  // ---- the bed (head against the left wall): frame, mattress, sheet, duvet, pillows ----
  const bz0 = -1.1, bz1 = 0.38, bx0 = x0 + 0.02, bx1 = 0.55;
  k.add(PAL.bedWood, blk(bx0, bx1, 0.1, 0.3, bz0, bz1));
  for (const [x, z] of [[bx0 + 0.05, bz0 + 0.05], [bx0 + 0.05, bz1 - 0.05], [bx1 - 0.05, bz0 + 0.05], [bx1 - 0.05, bz1 - 0.05]]) k.add(PAL.bedWood, blk(x - 0.04, x + 0.04, 0, 0.1, z - 0.04, z + 0.04));
  k.add(PAL.bedWood, blk(bx0, bx0 + 0.07, 0, 1.05, bz0, bz1));                                           // headboard
  k.add(PAL.bedWood, blk(bx0 + 0.07, bx0 + 0.1, 0.7, 1.0, bz0 + 0.06, bz1 - 0.06));
  k.add(PAL.sheet, blk(bx0 + 0.08, bx1 - 0.02, 0.3, 0.47, bz0 + 0.02, bz1 - 0.02));                     // mattress + sheet
  k.add(PAL.duvet, blk(bx0 + 0.55, bx1 + 0.015, 0.47, 0.54, bz0, bz1 + 0.015));                         // duvet on top, folded back
  k.add(PAL.duvetDark, blk(bx0 + 0.45, bx0 + 0.6, 0.47, 0.6, bz0, bz1 + 0.02));                          // the fold
  k.add(PAL.duvet, blk(bx1 - 0.005, bx1 + 0.03, 0.3, 0.535, bz0, bz1 + 0.015));                           // hanging over the end
  k.add(PAL.duvet, blk(bx0 + 0.45, bx1 + 0.025, 0.3, 0.53, bz1 + 0.012, bz1 + 0.04));                     // and over the front edge
  for (const z of [-0.75, -0.2]) { k.add(PAL.pillow, blk(bx0 + 0.12, bx0 + 0.42, 0.47, 0.62, z - 0.26, z + 0.26)); k.add(0xd0ccc0, blk(bx0 + 0.13, bx0 + 0.41, 0.62, 0.64, z - 0.2, z + 0.2)); }

  // ---- bedside table, lamp, book, glass of water, a charging cable ----
  const tx0 = x0 + 0.03, tx1 = x0 + 0.5, tz0 = 0.5, tz1 = 0.98;
  k.add(PAL.table, blk(tx0, tx1, 0.55, 0.6, tz0, tz1));
  k.add(PAL.table, blk(tx0 + 0.02, tx1 - 0.02, 0.06, 0.55, tz0 + 0.02, tz1 - 0.02));
  k.add(0x6e5034, blk(tx0 + 0.04, tx1 - 0.04, 0.3, 0.5, tz1 - 0.02, tz1));
  k.add(PAL.pin, blk((tx0 + tx1) / 2 - 0.04, (tx0 + tx1) / 2 + 0.04, 0.39, 0.41, tz1, tz1 + 0.02));
  for (const [x, z] of [[tx0 + 0.04, tz0 + 0.04], [tx0 + 0.04, tz1 - 0.04], [tx1 - 0.04, tz0 + 0.04], [tx1 - 0.04, tz1 - 0.04]]) k.add(0x6e5034, blk(x - 0.02, x + 0.02, 0, 0.06, z - 0.02, z + 0.02));
  const [lx, ly, lz] = ROOM.lamp;
  k.add(PAL.lampBase, cy(0.07, 0.08, 0.04, lx, 0.62, lz, 'y', 12));
  k.add(PAL.lampBase, cy(0.012, 0.012, 0.3, lx, 0.78, lz, 'y', 6));
  k.add(PAL.lampShade, cy(0.09, 0.15, 0.2, lx, ly + 0.02, lz, 'y', 14), { emissive: 0.7, dark: 1 }, 'shade');
  k.add(PAL.book2, blk(tx0 + 0.25, tx0 + 0.42, 0.6, 0.63, tz0 + 0.06, tz0 + 0.3));
  k.add(PAL.paper, blk(tx0 + 0.255, tx0 + 0.415, 0.6, 0.625, tz0 + 0.07, tz0 + 0.29));
  k.add(PAL.glass, cy(0.03, 0.028, 0.11, tx1 - 0.1, 0.655, tz1 - 0.12, 'y', 10));
  k.add(0x2a2e38, pipeGeo([[tx0 + 0.3, 0.605, tz1 - 0.05], [tx0 + 0.36, 0.605, tz1 - 0.2], [tx1 - 0.01, 0.605, tz1 - 0.3], [tx1 + 0.01, 0.3, tz1 - 0.3], [tx1 + 0.02, 0.012, tz1 - 0.2]], 0.012));

  // ---- a framed print on the back wall, a shelf with books, a wardrobe, a plant, a rug ----
  const px0 = 0.8, px1 = 1.4, py0 = 1.25, py1 = 1.95;
  for (const [a, b, c, d] of [[px0, px1, py0, py0 + 0.04], [px0, px1, py1 - 0.04, py1], [px0, px0 + 0.04, py0, py1], [px1 - 0.04, px1, py0, py1]]) k.add(PAL.lampBase, blk(a, b, c, d, back, back + 0.04));
  k.add(0xe8dcc0, blk(px0 + 0.04, px1 - 0.04, py0 + 0.04, py1 - 0.04, back, back + 0.015));
  k.add(0xd98a4a, ball(0.09, (px0 + px1) / 2 + 0.08, py1 - 0.22, back + 0.02, 10));                    // a sun over hills, made up
  k.add(0x5a8a6a, blk(px0 + 0.06, px1 - 0.06, py0 + 0.06, py0 + 0.24, back + 0.015, back + 0.03));
  k.add(0x3f6a5a, blk(px0 + 0.06, px0 + 0.3, py0 + 0.24, py0 + 0.33, back + 0.015, back + 0.03));
  k.add(PAL.table, blk(x1 - 0.28, x1, 1.45, 1.48, -0.2, 0.7));                                           // shelf on the right wall
  const cols = [PAL.book, PAL.book2, PAL.book3, 0xd8c08a, PAL.book, 0x8a4a6a, PAL.book3, PAL.book2];
  for (let i = 0; i < 8; i++) { const z = -0.15 + i * 0.07, h = 0.18 + ((i * 7) % 5) * 0.02; k.add(cols[i], blk(x1 - 0.24, x1 - 0.05, 1.48, 1.48 + h, z, z + 0.055)); }
  k.add(PAL.terracotta, cy(0.07, 0.055, 0.1, x1 - 0.14, 1.53, 0.6, 'y', 10));
  for (let i = 0; i < 6; i++) { const a = i * 1.1; k.add(i % 2 ? PAL.plant : PAL.plantDark, barGeo([x1 - 0.14, 1.57, 0.6], [x1 - 0.14 + Math.cos(a) * 0.12, 1.75 + (i % 3) * 0.05, 0.6 + Math.sin(a) * 0.12], 0.04, 0.015)); }
  // wardrobe
  k.add(PAL.wardrobe, blk(x1 - 0.6, x1, 0, 2.1, -1.1, -0.1));
  k.add(0x6c5c48, blk(x1 - 0.62, x1 - 0.6, 0.05, 2.05, -1.08, -0.61)); k.add(0x6c5c48, blk(x1 - 0.62, x1 - 0.6, 0.05, 2.05, -0.59, -0.12));
  for (const z of [-0.66, -0.54]) k.add(PAL.pin, blk(x1 - 0.65, x1 - 0.62, 1.0, 1.2, z - 0.01, z + 0.01));
  // tall plant in the back corner
  k.add(PAL.terracotta, cy(0.17, 0.13, 0.36, 0.85, 0.18, back + 0.3, 'y', 12));
  for (let i = 0; i < 9; i++) { const a = i * 0.7, h = 0.7 + (i % 4) * 0.14; k.add(i % 2 ? PAL.plant : PAL.plantDark, barGeo([0.85, 0.36, back + 0.3], [0.85 + Math.cos(a) * 0.3, h, back + 0.3 + Math.sin(a) * 0.22], 0.09, 0.03)); }
  // rug with a border, a pair of slippers
  k.add(PAL.rugEdge, blk(-1.0, 1.3, 0, 0.018, 0.5, 2.1));
  k.add(PAL.rug, blk(-0.92, 1.22, 0.018, 0.026, 0.58, 2.02));
  for (const x of [0.5, 0.68]) { k.add(0x7a8ab0, blk(x, x + 0.11, 0.026, 0.07, 1.15, 1.42)); k.add(0x5a6a90, blk(x, x + 0.11, 0.07, 0.09, 1.15, 1.25)); }
  k.build(group);
  return { group };
}
