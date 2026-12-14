// The trip to the bank and back, as a little model town: the café, the payment network's
// computer building, and your bank, joined by a glowing line. A bright block carries the payment
// request out and the answer back. Built far away from the café room and shown on its own.
// Units are model millimetres (a building is about 0.7 m tall here).
import * as THREE from 'three';
import { PAL, partMaterial, surfaceMaterial } from './materials.js';
import { TAU, Kit, rng, bx, blk, cy, pipeGeo } from './geo.js';

export const ROUTE_AT = [40000, 0, 0];
export const SPOTS = { shop: [300, 0, 1900], net: [-700, 0, -100], bank: [500, 0, -2200] };

export function buildRoute() {
  const group = new THREE.Group(); group.position.set(...ROUTE_AT);
  const k = new Kit();
  const surf = (mat, geo) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; group.add(m); return m; };
  surf(surfaceMaterial(PAL.grass, { kind: 'tile', cell: [600, 600], line: 0x5e9050, lineW: 6 }), blk(-6000, 6000, -40, 0, -6000, 6000));
  // roads (raised a little above the grass, nothing lies flat on anything)
  const road = (a, b) => { const dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz);
    k.add(PAL.road, bx(len + 300, 12, 300, (a[0] + b[0]) / 2, 6, (a[2] + b[2]) / 2, [0, -Math.atan2(dz, dx), 0]));
    for (let i = -len / 2 + 200; i < len / 2 - 200; i += 300) k.add(PAL.white, bx(140, 4, 18, (a[0] + b[0]) / 2 + Math.cos(Math.atan2(dz, dx)) * i, 13, (a[2] + b[2]) / 2 + Math.sin(Math.atan2(dz, dx)) * i, [0, -Math.atan2(dz, dx), 0])); };
  road([-5500, 0, 1000], [5500, 0, 1000]);
  road([1500, 0, 5500], [1500, 0, -5500]);
  road([-5500, 0, -1500], [1500, 0, -1500]);

  // ---- the café: a little shop with a striped awning ----
  { const [x, , z] = SPOTS.shop;
    k.add(PAL.wall, blk(x - 420, x + 420, 0, 620, z - 300, z + 300));
    k.add(PAL.woodDark, blk(x - 440, x + 440, 620, 660, z - 320, z + 320));
    k.add(PAL.sky, blk(x - 360, x - 60, 120, 420, z + 300, z + 306), { emissive: 0.3 }, 'shopWin');
    k.add(PAL.sky, blk(x + 60, x + 360, 120, 420, z + 300, z + 306), { emissive: 0.3 }, 'shopWin');
    k.add(PAL.wood, blk(x - 50, x + 50, 0, 380, z + 300, z + 306));
    for (let i = 0; i < 8; i++) k.add(i % 2 ? PAL.white : PAL.red, bx(105, 10, 200, x - 368 + i * 105, 500, z + 380, [0.45, 0, 0]));
    k.add(PAL.chalk, blk(x - 140, x + 140, 520, 600, z + 300, z + 308));
    k.add(PAL.cup, blk(x - 24, x + 24, 538, 582, z + 308, z + 312)); }
  // ---- the payment network: a low computer building with cooling units and rows of lights ----
  { const [x, , z] = SPOTS.net;
    k.add(PAL.server, blk(x - 650, x + 650, 0, 560, z - 400, z + 400));
    k.add(PAL.steelDark, blk(x - 670, x + 670, 560, 590, z - 420, z + 420));
    for (let i = 0; i < 4; i++) { k.add(PAL.steel, blk(x - 520 + i * 280, x - 320 + i * 280, 590, 700, z - 250, z + 50)); k.add(PAL.ink, cy(70, 70, 8, x - 420 + i * 280, 702, z - 100, 'y', 12)); }
    for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) k.add(c % 3 === r % 3 ? PAL.green : PAL.wave, blk(x - 560 + c * 82, x - 530 + c * 82, 110 + r * 100, 130 + r * 100, z + 400, z + 406), { emissive: 0.9 }, 'leds');
    k.add(PAL.steel, cy(12, 12, 700, x + 560, 940, z - 300, 'y', 6)); k.add(PAL.red, blk(x + 545, x + 575, 1290, 1320, z - 315, z - 285), { emissive: 0.9 }, 'mast'); }
  // ---- your bank: steps, columns, a triangle roof, a big door ----
  { const [x, , z] = SPOTS.bank;
    for (let i = 0; i < 3; i++) k.add(PAL.stone, blk(x - 560 + i * 30, x + 560 - i * 30, i * 40, i * 40 + 40, z - 380 + i * 30, z + 420 - i * 30));
    k.add(PAL.stone, blk(x - 460, x + 460, 120, 700, z - 330, z + 150));
    for (let i = 0; i < 6; i++) k.add(PAL.white, cy(34, 38, 560, x - 400 + i * 160, 400, z + 270, 'y', 10));
    k.add(PAL.stone, blk(x - 500, x + 500, 680, 740, z - 360, z + 340));
    k.add(PAL.stone, new THREE.CylinderGeometry(300, 300, 1000, 3, 1).rotateZ(Math.PI / 2).rotateX(Math.PI / 6).scale(1, 0.5, 1.2).translate(x, 760, z - 10));
    k.add(PAL.woodDark, blk(x - 90, x + 90, 120, 440, z + 150, z + 156));
    k.add(PAL.gold, blk(x - 30, x + 30, 600, 640, z + 340, z + 346)); }
  // trees round the edge
  { const r = rng(21);
    for (let i = 0; i < 40; i++) { const a = r() * TAU, d = 3000 + r() * 2500, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(z - 1000) < 400 || Math.abs(z + 1500) < 400 || Math.abs(x - 1500) < 400) continue;
      k.add(PAL.woodDark, cy(30, 30, 200, x, 100, z, 'y', 6)); k.add(i % 3 ? PAL.plant : PAL.plantDark, new THREE.ConeGeometry(200 + r() * 80, 500 + r() * 200, 7).translate(x, 450, z)); }
    for (const [x, z] of [[-1700, 2200], [900, 400], [-1900, -500], [-700, -2300], [2600, -400], [2500, 2800], [-1300, 600]]) {
      k.add(PAL.woodDark, cy(30, 30, 200, x, 100, z, 'y', 6)); k.add(PAL.plantDark, new THREE.ConeGeometry(220, 560, 7).translate(x, 460, z)); } }

  // ---- the line the payment travels along: shop -> network -> bank, in arcs over the roofs ----
  const P = [];
  const arc = (a, b, h, n) => { for (let i = 0; i <= n; i++) { const u = i / n; P.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + Math.sin(u * Math.PI) * h, a[2] + (b[2] - a[2]) * u)); } };
  const top = { shop: [SPOTS.shop[0], 700, SPOTS.shop[2]], net: [SPOTS.net[0], 740, SPOTS.net[2]], bank: [SPOTS.bank[0], 880, SPOTS.bank[2]] };
  arc(top.shop, top.net, 900, 24); P.pop(); arc(top.net, top.bank, 900, 24);
  k.add(0x2a8fa8, pipeGeo(P.map((p) => p.toArray()), 22), { emissive: 0.5 }, 'line');
  const M = k.build(group);
  const lens = [0]; for (let i = 1; i < P.length; i++) lens.push(lens[i - 1] + P[i].distanceTo(P[i - 1]));
  const total = lens[lens.length - 1];
  const at = (u) => { const s = Math.min(1, Math.max(0, u)) * total; let i = 1; while (i < lens.length - 1 && lens[i] < s) i++; return P[i - 1].clone().lerp(P[i], (s - lens[i - 1]) / (lens[i] - lens[i - 1])); };
  // the payment: a bright block with a short trail
  const packet = new THREE.Group(); group.add(packet);
  const pm = partMaterial(PAL.yellow, { emissive: 1 });
  const head = new THREE.Mesh(new THREE.BoxGeometry(150, 150, 150), pm); packet.add(head);
  const trail = []; for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(80 - i * 12, 80 - i * 12, 80 - i * 12), pm); group.add(m); trail.push(m); }

  /** u: 0 = at the shop, 1 = at the bank. back: true = the answer coming home (green). */
  function setPacket(u, back = false, show = true) {
    packet.visible = show; trail.forEach((m) => (m.visible = show));
    if (!show) return;
    pm.uniforms.uColor.value.set(back ? 0x52e07a : PAL.yellow);
    packet.position.copy(at(u));
    trail.forEach((m, i) => m.position.copy(at(u + (back ? 1 : -1) * (i + 1) * 0.022)));
    head.rotation.set(u * 9, u * 7, 0);
  }
  setPacket(0, false, false);
  /** a point in the town (model frame) -> world */
  const world = (p) => [p[0] + ROUTE_AT[0], p[1] + ROUTE_AT[1], p[2] + ROUTE_AT[2]];
  return { group, setPacket, at: (u) => at(u).add(new THREE.Vector3(...ROUTE_AT)), world, top, M };
}
