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
    else b(0.06, kind === 'smg' ? 0.26 : 0.2, 0.1, PAL.metalDark, 0, kind === 'smg' ? 0.2 : -0.12, kind === 'smg' ? 0.08 : 0.2);   // magazine (smg: on top, sci-fi style)
    b(0.05, 0.06, 0.16, PAL.black, 0, 0.15, 0.1);                           // sight
    lit(g, fat + 0.02, 0.03, len * 0.5, acc, 0, 0.05, len * 0.3, 0.8);      // glowing stripe
  } else if (kind === 'cannon') {
    b(0.2, 0.22, 0.8, PAL.metalDark, 0, 0.04, 0.3); b(0.24, 0.26, 0.2, PAL.pale, 0, 0.04, 0.0);
    b(0.07, 0.2, 0.09, PAL.black, 0, -0.14, -0.02); b(0.07, 0.16, 0.09, PAL.black, 0, -0.12, 0.42);
    for (let i = 0; i < 3; i++) lit(g, 0.26, 0.26, 0.05, acc, 0, 0.04, 0.3 + i * 0.16, 0.9);
    lit(g, 0.12, 0.12, 0.06, PAL.white, 0, 0.04, 0.72);
  } else if (kind === 'pistol') {
    b(0.06, 0.09, 0.26, body, 0, 0.06, 0.08); b(0.06, 0.16, 0.08, PAL.black, 0, -0.05, 0);
  } else if (kind === 'mister') {                                           // amnestic sprayer: a canister with a nozzle
    b(0.09, 0.1, 0.3, PAL.metal, 0, 0.05, 0.1); b(0.06, 0.16, 0.08, PAL.black, 0, -0.06, 0); b(0.04, 0.04, 0.12, PAL.metalDark, 0, 0.06, 0.3);
    lit(g, 0.13, 0.13, 0.16, acc, 0, 0.06, -0.08, 0.7);
  } else if (kind === 'sprayer') {                                          // decontamination lance
    b(0.07, 0.09, 0.3, PAL.metalDark, 0, 0.04, 0.05); b(0.04, 0.04, 0.6, PAL.metal, 0, 0.05, 0.45); b(0.06, 0.16, 0.08, PAL.black, 0, -0.07, 0);
    b(0.12, 0.1, 0.06, PAL.black, 0, 0.05, 0.77); lit(g, 0.09, 0.09, 0.1, acc, 0, 0.12, 0.05, 0.8);
  } else if (kind === 'camera') {
    b(0.2, 0.22, 0.34, PAL.charcoal, 0, 0.08, 0.06); b(0.13, 0.13, 0.14, PAL.black, 0, 0.08, 0.3); lit(g, 0.09, 0.09, 0.03, PAL.cyan, 0, 0.08, 0.38, 0.6);
    lit(g, 0.05, 0.05, 0.05, PAL.red, 0.07, 0.21, 0.1);
  } else if (kind === 'shield') {
    b(0.07, 0.95, 0.6, PAL.black, 0, 0, 0); put(g, box(0.09, 0.16, 0.4, PAL.cyan, { alpha: 0.6 }), 0, 0.26, 0); lit(g, 0.085, 0.06, 0.46, PAL.blue, 0, -0.1, 0, 0.7);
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
  else if (kind === 'key') { b(0.06, 0.34, 0.04, PAL.gold, 0, 0.2, 0); b(0.2, 0.16, 0.04, PAL.gold, 0, 0.42, 0); b(0.1, 0.05, 0.04, PAL.gold, 0.07, 0.1, 0); b(0.1, 0.05, 0.04, PAL.gold, 0.07, 0.2, 0); lit(g, 0.08, 0.07, 0.05, PAL.red, 0, 0.42, 0); }
  else if (kind === 'radio') { b(0.1, 0.22, 0.06, PAL.black, 0, 0.1, 0); b(0.02, 0.2, 0.02, PAL.black, 0.03, 0.3, 0); lit(g, 0.04, 0.04, 0.02, PAL.green, -0.02, 0.17, 0.035); }
  else if (kind === 'mop') { b(0.04, 1.5, 0.04, PAL.wood, 0, 0.35, 0); b(0.34, 0.14, 0.12, PAL.shirt, 0, -0.42, 0); }
  else if (kind === 'bucket') { b(0.3, 0.28, 0.3, PAL.hazmat, 0, 0.14, 0); b(0.24, 0.02, 0.24, PAL.cyan, 0, 0.285, 0); }
  else if (kind === 'pole') {                                               // a catch-pole with a glowing clamp
    b(0.04, 1.9, 0.04, PAL.metal, 0, 0.4, 0); b(0.07, 0.3, 0.07, PAL.black, 0, -0.05, 0);
    lit(g, 0.3, 0.05, 0.05, PAL.amber, 0, 1.36, 0); lit(g, 0.05, 0.2, 0.05, PAL.amber, -0.13, 1.44, 0); lit(g, 0.05, 0.2, 0.05, PAL.amber, 0.13, 1.44, 0);
  } else if (kind === 'medbag') { b(0.2, 0.3, 0.42, PAL.coat, 0, -0.2, 0); b(0.03, 0.12, 0.04, PAL.coat, 0, 0, 0); lit(g, 0.21, 0.16, 0.06, PAL.green, 0, -0.2, 0, 0.6); lit(g, 0.21, 0.06, 0.16, PAL.green, 0, -0.2, 0, 0.6); }
  else if (kind === 'briefcase') { b(0.12, 0.3, 0.46, PAL.black, 0, -0.2, 0); b(0.03, 0.1, 0.12, PAL.metal, 0, 0, 0); b(0.13, 0.04, 0.06, PAL.gold, 0, -0.1, 0.1); b(0.13, 0.04, 0.06, PAL.gold, 0, -0.1, -0.1); }
  return g;
}

