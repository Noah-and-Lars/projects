// The 3D models: the blocky people (one builder, many outfits), the things they hold,
// and the dark "hero stage" each character is shown on. Sizes are in metres.
// x = left/right, y = up, z = towards the camera. A person's face looks along +z.
import * as THREE from 'three';
import { PAL, partMaterial } from './materials.js';

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
export const box = (w, h, d, color, opts) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), partMaterial(color, opts));
export function put(parent, mesh, x, y, z) { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }
const matte = (parent, w, h, d, c, x, y, z) => put(parent, box(w, h, d, c), x, y, z);
const lit = (parent, w, h, d, c, x, y, z, e = 0.9) => put(parent, box(w, h, d, c, { emissive: e }), x, y, z);

// ---------------------------------------------------------------- things people hold
// Every item is built with its grip at the origin, pointing along +z (guns) or standing along +y (tools).
// Weapons are chunky and stylised on purpose: they are not copies of real models.
export function buildItem(kind, o = {}) {
  const g = new THREE.Group();
  const body = o.body ?? PAL.charcoal, acc = o.accent ?? PAL.red, col = o.color ?? PAL.cyan;
  const b = (w, h, d, c, x, y, z) => put(g, box(w, h, d, c), x, y, z);
  if (kind === 'rifle' || kind === 'smg' || kind === 'lmg') {
    const len = kind === 'smg' ? 0.5 : kind === 'lmg' ? 0.95 : 0.74, fat = kind === 'lmg' ? 0.11 : 0.08;
    b(fat, 0.13, len, body, 0, 0.05, len * 0.25);                           // body
    b(fat * 0.8, 0.15, 0.24, PAL.black, 0, 0.02, -len * 0.25 - 0.1);        // stock
    b(0.05, 0.05, kind === 'smg' ? 0.14 : 0.3, PAL.metalDark, 0, 0.06, len * 0.75 + (kind === 'smg' ? 0.05 : 0.12));   // barrel
    b(0.06, 0.2, 0.09, PAL.black, 0, -0.1, -0.02);                          // grip
    if (kind === 'lmg') { b(0.2, 0.2, 0.2, PAL.metalDark, 0, -0.12, 0.3); b(0.03, 0.2, 0.03, PAL.metalDark, -0.08, -0.1, 0.82); b(0.03, 0.2, 0.03, PAL.metalDark, 0.08, -0.1, 0.82); }
    else b(0.06, 0.24, 0.1, PAL.metalDark, 0, -0.14, kind === 'smg' ? 0.14 : 0.2);   // magazine
    b(0.05, 0.06, 0.16, PAL.black, 0, 0.15, 0.1);                           // sight
    b(fat + 0.02, 0.07, len * 0.3, PAL.metalDark, 0, 0.03, len * 0.42);       // hand guard
  } else if (kind === 'pistol') {
    b(0.06, 0.09, 0.26, body, 0, 0.06, 0.08); b(0.06, 0.16, 0.08, PAL.black, 0, -0.05, 0);
  } else if (kind === 'mister') {                                           // amnestic sprayer: a canister with a nozzle
    b(0.09, 0.1, 0.3, PAL.metal, 0, 0.05, 0.1); b(0.06, 0.16, 0.08, PAL.black, 0, -0.06, 0); b(0.04, 0.04, 0.12, PAL.metalDark, 0, 0.06, 0.3);
    matte(g, 0.13, 0.13, 0.16, acc, 0, 0.06, -0.08, 0.7);
  } else if (kind === 'sprayer') {                                          // decontamination lance
    b(0.07, 0.09, 0.3, PAL.metalDark, 0, 0.04, 0.05); b(0.04, 0.04, 0.6, PAL.metal, 0, 0.05, 0.45); b(0.06, 0.16, 0.08, PAL.black, 0, -0.07, 0);
    b(0.12, 0.1, 0.06, PAL.black, 0, 0.05, 0.77); matte(g, 0.09, 0.09, 0.1, acc, 0, 0.12, 0.05, 0.8);
  } else if (kind === 'camera') {
    b(0.2, 0.22, 0.34, PAL.charcoal, 0, 0.08, 0.06); b(0.13, 0.13, 0.14, PAL.black, 0, 0.08, 0.3); matte(g, 0.09, 0.09, 0.03, PAL.cyan, 0, 0.08, 0.38, 0.6);
    lit(g, 0.05, 0.05, 0.05, PAL.red, 0.07, 0.21, 0.1);
  } else if (kind === 'shield') {
    b(0.07, 0.95, 0.6, PAL.black, 0, 0, 0); put(g, box(0.09, 0.16, 0.4, PAL.cyan, { alpha: 0.6 }), 0, 0.26, 0); matte(g, 0.085, 0.06, 0.46, PAL.blue, 0, -0.1, 0, 0.7);
  } else if (kind === 'baton') { b(0.05, 0.5, 0.05, PAL.black, 0, -0.2, 0); }
  else if (kind === 'clipboard' || kind === 'folder') {
    b(0.3, 0.03, 0.4, kind === 'folder' ? col : PAL.brown, 0, 0, 0); b(0.25, 0.012, 0.33, PAL.paper, 0, 0.022, 0);
    if (kind === 'clipboard') { b(0.12, 0.03, 0.05, PAL.metal, 0, 0.03, -0.17); for (let i = 0; i < 3; i++) b(0.18, 0.006, 0.035, PAL.black, 0, 0.032, -0.06 + i * 0.07); }
    else b(0.14, 0.008, 0.06, PAL.black, 0.03, 0.032, 0.02);              // a redaction bar
  } else if (kind === 'tablet') { b(0.3, 0.03, 0.4, PAL.black, 0, 0, 0); lit(g, 0.25, 0.012, 0.34, col, 0, 0.02, 0, 0.7); }
  else if (kind === 'laptop') {
    b(0.42, 0.03, 0.3, PAL.black, 0, 0, 0); b(0.42, 0.28, 0.03, PAL.black, 0, 0.14, -0.15); lit(g, 0.36, 0.22, 0.012, col, 0, 0.15, -0.13, 0.8);
    b(0.3, 0.008, 0.16, PAL.metalDark, 0, 0.018, 0.02);
  } else if (kind === 'wrench') { b(0.06, 0.5, 0.05, PAL.metal, 0, 0.15, 0); b(0.17, 0.12, 0.05, PAL.metal, 0, 0.44, 0); b(0.06, 0.07, 0.06, PAL.outline, 0, 0.47, 0); }
  else if (kind === 'key') { b(0.06, 0.34, 0.04, PAL.gold, 0, 0.2, 0); b(0.2, 0.16, 0.04, PAL.gold, 0, 0.42, 0); b(0.1, 0.05, 0.04, PAL.gold, 0.07, 0.1, 0); b(0.1, 0.05, 0.04, PAL.gold, 0.07, 0.2, 0); matte(g, 0.08, 0.07, 0.05, PAL.red, 0, 0.42, 0); }
  else if (kind === 'radio') { b(0.1, 0.22, 0.06, PAL.black, 0, 0.1, 0); b(0.02, 0.2, 0.02, PAL.black, 0.03, 0.3, 0); lit(g, 0.04, 0.04, 0.02, PAL.green, -0.02, 0.17, 0.035); }
  else if (kind === 'mop') { b(0.04, 1.5, 0.04, PAL.wood, 0, 0.35, 0); b(0.34, 0.14, 0.12, PAL.shirt, 0, -0.42, 0); }
  else if (kind === 'bucket') { b(0.3, 0.28, 0.3, PAL.hazmat, 0, 0.14, 0); b(0.24, 0.02, 0.24, PAL.cyan, 0, 0.285, 0); }
  else if (kind === 'pole') {                                               // a catch-pole with a glowing clamp
    b(0.04, 1.9, 0.04, PAL.metal, 0, 0.4, 0); b(0.07, 0.3, 0.07, PAL.black, 0, -0.05, 0);
    matte(g, 0.3, 0.05, 0.05, PAL.amber, 0, 1.36, 0); matte(g, 0.05, 0.2, 0.05, PAL.amber, -0.13, 1.44, 0); matte(g, 0.05, 0.2, 0.05, PAL.amber, 0.13, 1.44, 0);
  } else if (kind === 'medbag') { b(0.2, 0.3, 0.42, PAL.coat, 0, -0.2, 0); b(0.03, 0.12, 0.04, PAL.coat, 0, 0, 0); matte(g, 0.21, 0.16, 0.06, PAL.green, 0, -0.2, 0, 0.6); matte(g, 0.21, 0.06, 0.16, PAL.green, 0, -0.2, 0, 0.6); }
  else if (kind === 'briefcase') { b(0.12, 0.3, 0.46, PAL.black, 0, -0.2, 0); b(0.03, 0.1, 0.12, PAL.metal, 0, 0, 0); b(0.13, 0.04, 0.06, PAL.gold, 0, -0.1, 0.1); b(0.13, 0.04, 0.06, PAL.gold, 0, -0.1, -0.1); }
  return g;
}

