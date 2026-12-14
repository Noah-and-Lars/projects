// The place: a summer day at a made-up circuit's main straight.
//   - the floor (tarmac, kerbs, grass, the pit lane and its painted boxes) is one shader: see TRACK in materials.js
//   - the 3D things along it: barriers (tyre wall, steel rails, catch fence), a grandstand with a crowd,
//     the pit wall, the garages (one of them is our team's), the start-light gantry
// The car stays at the middle of the world and the world slides past it ("scroll").
// Everything is built once in track space and moved by -scroll.
import * as THREE from 'three';
import { PAL, G, skyMaterial, groundMaterial, partMaterial, TRACK } from './materials.js';
import { Kit, bx, blk, cy, barGeo, merge, rng, DEG } from './geo.js';
import { buildSpareWheel, buildBlanketWheel } from './people.js';

export const X0 = -200, X1 = 420;                 // the stretch of circuit that is built in 3D
export const GANTRY_X = 0;                        // the start-light gantry sits over the start line
export const GRID1 = { x: -9.6, z: -3 };          // where the car waits on the grid (first slot)
export const BOX = { x: 6, z: TRACK.pitBox };     // our pit box, in front of our garage

/** The five start lights. Each unit has two rows of red lamps. */
function buildGantry() {
  const g = new THREE.Group(); g.position.set(GANTRY_X, 0, 0);
  const k = new Kit();
  // two side towers and a truss beam over the track
  for (const s of [-1, 1]) {
    k.add(PAL.gantry, blk(-0.3, 0.3, 0, 7.6, s * 9.2 - 0.3, s * 9.2 + 0.3));
    k.add(PAL.concrete, blk(-0.6, 0.6, 0, 0.5, s * 9.2 - 0.6, s * 9.2 + 0.6));
  }
  k.add(PAL.gantry, blk(-0.35, 0.35, 6.8, 7.6, -9.5, 9.5));
  for (let i = -9; i < 9; i++) k.add(PAL.steelDark, barGeo([0, 6.8, i], [0, 7.6, i + 1], 0.08, 0.08));
  // the light panel: five units in a row over the middle
  k.add(PAL.ink, blk(-0.25, 0.25, 5.0, 6.8, -2.6, 2.6));
  k.build(g);
  const units = [];
  for (let i = 0; i < 5; i++) {
    const z = -2.0 + i * 1.0;
    const lamps = [];
    for (const y of [6.35, 5.75]) for (const dz of [-0.2, 0.2]) {
      const m = partMaterial(PAL.redOff, { emissive: 0 });
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 10).rotateZ(Math.PI / 2), m);
      lamp.position.set(-0.3, y, z + dz); g.add(lamp);
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.4), partMaterial(PAL.carbon)); hood.position.set(-0.42, y + 0.22, z + dz); g.add(hood);
      lamps.push(m);
    }
    units.push(lamps);
  }
  const on = new THREE.Color(PAL.red), off = new THREE.Color(PAL.redOff);
  /** n: how many units are lit (0..5) */
  const set = (n) => units.forEach((lamps, i) => lamps.forEach((m) => { const lit = i < n; m.uniforms.uColor.value.copy(lit ? on : off); m.uniforms.uEmissive.value = lit ? 0.95 : 0; }));
  set(0);
  return { group: g, set };
}

/** Tyre wall, steel rails and catch fence along the grass on the far side of the track. */
function buildBarriers(k, kf) {
  const z0 = TRACK.barrier;
  for (let x = X0; x < X1; x += 0.62) for (let r = 0; r < 2; r++) for (let h = 0; h < 3; h++) {
    k.add(PAL.tyreWall, cy(0.3, 0.3, 0.24, x + (r % 2) * 0.31, 0.12 + h * 0.25, z0 + 0.3 + r * 0.6, 'y', 8));
  }
  // the belt in front of the tyres: panels in two plain colours with dark joints
  for (let x = X0; x < X1; x += 4) {
    k.add(Math.floor(x / 4) % 2 ? PAL.bodyB : PAL.white, blk(x + 0.03, x + 3.97, 0.02, 0.9, z0 - 0.05, z0));
  }
  // steel rails on posts
  for (let x = X0; x < X1; x += 2) k.add(PAL.fence, blk(x, x + 0.1, 0, 1.0, z0 + 1.5, z0 + 1.6));
  for (const y of [0.45, 0.8]) k.add(PAL.armco, blk(X0, X1, y, y + 0.25, z0 + 1.42, z0 + 1.5));
  // catch fence: posts every 4 m, a dithered see-through mesh, the top leaning in
  for (let x = X0; x < X1; x += 4) { k.add(PAL.fence, blk(x, x + 0.12, 0, 4.2, z0 + 1.8, z0 + 1.9)); k.add(PAL.fence, barGeo([x + 0.06, 4.2, z0 + 1.85], [x + 0.06, 5.0, z0 + 1.2], 0.1)); }
  kf.add(PAL.fence, blk(X0, X1, 1.0, 4.2, z0 + 1.84, z0 + 1.86), { alpha: 0.32 }, 'mesh');
  for (const y of [1.0, 4.15]) k.add(PAL.fence, blk(X0, X1, y, y + 0.05, z0 + 1.82, z0 + 1.88));
}

