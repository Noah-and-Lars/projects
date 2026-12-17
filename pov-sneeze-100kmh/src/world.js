// The world: the inside of your car (made-up, no brand), the motorway and the traffic.
// Your car never moves: it sits at the origin facing -z, and the road, the scenery and the other
// vehicles slide past it. Everything that repeats along the road repeats a whole number of times per
// loop (LOOP_DIST), so the last frame joins the first.
import * as THREE from 'three';
import { M, GLOW, rb, bx, cy, ball, group, paintTex, panel } from './geo.js';
import { LOOP_DIST, REAL_T, T_SHUT, BLIND, distAt } from './timeline.js';
const TAU_M = T_SHUT + BLIND / 2, S_M = distAt(TAU_M);     // every wrap happens here, with your eyes shut
import { hash, clamp, lerp } from './kit.js';

const PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const LANE = 3.6;                  // lane width; you drive in the middle of three lanes, traffic on the right
export const EYE = V(-0.37, 1.24, 0.3);   // your eyes in the car (left-hand drive)
export const WHEEL = { c: V(-0.37, 0.84, -0.58), tilt: -0.42, R: 0.17 };   // centre; tilt < 0: the top of the rim leans forward; radius
export const BUMPER_Z = -2.45;            // your front bumper
const AHEAD = 300, BEHIND = 40;           // the stretch of road that is drawn

// a repeating thing along the road: spacing that divides one loop exactly, and the indices in view
export function rep(nominal) { const n = Math.max(1, Math.round(LOOP_DIST / nominal)); return { n, p: LOOP_DIST / n }; }
function inView(R, s, from = -BEHIND, to = AHEAD) { const out = []; for (let k = Math.ceil((s + from) / R.p); k * R.p - s <= to; k++) out.push(k); return out; }
const instM = new THREE.Matrix4(), instQ = new THREE.Quaternion(), instS = new THREE.Vector3();

