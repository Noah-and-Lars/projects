// The leftovers of the fighting: burnt-out vehicle wrecks, tank traps at the bridge approaches,
// zig-zag trench berms with sandbags along both river banks and round the front villages,
// barbed wire in front of them, and foxholes. Built per 800 m cell (one draw call each, hidden
// beyond the draw distance), with merged colliders. Like the map, Red's half mirrors Blue's.
// Every piece keeps clear of roads, water, spawns and flags.

import * as THREE from 'three';
import { mulberry32 } from '../../core/mathx.js';
import { StaticBuilder } from '../staticBuilder.js';
import { POINTS, SPAWNS, POINT_SPAWNS, RIVER, GROUND_BOUNDS } from './layout.js';

const CELL = 800;
export const PROP_DIST = { low: 700, medium: 1100, high: 1500 };

const COL = {
  burnt: 0x34312d,
  rust: 0x6a4a33,
  rust2: 0x584032,
  black: 0x1e1d1b,
  earth: 0x6b5a40,
  sand: 0xa8976f,
  steel: 0x3d3c3a,
  wire: 0x55524d,
  post: 0x4b3d2c,
};

// ---------- placement rules ----------

export class Rules {
  constructor(terrain, houses) {
    this.t = terrain;
    this.avoid = [
      ...SPAWNS.map((s) => ({ x: s.x, z: s.z, r: 16 })),
      ...POINT_SPAWNS.map((s) => ({ x: s.x, z: s.z, r: 9 })),
      ...POINTS.filter((p) => p.flag).map((p) => ({ x: p.flag.x, z: p.flag.z, r: 9 })),
    ];
    // Buildings (Blue's half; Red's are their mirror images).
    this.taken = (houses || []).filter((h) => h.z > -5).map((h) => ({ x: h.x, z: h.z, r: h.rad + 2 }));
  }

  ok(x, z, radius, roadClear) {
    const t = this.t;
    if (Math.abs(x) > GROUND_BOUNDS.x - 20 || Math.abs(z) > GROUND_BOUNDS.z - 20) {
      return false;
    }
    if (t.riverDist(x, z) < RIVER.halfWidth + RIVER.bankWidth + radius + 2) {
      return false;
    }
    const road = t.roadIndex.nearest(x, z, radius + roadClear + 10);
    if (road && road.d < road.line.width / 2 + radius + roadClear) {
      return false;
    }
    for (const a of this.avoid) {
      if (Math.hypot(a.x - x, a.z - z) < a.r + radius) {
        return false;
      }
    }
    for (const o of this.taken) {
      if (Math.hypot(o.x - x, o.z - z) < o.r + radius) {
        return false;
      }
    }
    return true;
  }

  take(x, z, r) {
    this.taken.push({ x, z, r });
  }
}

// ---------- shapes ----------
// Each takes a world position and heading; parts are boxes in the vehicle's frame.

function part(sb, f, lx, ly, lz, w, h, d, color, opts) {
  const c = Math.cos(f.yaw);
  const s = Math.sin(f.yaw);
  const x = f.x + lx * c + lz * s;
  const z = f.z - lx * s + lz * c;
  const o = opts || {};
  sb.box(x, f.y + ly, z, w, h, d, { color, surface: 'metal', collide: !!o.collide }, (f.tilt || 0) + (o.rx || 0), f.yaw + (o.ry || 0), f.roll || 0);
}

function wreckTruck(sb, f, rand) {
  const body = rand() < 0.5 ? COL.burnt : COL.rust;
  part(sb, f, 0, 0.75, 0, 2.3, 0.4, 7, COL.black, { collide: true });
  part(sb, f, 0, 1.75, 2.6, 2.3, 1.7, 1.9, body, { collide: true });
  part(sb, f, 0, 1.2, -1.2, 2.3, 0.15, 4.4, body);
  part(sb, f, 1.1, 1.65, -1.2, 0.1, 0.9, 4.4, body);
  part(sb, f, -1.1, 1.45, -1.6, 0.1, 0.6, 3.4, body, { rx: 0.2 });
  for (const lz of [2.4, -0.6, -2.4]) {
    for (const side of [-1, 1]) {
      if (rand() < 0.2) {
        continue;
      }
      part(sb, f, side * 1.05, 0.5, lz, 0.35, 1.0, 1.0, COL.black);
    }
  }
}

