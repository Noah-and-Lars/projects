// The 3D models: a made-up office building you can see into, the red team's HQ
// room, their van, and the little blocky people. Sizes are in metres.
// x = left/right, y = up, z = towards the camera. The building's front faces +z.
import * as THREE from 'three';
import { PAL, partMaterial } from './materials.js';

export const HQ_X = 60;                    // the HQ room is a separate set, far off to the right
export const FLOOR_H = 3.2;                // height of each storey
export const DOOR_X = -3;                  // front door
export const DESK_X = -1;                  // the desk where the fake email lands
export const JEWEL_X = -1.9;               // the "crown jewels" server

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const box = (w, h, d, color, opts) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), partMaterial(color, opts));
function put(parent, mesh, x, y, z) { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }

// ---------------------------------------------------------------- people
const LOOKS = {
  red: { torso: PAL.gear, legs: PAL.charcoal, skin: PAL.skin, top: 'hood' },
  blue: { torso: PAL.blue, legs: PAL.charcoal, skin: PAL.skinDark, top: 'headset' },
  worker: { torso: PAL.cream, legs: PAL.blueDark, skin: PAL.skin, top: 'hair' },
  boss: { torso: PAL.metalDark, legs: PAL.charcoal, skin: PAL.skin, top: 'grey' },
  guard: { torso: PAL.blueDark, legs: PAL.charcoal, skin: PAL.skinDark, top: 'cap' },
};
/** A blocky person about 1.9 m tall. The group's origin is between the feet; the face looks along +z. */
export function buildPerson(kind, opts = {}) {
  const L = { ...LOOKS[kind], ...opts };
  const g = new THREE.Group();
  const limb = (w, h, d, color, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); put(p, box(w, h, d, color), 0, -h / 2, 0); g.add(p); return p; };
  const legL = limb(0.25, 0.8, 0.27, L.legs, -0.16, 0.8), legR = limb(0.25, 0.8, 0.27, L.legs, 0.16, 0.8);
  const body = new THREE.Group(); g.add(body);
  put(body, box(0.62, 0.72, 0.36, L.torso), 0, 1.16, 0);
  put(body, box(0.44, 0.44, 0.42, L.skin), 0, 1.76, 0);
  const armL = limb(0.19, 0.66, 0.21, L.torso, -0.42, 1.5), armR = limb(0.19, 0.66, 0.21, L.torso, 0.42, 1.5);
  body.add(armL, armR);
  if (L.top === 'hood') {
    put(body, box(0.52, 0.2, 0.5, PAL.charcoal), 0, 1.94, -0.02);
    put(body, box(0.52, 0.5, 0.14, PAL.charcoal), 0, 1.76, -0.24);
    put(body, box(0.48, 0.11, 0.06, PAL.red, { emissive: 0.9 }), 0, 1.8, 0.23);       // glowing red visor
    put(armL, box(0.23, 0.14, 0.25, PAL.red), 0, -0.2, 0);                             // red armband
    put(body, box(0.44, 0.5, 0.2, PAL.metalDark), 0, 1.2, -0.27);                      // backpack
  } else if (L.top === 'headset') {
    put(body, box(0.46, 0.14, 0.44, PAL.hair), 0, 2.0, 0);
    put(body, box(0.56, 0.07, 0.1, PAL.charcoal), 0, 2.07, 0);
    put(body, box(0.08, 0.2, 0.18, PAL.cyan, { emissive: 0.7 }), -0.26, 1.78, 0);
    put(body, box(0.08, 0.2, 0.18, PAL.cyan, { emissive: 0.7 }), 0.26, 1.78, 0);
  } else if (L.top === 'cap') {
    put(body, box(0.48, 0.14, 0.46, PAL.charcoal), 0, 2.02, 0);
    put(body, box(0.44, 0.05, 0.2, PAL.charcoal), 0, 1.97, 0.3);
  } else {
    put(body, box(0.48, 0.16, 0.46, L.top === 'grey' ? PAL.metal : (L.hair ?? PAL.hair)), 0, 2.02, -0.01);
    put(body, box(0.48, 0.3, 0.12, L.top === 'grey' ? PAL.metal : (L.hair ?? PAL.hair)), 0, 1.86, -0.2);
  }
  if (kind === 'boss') put(body, box(0.1, 0.4, 0.04, PAL.amber), 0, 1.26, 0.19);
  // optional extras, switched on and off by the director
  const vest = put(body, box(0.68, 0.6, 0.42, PAL.hivis), 0, 1.2, 0); vest.visible = false;
  const parcel = put(body, box(0.7, 0.16, 0.6, PAL.cream), 0, 1.12, 0.52); parcel.visible = false;
  const p = { group: g, body, legL, legR, armL, armR, vest, parcel };
  /** walk: a number that grows as they walk (legs swing); sit: true = seated */
  p.pose = ({ x = 0, y = 0, z = 0, ry = 0, walk = null, sit = false, visible = true, carry = false, crouch = 0 }) => {
    g.visible = visible; g.position.set(x, y, z); g.rotation.y = ry;
    const sw = walk === null ? 0 : Math.sin(walk * 7) * 0.65;
    legL.rotation.x = sit ? -Math.PI / 2 : sw; legR.rotation.x = sit ? -Math.PI / 2 : -sw;
    armL.rotation.x = carry ? -1.2 : sit ? -0.9 : -sw * 0.8; armR.rotation.x = carry ? -1.2 : sit ? -0.9 : sw * 0.8;
    body.position.y = sit ? -0.32 : walk !== null ? Math.abs(Math.sin(walk * 7)) * 0.05 - crouch : -crouch;
    legL.position.y = legR.position.y = sit ? 0.48 : 0.8 - crouch * 0.5;
    body.rotation.x = crouch * 0.6;
    return p;
  };
  return p;
}

