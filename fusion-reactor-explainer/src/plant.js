// The reactor hall and everything that stands round the reactor:
// the two heating systems, the cold plant, the fuel store, the gantry, the overhead
// crane, and the line that would turn heat into electricity (boiler, turbine with
// blades, generator, transformer, pylon). Everything is made up and generic.
import * as THREE from 'three';
import { PAL, partMaterial, floorMaterial } from './materials.js';
import { TAU, DEG, FLOOR_Y, CRYO_R, BEAM_Z, POWER_Z, rectLoop, sweep, merge, box, cyl, put, bar, pipe, tank, flow } from './geo.js';

const F = FLOOR_Y;
const X = new THREE.Vector3(1, 0, 0);
const bx = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const mesh = (g, m) => new THREE.Mesh(g, m);
function barGeo(a, b, w, w2 = w) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const g = new THREE.BoxGeometry(va.distanceTo(vb), w, w2);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(X, vb.clone().sub(va).normalize()));
  const m = va.add(vb).multiplyScalar(0.5);
  return g.translate(m.x, m.y, m.z);
}
/** A ladder up a wall or tank: two rails and rungs. dir = which way the rungs run ('x' or 'z'). */
function ladder(parent, x, y0, y1, z, dir = 'x', color = PAL.hivis) {
  const g = [], w = 0.7;
  for (const s of [-1, 1]) g.push(dir === 'x' ? bx(0.14, y1 - y0, 0.14, x + (s * w) / 2, (y0 + y1) / 2, z) : bx(0.14, y1 - y0, 0.14, x, (y0 + y1) / 2, z + (s * w) / 2));
  for (let y = y0 + 0.4; y < y1; y += 0.6) g.push(dir === 'x' ? bx(w, 0.12, 0.12, x, y, z) : bx(0.12, 0.12, w, x, y, z));
  return put(parent, mesh(merge(g), partMaterial(color)), 0, 0, 0);
}
/** A railing round a rectangle (posts and a top rail), for platforms. */
function railing(parent, x0, x1, z0, z1, y, color = PAL.hivis, skip = '') {
  const g = [], h = 1.1;
  const side = (ax, az, bxx, bz) => { g.push(barGeo([ax, y + h, az], [bxx, y + h, bz], 0.14)); const n = Math.max(1, Math.round(Math.hypot(bxx - ax, bz - az) / 2.2)); for (let i = 0; i <= n; i++) g.push(bx(0.14, h, 0.14, ax + ((bxx - ax) * i) / n, y + h / 2, az + ((bz - az) * i) / n)); };
  if (!skip.includes('n')) side(x0, z0, x1, z0);
  if (!skip.includes('s')) side(x0, z1, x1, z1);
  if (!skip.includes('w')) side(x0, z0, x0, z1);
  if (!skip.includes('e')) side(x1, z0, x1, z1);
  return put(parent, mesh(merge(g), partMaterial(color)), 0, 0, 0);
}
/** Round end for a tank (a squashed ball). */
function dome(parent, r, color, x, y, z, opts, squash = [1, 1, 1]) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), opts?.mat ?? partMaterial(color, opts));
  m.scale.set(...squash); return put(parent, m, x, y, z);
}
/** A hand-wheel valve on a pipe: red wheel on a short stem. */
function valve(parent, x, y, z, mat) {
  put(parent, box(0.7, 0.7, 0.7, PAL.steelDark), x, y, z);
  put(parent, box(0.16, 0.7, 0.16, PAL.steelDark), x, y + 0.6, z);
  put(parent, cyl(0.55, 0.55, 0.16, PAL.red, { mat }, 8), x, y + 1.0, z);
}

/** A tiny worker in a hard hat, for scale (about 1.8 m). */
function worker(parent, x, z, ry = 0, vest = PAL.hivis, y = F) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  put(g, box(0.25, 0.8, 0.27, PAL.charcoal), -0.16, 0.4, 0); put(g, box(0.25, 0.8, 0.27, PAL.charcoal), 0.16, 0.4, 0);
  put(g, box(0.64, 0.72, 0.38, vest), 0, 1.16, 0);
  put(g, box(0.19, 0.66, 0.21, vest), -0.42, 1.17, 0); put(g, box(0.19, 0.66, 0.21, vest), 0.42, 1.17, 0);
  put(g, box(0.44, 0.4, 0.42, PAL.skin), 0, 1.72, 0);
  put(g, box(0.52, 0.2, 0.5, PAL.white), 0, 2.0, 0);
  return g;
}

