// Today's shelter: a giant steel arch, built to one side and slid over the ruin on rails.
// Sizes follow the real one that was slid over this reactor in 2016, rounded:
// 257 m wide, 108 m tall, 162 m long, moved 327 m. (See the README for sources.)
// The arch's own origin is the middle of its floor; it slides along x.
import * as THREE from 'three';
import { PAL, partMaterial } from './materials.js';
import { Kit, bx, blk, cy, barGeo, merge } from './geo.js';

export const ARCH = { span: 257, height: 108, length: 162, slide: 327, z: -22, xParked: 43 };
const HS = ARCH.span / 2, HL = ARCH.length / 2, N = 26, THICK = 11;

/** A point on the arch's outline. u: 0 = south foot, 1 = north foot. inset = metres inwards. */
function arc(u, inset = 0) {
  const a = Math.PI * u, p = 2.5;
  const c = Math.cos(a), s = Math.sin(a);
  const z = -Math.sign(c) * Math.abs(c) ** (2 / p), y = Math.abs(s) ** (2 / p);
  // squash towards the middle to get the inner skin
  const k = 1 - inset / HS, ky = 1 - inset / ARCH.height;
  return [z * HS * k, y * ARCH.height * ky];
}

function skin(inset, x0, x1, flip) {
  const pos = [];
  for (let i = 0; i < N; i++) {
    const [z0, y0] = arc(i / N, inset), [z1, y1] = arc((i + 1) / N, inset);
    const quad = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]];
    const order = flip ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const j of order) pos.push(...quad[j]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}
