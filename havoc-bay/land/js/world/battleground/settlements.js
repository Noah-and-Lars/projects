// Villages at the capture points, the ruined town of Millbridge, and the base buildings.
// Blue's side is generated and Red's side is the same buildings turned 180 degrees, like the
// rest of the map. Every building is checked against roads, water, spawns and flags before it
// is placed, and fences leave a gap wherever a road passes.

import * as THREE from 'three';
import { mulberry32 } from '../../core/mathx.js';
import { StaticBuilder } from '../staticBuilder.js';
import { POINTS, POINT_SPAWNS, SPAWNS, BASES, RIVER } from './layout.js';

const T = 0.3;
const STOREY = 2.9;

const PALETTE = {
  plaster: [0xcdbf9f, 0xd8cdb4, 0xbfae8f, 0xc9b9a0],
  brick: [0x9a5a44, 0x8d5240],
  stone: [0x9c968a, 0xa59f92],
  roof: [0x8a4b36, 0x7a4332, 0x5c5f63, 0x6e4a3a],
  barn: [0x7a5a3d, 0x6d4f36],
  ruin: 0x7d776c,
};

function pick(rand, list) {
  return list[Math.floor(rand() * list.length)];
}

// ---------- one building, in its own frame ----------
// A house record: { x, z, yaw, type, w, d, storeys, ruin, wallColor, roofColor, floorY, groundY }.
// Local frame: +z is the front (towards the road), +x to the right.

export class Frame {
  constructor(h) {
    this.h = h;
    this.c = Math.cos(h.yaw);
    this.s = Math.sin(h.yaw);
  }

  // Local (lx, lz) to world.
  p(lx, lz) {
    return { x: this.h.x + lx * this.c + lz * this.s, z: this.h.z - lx * this.s + lz * this.c };
  }
}

