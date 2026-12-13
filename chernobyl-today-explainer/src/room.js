// Indoor sets, each built far away from the plant so they never show up in its shots:
//   buildDecisionRoom()  -> a modern emergency room: wall of screens, long table, rows of desks
//   buildPressRoom()     -> a plain lectern for a leader's live address
// Both are generic. No real building, emblem or seal is copied.
import * as THREE from 'three';
import { PAL, partMaterial } from './materials.js';
import { rng, Kit, bx, blk, cy, box, put } from './geo.js';

import { ROOM_AT, PRESS_AT } from './timeline.js';
export { ROOM_AT, PRESS_AT };

export function buildDecisionRoom() {
  const g = new THREE.Group(); g.position.set(...ROOM_AT);
  const k = new Kit(), r = rng(21);
  const W = 22, D = 15, Ht = 6;
  k.add(0x2b303b, blk(-W / 2, W / 2, -0.3, 0.04, -D / 2, D / 2));                           // carpet (4 cm above the ground outside)
  for (let x = -W / 2 + 1; x < W / 2; x += 2) for (let z = -D / 2 + 1; z < D / 2; z += 2) if ((Math.round(x) + Math.round(z)) % 4 === 0) k.add(0x30353f, blk(x, x + 1.96, 0.04, 0.06, z, z + 1.96));
  k.add(0x1d2029, blk(-W / 2, W / 2, 0, Ht, -D / 2 - 0.3, -D / 2));                         // screen wall
  k.add(0x252a35, blk(-W / 2 - 0.3, -W / 2, 0, Ht, -D / 2, D / 2)); k.add(0x252a35, blk(W / 2, W / 2 + 0.3, 0, Ht, -D / 2, D / 2));
  for (let z = -D / 2 + 2; z < D / 2; z += 3) for (const s of [-1, 1]) k.add(0x30364a, blk(s * (W / 2) - 0.12, s * (W / 2) + 0.12, 0.6, Ht - 0.6, z, z + 2.4));      // acoustic panels
  k.add(0x1b1e26, blk(-W / 2, W / 2, Ht, Ht + 0.3, -D / 2, D / 2 + 6));                       // ceiling
  k.add(0x252a35, blk(-W / 2, W / 2, 0, Ht, D / 2 + 6, D / 2 + 6.3)); k.add(0x2b303b, blk(-W / 2, W / 2, -0.3, 0.02, D / 2, D / 2 + 6));
  // ---- the video wall: a big map in the middle, feeds and charts either side ----
  const sx0 = -8.4, sy0 = 1.5, sw = 16.8, sh = 3.9, sz = -D / 2 + 0.06;
  k.add(PAL.outline, blk(sx0 - 0.2, sx0 + sw + 0.2, sy0 - 0.2, sy0 + sh + 0.2, sz - 0.05, sz));
  // Every picture on the wall sits a few centimetres in front of the one behind it. (Two flat things at
  // exactly the same depth fight over the same pixels and flicker when the camera moves.)
  const LAYER = { land: 1, site: 4, plume: 2, plume2: 3, rec: 2, feedGlow: 2, barsR: 2, barsY: 2, barsG: 2, rowsA: 2, rowsR: 2, rowsG: 2 };
  const scr = (c, x0, x1, y0, y1, name, e = 0.6) => k.add(c, blk(sx0 + x0, sx0 + x1, sy0 + y0, sy0 + y1, sz, sz + 0.04 + (LAYER[name] ?? 0) * 0.03), { emissive: e }, name);
  scr(0x16304a, 5.0, 11.8, 0.1, 3.8, 'map', 0.5);                                           // the map
  for (let i = 0; i < 16; i++) scr(0x27506e, 5.3 + r() * 5.6, 5.3 + r() * 5.6 + 0.5 + r(), 0.4 + r() * 3, 0.4 + r() * 3 + 0.3 + r() * 0.5, 'land', 0.55);
  scr(PAL.hot, 8.1, 8.5, 2.0, 2.4, 'site', 0.95);                                           // the plant
  scr(PAL.orange, 8.4, 9.6, 2.3, 2.9, 'plume', 0.7); scr(PAL.yellow, 9.3, 10.6, 2.7, 3.4, 'plume2', 0.6);      // forecast plume
  // left column: camera feeds (2 x 2)
  const feedC = [0x3a4a3a, 0x4a4038, 0x2e3b4a, 0x403a4a];
  for (let i = 0; i < 4; i++) { const x = 0.1 + (i % 2) * 2.45, y = 2.0 + Math.floor(i / 2) * -1.9; scr(feedC[i], x, x + 2.35, y, y + 1.8, 'feed' + i, 0.5); scr(PAL.red, x + 0.1, x + 0.25, y + 1.55, y + 1.7, 'rec', 0.95); }
  scr(PAL.ember, 1.0, 1.5, 2.6, 3.0, 'feedGlow', 0.95);
  // right column: dose-rate chart, a table of readings, a clock strip
  scr(0x14202e, 11.9, 16.7, 2.0, 3.8, 'chart', 0.4);
  for (let i = 0; i < 12; i++) scr(i > 7 ? PAL.red : i > 4 ? PAL.yellow : PAL.green, 12.1 + i * 0.38, 12.38 + i * 0.38, 2.15, 2.3 + (0.1 + i * i * 0.011), 'bars' + (i > 7 ? 'R' : i > 4 ? 'Y' : 'G'), 0.85);
  scr(0x14202e, 11.9, 16.7, 0.1, 1.9, 'table', 0.4);
  for (let i = 0; i < 6; i++) { scr(0x9fb4c8, 12.1, 14.2 - (i % 3) * 0.4, 1.6 - i * 0.26, 1.72 - i * 0.26, 'rowsA', 0.7); scr(i < 2 ? PAL.red : PAL.green, 15.2, 16.4, 1.6 - i * 0.26, 1.72 - i * 0.26, i < 2 ? 'rowsR' : 'rowsG', 0.85); }
  // ---- the long table, with screens set into it and chairs round it ----
  k.add(0x3a3026, blk(-5.2, 5.2, 0.86, 0.98, 1.6, 4.4)); k.add(0x241d18, blk(-4.8, 4.8, 0, 0.86, 2.4, 3.6));
  for (let x = -4.4; x <= 4.4; x += 2.2) for (const z of [2.0, 4.0]) { k.add(PAL.charcoal, bx(0.5, 0.03, 0.36, x, 1.0, z)); k.add(PAL.screen, bx(0.46, 0.3, 0.03, x, 1.16, z + (z < 3 ? 0.2 : -0.2), [z < 3 ? 0.3 : -0.3, 0, 0]), { emissive: 0.7 }, 'laptops'); }
  const chairs = [];
  for (let x = -4.4; x <= 4.4; x += 2.2) for (const z of [1.1, 4.9]) chairs.push([x, z]);
  chairs.push([-6.0, 3.0], [6.0, 3.0]);
  for (const [x, z] of chairs) { k.add(PAL.charcoal, bx(0.62, 0.12, 0.62, x, 0.5, z)); k.add(PAL.charcoal, bx(0.1, 0.44, 0.1, x, 0.22, z)); }
  for (const [x, z] of chairs) { const back = Math.abs(x) > 5.5 ? bx(0.12, 0.8, 0.6, x + Math.sign(x) * 0.34, 0.96, z) : bx(0.6, 0.8, 0.12, x, 0.96, z + (z < 3 ? -0.34 : 0.34)); k.add(0x2a2f3a, back); }
  // ---- two rows of operator desks facing the wall ----
  const desks = [];
  for (const z of [-3.4, -0.9]) for (let x = -7.5; x <= 7.5; x += 3) {
    desks.push([x, z]);
    k.add(0x3a404e, bx(2.6, 0.08, 1.0, x, 0.8, z)); k.add(0x2a2f3a, bx(2.6, 0.74, 0.08, x, 0.4, z - 0.46));
    for (const dx of [-0.7, 0.05, 0.8]) { k.add(PAL.charcoal, bx(0.7, 0.46, 0.05, x + dx, 1.22, z - 0.3)); k.add([PAL.screen, 0x9fe0b0, 0xffc98a][Math.round((dx + 0.7) / 0.75)], bx(0.62, 0.38, 0.03, x + dx, 1.22, z - 0.26), { emissive: 0.65 }, 'mon' + Math.round((dx + 0.7) / 0.75)); k.add(PAL.charcoal, bx(0.08, 0.2, 0.08, x + dx, 0.92, z - 0.3)); }
    k.add(PAL.charcoal, bx(0.6, 0.1, 0.6, x, 0.5, z + 0.8)); k.add(0x2a2f3a, bx(0.6, 0.7, 0.1, x, 0.9, z + 1.1));
  }
  // ceiling: light strips and a row of clocks above the wall
  for (let z = -5; z <= 6; z += 3.6) k.add(PAL.lamp, bx(W - 4, 0.1, 0.4, 0, Ht - 0.1, z), { emissive: 0.9 }, 'strips');
  for (let i = 0; i < 4; i++) { k.add(PAL.outline, bx(1.5, 0.5, 0.08, -4.5 + i * 3, 5.75, sz)); k.add(PAL.red, bx(1.2, 0.26, 0.03, -4.5 + i * 3, 5.75, sz + 0.05), { emissive: 0.9 }, 'clocks'); }
  const mats = k.build(g);
  return { group: g, mats, chairs, desks, W, D };
}