// ---------------- your car, inside ----------------
function buildCabin(root) {
  const g = group(root);
  const DASH = '#3b3f4a', DASH2 = '#2f333c', TRIM = '#575c68', ROOF = '#c9c4ba', BODY = '#4e9a92', SEAT = '#3a3d47';
  // dashboard: a long soft slab, a top that runs forward to the windscreen, the driver's instrument hood
  rb(1.78, 0.36, 0.5, DASH, 0, 0.6, -1.0, g, 0.06);
  rb(1.74, 0.06, 0.6, DASH2, 0, 0.88, -1.2, g, 0.03).rotation.x = 0.1;
  rb(0.5, 0.1, 0.26, DASH, -0.37, 0.95, -0.9, g, 0.04);                      // hood over the dials
  rb(0.46, 0.03, 0.08, DASH2, -0.37, 1.05, -0.79, g, 0.012);                 // its lip
  // the instrument screen (painted each frame by stage.js)
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 220;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.172), new THREE.MeshBasicMaterial({ map: tex }));
  scr.position.set(-0.37, 0.975, -0.758); scr.rotation.x = -0.22; g.add(scr);
  // centre screen (a plain map, no words) and air vents
  const map = paintTex(256, 160, (c, w, h) => {
    c.fillStyle = '#1d2733'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#3a4c60'; c.lineWidth = 6; for (const [a, b, d, e] of [[0, 40, 256, 90], [60, 0, 120, 160], [180, 0, 210, 160]]) { c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }
    c.strokeStyle = '#5fb0ff'; c.lineWidth = 9; c.beginPath(); c.moveTo(128, 160); c.lineTo(132, 90); c.lineTo(150, 0); c.stroke();
    c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(128, 118); c.lineTo(140, 146); c.lineTo(128, 138); c.lineTo(116, 146); c.closePath(); c.fill();
  });
  const ms = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.15), new THREE.MeshBasicMaterial({ map: map }));
  ms.position.set(0.12, 0.86, -0.735); ms.rotation.x = -0.15; g.add(ms);
  rb(0.27, 0.18, 0.03, '#202329', 0.12, 0.775, -0.755, g, 0.01).rotation.x = -0.15;
  for (const x of [-0.78, -0.05, 0.28, 0.75]) { rb(0.13, 0.06, 0.03, '#25282f', x, 0.8, -0.745, g, 0.012); for (let i = 0; i < 3; i++) bx(0.11, 0.006, 0.01, '#141619', x, 0.812 + i * 0.016, -0.728, g); }
  // centre console between the seats, gear selector
  rb(0.26, 0.42, 0.7, DASH2, 0.12, 0.3, -0.4, g, 0.05);
  rb(0.06, 0.09, 0.06, '#1b1d22', 0.12, 0.72, -0.3, g, 0.02);
  // steering column and wheel (rim, hub, three spokes); the wheel leans back towards you
  const W = group(g, WHEEL.c.x, WHEEL.c.y, WHEEL.c.z); W.rotation.x = WHEEL.tilt;
  const col = cy(0.045, 0.06, 0.32, '#26292f', 0, 0, 0, W, 10); col.rotation.x = -PI / 2; col.position.z = -0.32 * 0 - 0.02;
  col.geometry = col.geometry.clone(); col.geometry.translate(0, 0, 0);
  const spin = group(W);                       // turns when you steer
  const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL.R, 0.023, 8, 40), M('#1f2126')); spin.add(rim);
  rb(0.1, 0.075, 0.045, '#2a2d33', 0, -0.04, -0.005, spin, 0.02);             // hub (plain, no badge)
  rb(0.05, 0.035, 0.01, '#3a3e46', 0, -0.02, 0.02, spin, 0.008);
  for (const a of [0, PI, -PI / 2]) {                                         // spokes: left, right, down
    const s = rb(0.026, WHEEL.R - 0.045, 0.022, '#2a2d33', 0, 0, 0, null, 0.01);
    const piv = group(spin); piv.rotation.z = a; s.geometry = s.geometry.clone(); s.geometry.rotateZ(-PI / 2); s.geometry.translate(0.045, 0, 0); piv.add(s);
  }
  // windscreen frame: A-pillars, the top rail, the roof lining, the sun visors (no mirror glass: the inside mirror is angled away)
  for (const sx of [-1, 1]) {
    const a = V(sx * 0.76, 0.88, -1.45), b = V(sx * 0.66, 1.46, -0.56), mid = a.clone().add(b).multiplyScalar(0.5);
    const p = rb(0.1, a.distanceTo(b) + 0.04, 0.08, TRIM, 0, -(a.distanceTo(b) + 0.04) / 2, 0, null, 0.03);
    const pg = group(g, mid.x, mid.y, mid.z); pg.add(p);
    pg.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
  }
  rb(1.4, 0.06, 0.12, TRIM, 0, 1.43, -0.56, g, 0.03);
  rb(1.44, 0.05, 1.2, ROOF, 0, 1.47, 0.06, g, 0.02);
  for (const sx of [-1, 1]) { const v = rb(0.5, 0.025, 0.2, '#b8b2a6', sx * 0.36, 1.44, -0.44, g, 0.012); v.rotation.x = 0.12; }
  const mir = group(g, 0.02, 1.38, -0.62); mir.rotation.set(-0.15, 1.15, 0);   // the inside mirror, turned away to the passenger side
  rb(0.2, 0.065, 0.03, '#2a2d33', 0, -0.03, 0, mir, 0.015);
  bx(0.018, 0.06, 0.018, '#2a2d33', 0, 0.02, 0.0, mir);
  // doors and side windows: the window opening is just a frame (no glass, so nothing reflects)
  for (const sx of [-1, 1]) {
    rb(0.08, 0.5, 1.5, '#454a56', sx * 0.82, 0.45, -0.25, g, 0.03);         // door card
    rb(0.14, 0.05, 1.45, TRIM, sx * 0.8, 0.93, -0.25, g, 0.02);            // window sill
    rb(0.06, 0.48, 0.07, TRIM, sx * 0.74, 1.0, 0.5, g, 0.02);              // B-pillar
    rb(0.05, 0.05, 1.0, TRIM, sx * 0.71, 1.4, 0.0, g, 0.02);               // top of the door frame
  }
  // the seats: you see the passenger seat's edge at the right
  rb(0.5, 0.12, 0.5, SEAT, 0.4, 0.42, 0.1, g, 0.05);
  rb(0.5, 0.62, 0.12, SEAT, 0.4, 0.5, 0.36, g, 0.05).rotation.x = -0.15;
  // the bonnet, seen through the windscreen (with a soft crease line)
  const bon = rb(1.72, 0.12, 1.0, BODY, 0, 0.74, -1.95, g, 0.06); bon.rotation.x = 0.09;
  rb(1.76, 0.2, 0.16, BODY, 0, 0.62, -2.38, g, 0.07);
  bx(0.02, 0.012, 0.95, '#5fb0a7', -0.45, 0.865, -1.93, g).rotation.x = 0.09;
  bx(0.02, 0.012, 0.95, '#5fb0a7', 0.45, 0.865, -1.93, g).rotation.x = 0.09;
  // wipers lying at the bottom of the windscreen
  for (const x of [-0.5, 0.15]) { const wpr = bx(0.62, 0.018, 0.02, '#151618', x, 0.9, -1.47, g); wpr.rotation.z = 0.06; }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scr.castShadow = false;
  return { g, cv, tex, spin };
}