// How an item is held: arm angles [forward, sideways] and where the item goes.
const HOLDS = {
  // "low ready", the standard way soldiers carry a rifle: stock in the shoulder, the gun tilted steeply
  // across the body with the muzzle down by the opposite hip. The arms are worked out so that one hand
  // really sits on the grip and the other on the hand guard (see twoHands below).
  low: { two: true, at: 'body', rot: [0.95, -0.62, 0] },
  aim: { two: true, at: 'body', rot: [0.85, -0.62, 0] },
  port: { R: [-0.85, -0.35], L: [-1.15, 0.5], at: 'body', pos: [0.2, 1.08, 0.36], rot: [-0.75, -0.95, 0] },
  hand: { R: [-0.12, -0.1], at: 'armR', pos: [0, -0.68, 0.02], rot: [0.12, 0, 0] },
  raise: { R: [-1.9, -0.15], at: 'armR', pos: [0, -0.7, 0], rot: [Math.PI + 1.7, 0, 0] },
  tray: { L: [-0.95, 0.2], R: [-0.15, 0], at: 'body', pos: [-0.24, 1.06, 0.52], rot: [0.5, 0.2, 0] },
  high: { R: [-2.75, -0.3], at: 'armR', pos: [0, -0.72, 0], rot: [2.75, 0, 0] },
};

