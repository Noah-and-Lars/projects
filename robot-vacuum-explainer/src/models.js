// The robot vacuum, the room and the dirt, built from chunky simple shapes.
// Units are centimetres. The robot's own axes: +z forward, +x left, +y up.
import * as THREE from 'three';
import { PAL, partMaterial, surfaceMaterial, newId } from './materials.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { poseAt, PATH } from './timeline.js';

// ---------- small helpers ----------
function mesh(geo, color, opts = {}) {
  const m = new THREE.Mesh(geo, partMaterial(color, opts));
  if (opts.at) m.position.set(...opts.at);
  return m;
}
const box = (w, h, d, color, opts) => mesh(new THREE.BoxGeometry(w, h, d), color, opts);
/** Cylinder. axis: 'y' (default), 'x' or 'z'. */
function cyl(rTop, rBot, len, color, opts = {}) {
  const g = new THREE.CylinderGeometry(rTop, rBot, len, opts.seg ?? 24, 1, opts.open ?? false, opts.thetaStart ?? 0, opts.thetaLength ?? Math.PI * 2);
  if (opts.axis === 'x') g.rotateZ(Math.PI / 2);
  if (opts.axis === 'z') g.rotateX(Math.PI / 2);
  return mesh(g, color, opts);
}
function group(at, ...kids) {
  const g = new THREE.Group();
  if (at) g.position.set(...at);
  kids.forEach((k) => g.add(k));
  return g;
}
// deterministic random numbers, so every render is identical
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const ROBOT = {
  radius: 17,
  top: 8.4,
  roller: { z: 3, y: 2.0, half: 8 },
  side: { x: 12, z: 11.5, reach: 7.2 },
  wheel: { x: 12.4, z: -1.5, y: 3.6, r: 3.55 },
  turret: { z: 6, y: 9.75 },
  bin: { z0: -9, z1: 0, half: 7 },
  fan: { z: -13.2, y: 4.3 },
};

