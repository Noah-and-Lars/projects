// The hard drive, opened up. Sizes in MILLIMETRES (the whole scene is in mm).
// A generic 3.5-inch desktop drive: 147 long (x), 26 tall (y), 102 wide (z).
// Its bottom is at y = 0, its centre at x = z = 0. The connector end is +x.
//
// Moving parts:   platters (the disk stack, turns about y)    actuator (arms + coil, turns about the pivot)
// See-through groups (`parts`):   lid (the steel cover)   magTop (the top magnet plate over the coil)   base (the cast body)
import * as THREE from 'three';
import { PAL, partMaterial, platterMaterial, newId } from './materials.js';
import { TAU, Kit, bx, blk, cy, barGeo, ringGeo, pipeGeo, ball } from './geo.js';

export const HD = {
  L: 147, Hh: 26, Wd: 102,
  floor: 3,                          // top of the floor of the casting
  disk: { x: -22, z: 0, r: 47.5, hole: 12.5, t: 1.3 },
  stack: [7.5, 12.5, 17.5],          // the bottom of each platter (3 platters, 6 heads)
  pivot: { x: 38, z: -26 },
  armLen: 56,                        // pivot to the head
};
const { disk, pivot } = HD;
const PIV_TO_DISK = Math.hypot(pivot.x - disk.x, pivot.z - disk.z);
const BASE_ANGLE = Math.atan2(disk.z - pivot.z, disk.x - pivot.x);   // direction from the pivot to the disk's centre

/** Arm angle (relative to the pivot->centre line) that puts the head at radius r on the disk. */
export function armAngleFor(r) {
  const a = HD.armLen, d = PIV_TO_DISK;
  const c = (a * a + d * d - r * r) / (2 * a * d);
  return Math.acos(Math.max(-1, Math.min(1, c)));
}
export const R_IN = 18, R_OUT = 45.5, R_PARK = 52;