/** A grandstand behind the far-side fence: concrete steps, blue and white seats, a crowd, a roof on columns. */
function buildGrandstand(k) {
  const r = rng(7);
  const z0 = 21, rows = 14, depth = 0.8, rise = 0.45, x0 = -90, x1 = 260;
  const crowd = [0xe9b08a, 0x9a6a48, 0xc98a6a, 0x5a3a28, 0xf4f1e6, 0xe8413c, 0x3d7dff, 0xffc21f, 0x4a2f8c, 0x52e07a, 0x2a2a30, 0xece6d6];
  k.add(PAL.concreteDark, blk(x0, x1, 0, 1.2, z0 - 0.6, z0));
  for (let i = 0; i < rows; i++) {
    const y = 1.2 + i * rise, z = z0 + i * depth;
    k.add(PAL.concrete, blk(x0, x1, 0, y, z, z + depth));
    // seat rows: blocks of colour so the stand reads as seats
    for (let x = x0; x < x1; x += 6) k.add(Math.floor((x - x0) / 6 + i * 0) % 3 === 0 ? PAL.seatB : PAL.seatA, blk(x + 0.05, x + 5.95, y, y + 0.22, z + 0.35, z + 0.7));
    // people: little blocks with a head, most seats taken
    for (let x = x0 + 0.3; x < x1; x += 0.55) {
      if (r() < 0.22) continue;
      const c = crowd[Math.floor(r() * crowd.length)], sk = crowd[Math.floor(r() * 4)], jx = (r() - 0.5) * 0.1;
      k.add(c, bx(0.36, 0.42, 0.26, x + jx, y + 0.42, z + 0.48));
      k.add(sk, bx(0.2, 0.2, 0.2, x + jx, y + 0.74, z + 0.46));
    }
  }
  const top = 1.2 + rows * rise, zb = z0 + rows * depth;
  k.add(PAL.concreteDark, blk(x0, x1, 0, top + 1.2, zb, zb + 0.5));
  for (let x = x0; x <= x1; x += 15) k.add(PAL.steelDark, blk(x, x + 0.3, top, top + 5, zb - 0.2, zb + 0.1));
  k.add(PAL.roof, blk(x0, x1, top + 4.9, top + 5.3, z0 - 2, zb + 0.4));
  k.add(PAL.steelDark, blk(x0, x1, top + 4.6, top + 4.9, z0 - 2.1, z0 - 1.7));
}

/** The pit wall between the track and the pit lane: a concrete wall with a fence on top, a team stand at our box. */
function buildPitWall(k, kf) {
  const z = TRACK.pitWall;
  k.add(PAL.wall, blk(X0, X1, 0, 1.1, z - 0.3, z + 0.3));
  for (let x = X0; x < X1; x += 8) k.add(PAL.bodyB, blk(x, x + 4, 0.25, 0.85, z + 0.3, z + 0.31));          // painted panels on the track side
  for (let x = X0; x < X1; x += 3) k.add(PAL.fence, blk(x, x + 0.08, 1.1, 3.4, z - 0.04, z + 0.04));
  kf.add(PAL.fence, blk(X0, X1, 1.1, 3.4, z - 0.01, z + 0.01), { alpha: 0.3 }, 'mesh');
  k.add(PAL.fence, blk(X0, X1, 3.35, 3.4, z - 0.05, z + 0.05));
  // our team's pit wall stand: a desk with screens under a small roof, on the pit-lane side
  const sx = BOX.x - 1;
  k.add(PAL.carbon, blk(sx - 3, sx + 3, 0, 1.2, z - 1.4, z - 0.3));
  k.add(PAL.bodyB, blk(sx - 3.1, sx + 3.1, 2.8, 3.0, z - 1.8, z + 0.0));
  for (const dx of [-3, 3]) k.add(PAL.steelDark, blk(sx + dx - 0.06, sx + dx + 0.06, 1.2, 2.8, z - 1.4, z - 1.3));
  for (let i = 0; i < 4; i++) { k.add(PAL.ink, blk(sx - 2.4 + i * 1.3, sx - 1.4 + i * 1.3, 1.5, 2.1, z - 0.6, z - 0.55)); k.add(PAL.glass, blk(sx - 2.3 + i * 1.3, sx - 1.5 + i * 1.3, 1.56, 2.04, z - 0.63, z - 0.6), { emissive: 0.4 }, 'screens'); }
}

