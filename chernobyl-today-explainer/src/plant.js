// The old plant and what stands round it.
//   buildSite()  -> the ground, the sky, the 1980s plant (reactor block 4 with its neighbour block 3,
//                   the tall vent stack between them, the long turbine hall behind), and today's
//                   surroundings (road, lights, solar field, mast, a town on the horizon)
//   The reactor block 4 exists three ways: whole, wrecked (after the explosion), and under
//   the 1986 concrete cover. The director switches between them.
// Layout: the camera normally stands to the north (+z) and looks south. West is +x: that is where
// today's big shelter is built before it slides east over block 4. Block 4 is centred on x = 0.
// The shapes follow public photographs of the real site, simplified.
import * as THREE from 'three';
import { PAL, partMaterial, groundMaterial, skyMaterial } from './materials.js';
import { TAU, rng, Kit, bx, blk, cy, barGeo, box, put, buildSpecks } from './geo.js';

export const UNIT = 72;            // one reactor block is about 72 m square
export const HALL_TOP = 71;        // top of the reactor hall
export const STACK_X = -56, STACK_TOP = 150;

const mesh = (g, m) => new THREE.Mesh(g, m);

/** Rows of windows on a wall facing +z or -z (dir = 1 or -1). */
function windowsZ(k, x0, x1, y0, y1, z, dir, color, stepX = 6, stepY = 6, w = 3.2, h = 2.6) {
  for (let y = y0; y <= y1; y += stepY) for (let x = x0; x <= x1; x += stepX) k.add(color, bx(w, h, 0.5, x, y, z + dir * 0.2));
}

// ---------------------------------------------------------------- one reactor block
/** state: 'whole' | 'wreck'. Returns nothing; adds shapes to the kit. cx = centre. */
function reactorBlock(k, cx, state) {
  const C = PAL.concrete, D = PAL.concreteDark, B = PAL.concreteB;
  const x0 = cx - 36, x1 = cx + 36;
  // lower block with pilasters and three window bands
  k.add(C, blk(x0, x1, 0, 36, -36, 36));
  for (let x = x0 + 4; x < x1; x += 8) k.add(B, blk(x - 0.8, x + 0.8, 0, 36, 36, 36.8));
  windowsZ(k, x0 + 8, x1 - 6, 8, 28, 36.6, 1, PAL.glassOld, 8, 10, 4, 3);
  k.add(D, blk(x0 - 0.4, x1 + 0.4, 35, 37, -36.4, 37));                     // parapet
  // low service buildings along the north foot
  k.add(B, blk(x0 + 6, x0 + 30, 0, 9, 36, 50)); k.add(D, blk(x0 + 5.5, x0 + 30.5, 9, 10, 35.5, 50.5));
  windowsZ(k, x0 + 9, x0 + 28, 5, 5, 50, 1, PAL.glassOld, 5, 6, 2.6, 2);
  if (state === 'whole') {
    // pump rooms either side, then the tall reactor hall with its pale band of cladding
    k.add(C, blk(x0 + 3, x1 - 3, 36, 50, -34, 30));
    k.add(D, blk(x0 + 2.6, x1 - 2.6, 49, 50.6, -34.4, 30.4));
    k.add(B, blk(cx - 19, cx + 19, 50, HALL_TOP - 9, -30, 24));
    k.add(PAL.stackWhite, blk(cx - 19.3, cx + 19.3, HALL_TOP - 9, HALL_TOP - 1, -30.3, 24.3));
    k.add(D, blk(cx - 19.6, cx + 19.6, HALL_TOP - 1, HALL_TOP, -30.6, 24.6));
    for (let x = cx - 16; x <= cx + 16; x += 4) k.add(PAL.concreteDark, blk(x - 0.25, x + 0.25, 50, HALL_TOP - 9, 24, 24.5));
    windowsZ(k, cx - 15, cx + 15, 56, 56, 24.3, 1, PAL.glassOld, 6, 6, 3, 5);
    for (let z = -26; z <= 20; z += 9) k.add(PAL.steelDark, bx(5, 2, 4, cx - 8, HALL_TOP + 1, z)).add(PAL.steelDark, bx(5, 2, 4, cx + 8, HALL_TOP + 1, z));
  }
}

