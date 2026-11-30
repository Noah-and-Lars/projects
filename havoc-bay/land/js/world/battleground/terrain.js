// Battleground terrain: one height function, baked into two heightmaps.
//   fine:   6 x 6 km around the battle zone, 5 m cells (ground units, physics, close rendering)
//   coarse: the whole 20 x 20 km world, 40 m cells (far rendering, jets later)
// The height function is point-symmetric about the centre so neither team has better ground.

import { makeNoise2D, fbm, smoothstep, clamp, lerp } from '../../core/mathx.js';
import { smoothPoints, resample, LineIndex } from '../polyline.js';
import { WORLD, BASES, POINTS, RIVER, FORDS, WOODS, INDUSTRY, allRoads } from './layout.js';
import { fieldAt, hedgeDistance, WOODLAND } from './fields.js';
import { damageAt, makeCraters } from './war.js';

const WATER = WORLD.waterY;
const BANK = WATER + 2.2;
const DECK = BANK + 0.8;
const ROAD_FADE = 16;
const MAX_GRADE = 0.1;
const TRACK_GRADE = 0.13;
const BRIDGE_PAD = 7;
const BANK_H = 0.75;
const FORD_DEPTH = 0.75;
const FORD_BANK = 40;
const FORD_REACH = 45;

const RIDGES = [
  { ax: -1950, az: 950, bx: -850, bz: 620, h: 16, w: 170 },
  { ax: 700, az: 900, bx: 1500, bz: 1250, h: 12, w: 150 },
  { ax: -2100, az: 1700, bx: -1300, bz: 2050, h: 18, w: 140 },
];

export const TERRAIN_CONST = { WATER, BANK, DECK, ROAD_FADE, MAX_GRADE };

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

export class BattleTerrain {
  constructor(seed) {
    this.nA = makeNoise2D(seed);
    this.nB = makeNoise2D(seed + 11);
    this.nC = makeNoise2D(seed + 23);
    this.nF = makeNoise2D(seed + 37);

    this.fineN = WORLD.fineSize / WORLD.fineCell;
    this.fineHalf = WORLD.fineSize / 2;
    this.coarseN = WORLD.size / WORLD.coarseCell;
    this.coarseHalf = WORLD.size / 2;

    this.field = {};
    this.zoneW = 0;
    this.buildRiver();
    this.buildZones();
    this.buildRoads();
    // Shell craters (they keep clear of roads, spawns and the river).
    this.craters = makeCraters(this);
  }

  damageAt(x, z) {
    return damageAt(this, x, z);
  }

  // ---------- the height function, in layers ----------

  noiseHalf(x, z) {
    let h = fbm(this.nA, x / 1500, z / 1500, 4) * 56;
    h += fbm(this.nB, x / 380, z / 380, 3) * 13;
    h += this.nC(x / 90, z / 90) * 1.1;
    return h;
  }

  ridges(x, z) {
    let h = 0;
    for (const r of RIDGES) {
      const d1 = segDist(x, z, r.ax, r.az, r.bx, r.bz);
      const d2 = segDist(-x, -z, r.ax, r.az, r.bx, r.bz);
      h += r.h * (Math.exp(-(d1 / r.w) * (d1 / r.w)) + Math.exp(-(d2 / r.w) * (d2 / r.w)));
    }
    return h;
  }

  natural(x, z) {
    let h = 32 + 0.5 * (this.noiseHalf(x, z) + this.noiseHalf(-x, -z)) + this.ridges(x, z);
    const r = Math.hypot(x, z);
    if (r > 4000) {
      const m = smoothstep(4000, 9500, r);
      h += m * (50 + (fbm(this.nA, x / 2600 + 7.1, z / 2600 - 3.3, 4) * 0.5 + 0.5) * 220);
    }
    return h;
  }

