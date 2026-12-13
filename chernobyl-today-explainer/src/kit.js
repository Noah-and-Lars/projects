// The machines: what was sent in 1986 and what would be sent today.
// Every builder returns { group, ... } with the model standing on y = 0, facing +x unless noted.
// All of them are generic; none is a copy of one real make or model.
import * as THREE from 'three';
import { PAL, partMaterial } from './materials.js';
import { TAU, Kit, bx, blk, cy, barGeo, box, put } from './geo.js';

const wheel = (k, x, z, r = 0.55, w = 0.4) => { k.add(PAL.outline, cy(r, r, w, x, r, z, 'z', 10)); k.add(PAL.steelDark, cy(r * 0.45, r * 0.45, w + 0.06, x, r, z, 'z', 6)); };
/** Spinning rotor: a see-through disc plus two blades. */
function rotor(parent, r, x, y, z, blades = 2) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.04, 12), partMaterial(0xb8c0cc, { alpha: 0.3 })); g.add(disc);
  const bm = partMaterial(PAL.charcoal);
  for (let i = 0; i < blades; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.05, r * 0.14), bm); b.rotation.y = (i / blades) * Math.PI; g.add(b); }
  return g;
}

// ------------------------------------------------------------ today: survey drone (about 1.6 m across)
export function buildDrone() {
  const g = new THREE.Group(), k = new Kit();
  k.add(PAL.charcoal, bx(0.7, 0.22, 0.5, 0, 0.5, 0)); k.add(PAL.steelDark, bx(0.5, 0.12, 0.36, 0, 0.66, 0));
  const arms = [[0.62, 0.55], [0.62, -0.55], [-0.62, 0.55], [-0.62, -0.55]];
  for (const [x, z] of arms) { k.add(PAL.steelDark, barGeo([0, 0.52, 0], [x, 0.56, z], 0.09)); k.add(PAL.charcoal, cy(0.09, 0.09, 0.2, x, 0.6, z, 'y', 6)); }
  // legs, and the measuring pod slung underneath: a camera ball and a radiation sensor tube
  for (const s of [-1, 1]) { k.add(PAL.steelDark, barGeo([s * 0.2, 0.42, 0.2], [s * 0.36, 0, 0.3], 0.05)); k.add(PAL.steelDark, barGeo([s * 0.2, 0.42, -0.2], [s * 0.36, 0, -0.3], 0.05)); k.add(PAL.steelDark, bx(0.05, 0.05, 0.7, s * 0.36, 0.02, 0)); }
  k.add(PAL.hivis, bx(0.34, 0.2, 0.3, 0, 0.3, 0)); k.add(PAL.outline, cy(0.11, 0.11, 0.16, 0.16, 0.2, 0, 'y', 8)); k.add(PAL.steel, cy(0.06, 0.06, 0.5, -0.12, 0.22, 0, 'x', 6));
  k.add(PAL.green, bx(0.07, 0.07, 0.07, 0.62, 0.5, -0.55), { emissive: 0.95 }, 'navG'); k.add(PAL.red, bx(0.07, 0.07, 0.07, 0.62, 0.5, 0.55), { emissive: 0.95 }, 'navR');
  k.add(PAL.white, bx(0.08, 0.06, 0.16, 0.37, 0.5, 0), { emissive: 0.95 }, 'lamp');
  k.build(g);
  const rotors = arms.map(([x, z]) => rotor(g, 0.4, x, 0.72, z));
  return { group: g, rotors };
}