function wreckApc(sb, f, rand) {
  const body = rand() < 0.5 ? COL.burnt : COL.rust2;
  part(sb, f, 0, 1.3, -0.3, 2.9, 1.4, 5.8, body, { collide: true });
  part(sb, f, 0, 1.15, 2.95, 2.9, 1.1, 1.3, body, { rx: -0.5 });
  part(sb, f, 0, 2.25, -0.6, 1.3, 0.55, 1.5, body);
  part(sb, f, 0, 2.35, 0.6, 0.12, 0.12, 2.0, COL.black);
  for (let k = 0; k < 4; k++) {
    for (const side of [-1, 1]) {
      part(sb, f, side * 1.5, 0.55, -2.2 + k * 1.5, 0.4, 1.1, 1.1, COL.black);
    }
  }
}

function wreckTank(sb, f, rand) {
  const body = rand() < 0.5 ? COL.burnt : COL.rust2;
  part(sb, f, 0, 1.2, 0, 3.0, 1.2, 6.6, body, { collide: true });
  part(sb, f, 1.65, 0.65, 0, 0.6, 1.2, 7.0, COL.black, { collide: true });
  part(sb, f, -1.65, 0.65, 0, 0.6, 1.2, 7.0, COL.black, { collide: true });
  if (rand() < 0.35) {
    // Turret blown off and lying beside the hull.
    const g = { ...f, x: f.x + Math.cos(f.yaw) * 5.5, z: f.z - Math.sin(f.yaw) * 5.5, y: f.y - 0.3, tilt: 0.4, roll: 0.3 };
    part(sb, g, 0, 0.6, 0, 2.4, 0.9, 3.0, body, { collide: true });
    part(sb, g, 0, 0.6, 3.0, 0.2, 0.2, 3.6, COL.steel);
  } else {
    const ty = rand() * Math.PI * 2;
    part(sb, f, 0, 2.25, -0.4, 2.4, 0.9, 3.0, body, { ry: ty, collide: true });
    const gx = Math.sin(ty) * 3.2;
    const gz = Math.cos(ty) * 3.2;
    part(sb, f, gx, 2.4, -0.4 + gz, 0.2, 0.2, 3.8, COL.steel, { ry: ty, rx: -0.15 - rand() * 0.3 });
  }
}

// Czech hedgehog: three crossed steel beams.
function tankTrap(sb, x, y, z, yaw) {
  const o = { color: COL.steel, surface: 'metal' };
  sb.box(x, y + 0.75, z, 0.2, 0.2, 2.2, { ...o, collide: true }, 0.6, yaw, 0);
  sb.box(x, y + 0.75, z, 0.2, 0.2, 2.2, { ...o, collide: false }, -0.6, yaw + Math.PI / 2, 0);
  sb.box(x, y + 0.75, z, 0.2, 2.2, 0.2, { ...o, collide: false }, 0, yaw, 0.6);
}

// ---------- building it all ----------

export class WarProps {
  constructor(scene, terrain, physics, quality, houses) {
    this.scene = scene;
    this.t = terrain;
    this.physics = physics;
    this.rules = new Rules(terrain, houses);
    this.cells = new Map();
    this.dist = PROP_DIST[quality] || PROP_DIST.medium;
    this.smokeSpots = [];
    this.counts = { wrecks: 0, traps: 0, berms: 0, wire: 0, foxholes: 0 };
    const rand = mulberry32(6061);
    const jobs = [];
    this.planWrecks(jobs, rand);
    this.planTraps(jobs, rand);
    this.planTrenches(jobs, rand);
    this.planFoxholes(jobs, rand);
    // Red's half: every job turned round the centre.
    const all = [...jobs, ...jobs.map((j) => ({ ...j, x: -j.x, z: -j.z, yaw: j.yaw + Math.PI, mirrored: true }))];
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    for (const j of all) {
      const sb = this.builderFor(j.x, j.z);
      this.build(sb, j, mulberry32(j.seed));
    }
    for (const c of this.cells.values()) {
      c.mesh = c.sb.build(material);
      if (c.mesh) {
        c.mesh.castShadow = true;
        scene.add(c.mesh);
      }
    }
  }

