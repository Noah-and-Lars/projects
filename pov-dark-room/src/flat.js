// The room: a small cave chamber deep underground. A desk, a desk lamp (the only light), a cot, food tins,
// a flat rock face behind the desk where you chalk one tally mark per "day", and a steel door in a concrete
// wall on your right. Low-poly rock, warm lamp light, real shadows. Also the researcher who opens the door.
import * as THREE from 'three';
import { M, GLOW, rb, bx, cy, ball, group, paintTex, panel } from './geo.js';
import { hash } from './kit.js';

const PI = Math.PI;
export const ROOM_AT = { cave: [0, 0, 0] };
export const SLAB_Z = -0.72;                         // the chalk wall's face
export const DESK_Y = 0.74;
export const LAMP = { base: [0.25, DESK_Y, -0.48], button: [0.24, DESK_Y + 0.034, -0.36], head: [0.14, 1.28, -0.5] };
export const DOOR = { x: 1.6, z: 0.15, w: 0.82, h: 1.95 };

// ---------- tally marks: groups of five (four strokes and a slash), in rows on the rock face ----------
const SLAB = { x0: -0.5, x1: 0.5, y0: 0.74, y1: 1.72 };
const ROWS = [0.98, 1.15, 1.32];
export function markSpot(i) {                       // centre of mark i on the wall (world x, y)
  const g = Math.floor(i / 5), k = i % 5, row = Math.floor(g / 3), col = g % 3;
  const gx = -0.2 + col * 0.16 + (row % 2) * 0.03, gy = ROWS[row % 3];
  return k < 4 ? [gx - 0.045 + k * 0.03, gy] : [gx, gy];
}
function paintSlab(c, w, h, n, part) {
  // rock: dark warm grey with speckles and cracks
  c.clearRect(0, 0, w, h); c.save();
  c.beginPath(); for (let k = 0; k < 40; k++) { const a = k / 40 * 2 * PI, r = 0.47 + 0.04 * (hash(k * 3.3) - 0.5); const x = w / 2 + Math.cos(a) * r * w * 1.18, y = h / 2 + Math.sin(a) * r * h * 1.12; k ? c.lineTo(Math.max(0, Math.min(w, x)), Math.max(0, Math.min(h, y))) : c.moveTo(x, y); } c.closePath(); c.clip();
  c.fillStyle = '#4a4038'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const x = hash(i * 3.1) * w, y = hash(i * 7.7) * h, r = 0.002 + hash(i * 1.3) * 0.01; c.fillStyle = hash(i * 9.2) > 0.5 ? 'rgba(30,24,20,0.5)' : 'rgba(110,96,82,0.35)'; c.fillRect(x, y, r, r); }
  c.strokeStyle = 'rgba(25,20,16,0.7)'; c.lineWidth = 0.006;
  for (let k = 0; k < 6; k++) { c.beginPath(); let x = hash(k * 11) * w, y = hash(k * 13) * h; c.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (hash(k * 17 + s) - 0.5) * 0.12; y += 0.05 + hash(k * 19 + s) * 0.06; c.lineTo(x, y); } c.stroke(); }
  // chalk marks (texture y runs down from the top of the slab)
  c.lineCap = 'round'; c.strokeStyle = '#ece6da'; c.lineWidth = 0.011;
  const draw = (i, p) => {
    const [mx, my] = markSpot(i), X = mx - SLAB.x0, Y = SLAB.y1 - my, k = i % 5, j = hash(i * 5.3) - 0.5;
    c.beginPath();
    if (k < 4) { c.moveTo(X + j * 0.01, Y - 0.07); c.lineTo(X + j * 0.01 + (hash(i) - 0.5) * 0.012 * p, Y - 0.07 + 0.14 * p); }
    else { c.moveTo(X - 0.07, Y - 0.05); c.lineTo(X - 0.07 + 0.14 * p, Y - 0.05 + 0.1 * p); }
    c.stroke();
  };
  for (let i = 0; i < n; i++) draw(i, 1);
  if (part > 0) draw(n, part);
  c.restore();
}
function buildSlab(g) {
  const w = SLAB.x1 - SLAB.x0, h = SLAB.y1 - SLAB.y0, PXM = 900;
  const cv = document.createElement('canvas'); cv.width = Math.round(w * PXM); cv.height = Math.round(h * PXM);
  const c = cv.getContext('2d'); c.scale(PXM, PXM);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5 }));
  face.position.set((SLAB.x0 + SLAB.x1) / 2, (SLAB.y0 + SLAB.y1) / 2, SLAB_Z); face.receiveShadow = true; g.add(face);
  // the rock the face is cut into: a rough block behind it
  const body = rock(0.7, 3, 11); body.scale.set(0.95, 0.85, 0.35); body.position.set(0, 1.2, SLAB_Z - 0.32); g.add(body);
  let last = '';
  return { set(n, part = 0) { const key = n + ':' + part.toFixed(2); if (key === last) return; last = key; c.save(); paintSlab(c, w, h, n, part); c.restore(); tex.needsUpdate = true; } };
}