// the outline of the casting's inner wall, a rounded shape hugging the disk
export function buildDrive() {
  const root = new THREE.Group();
  const shell = new THREE.Group(); root.add(shell);
  const parts = {};
  const part = (name, parent = root) => { const g = new THREE.Group(); parent.add(g); parts[name] = g; return g; };
  const M = {};
  const two = { side: THREE.DoubleSide };
  const { L, Hh, Wd, floor } = HD;
  const x0 = -L / 2, x1 = L / 2, z0 = -Wd / 2, z1 = Wd / 2;

  // ---- the cast aluminium base ----
  {
    const k = new Kit(), g = part('base');
    k.add(PAL.alu, blk(x0, x1, 0, floor, z0, z1));
    // the walls: four sides, 3 mm thick, with a step where the lid sits
    k.add(PAL.alu, blk(x0, x1, floor, Hh - 1, z0, z0 + 3));
    k.add(PAL.alu, blk(x0, x1, floor, Hh - 1, z1 - 3, z1));
    k.add(PAL.alu, blk(x0, x0 + 3, floor, Hh - 1, z0, z1));
    k.add(PAL.alu, blk(x1 - 3, x1, floor, Hh - 1, z0, z1));
    // the curved shroud round the disk (a ring segment) and solid fill in the corners it leaves
    const shroud = new THREE.CylinderGeometry(disk.r + 2.5, disk.r + 2.5, Hh - 1 - floor, 40, 1, true, Math.PI * 0.62, Math.PI * 1.0).translate(disk.x, (Hh - 1 + floor) / 2, disk.z);
    k.add(PAL.aluDark, shroud, two, 'shroud');
    // the floor has a raised bed under the actuator and a sunken well round the motor
    k.add(PAL.aluDark, blk(18, x1 - 3, floor, floor + 1.2, z0 + 3, 2));
    k.add(PAL.aluDeep, cy(disk.hole + 4, disk.hole + 4, 0.6, disk.x, floor + 0.3, disk.z, 'y', 24));
    // screw bosses for the lid round the edge
    for (const [x, z] of [[x0 + 5, z0 + 5], [x0 + 5, z1 - 5], [x1 - 5, z0 + 5], [x1 - 5, z1 - 5], [10, z1 - 5], [10, z0 + 5]]) {
      k.add(PAL.aluDark, cy(3.2, 3.2, Hh - 1 - floor, x, (Hh - 1 + floor) / 2, z, 'y', 10));
      k.add(PAL.screw, cy(1.4, 1.4, 0.4, x, Hh - 0.8, z, 'y', 8));
    }
    // the side screw holes and the breather hole
    for (const x of [-50, 0, 50]) for (const z of [z0 - 0.15, z1 + 0.15]) k.add(PAL.aluDeep, cy(1.8, 1.8, 0.4, x, 6.5, z, 'z', 10));
    // the recirculation filter: a white pad in a slot by the disk
    k.add(PAL.aluDark, blk(x0 + 8, x0 + 10, floor, 20, z1 - 26, z1 - 8));
    k.add(PAL.filter, blk(x0 + 10, x0 + 11.5, floor + 2, 19, z1 - 25, z1 - 9), null, 'filter');
    M.base = k.build(g);
  }

  // ---- the spindle motor and the platters ----
  const platters = new THREE.Group(); platters.position.set(disk.x, 0, disk.z); root.add(platters);
  const centre = new THREE.Vector3();
  M.platters = [];
  {
    // fixed part: the motor's stator ring sunk in the floor (only its rim shows)
    const k = new Kit();
    k.add(PAL.aluDeep, ringGeo(disk.hole + 1, disk.hole + 3.5, 1.5, 0, floor + 0.6, 0, 'y', 24), two, 'stator');
    const sg = new THREE.Group(); sg.position.set(disk.x, 0, disk.z); root.add(sg); k.build(sg);

    const r = new Kit();
    // the hub: a short drum the platters stack on, with spacer rings between them
    r.add(PAL.hub, cy(disk.hole, disk.hole, HD.stack[2] + disk.t + 1.2 - (floor + 1.4), 0, (floor + 1.4 + HD.stack[2] + disk.t + 1.2) / 2, 0, 'y', 24));
    r.add(PAL.aluDark, cy(disk.hole + 2.5, disk.hole + 2.5, 1.5, 0, HD.stack[0] - 0.75, 0, 'y', 24));
    for (let i = 0; i < 2; i++) r.add(PAL.aluDark, cy(disk.hole + 2.2, disk.hole + 2.2, 3.6, 0, HD.stack[i] + disk.t + 1.85, 0, 'y', 24));
    // the clamp on top: a six-sided spring plate with six screws, so you can see it turn
    const top = HD.stack[2] + disk.t;
    r.add(PAL.hub, cy(disk.hole + 3.5, disk.hole + 3.5, 1.1, 0, top + 0.6, 0, 'y', 6));
    r.add(PAL.aluDark, cy(4, 4, 1.4, 0, top + 1.4, 0, 'y', 12));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.5;
      r.add(PAL.screw, cy(1.5, 1.5, 0.8, Math.cos(a) * 10, top + 1.4, Math.sin(a) * 10, 'y', 8));
      r.add(PAL.ink, bx(1.6, 0.2, 0.5, Math.cos(a) * 10, top + 1.85, Math.sin(a) * 10, [0, -a, 0]));
    }
    // one bright dab of paint on the clamp: makers balance the disk stack with marks like this
    r.add(PAL.red, cy(1, 1, 0.3, 0, top + 1.3, 14.5, 'y', 8), { emissive: 0 }, 'dab');
    r.build(platters);
    // the platters themselves: each its own material so outlines show between them
    for (const y of HD.stack) {
      const m = platterMaterial(PAL.platter, centre, disk.hole, disk.r);
      M.platters.push(m);
      const geo = ringGeo(disk.hole, disk.r, disk.t, 0, y, 0, 'y', 64);
      const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; platters.add(mesh);
      // dark edge band
      const edge = new THREE.Mesh(new THREE.CylinderGeometry(disk.r + 0.05, disk.r + 0.05, disk.t * 0.6, 64, 1, true).translate(0, y + disk.t / 2, 0), partMaterial(PAL.platterDark, two));
      platters.add(edge);
    }
  }

  // ---- the actuator: arms, heads, the coil, turning about the pivot ----
  const actuator = new THREE.Group(); actuator.position.set(pivot.x, 0, pivot.z); root.add(actuator);
  const swing = new THREE.Group(); actuator.add(swing);     // swing.rotation.y turns the arms
  const heads = [];
  {
    const k = new Kit();
    // the pivot bearing cartridge and the comb-shaped E-block
    k.add(PAL.hub, cy(4.5, 4.5, Hh - 3 - floor, 0, (Hh - 3 + floor) / 2, 0, 'y', 16));
    k.add(PAL.screw, cy(2, 2, 0.6, 0, Hh - 2.7, 0, 'y', 10));
    const armYs = [HD.stack[0] - 2.1, HD.stack[1] - 2.1, HD.stack[2] - 2.1, HD.stack[2] + disk.t + 1.3];
    k.add(PAL.armDark, blk(-6.5, 6.5, armYs[0] - 0.4, armYs[3] + 1.2, -7, 7));
    // arms point along +x in the swing group, which is aimed at the disk
    for (const y of armYs) {
      // a tapered flat arm with lightening holes (drawn as dark windows)
      const shape = new THREE.Shape();
      shape.moveTo(4, -7); shape.lineTo(34, -3.4); shape.lineTo(38, -2.6); shape.lineTo(38, 2.6); shape.lineTo(34, 3.4); shape.lineTo(4, 7); shape.lineTo(4, -7);
      const hole = new THREE.Path(); hole.moveTo(12, -3.5); hole.lineTo(26, -1.6); hole.lineTo(26, 1.6); hole.lineTo(12, 3.5); hole.lineTo(12, -3.5);
      shape.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(shape, { depth: 1.0, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y + 1.0, 0);
      k.add(PAL.arm, g);
    }
    // suspensions (thin springy steel strips) and the sliders at their tips; one above and one below each platter
    const tipX = HD.armLen;
    const sus = (yArm, yHead) => {
      k.add(PAL.lid, barGeo([37, yArm + 0.5, 0], [tipX, yHead, 0], 2.4, 0.25), null, 'sus');
      k.add(PAL.lid, barGeo([37, yArm + 0.5, -1.6], [tipX - 3, yHead, -0.4], 0.5, 0.3), null, 'sus');
      k.add(PAL.lid, barGeo([37, yArm + 0.5, 1.6], [tipX - 3, yHead, 0.4], 0.5, 0.3), null, 'sus');
      // a hair-thin wire runs down each arm to the head
      k.add(PAL.flex, barGeo([8, yArm + 1.05, 2.2], [tipX - 2, (yArm + yHead) / 2 + 0.3, 0.9], 0.5, 0.2), null, 'wire');
    };
    HD.stack.forEach((y, i) => {
      const below = y - 0.35, above = y + disk.t + 0.35;
      sus(armYs[i], below - 0.3); sus(armYs[i + 1], above + 0.3);
      heads.push([tipX, below - 0.35, 0], [tipX, above + 0.35, 0]);
    });
    for (const h of heads) k.add(PAL.slider, bx(2.0, 0.5, 1.6, h[0], h[1], h[2]), null, 'slider');
    // the coil behind the pivot: a flat copper loop on a plastic yoke
    const coilShape = new THREE.Shape();
    coilShape.moveTo(-6, -6); coilShape.lineTo(-18, -11); coilShape.lineTo(-21, -8.5); coilShape.lineTo(-21, 8.5); coilShape.lineTo(-18, 11); coilShape.lineTo(-6, 6); coilShape.lineTo(-6, -6);
    const win = new THREE.Path(); win.moveTo(-10, -3.5); win.lineTo(-17, -6.5); win.lineTo(-17, 6.5); win.lineTo(-10, 3.5); win.lineTo(-10, -3.5);
    coilShape.holes.push(win);
    const cY = HD.stack[1] + 2;
    k.add(PAL.coil, new THREE.ExtrudeGeometry(coilShape, { depth: 3.2, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, cY + 1.6, 0), null, 'coil');
    // windings drawn as darker stripes on top
    for (let i = 0; i < 4; i++) for (const sg of [-1, 1]) k.add(PAL.coilDark, barGeo([-6.5 - i * 0.6, cY + 1.65, sg * (6.3 - i * 0.6)], [-18.5 + i * 0.3, cY + 1.65, sg * (10.6 - i * 0.9)], 0.3, 0.1), null, 'wind');
    k.add(PAL.ramp, blk(-8, -5, cY - 1.8, cY + 1.4, -4, 4));                 // the yoke that holds the coil
    // a little latch tab
    k.add(PAL.ramp, blk(-22, -20.5, cY - 1, cY + 1, -3, 3));
    M.act = k.build(swing);
  }

  // ---- the voice coil magnet: two dark plates, one under and one over the coil ----
  {
    const shape = new THREE.Shape();
    const a0 = BASE_ANGLE + Math.PI - 0.62, a1 = BASE_ANGLE + Math.PI + 0.62;
    // in world terms, round the pivot on the far side from the disk
    const pts = [];
    for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * i / 10; pts.push([Math.cos(a) * 25, Math.sin(a) * 25]); }
    for (let i = 10; i >= 0; i--) { const a = a0 + (a1 - a0) * i / 10; pts.push([Math.cos(a) * 8, Math.sin(a) * 8]); }
    shape.moveTo(pts[0][0], -pts[0][1]); for (const p of pts.slice(1)) shape.lineTo(p[0], -p[1]);
    const plate = (y, t) => new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(pivot.x, y, pivot.z);
    const cY = HD.stack[1] + 2;
    const lo = new Kit(); lo.add(PAL.aluDark, plate(floor + 1.2, cY - 4 - floor - 1.2), two); lo.add(PAL.magnet, plate(cY - 4, 1.8), two); lo.build(root);
    const hi = new Kit(); hi.add(PAL.magnet, plate(cY + 2.2, 1.6), two); hi.add(PAL.hub, plate(cY + 3.8, 1.6), two);
    // standoffs holding the top plate
    for (const s of [-0.75, 0.75]) { const a = BASE_ANGLE + Math.PI + s; hi.add(PAL.aluDark, cy(1.6, 1.6, cY + 3.8 - floor, pivot.x + Math.cos(a) * 22, (cY + 3.8 + floor) / 2, pivot.z + Math.sin(a) * 22, 'y', 8)); }
    hi.add(PAL.screw, cy(1.4, 1.4, 0.5, pivot.x + Math.cos(BASE_ANGLE + Math.PI) * 16, cY + 5.6, pivot.z + Math.sin(BASE_ANGLE + Math.PI) * 16, 'y', 8));
    hi.build(part('magTop'));
    // a stop pin so the arm can't swing too far
    const sp = new Kit(); sp.add(PAL.ramp, cy(1.3, 1.3, 8, pivot.x + 14, floor + 4, pivot.z - 18, 'y', 8)); sp.build(root);
  }

  // ---- the parking ramp at the disk's edge ----
  {
    const k = new Kit();
    const angPark = BASE_ANGLE - armAngleFor(R_PARK);
    const hx = pivot.x + Math.cos(angPark) * HD.armLen, hz = pivot.z + Math.sin(angPark) * HD.armLen;   // where a parked head sits
    const out = Math.atan2(hz - disk.z, hx - disk.x);
    const rx = disk.x + Math.cos(out) * 51, rz = disk.z + Math.sin(out) * 51;
    const rot = [0, -out, 0];
    k.add(PAL.ramp, bx(9, HD.stack[2] + disk.t + 3 - floor, 8, rx + Math.cos(out) * 1.5, (HD.stack[2] + disk.t + 3 + floor) / 2, rz + Math.sin(out) * 1.5, rot));
    // the ramp's fingers reach over each platter's rim, with the sloped lips the heads ride up
    for (const y of HD.stack) {
      k.add(PAL.ramp, bx(7, 0.8, 4, rx - Math.cos(out) * 4, y - 1.2, rz - Math.sin(out) * 4, rot));
      k.add(PAL.ramp, bx(7, 0.8, 4, rx - Math.cos(out) * 4, y + disk.t + 1.2, rz - Math.sin(out) * 4, rot));
    }
    k.build(root);
    HD.rampAt = [rx, HD.stack[2] + 4, rz];
  }

  // ---- the flexible cable from the arms to the connector bracket ----
  {
    const k = new Kit();
    const fy = HD.stack[1] + 1;
    const pts = [[pivot.x + 5, fy, pivot.z + 6], [pivot.x + 14, fy, pivot.z + 14], [pivot.x + 14, fy, pivot.z + 24], [pivot.x + 22, fy, pivot.z + 30]];
    for (let i = 0; i < pts.length - 1; i++) k.add(PAL.flex, barGeo(pts[i], pts[i + 1], 0.35, 9), null, 'flex');
    // the bracket on the floor, with a little preamp chip on it
    k.add(PAL.flexDark, blk(pivot.x + 18, pivot.x + 28, floor, fy + 5, pivot.z + 28, pivot.z + 38));
    k.add(PAL.chip, blk(pivot.x + 11, pivot.x + 15, fy + 0.4, fy + 1.2, pivot.z + 16, pivot.z + 20));
    k.build(root);
  }

  // ---- the circuit board underneath, and the connectors on the end ----
  const pcb = part('pcb');
  {
    const k = new Kit();
    const yb = -1.6;           // the board hangs under the base
    k.add(PAL.pcb, blk(-10, x1 - 1, yb, yb + 1.6, z0 + 6, z1 - 6));
    k.add(PAL.chip, blk(18, 34, yb - 1.4, yb, -14, 2));                       // the controller
    k.add(PAL.chip, blk(38, 48, yb - 1.2, yb, 10, 22));                       // the cache memory
    k.add(PAL.chip, blk(-2, 10, yb - 1.4, yb, 14, 26));                       // the motor driver
    k.add(PAL.chip, blk(50, 56, yb - 1.0, yb, -26, -20));                     // a small flash chip
    for (let i = 0; i < 8; i++) k.add(PAL.pin, blk(18 + i * 2, 18.8 + i * 2, yb - 0.3, yb, -15, -14));
    for (let i = 0; i < 8; i++) k.add(PAL.pin, blk(18 + i * 2, 18.8 + i * 2, yb - 0.3, yb, 2, 3));
    // small parts scattered (capacitors and resistors)
    for (let i = 0; i < 18; i++) { const x = -6 + (i * 37) % 60, z = -36 + (i * 23) % 50; if (x > 16 && x < 36 && z > -16 && z < 4) continue; k.add(i % 3 ? 0x8a6a4a : 0xd9d6c8, blk(x, x + 1.6, yb - 0.6, yb, z, z + 0.9)); }
    // the motor's connector pads and a gold spring contact
    k.add(PAL.pin, cy(3, 3, 0.4, disk.x + 26, yb - 0.2, disk.z, 'y', 10));
    // connectors: the wide data socket and the power socket, black plastic with gold fingers
    k.add(PAL.sataBlack, blk(x1 - 6, x1 + 0.5, yb - 1, 6, 6, 22));            // power (15 pins)
    k.add(PAL.sataBlack, blk(x1 - 6, x1 + 0.5, yb - 1, 6, -16, -4));          // data (7 pins)
    k.add(PAL.sataBlack, blk(x1 - 6, x1 + 0.5, yb - 1, 6, -30, -24));         // jumper pins
    k.add(PAL.pin, blk(x1 + 0.4, x1 + 0.6, 1.5, 3, 7.5, 20.5));
    k.add(PAL.pin, blk(x1 + 0.4, x1 + 0.6, 1.5, 3, -14.5, -5.5));
    for (let i = 0; i < 4; i++) k.add(PAL.pin, cy(0.4, 0.4, 0.6, x1 + 0.4, 3.5, -29 + i * 1.3, 'x', 6));
    k.build(pcb);
  }

  // ---- the lid (cover) ----
  const lid = part('lid');
  {
    const k = new Kit();
    k.add(PAL.lid, blk(x0 + 0.5, x1 - 0.5, Hh - 1, Hh, z0 + 0.5, z1 - 0.5));
    // pressed bumps over the disk and the magnet
    k.add(PAL.lid, cy(disk.r - 2, disk.r - 2, 0.8, disk.x, Hh + 0.35, disk.z, 'y', 40));
    k.add(PAL.screw, cy(4, 4, 0.5, disk.x, Hh + 0.9, disk.z, 'y', 10));
    k.add(PAL.screw, cy(2.5, 2.5, 0.5, pivot.x, Hh + 0.3, pivot.z, 'y', 10));
    for (const [x, z] of [[x0 + 5, z0 + 5], [x0 + 5, z1 - 5], [x1 - 5, z0 + 5], [x1 - 5, z1 - 5], [10, z1 - 5], [10, z0 + 5]]) k.add(PAL.screw, cy(1.6, 1.6, 0.5, x, Hh + 0.25, z, 'y', 8));
    // the label: a white sticker raised a little (a gap, so it never fights the lid), a blank brand-free design:
    // a coloured stripe, lines of small print and a barcode
    const ly = Hh + 1.25;
    k.add(PAL.label, blk(12, 66, Hh + 0.2, ly, -38, 38), null, 'label');
    k.add(0x3f6fb5, blk(13, 65, ly, ly + 0.15, 24, 36), null, 'stripe');
    for (let i = 0; i < 6; i++) k.add(PAL.labelInk, blk(16, 16 + 20 + ((i * 13) % 22), ly, ly + 0.12, 16 - i * 4, 17.4 - i * 4), null, 'print');
    for (let i = 0; i < 16; i++) k.add(PAL.labelInk, blk(42 + i * 1.3, 42.6 + i * 1.3 + (i % 3) * 0.3, ly, ly + 0.12, -34, -22), null, 'print');
    k.build(lid);
  }

  /** Make a part see-through (moved into the `shell` group, which pixelpass.js draws as an outline). */
  function setGhost(name, on) {
    const g = parts[name], want = on ? shell : root;
    if (g.parent !== want) { want.add(g); g.traverse((o) => { if (on) o.layers.enable(1); else o.layers.disable(1); }); }
  }
  /** Head radius on the disk: R_IN..R_OUT over the data, R_PARK on the ramp. */
  function setArm(r) { swing.rotation.y = -(BASE_ANGLE - armAngleFor(r)); }
  /** The world position of head i (0..5). */
  const tmp = new THREE.Vector3();
  function headAt(i) { swing.updateMatrixWorld(true); return tmp.set(...heads[i]).applyMatrix4(swing.matrixWorld).toArray(); }
  function coilAt() { swing.updateMatrixWorld(true); return tmp.set(-14, HD.stack[1] + 3.6, 0).applyMatrix4(swing.matrixWorld).toArray(); }
  function updateCentre() { platters.updateMatrixWorld(true); centre.setFromMatrixPosition(platters.matrixWorld); for (const m of M.platters) m.uniforms.uCentre.value.copy(centre); }
  setArm(R_PARK);
  return { root, shell, parts, platters, swing, lid, pcb, M, setGhost, setArm, headAt, coilAt, updateCentre };
}