// ---------------------------------------------------------------- the hall itself
function buildHall(g) {
  const HX = 46, HZ0 = -32, HZ1 = 46, TOP = 24;
  const floor = mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), floorMaterial());
  floor.position.y = F; g.add(floor);
  const wall = partMaterial(PAL.wall), wallDark = partMaterial(PAL.wallDark), trim = partMaterial(PAL.concrete);
  const H = TOP - F;
  // back wall and two side walls (the front is open, that is where the camera stands)
  put(g, box(2 * HX + 2, H, 1.2, PAL.wall, { mat: wall }), 0, F + H / 2, HZ0 - 0.6);
  for (const s of [-1, 1]) put(g, box(1.2, H, HZ1 - HZ0, PAL.wall, { mat: wallDark }), s * (HX + 0.6), F + H / 2, (HZ0 + HZ1) / 2);
  // concrete columns, a dark skirting band, and a ledge near the top for the crane rails
  const cols = [], bands = [];
  for (let x = -HX + 6; x <= HX - 5; x += 11.5) cols.push(bx(1.8, H, 1.0, x, F + H / 2, HZ0 + 0.5));
  for (const s of [-1, 1]) for (let z = HZ0 + 7; z < HZ1; z += 13) cols.push(bx(1.0, H, 1.8, s * (HX - 0.5), F + H / 2, z));
  g.add(mesh(merge(cols), trim));
  bands.push(bx(2 * HX, 2.2, 0.3, 0, F + 1.1, HZ0 + 0.16));
  for (const s of [-1, 1]) bands.push(bx(0.3, 2.2, HZ1 - HZ0, s * (HX - 0.16), F + 1.1, (HZ0 + HZ1) / 2));
  g.add(mesh(merge(bands), partMaterial(PAL.concreteDark)));
  // yellow and black warning stripe along the walls
  const stripeY = [], stripeK = [];
  for (let x = -HX + 1; x < HX - 1; x += 2) (Math.round(x / 2) % 2 ? stripeY : stripeK).push(bx(2, 0.5, 0.2, x + 1, F + 2.6, HZ0 + 0.3));
  g.add(mesh(merge(stripeY), partMaterial(PAL.hivis)), mesh(merge(stripeK), partMaterial(PAL.charcoal)));
  // cable trays along the side walls, carrying bundles of coloured cable
  const tray = [], cabA = [], cabB = [], cabC = [];
  for (const s of [-1, 1]) for (const [y, n] of [[1.5, 0], [6.5, 1]]) {
    const x = s * (HX - 1.6), L = HZ1 - HZ0 - 2, zc = (HZ0 + HZ1) / 2;
    tray.push(bx(1.6, 0.18, L, x, y, zc), bx(0.14, 0.6, L, x - 0.8, y + 0.3, zc), bx(0.14, 0.6, L, x + 0.8, y + 0.3, zc));
    for (let z = HZ0 + 4; z < HZ1; z += 6.5) tray.push(bx(1.9, 0.3, 0.3, x, y - 0.2, z));
    cabA.push(bx(0.36, 0.36, L, x - 0.45, y + 0.27, zc)); cabB.push(bx(0.36, 0.36, L, x, y + 0.27, zc)); (n ? cabC : cabA).push(bx(0.36, 0.36, L, x + 0.45, y + 0.27, zc));
  }
  g.add(mesh(merge(tray), partMaterial(PAL.steelDark)), mesh(merge(cabA), partMaterial(PAL.orange)), mesh(merge(cabB), partMaterial(PAL.charcoal)), mesh(merge(cabC), partMaterial(PAL.coil)));
  // big ducts and pipes on the back wall
  put(g, box(2 * HX - 6, 1.8, 1.4, PAL.steelDark), 0, 12.5, HZ0 + 0.9);
  for (let x = -HX + 9; x < HX - 6; x += 11.5) put(g, box(0.5, 2.1, 1.6, PAL.steel), x + 5.7, 12.5, HZ0 + 0.9);
  pipe(g, [[-HX + 2, 9.2, HZ0 + 0.6], [HX - 2, 9.2, HZ0 + 0.6]], 0.6, PAL.coil, {});
  pipe(g, [[-HX + 2, 8.2, HZ0 + 0.6], [HX - 2, 8.2, HZ0 + 0.6]], 0.5, PAL.hotPipe, {});
  // control room window high on the back wall, with screens glowing inside
  put(g, box(19, 5.2, 0.8, PAL.concreteDark), 22, 2.4, HZ0 + 0.5);
  put(g, box(17.6, 3.2, 0.5, PAL.ink), 22, 2.6, HZ0 + 0.8);
  const screens = [];
  for (let k = 0; k < 6; k++) screens.push(put(g, box(2.1, 1.3, 0.2, [PAL.cyan, PAL.green, PAL.cyan, PAL.orange, PAL.cyan, PAL.green][k], { emissive: 0.55 }), 15 + k * 2.8, 2.3 + (k % 2) * 0.5, HZ0 + 1.0));
  for (let x = 14; x <= 30; x += 4) put(g, box(0.25, 3.2, 0.3, PAL.concreteDark), x, 2.6, HZ0 + 1.1);
  // roller door in the left wall
  put(g, box(0.5, 13, 11, PAL.steelDark), -HX + 0.3, F + 6.5, 24);
  const slats = []; for (let y = F + 0.8; y < F + 13; y += 1.1) slats.push(bx(0.2, 0.16, 10.4, -HX + 0.62, y, 24));
  g.add(mesh(merge(slats), partMaterial(PAL.steel)));
  // work lights: lamps on the columns and a row high on the back wall
  const lamps = [], brk = [];
  for (let x = -HX + 6; x <= HX - 5; x += 11.5) { lamps.push(bx(1.6, 0.5, 0.5, x, 17.2, HZ0 + 1.5)); brk.push(bx(0.3, 0.3, 1.0, x, 17.5, HZ0 + 1.2)); }
  for (const s of [-1, 1]) for (let z = HZ0 + 7; z < HZ1; z += 13) { lamps.push(bx(0.5, 0.5, 1.6, s * (HX - 1.5), 15.5, z)); brk.push(bx(1.0, 0.3, 0.3, s * (HX - 1.2), 15.8, z)); }
  const lampMat = partMaterial(PAL.lamp, { emissive: 0.9 });
  g.add(mesh(merge(lamps), lampMat), mesh(merge(brk), partMaterial(PAL.steelDark)));

  // ---- overhead crane: two rails, a yellow double-girder bridge, a trolley and a hook ----
  for (const s of [-1, 1]) { put(g, box(1.6, 1.0, HZ1 - HZ0, PAL.concrete, { mat: trim }), s * (HX - 0.8), 18.5, (HZ0 + HZ1) / 2); put(g, box(0.4, 0.4, HZ1 - HZ0, PAL.steelDark), s * (HX - 0.9), 19.2, (HZ0 + HZ1) / 2); }
  const crane = new THREE.Group(); crane.position.set(0, 0, -23); g.add(crane);
  const yel = partMaterial(PAL.hivis);
  for (const dz of [-1.6, 1.6]) put(crane, box(2 * HX - 1.5, 2.0, 1.0, PAL.hivis, { mat: yel }), 0, 20.6, dz);
  for (const s of [-1, 1]) put(crane, box(1.6, 1.4, 5.6, PAL.steelDark), s * (HX - 1.2), 20.0, 0);
  const ck = [];
  for (let x = -HX + 2; x < HX - 2; x += 3) ck.push(bx(1.5, 0.5, 0.12, x + 0.75, 19.85, 2.12));
  crane.add(mesh(merge(ck), partMaterial(PAL.charcoal)));
  const trolley = new THREE.Group(); trolley.position.set(9, 0, 0); crane.add(trolley);
  put(trolley, box(4.2, 1.2, 4.6, PAL.steelDark), 0, 22.0, 0);
  put(trolley, cyl(0.9, 0.9, 2.6, PAL.steel, {}, 10), 0, 22.9, 0).rotation.z = Math.PI / 2;
  put(trolley, box(1.2, 1.2, 1.2, PAL.orange), 1.9, 22.9, 0);
  for (const dx of [-0.3, 0.3]) put(trolley, box(0.12, 7.2, 0.12, PAL.charcoal), dx, 18.0, 0);
  put(trolley, box(1.5, 1.5, 0.8, PAL.hivis, { mat: yel }), 0, 13.8, 0);
  put(trolley, box(0.4, 1.2, 0.4, PAL.steelDark), 0, 12.6, 0);
  put(trolley, box(1.1, 0.35, 0.4, PAL.steelDark), 0.35, 12.0, 0);
  return { screens, crane, trolley, lampMat };
}