// ------------------------------------------------------------ today: tracked robot with an arm (about 1.2 m long)
export function buildRobot() {
  const g = new THREE.Group(), k = new Kit();
  for (const s of [-1, 1]) {
    k.add(PAL.outline, bx(1.3, 0.34, 0.24, 0, 0.2, s * 0.38)); k.add(PAL.outline, cy(0.2, 0.2, 0.24, 0.62, 0.2, s * 0.38, 'z', 8)); k.add(PAL.outline, cy(0.2, 0.2, 0.24, -0.62, 0.2, s * 0.38, 'z', 8));
    for (const x of [-0.42, 0, 0.42]) k.add(PAL.steel, cy(0.11, 0.11, 0.27, x, 0.18, s * 0.38, 'z', 6));
    // front flippers for climbing rubble
    k.add(PAL.charcoal, bx(0.6, 0.16, 0.12, 0.86, 0.28, s * 0.56, [0, 0, 0.45]));
  }
  k.add(PAL.hivis, bx(1.0, 0.24, 0.5, 0, 0.42, 0)); k.add(PAL.charcoal, bx(0.5, 0.16, 0.44, -0.22, 0.62, 0));
  k.add(PAL.steelDark, cy(0.035, 0.035, 0.9, -0.44, 1.0, 0.18, 'y', 5)); k.add(PAL.steel, bx(0.1, 0.1, 0.1, -0.44, 1.48, 0.18));      // aerial
  k.add(PAL.cyan, bx(0.12, 0.06, 0.03, -0.1, 0.62, 0.23), { emissive: 0.9 }, 'status');
  k.build(g);
  // arm: shoulder, elbow, wrist with a gripper and a camera with its light
  const armMat = partMaterial(PAL.steel), dark = partMaterial(PAL.charcoal);
  const shoulder = new THREE.Group(); shoulder.position.set(0.3, 0.56, 0); g.add(shoulder);
  put(shoulder, box(0.2, 0.2, 0.2, PAL.charcoal, { mat: dark }), 0, 0, 0);
  put(shoulder, box(0.12, 0.8, 0.12, PAL.steel, { mat: armMat }), 0, 0.4, 0);
  const elbow = new THREE.Group(); elbow.position.set(0, 0.8, 0); shoulder.add(elbow);
  put(elbow, box(0.16, 0.16, 0.18, PAL.charcoal, { mat: dark }), 0, 0, 0);
  put(elbow, box(0.7, 0.1, 0.1, PAL.steel, { mat: armMat }), 0.35, 0, 0);
  const wrist = new THREE.Group(); wrist.position.set(0.7, 0, 0); elbow.add(wrist);
  put(wrist, box(0.14, 0.14, 0.16, PAL.charcoal, { mat: dark }), 0, 0, 0);
  put(wrist, box(0.22, 0.04, 0.05, PAL.steelDark), 0.16, 0.06, 0); put(wrist, box(0.22, 0.04, 0.05, PAL.steelDark), 0.16, -0.06, 0);
  put(wrist, box(0.16, 0.12, 0.12, PAL.charcoal, { mat: dark }), -0.04, 0.16, 0);
  const lamp = put(wrist, box(0.05, 0.08, 0.08, PAL.white, { emissive: 0.95 }), 0.06, 0.16, 0);
  shoulder.rotation.z = -0.35; elbow.rotation.z = -0.5;
  return { group: g, shoulder, elbow, wrist, lamp };
}

// ------------------------------------------------------------ today: remote-controlled demolition machine (about 3 m long)
export function buildDemoMachine() {
  const g = new THREE.Group(), k = new Kit();
  for (const s of [-1, 1]) { k.add(PAL.outline, bx(2.4, 0.6, 0.5, 0, 0.32, s * 0.8)); for (const x of [-0.8, 0, 0.8]) k.add(PAL.steelDark, cy(0.2, 0.2, 0.54, x, 0.3, s * 0.8, 'z', 6)); }
  // outriggers
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { k.add(PAL.charcoal, barGeo([sx * 0.9, 0.6, sz * 0.7], [sx * 1.7, 0.12, sz * 1.4], 0.18)); k.add(PAL.steel, bx(0.5, 0.1, 0.5, sx * 1.7, 0.06, sz * 1.4)); }
  k.add(PAL.hivis, bx(1.9, 0.8, 1.2, -0.1, 1.0, 0)); k.add(PAL.charcoal, bx(1.2, 0.3, 1.24, -0.3, 1.5, 0)); k.add(PAL.charcoal, bx(0.5, 0.5, 1.0, -1.1, 0.9, 0));
  k.add(PAL.orange, bx(0.14, 0.14, 0.14, -0.7, 1.74, 0.4), { emissive: 0.95 }, 'beacon');
  k.build(g);
  const arm = partMaterial(PAL.hivis), ram = partMaterial(PAL.steel);
  const a1 = new THREE.Group(); a1.position.set(0.7, 1.3, 0); g.add(a1);
  put(a1, box(1.9, 0.34, 0.4, PAL.hivis, { mat: arm }), 0.95, 0, 0); put(a1, box(1.1, 0.12, 0.12, PAL.steel, { mat: ram }), 0.7, -0.3, 0);
  const a2 = new THREE.Group(); a2.position.set(1.9, 0, 0); a1.add(a2);
  put(a2, box(1.6, 0.28, 0.34, PAL.hivis, { mat: arm }), 0.8, 0, 0); put(a2, box(0.9, 0.1, 0.1, PAL.steel, { mat: ram }), 0.6, 0.26, 0);
  const a3 = new THREE.Group(); a3.position.set(1.6, 0, 0); a2.add(a3);
  put(a3, box(0.5, 0.4, 0.36, PAL.charcoal), 0.2, 0, 0); put(a3, box(1.1, 0.16, 0.16, PAL.steelDark), 0.9, 0, 0);      // breaker
  a1.rotation.z = 0.9; a2.rotation.z = -1.5; a3.rotation.z = -0.6;
  return { group: g, a1, a2, a3 };
}