// ---------- the robot ----------
export function buildRobot() {
  const robot = new THREE.Group();
  const inner = new THREE.Group();
  const shell = new THREE.Group();
  robot.add(inner, shell);
  const parts = {};
  const anchors = {};
  const anchor = (name, x, y, z, parent = robot) => { const o = new THREE.Object3D(); o.position.set(x, y, z); parent.add(o); anchors[name] = o; };

  // --- shell: the cover you see from outside ---
  const big = (m) => { m.userData.xray = true; shell.add(m); };
  big(cyl(17, 17, 5.6, PAL.cream, { at: [0, 4.8, 0], seg: 40 }));
  big(cyl(15.9, 17, 0.8, PAL.cream, { at: [0, 8.0, 0], seg: 40 }));
  // bumper: a darker half-ring around the front
  big(cyl(17.55, 17.55, 3.6, PAL.blue, { at: [0, 4.6, 0], seg: 40, open: true, thetaStart: -Math.PI / 2, thetaLength: Math.PI, side: THREE.DoubleSide }));
  // exhaust slots at the back
  for (let i = -2; i <= 2; i++) {
    const a = Math.PI + i * 0.11;
    const s = box(1.1, 2.6, 0.5, PAL.slate, { at: [Math.sin(a) * 16.95, 4.8, Math.cos(a) * 16.95] });
    s.rotation.y = a; shell.add(s);
  }
  // start button and lid line on top
  shell.add(cyl(1.7, 1.7, 0.35, PAL.red, { at: [0, 8.5, -10.5] }));
  shell.add(cyl(2.3, 2.3, 0.15, PAL.slate, { at: [0, 8.42, -10.5] }));
  const lid = new THREE.Mesh(new THREE.RingGeometry(8.2, 8.7, 40), partMaterial(PAL.grey));
  lid.rotation.x = -Math.PI / 2; lid.position.set(0, 8.42, -5.2); shell.add(lid);
  // laser turret housing: base ring, three posts, cap
  const tz = ROBOT.turret.z;
  big(cyl(4.7, 4.9, 0.5, PAL.slate, { at: [0, 8.6, tz] }));
  for (let i = 0; i < 3; i++) {
    const a = Math.PI + i * (Math.PI * 2 / 3) + 0.5;
    shell.add(box(0.8, 1.9, 0.8, PAL.slate, { at: [Math.sin(a) * 4.1, 9.75, tz + Math.cos(a) * 4.1] }));
  }
  big(cyl(4.7, 4.7, 0.6, PAL.blue, { at: [0, 11.0, tz] }));

  // --- chassis plate (this is the underside you see from below) ---
  inner.add(cyl(16.4, 16.4, 0.6, PAL.slate, { at: [0, 1.8, 0], seg: 40 }));
  inner.add(box(18.4, 0.3, 5.6, PAL.slateLight, { at: [0, 1.42, ROBOT.roller.z] }));           // roller frame
  inner.add(box(9.5, 0.2, 6.0, 0x4a5580, { at: [-6.5, 1.45, 9.3] }));                          // battery door
  for (const [x, z] of [[0, 15.4], [9.6, 12.0], [-9.6, 12.0], [0, -15.6]]) inner.add(box(2.0, 0.2, 0.9, PAL.lightBlue, { at: [x, 1.44, z] })); // cliff sensors
  for (const x of [-3.2, 3.2]) inner.add(box(2.2, 0.2, 1.3, PAL.yellow, { at: [x, 1.44, -13.2] })); // charging contacts
  for (const [x, z] of [[-13, 6], [13, 4.6], [-9, -11], [9, -11], [0, 8]]) inner.add(cyl(0.45, 0.45, 0.2, PAL.grey, { at: [x, 1.45, z], seg: 8 }));

  // --- roller brush: a core with a spiral of fins ---
  const roller = group([0, ROBOT.roller.y, ROBOT.roller.z]);
  roller.add(cyl(1.05, 1.05, 16.2, PAL.teal, { axis: 'x', seg: 12 }));
  // four fins that twist half a turn along the roller, built from many thin slices
  const N = 40, slices = [[], []];
  for (let i = 0; i < N; i++) {
    for (let k = 0; k < 4; k++) {
      const g = new THREE.BoxGeometry(16 / N + 0.03, 0.95, 0.85);
      g.translate(0, 1.48, 0);
      g.rotateX((i / N) * Math.PI + k * Math.PI / 2);
      g.translate(-8 + (i + 0.5) * (16 / N), 0, 0);
      slices[k % 2].push(g);
    }
  }
  const finsA = mesh(mergeGeometries(slices[0]), PAL.blue), finsB = mesh(mergeGeometries(slices[1]), PAL.cream);
  roller.add(finsA, finsB);
  inner.add(roller); parts.roller = roller;
  parts.rollerFins = [finsA, finsB];
  // a see-through tube that stands in for the blurred fins at real speed
  parts.rollerBlur = cyl(1.95, 1.95, 16, PAL.blue, { axis: 'x', seg: 14, alpha: 0.5, at: [0, ROBOT.roller.y, ROBOT.roller.z] });
  inner.add(parts.rollerBlur);
  for (const x of [-8.5, 8.5]) inner.add(box(0.8, 2.6, 3.2, PAL.slateLight, { at: [x, 2.6, ROBOT.roller.z] })); // end caps

  // --- side brush: a hub with three arms ---
  const side = group([ROBOT.side.x, 0, ROBOT.side.z]);
  side.add(cyl(1.25, 1.25, 1.3, PAL.yellow, { at: [0, 0.95, 0], seg: 12 }));
  const armId = newId(), tipId = newId();
  for (let i = 0; i < 3; i++) {
    const arm = box(0.7, 0.4, 5.2, PAL.yellow, { id: armId, at: [0, 0.62, 3.4] });
    arm.rotation.x = 0.1;
    const tip = box(1.5, 0.4, 2.0, PAL.cream, { id: tipId, at: [0, 0.32, 6.2] });
    const h = group(null, arm, tip); h.rotation.y = i * Math.PI * 2 / 3;
    side.add(h);
  }
  inner.add(side); parts.sideBrush = side;
  parts.sideBlur = cyl(7.2, 7.2, 0.25, PAL.yellow, { alpha: 0.3, at: [ROBOT.side.x, 0.4, ROBOT.side.z] });
  inner.add(parts.sideBlur);
  inner.add(cyl(1.5, 1.5, 2.2, PAL.grey, { at: [ROBOT.side.x - 0.6, 3.2, ROBOT.side.z - 0.6], seg: 12 })); // its little motor

  // --- two drive wheels, each with its own motor ---
  parts.wheels = [];
  for (const sgn of [1, -1]) {
    const wd = ROBOT.wheel;
    const wheel = group([sgn * wd.x, wd.y, wd.z]);
    wheel.add(cyl(3.3, 3.3, 2.4, 0x23264a, { axis: 'x', seg: 20 }));
    wheel.add(cyl(1.9, 1.9, 2.7, PAL.cream, { axis: 'x', seg: 12 }));
    const treadId = newId();
    for (let i = 0; i < 10; i++) {
      const tr = box(2.5, 0.5, 0.9, PAL.slateLight, { id: treadId });
      const h = group(null, tr); tr.position.y = 3.3; h.rotation.x = i * Math.PI / 5;
      wheel.add(h);
    }
    wheel.add(box(2.9, 0.7, 2.6, PAL.red));                                  // spoke, so you can see it turn
    inner.add(wheel); parts.wheels.push(wheel);
    inner.add(box(2.2, 3.4, 6.6, PAL.blue, { at: [sgn * 9.9, 4.0, -3.4] }));                    // gearbox
    inner.add(cyl(1.45, 1.45, 4.2, PAL.grey, { axis: 'z', seg: 14, at: [sgn * 9.6, 4.3, -8.7] })); // motor
    inner.add(cyl(0.5, 0.5, 0.5, PAL.red, { axis: 'z', seg: 8, at: [sgn * 9.6, 4.3, -11.0] }));
    anchor(sgn > 0 ? 'wheelL' : 'wheelR', sgn * wd.x, wd.y + 2.2, wd.z);
    anchor(sgn > 0 ? 'motorL' : 'motorR', sgn * 9.6, 5.6, -8.7);
    anchor(sgn > 0 ? 'groundL' : 'groundR', sgn * (wd.x + 5.5), 0.2, wd.z);
  }
  // front caster wheel
  inner.add(cyl(1.15, 1.15, 1.3, PAL.cream, { axis: 'x', seg: 12, at: [0, 1.15, 13.2] }));
  inner.add(box(2.2, 1.0, 2.6, PAL.slateLight, { at: [0, 2.3, 13.2] }));

  // --- dust bin (open tray), dirt pile, filter and fan ---
  const b = ROBOT.bin, binCol = 0xc9d4f0;
  inner.add(box(14.4, 0.4, 9.2, binCol, { at: [0, 2.5, (b.z0 + b.z1) / 2] }));
  inner.add(box(0.5, 4.6, 9.2, binCol, { at: [-7.2, 4.8, (b.z0 + b.z1) / 2] }));
  inner.add(box(0.5, 4.6, 9.2, binCol, { at: [7.2, 4.8, (b.z0 + b.z1) / 2] }));
  inner.add(box(14.4, 1.6, 0.5, binCol, { at: [0, 3.3, b.z1] }));
  const pileGeo = new THREE.SphereGeometry(1, 12, 8);
  parts.pile = mesh(pileGeo, PAL.brown, { at: [0, 3.5, -5.6] });
  parts.pile.scale.set(5.6, 0.9, 3.2);
  inner.add(parts.pile);
  const pr = rng(5);
  for (let i = 0; i < 9; i++) {
    const c = box(1, 1, 1, [PAL.cream, PAL.yellow, PAL.lightBlue, PAL.pink][i % 4], { at: [(pr() - 0.5) * 9, 4.0 + pr() * 0.5, -5.6 + (pr() - 0.5) * 4.5] });
    c.scale.setScalar(0.6 + pr() * 0.5); c.rotation.set(pr() * 3, pr() * 3, pr() * 3);
    inner.add(c);
  }
  // filter: a row of pleats
  const pleatId = [newId(), newId()];
  for (let i = 0; i < 8; i++) inner.add(box(1.5, 4.6, 1.1, i % 2 ? PAL.cream : PAL.yellow, { id: pleatId[i % 2], at: [-5.25 + i * 1.5, 4.9, -9.85] }));
  inner.add(box(13.4, 0.5, 1.5, PAL.slateLight, { at: [0, 7.4, -9.85] }));
  // fan
  inner.add(cyl(3.5, 3.5, 0.4, PAL.slateLight, { at: [0, 2.6, ROBOT.fan.z], seg: 20 }));
  const fan = group([0, ROBOT.fan.y, ROBOT.fan.z]);
  fan.add(cyl(1.0, 1.0, 2.8, PAL.cream, { seg: 10 }));
  const bladeId = newId();
  for (let i = 0; i < 8; i++) {
    const bl = box(0.4, 2.3, 2.0, PAL.red, { id: bladeId });
    bl.position.z = 1.9; bl.rotation.y = 0.5;
    const h = group(null, bl); h.rotation.y = i * Math.PI / 4;
    fan.add(h);
  }
  inner.add(fan); parts.fan = fan;
  parts.fanBlur = cyl(3.0, 3.0, 2.2, PAL.red, { alpha: 0.35, at: [0, ROBOT.fan.y, ROBOT.fan.z], seg: 16 });
  inner.add(parts.fanBlur);

  // --- battery and circuit board ---
  inner.add(box(9.2, 3.0, 5.6, PAL.yellow, { at: [-6.4, 4.0, 9.4] }));
  inner.add(box(1.5, 3.1, 5.7, PAL.navy, { at: [-9.2, 4.0, 9.4] }));
  inner.add(box(2.2, 0.15, 0.6, PAL.navy, { at: [-5.2, 5.55, 9.4] }));
  inner.add(box(0.6, 0.15, 2.2, PAL.navy, { at: [-5.2, 5.55, 9.4] }));
  inner.add(box(8.0, 0.35, 5.6, PAL.blue, { at: [5.4, 5.7, 9.0] }));
  inner.add(box(2.2, 0.6, 2.2, PAL.outline, { at: [4.4, 6.1, 9.6] }));
  inner.add(box(1.4, 0.5, 2.4, PAL.cream, { at: [7.6, 6.1, 8.2] }));
  parts.led = box(0.8, 0.5, 0.8, PAL.pink, { emissive: 0.9, at: [2.4, 6.1, 7.2] });
  inner.add(parts.led);

  // --- spinning laser head inside the turret ---
  inner.add(cyl(1.1, 1.1, 2.4, PAL.grey, { at: [0, 7.4, tz], seg: 10 }));
  const laser = group([0, ROBOT.turret.y, tz]);
  laser.add(cyl(3.3, 3.3, 1.5, 0x2a3158, { seg: 18 }));
  laser.add(box(1.3, 0.9, 0.6, PAL.red, { emissive: 0.8, at: [-0.9, 0, 3.15] }));
  laser.add(box(1.3, 0.9, 0.6, PAL.cream, { at: [0.9, 0, 3.15] }));
  inner.add(laser); parts.laser = laser;

  // named points for labels
  anchor('sideBrush', ROBOT.side.x, 0.9, ROBOT.side.z);
  anchor('roller', 3.5, 1.6, ROBOT.roller.z);
  anchor('rollerTop', -3, 4.0, ROBOT.roller.z);
  anchor('bin', 5, 4.6, -4.5);
  anchor('binR', -5, 4.6, -4.5);
  anchor('filter', -5, 7.5, -9.85);
  anchor('fan', 0, 5.8, ROBOT.fan.z);
  anchor('laser', 0, 11.3, tz);
  anchor('battery', -6.4, 5.6, 9.4);
  anchor('centre', 0, 4, 0);

  return { robot, inner, shell, parts, anchors };
}

