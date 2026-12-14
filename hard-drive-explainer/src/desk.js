// The room: a work desk with the opened drive on an anti-static mat, the computer it came
// out of (side panel off), a monitor, a lamp and the usual clutter. Sizes in millimetres.
// The desk top is y = 0. The drive sits on the mat at DESK.drive.
import * as THREE from 'three';
import { PAL, partMaterial, surfaceMaterial } from './materials.js';
import { TAU, Kit, rng, bx, blk, cy, barGeo, ball, pipeGeo } from './geo.js';

export const DESK = {
  drive: [0, 3, 40],          // where the drive's origin sits (on the mat)
  tower: { x0: 420, x1: 630, z0: -380, z1: 70 },
  lid: [-190, 3.5, 70],
};

export function buildDesk() {
  const group = new THREE.Group();
  const k = new Kit();
  const two = { side: THREE.DoubleSide };
  const surf = (mat, geo) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; group.add(m); return m; };

  // ---- room: floor, wall, a pegboard ----
  surf(surfaceMaterial(PAL.floor, { kind: 'plank', cell: [900, 140], line: 0x4a433c, lineW: 3 }), blk(-2500, 2500, -760, -750, -1500, 1500));
  surf(surfaceMaterial(PAL.wall, { kind: 'tile', cell: [3000, 3000], line: PAL.wall, lineW: 0 }), blk(-2500, 2500, -750, 1600, -470, -450));
  surf(surfaceMaterial(PAL.peg, { kind: 'tile', cell: [25, 25], line: 0x6f5636, lineW: 3 }), blk(-620, 340, 180, 760, -450, -440));
  k.add(PAL.woodDark, blk(-630, 350, 170, 180, -452, -436));
  k.add(PAL.woodDark, blk(-630, 350, 760, 770, -452, -436));
  // tools on the pegboard: pliers, a screwdriver set, a coil of cable, a ruler
  { const T = (x, y) => [x, y, -432];
    k.add(PAL.red, barGeo(T(-520, 560), T(-505, 430), 12, 8)); k.add(PAL.red, barGeo(T(-480, 560), T(-495, 430), 12, 8));
    k.add(PAL.lampArm, barGeo(T(-505, 430), T(-500, 380), 10, 6)); k.add(PAL.lampArm, barGeo(T(-495, 430), T(-500, 380), 10, 6));
    for (let i = 0; i < 5; i++) { const x = -400 + i * 40; k.add([PAL.yellow, PAL.red, 0x3f6fb5, PAL.yellow, PAL.green][i], cy(11, 11, 70, x, 600, -430, 'y', 8)); k.add(PAL.lampArm, cy(3, 3, 80 + i * 10, x, 525 - i * 5, -430, 'y', 6)); }
    k.add(0x2f6fb0, new THREE.TorusGeometry(60, 9, 6, 16).translate(-60, 560, -425));
    k.add(PAL.lampArm, cy(6, 6, 30, -60, 640, -432, 'z', 6));
    k.add(PAL.paper, blk(80, 110, 260, 700, -440, -432));
    for (let i = 0; i < 14; i++) k.add(PAL.labelInk, blk(80, 92 - (i % 2) * 5, 280 + i * 30, 282 + i * 30, -432, -431));
    // a calendar-ish sheet of notes pinned up
    k.add(PAL.paper, blk(170, 300, 380, 560, -440, -436));
    for (let i = 0; i < 7; i++) k.add(0x8a909c, blk(185, 185 + 60 + (i * 37) % 50, 520 - i * 20, 524 - i * 20, -436, -435));
  }
  // a window on the left wall side: a bright frame showing a pale sky
  k.add(PAL.paper, blk(-1500, -800, 200, 1100, -452, -440));
  k.add(0xa8d4ee, blk(-1470, -830, 230, 1070, -440, -436), { emissive: 0.15 }, 'sky');
  k.add(PAL.paper, blk(-1470, -830, 640, 660, -436, -432));
  k.add(PAL.paper, blk(-1160, -1140, 230, 1070, -436, -432));

  // ---- the desk ----
  surf(surfaceMaterial(PAL.wood, { kind: 'plank', cell: [700, 120], line: PAL.woodDark, lineW: 2 }), blk(-760, 760, -30, 0, -420, 330));
  k.add(PAL.woodDark, blk(-760, 760, -80, -30, -410, -390));
  for (const x of [-730, 730]) for (const z of [-390, 300]) k.add(PAL.lampArm, blk(x - 22, x + 22, -750, -30, z - 22, z + 22));
  // a drawer unit under the right side
  k.add(PAL.caseMid, blk(300, 700, -700, -40, -380, 300));
  for (let i = 0; i < 3; i++) { k.add(PAL.caseLight, blk(310, 690, -690 + i * 220, -480 + i * 220, 300, 306)); k.add(PAL.screw, blk(450, 550, -540 + i * 220, -525 + i * 220, 306, 316)); }

  // ---- the anti-static mat, with its grounding strap ----
  k.add(PAL.mat, blk(-330, 240, 0, 3, -150, 230));
  k.add(0x3f6b75, blk(-330, 240, 3, 3.6, 226, 230));
  k.add(0x2a2e38, pipeGeo([[-320, 3, -140], [-360, 2, -200], [-400, 2, -300], [-410, -40, -420]], 4));
  k.add(PAL.pin, cy(7, 7, 6, -320, 6, -140, 'y', 10));

  // ---- the computer tower, side panel off (facing -x, towards the drive) ----
  { const { x0, x1, z0, z1 } = DESK.tower, H = 460;
    k.add(PAL.caseDark, blk(x0, x1, 0, 6, z0, z1));                       // bottom
    k.add(PAL.caseDark, blk(x0, x1, H - 6, H, z0, z1));                   // top
    k.add(PAL.caseDark, blk(x1 - 6, x1, 0, H, z0, z1));                   // far side (the motherboard tray)
    k.add(PAL.caseDark, blk(x0, x1, 0, H, z0, z0 + 6));                   // back
    k.add(PAL.caseMid, blk(x0, x1, 0, H, z1 - 14, z1));                   // front panel
    for (let i = 0; i < 9; i++) k.add(PAL.caseDark, blk(x0 + 20, x1 - 20, 40 + i * 42, 52 + i * 42, z1, z1 + 2));     // front vents
    k.add(PAL.uiBar, cy(5, 5, 3, x1 - 40, H - 30, z1 + 1, 'z', 10), { emissive: 0.9 }, 'power');
    k.add(PAL.caseDark, blk(x0, x0 + 6, 0, H, z0, z0 + 18)); k.add(PAL.caseDark, blk(x0, x0 + 6, 0, H, z1 - 24, z1));    // the rim of the open side
    k.add(PAL.caseDark, blk(x0, x0 + 6, 0, 14, z0, z1)); k.add(PAL.caseDark, blk(x0, x0 + 6, H - 14, H, z0, z1));
    for (const z of [z0 + 30, z1 - 40]) for (const y of [-8, H]) k.add(PAL.lampArm, blk(x0 + 10, x0 + 40, y, y + 8, z - 15, z + 15));     // feet & handles
    // inside: motherboard on the far side
    const mb = x1 - 9;
    k.add(PAL.board, blk(mb - 3, mb, 150, 440, z0 + 20, z0 + 260));
    k.add(PAL.boardDark, blk(mb - 6, mb - 3, 160, 200, z0 + 60, z0 + 240));          // slots
    k.add(PAL.cpuCool, blk(mb - 70, mb - 3, 330, 400, z0 + 120, z0 + 190));          // CPU cooler, finned
    for (let i = 0; i < 8; i++) k.add(PAL.caseLight, blk(mb - 72, mb - 4, 332 + i * 8.6, 335 + i * 8.6, z0 + 118, z0 + 192));
    k.add(PAL.fanBlade, blk(mb - 74, mb - 70, 330, 400, z0 + 120, z0 + 190));
    for (let i = 0; i < 4; i++) k.add(i % 2 ? PAL.ram : 0x1f4a86, blk(mb - 34, mb - 3, 310, 420, z0 + 210 + i * 9, z0 + 215 + i * 9));
    k.add(PAL.lampArm, blk(mb - 120, mb - 3, 210, 235, z0 + 20, z0 + 250));          // graphics card
    k.add(PAL.fanBlade, cy(40, 40, 4, mb - 120, 222, z0 + 140, 'x', 16)); k.add(PAL.caseLight, cy(12, 12, 5, mb - 121, 222, z0 + 140, 'x', 10));
    k.add(PAL.psu, blk(x0 + 8, x1 - 8, 6, 100, z0 + 6, z0 + 180));                  // power supply at the bottom
    for (let i = 0; i < 6; i++) k.add(PAL.fanBlade, blk(x0 + 7, x0 + 8, 20 + i * 12, 26 + i * 12, z0 + 20, z0 + 160));
    // the front drive cage: three bays; the top one is empty (its drive is on the mat)
    const cz0 = z1 - 150, cz1 = z1 - 16;
    k.add(PAL.caseLight, blk(x0 + 14, x1 - 14, 120, 124, cz0, cz1));
    for (let i = 0; i < 4; i++) k.add(PAL.caseLight, blk(x0 + 14, x1 - 14, 124 + i * 36, 127 + i * 36, cz0, cz1));
    k.add(PAL.caseLight, blk(x1 - 18, x1 - 14, 120, 232, cz0, cz1));
    for (let i = 0; i < 2; i++) { k.add(PAL.lid, blk(x0 + 32, x1 - 32, 127 + i * 36, 153 + i * 36, cz0 + 4, cz1 - 2)); k.add(PAL.pcb, blk(x0 + 32, x1 - 32, 125 + i * 36, 127 + i * 36, cz0 + 4, cz1 - 2), null, 'pcbIn'); }
    // a front fan
    k.add(PAL.fanBlade, cy(55, 55, 6, (x0 + x1) / 2, 330, z1 - 22, 'z', 16)); k.add(PAL.caseLight, cy(16, 16, 8, (x0 + x1) / 2, 330, z1 - 22, 'z', 10));
    // bundles of cable inside
    k.add(PAL.sataBlack, pipeGeo([[x0 + 60, 100, z0 + 120], [x0 + 70, 150, z0 + 200], [x0 + 80, 200, cz0 - 10]], 12));
    // the side panel, leaning on the wall to the right
    k.add(PAL.caseMid, bx(10, 450, 440, x1 + 70, 222, -200, [0, 0, 0.12]));
    k.add(0x2a2e38, bx(11, 300, 260, x1 + 69, 240, -200, [0, 0, 0.12]));
  }

  // ---- the cables from the drive to the computer (red data, black power) ----
  { const d = DESK.drive;
    const c0 = [d[0] + 10, d[1] + 3, d[2] - 76], c1 = [d[0] - 12, d[1] + 3, d[2] - 76];
    k.add(PAL.sataRed, pipeGeo([c0, [c0[0], 8, c0[2] - 30], [140, 10, -160], [300, 30, -200], [DESK.tower.x0 + 20, 140, -180]], 6), null, 'sataData');
    k.add(PAL.sataBlack, pipeGeo([c1, [c1[0] - 4, 10, c1[2] - 40], [120, 14, -230], [280, 50, -280], [DESK.tower.x0 + 20, 90, -260]], 7), null, 'sataPower');
    k.add(PAL.sataRed, blk(d[0] + 2, d[0] + 18, d[1] + 0, d[1] + 8, d[2] - 84, d[2] - 74.5));
    k.add(PAL.sataBlack, blk(d[0] - 24, d[0] - 2, d[1] + 0, d[1] + 8, d[2] - 84, d[2] - 74.5));
  }

  // ---- the monitor, showing a file being copied ----
  { const mx = -300, mz = -300, my = 170, W = 600, H = 350;
    k.add(PAL.lampArm, blk(mx - 110, mx + 110, 0, 12, mz - 60, mz + 60));
    k.add(PAL.lampArm, blk(mx - 25, mx + 25, 12, my + 60, mz - 40, mz - 10));
    k.add(PAL.caseDark, blk(mx - W / 2 - 12, mx + W / 2 + 12, my - 12, my + H + 12, mz - 8, mz + 20));
    k.add(PAL.screenLit, blk(mx - W / 2, mx + W / 2, my, my + H, mz + 20, mz + 22), { emissive: 0.5 }, 'screen');
    const S = mz + 24;  // the window floats 2 mm in front of the screen
    k.add(PAL.ui, blk(mx - 220, mx + 220, my + 60, my + 290, S, S + 1), { emissive: 0.6 }, 'ui');
    k.add(0x6a8aa8, blk(mx - 220, mx + 220, my + 268, my + 290, S + 1, S + 2), { emissive: 0.6 }, 'uiBarBg');
    k.add(0x2a4058, blk(mx - 190, mx + 190, my + 120, my + 150, S + 1, S + 2), { emissive: 0.6 }, 'uiTrack');
    k.add(PAL.uiBar, blk(mx - 186, mx + 60, my + 124, my + 146, S + 2, S + 3), { emissive: 0.9 }, 'uiFill');
    for (let i = 0; i < 3; i++) k.add(0x4a6a88, blk(mx - 190, mx - 190 + 260 - i * 60, my + 215 - i * 28, my + 227 - i * 28, S + 1, S + 2), { emissive: 0.6 }, 'uiText');
    k.add(PAL.yellow, blk(mx - 190, mx - 140, my + 80, my + 110, S + 1, S + 2), { emissive: 0.6 }, 'uiIcon');
    // a keyboard and a mouse
    k.add(PAL.caseDark, blk(mx - 220, mx + 220, 0, 22, -110, 40));
    for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) k.add(PAL.caseLight, blk(mx - 205 + c * 30, mx - 182 + c * 30, 22, 30, -100 + r * 36, -76 + r * 36));
    k.add(PAL.caseDark, cy(26, 28, 28, -590, 14, 60, 'y', 12));
  }

  // ---- the lamp ----
  { const b = [-650, 0, -250];
    k.add(PAL.lampArm, cy(70, 80, 18, b[0], 9, b[2], 'y', 14));
    const j1 = [-620, 380, -150], j2 = [-380, 520, -60];
    k.add(PAL.lampArm, pipeGeo([[b[0], 18, b[2]], j1, j2], 14));
    k.add(PAL.lampArm, ball(18, ...j1, 8));
    k.add(PAL.lampArm, cy(45, 95, 110, j2[0] + 20, j2[1] - 40, j2[2] + 10, 'y', 14), null, 'shade');
    k.add(PAL.lamp, cy(88, 88, 4, j2[0] + 20, j2[1] - 97, j2[2] + 10, 'y', 14), { emissive: 1 }, 'bulb');
  }

  // ---- clutter: a mug, a screwdriver, a little tray of screws, a plant, the drive's lid ----
  k.add(PAL.mug, cy(42, 40, 100, 330, 50, 200, 'y', 14)); k.add(PAL.coffee, cy(38, 38, 2, 330, 92, 200, 'y', 14));
  k.add(PAL.mug, new THREE.TorusGeometry(26, 8, 6, 10).translate(377, 55, 200));
  { const r = rng(5);
    k.add(PAL.red, cy(14, 14, 100, -120, 14, 200, 'x', 8)); k.add(PAL.lampArm, cy(3, 3, 120, -230, 14, 200, 'x', 6));
    k.add(PAL.screw, cy(45, 40, 18, 150, 9, 170, 'y', 14)); k.add(0x2f3440, cy(38, 38, 1, 150, 17, 170, 'y', 14));
    for (let i = 0; i < 9; i++) k.add(PAL.screw, cy(3, 3, 5, 150 + (r() - 0.5) * 50, 20, 170 + (r() - 0.5) * 50, 'y', 6));
    // a plant at the back right
    k.add(PAL.terracotta, cy(70, 55, 130, 180, 65, -330, 'y', 14));
    for (let i = 0; i < 9; i++) { const a = r() * TAU, l = 120 + r() * 140, o = 30 + r() * 70, tip = [180 + Math.cos(a) * o, 130 + l, -330 + Math.sin(a) * o * 0.6];
      k.add(PAL.plantDark, barGeo([180, 125, -330], tip, 8)); k.add(i % 2 ? PAL.plant : PAL.plantDark, bx(50 + r() * 30, 24, 50 + r() * 30, ...tip, [r() - 0.5, r() * 3, r() - 0.5])); }
    // a sticky note and a pen on the desk
    k.add(PAL.yellow, blk(-300, -220, 0, 1, 120, 200));
    k.add(0x3f6fb5, barGeo([-420, 6, 180], [-300, 6, 260], 9));
  }

  const M = k.build(group);
  return { group, M };
}