// ---------------------------------------------------------------- everything round the reactor
export function buildPlant() {
  const g = new THREE.Group();
  const hall = buildHall(g);
  const redMat = partMaterial(PAL.red);

  // ---------- gantry: a walkway round the back half of the flask, with stairs at both ends ----------
  const deckY = -3.6, R0 = CRYO_R + 0.95, R1 = CRYO_R + 3.0, G0 = 186 * DEG, G1 = 354 * DEG;
  g.add(mesh(sweep(rectLoop(R0, R1, deckY - 0.3, deckY), G0, G1, { segs: 28 }), partMaterial(PAL.steelDark)));
  g.add(mesh(sweep(rectLoop(R1 - 0.14, R1, deckY + 1.0, deckY + 1.14), G0, G1, { segs: 28 }), partMaterial(PAL.hivis)));
  const posts = [], legsG = [];
  for (let a = G0; a <= G1 + 0.001; a += (G1 - G0) / 21) posts.push(bx(0.14, 1.1, 0.14, (R1 - 0.07) * Math.cos(a), deckY + 0.55, (R1 - 0.07) * Math.sin(a)));
  for (let a = G0 + 0.1; a <= G1; a += (G1 - G0 - 0.2) / 7) legsG.push(bx(0.4, deckY - 0.3 - F, 0.4, (R1 - 0.4) * Math.cos(a), (deckY - 0.3 + F) / 2, (R1 - 0.4) * Math.sin(a)));
  g.add(mesh(merge(posts), partMaterial(PAL.hivis)), mesh(merge(legsG), partMaterial(PAL.steelDark)));
  // stairs: a sloping stringer with steps, down from each end of the walkway
  for (const s of [-1, 1]) {
    const x = s * (R0 + 1.0), steps = [];
    for (let k = 0; k < 11; k++) steps.push(bx(1.8, 0.16, 0.5, x, deckY - 0.3 - k * 0.6, 1.2 + k * 0.75));
    g.add(mesh(merge(steps), partMaterial(PAL.steel)));
    for (const dx of [-0.95, 0.95]) { bar(g, [x + dx, deckY - 0.5, 0.9], [x + dx, F + 0.1, 9.4], 0.2, PAL.steelDark, {}); bar(g, [x + dx, deckY + 0.7, 0.9], [x + dx, F + 1.2, 9.4], 0.14, PAL.hivis, {}); }
  }

  // ---------- heating 1: the beam gun (right). It fires fast atoms into the plasma ----------
  const nbi = new THREE.Group(); g.add(nbi); nbi.rotation.y = 20 * DEG;
  const Zb = BEAM_Z;
  put(nbi, box(8.5, 4.6, 5.4, PAL.gold), 21.5, 0, Zb);                              // beam-line tank
  const nr = [];
  for (const x of [17.4, 19.45, 21.5, 23.55, 25.6]) nr.push(bx(0.45, 5.1, 5.9, x, 0, Zb));
  nr.push(bx(8.9, 0.45, 5.9, 21.5, 2.45, Zb), bx(8.9, 0.45, 5.9, 21.5, -2.45, Zb));
  nbi.add(mesh(merge(nr), partMaterial(PAL.steelDark)));
  for (const x of [19.45, 23.55]) { const c = put(nbi, cyl(1.25, 1.25, 0.4, PAL.steel, {}, 12), x + 1.0, 0, Zb + 2.85); c.rotation.x = Math.PI / 2; const c2 = put(nbi, cyl(0.6, 0.6, 0.5, PAL.steelDark, {}, 10), x + 1.0, 0, Zb + 3.0); c2.rotation.x = Math.PI / 2; }   // pump covers
  // the source at the back: a drum with a glowing window, and a tall ribbed insulator on top
  tank(nbi, 2.1, 3.2, 'x', PAL.steelDark, 27.4, 0, Zb);
  tank(nbi, 2.3, 0.4, 'x', PAL.steel, 26.0, 0, Zb); tank(nbi, 2.3, 0.4, 'x', PAL.steel, 28.8, 0, Zb);
  const nbiLight = tank(nbi, 1.2, 0.3, 'x', PAL.lime, 29.1, 0, Zb, { emissive: 0.9 });
  const ins = partMaterial(PAL.cream), insRing = partMaterial(PAL.steel);
  put(nbi, cyl(0.9, 0.9, 1.0, PAL.steelDark, {}, 10), 27.4, 2.6, Zb);
  for (let k = 0; k < 6; k++) { put(nbi, cyl(0.62, 0.62, 0.5, PAL.cream, { mat: ins }, 10), 27.4, 3.35 + k * 0.8, Zb); put(nbi, cyl(0.95, 0.95, 0.22, PAL.steel, { mat: insRing }, 10), 27.4, 3.75 + k * 0.8, Zb); }
  put(nbi, cyl(1.2, 1.2, 0.8, PAL.steelDark, {}, 10), 27.4, 8.3, Zb);
  pipe(nbi, [[27.4, 8.3, Zb], [34, 8.3, Zb], [34, 8.3, Zb - 14]], 0.9, PAL.steelDark, {});                // power line away to the wall
  // the duct into the machine: bellows, a shut-off valve, flanges
  put(nbi, box(8.6, 1.7, 1.7, PAL.steel), 13.3, 0, Zb);
  const bel = [];
  for (const x of [10.4, 11.0, 11.6, 12.2]) bel.push(bx(0.3, 2.15, 2.15, x, 0, Zb));
  bel.push(bx(0.5, 2.6, 2.6, 17.0, 0, Zb), bx(0.4, 2.4, 2.4, 13.2, 0, Zb));
  nbi.add(mesh(merge(bel), partMaterial(PAL.steelDark)));
  put(nbi, box(1.3, 3.6, 2.4, PAL.steelDark), 15.0, 0.6, Zb);
  put(nbi, cyl(0.7, 0.7, 0.2, PAL.red, { mat: redMat }, 8), 15.0, 2.7, Zb);
  // steel frame under it, a roof platform with railing and a ladder
  const fr = [];
  for (const x of [18.0, 25.0]) for (const z of [Zb - 2.3, Zb + 2.3]) fr.push(bx(0.6, -F - 2.7, 0.6, x, (F - 2.7) / 2, z));
  for (const z of [Zb - 2.3, Zb + 2.3]) fr.push(barGeo([18.0, F + 0.3, z], [25.0, -3.0, z], 0.3), barGeo([25.0, F + 0.3, z], [18.0, -3.0, z], 0.3), bx(7.6, 0.4, 0.4, 21.5, -6.6, z));
  nbi.add(mesh(merge(fr), partMaterial(PAL.steelDark)));
  put(nbi, box(8.4, 0.4, 5.4, PAL.concreteDark), 21.5, F + 0.2, Zb);
  put(nbi, box(8.9, 0.2, 5.9, PAL.steelDark), 21.5, 2.78, Zb);
  railing(nbi, 17.1, 25.9, Zb - 2.9, Zb + 2.9, 2.88);
  ladder(nbi, 21.5, F, 2.9, Zb + 3.15, 'x');
  const beam = put(nbi, box(17.5, 0.6, 0.6, PAL.lime, { emissive: 1 }), 0.4 + 8.75, 0, Zb);
  beam.visible = false;

  // ---------- heating 2: microwave tubes (left). Their waves travel along the yellow pipes ----------
  const rf = new THREE.Group(); g.add(rf);
  const RFZ = -1.5;
  put(rf, box(11, 0.5, 7.5, PAL.concreteDark), -25.6, F + 0.25, RFZ - 0.5);
  const wgMat = partMaterial(PAL.yellow), tubes = [];
  for (let k = 0; k < 4; k++) {
    const x = -29.2 + k * 2.4;
    put(rf, box(1.8, 0.8, 1.8, PAL.steelDark), x, F + 0.9, RFZ);
    put(rf, cyl(0.95, 0.95, 1.5, PAL.coil, {}, 10), x, F + 2.05, RFZ);                // the tube's own magnet
    put(rf, cyl(1.05, 1.05, 0.25, PAL.coilDark, {}, 10), x, F + 2.1, RFZ);
    put(rf, cyl(0.55, 0.55, 2.2, PAL.orange, {}, 10), x, F + 3.9, RFZ);               // tube body
    for (const y of [5.3, 5.75, 6.2]) put(rf, cyl(0.85, 0.85, 0.22, PAL.steel, {}, 10), x, F + y, RFZ);   // cooling fins of the collector
    put(rf, cyl(0.6, 0.6, 1.5, PAL.steelDark, {}, 10), x, F + 5.75, RFZ);
    tubes.push(put(rf, box(0.5, 0.5, 0.3, PAL.yellow, { emissive: 0.9 }), x, F + 4.2, RFZ + 0.6));
    const yT = 5.2 + k * 0.5;
    pipe(rf, [[x, F + 4.4, RFZ - 0.6], [x, F + 4.4, RFZ - 1.6], [x, yT, RFZ - 1.6], [-14.6, yT, RFZ - 1.6], [-14.6, yT, RFZ]], 0.34, PAL.yellow, { mat: wgMat });
    put(rf, box(0.6, 0.6, 0.6, PAL.gold), x, yT, RFZ - 1.6);                          // mirror box at the bend
  }
  put(rf, box(1.8, 3.2, 2.2, PAL.gold), -14.4, 6.0, RFZ + 0.4);                       // launcher on the flask
  put(rf, box(0.5, 3.6, 2.6, PAL.steelDark), -15.3, 6.0, RFZ + 0.4);
  const racks = [];
  for (let k = 0; k < 4; k++) { put(rf, box(2.0, 3.4, 1.3, PAL.steelDark), -29.2 + k * 2.4, F + 2.2, RFZ - 3.4); racks.push(put(rf, box(1.4, 0.4, 0.2, k % 2 ? PAL.green : PAL.cyan, { emissive: 0.8 }), -29.2 + k * 2.4, F + 3.2, RFZ - 2.72)); put(rf, box(1.4, 1.2, 0.12, PAL.ink), -29.2 + k * 2.4, F + 2.0, RFZ - 2.72); }
  const st = [];
  for (const x of [-30.6, -20.6]) st.push(bx(0.4, 18, 0.4, x, F + 9, RFZ - 1.6));
  st.push(bx(10.4, 0.4, 0.4, -25.6, F + 17.8, RFZ - 1.6), barGeo([-30.6, F + 8, RFZ - 1.6], [-20.6, F + 17.6, RFZ - 1.6], 0.25), bx(0.4, 0.4, 0.4, -17, 7.6, RFZ - 1.6));
  rf.add(mesh(merge(st), partMaterial(PAL.steelDark)));

  // ---------- the cold plant (back left): liquid helium at about -269 C ----------
  const cold = new THREE.Group(); g.add(cold);
  put(cold, box(17, 0.5, 15, PAL.concreteDark), -27, F + 0.25, -17);
  const frost = [], iceMat = partMaterial(PAL.ice), bandMat = partMaterial(PAL.cyan, { emissive: 0.5 });
  for (let k = 0; k < 3; k++) {
    const x = -33.5 + k * 4.4, zc = -18;
    tank(cold, 1.8, 8, 'z', PAL.ice, x, F + 3.1, zc, { mat: iceMat });
    for (const s of [-1, 1]) dome(cold, 1.8, PAL.ice, x, F + 3.1, zc + s * 4, { mat: iceMat }, [1, 1, 0.5]);
    for (const dz of [-2.6, 0, 2.6]) { const b = tank(cold, 1.88, 0.45, 'z', PAL.cyan, x, F + 3.1, zc + dz, { mat: bandMat }); frost.push(b); }
    for (const dz of [-2.9, 2.9]) put(cold, box(3.2, 1.5, 0.8, PAL.steelDark), x, F + 1.2, zc + dz);
    put(cold, cyl(0.45, 0.45, 0.9, PAL.steel, {}, 8), x, F + 5.2, zc - 1);              // filler neck
    put(cold, cyl(0.25, 0.25, 0.5, PAL.red, { mat: redMat }, 8), x, F + 5.8, zc - 1);
  }
  put(cold, box(12.4, 0.2, 1.4, PAL.steelDark), -29.1, F + 5.1, -14.5);                 // walkway over the tanks
  railing(cold, -35.3, -22.9, -15.2, -13.8, F + 5.2, PAL.hivis, 'we');
  ladder(cold, -35.6, F, F + 5.2, -14.5, 'z');
  // the "cold box": a tall insulated tower where the helium is chilled, with a platform half-way up
  put(cold, box(3.8, 11, 3.8, PAL.white), -20.5, F + 6.0, -20);
  const cb = [];
  for (const y of [2.5, 5.5, 8.5, 11.4]) cb.push(bx(4.1, 0.45, 4.1, -20.5, F + y, -20));
  for (const dx of [-1.2, 0, 1.2]) cb.push(bx(0.4, 10.4, 0.3, -20.5 + dx, F + 5.8, -18.0));
  cold.add(mesh(merge(cb), partMaterial(PAL.coil)));
  put(cold, box(5.6, 0.2, 5.6, PAL.steelDark), -20.5, F + 5.9, -20);
  railing(cold, -23.3, -17.7, -22.8, -17.2, F + 6.0);
  ladder(cold, -17.6, F, F + 6.0, -19, 'z');
  put(cold, cyl(0.5, 0.5, 3.0, PAL.steel, {}, 8), -20.5, F + 13, -20);                  // vent stack
  for (const y of [1.6, 4.4, 7.6, 10.2]) frost.push(put(cold, box(0.5, 0.5, 0.3, PAL.cyan, { emissive: 0.9 }), -19.2, F + y, -18.05));
  // tall storage flask
  put(cold, cyl(1.6, 1.6, 7.5, PAL.ice, { mat: iceMat }, 12), -25.5, F + 4.6, -11.5);
  dome(cold, 1.6, PAL.ice, -25.5, F + 8.35, -11.5, { mat: iceMat }, [1, 0.5, 1]);
  for (const y of [2.5, 5.5]) frost.push(put(cold, cyl(1.68, 1.68, 0.45, PAL.cyan, { mat: bandMat }, 12), -25.5, F + y, -11.5));
  put(cold, cyl(1.75, 1.75, 0.8, PAL.steelDark, {}, 12), -25.5, F + 0.9, -11.5);
  // compressors: two motors with finned cylinders on a skid
  put(cold, box(6.2, 0.6, 3.0, PAL.steelDark), -31.5, F + 0.8, -11.2);
  for (const dx of [-1.6, 1.6]) { tank(cold, 0.9, 2.2, 'x', PAL.teal, -31.5 + dx, F + 2.0, -11.2); for (const d of [-0.6, 0, 0.6]) tank(cold, 1.0, 0.18, 'x', PAL.tealDark, -31.5 + dx + d, F + 2.0, -11.2); put(cold, box(0.8, 1.0, 0.8, PAL.gold), -31.5 + dx, F + 3.2, -11.2); }
  // the cold line to the machine: a jacketed pipe with collars, a valve, and a thinner return line
  const coldPath = [[-20.5, F + 2.4, -18.0], [-20.5, F + 2.4, -8.6], [-14.2, F + 2.4, -5.0]];
  const coldMat = pipe(cold, coldPath, 0.7, PAL.cyan, { emissive: 0.45 });
  const col = [];
  for (let z = -16.5; z < -9; z += 2) col.push(bx(1.0, 1.0, 0.35, -20.5, F + 2.4, z));
  cold.add(mesh(merge(col), partMaterial(PAL.steel)));
  pipe(cold, [[-19.3, F + 3.6, -18.0], [-19.3, F + 3.6, -9.2], [-14.4, F + 3.6, -6.3]], 0.4, PAL.ice, {});
  valve(cold, -20.5, F + 3.0, -9.6, redMat);
  pipe(cold, [[-25.5, F + 1.6, -11.5], [-22, F + 1.6, -11.5], [-22, F + 1.6, -18.5], [-21.5, F + 1.6, -18.5]], 0.35, PAL.ice, {});
  const coldFlow = flow(cold, coldPath, 5, 0.9, PAL.white);

  // ---------- fuel store (back right): the two kinds of heavy hydrogen, and the pellet gun ----------
  const fuel = new THREE.Group(); g.add(fuel);
  put(fuel, box(14, 0.5, 11, PAL.concreteDark), 25, F + 0.25, -16);
  const fuelTanks = [];
  [[21.5, PAL.yellow], [27.5, PAL.green]].forEach(([x, colr]) => {
    put(fuel, cyl(1.6, 1.6, 5.4, PAL.cream, {}, 14), x, F + 3.6, -19);
    dome(fuel, 1.6, PAL.cream, x, F + 6.3, -19, {}, [1, 0.55, 1]);
    fuelTanks.push(put(fuel, cyl(1.68, 1.68, 1.4, colr, { emissive: 0.35 }, 14), x, F + 3.8, -19));
    put(fuel, cyl(1.7, 1.7, 0.4, PAL.steelDark, {}, 14), x, F + 5.4, -19);
    for (const a of [0.6, 2.2, 3.8, 5.4]) put(fuel, box(0.3, 1.0, 0.3, PAL.steelDark), x + Math.cos(a) * 1.4, F + 0.7, -19 + Math.sin(a) * 1.4);
    put(fuel, cyl(0.3, 0.3, 0.8, PAL.steel, {}, 8), x, F + 7.4, -19);
    valve(fuel, x, F + 7.9, -19, redMat);
  });
  ladder(fuel, 23.25, F, F + 6.6, -19, 'z');
  // sealed handling boxes with dark windows and a status light
  for (let k = 0; k < 3; k++) { put(fuel, box(2.2, 2.6, 1.8, PAL.steel), 20 + k * 2.6, F + 1.8, -14.2); put(fuel, box(1.6, 1.1, 0.12, PAL.ink), 20 + k * 2.6, F + 2.2, -13.26); put(fuel, box(0.4, 0.3, 0.14, k === 1 ? PAL.orange : PAL.green, { emissive: 0.9 }), 20.7 + k * 2.6, F + 0.9, -13.26); }
  pipe(fuel, [[21.5, F + 7.6, -19], [21.5, F + 8.6, -19], [21.5, F + 8.6, -14.2], [21.5, F + 3.1, -14.2]], 0.3, PAL.yellow, {});
  pipe(fuel, [[27.5, F + 7.6, -19], [27.5, F + 8.6, -19], [27.5, F + 8.6, -14.2], [25.2, F + 8.6, -14.2], [25.2, F + 3.1, -14.2]], 0.3, PAL.green, {});
  // the pellet gun: a spinning drum that flings frozen fuel pellets down a long barrel into the machine
  const gunA = [19.6, -1.6, -11.6], gunB = [13.3, -1.6, -5.4];
  put(fuel, box(3.0, 9.2, 3.0, PAL.steelDark), 20.4, F + 4.4, -11.4);
  const drum = put(fuel, cyl(1.5, 1.5, 0.9, PAL.magenta, {}, 12), 20.4, -1.3, -11.4);
  put(fuel, cyl(0.5, 0.5, 1.2, PAL.steel, {}, 8), 20.4, -1.2, -11.4);
  bar(fuel, gunA, gunB, 0.5, PAL.steel, {});
  for (const u of [0.25, 0.5, 0.75]) put(fuel, box(0.9, 0.9, 0.9, PAL.steelDark), gunA[0] + (gunB[0] - gunA[0]) * u, -1.6, gunA[2] + (gunB[2] - gunA[2]) * u);
  pipe(fuel, [[22.6, F + 3.2, -14.2], [22.6, F + 3.2, -11.6], [21.9, F + 3.2, -11.6]], 0.35, PAL.magenta, {});
  const fuelPath = [[22.6, F + 3.2, -14.2], [20.4, -1.3, -11.4], gunA, gunB, [9.4, -1.0, -3.4]];
  const fuelFlow = flow(fuel, fuelPath, 4, 0.7, PAL.white);

  // ---------- the power line (front): boiler > turbine > generator > transformer > pylon ----------
  const power = new THREE.Group(); g.add(power);
  const Z = POWER_Z, AX = F + 4.6;                       // AX = height of the turbine shaft
  const hotPath = [[-14.5, -6.6, 2.6], [-19.4, -6.6, 3.2], [-19.4, F + 1.3, 3.2], [-19.4, F + 1.3, Z - 4.6], [-18, F + 1.3, Z - 4.6], [-18, F + 1.3, Z - 2.4]];
  const hotMat = pipe(power, hotPath, 0.7, PAL.hot, { emissive: 0.3 });
  pipe(power, [[-14.4, -7.9, 3.8], [-18.2, -7.9, 4.4], [-18.2, F + 0.6, 4.4], [-18.2, F + 0.6, Z - 6.6], [-13.4, F + 0.6, Z - 6.6], [-13.4, F + 0.6, Z - 2.4]], 0.55, PAL.coilDark, {});
  const hc = [];
  for (let z = 6; z < Z - 6; z += 3.2) hc.push(bx(2.6, 0.35, 0.5, -18.8, F + 0.2, z));
  power.add(mesh(merge(hc), partMaterial(PAL.steelDark)));
  valve(power, -19.4, F + 1.9, 13, redMat);
  const hotFlow = flow(power, hotPath, 7, 0.9, PAL.yellow);
  // circulation pump on the return pipe: a motor standing on a round casing
  put(power, cyl(1.3, 1.3, 1.2, PAL.steelDark, {}, 12), -13.4, F + 0.9, Z - 6.6);
  put(power, cyl(0.8, 0.8, 2.6, PAL.teal, {}, 10), -13.4, F + 2.8, Z - 6.6);
  for (const y of [2.2, 2.9, 3.6]) put(power, cyl(0.92, 0.92, 0.2, PAL.tealDark, {}, 10), -13.4, F + y, Z - 6.6);
  // the boiler ("steam generator"): hot water from the reactor runs through a bundle of tubes
  // and boils the water round them. The middle is open so the tubes can be seen.
  const BX = -18;
  put(power, cyl(2.6, 2.6, 3.0, PAL.steel, {}, 16), BX, F + 1.9, Z);
  put(power, cyl(2.8, 2.8, 0.45, PAL.steelDark, {}, 16), BX, F + 0.4, Z);
  put(power, cyl(2.75, 2.75, 0.4, PAL.steelDark, {}, 16), BX, F + 3.5, Z);
  const tubeMat = partMaterial(PAL.hot, { emissive: 0.3 });
  const tb = [];
  for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU, r = k % 3 === 0 ? 0.7 : 1.7; tb.push(bx(0.36, 4.4, 0.36, BX + Math.cos(a) * r, F + 5.9, Z + Math.sin(a) * r)); }
  const boilerTubes = put(power, mesh(merge(tb), tubeMat), 0, 0, 0);
  const hoop = partMaterial(PAL.steel);
  for (const y of [5.0, 6.6]) power.add(mesh(sweep(rectLoop(2.45, 2.7, F + y - 0.2, F + y + 0.2), 0, TAU, { caps: false, segs: 20 }).translate(BX, 0, Z), hoop));
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.5; put(power, box(0.3, 4.6, 0.3, PAL.steel, { mat: hoop }), BX + Math.cos(a) * 2.56, F + 5.9, Z + Math.sin(a) * 2.56); }
  put(power, cyl(2.75, 2.75, 0.4, PAL.steelDark, {}, 16), BX, F + 8.3, Z);
  put(power, cyl(2.6, 2.6, 1.8, PAL.steel, {}, 16), BX, F + 9.4, Z);
  dome(power, 2.6, PAL.steel, BX, F + 10.3, Z, {}, [1, 0.6, 1]);
  put(power, cyl(0.6, 0.6, 1.0, PAL.steelDark, {}, 8), BX, F + 12.1, Z);
  ladder(power, BX - 2.9, F, F + 10.4, Z, 'z');
  const steamPath = [[BX, F + 12.3, Z], [BX, F + 13.4, Z], [-9.6, F + 13.4, Z], [-9.6, AX + 1.6, Z]];
  pipe(power, steamPath, 0.8, PAL.white, {});
  valve(power, -13.5, F + 13.9, Z, redMat);
  const steamFlow = flow(power, steamPath, 5, 1.0, PAL.white);
  // the turbine: the lower half of the casing, a few hoops of the upper half, and the bladed rotor inside
  put(power, box(14.5, 1.6, 6.0, PAL.concrete), -4.0, F + 0.8, Z);
  const half = (r, len, x, color, upper) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16, 1, true, upper ? 0 : Math.PI, Math.PI), partMaterial(color, { side: THREE.DoubleSide })); m.rotation.z = Math.PI / 2; return put(power, m, x, AX, Z); };
  half(1.9, 3.6, -9.0, PAL.teal, false); half(3.1, 7.0, -3.3, PAL.teal, false);
  for (const x of [-10.7, -7.3]) { half(2.05, 0.4, x, PAL.tealDark, false); half(2.05, 0.4, x, PAL.tealDark, true); }
  for (const x of [-6.7, -3.3, 0.1]) { half(3.25, 0.45, x, PAL.tealDark, false); half(3.25, 0.45, x, PAL.tealDark, true); }
  for (const s of [-1, 1]) { put(power, box(10.8, 0.5, 0.5, PAL.tealDark), -5.3, AX, Z + s * 3.2); put(power, box(1.0, AX - F - 1.6, 1.0, PAL.tealDark), -8.5, (AX + F + 1.6) / 2 - 0.0, Z + s * 3.0); put(power, box(1.0, AX - F - 1.6, 1.0, PAL.tealDark), -1.5, (AX + F + 1.6) / 2, Z + s * 3.0); }
  const rotor = new THREE.Group(); rotor.position.set(0, AX, Z); power.add(rotor);
  const sh0 = cyl(0.5, 0.5, 14.6, PAL.steelDark, {}, 10); sh0.rotation.z = Math.PI / 2; put(rotor, sh0, -4.6, 0, 0);
  const blades = [], hubs = [];
  [[-10.0, 1.15], [-9.0, 1.4], [-8.0, 1.65], [-6.0, 1.9], [-4.9, 2.25], [-3.8, 2.55], [-2.7, 2.8], [-1.6, 2.95], [-0.5, 2.95]].forEach(([x, r], n) => {
    hubs.push(new THREE.CylinderGeometry(r * 0.42, r * 0.42, 0.5, 10).rotateZ(Math.PI / 2).translate(x, 0, 0));
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU + n * 0.2; blades.push(new THREE.BoxGeometry(0.26, r * 0.5, 0.34).translate(0, r * 0.72, 0).rotateX(a).translate(x, 0, 0)); }
  });
  rotor.add(mesh(merge(blades), partMaterial(PAL.ice)), mesh(merge(hubs), partMaterial(PAL.steelDark)));
  // condenser under the turbine: used steam is cooled back to water (round tube ends on its side)
  put(power, box(6.4, 1.5, 0.5, PAL.steelDark), -3.3, F + 2.4, Z + 3.2);
  const dots = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) dots.push(bx(0.5, 0.5, 0.2, -5.8 + i, F + 2.1 + j * 0.65, Z + 3.5));
  power.add(mesh(merge(dots), partMaterial(PAL.coil)));
  // spinning coupling between turbine and generator
  const shaft = new THREE.Group(); shaft.position.set(1.9, AX, Z); power.add(shaft);
  const sh = cyl(0.9, 0.9, 0.7, PAL.steel, {}, 10); sh.rotation.z = Math.PI / 2; shaft.add(sh);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU; put(shaft, box(0.9, 0.5, 0.5, k % 2 ? PAL.hivis : PAL.charcoal), 0, Math.cos(a) * 0.95, Math.sin(a) * 0.95); }
  put(power, box(1.2, AX - F - 1.0, 1.6, PAL.steelDark), 3.0, (AX + F - 1.0) / 2 + 0.5, Z);       // bearing block
  // the generator: finned casing, end covers, a small exciter, and a terminal box with three bus bars
  put(power, box(7.4, 1.6, 5.0, PAL.concrete), 7.0, F + 0.8, Z);
  tank(power, 2.3, 5.6, 'x', PAL.gold, 7.0, AX, Z);
  for (const x of [4.9, 5.75, 6.6, 7.4, 8.25, 9.1]) tank(power, 2.45, 0.28, 'x', PAL.orange, x, AX, Z);
  for (const x of [4.0, 10.0]) tank(power, 2.5, 0.5, 'x', PAL.steelDark, x, AX, Z);
  const genBand = tank(power, 2.36, 0.5, 'x', PAL.yellow, 7.0, AX, Z, { emissive: 0.3 });
  tank(power, 1.0, 1.6, 'x', PAL.steelDark, 11.0, AX, Z);
  put(power, box(1.4, AX - F - 2.0, 1.4, PAL.steelDark), 11.0, (AX + F - 0.4) / 2, Z);
  put(power, box(3.0, 1.0, 2.2, PAL.steelDark), 7.0, AX + 2.7, Z);
  const wireMat = partMaterial(PAL.charcoal), busMat = partMaterial(PAL.orange);
  for (const dz of [-0.7, 0, 0.7]) pipe(power, [[7.6, AX + 3.2, Z + dz], [7.6, AX + 4.2, Z + dz], [15.2, AX + 4.2, Z + dz], [15.2, F + 6.6, Z + dz]], 0.3, PAL.orange, { mat: busMat });
  // transformer with cooling fins, an oil tank on top and three insulators
  put(power, box(5.2, 0.5, 5.0, PAL.concreteDark), 15.4, F + 0.25, Z);
  put(power, box(3.6, 4.4, 3.0, PAL.steelDark), 15.4, F + 2.7, Z);
  const fins = [];
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) fins.push(bx(0.25, 3.4, 0.8, 13.9 + k * 0.6, F + 2.6, Z + s * 1.9));
  power.add(mesh(merge(fins), partMaterial(PAL.steel)));
  tank(power, 0.6, 3.0, 'x', PAL.steel, 15.4, F + 5.6, Z - 1.6);
  for (const dz of [-0.9, 0, 0.9]) { for (let k = 0; k < 3; k++) put(power, cyl(0.36 - k * 0.05, 0.36 - k * 0.05, 0.45, k % 2 ? PAL.steel : PAL.cream, {}, 8), 16.4, F + 5.2 + k * 0.5, Z + dz); bar(power, [16.4, F + 6.4, Z + dz], [23.5, 4.0, Z + dz * 3.4], 0.16, PAL.charcoal, { mat: wireMat }); }
  // pylon
  const pylon = new THREE.Group(); pylon.position.set(23.5, F, Z); power.add(pylon);
  const pyG = [];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pyG.push(barGeo([sx * 2.4, 0, sz * 2.4], [sx * 0.5, 17.5, sz * 0.5], 0.32));
  for (const [y, w] of [[3.5, 1.95], [7, 1.6], [10.5, 1.22], [14, 0.85]]) for (const s of [-1, 1]) pyG.push(bx(w * 2, 0.22, 0.22, 0, y, s * w), bx(0.22, 0.22, w * 2, s * w, y, 0));
  for (const [y0, w0, y1, w1] of [[0, 2.4, 3.5, 1.95], [3.5, 1.95, 7, 1.6], [7, 1.6, 10.5, 1.22], [10.5, 1.22, 14, 0.85]]) for (const s of [-1, 1]) pyG.push(barGeo([-w0, y0, s * w0], [w1, y1, s * w1], 0.18), barGeo([s * w0, y0, -w0], [s * w1, y1, w1], 0.18));
  pyG.push(bx(0.4, 0.4, 8.4, 0, 14.6, 0), bx(0.4, 0.4, 5.2, 0, 17.6, 0));
  pylon.add(mesh(merge(pyG), partMaterial(PAL.steel)));
  for (const dz of [-3.06, 0, 3.06]) { put(pylon, box(0.34, 1.0, 0.34, PAL.cream), 0, 14.0, dz); bar(power, [23.5, 3.1, Z + dz], [70, 1.6, Z + dz], 0.16, PAL.charcoal, { mat: wireMat }); }
  const lamp = put(pylon, box(0.9, 0.9, 0.9, PAL.yellow, { emissive: 0.95 }), 0, 18.4, 0);
  const wireFlow = flow(power, [[7.6, AX + 4.2, Z], [15.2, AX + 4.2, Z], [16.4, F + 6.4, Z], [23.5, 4.0, Z], [52, 2.2, Z]], 6, 0.7, PAL.yellow);

  // ---------- workers, for scale ----------
  worker(g, 9, 19.5, 2.6); worker(g, 10.4, 20.2, -2.2, PAL.orange);
  worker(g, 13.5, 14.5, -1.2); worker(g, -23, 5.5, 0.4, PAL.orange);
  worker(g, 2.2, Z + 5.0, Math.PI); worker(g, -11.5, Z + 5.0, 2.8, PAL.orange);
  worker(g, -24, -7.5, 1.0); worker(g, 19, -9.2, -0.6);
  worker(g, -16, -3, 0.3, PAL.hivis, deckY); worker(g, 16.3, -3.0, -1.2, PAL.orange, deckY);
  worker(nbi, 20, Zb + 1, 0.4, PAL.hivis, 2.88);

  const mats = (grp) => { const s = new Set(); grp.traverse((o) => { if (o.material) s.add(o.material); }); return [...s]; };
  return {
    group: g, hall, nbi, beam, nbiLight, rf, tubes, racks, cold, frost, coldMat, coldFlow, fuel, fuelTanks, drum, fuelFlow,
    power, powerMats: mats(power), hotMat, hotFlow, boilerTubes, steamFlow, rotor, shaft, genBand, wireMat, wireFlow, lamp,
  };
}
