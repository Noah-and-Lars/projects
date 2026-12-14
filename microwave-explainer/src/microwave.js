// The microwave oven, inside and out. Sizes in centimetres.
// The oven stands on y = 0 (its feet go down to y = -1), is 52 wide (x), 30 tall (y) and
// 40 deep (z), with the door facing +z. It is a generic oven, not a copy of any one make.
//
// Parts that can be turned see-through live in their own groups (see `parts`):
//   case   the steel wrap, the back and the frame round the door opening
//   panel  the control panel with the display and buttons
//   cavOut the roof and right-hand wall of the cooking box
//   guide  the metal tunnel (waveguide) on top (normally faded with setGuideSee instead)
//   door   the door
//   board  the circuit board behind the panel
//   cavFloor the floor of the cooking box
import * as THREE from 'three';
import { PAL, partMaterial, meshMaterial, newId } from './materials.js';
import { TAU, Kit, bx, blk, cy, barGeo, ringGeo, pipeGeo } from './geo.js';

export const MW = {
  cav: { x0: -23, x1: 9.5, y0: 3.5, y1: 24.5, z0: -16, z1: 19 },   // the inside of the cooking box
  tt: { x: -6.75, z: 1.5, y: 5.5 },                                   // turntable centre, top of the glass
  mag: { x: 17.5, z: -3 },                                            // the magnetron stands here
  guide: { x0: -11.5, x1: 22, y0: 25.2, y1: 29.2, z0: -7.5, z1: 1.5 },
  port: { x0: -11, x1: -3 },                                          // where the tunnel opens into the box
  fan: { x: 18, y: 19, z: -14.5 },
  trans: { x: 17.5, y: 5.5, z: 9 },
  hinge: { x: -26, z: 20.2 },
};

// which bars of a 7-bar digit are lit:  a top, b top right, c bottom right, d bottom, e bottom left, f top left, g middle
const SEG = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  E: 'afged', n: 'ceg', d: 'bcdeg', '-': 'g', ' ': '',
};
const SEG_BOX = {
  a: [0.3, 1.6, 3.0, 3.4], b: [1.5, 1.9, 1.9, 3.1], c: [1.5, 1.9, 0.3, 1.5], d: [0.3, 1.6, 0, 0.4],
  e: [0, 0.4, 0.3, 1.5], f: [0, 0.4, 1.9, 3.1], g: [0.3, 1.6, 1.5, 1.9],
};