// Where the hands go on each two-handed item (distances along the item from its grip, in metres).
const GRIPS = {
  rifle: { butt: -0.36, guard: 0.22 }, smg: { butt: -0.3, guard: 0.16 }, lmg: { butt: -0.42, guard: 0.26 },
  sprayer: { butt: -0.12, guard: 0.3 }, mister: { butt: -0.16, guard: 0.14 }, camera: { butt: -0.14, guard: 0.2 }, other: { butt: -0.2, guard: 0.2 },
};
const UPPER = 0.36, FORE = 0.31;       // shoulder to elbow, elbow to the middle of the hand
/**
 * Bend one arm so its hand lands on a target point, the way a person would: elbow low and tucked in,
 * never sticking up or out. Tries shoulder angles + an elbow bend and keeps the most natural fit.
 * A simple search, done once per character. sx = -1 / +1 for the two sides.
 */
function reach(shoulder, target, sx) {
  const t = target.clone().sub(shoulder), v = new THREE.Vector3(), el = new THREE.Vector3(), e = new THREE.Euler();
  let best = { cost: 99 };
  const tryIt = (rx, ry, rz, elbow) => {
    e.set(rx, ry, rz);
    el.set(0, -UPPER, 0).applyEuler(e);
    v.set(0, -UPPER - FORE * Math.cos(elbow), -FORE * Math.sin(elbow)).applyEuler(e);
    const miss = v.distanceTo(t);
    const ex = shoulder.x + el.x, inside = Math.abs(ex) < 0.3 && el.z < 0.24 ? 0.4 : 0;      // elbow must not sink into the chest
    const cost = miss * 4 + Math.max(0, el.y + 0.26) * 0.9 + Math.max(0, sx * el.x - 0.06) * 0.8 + Math.max(0, el.z - 0.2) * 0.3 + inside + Math.abs(ry) * 0.01;
    if (cost < best.cost) best = { cost, miss, rx, ry, rz, elbow, stretch: 1 };
  };
  for (let rx = -1.6; rx <= 0.7; rx += 0.115) for (let ry = -1.4; ry <= 1.4; ry += 0.2) for (let rz = -0.9; rz <= 0.9; rz += 0.1) for (let k = -2.3; k <= 0; k += 0.115) tryIt(rx, ry, rz, k);
  const c = { ...best };
  for (let rx = c.rx - 0.1; rx <= c.rx + 0.1; rx += 0.025) for (let ry = c.ry - 0.2; ry <= c.ry + 0.2; ry += 0.05) for (let rz = c.rz - 0.1; rz <= c.rz + 0.1; rz += 0.025) for (let k = c.elbow - 0.1; k <= Math.min(0, c.elbow + 0.1); k += 0.025) tryIt(rx, ry, rz, k);
  if (best.miss > 0.03) best.stretch = Math.min(1.2, 1 + best.miss / FORE);       // just out of reach: a slightly longer forearm
  return best;
}