export function buildHouse(sb, h, rand) {
  const f = new Frame(h);
  const { w, d } = h;
  const y0 = h.floorY;
  const wallOpts = { color: h.wallColor, surface: 'concrete', ruin: h.ruin, rand };
  const plinth = { color: 0x77726a, surface: 'concrete' };
  // Plinth down into the ground so slopes never show a gap.
  const ph = y0 - h.groundY + 0.6;
  const c0 = f.p(0, 0);
  sb.box(c0.x, y0 - ph / 2, c0.z, w + 0.3, ph, d + 0.3, plinth, 0, h.yaw, 0);

  const wallH = STOREY * h.storeys;
  const win = (at, base) => ({ at, w: 1.1, bottom: base + 0.9, top: base + 2.1 });
  const frontOpen = [];
  const backOpen = [];
  const sideOpen = [];
  const doorAt = w / 2 + (h.type === 'barn' ? 0 : (rand() - 0.5) * (w - 4));
  for (let s = 0; s < h.storeys; s++) {
    const base = s * STOREY;
    if (h.type === 'barn') {
      continue;
    }
    for (let k = 1; k <= Math.floor(w / 3.2); k++) {
      const at = (k * w) / (Math.floor(w / 3.2) + 1);
      if (s === 0 && Math.abs(at - doorAt) < 1.6) {
        continue;
      }
      frontOpen.push(win(at, base));
      backOpen.push(win(at, base));
    }
    sideOpen.push(win(d / 2, base));
  }
  if (h.type === 'barn') {
    frontOpen.push({ at: doorAt, w: 4.2, bottom: 0, top: 4.0 });
  } else {
    frontOpen.push({ at: doorAt, w: 1.2, bottom: 0, top: 2.2 });
  }
  // Walls, outer faces on the footprint. The front runs left to right.
  const fl = f.p(-w / 2, d / 2 - T / 2);
  const fr = f.p(w / 2, d / 2 - T / 2);
  sb.wall(fl.x, fl.z, fr.x, fr.z, y0, wallH, T, wallOpts, frontOpen);
  const bl = f.p(-w / 2, -d / 2 + T / 2);
  const br = f.p(w / 2, -d / 2 + T / 2);
  sb.wall(bl.x, bl.z, br.x, br.z, y0, wallH, T, wallOpts, backOpen);
  const lf = f.p(-w / 2 + T / 2, -d / 2 + T);
  const lb = f.p(-w / 2 + T / 2, d / 2 - T);
  sb.wall(lf.x, lf.z, lb.x, lb.z, y0, wallH, T, wallOpts, sideOpen);
  const rf = f.p(w / 2 - T / 2, -d / 2 + T);
  const rb = f.p(w / 2 - T / 2, d / 2 - T);
  sb.wall(rf.x, rf.z, rb.x, rb.z, y0, wallH, T, wallOpts, sideOpen);

  // Upper floor with stairs along the back wall (two-storey houses).
  if (h.storeys >= 2 && h.type !== 'barn' && h.ruin < 0.7) {
    const slab = { color: 0x8b8a84, surface: 'concrete' };
    const holeW = 1.4;
    const steps = 14;
    const run = steps * 0.27;
    const sx = -w / 2 + T + 0.3;
    // Slab: everything except the stairwell strip at the back left.
    const sy = y0 + STOREY - 0.1;
    const a = f.p((sx + run + w / 2 - T) / 2, 0);
    sb.box(a.x, sy, a.z, w / 2 - T - (sx + run) + 0.01, 0.2, d - 2 * T, slab, 0, h.yaw, 0);
    const b = f.p((-w / 2 + T + sx + run) / 2, holeW / 2);
    sb.box(b.x, sy, b.z, sx + run - (-w / 2 + T), 0.2, d - 2 * T - holeW, slab, 0, h.yaw, 0);
    const st = f.p(sx, -d / 2 + T + holeW / 2);
    sb.stairs(st.x, y0, st.z, h.yaw + Math.PI / 2, 1.1, steps, STOREY / steps, 0.27, { color: 0x9b958a, surface: 'concrete' });
  }

  // Roof (left off ruins now and then).
  if (h.ruin > 0 && rand() < h.ruin * 0.8) {
    return;
  }
  const roofY = y0 + wallH;
  const pitch = h.type === 'barn' ? 0.5 : 0.62;
  const half = d / 2 + 0.4;
  const rise = Math.tan(pitch) * (d / 2);
  const slabLen = half / Math.cos(pitch);
  const roofOpts = { color: h.roofColor, surface: 'concrete' };
  for (const side of [1, -1]) {
    // Each slope: centre half-way up, tilted down towards the eaves.
    const lz = (side * half) / 2;
    const c = f.p(0, lz);
    const ly = roofY + rise / 2 + 0.05;
    sb.box(c.x, ly + 0.1, c.z, w + 0.6, 0.18, slabLen, roofOpts, side * pitch, h.yaw, 0);
  }
  for (const side of [-1, 1]) {
    const g = f.p((side * (w - T)) / 2, 0);
    sb.gable(g.x, g.z, h.yaw + Math.PI / 2, d, roofY, rise, T, h.wallColor);
  }
}

function buildChurch(sb, h, rand) {
  const f = new Frame(h);
  const y0 = h.floorY;
  const stone = { color: 0xa39d8f, surface: 'concrete', ruin: h.ruin, rand };
  const ph = y0 - h.groundY + 0.6;
  const c0 = f.p(0, 0);
  sb.box(c0.x, y0 - ph / 2, c0.z, h.w + 0.4, ph, h.d + 0.4, { color: 0x77726a, surface: 'concrete' }, 0, h.yaw, 0);
  const nave = { ...h, type: 'house', storeys: 2, floorY: y0, ruin: h.ruin, wallColor: 0xa39d8f, roofColor: 0x5c5f63 };
  // Nave as a tall, plain house with no upper floor.
  nave.ruin = Math.max(nave.ruin, 0.75);
  buildHouse(sb, nave, rand);
  // Tower at the left end with a spire.
  const tw = 5;
  const tc = f.p(-h.w / 2 - tw / 2 + 0.2, 0);
  const tH = 20;
  const tg = Math.min(h.groundY, h.floorY - 0.5);
  sb.box(tc.x, (tg - 0.6 + y0) / 2, tc.z, tw + 0.3, y0 - tg + 0.6, tw + 0.3, { color: 0x77726a, surface: 'concrete' }, 0, h.yaw, 0);
  const tower = { ...h, x: tc.x, z: tc.z, w: tw, d: tw, storeys: 1, floorY: y0 };
  const tf = new Frame(tower);
  const corners = [
    [-tw / 2, tw / 2 - T / 2, tw / 2, tw / 2 - T / 2],
    [-tw / 2, -tw / 2 + T / 2, tw / 2, -tw / 2 + T / 2],
    [-tw / 2 + T / 2, -tw / 2 + T, -tw / 2 + T / 2, tw / 2 - T],
    [tw / 2 - T / 2, -tw / 2 + T, tw / 2 - T / 2, tw / 2 - T],
  ];
  corners.forEach(([ax, az, bx, bz], k) => {
    const a = tf.p(ax, az);
    const b = tf.p(bx, bz);
    const openings = [{ at: tw / 2, w: 1.2, bottom: tH - 4, top: tH - 1.5 }];
    if (k === 0) {
      openings.push({ at: tw / 2, w: 1.3, bottom: 0, top: 2.6 });
    }
    sb.wall(a.x, a.z, b.x, b.z, y0, tH, T, { ...stone, ruin: 0 }, openings);
  });
  const spire = new THREE.ConeGeometry(3.4, 9, 4);
  spire.rotateY(Math.PI / 4 + h.yaw);
  spire.translate(tc.x, y0 + tH + 4.5, tc.z);
  sb.addGeometry(spire, 0x4f5358);
}