// ------------------------------------------------------------ today: radiation survey vehicle (8 wheels, about 8 m)
export function buildSurveyTruck() {
  const g = new THREE.Group(), k = new Kit();
  k.add(PAL.olive, bx(7.6, 1.3, 2.7, 0, 1.45, 0)); k.add(PAL.olive, bx(5.6, 0.9, 2.3, -0.7, 2.5, 0));
  k.add(PAL.oliveDark, bx(1.6, 1.0, 2.5, 3.4, 2.0, 0, [0, 0, -0.5])); k.add(PAL.oliveDark, bx(7.8, 0.3, 2.9, 0, 0.9, 0));
  k.add(PAL.glassOld, bx(0.1, 0.5, 1.8, 2.45, 2.6, 0)); for (const s of [-1, 1]) k.add(PAL.glassOld, bx(0.9, 0.4, 0.06, 1.6, 2.6, s * 1.16));
  for (const x of [-2.9, -1.2, 0.9, 2.6]) for (const s of [-1, 1]) wheel(k, x, s * 1.3, 0.62, 0.5);
  // on the roof: sensor mast, air-sampling probe, weather head, aerials, a rack with two drones
  k.add(PAL.steelDark, cy(0.09, 0.09, 2.4, -2.6, 4.1, 0.6, 'y', 6)); k.add(PAL.white, bx(0.5, 0.36, 0.5, -2.6, 5.4, 0.6)); k.add(PAL.steel, cy(0.25, 0.05, 0.3, -2.6, 5.75, 0.6, 'y', 6));
  k.add(PAL.steel, cy(0.12, 0.12, 1.2, -1.2, 3.5, -0.8, 'y', 6)); k.add(PAL.steel, bx(0.5, 0.12, 0.12, -0.95, 4.1, -0.8));
  k.add(PAL.charcoal, bx(1.6, 0.14, 1.4, 0.6, 3.05, 0)); k.add(PAL.charcoal, bx(0.5, 0.2, 0.4, 0.3, 3.2, -0.3)); k.add(PAL.charcoal, bx(0.5, 0.2, 0.4, 0.9, 3.2, 0.35));
  k.add(PAL.steelDark, cy(0.03, 0.03, 2.6, 2.0, 4.2, -0.9, 'y', 4)); k.add(PAL.steelDark, cy(0.03, 0.03, 2.0, 2.0, 3.9, 0.9, 'y', 4));
  k.add(PAL.hivis, bx(1.6, 0.5, 0.05, -1.4, 1.6, 1.37)); k.add(PAL.charcoal, bx(0.5, 0.5, 0.06, -1.4, 1.6, 1.39));       // a plain hazard placard
  k.add(PAL.orange, bx(0.3, 0.2, 0.3, 1.4, 3.06, 0.8), { emissive: 0.95 }, 'beacon');
  k.add(PAL.lamp, bx(0.1, 0.24, 0.4, 3.84, 1.6, 0.9), { emissive: 0.9 }, 'head'); k.add(PAL.lamp, bx(0.1, 0.24, 0.4, 3.84, 1.6, -0.9), { emissive: 0.9 }, 'head');
  const mats = k.build(g);
  return { group: g, mats };
}

