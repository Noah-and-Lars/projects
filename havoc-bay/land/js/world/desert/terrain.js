// Desert terrain: one height function, baked into two heightmaps like the battleground's.
//   fine:   4.8 x 4.8 km round the battle zone, 5 m cells (ground units, physics, close rendering)
//   coarse: the whole 20 x 20 km world, 40 m cells (far rendering, jets later)
// Layers: the coast (beaches, some cliffs, the sea floor), rolling sand and gravel inland,
// rocky ridges, levelled areas (bases, villages, ports, the old town's hill), wadis, roads.
// Further out: dune fields, flat-topped mesas and mountains on the horizon.
// The height function is point-symmetric about the centre so neither team has better ground.

import { makeNoise2D, fbm, smoothstep, clamp, lerp } from '../../core/mathx.js';
import { smoothPoints, LineIndex } from '../polyline.js';
import {
  WORLD,
  BASES,
  POINTS,
  PORTS,
  TOWN,
  RIDGES_BLUE,
  WADIS,
  WADI,
  REFINERIES,
  eastCoast,
  allRoads,
} from './layout.js';

const SEA = WORLD.seaY;
const ROAD_FADE = 16;
const MAX_GRADE = 0.1;
const TRACK_GRADE = 0.13;

export const DESERT_CONST = { SEA, ROAD_FADE, MAX_GRADE };

function segDist(x, z, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  let t = ((x - ax) * abx + (z - az) * abz) / (abx * abx + abz * abz);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(x - (ax + abx * t), z - (az + abz * t));
}

function rectDist(r, x, z) {
  const dx = Math.max(r.x0 - x, 0, x - r.x1);
  const dz = Math.max(r.z0 - z, 0, z - r.z1);
  return Math.hypot(dx, dz);
}

// Signed distance inland from the east coast (negative out at sea), from the coast's slope.
function eastInland(x, z) {
  const e = eastCoast(z);
  const de = (eastCoast(z + 5) - eastCoast(z - 5)) / 10;
  return (e - x) / Math.sqrt(1 + de * de);
}

export class DesertTerrain {
  constructor(seed) {
    this.nA = makeNoise2D(seed);
    this.nB = makeNoise2D(seed + 11);
    this.nC = makeNoise2D(seed + 23);
    this.nD = makeNoise2D(seed + 31);
    this.nF = makeNoise2D(seed + 37);

    this.fineN = WORLD.fineSize / WORLD.fineCell;
    this.fineHalf = WORLD.fineSize / 2;
    this.coarseN = WORLD.size / WORLD.coarseCell;
    this.coarseHalf = WORLD.size / 2;

    this.zoneW = 0;
    this.buildWadis();
    this.buildZones();
    this.buildRoads();
  }

  // No war damage on this map yet (the shared road mesh asks).
  damageAt() {
    return 0;
  }

  // ---------- the height function, in layers ----------

  // Distance inland to the nearest coast (negative at sea). Symmetric: the west coast is the
  // east coast turned round.
  inland(x, z) {
    return Math.min(eastInland(x, z), eastInland(-x, -z));
  }

  // Rolling sand and gravel: long low swells with smaller ripples on top.
  swellHalf(x, z) {
    let h = fbm(this.nA, x / 1100, z / 1100, 4) * 17;
    h += fbm(this.nB, x / 300, z / 300, 3) * 5.5;
    h += this.nC(x / 70, z / 70) * 0.6;
    // Patches of low dunes: sharp-crested waves a few metres high.
    const patch = smoothstep(0.05, 0.4, this.nD(x / 900 + 3.3, z / 900 - 7.1));
    if (patch > 0) {
      const wx = x + this.nA(x / 500, z / 500) * 120;
      const wz = z + this.nB(x / 500, z / 500) * 120;
      const ridge = 1 - Math.abs(this.nC(wx / 150 + 11, wz / 70 - 5));
      h += ridge * ridge * 5 * patch;
    }
    return h;
  }

  ridges(x, z) {
    let h = 0;
    for (const r of RIDGES_BLUE) {
      for (const k of [1, -1]) {
        const d = segDist(x * k, z * k, r.ax, r.az, r.bx, r.bz);
        if (d < r.w * 3) {
          const t = d / r.w;
          h += r.h * Math.exp(-t * t);
        }
      }
    }
    if (h > 0.5) {
      // Rocky, uneven crests.
      h *= 1 + 0.18 * (this.nC(x / 45, z / 45) + this.nC(-x / 45, -z / 45));
    }
    return h;
  }