/** The pit building: garages 6 m wide with open doors, a glass upper floor, roof. Our team's garage is at BOX.x. */
function buildGarages(k) {
  const z = TRACK.garage, x0 = -150, x1 = 300;
  for (let x = x0; x < x1; x += 6) {
    const ours = Math.abs(x + 3 - BOX.x) < 1;
    k.add(PAL.garage, blk(x, x + 0.6, 0, 4.2, z - 0.6, z));                                        // pillar
    k.add(ours ? PAL.bodyDark : PAL.garageIn, blk(x + 0.6, x + 6, 0, 4.2, z - 12, z - 11.6));          // back wall
    k.add(PAL.garageIn, blk(x + 0.6, x + 6, 4.2, 4.4, z - 12, z));                                     // ceiling
    k.add(PAL.concreteDark, blk(x + 0.6, x + 0.75, 0, 4.2, z - 12, z - 0.6));                          // side walls
    for (let i = 0; i < 3; i++) k.add(PAL.white, blk(x + 1.4 + i * 1.6, x + 2.2 + i * 1.6, 4.1, 4.2, z - 6, z - 2), { emissive: 0.8 }, 'ceilingLights');
    // tool cabinets along the back wall
    for (let i = 0; i < 4; i++) k.add(ours ? PAL.bodyB : PAL.steelDark, blk(x + 1 + i * 1.2, x + 2 + i * 1.2, 0, 1.0, z - 11.6, z - 11.0));
    for (let i = 0; i < 4; i++) k.add(PAL.alu, blk(x + 1.05 + i * 1.2, x + 1.95 + i * 1.2, 1.0, 1.05, z - 11.65, z - 10.95));
  }
  k.add(PAL.garage, blk(x0, x1, 4.2, 5.0, z - 12, z + 0.2));
  k.add(PAL.glass, blk(x0, x1, 5.0, 7.6, z - 12, z - 0.5));
  for (let x = x0; x < x1; x += 3) k.add(PAL.garage, blk(x, x + 0.2, 5.0, 7.6, z - 0.6, z - 0.4));
  k.add(PAL.roof, blk(x0, x1, 7.6, 8.2, z - 12.5, z + 1.2));
  k.add(PAL.bodyB, blk(BOX.x - 3, BOX.x + 3, 4.35, 4.95, z + 0.2, z + 0.3), null, 'teamBoard');       // a plain team-colour board over our door
}

/** Things in and around our garage: racks of spare wheels in blankets, the overhead gantry that holds the air hoses. */
function buildOurBox(group) {
  const z = TRACK.garage;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const w = buildBlanketWheel(); w.position.set(BOX.x - 2.2 + i * 1.0, 0.38 + j * 0.8, z - 10.6); group.add(w);
  }
  const k = new Kit();
  // the overhead boom over the box (hoses for the wheel guns hang from it), with the release lights
  k.add(PAL.gantry, blk(BOX.x - 3.6, BOX.x + 3.6, 4.6, 4.9, z + 0.3, z + 0.6));
  for (const dx of [-3.2, 3.2]) k.add(PAL.gantry, blk(BOX.x + dx - 0.1, BOX.x + dx + 0.1, 3.4, 4.6, z + 0.4, z + 3.2));
  k.add(PAL.gantry, blk(BOX.x - 3.4, BOX.x + 3.4, 3.4, 3.6, z + 3.0, z + 3.4));
  k.build(group);
  return group;
}

export function buildTrack() {
  const group = new THREE.Group();           // track space; moved by -scroll
  const skyMat = skyMaterial();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 24, 16), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -10;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), groundMaterial());
  const k = new Kit(), kf = new Kit();
  buildBarriers(k, kf); buildGrandstand(k); buildPitWall(k, kf); buildGarages(k);
  k.build(group); kf.build(group);
  buildOurBox(group);
  const gantry = buildGantry(); group.add(gantry.group);
  // the pit-lane release lights on the boom (red = wait, green = go)
  const rel = [partMaterial(PAL.redOff, { emissive: 0 }), partMaterial(0x1a3a22, { emissive: 0 })];
  rel.forEach((m, i) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.12), m); l.position.set(BOX.x - 0.2 + i * 0.4, 3.25, TRACK.garage + 3.45); group.add(l); });
  const releaseSet = (state) => { rel[0].uniforms.uColor.value.set(state === 'red' ? PAL.red : PAL.redOff); rel[0].uniforms.uEmissive.value = state === 'red' ? 0.95 : 0; rel[1].uniforms.uColor.value.set(state === 'green' ? PAL.green : 0x1a3a22); rel[1].uniforms.uEmissive.value = state === 'green' ? 0.95 : 0; };
  const root = new THREE.Group(); root.add(sky, ground, group);
  /** scroll: [x, y, z] metres of track that have slid past (the car sits at track point scroll) */
  function update(camera, scroll, { lights = 0, release = 'off', skid = 1 } = {}) {
    G.uScroll.value.set(scroll[0], scroll[1], scroll[2]);
    group.position.set(-scroll[0], -scroll[1], -scroll[2]);
    sky.position.copy(camera.position);
    ground.position.set(camera.position.x, -scroll[1], camera.position.z);
    ground.material.uniforms.uSkid.value = skid;
    gantry.set(lights);
    releaseSet(release);
  }
  return { group: root, update };
}