/** A flat end: the ring between the outer and inner skin (rim = true) or the whole end wall. */
function endFace(x, facing, full, yMin = 0) {
  const pos = [];
  for (let i = 0; i < N; i++) {
    const o0 = arc(i / N), o1 = arc((i + 1) / N);
    let i0 = full ? [o0[0], yMin] : arc(i / N, THICK), i1 = full ? [o1[0], yMin] : arc((i + 1) / N, THICK);
    if (full && (o0[1] < yMin && o1[1] < yMin)) continue;
    const quad = [[x, o0[1], o0[0]], [x, o1[1], o1[0]], [x, Math.min(i1[1], o1[1]), i1[0]], [x, Math.min(i0[1], o0[1]), i0[0]]];
    const order = facing > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const j of order) pos.push(...quad[j]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}

export function buildArch() {
  const g = new THREE.Group();
  const k = new Kit();
  // outer cladding in two tones, bay by bay, so the panel joints show; inner skin darker
  const BAYS = 12, bw = ARCH.length / BAYS;
  for (let b = 0; b < BAYS; b++) k.add(b % 2 ? PAL.arch : PAL.archB, skin(0, -HL + b * bw, -HL + (b + 1) * bw, false));
  k.add(PAL.archIn, skin(THICK, -HL, HL, true));
  k.add(PAL.archRib, endFace(-HL, -1, false)); k.add(PAL.archRib, endFace(HL, 1, false));
  // ribs: the steel frame showing as raised bands over the skin, and bands along the length
  for (let b = 0; b <= BAYS; b++) {
    const x = -HL + b * bw;
    for (let i = 0; i < N; i++) { const p = arc(i / N, -0.6), q = arc((i + 1) / N, -0.6); k.add(PAL.archRib, barGeo([x, p[1], p[0]], [x, q[1], q[0]], 1.6, 2.2)); }
  }
  for (const u of [0.14, 0.3, 0.5, 0.7, 0.86]) { const p = arc(u, -0.7); k.add(PAL.archRib, bx(ARCH.length, 1.4, 1.4, 0, p[1], p[0])); }
  // inside: the lattice between the two skins, seen at the open end, and rows of work lights
  for (let i = 1; i < N; i++) { const o = arc(i / N, 1), n = arc(i / N, THICK - 1), n2 = arc((i + 0.5) / N, 1); for (const x of [-HL + 1.5, HL - 1.5]) { k.add(PAL.steelDark, barGeo([x, o[1], o[0]], [x, n[1], n[0]], 1)); k.add(PAL.steelDark, barGeo([x, n[1], n[0]], [x, n2[1], n2[0]], 0.8)); } }
  for (const u of [0.25, 0.4, 0.6, 0.75]) { const p = arc(u, THICK + 0.6); for (let x = -HL + 12; x < HL; x += 18) k.add(PAL.lamp, bx(5, 0.8, 2.4, x, p[1], p[0]), { emissive: 0.9 }, 'lamps'); }
  // feet: long concrete-and-steel footings with the sliding shoes
  for (const s of [-1, 1]) {
    k.add(PAL.archRib, blk(-HL, HL, 0, 7, s * HS - 5, s * HS + 5));
    for (let x = -HL + 8; x < HL; x += 14) k.add(PAL.hivis, blk(x - 3, x + 3, 0.4, 3.4, s * (HS + 5), s * (HS + 5.6)));
  }
  // the two bridge cranes hung under the roof (run by remote control), each with a trolley and a tool arm
  const craneY = arc(0.5, THICK)[1] - 9;
  const cranes = [];
  for (const cx of [-30, 34]) {
    const c = new THREE.Group(); c.position.set(cx, 0, 0); g.add(c);
    const ck = new Kit(), half = 48;
    for (const dx of [-3.4, 3.4]) ck.add(PAL.hivis, bx(2, 3.2, half * 2, dx, craneY, 0));
    for (let z = -half + 4; z < half; z += 8) ck.add(PAL.charcoal, bx(8.8, 0.8, 1, 0, craneY - 1.4, z));
    ck.add(PAL.steelDark, bx(9.6, 3.6, 3, 0, craneY, -half)); ck.add(PAL.steelDark, bx(9.6, 3.6, 3, 0, craneY, half));
    ck.build(c);
    const trolley = new THREE.Group(); c.add(trolley);
    const tk = new Kit();
    tk.add(PAL.steelDark, bx(8, 2.6, 7, 0, craneY + 2.6, 0)); tk.add(PAL.orange, bx(3, 2.2, 3, 2, craneY + 4.6, 0)); tk.add(PAL.steel, cy(1.3, 1.3, 5, -1.6, craneY + 4.4, 0, 'z', 8));
    tk.build(trolley);
    const rope = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1, 0.5), partMaterial(PAL.charcoal)); trolley.add(rope);
    const tool = new THREE.Group(); trolley.add(tool);
    const ok = new Kit();
    ok.add(PAL.hivis, bx(5, 3, 5, 0, 0, 0)); ok.add(PAL.charcoal, bx(5.4, 0.8, 5.4, 0, 1.2, 0));
    ok.add(PAL.steelDark, barGeo([1.5, -1.5, 0], [4, -6, 0], 1.2)); ok.add(PAL.steelDark, barGeo([4, -6, 0], [2.5, -10, 0], 1));
    ok.add(PAL.steel, bx(0.7, 3, 0.7, 1.7, -11, 0)); ok.add(PAL.steel, bx(0.7, 3, 0.7, 3.3, -11, 0));       // a grab
    ok.add(PAL.white, bx(1, 1, 0.6, -1.4, -1.8, 2.3), { emissive: 0.9 }, 'toolLight'); ok.add(PAL.red, bx(0.7, 0.7, 0.7, -2.2, 1.9, -2.2), { emissive: 0.95 }, 'toolBeacon');
    ok.build(tool);
    /** z = along the bridge, drop = metres of rope */
    const set = (z, drop) => { trolley.position.z = z; rope.scale.y = drop; rope.position.set(0, craneY + 1.3 - drop / 2, 0); tool.position.set(0, craneY - drop, 0); };
    set(cx < 0 ? -12 : 14, cx < 0 ? 16 : 22);
    cranes.push({ group: c, trolley, tool, set });
  }
  // crane runway beams along the length
  for (const z of [-49, 49]) k.add(PAL.archRib, bx(ARCH.length - 6, 2.4, 2.4, 0, craneY + 1, z));
  for (const z of [-49, 49]) for (let x = -HL + 10; x < HL; x += 20) k.add(PAL.archRib, barGeo([x, craneY + 2, z], [x, arc(0.5 + (z / HS) * 0.31, THICK)[1], z], 1));
  const mats = k.build(g);

  // end walls, each its own object so the director can hide one to look inside
  const wallMat = partMaterial(PAL.archB), wallRib = partMaterial(PAL.archRib);
  const westWall = new THREE.Group(), eastWall = new THREE.Group();
  const ribsFor = (x, yMin) => { const list = []; for (let z = -HS + 16; z < HS - 8; z += 16) { const top = ARCH.height * (1 - Math.abs(z / HS) ** 2.5) ** (1 / 2.5) - 2; if (top > yMin + 4) list.push(blk(x - 0.6, x + 0.6, yMin, top, z - 0.7, z + 0.7)); } for (let y = Math.max(14, yMin + 6); y < ARCH.height - 10; y += 16) { const w = HS * (1 - (y / ARCH.height) ** 2.5) ** (1 / 2.5) - 3; list.push(blk(x - 0.6, x + 0.6, y - 0.7, y + 0.7, -w, w)); } return merge(list); };
  westWall.add(new THREE.Mesh(endFace(HL - 1, 1, true, 0), wallMat), new THREE.Mesh(ribsFor(HL - 0.6, 0), wallRib));
  // the east wall hangs above the old buildings: it stops 48 m up and is cut round them below
  eastWall.add(new THREE.Mesh(endFace(-HL + 1, -1, true, 48), wallMat), new THREE.Mesh(ribsFor(-HL + 0.6, 48), wallRib));
  for (const w of [westWall, eastWall]) w.children.forEach((m) => { m.material.side = THREE.DoubleSide; });
  g.add(westWall, eastWall);
  g.position.z = ARCH.z;
  /** 0 = where it was built (327 m to the west), 1 = over the ruin */
  const place = (u) => { g.position.x = ARCH.xParked + (1 - u) * ARCH.slide; };
  place(1);
  return { group: g, mats, westWall, eastWall, cranes, place, wallMat };
}