  // The coast's profile at distance d inland: sea floor, beach, low cliffs in places.
  coastProfile(x, z, d) {
    // Cliffs where this low-frequency noise is high (symmetric).
    const cn = 0.5 * (this.nD(x / 800, z / 800) + this.nD(-x / 800, -z / 800));
    const cliff = smoothstep(0.12, 0.38, cn);
    if (d < -40) {
      const floor = -1.2 + (d + 40) * (0.05 + cliff * 0.04);
      return Math.max(-30, floor);
    }
    const beach = lerp(-1.2, 2.2, smoothstep(-40, 70, d));
    const cliffTop = lerp(-3, 11, smoothstep(-6, 30, d));
    return lerp(beach, Math.max(beach, cliffTop), cliff);
  }

  // Out in the open desert (outside the battle area): dune fields, mesas, mountains.
  farDesert(x, z, r) {
    let h = 0;
    const far = smoothstep(2600, 5200, r);
    if (far <= 0) {
      return 0;
    }
    // Dune ridges: sharp-crested waves, warped so they wander.
    const wx = x + this.nA(x / 2400, z / 2400) * 600;
    const wz = z + this.nB(x / 2400, z / 2400) * 600;
    const ridge = 1 - Math.abs(this.nC(wx / 650, wz / 260));
    const duneField = smoothstep(-0.1, 0.35, this.nD(x / 3500 + 4.2, z / 3500 - 1.3));
    h += ridge * ridge * 26 * duneField;
    // Flat-topped mesas with a step half way up.
    const m = fbm(this.nB, x / 2300 + 9.1, z / 2300 + 2.7, 3);
    const mesa = smoothstep(0.26, 0.31, m) * 55 + smoothstep(0.44, 0.48, m) * 45;
    h += mesa * (1 - duneField * 0.7);
    // Mountains on the horizon.
    const edge = smoothstep(6500, 9800, r);
    if (edge > 0) {
      h += edge * (90 + (fbm(this.nA, x / 1800 - 3.1, z / 1800 + 5.5, 5) * 0.5 + 0.5) * 380);
    }
    return h * far;
  }

  natural(x, z) {
    const d = this.inland(x, z);
    let h = this.coastProfile(x, z, d);
    if (d > -60) {
      // Inland the ground rises gently towards the middle of the isthmus.
      const land = smoothstep(-60, 140, d);
      const rise = 14 * smoothstep(60, 1300, d);
      const swell = 0.5 * (this.swellHalf(x, z) + this.swellHalf(-x, -z)) * smoothstep(20, 400, d);
      const r = Math.hypot(x, z);
      h += land * (rise + swell + this.ridges(x, z) + this.farDesert(x, z, r));
    }
    return h;
  }

  withZones(x, z, h) {
    let strongest = 0;
    for (const zn of this.zones) {
      const d = zn.rect ? rectDist(zn.rect, x, z) : Math.hypot(x - zn.x, z - zn.z) - zn.r;
      if (d < zn.fade) {
        const w = 1 - smoothstep(0, zn.fade, d);
        h = lerp(h, zn.h, w);
        if (w > strongest) {
          strongest = w;
        }
      }
    }
    this.zoneW = strongest;
    return h;
  }

  wadiDist(x, z) {
    const hit = this.wadiIndex.nearest(x, z, WADI.floor + WADI.bank + 4);
    return hit ? hit.d : Infinity;
  }

  // A dry river bed: flat floor, sloping banks.
  carveWadi(h, d) {
    if (d >= WADI.floor + WADI.bank) {
      return h;
    }
    const k = d < WADI.floor ? 1 : 1 - smoothstep(WADI.floor, WADI.floor + WADI.bank, d);
    // Near the coast the bed runs out onto the beach instead of flooding inland.
    return Math.max(h - WADI.depth * k, Math.min(h, SEA + 0.6));
  }

  // Ground before roads are cut in (used for road profiles).
  beforeRoads(x, z) {
    const h = this.withZones(x, z, this.natural(x, z));
    // Levelled areas aren't cut by wadis (they keep clear of them anyway).
    return this.zoneW > 0.5 ? h : this.carveWadi(h, this.wadiDist(x, z));
  }

  heightAt(x, z) {
    let h = this.beforeRoads(x, z);
    const r = this.roadIndex.nearest(x, z, ROAD_FADE);
    if (r) {
      const road = r.line;
      const half = road.width / 2;
      const w = 1 - smoothstep(half + 1, ROAD_FADE, r.d);
      const rh = lerp(road.h[r.seg], road.h[r.seg + 1], r.t);
      h = lerp(h, rh, w);
    }
    return h;
  }

