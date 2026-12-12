// The 3D models: a made-up phone that bursts into five floating layers, a finger,
// the glowing signal that races through it, and the neon room around it.
// Sizes are in centimetres. The phone lies flat: x across, z along (+z = top of the
// phone), y up out of the screen.
import * as THREE from 'three';
import { PAL, partMaterial, floorMaterial, screenMaterial, touchMaterial } from './materials.js';

// Height of each layer when the phone is closed, and how far it flies when burst open.
export const LAYER_Y = { glass: 1.15, touch: 1.13, display: 1.0, mid: 0, back: -0.25 };
export const LAYER_UP = { glass: 7.0, touch: 4.6, display: 2.3, mid: 0, back: -2.6 };
export const GLASS_TOP = 0.12;          // thickness of the glass
export const CHIP = [-1.3, 4.3];        // main chip (x, z)
export const MOTOR = [-1.35, -6.1];     // buzz motor (x, z)
export const RIBBON_Z = 7.32;
export const TOUCH_RIBBON_X = -2.6, DISPLAY_RIBBON_X = -0.6;
export const TRACE_X = -3.1;

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

// rounded rectangle, centred
function rr(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2, P = Math.PI;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -P / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, P / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, P / 2, P, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, P, 1.5 * P, false);
  return s;
}
// a flat plate lying on the x-z plane, from y = 0 up to y = depth
const slab = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2);
function ring(outer, inner) { const s = rr(...outer); s.holes.push(rr(...inner)); return s; }

const box = (w, h, d, color, opts) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), partMaterial(color, opts));
function put(parent, mesh, x, y, z) { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }

export function buildPhone() {
  const root = new THREE.Group();
  const layers = {};
  for (const k of Object.keys(LAYER_Y)) { layers[k] = new THREE.Group(); layers[k].position.y = LAYER_Y[k]; root.add(layers[k]); }

  // ---------- back cover ----------
  layers.back.add(new THREE.Mesh(slab(rr(7.2, 15, 1.0), 0.25), partMaterial(PAL.violet)));
  put(layers.back, box(2.6, 0.06, 2.6, PAL.violetDark), 1.9, 0.27, 5.6);

  // ---------- middle: frame, boards, chip, battery, buzz motor ----------
  const mid = layers.mid;
  mid.add(new THREE.Mesh(slab(rr(6.7, 14.5, 0.8), 0.06), partMaterial(PAL.ink)));
  mid.add(new THREE.Mesh(slab(ring([7.2, 15, 1.0], [6.6, 14.4, 0.75]), 1.15), partMaterial(PAL.metal)));
  put(mid, box(0.14, 0.4, 1.6, PAL.magenta), -3.66, 0.6, 2.6);      // side buttons
  put(mid, box(0.14, 0.4, 0.9, PAL.cyan), 3.66, 0.6, 3.4);
  put(mid, box(0.14, 0.4, 0.9, PAL.cyan), 3.66, 0.6, 2.2);

  // logic board
  put(mid, box(6.2, 0.12, 4.3, PAL.teal), 0, 0.12, 4.95);
  const rand = rng(7);
  for (let i = 0; i < 14; i++) {
    const x = -2.9 + rand() * 5.8, z = 3.0 + rand() * 3.6;
    if (Math.abs(x - CHIP[0]) < 1.25 && Math.abs(z - CHIP[1]) < 1.25) continue;
    if (Math.abs(x - 1.5) < 1.0 && Math.abs(z - 4.4) < 0.8) continue;
    if (x > 1.2 && z > 5.3) continue;
    put(mid, box(0.22 + rand() * 0.2, 0.1, 0.14, rand() > 0.5 ? PAL.cream : PAL.gold), x, 0.23, z);
  }
  // main chip: dark base, a 5x5 block of "cores" that flicker, and a metal lid (x-ray cover)
  put(mid, box(1.75, 0.3, 1.75, PAL.ink), CHIP[0], 0.33, CHIP[1]);
  const cores = [];
  for (let i = 0; i < 25; i++) {
    const c = box(0.25, 0.07, 0.25, PAL.plum);
    put(mid, c, CHIP[0] + ((i % 5) - 2) * 0.32, 0.5, CHIP[1] + (Math.floor(i / 5) - 2) * 0.32);
    cores.push(c);
  }
  // memory chip and the wires between the two
  put(mid, box(1.5, 0.3, 1.1, PAL.metalDark), 1.5, 0.33, 4.4);
  put(mid, box(1.1, 0.03, 0.35, PAL.violet), 1.5, 0.49, 4.4);
  const bits = [];
  for (let i = 0; i < 3; i++) {
    put(mid, box(1.1, 0.03, 0.07, PAL.gold), 0.2, 0.2, 4.05 + i * 0.3);
    bits.push(put(mid, box(0.2, 0.09, 0.13, PAL.cyan, { emissive: 0.9 }), 0.2, 0.25, 4.05 + i * 0.3));
  }
  // camera block
  put(mid, box(1.5, 0.75, 1.5, PAL.metalDark), 2.1, 0.43, 6.2);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 12), partMaterial(PAL.ink));
  put(mid, lens, 2.1, 0.84, 6.2);
  put(mid, new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 8), partMaterial(PAL.violet)), 2.1, 0.86, 6.2);
  // plugs for the two flat cables, and the gold wires on the board
  put(mid, box(0.9, 0.16, 0.3, PAL.gold), TOUCH_RIBBON_X, 0.26, 6.9);
  put(mid, box(0.9, 0.16, 0.3, PAL.gold), DISPLAY_RIBBON_X, 0.26, 6.9);
  put(mid, box(0.1, 0.03, 2.5, PAL.gold), TOUCH_RIBBON_X, 0.2, 5.55);
  put(mid, box(0.4, 0.03, 0.1, PAL.gold), -2.42, 0.2, 4.3);
  put(mid, box(0.1, 0.03, 1.5, PAL.gold), DISPLAY_RIBBON_X, 0.2, 6.0);
  // gold wire from the chip, down the side of the battery, to the buzz motor
  put(mid, box(0.8, 0.03, 0.1, PAL.gold), -2.7, 0.2, 4.0);
  put(mid, box(0.1, 0.03, 10.2, PAL.gold), TRACE_X, 0.085, -1.05);
  put(mid, box(0.3, 0.03, 0.1, PAL.gold), -3.0, 0.085, MOTOR[1]);

  // battery
  put(mid, box(5.0, 0.6, 6.2, PAL.yellow), 0.25, 0.36, -1.3);
  put(mid, box(5.0, 0.02, 0.5, PAL.ink), 0.25, 0.665, 1.2);
  put(mid, box(0.9, 0.02, 0.22, PAL.ink), 0.25, 0.665, -1.3);
  put(mid, box(0.22, 0.02, 0.9, PAL.ink), 0.25, 0.665, -1.3);
  put(mid, box(0.8, 0.06, 0.9, PAL.orange), 1.6, 0.2, 2.3);

  // buzz motor: tray, copper coil (fixed), magnets + weights (sliding), springs
  const [mx, mz] = MOTOR;
  put(mid, box(3.1, 0.08, 1.5, PAL.metalDark), mx, 0.1, mz);
  put(mid, box(0.1, 0.45, 1.5, PAL.metalDark), mx - 1.5, 0.3, mz);
  put(mid, box(0.1, 0.45, 1.5, PAL.metalDark), mx + 1.5, 0.3, mz);
  put(mid, box(1.0, 0.12, 1.36, 0xe07a2c), mx, 0.2, mz);                 // coil
  put(mid, box(0.5, 0.03, 0.8, PAL.ink), mx, 0.265, mz);
  const weight = new THREE.Group();
  put(weight, box(0.5, 0.34, 1.1, PAL.metal), -0.6, 0, 0);
  put(weight, box(0.5, 0.34, 1.1, PAL.metal), 0.6, 0, 0);
  put(weight, box(0.35, 0.2, 0.9, PAL.red), -0.175, 0, 0);
  put(weight, box(0.35, 0.2, 0.9, PAL.cyan), 0.175, 0, 0);
  put(mid, weight, mx, 0.47, mz);
  const springs = [];
  for (let i = 0; i < 6; i++) springs.push(put(mid, box(0.06, 0.3, 1.0, PAL.cream), mx, 0.45, mz));
  // speaker
  put(mid, box(2.2, 0.5, 1.4, PAL.metalDark), 2.0, 0.31, mz);
  for (let i = 0; i < 4; i++) put(mid, box(0.12, 0.03, 0.9, PAL.cream), 1.4 + i * 0.4, 0.57, mz);

  // x-ray covers (drawn as glowing outlines once the x-ray is on)
  const shell = new THREE.Group();
  const lid = put(shell, box(1.95, 0.5, 1.95, PAL.metal), CHIP[0], 0.45, CHIP[1]);
  const cover = put(shell, box(3.24, 0.56, 1.62, PAL.metal), mx, 0.36, mz);
  for (const m of [lid, cover]) m.layers.enable(1);
  // markings on the covers (they vanish with the covers when the x-ray comes on)
  put(shell, box(1.2, 0.02, 0.16, PAL.metalDark), CHIP[0], 0.705, CHIP[1] - 0.4);
  put(shell, box(0.8, 0.02, 0.16, PAL.metalDark), CHIP[0] - 0.2, 0.705, CHIP[1]);
  put(shell, box(0.28, 0.02, 0.28, PAL.yellow), CHIP[0] + 0.62, 0.705, CHIP[1] + 0.62);
  put(shell, box(1.6, 0.02, 0.16, PAL.metalDark), mx, 0.645, mz - 0.3);
  put(shell, box(0.3, 0.02, 0.3, PAL.magenta), mx + 1.2, 0.645, mz + 0.4);
  root.add(shell);

  // ---------- display ----------
  layers.display.add(new THREE.Mesh(slab(rr(6.56, 14.36, 0.72), 0.1), partMaterial(PAL.ink)));
  const screenMat = screenMaterial();
  const screen = new THREE.Mesh(new THREE.ShapeGeometry(rr(6.3, 14.0, 0.6), 5).rotateX(-Math.PI / 2), screenMat);
  put(layers.display, screen, 0, 0.105, 0);

  // ---------- touch grid ----------
  const touchMat = touchMaterial();
  put(layers.touch, new THREE.Mesh(new THREE.PlaneGeometry(6.3, 14.0).rotateX(-Math.PI / 2), touchMat), 0, 0, 0);
  for (const sx of [-1, 1]) put(layers.touch, box(0.07, 0.04, 14.0, PAL.cyan), sx * 3.15, 0, 0);
  for (const sz of [-1, 1]) put(layers.touch, box(6.37, 0.04, 0.07, PAL.cyan), 0, 0, sz * 7.0);

  // ---------- glass ----------
  layers.glass.add(new THREE.Mesh(slab(rr(6.96, 14.76, 0.88), GLASS_TOP), partMaterial(PAL.lightBlue, { alpha: 0.2 })));
  layers.glass.add(new THREE.Mesh(slab(ring([7.2, 15, 1.0], [6.96, 14.76, 0.88]), GLASS_TOP), partMaterial(PAL.lightBlue)));

  // ---------- the two flat cables that join the layers (they stretch as the phone bursts) ----------
  const ribbons = new THREE.Group();
  const mk = (x) => {
    const strip = put(ribbons, box(0.8, 1, 0.05, PAL.orange), x, 0, RIBBON_Z);
    const tab = put(ribbons, box(0.8, 0.05, 0.42, PAL.orange), x, 0, RIBBON_Z - 0.19);
    return { strip, tab };
  };
  const touchRibbon = mk(TOUCH_RIBBON_X), displayRibbon = mk(DISPLAY_RIBBON_X);
  root.add(ribbons);

  // materials of each layer, so a whole layer can be faded
  const mats = {};
  for (const k of Object.keys(layers)) { mats[k] = []; layers[k].traverse((o) => { if (o.material) mats[k].push(o.material); }); }

  return { root, layers, mats, shell, lid, cover, cores, bits, weight, springs, screenMat, touchMat, ribbons, touchRibbon, displayRibbon };
}