/** The two rail beds the arch slides on, and the building yard to the west. */
export function buildArchYard() {
  const g = new THREE.Group(), k = new Kit();
  const x0 = ARCH.xParked - HL - 4, x1 = ARCH.xParked + ARCH.slide + HL + 10;
  for (const s of [-1, 1]) {
    const z = ARCH.z + s * HS;
    k.add(PAL.concreteDark, blk(x0, x1, 0, 1.2, z - 8, z + 8));
    k.add(PAL.steel, blk(x0, x1, 1.2, 1.7, z - 3.4, z - 2.6)); k.add(PAL.steel, blk(x0, x1, 1.2, 1.7, z + 2.6, z + 3.4));
    for (let x = x0 + 5; x < x1; x += 10) k.add(PAL.concrete, blk(x - 1, x + 1, 1.2, 1.45, z - 7.5, z + 7.5));
  }
  // tower cranes, site cabins and floodlight masts in the building yard
  const yx = ARCH.xParked + ARCH.slide;
  for (const [x, z, h] of [[yx - 100, ARCH.z + HS + 30, 150], [yx + 100, ARCH.z - HS - 30, 150], [yx + 20, ARCH.z + HS + 34, 130]]) {
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) k.add(PAL.hivis, blk(x + dx - 0.35, x + dx + 0.35, 0, h, z + dz - 0.35, z + dz + 0.35));
    for (let y = 4; y < h; y += 8) { k.add(PAL.hivis, barGeo([x - 2, y, z + 2], [x + 2, y + 8, z + 2], 0.5)); k.add(PAL.hivis, barGeo([x + 2, y, z - 2], [x - 2, y + 8, z - 2], 0.5)); }
    k.add(PAL.hivis, bx(96, 2.4, 2.4, x + 22, h + 2, z)); k.add(PAL.charcoal, bx(8, 5, 5, x - 22, h + 0.5, z)); k.add(PAL.white, bx(5, 4, 4, x + 3, h - 3, z + 3));
    k.add(PAL.charcoal, bx(0.4, 40, 0.4, x + 50, h - 19, z));
  }
  for (let i = 0; i < 10; i++) k.add(i % 2 ? PAL.white : 0x7fa6c9, bx(12, 3, 3, yx - 150 + i * 14, 1.5 + (i % 3 === 0 ? 3 : 0), ARCH.z + HS + 60));
  for (const x of [yx - 180, yx - 60, yx + 60, yx + 180]) for (const s of [-1, 1]) { const z = ARCH.z + s * (HS + 22); k.add(PAL.steel, blk(x - 0.5, x + 0.5, 0, 40, z - 0.5, z + 0.5)); k.add(PAL.lamp, bx(6, 2.4, 1.2, x, 41, z), { emissive: 0.9 }, 'flood'); }
  k.build(g);
  return { group: g };
}