// ---------------------------------------------------------------- the target office
export function buildOffice() {
  const g = new THREE.Group(), shell = new THREE.Group();
  const W = 16, D = 8, H3 = FLOOR_H * 3;
  // ground, pavement, parking lines
  put(g, box(260, 0.2, 200, PAL.asphalt), 20, -0.1, 0);
  put(g, box(22, 0.12, 3.4, PAL.kerb), 0, 0.06, 5.9);
  for (let i = 0; i < 6; i++) put(g, box(0.14, 0.02, 3.2, PAL.concrete), -9 + i * 3.6, 0.01, 11.5);
  // floors, roof, back and side walls
  const floorCols = [PAL.floorLobby, PAL.floorOffice, PAL.floorTop];
  for (let f = 0; f < 3; f++) put(g, box(W, 0.3, D, floorCols[f]), 0, f * FLOOR_H - 0.15 + 0.03, 0);
  put(g, box(W + 0.6, 0.4, D + 0.6, PAL.wallDark), 0, H3 + 0.2, 0);
  put(g, box(W, H3, 0.3, PAL.wall), 0, H3 / 2, -D / 2);
  for (const sx of [-1, 1]) put(g, box(0.3, H3, D, PAL.wallDark), sx * W / 2, H3 / 2, 0);
  put(g, box(0.25, FLOOR_H - 0.3, D, PAL.wallDark), 0, 2 * FLOOR_H + (FLOOR_H - 0.3) / 2, 0);     // wall between the two top rooms
  // roof clutter: air-con box, mast with a blinking light
  put(g, box(2.4, 1.0, 1.8, PAL.metalDark), 4.5, H3 + 0.9, -1);
  put(g, box(0.12, 3.2, 0.12, PAL.metal), -5.5, H3 + 2.0, -1.5);
  const mastLight = put(g, box(0.3, 0.3, 0.3, PAL.red, { emissive: 0.9 }), -5.5, H3 + 3.7, -1.5);
  put(g, box(1.2, 0.1, 0.1, PAL.metal), -5.5, H3 + 2.9, -1.5);

  // ---- front wall (the x-ray "shell"): windows, door, lock ----
  const wall = put(shell, box(W, H3, 0.3, PAL.wall), 0, H3 / 2, D / 2);
  wall.layers.enable(1);
  const rand = rng(11);
  const windows = [];
  for (let f = 1; f < 3; f++) for (let i = 0; i < 6; i++) {
    const lit = (f === 1 && (i === 1 || i === 2 || i === 4)) || (f === 2 && (i === 4 || i === 5)) || rand() > 0.85;
    windows.push(put(shell, box(1.7, 1.5, 0.08, lit ? PAL.windowLit : PAL.windowDark, lit ? { emissive: 0.55 } : {}), -6.5 + i * 2.6, f * FLOOR_H + 1.7, D / 2 + 0.17));
  }
  put(shell, box(7.0, 2.0, 0.08, PAL.windowLit, { emissive: 0.45 }), 3.6, 1.6, D / 2 + 0.17);           // lobby window
  // someone working late, seen as a shadow in a lit window
  put(shell, box(0.46, 0.46, 0.03, PAL.outline), -3.9, FLOOR_H + 1.95, D / 2 + 0.23);
  put(shell, box(0.9, 0.6, 0.03, PAL.outline), -3.9, FLOOR_H + 1.27, D / 2 + 0.23);
  put(shell, box(2.6, 0.5, 0.3, PAL.amber), DOOR_X, 2.95, D / 2 + 0.25);                                  // sign over the door (no name on it)
  put(shell, box(2.2, 2.6, 0.06, PAL.windowDark), DOOR_X, 1.3, D / 2 + 0.16);                             // dark doorway
  const doorL = put(shell, box(1.05, 2.5, 0.08, PAL.cyan, { alpha: 0.55 }), DOOR_X - 0.54, 1.27, D / 2 + 0.24);
  const doorR = put(shell, box(1.05, 2.5, 0.08, PAL.cyan, { alpha: 0.55 }), DOOR_X + 0.54, 1.27, D / 2 + 0.24);
  put(shell, box(0.34, 0.5, 0.14, PAL.charcoal), DOOR_X + 1.6, 1.35, D / 2 + 0.22);                        // the lock (badge reader)
  const lockLight = put(shell, box(0.2, 0.14, 0.06, PAL.red, { emissive: 0.9 }), DOOR_X + 1.6, 1.47, D / 2 + 0.31);
  put(shell, box(0.5, 0.3, 0.5, PAL.metalDark), -7.2, 3.5, D / 2 + 0.4);                                   // security camera
  put(shell, box(0.2, 0.2, 0.3, PAL.charcoal), -7.2, 3.42, D / 2 + 0.75);
  g.add(shell);

  // ---- lobby (ground floor) ----
  put(g, box(3.2, 1.1, 0.9, PAL.wood), 4.2, 0.55, -1.2);
  put(g, box(3.4, 0.08, 1.1, PAL.cream), 4.2, 1.14, -1.2);
  put(g, box(0.6, 0.6, 0.6, PAL.concrete), -6.6, 0.3, -3);
  put(g, box(0.9, 1.3, 0.9, PAL.plant), -6.6, 1.25, -3);
  put(g, box(1.8, 2.5, 0.1, PAL.metal), 0.4, 1.25, -3.8);
  put(g, box(0.06, 2.5, 0.12, PAL.metalDark), 0.4, 1.25, -3.74);
  put(g, box(2.4, 0.03, 1.6, PAL.redDark), DOOR_X, 0.02, 2.8);

  // ---- office (first floor): three desks, each with a screen facing the camera ----
  const y1 = FLOOR_H;
  const screens = [];
  for (const dx of [-5.2, DESK_X, 3.6]) {
    put(g, box(2.2, 0.1, 1.0, PAL.wood), dx, y1 + 0.82, -1.1);
    for (const sx of [-1, 1]) put(g, box(0.1, 0.8, 0.9, PAL.metalDark), dx + sx * 1.0, y1 + 0.4, -1.1);
    put(g, box(1.1, 0.75, 0.1, PAL.charcoal), dx, y1 + 1.42, -1.45);
    put(g, box(0.14, 0.2, 0.1, PAL.charcoal), dx, y1 + 0.96, -1.45);
    screens.push(put(g, box(0.98, 0.62, 0.04, PAL.cyan, { emissive: 0.7 }), dx, y1 + 1.42, -1.38));
    put(g, box(0.6, 0.5, 0.6, PAL.metalDark), dx, y1 + 0.45, 0.25);                                       // chair
  }
  const mail = put(g, box(0.5, 0.32, 0.03, PAL.white, { emissive: 0.9 }), DESK_X, y1 + 1.42, -1.34);       // the email on the middle screen
  put(g, box(1.4, 2.0, 0.5, PAL.metalDark), 6.9, y1 + 1.0, -3.4);
  put(g, box(0.7, 0.7, 0.7, PAL.concrete), -7.2, y1 + 0.35, -3.2);
  put(g, box(0.9, 1.2, 0.9, PAL.plant), -7.2, y1 + 1.3, -3.2);

  // ---- top floor, left: server room ----
  const y2 = FLOOR_H * 2;
  const leds = [];
  const racks = [-6.8, -5.2, -3.6, JEWEL_X];
  racks.forEach((rx, i) => {
    const jewel = i === 3;
    put(g, box(1.1, 2.5, 1.0, jewel ? PAL.gold : PAL.charcoal), rx, y2 + 1.25, -2.6);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) {
      if (rand() > 0.75) continue;
      leds.push(put(g, box(0.12, 0.08, 0.04, PAL.green, { emissive: 0.9 }), rx - 0.3 + c * 0.3, y2 + 0.5 + r * 0.34, -2.08));
    }
  });
  const flag = new THREE.Group();
  put(flag, box(0.06, 0.9, 0.06, PAL.metal), 0, 0.45, 0);
  put(flag, box(0.6, 0.36, 0.04, PAL.red, { emissive: 0.9 }), 0.33, 0.72, 0);
  put(g, flag, JEWEL_X - 0.2, y2 + 2.5, -2.4);

  // ---- top floor, right: the blue team's security room ----
  const bigScreen = put(g, box(5.2, 1.7, 0.1, PAL.blue, { emissive: 0.7 }), 4.1, y2 + 1.95, -3.75);
  const blips = [];
  for (let i = 0; i < 7; i++) blips.push(put(g, box(0.5, 0.1 + rand() * 0.8, 0.04, PAL.cyan, { emissive: 0.9 }), 2.0 + i * 0.7, y2 + 1.5, -3.68));
  put(g, box(5.4, 0.1, 1.1, PAL.metalDark), 4.1, y2 + 0.82, -1.3);
  for (const sx of [-1, 1]) put(g, box(0.1, 0.8, 1.0, PAL.charcoal), 4.1 + sx * 2.5, y2 + 0.4, -1.3);
  const smallScreens = [];
  for (const dx of [2.9, 5.3]) {
    put(g, box(1.0, 0.65, 0.1, PAL.charcoal), dx, y2 + 1.38, -1.6);
    smallScreens.push(put(g, box(0.88, 0.54, 0.04, PAL.cyan, { emissive: 0.7 }), dx, y2 + 1.38, -1.53));
    put(g, box(0.6, 0.5, 0.6, PAL.charcoal), dx, y2 + 0.45, 0.1);
  }

  // street lamp and the red team's van
  put(g, box(0.16, 5.5, 0.16, PAL.metalDark), -11.5, 2.75, 6.6);
  put(g, box(1.4, 0.14, 0.2, PAL.metalDark), -10.9, 5.5, 6.6);
  put(g, box(0.6, 0.12, 0.3, PAL.windowLit, { emissive: 0.9 }), -10.4, 5.4, 6.6);
  const van = new THREE.Group();
  put(van, box(4.6, 1.9, 2.1, PAL.charcoal), 0, 1.35, 0);
  put(van, box(1.3, 1.3, 2.1, PAL.charcoal), -2.9, 1.05, 0);
  put(van, box(0.9, 0.6, 1.9, PAL.windowDark), -3.1, 1.5, 0);
  put(van, box(4.6, 0.16, 0.04, PAL.red), 0, 1.0, 1.07);
  put(van, box(1.2, 0.5, 0.04, PAL.green, { emissive: 0.5 }), 0.8, 1.7, 1.07);
  for (const wx of [-2.6, 1.4]) for (const wz of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10), partMaterial(PAL.outline)); w.rotation.x = Math.PI / 2; put(van, w, wx, 0.42, wz * 0.95); }
  put(van, box(0.06, 1.4, 0.06, PAL.metal), 1.6, 3.0, -0.5);
  const dish = put(van, box(0.7, 0.08, 0.7, PAL.metal), 0, 2.4, 0.2);
  van.position.set(11.5, 0, 11);
  g.add(van);

  // a few far-off city lights so the night is not empty
  const stars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), partMaterial(0xffffff, { emissive: 0.6 }), 60);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 60; i++) { m4.makeTranslation(-90 + rand() * 220, 1 + rand() * rand() * 46, -70 - rand() * 30); stars.setMatrixAt(i, m4); stars.setColorAt(i, new THREE.Color([PAL.windowLit, PAL.cyan, PAL.white, PAL.red][i % 4])); }
  g.add(stars);

  return { group: g, shell, doorL, doorR, lockLight, mastLight, screens, mail, leds, flag, bigScreen, blips, smallScreens, van, dish };
}