// ------------------------------------------------------------ today: army truck with a covered load bed (about 8 m)
export function buildTruck(color = PAL.olive, dark = PAL.oliveDark) {
  const g = new THREE.Group(), k = new Kit();
  k.add(dark, bx(8, 0.4, 2.4, 0, 1.1, 0)); k.add(color, bx(2.0, 1.7, 2.4, 2.9, 2.1, 0)); k.add(PAL.glassOld, bx(0.1, 0.7, 2.0, 3.92, 2.4, 0));
  k.add(color, bx(5.4, 2.0, 2.5, -1.2, 2.3, 0)); k.add(dark, bx(5.5, 0.16, 2.56, -1.2, 3.36, 0)); for (let x = -3.6; x < 1.4; x += 1.2) k.add(dark, bx(0.1, 2.0, 2.54, x, 2.3, 0));
  for (const x of [-3, -1.7, 2.7]) for (const s of [-1, 1]) wheel(k, x, s * 1.15, 0.6, 0.45);
  k.add(PAL.lamp, bx(0.1, 0.22, 0.36, 3.94, 1.5, 0.8), { emissive: 0.9 }, 'head'); k.add(PAL.lamp, bx(0.1, 0.22, 0.36, 3.94, 1.5, -0.8), { emissive: 0.9 }, 'head');
  k.build(g);
  return { group: g };
}

// ------------------------------------------------------------ today: fire engine / emergency truck with blue lights
export function buildFireTruck() {
  const g = new THREE.Group(), k = new Kit();
  k.add(PAL.red, bx(2.2, 2.0, 2.5, 3, 2.0, 0)); k.add(PAL.red, bx(5.6, 2.3, 2.5, -1, 2.15, 0)); k.add(PAL.charcoal, bx(8, 0.4, 2.5, 0, 0.9, 0));
  k.add(PAL.glassOld, bx(0.1, 0.8, 2.1, 4.12, 2.4, 0)); for (const s of [-1, 1]) { k.add(PAL.glassOld, bx(1.2, 0.7, 0.06, 3.1, 2.5, s * 1.26)); k.add(PAL.hivis, bx(7.8, 0.3, 0.05, 0, 1.4, s * 1.27)); for (let x = -3.4; x < 1.6; x += 1.7) k.add(PAL.steel, bx(1.4, 1.2, 0.05, x, 2.3, s * 1.27)); }
  for (const x of [-2.6, 2.9]) for (const s of [-1, 1]) wheel(k, x, s * 1.15, 0.6, 0.45);
  k.add(PAL.steel, bx(5, 0.3, 0.6, -1, 3.5, 0)); for (let x = -3.2; x < 1.4; x += 0.5) k.add(PAL.steel, bx(0.08, 0.1, 0.9, x, 3.62, 0));       // ladder on the roof
  k.add(PAL.blue, bx(0.5, 0.22, 1.8, 3.2, 3.12, 0), { emissive: 0.95 }, 'blue');
  k.add(PAL.lamp, bx(0.1, 0.24, 0.4, 4.12, 1.5, 0.85), { emissive: 0.9 }, 'head'); k.add(PAL.lamp, bx(0.1, 0.24, 0.4, 4.12, 1.5, -0.85), { emissive: 0.9 }, 'head');
  const mats = k.build(g);
  return { group: g, mats };
}

