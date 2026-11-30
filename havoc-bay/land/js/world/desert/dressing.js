// What stands on the desert: the old town, the oasis villages, the two ports, the refineries,
// the base defences, and plants all over. Everything is placed on Blue's half (or one side of
// the centre) and copied turned 180 degrees about the centre, like the ground, so both teams
// get the same map. Placement keeps clear of roads, water, spawns, flags, runways, wadis (for
// buildings) and steep ground, and things never overlap (`Rules`).

import { mulberry32, smoothstep } from '../../core/mathx.js';
import { footprint } from '../models.js';
import { BASES, POINTS, PORTS, TOWN, REFINERIES, SPAWNS, POINT_SPAWNS, WADI, WORLD, westCoast } from './layout.js';

const Q = Math.PI / 2;

// Occupancy and placement rules.
class Rules {
  constructor(terrain) {
    this.t = terrain;
    this.cell = 40;
    this.hash = new Map();
    this.spawns = [...SPAWNS, ...POINT_SPAWNS].map((s) => ({ x: s.x, z: s.z, r: (s.radius || 2) + 4 }));
    // Runways, aprons and the vehicle depots stay clear of everything.
    this.noGo = [];
    for (const b of BASES) {
      const rw = b.runway;
      this.noGo.push({ x0: rw.x0 - 30, x1: rw.x1 + 30, z0: rw.z - rw.width / 2 - 12, z1: rw.z + rw.width / 2 + 12 });
      this.noGo.push({ x0: b.apron.x0 - 4, x1: b.apron.x1 + 4, z0: b.apron.z0 - 4, z1: b.apron.z1 + 4 });
      const dp = b.depot;
      this.noGo.push({ x0: dp.x - dp.w / 2 - 4, x1: dp.x + dp.w / 2 + 4, z0: dp.z - dp.d / 2 - 4, z1: dp.z + dp.d / 2 + 4 });
      // Taxiways between apron and runway.
      for (const tx of [-200, 200]) {
        const z0 = Math.min(b.apron.z0, b.apron.z1, rw.z);
        const z1 = Math.max(b.apron.z0, b.apron.z1, rw.z);
        this.noGo.push({ x0: (b.team ? -tx : tx) - 16, x1: (b.team ? -tx : tx) + 16, z0, z1 });
      }
    }
  }

  keyOf(x, z) {
    return Math.floor(x / this.cell) + ',' + Math.floor(z / this.cell);
  }

  // Axis-aligned rectangles (x0..x1, z0..z1) already taken.
  overlaps(r) {
    const c = this.cell;
    for (let i = Math.floor(r.x0 / c); i <= Math.floor(r.x1 / c); i++) {
      for (let j = Math.floor(r.z0 / c); j <= Math.floor(r.z1 / c); j++) {
        const list = this.hash.get(i + ',' + j);
        if (!list) {
          continue;
        }
        for (const o of list) {
          if (r.x0 < o.x1 && r.x1 > o.x0 && r.z0 < o.z1 && r.z1 > o.z0) {
            return true;
          }
        }
      }
    }
    return false;
  }

  take(r) {
    const c = this.cell;
    for (let i = Math.floor(r.x0 / c); i <= Math.floor(r.x1 / c); i++) {
      for (let j = Math.floor(r.z0 / c); j <= Math.floor(r.z1 / c); j++) {
        const k = i + ',' + j;
        if (!this.hash.has(k)) {
          this.hash.set(k, []);
        }
        this.hash.get(k).push(r);
      }
    }
  }