// ---------- choosing places ----------

function footprintCorners(h, pad) {
  const f = new Frame(h);
  const hw = h.w / 2 + pad;
  const hd = h.d / 2 + pad;
  return [f.p(-hw, -hd), f.p(hw, -hd), f.p(hw, hd), f.p(-hw, hd), f.p(0, 0), f.p(0, hd), f.p(0, -hd), f.p(hw, 0), f.p(-hw, 0)];
}

function clearOfRoads(terrain, pts, margin) {
  for (const p of pts) {
    const r = terrain.roadIndex.nearest(p.x, p.z, 20);
    if (r && r.d < r.line.width / 2 + margin) {
      return false;
    }
  }
  return true;
}

function avoidList() {
  return [
    ...POINT_SPAWNS.map((s) => ({ x: s.x, z: s.z, r: 9 })),
    ...SPAWNS.map((s) => ({ x: s.x, z: s.z, r: 12 })),
    ...POINTS.filter((p) => p.flag).map((p) => ({ x: p.flag.x, z: p.flag.z, r: 10 })),
  ];
}

// Fits a building of size (w, d) facing the road at sample i of `road`, on one side.
function tryPlace(terrain, placed, road, i, side, w, d, setback) {
  const pts = road.pts;
  const a = pts[Math.max(0, i - 2)];
  const b = pts[Math.min(pts.length - 1, i + 2)];
  const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const nx = -(b.z - a.z) / tl;
  const nz = (b.x - a.x) / tl;
  const off = road.width / 2 + setback + d / 2;
  const x = pts[i].x + nx * off * side;
  const z = pts[i].z + nz * off * side;
  // Front faces the road: local +z points from the house towards the road.
  const yaw = Math.atan2(-nx * side, -nz * side);
  const h = { x, z, yaw, w, d };
  const corners = footprintCorners(h, 0.5);
  if (!clearOfRoads(terrain, corners, 1.8)) {
    return null;
  }
  for (const p of corners) {
    if (terrain.riverDist(p.x, p.z) < RIVER.halfWidth + RIVER.bankWidth + 4) {
      return null;
    }
  }
  const rad = Math.hypot(w, d) / 2;
  for (const o of placed) {
    if (Math.hypot(o.x - x, o.z - z) < rad + o.rad + 1.5) {
      return null;
    }
  }
  for (const av of avoidList()) {
    if (Math.hypot(av.x - x, av.z - z) < rad + av.r) {
      return null;
    }
  }
  let gmin = Infinity;
  let gmax = -Infinity;
  for (const p of corners) {
    const g = terrain.sample(p.x, p.z);
    gmin = Math.min(gmin, g);
    gmax = Math.max(gmax, g);
  }
  if (gmax - gmin > 3) {
    return null;
  }
  h.rad = rad;
  h.groundY = gmin;
  h.floorY = gmax + 0.15;
  return h;
}