// ---------------------------------------------------------------- block 4, wrecked
// After the explosion: the reactor hall's roof and north wall are gone, the pump rooms on the
// north side have fallen in, rubble slopes down to the ground, and the open reactor glows.
function buildWreck() {
  const g = new THREE.Group(), k = new Kit(), r = rng(86);
  const C = PAL.concrete, D = PAL.concreteDark, S = PAL.soot;
  // what is left of the upper floors: the south and east sides stand, the north-west is torn open
  k.add(C, blk(-33, 33, 36, 50, -34, -6));
  k.add(C, blk(-33, -8, 36, 50, -6, 30));
  k.add(D, blk(-33.4, 33.4, 49, 50.6, -34.4, -5.6));
  // broken walls of the reactor hall: jagged stumps of different heights
  const stumps = [[-19, -30, 4, 60, 21], [-15, -30, 5, 9, 17], [-6, -30, 5, 9, 19], [3, -30, 5, 9, 14], [12, -30, 5, 7, 11], [-19, -21, 0, 9, 16], [-19, -12, 0, 9, 12], [-19, -3, 0, 8, 7], [19, -30, 0, 8, 9], [19, -22, 0, 6, 5]];
  for (const [x, z, w, d, h] of stumps) k.add(PAL.concreteB, blk(x - (w ? w / 2 : 0.7), x + (w ? w / 2 : 0.7), 50, 50 + h, z, z + d));
  k.add(PAL.stackWhite, blk(-19.5, -12, 62, 69, -30.4, -29)); k.add(PAL.stackWhite, blk(-19.9, -18.6, 62, 66, -30, -20));
  // soot round the hole
  k.add(S, blk(-20, 22, 50, 50.5, -28, 22));
  k.add(S, blk(-8, 34, 36.2, 37, -4, 34));
  // the reactor pit, and the reactor's 2,000-tonne lid thrown up and left on its edge
  k.add(PAL.soot, cy(11, 11, 3, 2, 49, -4, 'y', 14));
  k.add(PAL.ember, cy(8.6, 8.6, 0.6, 2, 50.9, -4, 'y', 14), { emissive: 0.95 }, 'glow');
  k.add(PAL.hot, cy(5.5, 5.5, 0.5, 2, 51.3, -4, 'y', 12), { emissive: 0.95 }, 'glowCore');
  const lid = new THREE.CylinderGeometry(8.2, 8.2, 2.6, 14); lid.rotateZ(1.25); lid.rotateY(0.5); lid.translate(-1, 56, -7);
  k.add(PAL.steelDark, lid);
  for (let i = 0; i < 26; i++) { const a = r() * TAU, l = 4 + r() * 9; k.add(PAL.steel, barGeo([-1 + Math.cos(a) * 2, 56 + r() * 5, -7 + Math.sin(a) * 2], [-1 + Math.cos(a) * l, 57 + r() * 9, -7 + Math.sin(a) * l], 0.35)); }
  // bent roof beams hanging into the hall
  for (let i = 0; i < 9; i++) { const x = -17 + i * 4.5; k.add(PAL.rustDark, barGeo([x, 50 + stumps[1][4] + r() * 6, -29], [x + r() * 6 - 3, 51 + r() * 4, -12 + r() * 14], 0.7)); }
  for (let i = 0; i < 5; i++) k.add(PAL.rustDark, barGeo([20, 58 - i * 1.5, -28 + i * 4], [6 + r() * 6, 51 + r() * 3, -20 + i * 6], 0.6));
  // rubble: on the broken floors and spilling down the north face to the ground
  for (let i = 0; i < 260; i++) {
    const u = r(), x = -6 + r() * 46 - u * 6, z = 2 + u * 62, top = z < 36 ? 37 : Math.max(0.5, 30 * (1 - (z - 36) / 30) ** 1.3);
    const s = 1.2 + r() * r() * 5.5;
    k.add(i % 3 ? PAL.rubble : PAL.rubbleB, bx(s, s * (0.4 + r() * 0.5), s * (0.6 + r() * 0.6), x, top * (0.55 + r() * 0.45) + (z < 36 ? r() * 3 : 0), z, [r() * 1.2, r() * 3, r() * 1.2]));
  }
  for (let i = 0; i < 60; i++) { const s = 1 + r() * 3; k.add(i % 2 ? PAL.rubble : PAL.rubbleB, bx(s, s * 0.6, s, -16 + r() * 36, 50.6 + r() * 2.5, -26 + r() * 46, [r(), r() * 3, r()])); }
  // twisted pipes and beams sticking out of the heap
  for (let i = 0; i < 22; i++) { const x = -4 + r() * 40, z = 30 + r() * 30, y = Math.max(1, 30 * (1 - (z - 36) / 30)); k.add(i % 2 ? PAL.rustDark : PAL.steelDark, barGeo([x, y * 0.6, z], [x + r() * 10 - 5, y * 0.6 + 4 + r() * 8, z + r() * 8 - 2], 0.5)); }
  // glowing bits of the core thrown out onto the rubble and the roofs (small, dull red)
  for (let i = 0; i < 26; i++) { const x = -20 + r() * 62, z = -20 + r() * 76; k.add(PAL.ember, bx(0.9, 0.7, 0.9, x, z > 36 ? Math.max(1.5, 30 * (1 - (z - 36) / 30)) + 1 : (Math.abs(x) < 20 && z < 24 ? 53 : 37.6), z), { emissive: 0.9 }, 'embers'); }
  const mats = k.build(g);
  // smoke and steam rising from the open reactor (grey, not black; dithered)
  const smoke = buildSpecks(60, 0x5a5d66, 5, { alpha: 0.5 }); g.add(smoke.mesh);
  return { group: g, mats, smoke };
}