// ------------------------------------------------------------ helicopter (about 18 m). old = the 1986 kind, with a load slung below
export function buildHelicopter(old = true) {
  const g = new THREE.Group(), k = new Kit();
  const body = old ? PAL.khaki : PAL.olive, dark = old ? 0x6a6448 : PAL.oliveDark;
  k.add(body, bx(8.5, 2.6, 2.5, 0, 2.8, 0)); k.add(body, bx(2.2, 2.0, 2.3, 4.9, 2.6, 0, [0, 0, -0.15])); k.add(PAL.glassOld, bx(1.5, 1.1, 2.34, 5.2, 3.0, 0, [0, 0, -0.5]));
  k.add(dark, bx(4.6, 1.1, 1.5, 0.4, 4.5, 0)); k.add(dark, cy(0.5, 0.5, 1.6, 2.2, 4.6, 0.55, 'x', 6)); k.add(dark, cy(0.5, 0.5, 1.6, 2.2, 4.6, -0.55, 'x', 6));
  k.add(body, bx(7.5, 0.9, 0.9, -7.6, 3.6, 0, [0, 0, -0.06])); k.add(body, bx(1.2, 3.0, 0.4, -11.4, 5.0, 0, [0, 0, 0.5])); k.add(dark, bx(2.4, 0.16, 0.8, -10.2, 4.0, 0));
  for (let x = -2.5; x <= 2.5; x += 1.25) for (const s of [-1, 1]) k.add(PAL.glassOld, cy(0.3, 0.3, 0.06, x, 3.1, s * 1.26, 'z', 8));
  for (const s of [-1, 1]) { k.add(PAL.steelDark, barGeo([1, 1.6, s * 1.0], [1.2, 0.5, s * 1.7], 0.14)); wheel(k, 1.2, s * 1.7, 0.45, 0.3); }
  wheel(k, 4.6, 0, 0.4, 0.3);
  k.add(PAL.red, bx(0.2, 0.2, 0.2, 0.4, 5.15, 0), { emissive: 0.95 }, 'beacon');
  k.build(g);
  const main = rotor(g, 10.5, 0.4, 5.5, 0, 3); main.children[0].material.uniforms.uAlpha.value = 0.22;
  const tail = rotor(g, 1.9, -11.8, 5.6, 0.36, 2); tail.rotation.x = Math.PI / 2;
  // slung load: a cable and a big sack (1986: sand, clay, lead and boron were dropped on the open reactor)
  const sling = new THREE.Group(); g.add(sling);
  put(sling, box(0.08, 9, 0.08, PAL.charcoal), 0, -3, 0); put(sling, box(1.9, 1.9, 1.9, PAL.cream), 0, -8.4, 0); put(sling, box(2.0, 0.3, 2.0, PAL.rustDark), 0, -7.6, 0);
  sling.position.y = 1.6; sling.visible = old;
  return { group: g, main, tail, sling };
}

// ------------------------------------------------------------ 1986: a remote-controlled roof-clearing machine that failed (about 2 m)
export function buildOldRobot() {
  const g = new THREE.Group(), k = new Kit();
  for (const x of [-0.75, 0, 0.75]) for (const s of [-1, 1]) { k.add(PAL.steelDark, cy(0.32, 0.32, 0.22, x, 0.32, s * 0.62, 'z', 8)); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.add(PAL.steel, bx(0.07, 0.1, 0.24, x + Math.cos(a) * 0.32, 0.32 + Math.sin(a) * 0.32, s * 0.62)); } }
  k.add(PAL.cream, bx(1.9, 0.4, 1.0, 0, 0.62, 0)); k.add(PAL.concreteOld, bx(1.1, 0.34, 0.8, -0.2, 0.98, 0)); k.add(PAL.steelDark, bx(0.3, 0.26, 0.3, 0.5, 1.0, 0));
  k.add(PAL.steelDark, bx(0.14, 0.7, 1.7, 1.25, 0.5, 0)); k.add(PAL.steelDark, barGeo([0.9, 0.7, 0.4], [1.2, 0.5, 0.4], 0.1)); k.add(PAL.steelDark, barGeo([0.9, 0.7, -0.4], [1.2, 0.5, -0.4], 0.1));     // dozer blade
  k.add(PAL.steelDark, cy(0.03, 0.03, 1.1, -0.7, 1.6, 0.3, 'y', 4));
  k.build(g);
  return { group: g };
}