function layoutSettlement(terrain, point, rand, opts) {
  const placed = [];
  const R = opts.radius;
  // Rows of buildings along each road: the street front, and optionally rows behind it.
  for (const rowSetback of opts.rows || [opts.setback]) {
    layoutRow(terrain, point, rand, opts, placed, R, rowSetback);
  }
  return placed;
}

function layoutRow(terrain, point, rand, opts, placed, R, rowSetback) {
  for (const road of terrain.roads) {
    if (opts.roadFilter && !opts.roadFilter(road)) {
      continue;
    }
    let next = Math.floor(rand() * 8);
    for (let i = 3; i < road.pts.length - 3; i++) {
      if (road.bridge[i]) {
        continue;
      }
      const p = road.pts[i];
      const dc = Math.hypot(p.x - point.x, p.z - point.z);
      if (dc > R) {
        continue;
      }
      if (opts.keep && !opts.keep(p)) {
        continue;
      }
      if (i < next) {
        continue;
      }
      for (const side of [-1, 1]) {
        if (rand() > opts.fill) {
          continue;
        }
        const t = opts.type(dc, rand);
        const h = tryPlace(terrain, placed, road, i, side, t.w, t.d, rowSetback + rand() * opts.setbackVar);
        if (h) {
          Object.assign(h, t);
          if (!opts.keep || opts.keep(h)) {
            placed.push(h);
          }
        }
      }
      next = i + Math.round((opts.spacing + rand() * opts.spacingVar) / 2);
    }
  }
}

function villageType(dc, rand) {
  if (dc > 70 && rand() < 0.3) {
    return { type: 'barn', w: 15, d: 10, storeys: 1.6, wallColor: pick(rand, PALETTE.barn), roofColor: pick(rand, PALETTE.roof), ruin: 0 };
  }
  if (rand() < 0.3) {
    return { type: 'house', w: 10, d: 8, storeys: 2, wallColor: pick(rand, PALETTE.plaster), roofColor: pick(rand, PALETTE.roof), ruin: 0 };
  }
  return { type: 'house', w: 8, d: 7, storeys: 1, wallColor: pick(rand, [...PALETTE.plaster, ...PALETTE.stone]), roofColor: pick(rand, PALETTE.roof), ruin: 0 };
}

function townType(dc, rand) {
  const storeys = rand() < 0.45 ? 3 : 2;
  return {
    type: 'house',
    w: 8 + Math.floor(rand() * 3),
    d: 9,
    storeys,
    wallColor: pick(rand, [...PALETTE.plaster, ...PALETTE.brick, ...PALETTE.brick]),
    roofColor: pick(rand, PALETTE.roof),
    ruin: 0.3 + rand() * 0.55,
  };
}

function mirrorHouse(h) {
  return { ...h, x: -h.x, z: -h.z, yaw: h.yaw + Math.PI };
}

// Low garden wall behind a house, open on one side (the gate).
function gardenWall(terrain, sb, h, rand) {
  const f = new Frame(h);
  const depth = 9 + rand() * 4;
  const hw = h.w / 2 + 2;
  const pts = [f.p(-hw, -h.d / 2), f.p(-hw, -h.d / 2 - depth), f.p(hw, -h.d / 2 - depth), f.p(hw, -h.d / 2)];
  if (!clearOfRoads(terrain, pts, 2)) {
    return;
  }
  for (const p of pts) {
    if (terrain.riverDist(p.x, p.z) < RIVER.halfWidth + RIVER.bankWidth + 3) {
      return;
    }
  }
  const stone = { color: 0x9a9488, surface: 'concrete' };
  const gateSide = rand() < 0.5 ? 0 : 2;
  for (let k = 0; k < 3; k++) {
    const a = pts[k];
    const b = pts[k + 1];
    const y = Math.min(terrain.sample(a.x, a.z), terrain.sample(b.x, b.z)) - 0.3;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const openings = k === gateSide ? [{ at: len / 2, w: 2.2, bottom: 0, top: 3 }] : [];
    sb.wall(a.x, a.z, b.x, b.z, y, 1.3, 0.45, stone, openings);
  }
}

// ---------- bases ----------