/** A finger. The group's origin is the spot that touches the glass. */
export function buildFinger() {
  const g = new THREE.Group();
  const dir = new THREE.Vector3(-0.5, 0.7, -0.52).normalize();
  const r = 0.72, len = 13;
  const cap = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), partMaterial(PAL.skin));
  cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  cap.position.copy(dir).multiplyScalar(len / 2).add(new THREE.Vector3(0, r, 0));
  g.add(cap);
  const up = new THREE.Vector3(0, 1, 0);
  const n = up.clone().addScaledVector(dir, -up.dot(dir)).normalize();
  const x = new THREE.Vector3().crossVectors(n, dir);
  const nail = box(0.92, 0.1, 1.15, PAL.nail);
  nail.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, dir));
  nail.position.set(0, r, 0).addScaledVector(dir, 0.45).addScaledVector(n, r - 0.03);
  g.add(nail);
  return g;
}

/** The signal: a bright ball with a short tail. */
export function buildPulse(color) {
  const g = new THREE.Group();
  const balls = [];
  for (let i = 0; i < 7; i++) {
    const s = i === 0 ? 0.24 : 0.2 - i * 0.022;
    const b = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 6), partMaterial(i === 0 ? PAL.white : color, { emissive: i === 0 ? 1 : 0.9 - i * 0.08 }));
    g.add(b); balls.push(b);
  }
  return { group: g, balls };
}

/** The room: a neon grid floor far below, and little lights drifting in the dark. */
export function buildRoom() {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), floorMaterial());
  floor.position.y = -16;
  g.add(floor);
  const N = 70;
  const geo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
  const motes = new THREE.InstancedMesh(geo, partMaterial(0xffffff, { emissive: 0.7 }), N);
  const rand = rng(21), seeds = [];
  const cols = [PAL.magenta, PAL.cyan, PAL.yellow, PAL.violet];
  for (let i = 0; i < N; i++) {
    const a = rand() * Math.PI * 2, d = 13 + rand() * 30;
    seeds.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: rand() * 44, v: rand() > 0.5 ? 1 : 2, s: 0.6 + rand() * 1.2 });
    motes.setColorAt(i, new THREE.Color(cols[i % 4]));
  }
  g.add(motes);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  /** rise = how far the lights have drifted up (they nearly freeze in slow motion) */
  function update(rise) {
    for (let i = 0; i < N; i++) {
      const s = seeds[i];
      p.set(s.x, -14 + ((s.y + rise * s.v) % 44), s.z); sc.setScalar(s.s);
      motes.setMatrixAt(i, m4.compose(p, q, sc));
    }
    motes.instanceMatrix.needsUpdate = true;
  }
  return { group: g, update };
}