export function buildPressRoom() {
  const g = new THREE.Group(); g.position.set(...PRESS_AT);
  const k = new Kit();
  k.add(0x30303a, blk(-7, 7, -0.3, 0.04, -4, 7));
  // a plain dark-blue curtain in folds
  for (let x = -7; x < 7; x += 0.7) k.add(Math.round(x / 0.7) % 2 ? 0x1f2c4a : 0x263558, blk(x, x + 0.7, 0, 5.4, -4.2 - (Math.round(x / 0.7) % 2) * 0.12, -4));
  k.add(0x1b1e26, blk(-7, 7, 5.4, 5.7, -4.2, 12)); k.add(0x22252e, blk(-7.3, -7, 0, 5.4, -4.2, 12)); k.add(0x22252e, blk(7, 7.3, 0, 5.4, -4.2, 12)); k.add(0x30303a, blk(-7, 7, -0.3, 0.02, 7, 12)); k.add(0x22252e, blk(-7, 7, 0, 5.4, 12, 12.3));
  // lectern with two microphones; a plain panel on the front (no emblem)
  k.add(0x3a2d22, bx(1.3, 1.15, 0.6, 0, 0.58, 0.3)); k.add(0x4a3a2c, bx(1.5, 0.08, 0.8, 0, 1.2, 0.3, [0.25, 0, 0])); k.add(0x55473a, bx(0.7, 0.5, 0.04, 0, 0.7, 0.62));
  for (const s of [-1, 1]) { k.add(PAL.charcoal, cy(0.02, 0.02, 0.5, s * 0.22, 1.5, 0.4, 'y', 4)); k.add(PAL.charcoal, bx(0.07, 0.07, 0.16, s * 0.22, 1.76, 0.44)); }
  // two glass autocue panes either side
  for (const s of [-1, 1]) { k.add(PAL.steelDark, cy(0.03, 0.03, 1.5, s * 1.7, 0.75, 1.2, 'y', 4)); k.add(0x7fb4d8, bx(0.6, 0.4, 0.03, s * 1.7, 1.6, 1.2, [0.5, -s * 0.5, 0]), { alpha: 0.5 }, 'glass'); }
  // TV cameras on tripods in front, studio lights above
  for (const x of [-2.6, 0.2, 2.8]) {
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; k.add(PAL.charcoal, bx(0.06, 1.5, 0.06, x + Math.cos(a) * 0.3, 0.7, 5 + Math.sin(a) * 0.3, [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35])); }
    k.add(PAL.charcoal, bx(0.4, 0.4, 0.9, x, 1.6, 5)); k.add(PAL.steelDark, cy(0.16, 0.2, 0.3, x, 1.6, 4.4, 'z', 8)); k.add(PAL.charcoal, bx(0.3, 0.2, 0.3, x, 1.9, 5.3));
    k.add(PAL.red, bx(0.08, 0.08, 0.04, x, 1.86, 4.52), { emissive: 0.95 }, 'tally');
  }
  k.add(PAL.steelDark, bx(12, 0.12, 0.12, 0, 5.2, 3)); for (let x = -4.5; x <= 4.5; x += 3) { k.add(PAL.charcoal, bx(0.6, 0.5, 0.6, x, 4.9, 3)); k.add(PAL.lamp, bx(0.5, 0.06, 0.5, x, 4.62, 3), { emissive: 0.95 }, 'lights'); }
  k.build(g);
  return { group: g };
}