// ---------- the room ----------
/** Things the laser can hit, as boxes seen from above: [x0, z0, x1, z1] */
export const OBSTACLES = [];

export function buildRoom() {
  const room = new THREE.Group();
  const aboveOnly = new THREE.Group();   // hidden when the camera goes under the floor
  room.add(aboveOnly);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), surfaceMaterial(0));
  floor.rotation.x = -Math.PI / 2; floor.position.set(100, 0, 100);
  room.add(floor);
  const floorId = floor.material.uniforms.uId.value;

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), surfaceMaterial(2));
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set(100, 170, 100);
  room.add(ceiling);

  // clean stripe: a ribbon along the path that grows as the robot drives
  const D0 = Math.floor(PATH.D_START) - 140, D1 = Math.ceil(PATH.D_END) + 10;
  const verts = [], norms = [];
  for (let d = D0; d <= D1; d++) {
    const p = poseAt(d);
    const lx = Math.cos(p.heading), lz = -Math.sin(p.heading);    // the robot's "left"
    verts.push(p.x + lx * 17.5, 0, p.z + lz * 17.5, p.x - lx * 15.5, 0, p.z - lz * 15.5);
    norms.push(0, 1, 0, 0, 1, 0);
  }
  const idx = [];
  for (let i = 0; i < D1 - D0; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  sg.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
  sg.setIndex(idx);
  const stripe = new THREE.Mesh(sg, surfaceMaterial(0, { clean: 1, offset: true, id: floorId, side: THREE.DoubleSide }));
  stripe.frustumCulled = false;
  aboveOnly.add(stripe);
  const setCleanUpTo = (d) => sg.setDrawRange(0, Math.max(0, Math.min(D1 - D0, Math.floor(d - D0))) * 6);

  // walls
  const wallMat = () => surfaceMaterial(1);
  const addWall = (x0, z0, x1, z1) => {
    const w = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 110, z1 - z0), wallMat());
    w.position.set((x0 + x1) / 2, 55, (z0 + z1) / 2);
    aboveOnly.add(w); OBSTACLES.push([x0, z0, x1, z1]);
  };
  addWall(-34, -700, -26, 700);     // the wall the robot cleans along (on its right)
  addWall(-34, 292, 700, 300);      // the wall ahead
  // furniture near where the robot ends up, so the laser has things to find
  const leg = (x, z) => { aboveOnly.add(box(4, 60, 4, PAL.cream, { at: [x, 30, z] })); OBSTACLES.push([x - 2, z - 2, x + 2, z + 2]); };
  leg(70, 196); leg(104, 214); leg(52, 228 + 44); leg(86, 290 - 44);
  aboveOnly.add(box(30, 26, 30, PAL.teal, { at: [-8, 13, 274] })); OBSTACLES.push([-23, 259, 7, 289]);   // a box
  aboveOnly.add(box(44, 34, 20, PAL.maroon, { at: [118, 17, 150] })); OBSTACLES.push([96, 140, 140, 160]); // a footstool

  return { room, aboveOnly, stripe, setCleanUpTo };
}