  builderFor(x, z) {
    const ix = Math.floor(x / CELL);
    const iz = Math.floor(z / CELL);
    const k = ix * 1000 + iz;
    let c = this.cells.get(k);
    if (!c) {
      c = { sb: new StaticBuilder(this.physics), cx: (ix + 0.5) * CELL, cz: (iz + 0.5) * CELL, mesh: null };
      this.cells.set(k, c);
    }
    return c.sb;
  }

  ground(x, z) {
    return this.t.sample(x, z);
  }

  build(sb, j, rand) {
    const y = this.ground(j.x, j.z);
    if (j.kind === 'wreck') {
      const f = { x: j.x, y: y - 0.15, z: j.z, yaw: j.yaw, tilt: (rand() - 0.5) * 0.08, roll: (rand() - 0.5) * 0.12 };
      if (j.type === 'truck') {
        wreckTruck(sb, f, rand);
      } else if (j.type === 'apc') {
        wreckApc(sb, f, rand);
      } else {
        wreckTank(sb, f, rand);
      }
      if (j.smoke) {
        this.smokeSpots.push({ x: j.x, y: y + 1.5, z: j.z, size: j.type === 'tank' ? 1.3 : 1 });
      }
    } else if (j.kind === 'trap') {
      tankTrap(sb, j.x, y - 0.1, j.z, j.yaw);
    } else if (j.kind === 'berm') {
      // Earth bank with a sandbag top, facing the enemy across the river.
      const c = Math.cos(j.yaw);
      const s = Math.sin(j.yaw);
      const ax = j.x - s * (j.len / 2);
      const az = j.z - c * (j.len / 2);
      const bx = j.x + s * (j.len / 2);
      const bz = j.z + c * (j.len / 2);
      const g = Math.min(y, this.ground(ax, az), this.ground(bx, bz));
      sb.box(j.x, g + 0.35, j.z, 1.8, 1.3, j.len + 0.4, { color: COL.earth, surface: 'dirt' }, 0, j.yaw, 0);
      sb.box(j.x, g + 1.2, j.z, 1.0, 0.45, j.len + 0.2, { color: COL.sand, surface: 'dirt' }, 0, j.yaw, 0);
    } else if (j.kind === 'wire') {
      // Posts every 3 m with three strands; it doesn't stop anyone yet (visual).
      const c = Math.cos(j.yaw);
      const s = Math.sin(j.yaw);
      const n = Math.round(j.len / 3);
      for (let k = 0; k <= n; k++) {
        const t = -j.len / 2 + (k * j.len) / n;
        const px = j.x + s * t;
        const pz = j.z + c * t;
        sb.box(px, this.ground(px, pz) + 0.6, pz, 0.08, 1.3, 0.08, { color: COL.post, collide: false }, rand() * 0.1, j.yaw, 0);
      }
      for (const hy of [0.35, 0.75, 1.1]) {
        sb.box(j.x, y + hy, j.z, 0.03, 0.03, j.len, { color: COL.wire, collide: false, noShade: true }, 0, j.yaw, 0);
      }
    } else if (j.kind === 'foxhole') {
      // A ring of sandbags.
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const px = j.x + Math.cos(a) * 1.8;
        const pz = j.z + Math.sin(a) * 1.8;
        sb.box(px, this.ground(px, pz) + 0.3, pz, 1.4, 0.6, 0.6, { color: COL.sand, surface: 'dirt' }, 0, -a, 0);
      }
    }
  }

  // Wrecks along the roads (on the verge, never on the tarmac) and out in the fields.
  planWrecks(jobs, rand) {
    const types = ['truck', 'truck', 'apc', 'tank'];
    for (const road of this.t.roads) {
      if (road.team === 1) {
        continue;
      }
      for (let i = 30; i < road.pts.length - 30; i += 40 + Math.floor(rand() * 50)) {
        const p = road.pts[i];
        if (p.z < 0 && road.id !== 'C-bridge') {
          continue;
        }
        const dmg = this.t.damageAt(p.x, p.z);
        if (rand() > dmg * 0.9 + 0.08) {
          continue;
        }
        const a = road.pts[i - 2];
        const b = road.pts[i + 2];
        const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const nx = -(b.z - a.z) / tl;
        const nz = (b.x - a.x) / tl;
        const side = rand() < 0.5 ? -1 : 1;
        const off = road.width / 2 + 5 + rand() * 4;
        const x = p.x + nx * off * side;
        const z = p.z + nz * off * side;
        if (z < 30 || !this.rules.ok(x, z, 4.5, 1.5)) {
          continue;
        }
        const along = Math.atan2(b.x - a.x, b.z - a.z);
        this.rules.take(x, z, 6);
        jobs.push({ kind: 'wreck', type: types[Math.floor(rand() * types.length)], x, z, yaw: along + (rand() - 0.5) * 1.2, smoke: rand() < 0.3, seed: Math.floor(rand() * 1e9) });
        this.counts.wrecks += 2;
      }
    }
    for (let i = 0; i < 900 && this.counts.wrecks < 120; i++) {
      const x = (rand() * 2 - 1) * (GROUND_BOUNDS.x - 60);
      const z = 40 + rand() * 1700;
      const dmg = this.t.damageAt(x, z);
      if (rand() > dmg * 0.25 || !this.rules.ok(x, z, 4.5, 4)) {
        continue;
      }
      this.rules.take(x, z, 7);
      jobs.push({ kind: 'wreck', type: types[Math.floor(rand() * types.length)], x, z, yaw: rand() * Math.PI * 2, smoke: rand() < 0.15, seed: Math.floor(rand() * 1e9) });
      this.counts.wrecks += 2;
    }
  }

  // Rows of tank traps along the south bank either side of each bridge (off the road).
  planTraps(jobs, rand) {
    const rp = this.t.riverPts;
    for (const br of this.t.bridges) {
      const mid = br.road.pts[Math.floor((br.i0 + br.i1) / 2)];
      // Blue's bridges only (the centre one and Bramley's); the mirror covers Red's.
      if (br.road.team === 1) {
        continue;
      }
      // River direction at the bridge.
      let k = 0;
      let bd = Infinity;
      rp.forEach((p, i) => {
        const d = Math.hypot(p.x - mid.x, p.z - mid.z);
        if (d < bd) {
          bd = d;
          k = i;
        }
      });
      const a = rp[Math.max(0, k - 1)];
      const b = rp[Math.min(rp.length - 1, k + 1)];
      const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const ux = (b.x - a.x) / tl;
      const uz = (b.z - a.z) / tl;
      // The south (Blue) side of the river.
      let nx = -uz;
      let nz = ux;
      if (nz < 0) {
        nx = -nx;
        nz = -nz;
      }
      for (const dist of [42, 50]) {
        for (let s = -70; s <= 70; s += 7) {
          if (Math.abs(s) < 16) {
            continue;
          }
          const x = mid.x + ux * s + nx * dist + (rand() - 0.5) * 2;
          const z = mid.z + uz * s + nz * dist + (rand() - 0.5) * 2;
          if (!this.rules.ok(x, z, 1.4, 2.5)) {
            continue;
          }
          this.rules.take(x, z, 1.6);
          jobs.push({ kind: 'trap', x, z, yaw: rand() * Math.PI, seed: Math.floor(rand() * 1e9) });
          this.counts.traps += 2;
        }
      }
    }
  }

  // Zig-zag berms along the south bank, and an arc in front of Bramley facing the river.
  planTrenches(jobs, rand) {
    const lines = [];
    const rp = this.t.riverPts;
    // South-bank line ~85 m back from the river, following it.
    const bank = [];
    for (let i = 0; i < rp.length; i++) {
      const p = rp[i];
      if (Math.abs(p.x) > GROUND_BOUNDS.x - 80) {
        continue;
      }
      const a = rp[Math.max(0, i - 1)];
      const b = rp[Math.min(rp.length - 1, i + 1)];
      const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      let nx = -(b.z - a.z) / tl;
      let nz = (b.x - a.x) / tl;
      if (nz < 0) {
        nx = -nx;
        nz = -nz;
      }
      bank.push({ x: p.x + nx * 85, z: p.z + nz * 85, fx: -nx, fz: -nz });
    }
    lines.push(bank);
    // Arc round Bramley on its river side.
    const B = POINTS.find((p) => p.id === 'B');
    const arc = [];
    for (let a = -2.4; a <= -0.7; a += 0.05) {
      arc.push({ x: B.x + Math.cos(a) * 130, z: B.z + Math.sin(a) * 130, fx: Math.cos(a), fz: Math.sin(a) });
    }
    lines.push(arc);

    for (const line of lines) {
      let zig = 1;
      for (let i = 0; i < line.length - 1; i++) {
        const p = line[i];
        const q = line[i + 1];
        const segLen = Math.hypot(q.x - p.x, q.z - p.z);
        if (segLen < 1) {
          continue;
        }
        const along = Math.atan2(q.x - p.x, q.z - p.z);
        // Zig-zag: each piece turned ±25 degrees off the line, 9 m long.
        const n = Math.max(1, Math.round(segLen / 9));
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n;
          const x = p.x + (q.x - p.x) * t;
          const z = p.z + (q.z - p.z) * t;
          zig = -zig;
          if (rand() < 0.12) {
            continue;
          }
          if (!this.rules.ok(x, z, 5.5, 6)) {
            continue;
          }
          this.rules.take(x, z, 4.5);
          jobs.push({ kind: 'berm', x, z, yaw: along + zig * 0.44, len: 9.5, seed: Math.floor(rand() * 1e9) });
          this.counts.berms += 2;
          // Wire 14 m in front (towards the river).
          if (rand() < 0.7) {
            const wx = x + p.fx * 14;
            const wz = z + p.fz * 14;
            if (this.rules.ok(wx, wz, 5, 5)) {
              jobs.push({ kind: 'wire', x: wx, z: wz, yaw: along, len: 9, seed: Math.floor(rand() * 1e9) });
              this.counts.wire += 2;
            }
          }
        }
      }
    }
  }

  planFoxholes(jobs, rand) {
    for (let i = 0; i < 600 && this.counts.foxholes < 90; i++) {
      const x = (rand() * 2 - 1) * (GROUND_BOUNDS.x - 60);
      const z = 30 + rand() * 1500;
      if (rand() > this.t.damageAt(x, z) * 0.6 || !this.rules.ok(x, z, 2.6, 3)) {
        continue;
      }
      this.rules.take(x, z, 3);
      jobs.push({ kind: 'foxhole', x, z, yaw: 0, seed: Math.floor(rand() * 1e9) });
      this.counts.foxholes += 2;
    }
  }

  // Avoid circles for the vegetation (no trees growing out of wrecks or berms).
  avoidCircles() {
    const out = [];
    for (const o of this.rules.taken) {
      out.push(o, { x: -o.x, z: -o.z, r: o.r });
    }
    return out;
  }

  setQuality(q) {
    this.dist = PROP_DIST[q] || PROP_DIST.medium;
  }

  update(cam) {
    for (const c of this.cells.values()) {
      if (!c.mesh) {
        continue;
      }
      const dx = Math.max(Math.abs(cam.x - c.cx) - CELL / 2, 0);
      const dz = Math.max(Math.abs(cam.z - c.cz) - CELL / 2, 0);
      c.mesh.visible = Math.hypot(dx, dz) < this.dist;
    }
  }
}