function buildBase(terrain, sb, base, rand) {
  const blue = base.team === 0;
  const m = (p) => (blue ? p : { x: -p.x, z: -p.z });
  const y = base.level;
  const yawOff = blue ? 0 : Math.PI;
  const bld = (x, z, yaw, t) => {
    const p = m({ x, z });
    return { x: p.x, z: p.z, yaw: yaw + yawOff, floorY: y + 0.05, groundY: y - 0.5, ruin: 0, ...t };
  };
  // HQ, barracks, hangars facing the runway, a control tower.
  const list = [
    bld(-200, 2085, 0, { type: 'house', w: 18, d: 12, storeys: 2, wallColor: 0x8f8e7c, roofColor: 0x5c5f63 }),
    bld(205, 2090, 0, { type: 'house', w: 26, d: 10, storeys: 1, wallColor: 0x8f8e7c, roofColor: 0x5c5f63 }),
  ];
  for (const x of [-235, -165, -95]) {
    list.push(bld(x, 2405, 0, { type: 'barn', w: 24, d: 18, storeys: 2.2, wallColor: 0x7d8073, roofColor: 0x5a5d60 }));
  }
  for (const h of list) {
    buildHouse(sb, h, rand);
  }
  // Control tower: a stack with a glass-walled cab (open, so you can stand in it).
  const tp = m({ x: 250, z: 2440 });
  const concrete = { color: 0x8c8b85, surface: 'concrete' };
  for (let k = 0; k < 4; k++) {
    const tw = { x: tp.x, z: tp.z, yaw: yawOff, w: 7, d: 7, storeys: 1, floorY: y + 0.05 + k * STOREY, groundY: y - 0.5, ruin: 0, type: 'tower' };
    if (k < 3) {
      const f = new Frame(tw);
      const sides = [
        [-3.5, 3.35, 3.5, 3.35],
        [-3.5, -3.35, 3.5, -3.35],
        [-3.35, -3.2, -3.35, 3.2],
        [3.35, -3.2, 3.35, 3.2],
      ];
      sides.forEach(([ax, az, bx, bz], i) => {
        const a = f.p(ax, az);
        const b = f.p(bx, bz);
        const open = i === 0 && k === 0 ? [{ at: 3.5, w: 1.2, bottom: 0, top: 2.2 }] : [{ at: 3.5, w: 1.0, bottom: 1, top: 2 }];
        sb.wall(a.x, a.z, b.x, b.z, tw.floorY, STOREY, T, concrete, open);
      });
      sb.box(tp.x, tw.floorY + STOREY - 0.1, tp.z, 7, 0.2, 7, concrete, 0, yawOff, 0);
    }
  }
  sb.box(tp.x, y + 3 * STOREY + 1.6, tp.z, 8, 0.15, 8, { color: 0x355057, collide: false }, 0, yawOff, 0);
  sb.box(tp.x, y + 3 * STOREY + 3.3, tp.z, 8.4, 0.3, 8.4, concrete, 0, yawOff, 0);
  // Fuel tanks.
  for (let k = 0; k < 3; k++) {
    const p = m({ x: 150 + k * 16, z: 2420 });
    sb.cylinder(p.x, y + 3, p.z, 5.5, 6, { color: 0xb8b8ae, surface: 'metal' });
  }
  // Perimeter barrier (sand-filled blast walls), with gaps where roads pass.
  const rect = { x0: -1010, x1: 1010, z0: 2005, z1: 2690 };
  const wallOpts = { color: 0xa79a77, surface: 'dirt' };
  const step = 6;
  const edges = [
    [rect.x0, rect.z0, rect.x1, rect.z0],
    [rect.x1, rect.z0, rect.x1, rect.z1],
    [rect.x1, rect.z1, rect.x0, rect.z1],
    [rect.x0, rect.z1, rect.x0, rect.z0],
  ];
  let gaps = 0;
  for (const [ax, az, bx, bz] of edges) {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.round(len / step);
    for (let k = 0; k < n; k++) {
      const t0 = k / n;
      const t1 = (k + 1) / n;
      const p0 = m({ x: ax + (bx - ax) * t0, z: az + (bz - az) * t0 });
      const p1 = m({ x: ax + (bx - ax) * t1, z: az + (bz - az) * t1 });
      const mx = (p0.x + p1.x) / 2;
      const mz = (p0.z + p1.z) / 2;
      const r = terrain.roadIndex.nearest(mx, mz, 30);
      if (r && r.d < r.line.width / 2 + 8) {
        gaps++;
        continue;
      }
      const g = Math.min(terrain.sample(p0.x, p0.z), terrain.sample(p1.x, p1.z));
      const ry = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      sb.box(mx, g + 1.0 - 0.3, mz, 1.4, 2.0, Math.hypot(p1.x - p0.x, p1.z - p0.z) + 0.05, wallOpts, 0, ry, 0);
    }
  }
  return { buildings: list.length + 1, gaps };
}