// ---------------------------------------------------------------- block 4 under the 1986 cover
// The concrete and steel cover put up in 1986: a stepped "cascade" wall over the rubble on the
// north side, a tall buttressed wall on the west, and a roof of steel pipes and panels on big beams.
function buildCover() {
  const g = new THREE.Group(), k = new Kit(), r = rng(1986);
  const A = PAL.sarco, B = PAL.sarcoB, S = PAL.sarcoSteel;
  // the cascade wall: four concrete steps climbing over the rubble heap
  const steps = [[68, 0, 14], [58, 14, 27], [48, 27, 39], [38, 39, 50]];
  steps.forEach(([z, y0, y1], i) => {
    k.add(i % 2 ? B : A, blk(-10, 40, y0, y1, 24, z));
    for (let x = -8; x < 40; x += 4) k.add(i % 2 ? A : B, blk(x - 0.5, x + 0.5, y0 + 0.5, y1, z, z + 0.5));    // marks of the steel formwork
    k.add(PAL.concreteDark, blk(-10.4, 40.4, y1 - 0.8, y1 + 0.4, 23.6, z + 0.6));
  });
  // the west wall: high, leaning slightly, held by ten great buttresses
  k.add(A, blk(34, 41, 0, 52, -40, 40));
  for (let z = -36; z <= 36; z += 8) { const b = bx(7, 50, 2.2, 43, 25, z, [0, 0, 0.09]); k.add(B, b); }
  k.add(PAL.concreteDark, blk(33.6, 41.6, 51, 53, -40.4, 40.4));
  // south and east sides: the old walls, patched with dark steel panels
  k.add(PAL.concrete, blk(-33, 34, 36, 50, -34, -6)); k.add(PAL.concrete, blk(-33, -8, 36, 50, -6, 30));
  for (let x = -30; x < 30; x += 7) k.add((Math.round(x) % 2 ? S : B), blk(x, x + 6.4, 50, 64, -31.6, -30.4));
  k.add(B, blk(-21, -19.6, 50, 64, -30, 24));
  // the roof: two huge beams, a deck of steel pipes laid side by side, big flat panels to the south
  k.add(PAL.steelDark, blk(-22, 36, 62, 66, -27, -24)); k.add(PAL.steelDark, blk(-22, 36, 62, 66, 16, 19));
  for (let x = -20; x <= 34; x += 2) k.add(Math.round(x / 2) % 2 ? S : PAL.steelDark, cy(0.95, 0.95, 46, x, 67, -4, 'z', 8));
  for (let x = -20; x < 34; x += 9) k.add(B, bx(8.4, 0.8, 14, x + 4.5, 58, -33, [-0.5, 0, 0]));
  k.add(A, blk(-22, 36, 50, 62, 22, 25)); k.add(S, blk(-21, 35, 62, 67.5, 23, 24.6));
  for (let x = -18; x < 34; x += 5) k.add(B, blk(x, x + 0.6, 50, 62, 25, 25.5));
  // small vent stack and walkways on the roof; rust streaks down the walls
  k.add(PAL.steel, cy(1.2, 1.2, 14, 26, 74, 8, 'y', 8)); k.add(PAL.hivis, blk(-20, 34, 68.4, 69.4, 19.4, 19.8));
  for (let i = 0; i < 26; i++) { const x = -8 + r() * 46, s = steps[Math.floor(r() * 4)]; k.add(PAL.rustDark, blk(x, x + 0.8 + r(), s[2] - 2 - r() * 7, s[2] - 0.8, s[0] + 0.5, s[0] + 0.75)); }
  for (let i = 0; i < 14; i++) { const z = -38 + r() * 76; k.add(PAL.rustDark, blk(41, 41.3, 30 + r() * 10, 51, z, z + 1 + r())); }
  k.build(g);
  return { group: g };
}