  // ---------- wadis ----------

  buildWadis() {
    this.wadiPts = WADIS.map((w) => smoothPoints(w, 24, 6));
    this.wadiIndex = new LineIndex(60);
    for (const pts of this.wadiPts) {
      this.wadiIndex.add({ pts });
    }
  }

  // Water surface height at (x, z), or null on dry land. The sea is wherever the baked
  // ground is below sea level.
  waterAt(x, z) {
    return this.sample(x, z) < SEA - 0.15 ? SEA : null;
  }

  // ---------- levelled areas ----------

  buildZones() {
    const z = [];
    for (const b of BASES) {
      const h = this.natural(b.center.x, b.center.z);
      b.level = h;
      z.push({ rect: b.core, fade: 70, h, name: 'base-core' });
      z.push({ rect: b.apron, fade: 70, h, name: 'base-apron' });
      const rw = b.runway;
      z.push({ rect: { x0: rw.x0 - 60, x1: rw.x1 + 60, z0: rw.z - 45, z1: rw.z + 45 }, fade: 90, h, name: 'runway' });
    }
    for (const y of REFINERIES) {
      const h = this.natural(y.x, y.z);
      y.level = h;
      z.push({ rect: { x0: y.x - y.hw, x1: y.x + y.hw, z0: y.z - y.hd, z1: y.z + y.hd }, fade: 60, h, name: 'refinery' });
    }
    for (const p of PORTS) {
      z.push({ rect: p, fade: 28, h: p.level, name: 'port' });
    }
    for (const p of POINTS) {
      if (p.kind === 'town') {
        p.level = this.natural(p.x, p.z) + TOWN.rise;
        z.push({ x: p.x, z: p.z, r: TOWN.radius, fade: TOWN.fade, h: p.level, name: 'town' });
      } else if (p.kind === 'village') {
        p.level = this.natural(p.x, p.z);
        z.push({ x: p.x, z: p.z, r: 70, fade: 60, h: p.level, name: 'village' });
      } else {
        p.level = PORTS[0].level;
      }
    }
    this.zones = z;
  }

  // ---------- roads ----------

  buildRoads() {
    const roads = allRoads().map((r) => {
      const pts = smoothPoints(r.pts, 20, 2);
      return { ...r, pts, h: new Float32Array(pts.length), bridge: new Uint8Array(pts.length), ford: new Uint8Array(pts.length) };
    });

    // Raw profile: the ground along the road, smoothed. Where a road meets a wadi it dips
    // down and across (grade-limited), like a desert road's dip crossing.
    for (const road of roads) {
      const n = road.pts.length;
      const raw = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        raw[i] = Math.max(SEA + 1.2, this.beforeRoads(road.pts[i].x, road.pts[i].z));
      }
      const win = 20;
      for (let i = 0; i < n; i++) {
        let sum = 0;
        let cnt = 0;
        for (let j = Math.max(0, i - win); j <= Math.min(n - 1, i + win); j++) {
          sum += raw[j];
          cnt++;
        }
        road.h[i] = sum / cnt;
      }
    }

    // Where roads meet, they meet at one height.
    const nodes = new Map();
    const nodeKey = (p) => Math.round(p.x / 4) + ',' + Math.round(p.z / 4);
    for (const road of roads) {
      for (const end of [0, road.pts.length - 1]) {
        const k = nodeKey(road.pts[end]);
        if (!nodes.has(k)) {
          nodes.set(k, { sum: 0, n: 0 });
        }
        const nd = nodes.get(k);
        nd.sum += road.h[end];
        nd.n++;
      }
    }
    for (const road of roads) {
      const pinned = new Uint8Array(road.pts.length);
      for (const end of [0, road.pts.length - 1]) {
        const nd = nodes.get(nodeKey(road.pts[end]));
        road.h[end] = nd.sum / nd.n;
        pinned[end] = 1;
      }
      road.pinned = pinned;
      this.limitGrade(road, pinned);
    }