// ---------- dirt ----------
const CRUMB_COLOURS = [PAL.cream, PAL.yellow, PAL.brown, PAL.lightBlue, PAL.pink, PAL.cream];

export function buildCrumbs() {
  const r = rng(77);
  const dyn = [];      // crumbs in the robot's way: these get flicked and eaten
  for (let q = PATH.D_START - 150; q < PATH.D_END + 60; q += 1.6) {
    const l = -15 + r() * 33.5;                       // -15 .. 18.5 (side-brush side reaches further)
    dyn.push({ q: q + r(), l, l1: 1.5 + r() * 5.5, size: 0.55 + r() * 0.6, col: Math.floor(r() * CRUMB_COLOURS.length), rot: r() * 6.28, land: r(), hop: 0.8 + r() * 1.4 });
  }
  const stat = [];     // dirt on the rest of the floor: never moves
  const samples = [];
  for (let d = PATH.D_START - 160; d < PATH.D_END + 80; d += 2) samples.push(poseAt(d));
  let guard = 0;
  while (stat.length < 380 && guard++ < 20000) {
    const x = -24 + r() * 190, z = -230 + r() * 520;
    let near = false;
    for (const p of samples) { const dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz < 20.5 * 20.5) { near = true; break; } }
    if (near) continue;
    let hit = false;
    for (const [x0, z0, x1, z1] of OBSTACLES) if (x > x0 - 1 && x < x1 + 1 && z > z0 - 1 && z < z1 + 1) hit = true;
    if (hit) continue;
    stat.push({ x, z, size: 0.55 + r() * 0.6, col: Math.floor(r() * CRUMB_COLOURS.length), rot: r() * 6.28 });
  }
  const total = dyn.length + stat.length;
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), partMaterial(0xffffff), total);
  im.frustumCulled = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  stat.forEach((k, i) => {
    q.setFromAxisAngle(up, k.rot); s.setScalar(k.size); p.set(k.x, k.size * 0.5, k.z);
    im.setMatrixAt(dyn.length + i, m.compose(p, q, s));
    im.setColorAt(dyn.length + i, c.set(CRUMB_COLOURS[k.col]));
  });
  dyn.forEach((k, i) => im.setColorAt(i, c.set(CRUMB_COLOURS[k.col])));
  im.instanceColor.needsUpdate = true;

  const smooth = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
  /** Move every crumb to where it should be once the robot has driven D cm. */
  function update(D, robotObj) {
    const pose = poseAt(D);
    for (let i = 0; i < dyn.length; i++) {
      const k = dyn[i];
      let l = k.l, qq = k.q, y = k.size * 0.5, sc = k.size, local = null;
      if (k.l > 8.2) {                                    // needs the side brush
        const u = smooth((D + 11.5 - k.q + 4) / 4.5);
        l = k.l + (k.l1 - k.l) * u; qq = k.q + 2.5 * u; y += Math.sin(Math.PI * u) * k.hop;
      } else if (k.l < -8.2) {                            // out of reach on the other side: nudged in by the body's airflow
        const u = smooth((D + 6 - k.q) / 3);
        l = k.l + (-7.5 - k.l) * u;
      }
      const e = D + 3 - qq;                               // how far past the roller's front line
      if (e >= 10) { sc = 0; }
      else if (e >= 0) {
        // carried round the back of the roller, then thrown into the bin
        let lz, ly;
        if (e < 3) { const a = (e / 3) * Math.PI * 0.5; lz = 3 - 2.1 * Math.sin(a); ly = 2.0 - 2.05 * Math.cos(a) + 0.4; }
        else { const u = (e - 3) / 7; lz = 0.9 + (-3.5 - k.land * 3.5 - 0.9) * u; ly = 2.4 + (3.9 - 2.4) * u + 3.0 * 4 * u * (1 - u); sc *= 1 - 0.35 * u; }
        local = [l * (1 - 0.25 * Math.min(1, e / 6)), ly, lz];
      }
      if (local) { p.set(...local); robotObj.localToWorld(p); q.setFromAxisAngle(up, k.rot + e); }
      else {
        const ps = poseAt(qq);
        p.set(ps.x + Math.cos(ps.heading) * l, y, ps.z - Math.sin(ps.heading) * l);
        q.setFromAxisAngle(up, k.rot);
      }
      s.setScalar(Math.max(sc, 0.0001));
      im.setMatrixAt(i, m.compose(p, q, s));
    }
    im.instanceMatrix.needsUpdate = true;
    return pose;
  }
  return { mesh: im, update };
}