// ---------------- the road and its sides ----------------
function buildRoad(root) {
  const g = group(root);
  const L = AHEAD + BEHIND + 40, zc = -(AHEAD - BEHIND) / 2;
  // asphalt for both carriageways (one wide plane), a slightly darker strip in each wheel track
  const asphalt = (c, w, h) => { c.fillStyle = '#4c4f57'; c.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { c.fillStyle = hash(i) > 0.5 ? '#474a52' : '#53565e'; c.fillRect(hash(i * 3.1) * w, hash(i * 7.7) * h, 2 + hash(i) * 3, 2); } };
  const road = panel(13.2, L, paintTex(128, 128, asphalt), g);
  road.material.map.wrapS = road.material.map.wrapT = THREE.RepeatWrapping; road.material.map.repeat.set(6, 120);
  road.rotation.x = -PI / 2; road.position.set(LANE * 0.5, 0, zc); road.receiveShadow = true;
  const road2 = road.clone(); road2.position.set(-LANE * 1.5 - 7.4 - 2.0, 0, zc); g.add(road2);
  // central reservation: a strip of grass and a concrete barrier; verge and grass on the right
  const grassTex = paintTex(64, 64, (c, w, h) => { c.fillStyle = '#7fae5a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { c.fillStyle = hash(i + 4) > 0.5 ? '#76a453' : '#88b862'; c.fillRect(hash(i * 2.3) * w, hash(i * 5.9) * h, 3, 3); } });
  grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping; grassTex.repeat.set(40, 160);
  const grass = panel(400, L, grassTex, g); grass.rotation.x = -PI / 2; grass.position.set(0, -0.06, zc); grass.receiveShadow = true;
  const cbX = -LANE * 1.5 - 1.0;
  rb(0.5, 0.85, L, '#c9c6bd', cbX, 0, zc, g, 0.08);                         // concrete barrier
  rb(0.62, 0.12, L, '#b5b2a9', cbX, 0, zc, g, 0.04);
  // edge lines (solid) a few mm above the asphalt; lane dashes are instanced and move
  for (const x of [-LANE * 1.5 + 0.25, LANE * 1.5 - 0.1]) bx(0.15, 0.01, L, '#f2f2ee', x, 0.012, zc, g);
  for (const x of [cbX - 0.6, cbX - 0.6 - 3 * LANE]) bx(0.15, 0.01, L, '#f2f2ee', x, 0.012, zc, g);
  // guard rail on the right: a steel band on posts
  const railX = LANE * 1.5 + 1.6;
  bx(0.06, 0.3, L, '#b7bcc4', railX, 0.5, zc, g);
  bx(0.07, 0.05, L, '#8e939b', railX, 0.47, zc, g);
  g.traverse((o) => { if (o.isMesh && o !== grass && o !== road && o !== road2) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, railX, cbX };
}

// instanced repeating things: lane dashes, rail posts, marker posts, trees, bushes, patches
function instanced(root, geo, mat, count, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, count); m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; root.add(m); return m;
}
const bottomBox = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return g; };
function buildScenery(root, R) {
  const S = {};
  S.dash = { R: rep(12), m: instanced(root, bottomBox(0.15, 0.01, 3.0), M('#f2f2ee'), 2 * 40, false) };
  S.patch = { R: rep(17), m: instanced(root, bottomBox(1.0, 0.004, 1.0), M('#44474f'), 30, false) };
  S.post = { R: rep(4), m: instanced(root, bottomBox(0.1, 0.62, 0.08), M('#8e939b'), 90) };
  S.marker = { R: rep(50), m: instanced(root, bottomBox(0.12, 1.0, 0.12), M('#f4f4f0'), 12) };
  S.markerBand = { R: S.marker.R, m: instanced(root, bottomBox(0.13, 0.16, 0.13), M('#2c2f36'), 12, false) };
  // trees: low-poly cones (pines) and blobs (leafy), both sides, several rows deep
  const cone = new THREE.ConeGeometry(1, 1, 7); cone.translate(0, 0.5, 0);
  const blob = new THREE.IcosahedronGeometry(1, 1); blob.translate(0, 1, 0);
  const trunk = new THREE.CylinderGeometry(0.12, 0.16, 1, 6); trunk.translate(0, 0.5, 0);
  S.trees = { R: rep(5.5), pine: instanced(root, cone, M('#3f7d4a'), 150), leaf: instanced(root, blob, M('#5c9a48'), 150), trunk: instanced(root, trunk, M('#7a5a3e'), 300) };
  S.bush = { R: rep(3.2), m: instanced(root, blob, M('#4f8c45'), 200) };
  // a bridge over the motorway, once a loop (it passes over during the end text)
  S.bridge = { R: rep(LOOP_DIST), g: buildBridge(root, R) };
  // a blue motorway sign with arrows only (no words), once a loop
  S.sign = { R: rep(LOOP_DIST), g: buildSign(root, R) };
  return S;
}
function buildBridge(root, R) {
  const g = group(root);
  rb(46, 0.9, 7, '#bdb8ad', -6, 5.3, 0, g, 0.1);
  rb(46, 0.5, 0.3, '#a9a49a', -6, 6.2, -3.3, g, 0.05); rb(46, 0.5, 0.3, '#a9a49a', -6, 6.2, 3.3, g, 0.05);
  for (const x of [R.cbX, R.railX + 1.4, -LANE * 1.5 - 13]) rb(1.0, 5.3, 4.5, '#b0aba0', x, 0, 0, g, 0.08);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function buildSign(root, R) {
  const g = group(root);
  const tex = paintTex(512, 256, (c, w, h) => {
    c.fillStyle = '#2f5fae'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffffff'; c.lineWidth = 10; c.strokeRect(12, 12, w - 24, h - 24);
    c.fillStyle = '#ffffff';
    const arrow = (x, ang) => { c.save(); c.translate(x, 150); c.rotate(ang); c.fillRect(-12, -20, 24, 90); c.beginPath(); c.moveTo(-42, -16); c.lineTo(0, -78); c.lineTo(42, -16); c.closePath(); c.fill(); c.restore(); };
    arrow(150, 0); arrow(360, 0.6);
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.1), new THREE.MeshLambertMaterial({ map: tex }));
  board.position.set(0, 3.4, 0); board.rotation.y = -0.08; g.add(board);
  rb(4.3, 2.2, 0.08, '#8e939b', 0, 2.3, -0.06, g, 0.02).rotation.y = -0.08;
  for (const x of [-1.6, 1.6]) bx(0.14, 3.6, 0.14, '#8e939b', x, 0, -0.12, g);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ---------------- vehicles ----------------
const SKIN = ['#f0bd95', '#c98c62', '#8d5a3b', '#e7b38a'], HAIR = ['#3a2a22', '#1e1b1a', '#c9a25a', '#7a4a2a', '#9a9a9a'];
function blockyHead(parent, x, y, z, k) {
  const h = group(parent, x, y, z);
  rb(0.22, 0.26, 0.22, SKIN[k % 4], 0, 0, 0, h, 0.05);
  rb(0.235, 0.09, 0.235, HAIR[k % 5], 0, 0.2, 0.0, h, 0.04);
  rb(0.235, 0.2, 0.06, HAIR[k % 5], 0, 0.06, 0.09, h, 0.03);                  // hair at the back
  for (const s of [-1, 1]) rb(0.03, 0.035, 0.01, '#2d2a32', s * 0.05, 0.13, -0.112, h, 0.008);   // plain blocky eyes (face is -z)
  return h;
}
// a made-up car (no badge): body, glasshouse with see-through tinted windows, a driver, wheels, lights
export function buildCar(root, col, k, { van = false } = {}) {
  const g = group(root);
  const L = van ? 4.9 : 4.3, Wd = 1.8;
  rb(Wd, 0.62, L, col, 0, 0.3, 0, g, 0.12);
  const glass = new THREE.MeshLambertMaterial({ color: new THREE.Color('#2b3a4a'), transparent: true, opacity: 0.55, flatShading: true });
  if (van) rb(Wd - 0.04, 1.05, L - 1.3, col, 0, 0.88, 0.45, g, 0.1);
  const cab = rb(Wd - 0.16, 0.5, van ? 1.0 : 2.1, glass, 0, 0.9, van ? -1.3 : 0.15, g, 0.1); cab.castShadow = false;
  if (!van) rb(Wd - 0.12, 0.06, 1.9, col, 0, 1.38, 0.2, g, 0.03);              // roof
  for (const sx of [-1, 1]) for (const z of [-L / 2 + 0.85, L / 2 - 0.8]) { const w = cy(0.33, 0.33, 0.24, '#1d1e22', sx * (Wd / 2 - 0.08), 0.33, z, g, 12); w.rotation.z = PI / 2; w.geometry = w.geometry.clone(); w.geometry.translate(0, -0.12, 0); }
  // tail lights (back is +z) and headlights (front is -z)
  const tails = [];
  for (const sx of [-1, 1]) { tails.push(rb(0.34, 0.12, 0.04, '#8a1f1f', sx * 0.62, 0.68, L / 2 - 0.01, g, 0.03)); rb(0.3, 0.1, 0.04, '#fff6d8', sx * 0.62, 0.66, -L / 2 + 0.01, g, 0.03); }
  rb(0.4, 0.12, 0.03, '#e8e6df', 0, 0.42, L / 2 + 0.005, g, 0.02);           // blank number plate
  rb(0.4, 0.12, 0.03, '#e8e6df', 0, 0.42, -L / 2 - 0.005, g, 0.02);
  const head = blockyHead(g, -0.38, 0.98, van ? -1.25 : -0.05, k);
  if (k % 3 === 1 && !van) blockyHead(g, 0.38, 0.98, -0.05, k + 2);
  g.traverse((o) => { if (o.isMesh && o.material !== glass) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, tails, L };
}
// the truck in front of you: a box trailer seen mostly from behind
function buildTruck(root) {
  const g = group(root);
  const W = 2.55, L = 13.4;
  rb(W, 2.75, L, '#ebe7df', 0, 1.25, 0, g, 0.06);                            // the box
  rb(W + 0.02, 0.36, L - 0.2, '#e0782f', 0, 2.25, 0, g, 0.03);                // a stripe, no words
  rb(W - 0.04, 0.12, L, '#4a4d55', 0, 1.13, 0, g, 0.03);                      // floor edge
  // back doors: two panels, hinges, locking bars, handles
  const back = L / 2;
  rb(W - 0.06, 2.62, 0.04, '#dcd8cf', 0, 1.31, back + 0.01, g, 0.02);
  bx(0.03, 2.62, 0.02, '#9da0a6', 0, 1.31, back + 0.04, g);
  for (const x of [-0.75, -0.38, 0.38, 0.75]) bx(0.04, 2.55, 0.03, '#9da0a6', x, 1.34, back + 0.045, g);
  for (const x of [-0.56, 0.56]) rb(0.14, 0.06, 0.05, '#6c7078', x, 2.0, back + 0.06, g, 0.02);
  for (const y of [1.55, 2.4, 3.3]) for (const sx of [-1, 1]) bx(0.12, 0.08, 0.03, '#6c7078', sx * 1.18, y, back + 0.04, g);
  // chassis under the box, wheels (three axles), mud flaps, rear bumper bar (underride guard)
  bx(1.0, 0.25, L - 1.2, '#2c2e33', 0, 0.75, 0, g);
  for (const z of [back - 1.6, back - 2.9, back - 4.2]) for (const sx of [-1, 1]) { const w = cy(0.5, 0.5, 0.5, '#1a1b1e', sx * 0.98, 0.5, z, g, 14); w.rotation.z = PI / 2; w.geometry = w.geometry.clone(); w.geometry.translate(0, -0.25, 0); cy(0.22, 0.22, 0.52, '#7d8189', sx * 0.98, 0.5, z, g, 8).rotation.z = PI / 2; }
  for (const sx of [-1, 1]) rb(0.55, 0.6, 0.04, '#232428', sx * 0.98, 0.18, back - 0.6, g, 0.02);
  rb(2.3, 0.14, 0.12, '#3d4047', 0, 0.48, back - 0.1, g, 0.03);
  for (const sx of [-1, 1]) bx(0.1, 0.5, 0.1, '#3d4047', sx * 0.7, 0.55, back - 0.15, g);
  // light clusters low on the back: brake lights (red, glow when braking), indicators, reversing
  const lights = [];
  for (const sx of [-1, 1]) {
    rb(0.5, 0.2, 0.06, '#2a2c31', sx * 0.95, 0.88, back + 0.0, g, 0.03);
    lights.push(rb(0.2, 0.13, 0.04, '#7a1b17', sx * 1.04, 0.915, back + 0.04, g, 0.02));
    rb(0.11, 0.13, 0.04, '#d8891f', sx * 0.82, 0.915, back + 0.04, g, 0.02);
  }
  rb(0.52, 0.12, 0.03, '#f2d94a', 0, 0.84, back + 0.02, g, 0.02);             // blank yellow plate
  // reflective red-and-white marker strips along the back edge
  for (let i = 0; i < 8; i++) bx(0.3, 0.05, 0.02, i % 2 ? '#d9473f' : '#f4f2ec', -1.05 + i * 0.3, 1.18, back + 0.06, g);
  // the cab at the front: you only glimpse it beside the box
  rb(2.45, 2.9, 2.2, '#3f6fb3', 0, 0.55, -back - 1.3, g, 0.12);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // a red glow light per brake light (tiny, so it only tints the bumper and the road)
  const glow = new THREE.PointLight('#ff2a1a', 0, 4, 2); glow.position.set(0, 0.9, back + 0.6); g.add(glow);
  return { g, lights, glow, back };
}

// ---------------- traffic plan ----------------
// Each car keeps its own speed; its distance ahead of you (rel) wraps round once a loop. Every wrap
// happens while your eyes are shut (real time 6.9-7.8 s), so nothing ever pops in or out on screen.
export const TRAFFIC = [
  // lane: -1 = left (overtaking, faster), +1 = right (slower), 0 = yours (ahead of the truck), -3/-4 = the other carriageway
  // k: laps gained (+1) or lost (-1) on you per loop; lo: where it sits (metres ahead) when it wraps
  { lane: -1, k: 1, span: 150, lo: -60, col: '#d9534f' },
  { lane: -1, k: 1, span: 150, lo: -12, col: '#f2f0ea' },
  { lane: -1, k: 1, span: 150, lo: 40, col: '#3f4a5c' },
  { lane: 1, k: -1, span: 160, lo: -70, col: '#f0c419' },
  { lane: 1, k: -1, span: 160, lo: -18, col: '#5c8ecb', van: true },
  { lane: 1, k: -1, span: 160, lo: 30, col: '#8fbf6a' },
  { lane: 0, k: 0, span: 1, lo: 0, col: '#9b7bc8' },
  ...Array.from({ length: 6 }, (_, i) => ({ lane: i % 2 ? -4 : -3, k: -3, span: 301, lo: -45, off: i * 50 + 12 * (i % 3), col: ['#c9c9c9', '#e26d5a', '#4f6d9a', '#f2f0ea', '#6a6f78', '#d98d26'][i], oncoming: true })),
];

// how far ahead of your bumper (metres) traffic car c is at real time tau, having driven s
export function relOf(c, s, tau, gap) {
  if (c.lane === 0) return gap + 38 + 5 * Math.sin(tau * 0.5);       // keeps ahead of the truck
  const vc = (LOOP_DIST + c.k * c.span) / REAL_T;                     // its own steady speed (m/s)
  // distance gained on you since the middle of the blind second, wrapped into [lo, lo + span]
  const d = vc * (tau - TAU_M) - (s - S_M) + (c.off ?? 0);
  return c.lo + ((d % c.span) + c.span) % c.span;
}

export function buildWorld(scene) {
  const root = group(scene);
  const cabin = buildCabin(root);
  const road = buildRoad(root);
  const S = buildScenery(root, road);
  const truck = buildTruck(root);
  const cars = TRAFFIC.map((c, i) => ({ ...c, ...buildCar(root, c.col, i, { van: c.van }) }));
  for (const c of cars) if (c.oncoming) c.g.rotation.y = PI;
  // distant hills (do not move: they are far away)
  const hills = group(root);
  for (let i = 0; i < 16; i++) {
    const r = 70 + 90 * hash(i * 3.3), x = -520 + i * 70 + 30 * hash(i), z = -380 - 120 * hash(i * 1.7);
    const h = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), M(i % 2 ? '#8fb47a' : '#9cbf84')); h.scale.y = 0.35 + 0.25 * hash(i * 9.1); h.position.set(x, -r * h.scale.y * 0.35, z); hills.add(h);
  }
  return { root, cabin, road, S, truck, cars };
}

// put the world where it is at distance driven s (metres), with the truck `gap` metres ahead and the traffic at real time tau
export function placeWorld(W, s, gap, tau, brakeOn, steer = 0) {
  const { S, road } = W;
  const ws = (k, R) => -(k * R.p - s);                     // world item k at this z (ahead = negative z)
  let i = 0;
  // lane dashes between the three lanes (two lines)
  for (const k of inView(S.dash.R, s)) for (const x of [-LANE / 2, LANE / 2]) { if (i >= S.dash.m.count) break; instM.makeTranslation(x, 0.012, ws(k, S.dash.R)); S.dash.m.setMatrixAt(i++, instM); }
  S.dash.m.count = i; S.dash.m.instanceMatrix.needsUpdate = true;
  i = 0; for (const k of inView(S.patch.R, s)) { const h = hash(k % S.patch.R.n); if (i >= 30) break; instS.set(0.8 + 2.4 * h, 1, 1.2 + 3 * hash(h * 9)); instQ.setFromAxisAngle(V(0, 1, 0), 0.2 * h); instM.compose(V(-4.5 + 9 * hash(h * 3.7), 0.005, ws(k, S.patch.R)), instQ, instS); S.patch.m.setMatrixAt(i++, instM); }
  S.patch.m.count = i; S.patch.m.instanceMatrix.needsUpdate = true;
  i = 0; for (const k of inView(S.post.R, s, -BEHIND, 200)) { if (i >= 90) break; instM.makeTranslation(road.railX + 0.08, 0, ws(k, S.post.R)); S.post.m.setMatrixAt(i++, instM); }
  S.post.m.count = i; S.post.m.instanceMatrix.needsUpdate = true;
  i = 0; for (const k of inView(S.marker.R, s)) { if (i >= 12) break; instM.makeTranslation(road.railX + 0.6, 0, ws(k, S.marker.R)); S.marker.m.setMatrixAt(i, instM); instM.makeTranslation(road.railX + 0.6, 0.7, ws(k, S.marker.R)); S.markerBand.m.setMatrixAt(i, instM); i++; }
  S.marker.m.count = S.markerBand.m.count = i; S.marker.m.instanceMatrix.needsUpdate = S.markerBand.m.instanceMatrix.needsUpdate = true;
  // trees in rows on both sides
  let ip = 0, il = 0, it = 0;
  for (const k of inView(S.trees.R, s, -BEHIND, AHEAD)) {
    const kk = k % S.trees.R.n;
    for (let row = 0; row < 4; row++) {
      const h = hash(kk * 7.13 + row * 3.1);
      if (h < 0.35) continue;
      const side = row < 2 ? 1 : -1, dist = (row % 2) * 9;
      const x = side > 0 ? road.railX + 5 + dist + 6 * hash(h * 5.1) : road.cbX - 3 * LANE - 4.5 - dist - 6 * hash(h * 5.1);
      const z = ws(k, S.trees.R) + 3 * hash(h * 2.2);
      const tall = 4 + 6 * hash(h * 8.3), wide = 1.4 + 1.4 * hash(h * 4.4);
      if (hash(h * 6.6) > 0.5 && ip < 150) { instM.compose(V(x, 0.9, z), instQ.identity(), V(wide, tall, wide)); S.trees.pine.setMatrixAt(ip++, instM); }
      else if (il < 150) { instM.compose(V(x, 1.2, z), instQ.setFromAxisAngle(V(0, 1, 0), h * 6), V(wide * 1.2, tall * 0.28, wide * 1.2)); S.trees.leaf.setMatrixAt(il++, instM); }
      if (it < 300) { instM.compose(V(x, 0, z), instQ.identity(), V(1, 1.3, 1)); S.trees.trunk.setMatrixAt(it++, instM); }
    }
  }
  S.trees.pine.count = ip; S.trees.leaf.count = il; S.trees.trunk.count = it;
  S.trees.pine.instanceMatrix.needsUpdate = S.trees.leaf.instanceMatrix.needsUpdate = S.trees.trunk.instanceMatrix.needsUpdate = true;
  i = 0; for (const k of inView(S.bush.R, s, -BEHIND, 160)) { const h = hash((k % S.bush.R.n) * 3.7); if (h < 0.3 || i >= 200) continue; const x = road.railX + 1.8 + 2.5 * h; instM.compose(V(x, -0.3, ws(k, S.bush.R)), instQ.setFromAxisAngle(V(0, 1, 0), h * 5), V(0.8 + h, 0.45 + 0.3 * h, 0.9 + h)); S.bush.m.setMatrixAt(i++, instM); }
  S.bush.m.count = i; S.bush.m.instanceMatrix.needsUpdate = true;
  // the bridge and the sign: once a loop, at fixed points of the loop
  const once = (obj, at) => { let r = ((at - s) % LOOP_DIST + LOOP_DIST) % LOOP_DIST; if (r > AHEAD) r -= LOOP_DIST; obj.position.z = -r; obj.visible = r > -BEHIND && r < AHEAD; };
  once(S.bridge.g, 372);                 // overhead at about 22.6 s of video
  once(S.sign.g, 150); S.sign.g.position.x = road.railX + 2.2;
  // the truck: its back is `gap` metres ahead of your bumper
  W.truck.g.position.set(0, 0, BUMPER_Z - gap - W.truck.back);
  for (const l of W.truck.lights) l.material = brakeOn ? GLOW('#ff3424') : M('#7a1b17');
  W.truck.glow.intensity = brakeOn ? 3.2 * Math.PI : 0;
  // the traffic
  for (const c of W.cars) {
    const rel = relOf(c, s, tau, gap);
    const x = c.lane === 0 ? 0 : c.lane === -1 ? -LANE : c.lane === 1 ? LANE : (road.cbX - 0.6 - LANE * (c.lane === -3 ? 0.5 : 1.5));
    c.g.position.set(x, 0, BUMPER_Z - rel - c.L / 2);
    if (c.oncoming) c.g.position.z = BUMPER_Z - rel + c.L / 2;
    for (const l of c.tails) l.material = (c.lane === 0 && brakeOn) ? GLOW('#ff3424') : M('#8a1f1f');
  }
  W.cabin.spin.rotation.z = steer;
}