// ------------------------------------------------------------ today: field command post (tent, dish, generator, light mast)
export function buildCommandPost() {
  const g = new THREE.Group(), k = new Kit();
  // inflatable-frame tent with a ridge
  k.add(PAL.hazmat, bx(10, 2.2, 6, 0, 1.1, 0)); k.add(PAL.hazmat, bx(10, 1.6, 4.3, 0, 2.6, -1.1, [0.6, 0, 0])); k.add(PAL.hazmat, bx(10, 1.6, 4.3, 0, 2.6, 1.1, [-0.6, 0, 0]));
  for (let x = -5; x <= 5; x += 2.5) k.add(PAL.hivis, bx(0.3, 2.3, 6.1, x, 1.1, 0));
  k.add(PAL.windowLit, bx(2.4, 1.9, 0.1, 0, 1.0, 3.02), { emissive: 0.6 }, 'door');
  // satellite dish on a trailer, generator, light mast
  k.add(PAL.charcoal, bx(2.6, 0.5, 1.8, 8, 0.7, 1)); wheel(k, 8, 0.1, 0.4, 0.3); wheel(k, 8, 1.9, 0.4, 0.3);
  const dish = cy(1.3, 0.3, 0.5, 8, 2.4, 1, 'y', 10); dish.translate(-8, -2.4, -1).rotateZ(0.8).translate(8, 2.4, 1); k.add(PAL.white, dish); k.add(PAL.steelDark, cy(0.1, 0.1, 1.4, 8, 1.5, 1, 'y', 5));
  k.add(PAL.orange, bx(1.8, 1.1, 1.0, -8, 0.6, 1)); k.add(PAL.steel, cy(0.08, 0.08, 6.5, -8, 3.3, -0.6, 'y', 5)); k.add(PAL.lamp, bx(1.4, 0.5, 0.3, -8, 6.6, -0.6), { emissive: 0.95 }, 'flood');
  // tables with rugged laptops under an awning
  k.add(PAL.steelDark, bx(3.0, 0.08, 1.0, 0, 0.9, 5)); for (const x of [-1.3, 1.3]) k.add(PAL.steelDark, bx(0.08, 0.9, 0.9, x, 0.45, 5));
  for (const x of [-0.8, 0.3]) { k.add(PAL.charcoal, bx(0.5, 0.04, 0.36, x, 0.96, 5)); k.add(PAL.screen, bx(0.46, 0.32, 0.03, x, 1.14, 4.82), { emissive: 0.7 }, 'laptop'); }
  k.build(g);
  return { group: g };
}

// ------------------------------------------------------------ today: decontamination point (a spray arch, tanks, a tent)
export function buildDecon() {
  const g = new THREE.Group(), k = new Kit();
  for (const s of [-1, 1]) k.add(PAL.steel, cy(0.1, 0.1, 4.4, s * 2.2, 2.2, 0, 'y', 6)); k.add(PAL.steel, cy(0.1, 0.1, 4.4, 0, 4.4, 0, 'x', 6));
  for (let i = 0; i < 5; i++) { k.add(PAL.blue, bx(0.14, 0.14, 0.14, -1.6 + i * 0.8, 4.3, 0)); if (i < 4) for (const s of [-1, 1]) k.add(PAL.blue, bx(0.14, 0.14, 0.14, s * 2.1, 0.8 + i * 0.9, 0)); }
  k.add(PAL.hivis, bx(5.2, 0.12, 5, 0, 0.06, 0)); k.add(PAL.blue, bx(4.6, 0.05, 4.4, 0, 0.14, 0));     // catch basin
  k.add(PAL.white, cy(0.9, 0.9, 1.8, -4, 0.9, 0, 'y', 10)); k.add(PAL.white, cy(0.9, 0.9, 1.8, -4, 0.9, 2.2, 'y', 10)); k.add(PAL.blue, bx(1.2, 0.3, 3.4, -4, 1.95, 1.1));
  k.add(PAL.hazmat, bx(4, 2.4, 4, 6, 1.2, 0)); k.add(PAL.hivis, bx(4.1, 0.3, 4.1, 6, 2.5, 0));
  k.build(g);
  return { group: g };
}

/** A road barrier with a warning board: the edge of the closed zone. */
export function buildCheckpoint() {
  const g = new THREE.Group(), k = new Kit();
  for (let i = 0; i < 5; i++) { k.add(i % 2 ? PAL.white : PAL.red, bx(1.6, 0.28, 0.2, -3.2 + i * 1.6, 1.1, 0)); }
  k.add(PAL.steelDark, bx(0.3, 1.2, 0.3, -4.3, 0.6, 0)); k.add(PAL.steelDark, bx(0.2, 1.1, 0.2, 4.2, 0.55, 0));
  k.add(PAL.hivis, bx(1.6, 1.6, 0.1, 6.4, 2.2, 0)); k.add(PAL.charcoal, bx(0.8, 0.8, 0.12, 6.4, 2.2, 0)); k.add(PAL.steelDark, bx(0.14, 1.5, 0.14, 6.4, 0.75, 0));
  for (const x of [-7, -5.6]) { k.add(PAL.concrete, bx(1.2, 0.9, 0.6, x, 0.45, 1.4)); }
  k.add(PAL.orange, bx(0.24, 0.2, 0.24, -4.3, 1.3, 0), { emissive: 0.95 }, 'beacon');
  k.build(g);
  return { group: g };
}