// ---------- air arrows (chapter 2) ----------
export function buildAir() {
  const pathPts = [[0, 2.6, 4.5], [0, 4.6, 1.2], [0, 5.6, -3.5], [0, 5.4, -8.2], [0, 5.0, -11.2], [0, 4.6, -15.5], [0, 4.6, -24]].map((a) => new THREE.Vector3(...a));
  const curve = new THREE.CatmullRomCurve3(pathPts, false, 'catmullrom', 0.3);
  const n = 8;
  const geo = new THREE.ConeGeometry(1.15, 2.6, 4); geo.rotateX(Math.PI / 2);
  const mat = partMaterial(PAL.cyan, { emissive: 1.0, alpha: 1 });
  const im = new THREE.InstancedMesh(geo, mat, n);
  im.frustumCulled = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), tan = new THREE.Vector3(), fwd = new THREE.Vector3(0, 0, 1);
  function update(time, amount) {
    im.visible = amount > 0.01;
    mat.uniforms.uAlpha.value = amount >= 0.99 ? 1 : amount;
    for (let i = 0; i < n; i++) {
      const u = ((i / n + time * 0.5) % 1 + 1) % 1;
      curve.getPoint(u, p); curve.getTangent(u, tan);
      q.setFromUnitVectors(fwd, tan.normalize());
      const fade = Math.min(1, u * 8) * Math.min(1, (1 - u) * 6);
      s.setScalar(Math.max(0.001, fade));
      im.setMatrixAt(i, m.compose(p, q, s));
    }
    im.instanceMatrix.needsUpdate = true;
  }
  return { mesh: im, update };
}

// ---------- laser beam and map dots (chapter 4) ----------
export function castRay(ox, oz, dx, dz, maxLen = 400) {
  let best = maxLen;
  for (const [x0, z0, x1, z1] of OBSTACLES) {
    let t0 = 0, t1 = best, ok = true;
    for (const [o, d, a, b] of [[ox, dx, x0, x1], [oz, dz, z0, z1]]) {
      if (Math.abs(d) < 1e-9) { if (o < a || o > b) ok = false; continue; }
      let ta = (a - o) / d, tb = (b - o) / d; if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    }
    if (ok && t0 <= t1 && t0 > 0.5) best = Math.min(best, t0);
  }
  return best;
}

export function buildLaserFx(maxDots = 150) {
  const beam = box(1.3, 1.3, 1, PAL.red, { emissive: 1 });
  beam.frustumCulled = false;
  const dots = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 1.7, 1.7), partMaterial(PAL.yellow, { emissive: 1 }), maxDots);
  dots.frustumCulled = false;
  const g = group(null, beam, dots);
  return { group: g, beam, dots, maxDots };
}