// ---------------------------------------------------------------- the vent stack
function ventStack(k) {
  const x = STACK_X, z = -6, base = 52;
  k.add(PAL.concrete, blk(x - 9, x + 9, 46, base, z - 9, z + 9));
  // the pipe, in pale and red bands, inside a steel frame with seven ring platforms
  for (let i = 0; i < 7; i++) { const y0 = base + i * 14, c = i % 2 ? PAL.stackRed : PAL.stackWhite; k.add(c, cy(4.4, 4.4, 14, x, y0 + 7, z, 'y', 12)); }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16, r0 = 9.5, r1 = 6.2;
    k.add(PAL.rust, barGeo([x + Math.cos(a) * r0, base, z + Math.sin(a) * r0], [x + Math.cos(a) * r1, STACK_TOP - 6, z + Math.sin(a) * r1], 0.8));
  }
  for (let j = 0; j <= 6; j++) {
    const y = base + 10 + j * 13.5, rr = 9.5 - (9.5 - 6.2) * ((y - base) / (STACK_TOP - 6 - base));
    k.add(j % 2 ? PAL.stackWhite : PAL.rust, cy(rr + 1.6, rr + 1.6, 1.1, x, y, z, 'y', 16));
    k.add(PAL.steelDark, cy(rr + 1.7, rr + 1.7, 0.3, x, y + 1.6, z, 'y', 16));
    for (let i = 0; i < 8; i++) {       // cross braces between the legs
      const a0 = (i / 8) * TAU + TAU / 16, a1 = ((i + 1) / 8) * TAU + TAU / 16, y2 = y - 13.5, r2 = 9.5 - (9.5 - 6.2) * ((Math.max(base, y2) - base) / (STACK_TOP - 6 - base));
      if (j > 0) k.add(PAL.rust, barGeo([x + Math.cos(a0) * r2, y2 + 1, z + Math.sin(a0) * r2], [x + Math.cos(a1) * rr, y - 1, z + Math.sin(a1) * rr], 0.4));
    }
  }
  k.add(PAL.red, bx(1.4, 1.4, 1.4, x, STACK_TOP + 1, z), { emissive: 0.95 }, 'beacon');
}

