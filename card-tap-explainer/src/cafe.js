// The café: a front counter with the card reader, a glass case of pastries, the back counter with a
// coffee machine, shelves, a chalk menu, hanging lamps and a window. Sizes in millimetres, y up, the
// customer's side of the counter is +z. No brands anywhere: the menu only has plain words and prices.
import * as THREE from 'three';
import { PAL, partMaterial, surfaceMaterial, printMaterial } from './materials.js';
import { TAU, Kit, rng, bx, blk, cy, barGeo, ball, pipeGeo } from './geo.js';
import { glyphs } from './pixfont.js';

export const CAFE = {
  counterTop: 1010,
  reader: [-200, 1010, -170],         // where the card reader's cradle stands
  customer: [130, 0, 300],
  barista: [-660, 0, -1150],
};

function menuCanvas() {
  const c = document.createElement('canvas'); c.width = 360; c.height = 340;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  g.fillStyle = '#2c3530'; g.fillRect(0, 0, 360, 340);
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect((i * 97) % 350, (i * 61) % 330, 12, 2); }
  const w = (s, x, y, k, col) => g.drawImage(glyphs(s, col), x, y, s.length * 8 * k, 8 * k);
  w('MENU', 180 - 64 + 2, 18, 4, '#f4f1e6');
  g.fillStyle = '#ffe23d'; g.fillRect(70, 58, 220, 4);
  const rows = [['FLAT WHITE', '5.50'], ['LATTE', '5.50'], ['LONG BLACK', '4.80'], ['HOT CHOC', '5.00'], ['TEA', '4.50'], ['', ''], ['CROISSANT', '4.50'], ['MUFFIN', '4.80'], ['COOKIE', '3.50']];
  rows.forEach(([a, b], i) => { if (!a) return; w(a, 24, 84 + i * 26, 2, '#f4f1e6'); w(b, 336 - 64 + 2, 84 + i * 26, 2, '#9fe8ff'); });
  // a chalk drawing of a cup
  g.strokeStyle = '#f4f1e6'; g.lineWidth = 3; g.strokeRect(274, 238, 40, 30); g.beginPath(); g.arc(318, 253, 9, -1.4, 1.4); g.stroke();
  for (let i = 0; i < 3; i++) { g.fillStyle = '#f4f1e6'; g.fillRect(282 + i * 11, 222 - (i % 2) * 4, 3, 10); }
  return c;
}