// ---------- everything ----------

export function buildSettlements(scene, terrain, physics) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const stats = { villages: {}, town: 0, bases: [] };
  const all = [];

  const build = (houses, ruinWalls, seed) => {
    const sb = new StaticBuilder(physics);
    const rand = mulberry32(seed);
    for (const h of houses) {
      if (h.type === 'church') {
        buildChurch(sb, h, rand);
      } else {
        buildHouse(sb, h, rand);
      }
      if (ruinWalls && h.type === 'house' && rand() < 0.4) {
        gardenWall(terrain, sb, h, rand);
      }
      all.push(h);
    }
    const mesh = sb.build(material);
    if (mesh) {
      scene.add(mesh);
    }
    return sb.colliders;
  };

  // Villages: A and B are generated, E and D are them turned round.
  const byId = Object.fromEntries(POINTS.map((p) => [p.id, p]));
  const village = (id, seed) =>
    layoutSettlement(terrain, byId[id], mulberry32(seed), {
      radius: 125,
      fill: 0.62,
      spacing: 20,
      spacingVar: 10,
      setback: 6,
      setbackVar: 4,
      type: villageType,
    });
  // Villages nearer the front have taken a beating.
  const damaged = (list) =>
    list.map((h) => ({ ...h, ruin: Math.max(h.ruin, Math.min(0.75, terrain.damageAt(h.x, h.z) * 0.9 - 0.12)) }));
  const A = damaged(village('A', 101));
  const B = damaged(village('B', 202));
  stats.villages.A = A.length;
  stats.villages.B = B.length;
  build(A, true, 1);
  build(B, true, 2);
  build(A.map(mirrorHouse), true, 1);
  build(B.map(mirrorHouse), true, 2);

  // Millbridge: the south bank is generated, the north bank is it turned round.
  const C = byId.C;
  const rand = mulberry32(303);
  const church = tryPlaceChurch(terrain, rand);
  const townSouth = layoutSettlement(terrain, C, rand, {
    radius: 250,
    fill: 0.95,
    spacing: 9.5,
    spacingVar: 2,
    setback: 2.5,
    rows: [2.5, 15, 28],
    setbackVar: 1.5,
    type: townType,
    // Only the south bank, and keep the bridge ends and the square open.
    keep: (p) => p.z > 18 && Math.hypot(p.x, p.z - 60) > 26,
  });
  const town = church ? [church, ...townSouth.filter((h) => Math.hypot(h.x - church.x, h.z - church.z) > h.rad + church.rad + 2)] : townSouth;
  stats.town = town.length * 2;
  build(town, true, 3);
  build(town.map(mirrorHouse), true, 3);

  // Bases.
  for (const base of BASES) {
    const sb = new StaticBuilder(physics);
    stats.bases.push(buildBase(terrain, sb, base, mulberry32(404)));
    const mesh = sb.build(material);
    if (mesh) {
      scene.add(mesh);
    }
  }
  stats.houses = all.length;
  stats.list = all;
  return stats;
}

function tryPlaceChurch(terrain, rand) {
  // Look for a spot on the south bank near the town centre, not too close to the river.
  const road = terrain.roads.find((r) => r.id === 'B-C');
  if (!road) {
    return null;
  }
  for (let i = road.pts.length - 20; i > road.pts.length - 120; i -= 3) {
    for (const side of [1, -1]) {
      const h = tryPlace(terrain, [], road, i, side, 20, 10, 5);
      if (h && h.z > 40) {
        return Object.assign(h, { type: 'church', storeys: 2, wallColor: 0xa39d8f, roofColor: 0x5c5f63, ruin: 0.35, w: 20, d: 10 });
      }
    }
  }
  return null;
}