// How an item is held: arm angles [forward, sideways] and where the item goes.
const HOLDS = {
  aim: { R: [-1.3, -0.12], L: [-1.2, 0.5], at: 'body', pos: [0.2, 1.3, 0.5], rot: [0, 0, 0] },
  low: { R: [-0.75, -0.1], L: [-0.95, 0.55], at: 'body', pos: [0.18, 1.02, 0.42], rot: [0.5, -0.12, 0] },
  port: { R: [-0.85, -0.35], L: [-1.15, 0.5], at: 'body', pos: [0.2, 1.08, 0.36], rot: [-0.75, -0.95, 0] },
  hand: { R: [-0.12, -0.1], at: 'armR', pos: [0, -0.62, 0.02], rot: [0.12, 0, 0] },
  raise: { R: [-1.9, -0.15], at: 'armR', pos: [0, -0.64, 0], rot: [Math.PI + 1.7, 0, 0] },
  tray: { L: [-1.25, 0.25], R: [-0.25, 0], at: 'body', pos: [-0.22, 1.24, 0.5], rot: [0.45, 0.25, 0] },
};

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
    if (L.knees) put(leg, box(0.2, 0.14, 0.06, L.knees), 0, -0.38, 0.15);
    if (L.seams) lit(leg, 0.05, 0.5, 0.02, L.seams, sx * 0.06, -0.36, 0.14, 0.8);
    if (L.stripes && !L.vest) put(leg, box(0.27, 0.07, 0.29, L.stripes), 0, -0.5, 0);
    return leg;
  };
  const legL = mkLeg(-1), legR = mkLeg(1);
  const body = new THREE.Group(); g.add(body);
  const B = (w, h, d, c, x, y, z) => put(body, box(w, h, d, c), x, y, z);
  B(0.62 * k, 0.72, 0.36 * k, L.torso, 0, 1.16, 0);
  if (L.belt) B(0.65 * k, 0.1, 0.39 * k, L.belt, 0, 0.85, 0);
  // arms: sleeve, glove, shoulder pad, armband
  const mkArm = (sx) => {
    const side = sx < 0 ? 'L' : 'R';
    const arm = limb(0.19 * k, 0.66, 0.21 * k, L['arm' + side] ?? arms, sx * (0.42 * k), 1.5); body.add(arm);
    put(arm, box(0.2 * k, 0.15, 0.22 * k, L['glove' + side] ?? L.gloves ?? skin), 0, -0.6, 0);
    if (L.pads) put(arm, box(0.25 * k, 0.14, 0.27 * k, L.pads), sx * 0.01, -0.04, 0);
    const band = L['armband' + side]; if (band) put(arm, box(0.22 * k, 0.12, 0.24 * k, band), 0, -0.28, 0);
    if (L.seams) lit(arm, 0.03, 0.4, 0.05, L.seams, sx * 0.1 * k, -0.3, 0, 0.8);
    if (L.stripes && !L.vest) put(arm, box(0.21, 0.07, 0.23, L.stripes), 0, -0.42, 0);
    return arm;
  };
  const armL = mkArm(-1), armR = mkArm(1);
  // head
  B(0.44, 0.44, 0.42, skin, 0, 1.76, 0);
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
  if (L.core) { lit(body, 0.16, 0.16, 0.03, L.core, 0, 1.3, 0.225 * k); lit(body, 0.4, 0.03, 0.02, L.core, 0, 1.06, 0.225 * k, 0.8); }
  if (L.dnum) {                                                             // Class-D: a black number block on chest and back
    B(0.3, 0.12, 0.02, PAL.outline, -0.08, 1.34, 0.19); B(0.36, 0.14, 0.02, PAL.outline, 0, 1.3, -0.19);
    for (let i = 0; i < 4; i++) B(0.035, 0.07, 0.01, PAL.orange, -0.18 + i * 0.065, 1.34, 0.2);
  }
  if (L.holster) { B(0.09, 0.22, 0.14, PAL.black, 0.34, 0.74, 0.02); }
  if (L.pack) B(0.46, 0.52, 0.2, L.pack, 0, 1.2, -0.29 * k);
  if (L.tank) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.56, 8), partMaterial(L.tank)); put(body, t, 0, 1.2, -0.3); B(0.05, 0.08, 0.05, PAL.black, 0, 1.52, -0.3); }
  if (L.antenna) { B(0.025, 0.7, 0.025, PAL.metal, 0.17, 1.75, -0.33 * k); lit(body, 0.05, 0.05, 0.05, PAL.red, 0.17, 2.12, -0.33 * k); }
  if (L.side === 'baton') B(0.05, 0.4, 0.05, PAL.black, -0.35, 0.72, 0);

  // ---- head gear ----
  const hat = L.hat ?? L.helmet ?? L.hair ?? PAL.hair;
  if (L.head === 'hair') { B(0.48, 0.16, 0.46, hat, 0, 2.02, -0.01); B(0.48, 0.3, 0.12, hat, 0, 1.86, -0.2); }
  else if (L.head === 'helmet') {
    B(0.52, 0.24, 0.5, hat, 0, 1.94, 0); B(0.52, 0.26, 0.12, hat, 0, 1.72, -0.21); for (const sx of [-1, 1]) B(0.07, 0.24, 0.26, hat, sx * 0.235, 1.74, -0.06);
    if (L.cross) { lit(body, 0.16, 0.06, 0.02, L.cross, 0, 1.96, 0.255, 0.7); lit(body, 0.06, 0.16, 0.02, L.cross, 0, 1.96, 0.255, 0.7); }
  } else if (L.head === 'cap') { B(0.48, 0.14, 0.46, hat, 0, 2.02, 0); B(0.44, 0.05, 0.2, hat, 0, 1.97, 0.3); }
  else if (L.head === 'beret') { B(0.5, 0.1, 0.48, hat, 0.03, 2.02, 0); B(0.3, 0.08, 0.36, hat, 0.16, 2.06, 0); if (L.pin) B(0.07, 0.07, 0.02, L.pin, -0.12, 2.0, 0.245); B(0.46, 0.12, 0.1, L.hair ?? PAL.black, 0, 1.9, -0.19); }
  else if (L.head === 'hardhat') { B(0.5, 0.17, 0.48, hat, 0, 2.05, 0); B(0.56, 0.045, 0.62, hat, 0, 1.975, 0.03); lit(body, 0.1, 0.07, 0.04, PAL.white, 0, 2.04, 0.25); }
  else if (L.head === 'fedora') { B(0.7, 0.045, 0.7, hat, 0, 1.995, 0); B(0.46, 0.17, 0.44, hat, 0, 2.09, 0); if (L.band) B(0.48, 0.05, 0.46, L.band, 0, 2.04, 0); }
  else if (L.head === 'hood') { B(0.54, 0.2, 0.52, hat, 0, 1.96, -0.02); B(0.54, 0.5, 0.14, hat, 0, 1.76, -0.24); for (const sx of [-1, 1]) B(0.06, 0.4, 0.3, hat, sx * 0.25, 1.78, -0.06); }
  else if (L.head === 'hazhood') { B(0.56, 0.6, 0.54, hat, 0, 1.8, 0); B(0.66, 0.1, 0.44, hat, 0, 1.54, 0); }

  // ---- face ----
  const fz = 0.215, lens = L.lens ?? PAL.cyan;
  const face = L.face ?? 'eyes';
  if (face === 'eyes') for (const sx of [-1, 1]) B(0.07, 0.08, 0.02, PAL.outline, sx * 0.1, 1.79, fz);
  else if (face === 'glasses') for (const sx of [-1, 1]) { B(0.16, 0.12, 0.02, PAL.outline, sx * 0.11, 1.79, fz); lit(body, 0.1, 0.07, 0.02, PAL.cyan, sx * 0.11, 1.79, fz + 0.012, 0.35); }
  else if (face === 'shades') B(0.46, 0.1, 0.03, PAL.outline, 0, 1.8, fz);
  else if (face === 'visor') lit(body, 0.46, 0.11, 0.05, lens, 0, 1.8, fz + 0.01);
  else if (face === 'goggles') { B(0.46, 0.05, 0.03, PAL.black, 0, 1.8, fz); for (const sx of [-1, 1]) lit(body, 0.15, 0.13, 0.06, lens, sx * 0.11, 1.8, fz + 0.01, 0.7); }
  else if (face === 'gasmask') {
    B(0.46, 0.4, 0.06, PAL.black, 0, 1.74, fz); for (const sx of [-1, 1]) lit(body, 0.14, 0.12, 0.04, lens, sx * 0.11, 1.82, fz + 0.04);
    B(0.2, 0.16, 0.14, PAL.charcoal, 0, 1.64, fz + 0.08); for (const sx of [-1, 1]) B(0.12, 0.12, 0.1, PAL.metalDark, sx * 0.17, 1.62, fz + 0.06);
  } else if (face === 'mask') { B(0.46, 0.24, 0.04, PAL.black, 0, 1.66, fz); for (const sx of [-1, 1]) lit(body, 0.1, 0.06, 0.02, lens, sx * 0.1, 1.82, fz + 0.005); }
  else if (face === 'plate') { B(0.46, 0.42, 0.05, PAL.black, 0, 1.75, fz); lit(body, 0.38, 0.08, 0.03, lens, 0, 1.8, fz + 0.03); B(0.16, 0.1, 0.05, PAL.metalDark, 0, 1.63, fz + 0.03); }
  else if (face === 'respirator') { for (const sx of [-1, 1]) B(0.07, 0.08, 0.02, PAL.outline, sx * 0.1, 1.82, fz); B(0.3, 0.18, 0.1, PAL.shirt, 0, 1.66, fz + 0.03); for (const sx of [-1, 1]) B(0.1, 0.1, 0.08, PAL.metalDark, sx * 0.18, 1.64, fz + 0.02); }
  else if (face === 'blind') {                                              // a solid plate over the eyes: this team never looks directly
    B(0.5, 0.2, 0.07, PAL.black, 0, 1.8, fz + 0.01); B(0.36, 0.03, 0.02, PAL.metal, 0, 1.8, fz + 0.05);
    B(0.3, 0.2, 0.05, PAL.charcoal, 0, 1.63, fz);
  } else if (face === 'window') { put(body, box(0.4, 0.26, 0.03, PAL.black), 0, 1.84, 0.275); lit(body, 0.34, 0.2, 0.02, lens, 0, 1.84, 0.29, 0.45); B(0.2, 0.14, 0.12, PAL.black, 0, 1.62, 0.3); for (const sx of [-1, 1]) B(0.1, 0.1, 0.1, PAL.metalDark, sx * 0.16, 1.6, 0.29); }
  else if (face === 'cyber') { lit(body, 0.46, 0.07, 0.03, lens, 0, 1.82, fz); B(0.2, 0.44, 0.44, PAL.metalDark, 0.13, 1.76, -0.005); lit(body, 0.02, 0.3, 0.3, lens, 0.235, 1.76, 0, 0.6); B(0.3, 0.05, 0.03, PAL.metalDark, -0.02, 1.62, fz); }
  if (L.sensor) { B(0.12, 0.1, 0.16, PAL.black, 0.14, 2.1, 0.1); lit(body, 0.07, 0.07, 0.03, L.sensor, 0.14, 2.1, 0.2); }
  if (L.earpiece) { lit(body, 0.03, 0.08, 0.06, L.earpiece, 0.23, 1.74, 0); }
  if (L.headset) { B(0.5, 0.05, 0.08, PAL.black, 0, 2.11, 0); for (const sx of [-1, 1]) B(0.06, 0.18, 0.16, PAL.black, sx * 0.245, 1.8, 0); lit(body, 0.03, 0.1, 0.1, L.headset, 0.28, 1.8, 0, 0.7); B(0.03, 0.03, 0.2, PAL.black, 0.25, 1.68, 0.12); }

  // ---- what they hold ----
  let hold = null;
  if (L.hold) {
    const [kind, how, o] = L.hold; hold = HOLDS[how];
    const item = buildItem(kind, o);
    item.position.set(...hold.pos); item.rotation.set(...hold.rot);
    (hold.at === 'armR' ? armR : body).add(item);
  }
  if (L.off === 'shield') { const s = buildItem('shield'); s.position.set(-0.2, -0.5, 0.2); s.rotation.set(0.5, 1.2, 0); armL.add(s); }
  if (L.off === 'bucket') { const s = buildItem('bucket'); s.position.set(0, -0.97, 0); armL.add(s); put(armL, box(0.03, 0.14, 0.03, PAL.metal), 0, -0.71, 0); }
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
  acc(3.6, 0.1, 0.1, 0, 4.72, -4.75); acc(0.1, 4.4, 0.1, -1.75, 2.2, -4.75); acc(0.1, 4.4, 0.1, 1.75, 2.2, -4.75);
  acc(40, 0.08, 0.08, 0, 0.3, -4.9, 0.7);
  // side pillars with lamps
  for (const sx of [-1, 1]) { put(g, box(0.8, 9, 0.8, PAL.panelDark), sx * 4.6, 4.5, -2.6); acc(0.12, 2.6, 0.12, sx * 4.15, 2.4, -2.2); }
  // ceiling pipes
  put(g, box(40, 0.3, 0.3, PAL.metalDark), 0, 6.3, -3.6); put(g, box(40, 0.2, 0.2, PAL.charcoal), 0, 5.8, -4.2);
  const setAccent = (c) => accents.forEach((m) => m.material.uniforms.uColor.value.set(c));
  return { group: g, setAccent };
}
