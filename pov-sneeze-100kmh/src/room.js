// The classroom: floor, walls with windows (a car park outside) and a door (a corridor behind it),
// a whiteboard, desks and chairs, papers and books, beanbags at the back, the students and the teacher,
// and the sneeze effects (air rings, white air particles, speed lines). Units: metres, y up.
// You sit at the middle desk of the back row at the origin, facing -z (the board).
import * as THREE from 'three';
import { M, GLOW, rb, bx, cy, ball, group, paintTex, panel } from './geo.js';
import { buildPerson } from './people.js';
import { hash } from './kit.js';

const PI = Math.PI;
export const ROOM = { x0: -4, x1: 4, z0: -7.6, z1: 5.0, h: 3.0 };
export const COLS = [-2.2, 0, 2.2];
export const ROWS = [0, -1.85, -3.45, -5.0];      // chair positions (row 0 is yours)
export const DESK_Y = 0.72;
export const DOOR = { x: 4, z0: -6.7, z1: -5.7, h: 2.1 };

const wallCol = '#efe6d4', trim = '#c9b99b';
function wallBox(g, w, h, d, x, y, z, col = wallCol) { const m = bx(w, h, d, col, x, y, z, g); m.receiveShadow = true; m.castShadow = true; return m; }

function buildShell(root) {
  const g = group(root), R = ROOM;
  // floor: soft tiles painted once
  const tex = paintTex(1024, 1600, (c, w, h) => {
    c.fillStyle = '#cfd6dc'; c.fillRect(0, 0, w, h);
    const s = w / 16;
    for (let i = 0; i < 16; i++) for (let j = 0; j < 26; j++) { c.fillStyle = (i + j) % 2 ? '#c7cfd6' : '#d3d9de'; c.fillRect(i * s + 1, j * s + 1, s - 2, s - 2); }
  });
  const fl = panel(R.x1 - R.x0, R.z1 - R.z0, tex, g); fl.rotation.x = -PI / 2; fl.position.set(0, 0, (R.z0 + R.z1) / 2); fl.receiveShadow = true;
  // ceiling and light panels
  const ce = bx(R.x1 - R.x0, 0.05, R.z1 - R.z0, '#f4f1ea', 0, R.h, (R.z0 + R.z1) / 2, g);
  for (const x of [-2, 2]) for (const z of [-6, -3, 0, 3]) bx(1.1, 0.03, 0.5, GLOW('#fffaf0'), x, R.h - 0.035, z, g);
  // front wall with the whiteboard and a clock
  wallBox(g, R.x1 - R.x0, R.h, 0.1, 0, 0, R.z0 - 0.05);
  const board = paintTex(1024, 384, (c, w, h) => {
    c.fillStyle = '#fbfcfd'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#2f5fae'; c.lineWidth = 7; c.lineCap = 'round';
    const scrib = (x, y, len, s) => { c.beginPath(); c.moveTo(x, y); for (let i = 0; i < len; i += 12) c.lineTo(x + i, y + 8 * Math.sin(i * 0.15 + s) + 4 * Math.sin(i * 0.41 + s * 2)); c.stroke(); };
    scrib(60, 80, 300, 1); scrib(60, 150, 220, 2); scrib(60, 220, 340, 3);
    c.strokeStyle = '#c0392b'; c.beginPath(); c.arc(720, 180, 90, 0, PI * 2); c.stroke();             // a circle and a triangle (a maths lesson)
    c.beginPath(); c.moveTo(640, 320); c.lineTo(820, 320); c.lineTo(820, 230); c.closePath(); c.stroke();
    c.strokeStyle = '#2b2b2b'; c.lineWidth = 5; c.beginPath(); c.moveTo(560, 60); c.lineTo(560, 330); c.stroke();
  });
  const bm = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.25), new THREE.MeshLambertMaterial({ map: board }));
  bm.position.set(0.3, 1.55, R.z0 + 0.035); g.add(bm);                       // 1.5 cm in front of its frame (same depth = flicker)
  rb(3.5, 1.35, 0.04, '#9aa3ad', 0.3, 0.875, R.z0 + 0.0, g, 0.02);
  rb(3.3, 0.04, 0.1, '#9aa3ad', 0.3, 0.86, R.z0 + 0.06, g, 0.01);                // marker tray
  const clockTex = paintTex(256, 256, (c, w) => { c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 120, 0, PI * 2); c.fill(); c.lineWidth = 12; c.strokeStyle = '#333'; c.stroke(); c.lineWidth = 10; c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 50); c.moveTo(128, 128); c.lineTo(185, 150); c.stroke(); for (let i = 0; i < 12; i++) { const a = i * PI / 6; c.fillStyle = '#333'; c.fillRect(128 + Math.cos(a) * 100 - 4, 128 + Math.sin(a) * 100 - 4, 8, 8); } });
  const cl = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), new THREE.MeshLambertMaterial({ map: clockTex })); cl.position.set(-2.4, 2.45, R.z0 + 0.03); g.add(cl);
  // posters: shapes only, no words
  const poster = (x, col1, col2, seed) => {
    const t = paintTex(256, 340, (c, w, h) => { c.fillStyle = col1; c.fillRect(0, 0, w, h); c.fillStyle = col2; for (let i = 0; i < 6; i++) c.fillRect(30, 30 + i * 50, 80 + 120 * hash(seed + i), 26); c.beginPath(); c.arc(190, 270, 40, 0, PI * 2); c.fill(); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.8), new THREE.MeshLambertMaterial({ map: t })); m.position.set(x, 1.7, R.z0 + 0.025); g.add(m); return m;
  };
  poster(-3.1, '#ffd23f', '#e8574b', 1); poster(2.6, '#7cc6a4', '#2f5fae', 7);
  // left wall: three windows (holes), sills and frames
  const wins = [[-6.9, -5.2], [-4.6, -2.9], [-2.3, -0.6]], wy0 = 0.95, wy1 = 2.45;
  let zc = R.z0;
  for (const [a, b] of wins) { wallBox(g, 0.12, R.h, a - zc, R.x0 - 0.06, 0, (zc + a) / 2); wallBox(g, 0.12, wy0, b - a, R.x0 - 0.06, 0, (a + b) / 2); wallBox(g, 0.12, R.h - wy1, b - a, R.x0 - 0.06, wy1, (a + b) / 2); rb(0.22, 0.04, b - a + 0.1, '#ffffff', R.x0 + 0.05, wy0 - 0.02, (a + b) / 2, g, 0.01); bx(0.05, wy1 - wy0, 0.05, '#ffffff', R.x0 - 0.06, wy0, (a + b) / 2, g); zc = b; }
  wallBox(g, 0.12, R.h, R.z1 - zc, R.x0 - 0.06, 0, (zc + R.z1) / 2);
  // right wall with the doorway (the door itself is separate: it gets blown off)
  const D = DOOR;
  wallBox(g, 0.12, R.h, D.z0 - R.z0, R.x1 + 0.06, 0, (R.z0 + D.z0) / 2);
  wallBox(g, 0.12, R.h - D.h, D.z1 - D.z0, R.x1 + 0.06, D.h, (D.z0 + D.z1) / 2);
  wallBox(g, 0.12, R.h, R.z1 - D.z1, R.x1 + 0.06, 0, (D.z1 + R.z1) / 2);
  for (const z of [D.z0 - 0.04, D.z1 + 0.04]) bx(0.16, D.h, 0.08, trim, R.x1, 0, z, g);
  bx(0.16, 0.08, D.z1 - D.z0 + 0.16, trim, R.x1, D.h, (D.z0 + D.z1) / 2, g);
  // the corridor behind the door: a floor, a far wall, lockers
  bx(4, 0.02, 6, '#bfc6cc', R.x1 + 2.1, -0.01, D.z0 + 0.5, g);
  wallBox(g, 0.1, R.h, 6, R.x1 + 4.1, 0, D.z0 + 0.5, '#e6eef2');
  for (let i = 0; i < 6; i++) rb(0.4, 1.8, 0.5, i % 2 ? '#5c8ecb' : '#4f7fb8', R.x1 + 3.8, 0, D.z0 - 2 + i * 0.75, g, 0.02);
  // back wall: shelves, backpacks on hooks, beanbags (where your chair ends up)
  wallBox(g, R.x1 - R.x0, R.h, 0.1, 0, 0, R.z1 + 0.05);
  for (const x of [-3.0, 3.0]) { rb(1.4, 1.6, 0.4, '#b98a5a', x, 0, R.z1 - 0.2, g, 0.03); for (let i = 0; i < 3; i++) rb(1.3, 0.03, 0.36, '#8a6440', x, 0.5 + i * 0.5, R.z1 - 0.22, g, 0.01); for (let i = 0; i < 4; i++) rb(0.12, 0.3, 0.22, ['#e8574b', '#2f5fae', '#7cc6a4', '#ffd23f'][i], x - 0.45 + i * 0.28, 0.53, R.z1 - 0.24, g, 0.02); }
  for (let i = 0; i < 4; i++) rb(0.42, 0.5, 0.2, ['#e56b6f', '#5c8ecb', '#7cc6a4', '#9b7bc8'][i], -1.1 + i * 0.75, 1.0, R.z1 - 0.12, g, 0.08);
  const bean = (x, z, col, s) => { const b = ball(0.55 * s, col, x, 0.3 * s, z, g, 2); b.scale.y = 0.62; b.castShadow = b.receiveShadow = true; return b; };
  bean(-0.55, 4.55, '#e8574b', 1); bean(0.55, 4.6, '#ffd23f', 0.95); bean(0, 4.75, '#5c8ecb', 1.05);
  // a plant and the bin
  cy(0.18, 0.14, 0.35, '#c0703a', 3.5, 0, -7.1, g, 10); ball(0.35, '#4f9a48', 3.5, 0.62, -7.1, g, 1);
  cy(0.16, 0.13, 0.4, '#7a8590', -3.5, 0, 3.7, g, 10);
  g.traverse((o) => { if (o.isMesh && o !== fl) { o.receiveShadow = true; } });
  return g;
}

