// How fought-over each spot is, and the shell craters that follow from it.
// Damage is highest along the river (the front line) and round the contested points, and
// fades out towards the bases. Like the rest of the map it's point-symmetric: craters are
// generated for Blue's half and copied, turned round, to Red's.

import { mulberry32, smoothstep } from '../../core/mathx.js';
import { POINTS, SPAWNS, POINT_SPAWNS, GROUND_BOUNDS, RIVER } from './layout.js';

const POINT_WEIGHT = { A: 0.45, B: 0.85, C: 1.0, D: 0.85, E: 0.45 };

// 0 (untouched) to 1 (heavily shelled).
export function damageAt(terrain, x, z) {
  const dr = terrain.riverDist(x, z);
  let d = Math.exp(-(dr / 750) * (dr / 750)) * 0.85;
  for (const p of POINTS) {
    const dp = Math.hypot(x - p.x, z - p.z);
    d = Math.max(d, POINT_WEIGHT[p.id] * Math.exp(-(dp / 380) * (dp / 380)));
  }
  // Point-symmetric wobble so the front isn't a clean band.
  const n = 0.5 * (terrain.nF(x / 520, z / 520) + terrain.nF(-x / 520, -z / 520));
  d *= 0.75 + n * 0.5;
  // Behind the lines it fades away; the bases are untouched.
  d *= 1 - smoothstep(1500, 2050, Math.abs(z));
  return Math.max(0, Math.min(1, d));
}

// Crater list: { x, z, r, depth }, with a 32 m bucket index for height and colour lookups.
export function makeCraters(terrain) {
  const rand = mulberry32(8080);
  const half = [];
  const avoid = [
    ...SPAWNS.map((s) => ({ x: s.x, z: s.z, r: 16 })),
    ...POINT_SPAWNS.map((s) => ({ x: s.x, z: s.z, r: 10 })),
    ...POINTS.map((p) => ({ x: p.x, z: p.z, r: 12 })),
  ];
  const tries = 26000;
  for (let i = 0; i < tries; i++) {
    // Blue's half: z > 0 (the mirror fills z < 0).
    const x = (rand() * 2 - 1) * (GROUND_BOUNDS.x - 40);
    const z = rand() * (GROUND_BOUNDS.z - 40);
    const dmg = damageAt(terrain, x, z);
    if (rand() > dmg * dmg * 0.9) {
      continue;
    }
    // Mostly shell holes, now and then a big bomb crater.
    const big = rand() < 0.06;
    const r = big ? 8 + rand() * 6 : 3.2 + rand() * rand() * 5;
    if (terrain.riverDist(x, z) < RIVER.halfWidth + RIVER.bankWidth + r + 6) {
      continue;
    }
    const road = terrain.roadIndex.nearest(x, z, r * 1.8 + 12);
    if (road && road.d < road.line.width / 2 + r * 1.5 + 4) {
      continue;
    }
    terrain.withZones(x, z, 0);
    let skip = false;
    for (const a of avoid) {
      if (Math.hypot(a.x - x, a.z - z) < a.r + r * 1.6) {
        skip = true;
        break;
      }
    }
    if (skip) {
      continue;
    }
    // Keep the base areas (flattened zones far behind the lines) clean.
    if (terrain.zoneW > 0.3 && Math.abs(z) > 1700) {
      continue;
    }
    half.push({ x, z, r, depth: r * (big ? 0.32 : 0.26) });
  }
  const list = [...half, ...half.map((c) => ({ ...c, x: -c.x, z: -c.z }))];
  const index = new Map();
  const cell = 32;
  for (const c of list) {
    const reach = c.r * 1.9;
    for (let bx = Math.floor((c.x - reach) / cell); bx <= Math.floor((c.x + reach) / cell); bx++) {
      for (let bz = Math.floor((c.z - reach) / cell); bz <= Math.floor((c.z + reach) / cell); bz++) {
        const k = bx * 100003 + bz;
        let l = index.get(k);
        if (!l) {
          l = [];
          index.set(k, l);
        }
        l.push(c);
      }
    }
  }
  return {
    list,
    index,
    // Height change at (x, z): a bowl with a raised rim of thrown-up earth.
    height(x, z) {
      const l = index.get(Math.floor(x / cell) * 100003 + Math.floor(z / cell));
      if (!l) {
        return 0;
      }
      let h = 0;
      for (const c of l) {
        const d = Math.hypot(x - c.x, z - c.z) / c.r;
        if (d < 1) {
          h -= c.depth * (1 - d * d);
        }
        if (d > 0.6 && d < 1.9) {
          const t = (d - 1.05) / 0.35;
          h += c.depth * 0.32 * Math.exp(-t * t);
        }
      }
      return h;
    },
    // 0..1: how scorched the ground is here (crater floors and the ring of blown earth).
    scorch(x, z) {
      const l = index.get(Math.floor(x / cell) * 100003 + Math.floor(z / cell));
      if (!l) {
        return 0;
      }
      let s = 0;
      for (const c of l) {
        const d = Math.hypot(x - c.x, z - c.z) / c.r;
        if (d < 1.8) {
          s = Math.max(s, d < 1 ? 1 : 1 - (d - 1) / 0.8);
        }
      }
      return s;
    },
  };
}