    this.roads = roads;
    this.roadIndex = new LineIndex(32);
    for (const road of roads) {
      this.roadIndex.add(road);
    }
    // No bridges on this map (kept for the shared road and check code).
    this.bridges = [];
    this.notBridge = null;
  }

  limitGrade(road, pinned) {
    const n = road.pts.length;
    const hs = road.h;
    const grade = road.track ? TRACK_GRADE : MAX_GRADE;
    const step = (i) => Math.hypot(road.pts[i].x - road.pts[i - 1].x, road.pts[i].z - road.pts[i - 1].z);
    for (let pass = 0; pass < 6; pass++) {
      for (let i = 1; i < n; i++) {
        if (!pinned[i]) {
          const m = grade * step(i);
          hs[i] = clamp(hs[i], hs[i - 1] - m, hs[i - 1] + m);
        }
      }
      for (let i = n - 2; i >= 0; i--) {
        if (!pinned[i]) {
          const m = grade * step(i + 1);
          hs[i] = clamp(hs[i], hs[i + 1] - m, hs[i + 1] + m);
        }
      }
    }
  }

  // ---------- baking ----------

  bake(onProgress) {
    const n = this.fineN;
    const half = this.fineHalf;
    const cell = WORLD.fineCell;
    const fine = new Float32Array((n + 1) * (n + 1));
    for (let iz = 0; iz <= n; iz++) {
      const z = -half + iz * cell;
      for (let ix = 0; ix <= n; ix++) {
        fine[iz * (n + 1) + ix] = this.heightAt(-half + ix * cell, z);
      }
      if (onProgress && iz % 100 === 0) {
        onProgress(iz / n);
      }
    }
    this.fine = fine;

    const cn = this.coarseN;
    const ch = this.coarseHalf;
    const cc = WORLD.coarseCell;
    const coarse = new Float32Array((cn + 1) * (cn + 1));
    for (let iz = 0; iz <= cn; iz++) {
      const z = -ch + iz * cc;
      for (let ix = 0; ix <= cn; ix++) {
        const x = -ch + ix * cc;
        if (Math.abs(x) <= half && Math.abs(z) <= half) {
          coarse[iz * (cn + 1) + ix] = this.sampleFine(x, z);
        } else {
          coarse[iz * (cn + 1) + ix] = this.heightAt(x, z);
        }
      }
    }
    this.coarse = coarse;
  }

  sampleFine(x, z) {
    const n = this.fineN;
    const cell = WORLD.fineCell;
    const fx = clamp((x + this.fineHalf) / cell, 0, n - 1e-6);
    const fz = clamp((z + this.fineHalf) / cell, 0, n - 1e-6);
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const w = n + 1;
    const h = this.fine;
    const a = h[iz * w + ix];
    const b = h[iz * w + ix + 1];
    const c = h[(iz + 1) * w + ix];
    const d = h[(iz + 1) * w + ix + 1];
    // Same split as the mesh: diagonal from (ix+1, iz) to (ix, iz+1).
    if (tx + tz <= 1) {
      return a + (b - a) * tx + (c - a) * tz;
    }
    return d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
  }

  sampleCoarse(x, z) {
    const n = this.coarseN;
    const cell = WORLD.coarseCell;
    const fx = clamp((x + this.coarseHalf) / cell, 0, n - 1e-6);
    const fz = clamp((z + this.coarseHalf) / cell, 0, n - 1e-6);
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const w = n + 1;
    const h = this.coarse;
    return lerp(
      lerp(h[iz * w + ix], h[iz * w + ix + 1], tx),
      lerp(h[(iz + 1) * w + ix], h[(iz + 1) * w + ix + 1], tx),
      tz,
    );
  }

  // Baked height anywhere in the world.
  sample(x, z) {
    if (Math.abs(x) < this.fineHalf && Math.abs(z) < this.fineHalf) {
      return this.sampleFine(x, z);
    }
    return this.sampleCoarse(x, z);
  }

  // Coarse heights for physics, with the fine area pushed far down so only the fine
  // heightfield is touched there.
  coarseForPhysics() {
    const cn = this.coarseN;
    const ch = this.coarseHalf;
    const cc = WORLD.coarseCell;
    const out = new Float32Array(this.coarse);
    for (let iz = 0; iz <= cn; iz++) {
      const z = -ch + iz * cc;
      for (let ix = 0; ix <= cn; ix++) {
        const x = -ch + ix * cc;
        if (Math.abs(x) < this.fineHalf && Math.abs(z) < this.fineHalf) {
          out[iz * (cn + 1) + ix] = -300;
        }
      }
    }
    return out;
  }

  // ---------- ground colours ----------

  colorAt(x, z, h, ny, out) {
    const nF = this.nF;
    const nB = this.nB;
    // Sand, with drifts of paler and redder sand and patches of gravel plain.
    set(out, SAND);
    const drift = nB(x / 260 + 1.7, z / 260 - 4.1);
    if (drift > 0) {
      mix(out, PALE, drift * 0.7);
    } else {
      mix(out, RED, -drift * 0.55);
    }
    const gravel = smoothstep(0.05, 0.4, this.nD(x / 420 - 2.2, z / 420 + 6.3));
    if (gravel > 0) {
      mix(out, GRAVEL, gravel * 0.85);
      // Darker stony patches on the gravel plains.
      const stones = smoothstep(0.1, 0.5, nF(x / 60 + 5.5, z / 60 - 2.5));
      mix(out, STONES, stones * gravel * 0.6);
    }
    // Dry scrub dotted about (darker, a little olive), thicker in hollows.
    const scrub = smoothstep(0.35, 0.8, nF(x / 18, z / 18) * 0.8 + nF(x / 70, z / 70) * 0.5);
    if (scrub > 0) {
      mix(out, SCRUB, scrub * 0.4);
    }
    const wear = nF(x / 22, z / 22) * 0.05;
    out.r *= 1 + wear;
    out.g *= 1 + wear;
    out.b *= 1 + wear;

    // Packed earth at the bases, villages, ports and the town.
    let packed = 0;
    for (const zn of this.zones) {
      const d = zn.rect ? rectDist(zn.rect, x, z) : Math.hypot(x - zn.x, z - zn.z) - zn.r;
      if (d < zn.fade * 0.5) {
        packed = Math.max(packed, 1 - smoothstep(0, zn.fade * 0.5, d));
      }
    }
    if (packed > 0) {
      mix(out, PACKED, packed * 0.8);
    }
    // Wadi floors: pale gravel and dried mud; darker banks.
    const dw = this.wadiDist(x, z);
    if (dw < WADI.floor + WADI.bank) {
      mix(out, dw < WADI.floor ? WADI_FLOOR : WADI_BANK, (1 - smoothstep(WADI.floor - 2, WADI.floor + WADI.bank, dw)) * 0.85);
    }
    // Road verges.
    const road = this.roadIndex.nearest(x, z, ROAD_FADE);
    if (road) {
      mix(out, VERGE, (1 - smoothstep(road.line.width / 2, ROAD_FADE, road.d)) * 0.7);
    }
    // Steep ground is rock; the far mesas and mountains are redder.
    const r = Math.hypot(x, z);
    const steep = 1 - smoothstep(0.7, 0.9, ny);
    mix(out, r > 2600 ? MESA : ROCK, steep * 0.85);
    // The shore: a band of pale beach, wet sand at the water's edge, the sea bed below.
    if (h < 3.2) {
      mix(out, BEACH, (1 - smoothstep(1.6, 3.2, h)) * 0.8 * (1 - steep));
    }
    if (h < 0.6) {
      mix(out, WET, 1 - smoothstep(-0.4, 0.6, h));
    }
    if (h < -0.4) {
      mix(out, SEABED, smoothstep(-0.4, -6, h));
    }
    return out;
  }
}