  // Is a footprint (centre, half sizes) a good place? opts: road (clearance from road edges),
  // slope (max height difference across it), wadi (keep out of wadis), water (allow water),
  // gap (space kept round it), noGo (respect runways etc.).
  ok(x, z, hx, hz, o) {
    const t = this.t;
    const half = WORLD.fineSize / 2 - 30;
    if (Math.abs(x) + hx > half || Math.abs(z) + hz > half) {
      return false;
    }
    const gap = o.gap === undefined ? 1 : o.gap;
    const rect = { x0: x - hx - gap, x1: x + hx + gap, z0: z - hz - gap, z1: z + hz + gap };
    if (this.overlaps(rect)) {
      return false;
    }
    if (o.noGo !== false) {
      for (const r of this.noGo) {
        if (rect.x0 < r.x1 && rect.x1 > r.x0 && rect.z0 < r.z1 && rect.z1 > r.z0) {
          return false;
        }
      }
    }
    const rad = Math.hypot(hx, hz);
    for (const s of this.spawns) {
      if (Math.hypot(s.x - x, s.z - z) < s.r + rad) {
        return false;
      }
    }
    for (const p of POINTS) {
      if (p.flag && Math.hypot(p.flag.x - x, p.flag.z - z) < rad + 4) {
        return false;
      }
    }
    // Corners and centre: roads, water, wadis, slope.
    const pts = o.small
      ? [[x, z]]
      : [
      [x, z],
      [x - hx, z - hz],
      [x + hx, z - hz],
      [x - hx, z + hz],
      [x + hx, z + hz],
      [x - hx, z],
      [x + hx, z],
      [x, z - hz],
      [x, z + hz],
    ];
    let lo = Infinity;
    let hi = -Infinity;
    const road = o.road === undefined ? 3 : o.road;
    for (const [px, pz] of pts) {
      const h = t.sample(px, pz);
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
      if (!o.water && (h < 0.4 || t.waterAt(px, pz) !== null)) {
        return false;
      }
      if (road >= 0) {
        const hit = t.roadIndex.nearest(px, pz, 14 + road);
        if (hit && hit.d < hit.line.width / 2 + road) {
          return false;
        }
      }
      if (o.wadi && t.wadiDist(px, pz) < WADI.floor + WADI.bank + 2) {
        return false;
      }
    }
    // A road passing between the corners: check along the edges too for big footprints.
    if (road >= 0 && rad > 8 && !o.small) {
      const hit = t.roadIndex.nearest(x, z, rad + 14 + road);
      if (hit && hit.d < hit.line.width / 2 + road + Math.min(hx, hz)) {
        return false;
      }
    }
    if (o.slope !== undefined && hi - lo > o.slope) {
      return false;
    }
    this.lastLo = lo;
    this.lastHi = hi;
    return true;
  }
}