export function buildMicrowave() {
  const root = new THREE.Group();
  const shell = new THREE.Group(); root.add(shell);
  const parts = {};
  const part = (name) => { const g = new THREE.Group(); root.add(g); parts[name] = g; return g; };
  const M = {};
  const two = { side: THREE.DoubleSide };
  const { cav, tt, mag, guide: gd, port, fan, hinge } = MW;

  // ---- the case ----
  {
    const k = new Kit(), g = part('case');
    k.add(PAL.steel, blk(-26, 26, 29.4, 30, -20, 20));
    k.add(PAL.steel, blk(-26, -25.4, 0, 30, -20, 20));
    k.add(PAL.steel, blk(25.4, 26, 0, 30, -20, 20));
    k.add(PAL.steel, blk(-26, 26, 0, 30, -20, -19.4));
    k.add(PAL.steel, blk(-26, 26, 0, 0.2, -20, 20));
    // cooling slots: left side, right side near the back, and a round grille behind the fan
    for (let i = 0; i < 8; i++) k.add(PAL.steelDark, blk(-26.15, -25.9, 17, 26, -13 + i * 2.4, -11.8 + i * 2.4));
    for (let i = 0; i < 6; i++) k.add(PAL.steelDark, blk(25.9, 26.15, 5, 12, -15 + i * 2.4, -13.8 + i * 2.4));
    for (let i = 0; i < 5; i++) { const w = [3, 4.4, 4.9, 4.4, 3][i]; k.add(PAL.steelDark, blk(fan.x - w, fan.x + w, fan.y - 4.5 + i * 2, fan.y - 3.5 + i * 2, -20.15, -19.9)); }
    // the frame round the door opening
    k.add(PAL.steelMid, blk(-26, -23, 0, 30, 19.4, 20));
    k.add(PAL.steelMid, blk(9.5, 12, 0, 30, 19.4, 20));
    k.add(PAL.steelMid, blk(-23, 9.5, 24.5, 30, 19.4, 20));
    k.add(PAL.steelMid, blk(-23, 9.5, 0, 3.5, 19.4, 20));
    k.build(g);
  }
  // feet and the floor plate everything is bolted to
  {
    const k = new Kit();
    for (const [x, z] of [[-22, -16], [22, -16], [-22, 16], [22, 16]]) k.add(PAL.black, cy(1.7, 1.5, 1, x, -0.5, z));
    k.add(PAL.steelDark, blk(-25.3, 25.3, 0.25, 0.8, -19.3, 19.3));
    k.add(PAL.black, pipeGeo([[22, 3, -19], [22, 3, -23]], 1.3));
    k.build(root);
  }

  // ---- the cooking box (cavity) ----
  const cavId = newId();
  {
    const k = new Kit(), kf = new Kit();
    kf.add(PAL.cavity, blk(cav.x0 - 0.5, cav.x1 + 0.5, cav.y0 - 0.5, cav.y0, cav.z0 - 0.5, 19.4), { id: cavId }, 'cav');
    M.cav3 = kf.build(part('cavFloor')).cav;
    k.add(PAL.cavity, blk(cav.x0 - 0.5, cav.x1 + 0.5, cav.y0 - 0.5, cav.y1 + 0.5, cav.z0 - 0.5, cav.z0), { id: cavId }, 'cav');
    k.add(PAL.cavity, blk(cav.x0 - 0.5, cav.x0, cav.y0 - 0.5, cav.y1 + 0.5, cav.z0, 19.4), { id: cavId }, 'cav');
    M.cav = k.build(root).cav;
    const k2 = new Kit(), g = part('cavOut');
    k2.add(PAL.cavity, blk(cav.x0 - 0.5, cav.x1 + 0.5, cav.y1, cav.y1 + 0.5, cav.z0 - 0.5, 19.4), { id: cavId }, 'cav');
    k2.add(PAL.cavity, blk(cav.x1, cav.x1 + 0.5, cav.y0 - 0.5, cav.y1, cav.z0, 19.4), { id: cavId }, 'cav');
    k2.add(PAL.mica, blk(port.x0, port.x1, cav.y1 - 0.3, cav.y1, mag.z - 3.6, mag.z + 3.6));              // the cover over the tunnel's mouth
    k2.add(PAL.lamp, blk(cav.x1 - 0.3, cav.x1, 19.4, 22.6, 9, 14), { emissive: 0.9 }, 'lampWin');           // the lamp shines in through this
    const m2 = k2.build(g); M.cav2 = m2.cav; M.lampWin = m2.lampWin;
  }

  // ---- turntable: motor under the floor, three-armed hub, roller ring, glass plate ----
  const turntable = new THREE.Group(); turntable.position.set(tt.x, 0, tt.z); root.add(turntable);
  const glass = new THREE.Group(); turntable.add(glass);
  {
    const k = new Kit();
    k.add(PAL.iron, cy(3.1, 3.1, 1.8, tt.x, 1.75, tt.z));
    k.add(PAL.copper, cy(3.3, 3.3, 0.7, tt.x, 1.75, tt.z));
    k.add(PAL.steelMid, cy(0.5, 0.5, 2.2, tt.x, 3.6, tt.z));
    k.build(root);
    const r = new Kit();
    r.add(PAL.plastic, cy(1.3, 1.3, 1.2, 0, 4.4, 0));
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; r.add(PAL.plastic, bx(1.1, 1.0, 2.6, 1.8 * Math.sin(a), 4.5, 1.8 * Math.cos(a), [0, a, 0])); }
    r.add(PAL.plastic, ringGeo(9.0, 9.8, 0.4, 0, 3.95, 0), two, 'ring');
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; r.add(PAL.steelDark, cy(0.72, 0.72, 0.9, 0, 0, 0, 'x').rotateY(a).translate(9.4 * Math.cos(a), 4.25, -9.4 * Math.sin(a))); }
    r.build(turntable);
    const gk = new Kit();
    gk.add(PAL.glass, cy(14, 14, 0.5, 0, 5.25, 0, 'y', 24));
    gk.add(PAL.glass, ringGeo(13.0, 14, 0.5, 0, 5.5, 0, 'y', 24), two, 'rim');
    gk.build(glass);
  }

  // ---- the door: hinged on the left, a dark frame round a metal screen full of holes ----
  const door = new THREE.Group(); door.position.set(hinge.x, 0, hinge.z);
  parts.door = new THREE.Group(); root.add(parts.door); parts.door.add(door);
  {
    const k = new Kit();
    k.add(PAL.charcoal, blk(0, 3.5, 0.6, 29.4, 0, 3));
    k.add(PAL.charcoal, blk(33.5, 37.5, 0.6, 29.4, 0, 3));
    k.add(PAL.charcoal, blk(3.5, 33.5, 25.5, 29.4, 0, 3));
    k.add(PAL.charcoal, blk(3.5, 33.5, 0.6, 4.5, 0, 3));
    // inner metal frame that seals against the oven
    k.add(PAL.steelMid, blk(1, 3.5, 1.6, 28.4, -0.15, 0));
    k.add(PAL.steelMid, blk(33.5, 36.5, 1.6, 28.4, -0.15, 0));
    k.add(PAL.steelMid, blk(3.5, 33.5, 25.5, 28.4, -0.15, 0));
    k.add(PAL.steelMid, blk(3.5, 33.5, 1.6, 4.5, -0.15, 0));
    // handle
    k.add(PAL.steel, blk(34.6, 36.4, 6, 24, 3.7, 4.9));
    k.add(PAL.steelDark, blk(34.9, 36.1, 7, 8.4, 3, 3.7));
    k.add(PAL.steelDark, blk(34.9, 36.1, 21.6, 23, 3, 3.7));
    // the two hooks that hold it shut
    k.add(PAL.plastic, blk(35, 36.2, 7, 8.6, -2.2, -0.15));
    k.add(PAL.plastic, blk(35, 36.2, 21.4, 23, -2.2, -0.15));
    k.build(door);
    M.mesh = meshMaterial(PAL.black);
    const win = new THREE.Mesh(blk(3.5, 33.5, 4.5, 25.5, 1.3, 1.6), M.mesh); win.frustumCulled = false; door.add(win);
  }

  // ---- control panel: display, buttons ----
  const segs = [];      // [digit][bar] = mesh
  {
    const k = new Kit(), g = part('panel');
    k.add(PAL.charcoal, blk(12, 26, 0, 30, 20, 23.2));
    k.add(0x0a100e, blk(12.8, 25.2, 23.1, 28.7, 23.2, 23.45));
    k.add(PAL.steelMid, blk(13.4, 18.7, 20.6, 22.4, 23.2, 23.55));
    k.add(PAL.steelMid, blk(19.3, 24.6, 20.6, 22.4, 23.2, 23.55));
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
      const x = 15.2 + c * 3.8, y = 18.2 - r * 2.7;
      k.add(PAL.key, blk(x - 1.6, x + 1.6, y - 1.05, y + 1.05, 23.2, 23.55));
    }
    k.add(PAL.red, blk(13.4, 18.7, 5.6, 8.2, 23.2, 23.6));
    k.add(PAL.green, blk(19.3, 24.6, 5.6, 8.2, 23.2, 23.6));
    k.add(PAL.steel, blk(13.4, 24.6, 1.2, 4.2, 23.2, 23.8));
    k.build(g);
    // the digits: four, with a colon in the middle
    const id = newId();
    M.segOn = partMaterial(PAL.vfd, { emissive: 0.55, id }); M.segOff = partMaterial(PAL.vfdOff, { id });
    const X0 = [13.3, 15.95, 19.45, 22.1], Y0 = 23.7, SX = 2.2 / 1.9, SY = 4.4 / 3.4;
    for (let d = 0; d < 4; d++) {
      const row = {};
      for (const s of 'abcdefg') { const b = SEG_BOX[s]; const m = new THREE.Mesh(blk(X0[d] + b[0] * SX, X0[d] + b[1] * SX, Y0 + b[2] * SY, Y0 + b[3] * SY, 23.45, 23.6), M.segOff); g.add(m); row[s] = m; }
      segs.push(row);
    }
    const colon = [24.9, 26.6].map((y) => { const m = new THREE.Mesh(blk(18.55, 19.05, y, y + 0.5, 23.45, 23.6), M.segOff); g.add(m); return m; });
    segs.colon = colon;
  }
  /** Show four characters on the display, e.g. '12:00', ' 2:00', ' End'. A colon anywhere lights the two dots. */
  function setDisplay(str) {
    const colon = str.includes(':'), ch = str.replace(':', '').padStart(4, ' ');
    for (let d = 0; d < 4; d++) { const on = SEG[ch[d]] ?? ''; for (const s of 'abcdefg') segs[d][s].material = on.includes(s) ? M.segOn : M.segOff; }
    for (const m of segs.colon) m.material = colon ? M.segOn : M.segOff;
  }
  setDisplay('12:00');

  // ---- everything in the side compartment ----
  const fanBlades = new THREE.Group(); fanBlades.position.set(fan.x, fan.y, fan.z); root.add(fanBlades);
  {
    const k = new Kit();
    // high-voltage transformer: a block of stacked iron sheets with two coils through it
    const tx = MW.trans.x;
    for (let i = 0; i < 6; i++) k.add(i % 2 ? PAL.iron : PAL.ironB, blk(tx - 5, tx + 5, 1.2, 10, 6 + i, 7 + i));
    k.add(PAL.steelMid, blk(tx - 6, tx + 6, 0.8, 1.2, 5.4, 12.6));
    k.add(PAL.copper, blk(tx - 3.3, tx + 3.3, 2.4, 5.2, 3.6, 14.4));
    k.add(PAL.copperDark, blk(tx - 3.3, tx + 3.3, 5.8, 8.8, 3.6, 14.4));
    k.add(PAL.tape, blk(tx - 3.45, tx + 3.45, 6.6, 8.0, 3.45, 14.55));
    // capacitor (a silver can) and diode
    const can = new THREE.CylinderGeometry(1.9, 1.9, 7.5, 14).scale(1.5, 1, 1); can.computeVertexNormals();
    k.add(PAL.steel, can.translate(20.5, 4.55, -11));
    k.add(PAL.brass, blk(19.2, 19.9, 8.3, 9.4, -11.4, -10.6));
    k.add(PAL.brass, blk(21.1, 21.8, 8.3, 9.4, -11.4, -10.6));
    k.add(PAL.steelDark, blk(17.4, 23.6, 3.2, 4.4, -13.2, -8.8));
    k.add(PAL.black, barGeo([21.4, 9, -11], [24, 1.6, -15], 0.8));
    // wires
    k.add(PAL.wireRed, pipeGeo([[20, 8.8, 4.2], [23.2, 11, 0], [23.2, 10.5, -9], [21.4, 9.2, -11]], 0.5));
    k.add(PAL.tape, pipeGeo([[15, 8.8, 4.2], [12.2, 11.5, 2], [12.2, 14.4, 0.8], [16.1, 14.4, 0.8]], 0.5));
    k.add(PAL.white, pipeGeo([[19.5, 8.8, 4.2], [19.5, 12, 2.5], [18.9, 14.4, 0.8]], 0.5));
    // magnetron, bottom to top: terminal box, magnet, copper core with cooling fins, magnet, aerial
    const mx = mag.x, mz = mag.z;
    k.add(PAL.steelMid, blk(mx - 3.6, mx + 3.6, 12.6, 16.2, mz - 3.2, mz + 3.2));
    k.add(PAL.brass, cy(0.5, 0.5, 1.3, mx - 1.4, 14.4, mz + 3.7, 'z'));
    k.add(PAL.brass, cy(0.5, 0.5, 1.3, mx + 1.4, 14.4, mz + 3.7, 'z'));
    k.add(PAL.steelDark, blk(mx - 4.7, mx + 4.7, 16.2, 16.7, mz - 4.1, mz + 4.1));
    k.add(PAL.steelDark, blk(mx - 4.7, mx + 4.7, 24.2, 24.7, mz - 4.1, mz + 4.1));
    k.add(PAL.steelDark, blk(mx - 4.7, mx - 4.2, 16.7, 24.2, mz - 4.1, mz + 4.1));
    k.add(PAL.steelDark, blk(mx + 4.2, mx + 4.7, 16.7, 24.2, mz - 4.1, mz + 4.1));
    k.add(PAL.ferrite, ringGeo(1.4, 3.7, 1.5, mx, 16.7, mz), two, 'magnet');
    k.add(PAL.ferrite, ringGeo(1.4, 3.7, 1.5, mx, 22.7, mz), two, 'magnet');
    k.add(PAL.copper, cy(1.9, 1.9, 4.5, mx, 20.45, mz), {}, 'anode');
    for (let i = 0; i < 6; i++) k.add(PAL.fin, blk(mx - 4, mx + 4, 18.5 + i * 0.72, 18.72 + i * 0.72, mz - 3.8, mz + 3.8));
    k.add(PAL.brass, ringGeo(1.3, 2.3, 0.5, mx, 24.7, mz), two, 'gasket');
    k.add(PAL.ceramic, cy(1.2, 1.2, 1.3, mx, 25.85, mz));
    k.add(PAL.steel, cy(0.6, 0.85, 1.5, mx, 27.2, mz), {}, 'aerial');
    // cooling fan at the back
    k.add(PAL.black, ringGeo(4.9, 5.4, 2.6, fan.x, fan.y, fan.z - 1.3, 'z'), two, 'shroud');
    k.add(PAL.iron, blk(fan.x - 2, fan.x + 2, fan.y - 2, fan.y + 2, -19, fan.z - 1.6));
    k.add(PAL.copper, blk(fan.x - 2.3, fan.x + 2.3, fan.y - 1.2, fan.y + 1.2, -18.6, fan.z - 2));
    // lamp, and the two safety switches the door hooks press
    k.add(PAL.plastic, blk(12.6, 14.2, 19.8, 22.2, 10.3, 12.7));
    k.add(PAL.lamp, cy(0.95, 0.95, 2.4, 11.5, 21, 11.5, 'x'), { emissive: 0.9 }, 'bulb');
    k.add(PAL.black, blk(10.6, 12.2, 6.6, 9, 15.4, 18));
    k.add(PAL.black, blk(10.6, 12.2, 21, 23.4, 15.4, 18));
    k.add(PAL.red, blk(10.9, 11.9, 7.3, 8.3, 18, 18.5));
    k.add(PAL.red, blk(10.9, 11.9, 21.7, 22.7, 18, 18.5));
    Object.assign(M, k.build(root));
    const kb = new Kit();
    // circuit board behind the control panel
    kb.add(PAL.pcb, blk(12.6, 24.6, 6, 28.4, 18.4, 18.8));
    kb.add(PAL.relay, blk(13.4, 16.6, 8, 11, 16.2, 18.4));
    kb.add(PAL.tape, blk(18, 22.4, 7.4, 11.6, 15.4, 18.4));
    kb.add(PAL.black, blk(14.5, 19, 14, 16.4, 17.7, 18.4));
    kb.add(PAL.black, blk(20.5, 23, 17.5, 19, 17.7, 18.4));
    kb.add(PAL.steel, cy(0.9, 0.9, 2.2, 22, 14.5, 17.3, 'z'));
    kb.add(PAL.ink, blk(13.4, 24.6, 23.4, 28.2, 17.6, 18.4));
    kb.build(part('board'));
    const f = new Kit();
    f.add(PAL.plastic, cy(1.3, 1.3, 2, 0, 0, 0, 'z'));
    for (let i = 0; i < 5; i++) f.add(PAL.plastic, bx(3.5, 1.7, 0.3, 2.9, 0, 0, [0.55, 0, 0]).rotateZ((i / 5) * TAU));
    f.build(fanBlades);
  }

  // ---- the metal tunnel (waveguide) from the magnetron's aerial to the roof of the box ----
  {
    const k = new Kit(), g = part('guide');
    const { x0, x1, y0, y1, z0, z1 } = gd;
    k.add(PAL.steelMid, blk(port.x1, x1, y0, y0 + 0.3, z0, z1));
    k.add(PAL.steelMid, blk(x0, x1, y1 - 0.3, y1, z0, z1));
    k.add(PAL.steelMid, blk(x0, x1, y0, y1, z0, z0 + 0.3));
    k.add(PAL.steelMid, blk(x0, x1, y0, y1, z1 - 0.3, z1));
    k.add(PAL.steelMid, blk(x0, x0 + 0.3, y0, y1, z0, z1));
    k.add(PAL.steelMid, blk(x1 - 0.3, x1, y0, y1, z0, z1));
    for (const x of [1, 10]) k.add(PAL.steelDark, blk(x, x + 0.7, y0 - 0.1, y1 + 0.1, z0 - 0.2, z1 + 0.2));
    M.guide = Object.values(k.build(g));
    // a frame along its edges that stays solid, so the tunnel is still plainly there when its walls turn see-through
    const e = new Kit(), w = 0.45;
    for (const y of [y0, y1 - w]) for (const z of [z0, z1 - w]) e.add(PAL.steelDark, blk(x0, x1, y, y + w, z, z + w));
    for (const x of [x0, x1 - w]) { for (const z of [z0, z1 - w]) e.add(PAL.steelDark, blk(x, x + w, y0, y1, z, z + w)); for (const y of [y0, y1 - w]) e.add(PAL.steelDark, blk(x, x + w, y, y + w, z0, z1)); }
    e.build(g);
  }

  /** Make a part see-through (it moves into the `shell` group, which pixelpass.js draws as an outline). */
  function setGhost(name, on) {
    const g = parts[name], want = on ? shell : root;
    if (g.parent !== want) { want.add(g); g.traverse((o) => { if (on) o.layers.enable(1); else o.layers.disable(1); }); }
  }
  const lit = new THREE.Color(PAL.cavity), dim = new THREE.Color(PAL.cavityDim), warm = new THREE.Color(0xf6e6b8);
  /** Lamp on or off: the inside of the box brightens. */
  function setLamp(on) {
    for (const m of [M.cav, M.cav2, M.cav3]) m.uniforms.uColor.value.copy(dim).lerp(warm, on);
    M.bulb.uniforms.uEmissive.value = on > 0.5 ? 0.95 : 0; M.bulb.uniforms.uColor.value.set(on > 0.5 ? PAL.lamp : PAL.steelMid);
    M.lampWin.uniforms.uEmissive.value = on > 0.5 ? 0.9 : 0; M.lampWin.uniforms.uColor.value.set(on > 0.5 ? PAL.lamp : PAL.cavityDim);
  }
  setLamp(0);
  /** How see-through the tunnel's walls are: 0 = solid metal, 1 = mostly open (its edge frame stays). */
  const setGuideSee = (see) => { for (const m of M.guide) m.uniforms.uAlpha.value = 1 - 0.68 * see; };
  return { root, shell, parts, door, turntable, glass, fanBlades, M, setDisplay, setGhost, setLamp, setGuideSee };
}