// ---------------------------------------------------------------- red team HQ
export function buildHQ() {
  const g = new THREE.Group();
  g.position.x = HQ_X;
  put(g, box(13, 0.3, 9.5, PAL.floorTop), 0, -0.11, 0);      // top sits 4 cm above the street ground, so the two never fight over the same spot (that causes flicker)
  put(g, box(13, 4.6, 0.3, PAL.charcoal), 0, 2.3, -4.75);
  put(g, box(0.3, 4.6, 9.5, PAL.gear), -6.5, 2.3, 0);
  put(g, box(13, 0.08, 0.06, PAL.red, { emissive: 0.8 }), 0, 0.25, -4.58);            // a red light strip along the wall
  // wall screen with a glowing drawing of the target building
  put(g, box(5.6, 2.8, 0.12, PAL.outline), 0.6, 2.7, -4.55);
  const lines = [];
  const ln = (w, h, x, y) => lines.push(put(g, box(w, h, 0.04, PAL.green, { emissive: 0.9 }), 0.6 + x, 2.7 + y, -4.47));
  ln(3.0, 0.06, 0, -1.0); ln(3.0, 0.06, 0, 1.0); ln(0.06, 2.0, -1.5, 0); ln(0.06, 2.0, 1.5, 0); ln(3.0, 0.05, 0, -0.33); ln(3.0, 0.05, 0, 0.33);
  ln(0.4, 0.5, -0.6, -0.75);
  const target = put(g, box(0.34, 0.34, 0.05, PAL.red, { emissive: 0.9 }), 0.6 + 0.9, 2.7 + 0.66, -4.45);
  // a computer desk with glowing screens on one side, a rack of kit on the other: a hacker den, not an office
  put(g, box(2.4, 0.1, 1.0, PAL.metalDark), -4.9, 0.85, -3.8);
  for (const dx of [-5.5, -4.3]) { put(g, box(1.0, 0.7, 0.1, PAL.outline), dx, 1.45, -4.1); put(g, box(0.88, 0.58, 0.04, dx < -5 ? PAL.green : PAL.cyan, { emissive: 0.7 }), dx, 1.45, -4.03); }
  put(g, box(1.3, 2.6, 0.8, PAL.gear), 4.9, 1.3, -4.1);
  for (let i = 0; i < 5; i++) put(g, box(0.9, 0.06, 0.04, i % 2 ? PAL.green : PAL.amber, { emissive: 0.8 }), 4.9, 0.6 + i * 0.42, -3.68);
  // table with a glowing red edge, hanging lamp
  put(g, box(5.4, 0.16, 2.4, PAL.gear), 0, 0.98, 0);
  put(g, box(5.44, 0.05, 2.44, PAL.red, { emissive: 0.7 }), 0, 0.9, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, box(0.16, 0.9, 0.16, PAL.charcoal), sx * 2.4, 0.45, sz * 0.95);
  put(g, box(0.05, 1.2, 0.05, PAL.charcoal), 0, 4.0, 0);
  put(g, box(1.5, 0.14, 0.7, PAL.windowLit, { emissive: 0.9 }), 0, 3.4, 0);
  // the permission letter (slides across the table) and, later, the report
  const letter = new THREE.Group();
  put(letter, box(0.62, 0.03, 0.84, PAL.paper), 0, 0, 0);
  for (let i = 0; i < 4; i++) put(letter, box(0.4, 0.01, 0.05, PAL.metalDark), -0.04, 0.02, -0.24 + i * 0.13);
  const stamp = put(letter, box(0.3, 0.012, 0.2, PAL.red, { emissive: 0.9 }), 0.08, 0.022, 0.28);
  put(g, letter, 0, 1.08, 0);
  const report = new THREE.Group();
  for (let i = 0; i < 5; i++) put(report, box(0.66, 0.07, 0.88, i % 2 ? PAL.cream : PAL.paper), (i % 2) * 0.04, i * 0.07, (i % 3) * 0.03);
  put(report, box(0.4, 0.02, 0.14, PAL.red), 0, 0.34, -0.2);
  put(g, report, 0, 1.1, 0);
  return { group: g, letter, stamp, report, target, lines };
}