export function dressDesert(terrain, field) {
  const rules = new Rules(terrain);
  const rand = mulberry32(90210);
  const R = (a, b) => a + rand() * (b - a);
  const pick = (weights) => {
    let sum = 0;
    for (const w of Object.values(weights)) {
      sum += w;
    }
    let r = rand() * sum;
    for (const [k, w] of Object.entries(weights)) {
      r -= w;
      if (r <= 0) {
        return k;
      }
    }
    return Object.keys(weights)[0];
  };

  // Places a model and its point-symmetric copy. y: 'low' (sit on the lowest corner: buildings),
  // 'mid' (the centre), or a number (absolute). Returns false if either copy doesn't fit.
  const put = (key, x, z, ry, opts) => {
    const o = opts || {};
    const info = field.get(key);
    const s = o.s || 1;
    const fp = o.fpR ? { hx: o.fpR, hz: o.fpR } : footprint(info, ry);
    const hx = fp.hx * (o.fpR ? 1 : s);
    const hz = fp.hz * (o.fpR ? 1 : s);
    if (!o.force) {
      if (!rules.ok(x, z, hx, hz, o)) {
        return false;
      }
      if (o.mirror !== false && !rules.ok(-x, -z, hx, hz, o)) {
        return false;
      }
    }
    // `one`: both copies drawn as one group (things round the centre, like the town).
    const twin = o.one ? o.group : (o.group || 'misc') + '~';
    const copies = o.mirror === false ? [[x, z, ry, o.group]] : [[x, z, ry, o.group], [-x, -z, ry + Math.PI, twin]];
    for (const [cx, cz, cr, grp] of copies) {
      let y;
      if (typeof o.y === 'number') {
        y = o.y;
      } else if (o.y === 'mid') {
        y = terrain.sample(cx, cz);
      } else {
        // Lowest of the corners, a little sunk, so no corner floats.
        y = Infinity;
        for (const [px, pz] of [[cx - hx, cz - hz], [cx + hx, cz - hz], [cx - hx, cz + hz], [cx + hx, cz + hz], [cx, cz]]) {
          y = Math.min(y, terrain.sample(px, pz));
        }
        y -= 0.08;
      }
      field.add(key, cx, y + (o.dy || 0), cz, cr, s, grp);
      if (!o.noTake) {
        const g = o.gap === undefined ? 1 : o.gap;
        rules.take({ x0: cx - hx - g * 0.5, x1: cx + hx + g * 0.5, z0: cz - hz - g * 0.5, z1: cz + hz + g * 0.5 });
      }
    }
    return true;
  };

  const stats = {};
  const count = (k) => {
    stats[k] = (stats[k] || 0) + 1;
  };

  // ---------- bases (first, so nothing else crowds them) ----------
  {
    const b = BASES[0];
    const g = 'base';
    const core = b.core;
    // T-walls along the front (north) edge, with a gap for the gate road.
    const tw = field.get('tWall');
    const tl = tw.size.z;
    for (let x = core.x0 + tl / 2; x < core.x1; x += tl + 0.05) {
      if (Math.abs(x) < 16) {
        continue;
      }
      put('tWall', x, core.z0 - 6, Q, { group: g, road: 1, gap: 0, slope: 3, force: false }) && count('tWall');
    }
    // Fences down both sides.
    const fl = field.get('fenceA').size.x;
    for (const side of [-1, 1]) {
      for (let z = core.z0; z < core.z1; z += fl + 0.05) {
        const key = rand() < 0.7 ? 'fenceA' : 'fenceB';
        put(key, side * (core.x1 + 6), z + fl / 2, Q, { group: g, gap: 0, slope: 3 }) && count('fence');
      }
    }
    // Watchtowers at the corners, barracks blocks, storage containers, crates.
    for (const [x, z] of [[core.x0 + 8, core.z0 + 8], [core.x1 - 8, core.z0 + 8], [core.x0 + 8, core.z1 - 8], [core.x1 - 8, core.z1 - 8]]) {
      put('watchtower', x, z, 0, { group: g, gap: 1 }) && count('watchtower');
    }
    for (const x of [-215, 215]) {
      put('block', x, 1215, Q, { group: g, gap: 3 }) && count('block');
    }
    for (let i = 0; i < 6; i++) {
      for (let k = 0; k < 2; k++) {
        const x = -235 + k * 6.8;
        const z = 1300 + i * 3.2;
        const key = rand() < 0.5 ? 'container' : 'containerRust';
        if (put(key, x, z, 0, { group: g, gap: 0.3 })) {
          count('container');
          if (rand() < 0.5) {
            const h = field.get(key).size.y;
            put(rand() < 0.5 ? 'container' : 'containerRust', x, z, 0, { group: g, force: true, noTake: true, dy: h });
            count('container');
          }
        }
      }
    }
    for (let i = 0; i < 14; i++) {
      const key = pick({ crateBig: 3, crateMed: 3, pallets: 2, barrels: 3 });
      put(key, R(205, 245), R(1300, 1440), Math.floor(R(0, 4)) * Q, { group: g, gap: 0.6 }) && count(key);
    }
    for (const x of [-120, -40, 40, 120]) {
      put('lampPost', x, 1330, 0, { group: g, gap: 0.5 }) && count('lampPost');
    }
    // Sandbag fighting positions in front of the infantry spawn.
    for (const cx of [-28, 28]) {
      for (let row = 0; row < 3; row++) {
        for (let k = -4; k <= 4; k++) {
          const a = k * 0.16;
          const r = 5;
          const x = cx + Math.sin(a) * r;
          const z = 1214 - Math.cos(a) * r * 0.4;
          put('sandbag', x, z, a + Q, { group: g, gap: 0, force: true, noTake: true, y: terrain.sample(x, z) + row * 0.24 - 0.04 });
          count('sandbag');
        }
      }
      rules.take({ x0: cx - 5, x1: cx + 5, z0: 1208, z1: 1216 });
    }
  }

  // ---------- the old town ----------
  {
    const town = POINTS.find((p) => p.kind === 'town');
    const L = town.level;
    const g = 'town';
    const weights = { arabHouse: 3, arabHouse2: 2, stoneHouse: 2, sandHouse: 1.5, concreteHouseA: 3, concreteHouseB: 3, mudHouseA: 3, mudHouseB: 3, block: 0.8, shanty: 1, hutA: 1.5, hutB: 1.5, hutC: 2, archHuts: 1 };
    // Streets along both axes and a square in the middle stay open.
    const street = (x, z, hx, hz) =>
      (Math.abs(x) - hx < 9 && Math.abs(z) < TOWN.radius) || (Math.abs(z) - hz < 9 && Math.abs(x) < TOWN.radius) || Math.hypot(x, z) < 30 + Math.max(hx, hz);
    const cands = [];
    for (let z = 12; z <= TOWN.radius; z += 3) {
      for (let x = -TOWN.radius; x <= TOWN.radius; x += 3) {
        cands.push([x + R(-1, 1), z + R(-1, 1)]);
      }
    }
    for (let i = cands.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [cands[i], cands[j]] = [cands[j], cands[i]];
    }
    let placed = 0;
    for (const [x, z] of cands) {
      const key = pick(weights);
      const ry = Math.floor(R(0, 4)) * Q;
      const info = field.get(key);
      const fp = footprint(info, ry);
      if (Math.hypot(Math.abs(x) + fp.hx, Math.abs(z) + fp.hz) > TOWN.radius - 6 || street(x, z, fp.hx, fp.hz)) {
        continue;
      }
      if (put(key, x, z, ry, { group: g, gap: 2.6, slope: 2.5, road: 2, y: L - 0.08, one: true })) {
        placed++;
        count(key);
      }
    }
    stats.townBuildings = placed * 2;
    // Palms round the square.
    for (let k = 0; k < 6; k++) {
      const a = (k / 12) * Math.PI * 2 + 0.26;
      put('palm', Math.cos(a) * 22, Math.abs(Math.sin(a) * 22) + 1, R(0, 6.28), { group: g, s: R(1.1, 1.5), y: L - 0.05, gap: 0.5, road: 1, one: true, fpR: 1.2 }) && count('palm');
    }
  }

  // ---------- oasis villages (A, and E turned round) ----------
  {
    const p = POINTS.find((q) => q.id === 'A');
    const g = 'village';
    const weights = { hutA: 2, hutB: 2, hutC: 2, mudHouseA: 2, mudHouseB: 2, arabHouse2: 2, archHuts: 1.5, sandHouse: 1.2, arabHouse: 1 };
    let n = 0;
    for (let i = 0; i < 400 && n < 16; i++) {
      const a = R(0, Math.PI * 2);
      const r = R(26, 95);
      const x = p.x + Math.cos(a) * r;
      const z = p.z + Math.sin(a) * r;
      const key = pick(weights);
      const ry = Math.floor(R(0, 4)) * Q + R(-0.05, 0.05);
      if (put(key, x, z, ry, { group: g, gap: 3, slope: 2.5, road: 3, wadi: true })) {
        n++;
        count(key);
      }
    }
    put('well', p.x + 18, p.z - 22, 0, { group: g, gap: 1.5, road: 2 }) && count('well');
    // The oasis: a palm grove round the village and beside it.
    let palms = 0;
    for (let i = 0; i < 600 && palms < 34; i++) {
      const a = R(0, Math.PI * 2);
      const r = R(10, 120);
      const x = p.x + Math.cos(a) * r;
      const z = p.z + Math.sin(a) * r;
      if (put('palm', x, z, R(0, 6.28), { group: g, s: R(0.9, 1.6), y: 'mid', gap: 2, road: 2, slope: 3, fpR: 1.2 })) {
        palms++;
        count('palm');
      }
    }
  }

  // ---------- ports (B, and D turned round) ----------
  {
    const quay = PORTS[0];
    const p = POINTS.find((q) => q.id === 'B');
    const g = 'port';
    const L = quay.level;
    // The ship alongside the quay, waterline at sea level.
    const ship = field.get('ship');
    put('ship', quay.x0 - ship.size.x / 2 - 3, (quay.z0 + quay.z1) / 2, 0, { group: g, y: WORLD.seaY + 11, water: true, noGo: false, road: -1, force: true });
    count('ship');
    // Cranes on the quay edge, booms over the water.
    put('craneKPP', quay.x0 + 10, quay.z0 + 60, Q, { group: g, y: L - 0.05, gap: 2, force: true });
    put('craneSokol', quay.x0 + 10, quay.z1 - 60, Q, { group: g, y: L - 0.05, gap: 2, force: true });
    count('crane');
    count('crane');
    // Container yard: blocks of stacks with aisles, 1-3 high.
    const cl = field.get('container').size;
    for (let bx = 0; bx < 2; bx++) {
      for (let bz = 0; bz < 4; bz++) {
        const x0 = quay.x0 + 36 + bx * 22;
        const z0 = quay.z0 + 30 + bz * 62;
        for (let i = 0; i < 2; i++) {
          for (let j = 0; j < 7; j++) {
            const x = x0 + i * (cl.x + 0.4);
            const z = z0 + j * (cl.z + 0.35);
            let key = rand() < 0.55 ? 'container' : 'containerRust';
            if (!put(key, x, z, 0, { group: g, y: L - 0.02, gap: 0.15, road: 2 })) {
              continue;
            }
            count('container');
            let top = L - 0.02 + field.get(key).size.y;
            const high = rand() < 0.45 ? 1 : 0;
            for (let h = 1; h <= high; h++) {
              key = rand() < 0.55 ? 'container' : 'containerRust';
              put(key, x, z, 0, { group: g, y: top, force: true, noTake: true });
              top += field.get(key).size.y;
              count('container');
            }
          }
        }
      }
    }
    // Harbour sheds and an oil tank behind the yard.
    const sheds = [['block', quay.x1 - 30, quay.z0 + 25, 0], ['sandHouse', quay.x1 - 25, quay.z1 - 22, Q], ['shanty', p.x + 40, p.z + 75, Q], ['oilTank', quay.x1 - 60, quay.z1 - 25, 0], ['oilTank', quay.x1 - 75, quay.z1 - 25, 0]];
    for (const [k, x, z, ry] of sheds) {
      put(k, x, z, ry, { group: g, gap: 2, slope: 3, road: 3 }) && count(k);
    }
    // Fishing boats pulled up in the shallows south of the quay.
    let boats = 0;
    for (let z = quay.z1 + 40; z < quay.z1 + 400 && boats < 6; z += R(30, 60)) {
      let x = westCoast(z) + 60;
      while (x > westCoast(z) - 200 && terrain.sample(x, z) > -0.6) {
        x -= 2;
      }
      if (terrain.sample(x, z) > -2.5) {
        put('fishingBoat', x, z, R(-0.4, 0.4) + Q, { group: g, y: WORLD.seaY - 0.35, water: true, road: 2, gap: 2 }) && boats++;
      }
    }
    stats.boats = boats * 2;
    // Driftwood along the beaches.
    let wood = 0;
    for (let i = 0; i < 900 && wood < 40; i++) {
      const z = R(-2200, 2200);
      const x = westCoast(z) + R(-10, 60);
      const h = terrain.sample(x, z);
      if (h > 0.4 && h < 2.8 && Math.abs(x) < 2350) {
        put('driftwood', x, z, R(0, 6.28), { group: 'beach:' + Math.floor(z / 400), y: h - 0.15, gap: 1, road: 3, s: R(0.7, 1.3) }) && wood++;
      }
    }
    stats.driftwood = wood * 2;
  }

  // ---------- refinery (Blue's flank, and Red's) ----------
  {
    const y0 = REFINERIES[0];
    const g = 'refinery';
    put('tanks', y0.x - 45, y0.z, 0, { group: g, gap: 2, slope: 3, road: 4 }) && count('tanks');
    put('tanks', y0.x + 20, y0.z + 5, Q, { group: g, gap: 2, slope: 3, road: 4 }) && count('tanks');
    for (let i = 0; i < 6; i++) {
      put('oilTank', y0.x + 75 + (i % 2) * 14, y0.z - 40 + Math.floor(i / 2) * 30, 0, { group: g, gap: 1.5, slope: 3, road: 4 }) && count('oilTank');
    }
    for (let i = 0; i < 12; i++) {
      const key = pick({ barrels: 3, crateBig: 2, pallets: 2, crateMed: 2 });
      put(key, R(y0.x - y0.hw + 10, y0.x + y0.hw - 10), R(y0.z - y0.hd + 8, y0.z + y0.hd - 8), Math.floor(R(0, 4)) * Q, { group: g, gap: 0.8, road: 3 }) && count(key);
    }
    // A fence round it, open on the side facing the road (west).
    const fl = field.get('fenceC').size.x;
    for (let x = y0.x - y0.hw; x < y0.x + y0.hw; x += fl + 0.05) {
      for (const z of [y0.z - y0.hd - 4, y0.z + y0.hd + 4]) {
        put(rand() < 0.5 ? 'fenceC' : 'fenceA', x + fl / 2, z, 0, { group: g, gap: 0, slope: 3, road: 2 }) && count('fence');
      }
    }
    for (let z = y0.z - y0.hd; z < y0.z + y0.hd; z += fl + 0.05) {
      put('fenceC', y0.x + y0.hw + 4, z + fl / 2, Q, { group: g, gap: 0, slope: 3, road: 2 }) && count('fence');
    }
    for (const [x, z] of [[y0.x - y0.hw - 10, y0.z - y0.hd - 10], [y0.x + y0.hw + 10, y0.z + y0.hd + 10]]) {
      put('watchtower', x, z, 0, { group: g, gap: 1, road: 3 }) && count('watchtower');
    }
  }

  // ---------- roadside cover: sandbag walls and barriers at the points ----------
  for (const p of POINTS) {
    if (p.id === 'D' || p.id === 'E') {
      continue; // copies of B and A
    }
    const g = 'cover';
    for (let k = 0; k < (p.kind === 'town' ? 4 : 6); k++) {
      const a = R(0, Math.PI * 2);
      const r = R(p.radius * 0.8, p.radius * 1.6);
      const x = p.x + Math.cos(a) * r;
      const z = p.kind === 'town' ? Math.abs(p.z + Math.sin(a) * r) + 12 : p.z + Math.sin(a) * r;
      const key = pick({ hesco: 2, wallLow: 2, wallLong: 1 });
      if (key === 'hesco') {
        // A short line of cages.
        const n = 3 + Math.floor(R(0, 3));
        const ry = R(0, Math.PI);
        let okAll = true;
        for (let i = 0; i < n && okAll; i++) {
          const w = field.get('hesco').size.x;
          okAll = put('hesco', x + Math.cos(ry) * i * w, z - Math.sin(ry) * i * w, ry, { group: g, gap: 0, slope: 1.5, road: 2 });
          okAll && count('hesco');
        }
      } else {
        put(key, x, z, R(0, Math.PI), { group: g, gap: 0.5, slope: 1.5, road: 2 }) && count(key);
      }
    }
  }

  // ---------- plants all over (Blue's half, then turned round) ----------
  {
    const half = WORLD.fineSize / 2 - 40;
    const cellOf = (x, z) => 'veg:' + Math.floor(x / 220) + ',' + Math.floor(z / 220);
    const n = terrain.nF;
    const zonesOut = (x, z) => {
      // Not in the town, on the quays or in the refineries (plants elsewhere are fine).
      if (Math.hypot(x, z) < TOWN.radius + 10) {
        return true;
      }
      for (const q of PORTS) {
        if (x > q.x0 - 5 && x < q.x1 + 5 && z > q.z0 - 5 && z < q.z1 + 5) {
          return true;
        }
      }
      for (const y of REFINERIES) {
        if (Math.abs(x - y.x) < y.hw + 10 && Math.abs(z - y.z) < y.hd + 10) {
          return true;
        }
      }
      for (const b of BASES) {
        if (x > b.core.x0 - 10 && x < b.core.x1 + 10 && z > b.core.z0 - 10 && z < b.core.z1 + 10) {
          return true;
        }
      }
      return false;
    };
    const scatter = (key, step, chance, opts) => {
      let c = 0;
      for (let z = 1; z < half; z += step) {
        for (let x = -half; x < half; x += step) {
          const px = x + R(0, step);
          const pz = z + R(0, step);
          const ch = chance(px, pz);
          if (ch <= 0 || rand() > ch || zonesOut(px, pz)) {
            continue;
          }
          const h = terrain.sample(px, pz);
          if (h < 1.2) {
            continue;
          }
          const small = opts.gap < 1;
          if (put(key, px, pz, R(0, 6.28), { group: cellOf(px, pz), y: h - 0.05, gap: opts.gap, road: opts.road, s: R(opts.s[0], opts.s[1]), noGo: true, slope: opts.slope, small, fpR: opts.fpR })) {
            c++;
          }
        }
      }
      stats[key] = (stats[key] || 0) + c * 2;
    };
    // Scrub gathers in hollows and wadis, thins out on gravel plains.
    const nearWadi = (x, z) => 1 - smoothstep(WADI.floor, 70, terrain.wadiDist(x, z));
    const patchy = (x, z) => smoothstep(-0.2, 0.5, n(x / 90, z / 90));
    // Trees first (by their trunks, so canopies may overhang), then the low plants round them.
    scatter('acacia', 50, (x, z) => 0.05 + 0.18 * nearWadi(x, z), { gap: 3, road: 5, s: [0.8, 1.25], slope: 4, fpR: 1.5 });
    scatter('palm', 45, (x, z) => 0.35 * nearWadi(x, z) * (1 - smoothstep(900, 1500, Math.abs(x))), { gap: 2, road: 3, s: [0.9, 1.5], slope: 4, fpR: 1.2 });
    scatter('agave', 26, (x, z) => 0.05 + 0.12 * patchy(z, x), { gap: 0.5, road: 2, s: [0.7, 1.3] });
    scatter('sagebrush', 10, (x, z) => 0.08 + 0.22 * patchy(x, z) + 0.35 * nearWadi(x, z), { gap: 0.2, road: 1.5, s: [0.9, 2.0] });
    scatter('dryGrass', 9, (x, z) => 0.06 + 0.18 * patchy(-x, z) + 0.4 * nearWadi(x, z), { gap: 0.1, road: 1, s: [0.8, 1.4] });
  }

  return stats;
}