// ---------------------------------------------------------------- the whole site
export function buildSite() {
  const g = new THREE.Group();
  const ground = mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), groundMaterial()); g.add(ground);
  const sky = mesh(new THREE.SphereGeometry(4200, 24, 12), skyMaterial()); sky.frustumCulled = false; g.add(sky);
  const k = new Kit(), r = rng(7);
  const C = PAL.concrete, D = PAL.concreteDark, B = PAL.concreteB;

  // block 3 (whole), the service block between the two reactors with the vent stack on top
  reactorBlock(k, -148, 'whole');
  k.add(B, blk(-112, -36, 0, 46, -36, 34)); k.add(D, blk(-112.4, -35.6, 45, 47, -36.4, 34.4));
  windowsZ(k, -106, -42, 8, 38, 34.2, 1, PAL.glassOld, 8, 10, 4, 3);
  ventStack(k);
  // block 4's lower part (it survives in every state)
  reactorBlock(k, 0, 'lower');
  // the west end: a lower annexe
  k.add(B, blk(36, 52, 0, 22, -30, 20)); k.add(D, blk(35.6, 52.4, 21.4, 23, -30.4, 20.4));

  // the long building behind: first a taller strip (water tanks and pipes), then the turbine hall
  const TX0 = -520, TX1 = 58;
  k.add(C, blk(TX0, TX1, 0, 42, -54, -36)); k.add(D, blk(TX0, TX1, 41, 43, -54.4, -35.6));
  k.add(B, blk(TX0, TX1, 0, 32, -106, -54));
  k.add(PAL.glassOld, blk(TX0 + 4, TX1 - 4, 18, 28, -106.4, -106));              // the turbine hall's long window band (south side)
  for (let x = TX0 + 6; x < TX1; x += 12) { k.add(D, blk(x - 0.6, x + 0.6, 0, 32, -106.6, -106)); k.add(PAL.steelDark, bx(6, 2.4, 5, x + 6, 33.2, -80)); }
  k.add(D, blk(TX0 - 0.4, TX1 + 0.4, 31.4, 32.6, -106.4, -53.6));
  k.add(PAL.glassOld, blk(58, 58.4, 14, 28, -100, -60));                           // end wall glazing
  // blocks 1 and 2 further east: older, each with its own shorter stack
  for (const cx of [-300, -420]) {
    k.add(C, blk(cx - 40, cx + 40, 0, 40, -36, 30)); k.add(B, blk(cx - 22, cx + 22, 40, 62, -30, 20)); k.add(D, blk(cx - 22.4, cx + 22.4, 61, 62.6, -30.4, 20.4));
    windowsZ(k, cx - 34, cx + 34, 8, 32, 30.2, 1, PAL.glassOld, 8, 8, 4, 3);
  }
  k.add(PAL.stackWhite, cy(3.6, 4.2, 80, -360, 86, -6, 'y', 10)); k.add(PAL.stackRed, cy(3.7, 3.7, 10, -360, 121, -6, 'y', 10));
  k.add(B, blk(-262, -186, 0, 30, -36, 26)); windowsZ(k, -256, -192, 8, 24, 26.2, 1, PAL.glassOld, 8, 8, 4, 3);

  // switchyard behind the turbine hall: transformers, gantries, and a line of old pylons walking off south
  for (let x = -420; x <= 20; x += 55) {
    k.add(PAL.steelDark, bx(10, 8, 8, x, 4, -124)); k.add(PAL.steel, bx(8, 1, 6, x, 8.6, -124));
    for (const dx of [-3, 0, 3]) k.add(PAL.cream, cy(0.5, 0.7, 5, x + dx, 11.5, -124, 'y', 6));
    k.add(PAL.rustDark, barGeo([x - 12, 0, -140], [x - 12, 22, -140], 1)); k.add(PAL.rustDark, barGeo([x + 12, 0, -140], [x + 12, 22, -140], 1)); k.add(PAL.rustDark, barGeo([x - 14, 22, -140], [x + 14, 22, -140], 1));
  }
  for (let i = 0; i < 5; i++) {
    const x = -260 + i * 30, z = -200 - i * 150;
    for (const s of [-1, 1]) k.add(PAL.steelDark, barGeo([x + s * 7, 0, z], [x + s * 1.5, 50, z], 0.9));
    for (const y of [30, 40, 50]) k.add(PAL.steelDark, bx(26 - (y - 30) * 0.5, 0.9, 0.9, x, y, z));
    for (let y = 6; y < 48; y += 9) k.add(PAL.steelDark, barGeo([x - 7 + y * 0.11, y, z], [x + 7 - (y + 9) * 0.11, y + 9, z], 0.5));
  }

  // 1980s yard: concrete fence panels, an old pipe bridge, sodium lamps on concrete posts
  for (let x = -460; x < 500; x += 6) k.add(Math.round(x / 6) % 2 ? PAL.concreteOld : D, blk(x, x + 5.6, 0, 2.6, 140, 140.5));
  k.add(PAL.rust, blk(60, 150, 9, 10.6, 60, 62)); for (let x = 64; x < 150; x += 14) k.add(PAL.rustDark, blk(x, x + 1, 0, 9, 60.4, 61.6));
  k.add(PAL.concreteOld, cy(1.4, 1.4, 86, 105, 11.8, 61, 'x', 8));
  for (let x = -440; x <= 480; x += 46) { k.add(PAL.concreteOld, blk(x - 0.4, x + 0.4, 0, 11, 132, 132.8)); k.add(PAL.concreteOld, blk(x - 0.3, x + 0.3, 10.6, 11.2, 128, 132.8)); k.add(0xffb45a, bx(1.6, 0.6, 1.6, x, 10.4, 128.4), { emissive: 0.85 }, 'sodium'); }
  // a few lit windows in the old plant: the night shift
  const rr = rng(4);
  for (let i = 0; i < 40; i++) { const x = -400 + rr() * 290; k.add(PAL.windowLit, bx(3.4, 2.4, 0.4, x - (x % 8), 8 + Math.floor(rr() * 3) * 8, x < -260 ? 30.5 : 26.5), { emissive: 0.6 }, 'lit'); }
  for (let i = 0; i < 14; i++) k.add(PAL.windowLit, bx(4, 3, 0.4, -106 + Math.floor(rr() * 9) * 8, 8 + Math.floor(rr() * 4) * 10, 34.5), { emissive: 0.6 }, 'lit');
  for (let i = 0; i < 10; i++) k.add(PAL.windowLit, bx(4, 3, 0.4, -176 + Math.floor(rr() * 8) * 8, 8 + Math.floor(rr() * 3) * 10, 36.9), { emissive: 0.6 }, 'lit');

  // ---- today's surroundings (their own group, hidden in the 1986 shots) ----
  const modern = new THREE.Group(); g.add(modern);
  const mk = new Kit();
  // tall LED masts along the road, lighting it white
  for (let x = -660; x <= 660; x += 60) { mk.add(PAL.steel, blk(x - 0.35, x + 0.35, 0, 16, 186, 186.7)); mk.add(PAL.steel, blk(x - 0.25, x + 0.25, 15.6, 16.1, 180, 186.7)); mk.add(0xdff2ff, bx(2.4, 0.4, 1.2, x, 15.5, 180.4), { emissive: 0.9 }, 'led'); }
  // a field of solar panels, north-west
  for (let ix = 0; ix < 14; ix++) for (let iz = 0; iz < 7; iz++) {
    const x = 620 + ix * 13, z = 220 + iz * 12;
    mk.add(ix % 2 ? 0x24385c : 0x2b4370, bx(11.6, 0.4, 7, x, 3.2, z, [0.5, 0, 0])); mk.add(PAL.steelDark, blk(x - 0.3, x + 0.3, 0, 3, z - 0.3, z + 0.3));
  }
  // a phone mast with dishes
  mk.add(PAL.steel, cy(0.8, 1.4, 70, 470, 35, 250, 'y', 6));
  for (const y of [58, 64]) for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; mk.add(PAL.white, bx(1, 5, 2.2, 470 + Math.cos(a) * 2.2, y, 250 + Math.sin(a) * 2.2, [0, -a, 0])); }
  mk.add(PAL.red, bx(1.2, 1.2, 1.2, 470, 70.8, 250), { emissive: 0.95 }, 'beacon');
  // wind turbines on the horizon
  const blades = [];
  for (const [x, z] of [[-900, -900], [-640, -1100], [-380, -980], [520, -1050], [840, -900], [1100, -1150]]) {
    mk.add(PAL.white, cy(1.6, 3, 110, x, 55, z, 'y', 8)); mk.add(PAL.white, bx(5, 5, 12, x, 111, z + 2));
    const hub = new THREE.Group(); hub.position.set(x, 111, z + 8.6); modern.add(hub);
    const bg = []; for (let i = 0; i < 3; i++) bg.push(bx(3.2, 62, 1, 0, 31, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ((i / 3) * TAU)));
    hub.add(mesh(new THREE.BufferGeometry().copy(bg[0]), partMaterial(PAL.white))); hub.add(mesh(bg[1], hub.children[0].material)); hub.add(mesh(bg[2], hub.children[0].material));
    blades.push(hub);
    mk.add(PAL.red, bx(2, 2, 2, x, 115, z), { emissive: 0.95 }, 'beacon');
  }
  // the town a few kilometres away: 1970s slab blocks, with today's lit windows, cranes and newer towers behind
  const town = new Kit();
  for (let i = 0; i < 46; i++) {
    const x = -420 + (i % 12) * 78 + rr() * 20, z = -1500 - Math.floor(i / 12) * 110 - rr() * 30, h = 28 + Math.floor(rr() * 4) * 9, w = 44 + rr() * 16;
    town.add(i % 2 ? PAL.concreteOld : PAL.concreteDark, blk(x, x + w, 0, h, z, z + 14));
    for (let y = 5; y < h - 2; y += 4.5) for (let xx = x + 3; xx < x + w - 2; xx += 4.5) if (rr() > 0.62) town.add(rr() > 0.3 ? PAL.windowLit : PAL.screen, bx(2.4, 2.2, 0.5, xx, y, z + 14.2), { emissive: 0.6 }, rr() > 0.5 ? 'w1' : 'w2');
  }
  for (const [x, z, h] of [[-260, -1900, 120], [-120, -1960, 150], [60, -1920, 100], [230, -1980, 135]]) {
    town.add(0x1f3550, blk(x, x + 34, 0, h, z, z + 34));
    for (let y = 6; y < h - 4; y += 7) town.add(0x9fd8ff, blk(x + 2, x + 32, y, y + 2.2, z + 34, z + 34.4), { emissive: 0.45 }, 'glassBand');
    town.add(PAL.red, bx(2.4, 2.4, 2.4, x + 17, h + 2, z + 17), { emissive: 0.95 }, 'beacon');
  }
  town.build(modern);
  const modernMats = mk.build(modern);
  const mats = k.build(g);

  // ---- block 4 in its three states ----
  const whole = new THREE.Group(); { const kk = new Kit(); const C2 = PAL.concrete;
    kk.add(C2, blk(-33, 33, 36, 50, -34, 30)); kk.add(PAL.concreteDark, blk(-33.4, 33.4, 49, 50.6, -34.4, 30.4));
    kk.add(PAL.concreteB, blk(-19, 19, 50, HALL_TOP - 9, -30, 24)); kk.add(PAL.stackWhite, blk(-19.3, 19.3, HALL_TOP - 9, HALL_TOP - 1, -30.3, 24.3)); kk.add(PAL.concreteDark, blk(-19.6, 19.6, HALL_TOP - 1, HALL_TOP, -30.6, 24.6));
    for (let x = -16; x <= 16; x += 4) kk.add(PAL.concreteDark, blk(x - 0.25, x + 0.25, 50, HALL_TOP - 9, 24, 24.5));
    windowsZ(kk, -15, 15, 56, 56, 24.3, 1, PAL.glassOld, 6, 6, 3, 5); kk.build(whole); }
  const wreck = buildWreck(), cover = buildCover();
  g.add(whole, wreck.group, cover.group);

  return { group: g, ground, sky, mats, modern, modernMats, whole, wreck, cover, blades };
}