// ---------------------------------------------------------------- people
/** A blocky person about 1.9 m tall, dressed from a "look" (see roles.js). The group's origin is between the feet. */
export function buildPerson(L = {}) {
  const g = new THREE.Group();
  const skin = L.skin ?? PAL.skin, arms = L.arms ?? L.torso, k = L.bulk ? 1.12 : 1;
  const limb = (w, h, d, color, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); put(p, box(w, h, d, color), 0, -h / 2, 0); return p; };
  // legs: trousers, boots, knee pads
  const mkLeg = (sx) => {
    const leg = limb(0.25, 0.8, 0.27, L.legs, sx * 0.16, 0.8); g.add(leg);
    if (L.boots) put(leg, box(0.28, 0.22, 0.34, L.boots), 0, -0.69, 0.03);
    if (L.knees && !(L.exo)) put(leg, box(0.2, 0.14, 0.06, L.knees), 0, -0.38, 0.15);
    if (L.metalLeg && sx > 0) { put(leg, box(0.2, 0.5, 0.22, PAL.metal), 0, -0.5, 0); put(leg, box(0.27, 0.08, 0.29, PAL.metalDark), 0, -0.24, 0); }
    if (L.stripes && !L.vest) put(leg, box(0.27, 0.07, 0.29, L.stripes), 0, -0.5, 0);
    if (L.camo) for (const [cx, cy, cw, chh] of [[-0.06, -0.12, 0.12, 0.1], [0.07, -0.27, 0.1, 0.08], [-0.05, -0.5, 0.14, 0.07], [0.06, -0.08, 0.08, 0.06]]) {      // camouflage patches
      put(leg, box(cw, chh, 0.275, L.camo), cx * sx, cy, 0); put(leg, box(0.255, chh * 0.9, cw, L.camo), 0, cy - 0.06, cx);
    }
    if (L.legPanel) put(leg, box(0.07, 0.56, 0.275, L.legPanel), sx * 0.095, -0.3, 0);
    if (L.exo) { put(leg, box(0.04, 0.6, 0.06, PAL.metal), sx * 0.15, -0.34, 0); put(leg, box(0.3, 0.05, 0.31, PAL.metal), 0, -0.2, 0); put(leg, box(0.3, 0.05, 0.31, PAL.metal), 0, -0.56, 0); }
    if (L.pin2) for (const x of [-0.07, 0.05]) put(leg, box(0.015, 0.56, 0.275, L.pin2), x, -0.3, 0);
    return leg;
  };
  const legL = mkLeg(-1), legR = mkLeg(1);
  const body = new THREE.Group(); g.add(body);
  const B = (w, h, d, c, x, y, z) => put(body, box(w, h, d, c), x, y, z);
  B(0.62 * k, 0.72, 0.36 * k, L.torso, 0, 1.16, 0);
  if (L.belt) B(0.65 * k, 0.1, 0.39 * k, L.belt, 0, 0.85, 0);
  // arms: sleeve, glove, shoulder pad, armband
  const mkArm = (sx) => {
    const side = sx < 0 ? 'L' : 'R', col = L['arm' + side] ?? arms;
    const arm = new THREE.Group(); arm.position.set(sx * (0.42 * k), 1.5, 0); body.add(arm);      // shoulder
    put(arm, box(0.19 * k, 0.39, 0.21 * k, col), 0, -0.18, 0);                                    // upper arm
    const fore = new THREE.Group(); fore.position.set(0, -UPPER, 0); arm.add(fore);                  // elbow
    put(fore, box(0.185 * k, 0.36, 0.205 * k, col), 0, -0.17, 0);                                  // forearm
    put(fore, box(0.2 * k, 0.15, 0.22 * k, L['glove' + side] ?? L.gloves ?? skin), 0, -FORE, 0);    // hand
    arm.userData.fore = fore;
    if (L.pads) put(arm, box(0.25 * k, 0.14, 0.27 * k, L.pads), sx * 0.01, -0.04, 0);
    const band = L['armband' + side]; if (band) put(arm, box(0.22 * k, 0.11, 0.24 * k, band), 0, -0.22, 0);
    const patch = L['patch' + side]; if (patch) put(arm, box(0.03, 0.12, 0.13, patch), sx * 0.1 * k, -0.17, 0);
    if (L.stripes && !L.vest) put(fore, box(0.21, 0.07, 0.23, L.stripes), 0, -0.09, 0);
    if (L.cuffs) put(fore, box(0.2 * k, 0.2, 0.22 * k, L.cuffs), 0, -0.1, 0);
    if (L.rolled) put(fore, box(0.195 * k, 0.26, 0.215 * k, skin), 0, -0.1, 0);
    if (L.watch && sx > 0) { put(fore, box(0.21, 0.05, 0.23, PAL.hazmat), 0, -0.17, 0); put(fore, box(0.03, 0.07, 0.09, PAL.blue), 0.1, -0.17, 0); }
    if (L.device && sx < 0) { put(fore, box(0.06, 0.16, 0.14, L.device), -0.12, -0.06, 0); }
    if (L.camoArms) { put(arm, box(0.2 * k, 0.09, 0.12, L.camoArms), 0, -0.2, 0.05); put(fore, box(0.1, 0.08, 0.22 * k, L.camoArms), sx * 0.05, -0.05, 0); }
    return arm;
  };
  const armL = mkArm(-1), armR = mkArm(1);
  // head
  B(0.44, 0.44, 0.42, L.balaclava ? PAL.black : skin, 0, 1.76, 0);
  if (L.balaclava) B(0.36, 0.11, 0.02, skin, 0, 1.8, 0.205);
  if (L.collar) B(0.5, 0.08, 0.4, L.collar, 0, 1.54, 0);

  // ---- clothes ----
  if (L.shirt) { B(0.2, 0.56, 0.02, L.shirt, 0, 1.24, 0.185); if (L.tie) B(0.07, 0.46, 0.02, L.tie, 0, 1.24, 0.2); }
  if (L.coatTail) {                                                         // long coat: lab coat, trench coat, suit jacket
    B(0.64, 0.42, 0.05, L.coatTail, 0, 0.6, -0.17);
    for (const sx of [-1, 1]) { B(0.05, 0.42, 0.34, L.coatTail, sx * 0.3, 0.6, 0); B(0.2, 0.42, 0.05, L.coatTail, sx * 0.21, 0.6, 0.17); }
  }
  if (L.vest) {
    B(0.68 * k, 0.5, 0.43 * k, L.vest, 0, 1.24, 0);
    if (L.pouches) for (const x of [-0.2, 0, 0.2]) B(0.15, 0.17, 0.08, L.pouches, x * k, 1.03, 0.235 * k);
    if (L.stripes) { B(0.7 * k, 0.07, 0.45 * k, L.stripes, 0, 1.34, 0); B(0.7 * k, 0.07, 0.45 * k, L.stripes, 0, 1.12, 0); }
  } else if (L.stripes) B(0.64, 0.08, 0.38, L.stripes, 0, 1.0, 0);
  if (L.badge) B(0.11, 0.14, 0.02, L.badge, 0.17, 1.33, (L.vest ? 0.225 : 0.19) * k);
  if (L.pin) B(0.06, 0.06, 0.02, L.pin, -0.2, 1.4, 0.19);
  if (L.dnum) {                                                             // Class-D: a black number block on chest and back
    B(0.3, 0.12, 0.02, PAL.outline, -0.08, 1.34, 0.19); B(0.36, 0.14, 0.02, PAL.outline, 0, 1.3, -0.19);
    for (let i = 0; i < 4; i++) B(0.035, 0.07, 0.01, PAL.orange, -0.18 + i * 0.065, 1.34, 0.2);
  }
  if (L.holster) { B(0.09, 0.22, 0.14, PAL.black, 0.34, 0.74, 0.02); }
  if (L.pin2) for (const x of [-0.24, -0.14, 0.14, 0.24]) B(0.015, 0.7, 0.365, L.pin2, x, 1.16, 0);
  if (L.sidePanel) for (const sx of [-1, 1]) B(0.1, 0.7, 0.37, L.sidePanel, sx * 0.265, 1.16, 0);
  if (L.barcode) { B(0.22, 0.05, 0.02, PAL.outline, 0.12, 1.42, 0.19); for (let i = 0; i < 5; i++) B(0.02, 0.07, 0.02, PAL.outline, 0.03 + i * 0.045, 1.33, 0.19); }
  if (L.lap) B(0.4, 0.26, 0.06, L.lap, 0, 0.72, 0.19 * k);
  if (L.backPlate) B(0.5, 0.56, 0.1, L.backPlate, 0, 1.22, -0.25);
  if (L.vestPatch) B(0.2, 0.1, 0.02, L.vestPatch, -0.14, 1.38, 0.225 * k);
  if (L.star) B(0.08, 0.08, 0.02, L.star, -0.2, 1.4, 0.19);
  if (L.scarf) B(0.5, 0.12, 0.46, L.scarf, 0, 1.54, 0);
  if (L.pack) B(0.46, 0.52, 0.2, L.pack, 0, 1.2, -0.29 * k);
  if (L.tank) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 8), partMaterial(L.tank)); put(body, t, 0, 1.2, -0.3); B(0.05, 0.08, 0.05, PAL.black, 0, 1.52, -0.3); }
  if (L.antenna) { B(0.025, 0.7, 0.025, PAL.metal, 0.17, 1.75, -0.33 * k); matte(body, 0.05, 0.05, 0.05, PAL.red, 0.17, 2.12, -0.33 * k); }
  if (L.side === 'baton') B(0.05, 0.4, 0.05, PAL.black, -0.35, 0.72, 0);

  // ---- head gear ----
  const hat = L.hat ?? L.helmet ?? L.hair ?? PAL.hair;
  if (L.head === 'hair') { B(0.48, 0.16, 0.46, hat, 0, 2.02, -0.01); B(0.48, 0.3, 0.12, hat, 0, 1.86, -0.2); }
  else if (L.head === 'helmet') {
    B(0.52, 0.24, 0.5, hat, 0, 1.94, 0); B(0.52, 0.26, 0.12, hat, 0, 1.72, -0.21); for (const sx of [-1, 1]) B(0.07, 0.24, 0.26, hat, sx * 0.235, 1.74, -0.06);
    if (L.cross) { matte(body, 0.16, 0.06, 0.02, L.cross, 0, 1.96, 0.255, 0.7); matte(body, 0.06, 0.16, 0.02, L.cross, 0, 1.96, 0.255, 0.7); }
  } else if (L.head === 'cap') { B(0.48, 0.14, 0.46, hat, 0, 2.02, 0); B(0.44, 0.05, 0.2, hat, 0, 1.97, 0.3); }
  else if (L.head === 'beret') { B(0.5, 0.1, 0.48, hat, 0.03, 2.02, 0); B(0.3, 0.08, 0.36, hat, 0.16, 2.06, 0); if (L.pin) B(0.07, 0.07, 0.02, L.pin, -0.12, 2.0, 0.245); B(0.46, 0.12, 0.1, L.hair ?? PAL.black, 0, 1.9, -0.19); }
  else if (L.head === 'hardhat') { B(0.5, 0.17, 0.48, hat, 0, 2.05, 0); B(0.56, 0.045, 0.62, hat, 0, 1.975, 0.03); matte(body, 0.1, 0.07, 0.04, PAL.white, 0, 2.04, 0.25); }
  else if (L.head === 'fedora') { B(0.7, 0.045, 0.7, hat, 0, 1.995, 0); B(0.46, 0.17, 0.44, hat, 0, 2.09, 0); if (L.band) B(0.48, 0.05, 0.46, L.band, 0, 2.04, 0); }
  else if (L.head === 'hood') { B(0.54, 0.2, 0.52, hat, 0, 1.96, -0.02); B(0.54, 0.5, 0.14, hat, 0, 1.76, -0.24); for (const sx of [-1, 1]) B(0.06, 0.4, 0.3, hat, sx * 0.25, 1.78, -0.06); }
  else if (L.head === 'hazhood') { B(0.56, 0.6, 0.54, hat, 0, 1.8, 0); B(0.66, 0.1, 0.44, hat, 0, 1.54, 0); }

  if (L.head === 'helmet' && !L.cross) { for (const sx of [-1, 1]) B(0.08, 0.2, 0.18, PAL.black, sx * 0.26, 1.78, 0); B(0.03, 0.03, 0.2, PAL.black, 0.25, 1.68, 0.12); }
  if (L.nvg) {                                                              // night-vision goggles, flipped up on the helmet
    B(0.1, 0.1, 0.08, PAL.black, 0, 2.0, 0.27);
    const xs = L.nvg === 4 ? [-0.18, -0.06, 0.06, 0.18] : [-0.08, 0.08];
    for (const x of xs) { B(0.09, 0.1, 0.18, PAL.black, x, 2.1, 0.3); B(0.06, 0.06, 0.02, PAL.oliveDark, x, 2.1, 0.4); }
  }
  if (L.visorUp) { const vz = put(body, box(0.5, 0.26, 0.03, L.visorUp, { alpha: 0.7 }), 0, 2.08, 0.33); vz.rotation.x = -0.9; }
  // ---- face ----
  const fz = 0.215, lens = L.lens ?? PAL.cyan;
  const face = L.face ?? 'eyes';
  if (face === 'eyes') for (const sx of [-1, 1]) B(0.07, 0.08, 0.02, PAL.outline, sx * 0.1, 1.79, fz);
  else if (face === 'glasses') for (const sx of [-1, 1]) { B(0.16, 0.12, 0.02, PAL.outline, sx * 0.11, 1.79, fz); matte(body, 0.1, 0.07, 0.02, PAL.shirt, sx * 0.11, 1.79, fz + 0.012); }
  else if (face === 'shades') B(0.46, 0.1, 0.03, PAL.outline, 0, 1.8, fz);
  else if (face === 'visor') { for (const sx of [-1, 1]) B(0.07, 0.08, 0.02, PAL.outline, sx * 0.1, 1.79, fz); put(body, box(0.5, 0.3, 0.04, PAL.cyan, { alpha: 0.45 }), 0, 1.76, fz + 0.07); }
  else if (face === 'goggles') { B(0.46, 0.05, 0.03, PAL.black, 0, 1.8, fz); for (const sx of [-1, 1]) matte(body, 0.15, 0.13, 0.06, lens, sx * 0.11, 1.8, fz + 0.01, 0.7); }
  else if (face === 'gasmask') {
    B(0.46, 0.4, 0.06, PAL.black, 0, 1.74, fz); for (const sx of [-1, 1]) matte(body, 0.14, 0.12, 0.04, lens, sx * 0.11, 1.82, fz + 0.04);
    B(0.2, 0.16, 0.14, PAL.charcoal, 0, 1.64, fz + 0.08); for (const sx of [-1, 1]) B(0.12, 0.12, 0.1, PAL.metalDark, sx * 0.17, 1.62, fz + 0.06);
  } else if (face === 'mask') { B(0.46, 0.24, 0.04, PAL.black, 0, 1.66, fz); B(0.46, 0.1, 0.04, PAL.black, 0, 1.93, fz); for (const sx of [-1, 1]) B(0.07, 0.08, 0.02, PAL.outline, sx * 0.1, 1.8, fz); }
  else if (face === 'plate') { B(0.46, 0.24, 0.04, PAL.black, 0, 1.66, fz); B(0.48, 0.05, 0.03, PAL.black, 0, 1.8, fz); for (const sx of [-1, 1]) matte(body, 0.16, 0.13, 0.05, lens, sx * 0.11, 1.8, fz + 0.01); }
  else if (face === 'respirator') { for (const sx of [-1, 1]) B(0.07, 0.08, 0.02, PAL.outline, sx * 0.1, 1.82, fz); B(0.3, 0.18, 0.1, PAL.shirt, 0, 1.66, fz + 0.03); for (const sx of [-1, 1]) B(0.1, 0.1, 0.08, PAL.metalDark, sx * 0.18, 1.64, fz + 0.02); }
  else if (face === 'blind') {                                              // a solid plate over the eyes: this team never looks directly
    B(0.5, 0.2, 0.07, PAL.black, 0, 1.8, fz + 0.01); B(0.36, 0.03, 0.02, PAL.metal, 0, 1.8, fz + 0.05);
    B(0.3, 0.2, 0.05, PAL.charcoal, 0, 1.63, fz);
  } else if (face === 'window') { put(body, box(0.4, 0.26, 0.03, PAL.black), 0, 1.84, 0.275); matte(body, 0.34, 0.2, 0.02, lens, 0, 1.84, 0.29, 0.45); B(0.2, 0.14, 0.12, PAL.black, 0, 1.62, 0.3); for (const sx of [-1, 1]) B(0.1, 0.1, 0.1, PAL.metalDark, sx * 0.16, 1.6, 0.29); }
  else if (face === 'cyber') { B(0.07, 0.08, 0.02, PAL.outline, -0.1, 1.79, fz); B(0.22, 0.46, 0.44, PAL.metalDark, 0.12, 1.76, 0); B(0.1, 0.1, 0.04, PAL.black, 0.1, 1.79, fz + 0.01); lit(body, 0.04, 0.04, 0.02, lens, 0.1, 1.79, fz + 0.035, 0.6); }
  if (L.sensor) { B(0.12, 0.1, 0.18, PAL.black, 0.14, 2.11, 0.1); B(0.07, 0.07, 0.03, PAL.metalDark, 0.14, 2.11, 0.2); }      // helmet camera
  if (L.earpiece) { matte(body, 0.03, 0.08, 0.06, L.earpiece, 0.23, 1.74, 0); }
  if (L.headset) { B(0.5, 0.05, 0.08, PAL.black, 0, 2.11, 0); for (const sx of [-1, 1]) B(0.06, 0.18, 0.16, PAL.black, sx * 0.245, 1.8, 0); matte(body, 0.03, 0.1, 0.1, L.headset, 0.28, 1.8, 0, 0.7); B(0.03, 0.03, 0.2, PAL.black, 0.25, 1.68, 0.12); }

  // ---- what they hold ----
  let hold = null, two = null;
  if (L.hold) {
    const [kind, how, o] = L.hold; hold = HOLDS[how];
    const item = buildItem(kind, o);
    if (hold.two) {
      // put the stock in the shoulder pocket, then bend each arm so its hand lands on the gun
      const G = GRIPS[kind] ?? GRIPS.other, e = new THREE.Euler(...hold.rot);
      const butt = new THREE.Vector3(0.24 * k, 1.4, 0.24 * k), pos = butt.clone().sub(new THREE.Vector3(0, 0.02, G.butt).applyEuler(e));
      item.position.copy(pos); item.rotation.copy(e); body.add(item);
      const at = (z, y) => new THREE.Vector3(0, y, z).applyEuler(e).add(pos);
      two = { R: reach(armR.position, at(-0.02, -0.08), 1), L: reach(armL.position, at(G.guard, -0.04), -1) };
    } else {
      item.position.set(...hold.pos); item.rotation.set(...hold.rot);
      (hold.at === 'armR' ? armR : body).add(item);
    }
  }
  if (L.off === 'shield') { const s = buildItem('shield'); s.position.set(-0.2, -0.5, 0.2); s.rotation.set(0.5, 1.2, 0); armL.add(s); }
  if (L.off === 'shieldBack') { const sh = buildItem('shield'); sh.position.set(0, 1.2, -0.27); sh.rotation.set(0, Math.PI / 2, 0); body.add(sh); }
  if (L.off === 'bucket') { const s = buildItem('bucket'); s.position.set(0, -1.03, 0); armL.add(s); put(armL, box(0.03, 0.14, 0.03, PAL.metal), 0, -0.77, 0); }
  const offArm = L.off === 'shield' ? [-0.5, -0.25] : null;

  if (L.scale) g.scale.setScalar(L.scale);
  const p = { group: g, body, legL, legR, armL, armR, height: 2.0 * (L.scale ?? 1) };
  /** walk: a number that grows as they walk (legs swing); sit: true = seated; relax: 0..1 lowers what they hold */
  p.pose = ({ x = 0, y = 0, z = 0, ry = 0, walk = null, sit = false, visible = true, crouch = 0, breathe = 0 }) => {
    g.visible = visible; g.position.set(x, y, z); g.rotation.y = ry;
    const sw = walk === null ? 0 : Math.sin(walk * 7) * 0.65;
    legL.rotation.x = sit ? -Math.PI / 2 : sw; legR.rotation.x = sit ? -Math.PI / 2 : -sw;
    const aL = hold?.L ?? offArm, aR = hold?.R;
    armL.rotation.set(aL ? aL[0] : sit ? -0.9 : -sw * 0.8, 0, aL ? aL[1] : 0);
    armR.rotation.set(aR ? aR[0] : sit ? -0.9 : sw * 0.8, 0, aR ? aR[1] : 0);
    if (two) for (const [arm, a] of [[armL, two.L], [armR, two.R]]) { arm.rotation.set(a.rx, a.ry, a.rz); arm.userData.fore.rotation.x = a.elbow; arm.userData.fore.scale.y = a.stretch; }
    body.position.y = (sit ? -0.32 : walk !== null ? Math.abs(Math.sin(walk * 7)) * 0.05 - crouch : -crouch) + Math.sin(breathe * 2.2) * 0.012;
    legL.position.y = legR.position.y = sit ? 0.48 : 0.8 - crouch * 0.5;
    body.rotation.x = crouch * 0.6;
    return p;
  };
  p.pose({});
  return p;
}