// the car park outside the windows (seen from the back of the room after you roll), with alarm lights
function buildOutside(root) {
  const g = group(root);
  const grass = bx(60, 0.02, 60, '#8fbf6a', -34, -0.2, -5, g);
  bx(14, 0.02, 30, '#6b6f78', -12, -0.18, -5, g);
  for (let i = 0; i < 6; i++) bx(0.12, 0.01, 2.4, '#f2f2ee', -9 - (i % 2) * 6, -0.16, -12 + Math.floor(i / 2) * 5, g);
  const alarm = [];
  const cols = ['#d9534f', '#5c8ecb', '#f0c419', '#f2f0ea', '#7cc6a4'];
  for (let i = 0; i < 5; i++) {
    const c = group(g, -10.5 - (i % 2) * 5.5, -0.18, -11 + i * 2.6); c.rotation.y = PI / 2;
    rb(1.8, 0.62, 4.2, cols[i], 0, 0.3, 0, c, 0.12); rb(1.6, 0.5, 2.0, '#3a4a5c', 0, 0.9, 0.15, c, 0.1); rb(1.7, 0.06, 1.8, cols[i], 0, 1.38, 0.2, c, 0.03);
    for (const sx of [-1, 1]) for (const z of [-1.3, 1.3]) { const w = cy(0.33, 0.33, 0.24, '#1d1e22', sx * 0.82, 0.33, z, c, 12); w.rotation.z = PI / 2; w.geometry = w.geometry.clone(); w.geometry.translate(0, -0.12, 0); }
    for (const sx of [-1, 1]) for (const z of [-2.1, 2.1]) alarm.push(rb(0.3, 0.12, 0.05, '#7a5a20', sx * 0.6, 0.68, z, c, 0.03));
  }
  for (let i = 0; i < 14; i++) { const x = -18 - 6 * hash(i), z = -20 + i * 3; cy(0.12, 0.15, 1.2, '#7a5a3e', x, -0.2, z, g, 6); const t = ball(1.4 + hash(i * 3) * 0.8, i % 2 ? '#5c9a48' : '#4f8c45', x, 1.8, z, g, 1); t.scale.y = 1.2; }
  // the school building across the car park
  rb(4, 6, 24, '#d9c7a8', -22, -0.2, -6, g, 0.1);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) bx(0.05, 1.0, 1.4, '#7fa6c9', -19.97, 1.2 + j * 2.4, -16 + i * 2.8, g);
  return { g, alarm };
}