// ---------- rock ----------
function rock(r, detail, seed, col = '#5a4c42') {
  const geo = new THREE.IcosahedronGeometry(r, detail);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + 0.16 * (hash(Math.round(v.x * 50) * 7 + Math.round(v.y * 50) * 13 + Math.round(v.z * 50) * 17 + seed) - 0.5); v.multiplyScalar(n); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, M(col)); m.castShadow = true; m.receiveShadow = true; return m;
}
function caveShell(g) {
  const geo = new THREE.IcosahedronGeometry(1, 4);
  const p = geo.attributes.position, v = new THREE.Vector3();
  const R = [2.0, 1.4, 1.75];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const key = Math.round(v.x * 40) * 7 + Math.round(v.y * 40) * 131 + Math.round(v.z * 40) * 1031;
    const n = 1 + 0.1 * (hash(key) - 0.5) + 0.06 * Math.sin(v.x * 7 + v.z * 5) * Math.cos(v.y * 6);
    p.setXYZ(i, v.x * R[0] * n, v.y * R[1] * n, v.z * R[2] * n);
  }
  geo.computeVertexNormals();
  // two rock colours by height (darker low down)
  const cols = [], A = new THREE.Color('#6b5a4c'), B = new THREE.Color('#463a32');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); const c = A.clone().lerp(B, THREE.MathUtils.clamp(0.5 - y * 0.4 + 0.25 * (hash(i * 3.7) - 0.5), 0, 1)); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.BackSide });
  const m = new THREE.Mesh(geo, mat); m.position.set(0.15, 1.05, -0.1); m.receiveShadow = true; g.add(m);
  return m;
}
function floor(g) {
  const tex = paintTex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#3b312a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const x = hash(i * 2.3) * w, y = hash(i * 5.9) * h, r = 2 + hash(i * 8.1) * 9; c.fillStyle = ['#4a3e35', '#2e2621', '#56493f'][i % 3]; c.beginPath(); c.ellipse(x, y, r, r * 0.7, hash(i) * 3, 0, 2 * PI); c.fill(); }
  });
  const m = panel(6, 6, tex, g); m.rotation.x = -PI / 2; m.position.set(0, 0, 0); m.receiveShadow = true;
  // loose stones
  for (let i = 0; i < 14; i++) { const s = rock(0.04 + hash(i * 4.4) * 0.09, 1, i * 31, i % 2 ? '#54473d' : '#43382f'); const a = hash(i * 2.2) * 2 * PI, d = 0.9 + hash(i * 6.6) * 0.8; s.position.set(Math.cos(a) * d * 1.1, 0.02, Math.sin(a) * d - 0.2); s.scale.y = 0.6; g.add(s); }
}