// ---------------------------------------------------------------- the hero stage
/** A dark slice of containment-site corridor with a round plate to stand on. The light strips take each role's colour. */
export function buildStage() {
  const g = new THREE.Group();
  const accents = [];
  const acc = (w, h, d, x, y, z, e = 0.9) => { const m = lit(g, w, h, d, PAL.red, x, y, z, e); accents.push(m); return m; };
  put(g, box(40, 0.3, 30, PAL.panelDark), 0, -0.15, 0);
  // floor plates and a hazard-striped disc
  for (let i = -3; i <= 3; i++) put(g, box(0.06, 0.02, 30, PAL.outline), i * 2.4, 0.012, 0);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 0.12, 8), partMaterial(PAL.panel)); put(g, disc, 0, 0.06, 0);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.03, 8), partMaterial(PAL.charcoal)); put(g, ring, 0, 0.135, 0);
  // back wall: heavy panels, a blast door, light strips
  put(g, box(40, 9, 0.5, PAL.wall), 0, 4.5, -5.2);
  for (let i = -4; i <= 4; i++) put(g, box(0.25, 9, 0.3, PAL.panelDark), i * 2.6 + 1.3, 4.5, -4.9);
  put(g, box(3.2, 4.4, 0.3, PAL.concrete), 0, 2.2, -4.92);
  put(g, box(0.1, 4.4, 0.34, PAL.outline), 0, 2.2, -4.9);
  for (let i = 0; i < 6; i++) put(g, box(0.5, 0.12, 0.34, i % 2 ? PAL.hazmat : PAL.outline), -1.25 + i * 0.5, 4.5, -4.9);
  const paint = (w, h, d, x, y, z) => { const m = put(g, box(w, h, d, PAL.red), x, y, z); accents.push(m); return m; };
  paint(40, 0.5, 0.06, 0, 1.3, -4.93);                                      // a painted colour band along the wall
  acc(0.5, 0.3, 0.3, 0, 4.95, -4.7, 0.8);                                   // the lamp over the door
  for (const sx of [-1, 1]) { put(g, box(0.8, 9, 0.8, PAL.panelDark), sx * 4.6, 4.5, -2.6); paint(0.82, 0.3, 0.82, sx * 4.6, 1.3, -2.6); }
  for (const x of [-6, 6]) lit(g, 2.2, 0.1, 0.5, PAL.white, x, 6.0, -1.5, 0.8);   // strip lights
  // ceiling pipes
  put(g, box(40, 0.3, 0.3, PAL.metalDark), 0, 6.3, -3.6); put(g, box(40, 0.2, 0.2, PAL.charcoal), 0, 5.8, -4.2);
  const setAccent = (c) => accents.forEach((m) => { m.material.uniforms.uColor.value.set(c); if (!m.material.uniforms.uEmissive.value) m.material.uniforms.uColor.value.multiplyScalar(0.55); });
  return { group: g, setAccent };
}