// ---------------- furniture and loose things ----------------
function buildDesk(g, x, z) {
  const d = group(g, x, 0, z);
  rb(1.05, 0.04, 0.56, '#d8b27a', 0, DESK_Y - 0.04, 0, d, 0.012);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(0.035, DESK_Y - 0.04, 0.035, '#5a616b', sx * 0.47, 0, sz * 0.23, d);
  bx(0.95, 0.12, 0.02, '#c9a36c', 0, DESK_Y - 0.17, -0.25, d);
  d.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return d;
}
function buildChair(g, x, z, col = '#3f6fb3') {
  const c = group(g, x, 0, z);
  rb(0.44, 0.04, 0.42, col, 0, 0.43, 0.05, c, 0.02);
  rb(0.44, 0.34, 0.04, col, 0, 0.6, 0.27, c, 0.02).rotation.x = -0.08;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(0.025, 0.43, 0.025, '#5a616b', sx * 0.19, 0, 0.05 + sz * 0.18, c);
  c.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return c;
}
const PAPER_GEO = (() => { const g = new THREE.BoxGeometry(0.21, 0.002, 0.297); return g; })();
function paperMat(seed) {
  const t = paintTex(84, 120, (c, w, h) => { c.fillStyle = '#fbfbf7'; c.fillRect(0, 0, w, h); c.fillStyle = '#9fb4cf'; for (let i = 0; i < 12; i++) c.fillRect(8, 14 + i * 8.5, 64 - 30 * hash(seed + i), 2); });
  return new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide });
}
const PAPER_MATS = Array.from({ length: 4 }, (_, i) => paperMat(i * 9));