export function buildCafe() {
  const group = new THREE.Group();
  const k = new Kit();
  const surf = (mat, geo) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; group.add(m); return m; };

  // ---- the room ----
  surf(surfaceMaterial(PAL.floor, { kind: 'tile', cell: [400, 400], line: PAL.floorLine, lineW: 8 }), blk(-3200, 3200, -30, 0, -2400, 2600));
  surf(surfaceMaterial(PAL.wall, { kind: 'tile', cell: [5000, 5000], line: PAL.wall, lineW: 0 }), blk(-3200, 3200, 0, 3200, -2440, -2400));
  surf(surfaceMaterial(PAL.tile, { kind: 'plank', cell: [150, 75], line: PAL.tileLine, lineW: 6 }), blk(-2000, 2000, 900, 1500, -2400, -2380));   // white tiles behind the back counter
  surf(surfaceMaterial(PAL.wall, { kind: 'tile', cell: [5000, 5000], line: PAL.wall, lineW: 0 }), blk(-2640, -2600, 0, 3200, -2400, 2600));
  // a window in the side wall: frame, sky, glazing bars
  k.add(PAL.paper, blk(-2600, -2580, 800, 2500, -1700, 600));
  k.add(PAL.sky, blk(-2580, -2570, 860, 2440, -1640, 540), { emissive: 0.25 }, 'sky');
  k.add(PAL.paper, blk(-2570, -2560, 1630, 1670, -1640, 540)); k.add(PAL.paper, blk(-2570, -2560, 860, 2440, -570, -530));
  k.add(0x8fb98a, blk(-2570, -2566, 860, 1250, -1640, 540), { emissive: 0.2 }, 'trees');           // trees outside, low in the window
  // a skirting board
  k.add(PAL.woodDark, blk(-2600, 2600, 0, 90, -2400, -2385));

  // ---- the front counter ----
  const C = { x0: -1500, x1: 1150, z0: -720, z1: 0, h: 960 };
  surf(surfaceMaterial(PAL.wood, { kind: 'tile', cell: [110, 5000], line: PAL.woodDark, lineW: 10 }), blk(C.x0, C.x1, 90, C.h, C.z0, C.z1));    // slatted wooden front
  k.add(PAL.woodDark, blk(C.x0 + 20, C.x1 - 20, 0, 90, C.z0 + 20, C.z1 - 30));                    // kick plate, set back
  k.add(PAL.top, blk(C.x0 - 20, C.x1 + 20, C.h, CAFE.counterTop, C.z0 - 20, C.z1 + 50));          // stone top with an overhang
  k.add(PAL.topDark, blk(C.x0 - 20, C.x1 + 20, C.h - 12, C.h, C.z0 - 20, C.z1 + 50));
  // a bag hook and a small shelf for bags on the customer's side
  k.add(PAL.steelDark, blk(C.x0 + 40, C.x1 - 40, 300, 320, C.z1, C.z1 + 40));

  // ---- the glass case of pastries on the counter's right ----
  { const x0 = 220, x1 = 1060, z0 = -660, z1 = -90, y0 = CAFE.counterTop, y1 = y0 + 420;
    k.add(PAL.woodDark, blk(x0, x1, y0, y0 + 60, z0, z1));
    k.add(PAL.steel, blk(x0, x1, y1 - 14, y1, z0, z1));
    for (const x of [x0, x1 - 14]) for (const z of [z0, z1 - 14]) k.add(PAL.steel, blk(x, x + 14, y0 + 60, y1, z, z + 14));
    k.add(PAL.steel, blk(x0 + 14, x1 - 14, y0 + 220, y0 + 228, z0 + 20, z1 - 20));                  // a middle shelf
    // pastries: croissants, muffins, cookies
    const r = rng(9);
    for (let i = 0; i < 4; i++) { const x = x0 + 110 + i * 190, z = (z0 + z1) / 2, y = y0 + 85;
      k.add(PAL.pastry, bx(120, 46, 60, x, y, z, [0, 0.2 * (r() - 0.5), 0])); k.add(PAL.pastryDark, bx(60, 54, 66, x, y + 4, z, [0, 0.2 * (r() - 0.5), 0])); k.add(PAL.pastry, bx(30, 40, 50, x - 70, y - 6, z, [0, 0, 0.4])); k.add(PAL.pastry, bx(30, 40, 50, x + 70, y - 6, z, [0, 0, -0.4])); }
    for (let i = 0; i < 4; i++) { const x = x0 + 120 + i * 190, z = (z0 + z1) / 2, y = y0 + 228;
      k.add(0xc8a070, cy(38, 30, 50, x - 40, y + 25, z, 'y', 10)); k.add(0x6a3a22, cy(46, 44, 34, x - 40, y + 66, z, 'y', 10));
      k.add(0xb98a50, cy(36, 36, 12, x + 45, y + 6, z - 40, 'y', 10)); k.add(0xb98a50, cy(36, 36, 12, x + 45, y + 18, z - 30, 'y', 10)); k.add(0x4a2c1c, bx(8, 4, 8, x + 40, y + 25, z - 30)); }
    // the glass itself: see-through, so it gets its own dithered material
    const glass = partMaterial(PAL.glass, { alpha: 0.22 });
    const gm = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - 30, y1 - y0 - 74, z1 - z0 - 30), glass);
    gm.position.set((x0 + x1) / 2, (y0 + 60 + y1 - 14) / 2, (z0 + z1) / 2); group.add(gm);
  }

  // ---- small things on the front counter ----
  // a tip jar, a stack of takeaway cups, a napkin box, a little plant, the till (a tablet facing the barista)
  k.add(PAL.glass, cy(55, 55, 150, -1180, CAFE.counterTop + 75, -160, 'y', 12), { alpha: 0.5 }, 'jar');
  k.add(0xd9b24a, cy(50, 50, 30, -1180, CAFE.counterTop + 16, -160, 'y', 12));
  for (let i = 0; i < 6; i++) k.add(i % 2 ? PAL.cup : 0xe8e2d4, cy(46, 40, 24, -1180, CAFE.counterTop + 12 + i * 22, -500, 'y', 12));
  k.add(PAL.steel, blk(-830, -720, CAFE.counterTop, CAFE.counterTop + 90, -250, -150)); k.add(PAL.paper, blk(-820, -730, CAFE.counterTop + 90, CAFE.counterTop + 110, -310, -230));
  k.add(PAL.terracotta, cy(60, 48, 110, -1330, CAFE.counterTop + 55, -360, 'y', 12));
  { const r = rng(4); for (let i = 0; i < 9; i++) { const a = r() * TAU, l = 80 + r() * 90, tip = [-1330 + Math.cos(a) * 60, CAFE.counterTop + 110 + l, -360 + Math.sin(a) * 50];
    k.add(PAL.plantDark, barGeo([-1330, CAFE.counterTop + 100, -360], tip, 6)); k.add(i % 2 ? PAL.plant : PAL.plantDark, bx(44, 18, 44, ...tip, [r() - 0.5, r() * 3, r() - 0.5])); } }
  // the till: a tablet on a stand, its screen facing the barista
  k.add(PAL.steelDark, cy(70, 80, 16, -1000, CAFE.counterTop + 8, -480, 'y', 12)); k.add(PAL.steelDark, blk(-1010, -990, CAFE.counterTop, CAFE.counterTop + 200, -490, -470));
  k.add(PAL.body, bx(260, 180, 14, -1000, CAFE.counterTop + 250, -480, [-0.35, 0, 0]));
  k.add(0x23405a, bx(240, 160, 4, -1000, CAFE.counterTop + 246, -490, [-0.35, 0, 0]), { emissive: 0.5 }, 'till');
  // a coffee cup waiting on the counter for the customer
  k.add(PAL.cup, cy(46, 36, 90, -720, CAFE.counterTop + 45, -330, 'y', 12)); k.add(PAL.crema, cy(42, 42, 4, -720, CAFE.counterTop + 88, -330, 'y', 12));
  k.add(PAL.cup, new THREE.TorusGeometry(26, 9, 6, 10).translate(-670, CAFE.counterTop + 52, -330));
  k.add(PAL.cup, cy(80, 70, 10, -720, CAFE.counterTop + 5, -330, 'y', 14));

  // ---- the back counter, the coffee machine, the grinder ----
  { const z0 = -2380, z1 = -1750, h = 900;
    k.add(PAL.woodDark, blk(-2000, 2000, 0, h - 40, z0, z1));
    for (let i = 0; i < 8; i++) k.add(PAL.wood, blk(-1980 + i * 500, -1520 + i * 500, 120, h - 70, z1, z1 + 8));      // cupboard doors
    k.add(PAL.top, blk(-2020, 2020, h - 40, h, z0, z1 + 30));
    const y = h, mx = -150;
    // the machine: a steel box with red side panels, three group heads, drip tray, two steam wands, cups on top
    k.add(PAL.steel, blk(mx - 420, mx + 420, y + 40, y + 520, z0 + 60, z0 + 560));
    k.add(PAL.machine, blk(mx - 440, mx - 410, y + 40, y + 520, z0 + 50, z0 + 570)); k.add(PAL.machine, blk(mx + 410, mx + 440, y + 40, y + 520, z0 + 50, z0 + 570));
    k.add(PAL.steelDark, blk(mx - 420, mx + 420, y, y + 40, z0 + 60, z0 + 620));                // feet / drip tray base
    k.add(PAL.steelDark, blk(mx - 380, mx + 380, y + 40, y + 60, z0 + 470, z0 + 640));          // drip tray
    for (let i = 0; i < 3; i++) { const gx = mx - 250 + i * 250;
      k.add(PAL.steelDark, cy(48, 48, 70, gx, y + 280, z0 + 600, 'y', 12));                    // group head
      k.add(PAL.ink, blk(gx - 12, gx + 12, y + 230, y + 250, z0 + 600, z0 + 760));             // portafilter handle
      k.add(PAL.steel, cy(54, 50, 40, gx, y + 228, z0 + 600, 'y', 12));
      k.add(PAL.ink, blk(gx - 30, gx + 30, y + 400, y + 440, z0 + 560, z0 + 566)); }               // buttons strip
    for (let i = 0; i < 3; i++) k.add(PAL.yellow, blk(mx - 280 + i * 250, mx - 260 + i * 250, y + 410, y + 430, z0 + 566, z0 + 570), { emissive: 0.8 }, 'btn');
    for (const sx of [-1, 1]) k.add(PAL.steel, pipeGeo([[mx + sx * 380, y + 330, z0 + 570], [mx + sx * 400, y + 330, z0 + 640], [mx + sx * 420, y + 120, z0 + 660]], 14));
    k.add(PAL.steelDark, cy(46, 46, 6, mx, y + 470, z0 + 568, 'z', 16)); k.add(PAL.paper, cy(38, 38, 4, mx, y + 470, z0 + 572, 'z', 16));    // pressure gauge
    for (let i = 0; i < 7; i++) k.add(PAL.cup, cy(40, 32, 60, mx - 330 + i * 110, y + 550, z0 + 300, 'y', 10));                     // cups warming on top
    // grinder
    k.add(PAL.ink, blk(450, 650, y, y + 320, z0 + 220, z0 + 470)); k.add(PAL.glass, cy(80, 50, 200, 550, y + 420, z0 + 345, 'y', 12), { alpha: 0.6 }, 'hopper');
    k.add(PAL.coffee, cy(66, 46, 120, 550, y + 380, z0 + 345, 'y', 12));
    // milk jugs, a stack of saucers, a knock box
    for (let i = 0; i < 3; i++) k.add(PAL.steel, cy(45, 50, 110, 900 + i * 120, y + 55, z0 + 500, 'y', 10));
    for (let i = 0; i < 5; i++) k.add(PAL.cup, cy(80, 70, 12, -900, y + 6 + i * 14, z0 + 400, 'y', 14));
    k.add(PAL.ink, blk(-760, -620, y, y + 150, z0 + 380, z0 + 520));
  }
  // ---- shelves on the back wall with jars and cups; the chalk menu ----
  for (const sy of [1650, 1950]) {
    k.add(PAL.wood, blk(200, 1700, sy, sy + 30, -2400, -2180));
    for (const x of [300, 1600]) k.add(PAL.steelDark, blk(x - 10, x + 10, sy - 120, sy, -2400, -2390));
    for (let i = 0; i < 8; i++) {
      const x = 300 + i * 170;
      if (i % 3 === 2) { k.add(PAL.cup, cy(45, 38, 90, x, sy + 75, -2290, 'y', 10)); continue; }
      k.add(PAL.glass, cy(55, 55, 170, x, sy + 115, -2290, 'y', 10), { alpha: 0.7 }, 'jar2');
      k.add(i % 2 ? PAL.coffee : 0xc9a77a, cy(48, 48, 100 + (i % 3) * 20, x, sy + 80, -2290, 'y', 10));
      k.add(PAL.steelDark, cy(56, 56, 20, x, sy + 210, -2290, 'y', 10));
    }
  }
  k.add(PAL.woodDark, blk(-1700, -600, 1500, 2520, -2400, -2370));
  const menu = new THREE.Mesh(new THREE.BoxGeometry(1040, 960, 20), printMaterial(PAL.chalk, { front: menuCanvas(), size: [1040, 960], axis: 'z', flat: 1 }));
  menu.position.set(-1150, 2010, -2360); group.add(menu);

  // ---- hanging lamps over the counter ----
  for (const x of [-900, 0, 900]) {
    k.add(PAL.ink, cy(4, 4, 900, x, 2750, -360, 'y', 6));
    k.add(0x2e3440, cy(60, 170, 150, x, 2240, -360, 'y', 14), null, 'shade');
    k.add(PAL.lamp, cy(160, 160, 6, x, 2162, -360, 'y', 14), { emissive: 1 }, 'bulb');
  }
  const M = k.build(group);
  return { group, M };
}