// ---------- furniture ----------
const WOOD = '#8a5a36', WOODd = '#6d4528', TIN = '#9aa0a6';
function desk(g) {
  rb(1.1, 0.04, 0.4, WOOD, 0, DESK_Y - 0.04, -0.49, g, 0.01);
  for (const [x, z] of [[-0.5, -0.33], [0.5, -0.33], [-0.5, -0.65], [0.5, -0.65]]) bx(0.045, DESK_Y - 0.04, 0.045, WOODd, x, 0, z, g);
  bx(1.0, 0.08, 0.02, WOODd, 0, DESK_Y - 0.12, -0.31, g);
  // open notebook and a pencil
  const nb = group(g, -0.2, DESK_Y, -0.45); nb.rotation.y = 0.12;
  const pageTex = paintTex(256, 180, (c, w, h) => { c.fillStyle = '#eee3c8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b9ab8c'; c.lineWidth = 2; for (let y = 22; y < h; y += 16) { c.beginPath(); c.moveTo(10, y); c.lineTo(w - 10, y); c.stroke(); } c.fillStyle = '#6a5d4a'; for (let y = 20; y < h - 30; y += 16) c.fillRect(16 + (y % 3) * 4, y - 9, 60 + hash(y) * 150, 3); c.fillStyle = '#c9b996'; c.fillRect(w / 2 - 2, 0, 4, h); });
  rb(0.3, 0.012, 0.21, '#5a3e2a', 0, 0, 0, nb, 0.004);
  const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.2), new THREE.MeshLambertMaterial({ map: pageTex })); pg.rotation.x = -PI / 2; pg.position.y = 0.0135; pg.receiveShadow = true; nb.add(pg);
  const pen = group(g, 0.0, DESK_Y + 0.006, -0.4); pen.rotation.y = 0.7; const pb = cy(0.004, 0.004, 0.15, '#d9a72e', 0, 0, 0, pen, 6); pb.rotation.z = PI / 2; pb.position.x = 0.075;
  // chalk box and a water bottle (plain, no labels)
  rb(0.08, 0.035, 0.05, '#c7c0b0', -0.45, DESK_Y, -0.35, g, 0.006);
  cy(0.04, 0.04, 0.2, '#6f8aa0', -0.62, 0.0, -0.5, g, 10); cy(0.018, 0.02, 0.03, '#3b4a57', -0.62, 0.2, -0.5, g, 8);
  // a bench to sit on (seen only when you look down)
  rb(0.9, 0.05, 0.32, WOODd, 0, 0.42, 0.12, g, 0.01);
}
// empty food tins piling up on the desk (more each "day")
export const TIN_SPOTS = Array.from({ length: 14 }, (_, i) => { const row = Math.floor(i / 5), k = i % 5; return [0.5 - k * 0.072 - (row % 2) * 0.035, DESK_Y + row * 0.105, -0.635 + (row % 2) * 0.005]; });
function tins(g) {
  return TIN_SPOTS.map(([x, y, z]) => { const t = group(g, x, y, z); cy(0.034, 0.034, 0.1, TIN, 0, 0, 0, t, 12); cy(0.035, 0.035, 0.008, '#7c8288', 0, 0.096, 0, t, 12); cy(0.0345, 0.0345, 0.05, '#b57b3e', 0, 0.025, 0, t, 12); return t; });
}
function lamp(g) {
  const L = group(g);
  const [bxx, by, bz] = LAMP.base, [hx, hy, hz] = LAMP.head;
  cy(0.075, 0.085, 0.03, '#2d2a28', bxx, by, bz, L, 16);
  rb(0.03, 0.014, 0.03, '#c23b22', LAMP.button[0], by + 0.02, LAMP.button[2], L, 0.006);       // the switch (red)
  rb(0.05, 0.02, 0.05, '#2d2a28', LAMP.button[0], by + 0.0, LAMP.button[2], L, 0.006);
  // arm: base -> elbow -> head
  const elbow = new THREE.Vector3(bxx + 0.05, 1.12, bz - 0.02), head = new THREE.Vector3(hx, hy, hz);
  const rod = (a, b) => { const d = b.clone().sub(a), m = cy(0.009, 0.009, d.length(), '#3a3633', 0, 0, 0, L, 6); m.position.copy(a); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); };
  rod(new THREE.Vector3(bxx, by + 0.03, bz), elbow); rod(elbow, head);
  ball(0.016, '#3a3633', elbow.x, elbow.y, elbow.z, L, 1);
  // the shade: a cone pointing at the wall and desk
  const aim = new THREE.Vector3(0.0, 0.8, -0.56);
  const sh = group(L, hx, hy, hz); sh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), aim.clone().sub(head).normalize());
  cy(0.085, 0.03, 0.13, M('#b8742a', { side: THREE.DoubleSide }), 0, -0.13, 0, sh, 16, true);
  cy(0.03, 0.03, 0.03, '#8a531c', 0, -0.01, 0, sh, 12);
  const bulb = ball(0.028, '#d8c9a8', 0, -0.1, 0, sh, 2);
  L.traverse((o) => { if (o.isMesh) { o.castShadow = o !== bulb; o.receiveShadow = true; } });
  // light
  const spot = new THREE.SpotLight('#ffb062', 0, 6, 1.05, 0.55, 1.4);
  spot.position.copy(head.clone().add(aim.clone().sub(head).normalize().multiplyScalar(0.09)));
  spot.target.position.copy(aim); g.add(spot, spot.target);
  spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -0.0006; spot.shadow.camera.near = 0.05; spot.shadow.camera.far = 6;
  const glow = new THREE.PointLight('#ff9a4a', 0, 3.2, 1.6); glow.position.copy(head).add(new THREE.Vector3(0, 0.08, 0.05)); g.add(glow);
  return { spot, glow, bulb, aim };
}
function cot(g) {
  const c = group(g, -1.25, 0, -0.1); c.rotation.y = 0.15;
  for (const z of [-0.9, 0.9]) for (const x of [-0.32, 0.32]) bx(0.03, 0.38, 0.03, '#3d4a3a', x, 0, z, c);
  rb(0.7, 0.05, 1.9, '#3f5c45', 0, 0.38, 0, c, 0.02);
  rb(0.62, 0.12, 1.4, '#9b3d2f', 0, 0.43, 0.2, c, 0.05);                 // sleeping bag
  rb(0.5, 0.1, 0.3, '#d9cfb8', 0, 0.43, -0.7, c, 0.05);                  // pillow
}
// the steel door in a concrete wall
function doorway(g) {
  const W = 1.9, H = 2.5;
  const wallTex = paintTex(512, 672, (c, w, h) => {
    c.fillStyle = '#6e6a63'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { c.fillStyle = hash(i * 1.7) > 0.5 ? 'rgba(40,38,34,0.25)' : 'rgba(150,146,138,0.2)'; c.fillRect(hash(i * 3.3) * w, hash(i * 4.9) * h, 2, 2); }
    c.fillStyle = 'rgba(40,36,30,0.35)'; for (let y = 0; y < h; y += 112) c.fillRect(0, y, w, 3);
    // the hole for the door
    const dx = (W / 2 - DOOR.w / 2 - 0.04) / W * w, dw = (DOOR.w + 0.08) / W * w, dh = (DOOR.h + 0.04) / H * h;
    c.clearRect(dx, h - dh, dw, dh);
  });
  const wall = panel(W, H, wallTex, g, { alpha: true });
  wall.position.set(DOOR.x, H / 2, DOOR.z); wall.rotation.y = -PI / 2; wall.receiveShadow = true; wall.castShadow = true;
  // frame
  const F = '#54585c';
  bx(0.06, DOOR.h + 0.06, 0.08, F, DOOR.x, 0, DOOR.z - DOOR.w / 2 - 0.04, g);
  bx(0.06, DOOR.h + 0.06, 0.08, F, DOOR.x, 0, DOOR.z + DOOR.w / 2 + 0.04, g);
  bx(0.06, 0.06, DOOR.w + 0.16, F, DOOR.x, DOOR.h, DOOR.z, g);
  // the leaf, hinged on its far edge (z+), opening into the room
  const hinge = group(g, DOOR.x - 0.02, 0, DOOR.z + DOOR.w / 2);
  const leaf = group(hinge);
  rb(0.05, DOOR.h, DOOR.w, '#5d6a72', 0, 0, -DOOR.w / 2, leaf, 0.01);
  rb(0.02, 0.6, 0.5, '#526069', -0.03, 1.1, -DOOR.w / 2, leaf, 0.008);
  rb(0.02, 0.6, 0.5, '#526069', -0.03, 0.3, -DOOR.w / 2, leaf, 0.008);
  const wheel = group(leaf, -0.07, 1.05, -DOOR.w / 2);                      // a hand wheel facing the room; spins about x
  const tor = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 6, 16), M('#a3341f')); tor.rotation.y = PI / 2; wheel.add(tor);
  bx(0.02, 0.2, 0.02, '#a3341f', 0, -0.1, 0, wheel); bx(0.02, 0.02, 0.2, '#a3341f', 0, -0.01, 0, wheel);
  const hub = cy(0.022, 0.022, 0.07, '#3f4448', 0, 0, 0, wheel, 8); hub.rotation.z = PI / 2; hub.position.x = 0.035;
  // bolt bar
  bx(0.03, 0.04, 0.3, '#3f4448', -0.04, 1.4, -DOOR.w / 2 - 0.25, leaf);
  hinge.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // outside: a bright cold corridor (a glowing panel behind the opening) and its light
  const glare = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.3), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff') }));
  glare.position.set(DOOR.x + 0.35, 1.15, DOOR.z); glare.rotation.y = -PI / 2; g.add(glare);
  const sun = new THREE.SpotLight('#cfe3ff', 0, 9, 0.62, 0.5, 1.0);
  sun.position.set(DOOR.x + 0.4, 1.75, DOOR.z); sun.target.position.set(-0.6, 0.4, 0.15); g.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.camera.near = 0.1;
  return { hinge, wheel, glare, sun };
}
// the researcher at the door: orange caving suit, helmet with a head torch, a plain blocky face
function researcher(g) {
  const p = group(g);
  const SUIT = '#e0752a', SUITd = '#c1611f', SKIN = '#d9a07a';
  for (const s of [-1, 1]) { rb(0.14, 0.86, 0.15, SUIT, s * 0.1, 0, 0, p, 0.04); rb(0.16, 0.1, 0.27, '#2f2a26', s * 0.1, 0, -0.04, p, 0.03); }
  rb(0.46, 0.66, 0.28, SUIT, 0, 0.84, 0, p, 0.06);
  rb(0.48, 0.07, 0.3, '#2f2a26', 0, 0.9, 0, p, 0.02);                  // harness belt
  for (const s of [-1, 1]) { const a = group(p, s * 0.29, 1.46, 0); a.rotation.z = s * 0.1; rb(0.12, 0.62, 0.13, SUITd, 0, -0.62, 0, a, 0.04); rb(0.1, 0.1, 0.1, '#3a3a3a', 0, -0.7, 0, a, 0.03); }
  const head = group(p, 0, 1.52, 0);
  rb(0.28, 0.29, 0.27, SKIN, 0, 0, 0, head, 0.04);
  for (const s of [-1, 1]) rb(0.042, 0.042, 0.02, '#2a2524', s * 0.062, 0.15, -0.14, head, 0.008);
  rb(0.09, 0.016, 0.02, '#8a4f40', 0, 0.065, -0.14, head, 0.006);
  rb(0.04, 0.05, 0.04, '#c98f6b', 0, 0.1, -0.145, head, 0.012);
  rb(0.33, 0.13, 0.33, '#f2c230', 0, 0.26, 0, head, 0.06);              // helmet
  rb(0.36, 0.025, 0.36, '#e0b020', 0, 0.26, 0, head, 0.01);
  rb(0.06, 0.04, 0.03, '#3a3a3a', 0, 0.31, -0.17, head, 0.01);          // head torch
  ball(0.016, GLOW('#fff6d8'), 0, 0.33, -0.188, head, 1);
  p.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return p;
}

export function buildFlat(scene) {
  const g = group(scene, ...ROOM_AT.cave);
  caveShell(g); floor(g); desk(g); cot(g);
  const slab = buildSlab(g);
  const T = tins(g);
  const lampL = lamp(g);
  const door = doorway(g);
  const man = researcher(g); man.position.set(DOOR.x + 0.15, 0, DOOR.z); man.rotation.y = PI / 2;
  // a few rocks around the slab and in the corners
  for (const [x, y, z, r, s] of [[-0.75, 0.25, -1.0, 0.35, 3], [0.8, 0.2, -1.05, 0.3, 5], [-0.95, 1.9, -0.9, 0.4, 8], [1.1, 0.15, -0.5, 0.22, 9]]) { const k = rock(r, 2, s); k.position.set(x, y, z); g.add(k); }
  const hemi = new THREE.HemisphereLight('#6b4a30', '#1a120c', 0); g.add(hemi);
  return { g, slab, tins: T, lamp: lampL, door, man, hemi };
}