  withZones(x, z, h) {
    let strongest = 0;
    for (const zn of this.zones) {
      let d;
      if (zn.rect) {
        d = rectDist(zn.rect, x, z);
      } else {
        d = Math.hypot(x - zn.x, z - zn.z) - zn.r;
      }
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

  // Distance to the river centre line (exact near the river, rough far from it).
  riverDist(x, z) {
    const rough = this.roughRiver(x, z);
    if (rough > RIVER.valley + 60) {
      return rough;
    }
    const hit = this.riverIndex.nearest(x, z, RIVER.valley + 80);
    return hit ? hit.d : rough;
  }

  withValley(x, z, h, d) {
    if (d < RIVER.valley) {
      const w = 1 - smoothstep(40, RIVER.valley, d);
      const target = BANK + 0.8 + d * 0.012;
      h = lerp(h, target, w * 0.9);
    }
    return h;
  }

  // River bed profile at distance d from the centre line. At a ford (fw = 1) the water is
  // shallow and the banks run out long and gentle so vehicles can drive down and across.
  channel(d, fw) {
    const hw = RIVER.halfWidth;
    const depth = lerp(RIVER.depth, FORD_DEPTH, fw || 0);
    const bw = lerp(RIVER.bankWidth, FORD_BANK, fw || 0);
    if (d < hw) {
      const k = d / hw;
      return WATER - depth + (depth - 0.3) * k * k;
    }
    if (d < hw + bw) {
      return lerp(WATER - 0.3, BANK, smoothstep(hw, hw + bw, d));
    }
    return Infinity;
  }

  // Round each ford the land falls gently towards the water (a shallow bowl, about 9% at
  // most), so the way down to the crossing is a long slope rather than a drop.
  fordApproach(x, z, h) {
    for (const f of this.fords) {
      const d = Math.hypot(x - f.x, z - f.z);
      if (d < 380) {
        const bowl = BANK + 0.4 + Math.max(0, d - 62) * 0.09;
        const w = 1 - smoothstep(250, 380, d);
        h = lerp(h, Math.min(h, bowl), w);
      }
    }
    return h;
  }

  // 1 on the crossing line of a ford, falling off along the river (not away from it, so the
  // bank keeps the same gentle slope all the way up).
  // Ground height h carved by the river at distance d: the bank rises from the water's edge
  // to meet whatever ground is beside it (no ledge at the top).
  carve(h, d, fw) {
    const hw = RIVER.halfWidth;
    const depth = lerp(RIVER.depth, FORD_DEPTH, fw || 0);
    const bw = lerp(RIVER.bankWidth, FORD_BANK, fw || 0);
    if (d < hw) {
      const k = d / hw;
      return Math.min(h, WATER - depth + (depth - 0.3) * k * k);
    }
    if (d < hw + bw) {
      return Math.min(h, lerp(WATER - 0.3, h, smoothstep(hw, hw + bw, d)));
    }
    return h;
  }

  fordWeight(x, z) {
    let w = 0;
    for (const f of this.fords) {
      const dx = x - f.x;
      const dz = z - f.z;
      if (Math.abs(dx) > 200 || Math.abs(dz) > 200) {
        continue;
      }
      const along = dx * f.ux + dz * f.uz;
      w = Math.max(w, Math.exp(-(along / FORD_REACH) * (along / FORD_REACH)));
    }
    return w;
  }

  // Inside one of the big woods?
  woodAt(x, z) {
    for (const w of WOODS) {
      const c = Math.cos(w.ang);
      const sn = Math.sin(w.ang);
      const dx = x - w.x;
      const dz = z - w.z;
      const u = dx * c - dz * sn;
      const v = dx * sn + dz * c;
      if (Math.abs(u) < w.hw && Math.abs(v) < w.hd) {
        return true;
      }
    }
    return false;
  }

  // Ground before roads are cut in (used for road profiles).
  beforeRoads(x, z) {
    const d = this.riverDist(x, z);
    return this.fordApproach(x, z, this.withValley(x, z, this.withZones(x, z, this.natural(x, z)), d));
  }

  heightAt(x, z) {
    const d = this.riverDist(x, z);
    let h = this.fordApproach(x, z, this.withValley(x, z, this.withZones(x, z, this.natural(x, z)), d));
    const r = this.roadIndex.nearest(x, z, ROAD_FADE, this.notBridge);
    h += this.bank(x, z, r, d);
    h += this.craters.height(x, z);
    if (r) {
      const road = r.line;
      const half = road.width / 2;
      const w = 1 - smoothstep(half + 1, ROAD_FADE, r.d);
      const rh = lerp(road.h[r.seg], road.h[r.seg + 1], r.t);
      h = lerp(h, rh, w);
    }
    return this.carve(h, d, this.fordWeight(x, z));
  }

  // Earth bank under a hedgerow: a 0.75 m ridge about 4 m wide, kept off roads, villages,
  // bases and the river (where there are no hedges either; see hedgeMask).
  bank(x, z, road, riverD) {
    if (Math.abs(x) > this.fineHalf - 20 || Math.abs(z) > this.fineHalf - 20) {
      return 0;
    }
    if (this.zoneW > 0.02 || riverD < 70) {
      return 0;
    }
    const f = fieldAt(x, z, this.field);
    if (f.eu > 3 && f.ev > 3) {
      return 0;
    }
    const hd = hedgeDistance(f);
    if (hd > 2.6) {
      return 0;
    }
    let k = 1 - smoothstep(0.7, 2.6, hd);
    if (road) {
      k *= smoothstep(10, ROAD_FADE, road.d);
    }
    k *= smoothstep(70, 100, riverD);
    return BANK_H * k;
  }

  // 1 where a hedge may stand at (x, z), 0 where it mustn't (roads, villages, bases, river).
  hedgeMask(x, z) {
    if (Math.abs(x) > this.fineHalf - 20 || Math.abs(z) > this.fineHalf - 20) {
      return 0;
    }
    this.withZones(x, z, 0);
    if (this.zoneW > 0.02) {
      return 0;
    }
    if (this.riverDist(x, z) < 100) {
      return 0;
    }
    const r = this.roadIndex.nearest(x, z, ROAD_FADE + 2);
    if (r && r.d < 12) {
      return 0;
    }
    return 1;
  }

  // ---------- river ----------

  buildRiver() {
    this.riverPts = smoothPoints(RIVER.control, 24, 20);
    // Each ford sits on the river centre line at its x.
    this.fords = FORDS.map((f) => {
      let bi = 0;
      this.riverPts.forEach((p, i) => {
        if (Math.abs(p.x - f.x) < Math.abs(this.riverPts[bi].x - f.x)) {
          bi = i;
        }
      });
      const a = this.riverPts[Math.max(0, bi - 1)];
      const b = this.riverPts[Math.min(this.riverPts.length - 1, bi + 1)];
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return { x: this.riverPts[bi].x, z: this.riverPts[bi].z, ux: (b.x - a.x) / l, uz: (b.z - a.z) / l };
    });
    this.riverIndex = new LineIndex(100);
    this.riverIndex.add({ pts: this.riverPts });
    // A 40 m grid of rough distances so far-away points skip the exact search.
    const step = 40;
    const n = Math.ceil(WORLD.size / step) + 1;
    this.roughStep = step;
    this.roughN = n;
    this.rough = new Float32Array(n * n);
    const coarse = resample(this.riverPts, 200);
    for (let iz = 0; iz < n; iz++) {
      const z = -WORLD.size / 2 + iz * step;
      for (let ix = 0; ix < n; ix++) {
        const x = -WORLD.size / 2 + ix * step;
        let best = Infinity;
        for (let k = 0; k < coarse.length - 1; k++) {
          const a = coarse[k];
          const b = coarse[k + 1];
          const dd = segDist(x, z, a.x, a.z, b.x, b.z);
          if (dd < best) {
            best = dd;
          }
        }
        this.rough[iz * n + ix] = best;
      }
    }
  }

  roughRiver(x, z) {
    const s = this.roughStep;
    const n = this.roughN;
    const fx = clamp((x + WORLD.size / 2) / s, 0, n - 1.001);
    const fz = clamp((z + WORLD.size / 2) / s, 0, n - 1.001);
    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;
    const r = this.rough;
    const a = r[iz * n + ix];
    const b = r[iz * n + ix + 1];
    const c = r[(iz + 1) * n + ix];
    const d = r[(iz + 1) * n + ix + 1];
    // The rough line is drawn with 200 m chords, so allow for its error.
    return lerp(lerp(a, b, tx), lerp(c, d, tx), tz) - 25;
  }

  waterAt(x, z) {
    const d = this.riverDist(x, z);
    return d < RIVER.halfWidth + RIVER.bankWidth * 0.5 ? WATER : null;
  }

  // ---------- flattened areas ----------

  buildZones() {
    const z = [];
    for (const b of BASES) {
      const h = this.natural(b.center.x, b.center.z);
      b.level = h;
      z.push({ rect: b.core, fade: 70, h, name: 'base-core' });
      z.push({ rect: b.apron, fade: 70, h, name: 'base-apron' });
      const rw = b.runway;
      z.push({
        rect: { x0: rw.x0 - 40, x1: rw.x1 + 40, z0: rw.z - 45, z1: rw.z + 45 },
        fade: 80,
        h,
        name: 'runway',
      });
    }
    for (const y of INDUSTRY) {
      const h = this.natural(y.x, y.z);
      y.level = h;
      z.push({ rect: { x0: y.x - y.hw, x1: y.x + y.hw, z0: y.z - y.hd, z1: y.z + y.hd }, fade: 60, h, name: 'industry' });
    }
    for (const p of POINTS) {
      if (p.kind === 'town') {
        p.level = BANK + 2.2;
        z.push({ x: p.x, z: p.z, r: 230, fade: 120, h: p.level, name: 'town' });
      } else {
        p.level = this.natural(p.x, p.z);
        z.push({ x: p.x, z: p.z, r: 75, fade: 70, h: p.level, name: 'village' });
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

    // Raw profile: the ground along the road, smoothed. Bridge spans sit at deck height.
    for (const road of roads) {
      const n = road.pts.length;
      const raw = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const p = road.pts[i];
        raw[i] = this.beforeRoads(p.x, p.z);
        const d = this.riverDist(p.x, p.z);
        if (road.track) {
          // Tracks go through the fords: follow the river bed instead of bridging.
          const fw = this.fordWeight(p.x, p.z);
          if (fw > 0.2 && d < RIVER.halfWidth + FORD_BANK + 4) {
            road.ford[i] = 1;
            raw[i] = this.carve(raw[i], d, fw);
          }
        } else if (d < RIVER.halfWidth + RIVER.bankWidth + BRIDGE_PAD) {
          road.bridge[i] = 1;
        }
      }
      const win = 20;
      for (let i = 0; i < n; i++) {
        let sum = 0;
        let cnt = 0;
        for (let j = Math.max(0, i - win); j <= Math.min(n - 1, i + win); j++) {
          // The river bed under a ford mustn't drag the road down before it gets there.
          if (road.ford[j]) {
            continue;
          }
          sum += raw[j];
          cnt++;
        }
        road.h[i] = road.bridge[i] ? DECK : road.ford[i] || cnt === 0 ? raw[i] : sum / cnt;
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
      for (let i = 0; i < road.pts.length; i++) {
        if (road.bridge[i] || road.ford[i]) {
          pinned[i] = 1;
        }
      }
      road.pinned = pinned;
      this.limitGrade(road, pinned);
    }
    // Roads that end on the side of another road (not at its end) meet it at its height.
    for (const road of roads) {
      let changed = false;
      for (const end of [0, road.pts.length - 1]) {
        const nd = nodes.get(nodeKey(road.pts[end]));
        if (nd.n > 1) {
          continue;
        }
        const p = road.pts[end];
        let best = null;
        let bd = 8;
        for (const other of roads) {
          if (other === road) {
            continue;
          }
          for (let i = 0; i < other.pts.length; i++) {
            const d = Math.hypot(other.pts[i].x - p.x, other.pts[i].z - p.z);
            if (d < bd) {
              bd = d;
              best = other.h[i];
            }
          }
        }
        if (best !== null) {
          road.h[end] = best;
          changed = true;
        }
      }
      if (changed) {
        this.limitGrade(road, road.pinned);
      }
    }

    this.roads = roads;
    this.roadIndex = new LineIndex(32);
    for (const road of roads) {
      this.roadIndex.add(road);
    }
    // Bridge decks and fords don't reshape the ground (the deck is built, the ford is the bed).
    this.notBridge = (line, seg) => !(line.bridge[seg] && line.bridge[seg + 1]) && !(line.ford[seg] && line.ford[seg + 1]);

    // Bridge spans (runs of bridge samples).
    this.bridges = [];
    for (const road of roads) {
      let i = 0;
      while (i < road.pts.length) {
        if (!road.bridge[i]) {
          i++;
          continue;
        }
        let j = i;
        while (j + 1 < road.pts.length && road.bridge[j + 1]) {
          j++;
        }
        this.bridges.push({ road, i0: i, i1: j, deckY: DECK, width: 12 });
        i = j + 1;
      }
    }
  }

  limitGrade(road, pinned) {
    const n = road.pts.length;
    const hs = road.h;
    // Dirt tracks may be a little steeper than the main roads (still easy for a tank).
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
    const f = fieldAt(x, z, this.field);
    if (this.woodAt(x, z)) {
      f.crop = WOODLAND;
    }
    const pal = CROPS[f.crop];
    out.r = pal[0];
    out.g = pal[1];
    out.b = pal[2];
    // Furrows and wear inside the field.
    const stripe = f.crop === 3 || f.crop === 4 ? 0.06 * Math.sin(f.u * 1.6) : 0;
    const wear = nF(x / 30, z / 30) * 0.07 + stripe;
    out.r *= 1 + wear;
    out.g *= 1 + wear;
    out.b *= 1 + wear;
    // Field margins (grass strips along the edges), except round woods.
    if (f.crop !== WOODLAND && Math.min(f.eu, f.ev) < 3.5) {
      mix(out, MARGIN, 0.85);
    }
    // War: trampled, dried-out ground along the front, burnt patches, scorched craters.
    const dmg = this.damageAt(x, z);
    if (dmg > 0.05) {
      mix(out, DRY, dmg * 0.35);
      const patch = this.nB(x / 85 + 3.3, z / 85 - 1.7) * 0.5 + 0.5;
      const burnt = smoothstep(0.58, 0.72, patch) * smoothstep(0.25, 0.6, dmg);
      if (burnt > 0) {
        mix(out, BURNT, burnt * 0.85);
      }
    }
    const sc = this.craters.scorch(x, z);
    if (sc > 0) {
      mix(out, CRATER, sc * 0.9);
    }
    // Mown grass at bases, villages and the town.
    let mown = 0;
    for (const zn of this.zones) {
      const d = zn.rect ? rectDist(zn.rect, x, z) : Math.hypot(x - zn.x, z - zn.z) - zn.r;
      if (d < zn.fade * 0.6) {
        mown = Math.max(mown, 1 - smoothstep(0, zn.fade * 0.6, d));
      }
    }
    if (mown > 0) {
      // Fought-over villages and the town aren't neat lawns any more.
      mix(out, MOWN, mown * 0.85 * (1 - dmg * 0.8));
    }
    // River banks: mud and reeds.
    const dr = this.riverDist(x, z);
    if (dr < 45) {
      mix(out, dr < RIVER.halfWidth + RIVER.bankWidth ? MUD : REEDS, 1 - smoothstep(20, 45, dr));
    }
    // Road verges.
    const road = this.roadIndex.nearest(x, z, ROAD_FADE, this.notBridge);
    if (road) {
      mix(out, VERGE, (1 - smoothstep(road.line.width / 2, ROAD_FADE, road.d)) * 0.8);
    }
    // Steep ground shows soil and rock; the far mountains get darker.
    const steep = 1 - smoothstep(0.75, 0.92, ny);
    mix(out, SOIL, steep * 0.8);
    if (ny < 0.62) {
      mix(out, ROCK, 0.7);
    }
    const r = Math.hypot(x, z);
    if (r > 5000) {
      mix(out, FAR, smoothstep(5000, 9000, r) * 0.6);
    }
    if (h < WATER - 0.2) {
      mix(out, RIVERBED, 0.8);
    }
    return out;
  }
}

const CROPS = [
  [0.36, 0.48, 0.21],
  [0.42, 0.53, 0.23],
  [0.6, 0.53, 0.27],
  [0.46, 0.36, 0.24],
  [0.52, 0.47, 0.3],
  [0.33, 0.45, 0.2],
  [0.48, 0.5, 0.24],
  [0.24, 0.31, 0.15],
];
const MARGIN = [0.3, 0.4, 0.19];
const MOWN = [0.42, 0.55, 0.26];
const MUD = [0.36, 0.31, 0.22];
const REEDS = [0.42, 0.45, 0.25];
const VERGE = [0.38, 0.45, 0.24];
const SOIL = [0.45, 0.38, 0.26];
const ROCK = [0.45, 0.43, 0.38];
const FAR = [0.3, 0.38, 0.22];
const RIVERBED = [0.3, 0.27, 0.2];
const DRY = [0.47, 0.45, 0.29];
const BURNT = [0.2, 0.18, 0.14];
const CRATER = [0.27, 0.22, 0.16];

// The palette above is written as screen (sRGB) colours; the renderer works in linear light.
for (const list of [CROPS, [MARGIN, MOWN, MUD, REEDS, VERGE, SOIL, ROCK, FAR, RIVERBED, DRY, BURNT, CRATER]]) {
  for (const c of list) {
    for (let i = 0; i < 3; i++) {
      c[i] = Math.pow(c[i], 2.2);
    }
  }
}

function mix(out, c, t) {
  out.r += (c[0] - out.r) * t;
  out.g += (c[1] - out.g) * t;
  out.b += (c[2] - out.b) * t;
}