// ---------------------------------------------------------------- the tower
export const TOWER_X = 200;                // a separate set, far off to the right
export const FLOOR_H = 3.0;
/** Eight open floors stacked up: the chain of command as a building. accents = one colour per floor, top first. */
export function buildTower(accents) {
  const g = new THREE.Group();
  g.position.x = TOWER_X;
  const lamps = [];
  put(g, box(60, 0.4, 40, PAL.panelDark), 0, -0.26, 0);
  const Wd = 11, D = 3.4, n = accents.length;
  put(g, box(Wd + 0.6, n * FLOOR_H + 0.6, 0.5, PAL.wallDark), 0, n * FLOOR_H / 2, -D / 2 - 0.2);      // back wall
  for (const sx of [-1, 1]) put(g, box(0.5, n * FLOOR_H + 0.6, D + 0.4, PAL.panelDark), sx * (Wd / 2 + 0.25), n * FLOOR_H / 2, 0);
  accents.forEach((c, f) => {
    const y = (n - 1 - f) * FLOOR_H;
    put(g, box(Wd, 0.22, D, PAL.panel), 0, y - 0.07, 0);                                              // floor slab (top a few cm above the ground slab)
    put(g, box(Wd, 0.14, 0.08, c), 0, y - 0.09, D / 2 + 0.03);                                        // painted edge in the group colour
    put(g, box(Wd, 0.5, 0.06, c), 0, y + 1.3, -D / 2 + 0.09).material.uniforms.uColor.value.multiplyScalar(0.5);   // colour band on the back wall
    for (let i = -2; i <= 2; i++) put(g, box(0.2, FLOOR_H - 0.3, 0.2, PAL.panelDark), i * 2.6, y + (FLOOR_H - 0.3) / 2, -D / 2 + 0.2);
    for (const sx of [-1, 1]) lamps.push(put(g, box(0.3, 0.2, 0.3, PAL.red, { emissive: 0.9 }), sx * (Wd / 2 - 0.5), y + FLOOR_H - 0.5, -D / 2 + 0.4));
    put(g, box(1.6, 0.08, 0.4, PAL.white, { emissive: 0.7 }), 0, y + FLOOR_H - 0.32, 0.4);            // strip light
  });
  put(g, box(Wd + 1.2, 0.5, D + 0.8, PAL.wallDark), 0, n * FLOOR_H + 0.14, 0);                        // roof
  const setAlarm = (a) => lamps.forEach((m) => { m.material.uniforms.uEmissive.value = a > 0.3 ? 0.9 : 0; m.material.uniforms.uColor.value.set(a > 0.3 ? (a > 0.8 ? PAL.red : PAL.amber) : PAL.redDark); });
  return { group: g, setAlarm };
}