// Screen (sRGB) colours, converted to linear light below.
const SAND = [0.8, 0.67, 0.49];
const PALE = [0.87, 0.78, 0.62];
const RED = [0.76, 0.56, 0.38];
const GRAVEL = [0.6, 0.52, 0.42];
const STONES = [0.42, 0.36, 0.3];
const SCRUB = [0.46, 0.44, 0.31];
const PACKED = [0.69, 0.6, 0.48];
const WADI_FLOOR = [0.86, 0.79, 0.66];
const WADI_BANK = [0.62, 0.52, 0.4];
const VERGE = [0.7, 0.61, 0.48];
const ROCK = [0.56, 0.45, 0.35];
const MESA = [0.66, 0.44, 0.3];
const BEACH = [0.9, 0.83, 0.68];
const WET = [0.6, 0.52, 0.41];
const SEABED = [0.55, 0.6, 0.52];

for (const c of [SAND, PALE, RED, GRAVEL, STONES, SCRUB, PACKED, WADI_FLOOR, WADI_BANK, VERGE, ROCK, MESA, BEACH, WET, SEABED]) {
  for (let i = 0; i < 3; i++) {
    c[i] = Math.pow(c[i], 2.2);
  }
}

function set(out, c) {
  out.r = c[0];
  out.g = c[1];
  out.b = c[2];
}

function mix(out, c, t) {
  out.r += (c[0] - out.r) * t;
  out.g += (c[1] - out.g) * t;
  out.b += (c[2] - out.b) * t;
}