export function buildRoom(scene) {
  const root = group(scene);
  buildShell(root);
  const out = buildOutside(root);
  const desks = [], chairs = [], loose = [];
  // desks and chairs; yours is the middle of row 0
  for (const z of ROWS) for (const x of COLS) {
    desks.push(buildDesk(root, x, z - 0.52));
    const ch = buildChair(root, x, z, x === 0 && z === 0 ? '#e56b6f' : '#3f6fb3');
    chairs.push({ x, z, g: ch });
  }
  // the teacher's desk
  const td = group(root, -2.0, 0, -6.55);
  rb(1.6, 0.05, 0.75, '#a77a4a', 0, 0.73, 0, td, 0.015); rb(1.55, 0.7, 0.05, '#8e653c', 0, 0.03, -0.33, td, 0.015);
  for (const sx of [-1, 1]) rb(0.05, 0.73, 0.7, '#8e653c', sx * 0.76, 0, 0, td, 0.015);
  ball(0.09, '#e8574b', 0.5, 0.86, 0.1, td, 1);                                     // an apple
  td.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // papers and books on the desks (loose: they fly). kind, where it rests, a seed
  let n = 0;
  const addPaper = (x, y, z, yaw) => { const m = new THREE.Mesh(PAPER_GEO, PAPER_MATS[n % 4]); m.castShadow = true; m.receiveShadow = true; root.add(m); loose.push({ kind: 'paper', m, rest: new THREE.Vector3(x, y, z), yaw, seed: n++ }); };
  const addBook = (x, y, z, yaw, col) => { const b = group(root); rb(0.17, 0.035, 0.24, col, 0, 0, 0, b, 0.01); bx(0.155, 0.028, 0.008, '#f4f1e6', 0.0, 0.004, 0.119, b); b.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); loose.push({ kind: 'book', m: b, rest: new THREE.Vector3(x, y, z), yaw, seed: n++ }); };
  for (const z of ROWS) for (const x of COLS) {
    const dz = z - 0.52, k = n;
    addPaper(x - 0.18, DESK_Y + 0.005, dz + 0.02, 0.15 * (hash(k) - 0.5));
    addPaper(x + 0.12, DESK_Y + 0.01, dz - 0.03, 0.25 * (hash(k + 1) - 0.5) + 0.2);
    addBook(x + 0.33, DESK_Y + 0.004, dz + 0.04, 0.3 * (hash(k + 2) - 0.5), ['#e8574b', '#2f5fae', '#7cc6a4', '#f0a63a', '#9b7bc8'][k % 5]);
  }
  for (let i = 0; i < 6; i++) addPaper(-2.3 + 0.12 * i, 0.786 + 0.004 * i, -6.5 + 0.03 * (i % 3), 0.3 * (hash(i + 40) - 0.5));
  for (let i = 0; i < 3; i++) addBook(-1.45, 0.784 + i * 0.037, -6.45, 0.1 * i, ['#2f5fae', '#c0392b', '#3a8a5a'][i]);
  // the door (on a hinge at its front edge)
  const door = group(root, DOOR.x, 0, DOOR.z0);
  const slab = rb(0.05, DOOR.h - 0.02, DOOR.z1 - DOOR.z0 - 0.04, '#b5864f', 0, 0, (DOOR.z1 - DOOR.z0) / 2, door, 0.015);
  bx(0.02, 0.5, 0.3, '#9fd0ef', -0.03, 1.3, 0.5, door);                              // its little window
  rb(0.05, 0.03, 0.12, '#c9ccd1', -0.05, 1.0, 0.85, door, 0.01);                     // handle
  door.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // the students: row, column, looks
  const SPEC = [
    { r: 1, c: 1, hairStyle: 'tall', hairCol: '#2a1d18', skin: 2, shirt: '#ffd23f' },   // right in front of you: the big hair
    { r: 1, c: 0, hairStyle: 'pony', hairCol: '#c9a25a', skin: 4, shirt: '#e56b6f' },
    { r: 1, c: 2, hairStyle: 'spiky', hairCol: '#3a2a22', skin: 1, shirt: '#7cc6a4' },
    { r: 2, c: 0, hairStyle: 'short', hairCol: '#1e1b1a', skin: 3, shirt: '#9b7bc8' },
    { r: 2, c: 1, hairStyle: 'bob', hairCol: '#7a4a2a', skin: 0, shirt: '#5c8ecb' },
    { r: 2, c: 2, hairStyle: 'short', hairCol: '#c9a25a', skin: 5, shirt: '#f0a63a' },
    { r: 3, c: 0, hairStyle: 'spiky', hairCol: '#9a5a2a', skin: 0, shirt: '#3a8a5a' },
    { r: 3, c: 2, hairStyle: 'bob', hairCol: '#1e1b1a', skin: 2, shirt: '#e8574b' },
    { r: 0, c: 0, hairStyle: 'short', hairCol: '#3a2a22', skin: 4, shirt: '#2f5fae' },
    { r: 0, c: 2, hairStyle: 'pony', hairCol: '#1e1b1a', skin: 1, shirt: '#c49bff' },
  ];
  const students = SPEC.map((s, i) => { const P = buildPerson(root, s); P.root.position.set(COLS[s.c], 0, ROWS[s.r] + 0.02); return { ...s, P, i }; });
  const teacher = buildPerson(root, { standing: true, hairStyle: 'bun', hairCol: '#5a3a2a', skin: 3, shirt: '#3a8a8a', trousers: '#2e3440', tall: 1.05 });
  // the tissue box the teacher offers (in her right hand)
  const tissues = group(null);
  rb(0.22, 0.12, 0.12, '#7fc1e8', 0, -0.06, 0, tissues, 0.02); rb(0.1, 0.02, 0.05, '#e9f6ff', 0, 0.06, 0, tissues, 0.01);
  const sheet = rb(0.08, 0.1, 0.012, '#ffffff', 0, 0.065, 0, tissues, 0.004); sheet.rotation.z = 0.2;
  teacher.arms[1].fo.add(tissues); tissues.position.set(0, -0.33, -0.05); tissues.rotation.x = -PI / 2;
  // the sneeze: rings, particles, speed lines (all white, see-through)
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false });
  const rings = Array.from({ length: 9 }, () => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 6, 48), ringMat.clone()); m.visible = false; root.add(m); return m; });
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }), 600); puffs.frustumCulled = false; root.add(puffs);
  const lineGeo = new THREE.BoxGeometry(0.008, 0.008, 1); const lines = new THREE.InstancedMesh(lineGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false }), 120); lines.frustumCulled = false; root.add(lines);
  return { root, desks, chairs, loose, door, students, teacher, tissues, rings, puffs, lines, alarm: out.alarm };
}
