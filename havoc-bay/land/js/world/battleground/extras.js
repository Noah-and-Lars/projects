// Countryside life and things to fight over between the villages:
// farmsteads with walled yards, concrete bunkers at the bridges and on the ridges, landmarks
// (windmill, water tower, radio mast, manor house), an industrial yard with a railway siding,
// and along the roads: abandoned and burnt-out civilian cars, carts, drums, rubble, telegraph
// poles with wires, village signposts; haystacks in the fields; ammo crates at every point.
// Blue's half is planned and Red's is the same turned round. Built per 800 m cell with merged
// colliders and draw-distance culling, and checked against roads, water, spawns and buildings.

import * as THREE from 'three';
import { mulberry32 } from '../../core/mathx.js';
import { StaticBuilder } from '../staticBuilder.js';
import { LabelAtlas } from '../labels.js';
import { buildHouse, Frame } from './settlements.js';
import { Rules } from './warProps.js';
import { POINTS, INDUSTRY, LANDMARKS_BLUE, GROUND_BOUNDS } from './layout.js';
import { fieldAt } from './fields.js';

const CELL = 800;
export const EXTRA_DIST = { low: 700, medium: 1100, high: 1500 };

const PAINT = [0x7a2b26, 0x2d4a6b, 0xb8b4a8, 0x3f5a38, 0x8a7a3a, 0x5a5e62, 0x6b3f5a];

export class Extras {
  // `rules` is shared with the war props, so nothing lands on a wreck or a trench.
  constructor(scene, terrain, physics, quality, rules) {
    this.scene = scene;
    this.t = terrain;
    this.physics = physics;
    this.rules = rules || new Rules(terrain, []);
    this.dist = EXTRA_DIST[quality] || EXTRA_DIST.medium;
    this.cells = new Map();
    this.crates = [];
    this.newHouses = [];
    this.sites = [];
    this.labels = new LabelAtlas();
    this.signGeos = [];
    this.counts = { farms: 0, bunkers: 0, landmarks: 0, cars: 0, junk: 0, poles: 0, signs: 0, bales: 0, crates: 0 };
    const rand = mulberry32(9090);
    const jobs = [];
    this.planCrates(jobs);
    this.planBunkers(jobs, rand);
    this.planLandmarks(jobs, rand);
    this.planIndustry(jobs);
    this.planFarms(jobs, rand);
    this.planSigns(jobs, rand);
    this.planPoles(jobs, rand);
    this.planRoadside(jobs, rand);
    this.planBales(jobs, rand);
    const all = [...jobs, ...jobs.map((j) => ({ ...j, x: -j.x, z: -j.z, yaw: j.yaw + Math.PI, red: true }))];
    for (const j of all) {
      this.build(j, mulberry32(j.seed || 1));
    }
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
    for (const c of this.cells.values()) {
      c.mesh = c.sb.build(material);
      if (c.mesh) {
        scene.add(c.mesh);
      }
    }
    this.buildSigns();
  }

  sb(x, z) {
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

  g(x, z) {
    return this.t.sample(x, z);
  }

  // Nearest free spot to (x, z) within `reach` metres.
  findSpot(x, z, radius, roadClear, reach) {
    for (let r = 0; r <= reach; r += 6) {
      const n = Math.max(1, Math.round((r * Math.PI * 2) / 8));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (pz > 25 && this.rules.ok(px, pz, radius, roadClear)) {
          return { x: px, z: pz };
        }
      }
    }
    return null;
  }

  // A house record on the ground, floor level with its highest corner.
  houseAt(x, z, yaw, t) {
    const f = new Frame({ x, z, yaw });
    let gmin = Infinity;
    let gmax = -Infinity;
    for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
      const p = f.p((lx * t.w) / 2, (lz * t.d) / 2);
      const gy = this.g(p.x, p.z);
      gmin = Math.min(gmin, gy);
      gmax = Math.max(gmax, gy);
    }
    return { x, z, yaw, ruin: 0, rad: Math.hypot(t.w, t.d) / 2, groundY: gmin, floorY: gmax + 0.15, ...t };
  }

  // ---------- planning (Blue's half, z > 0) ----------

  planCrates(jobs) {
    for (const p of POINTS) {
      if (p.id === 'D' || p.id === 'E') {
        continue;
      }
      // Next to the flag (already clear of roads); the town gets one on each bank (the
      // south one here, and its mirror on the north bank).
      const near = p.kind === 'town' ? { x: -28, z: 72 } : { x: p.flag.x + 3, z: p.flag.z + 2 };
      const spot = this.findSpot(near.x, near.z, 1.2, 1, 30);
      if (spot) {
        this.rules.take(spot.x, spot.z, 2);
        jobs.push({ kind: 'crate', x: spot.x, z: spot.z, yaw: 0 });
      }
    }
  }

  planBunkers(jobs, rand) {
    // At the south end of Blue's two bridges, either side of the road, facing the river.
    for (const br of this.t.bridges) {
      if (br.road.team === 1) {
        continue;
      }
      const pts = br.road.pts;
      const southEnd = pts[br.i0].z > pts[br.i1].z ? br.i0 : br.i1;
      const dir = southEnd === br.i0 ? -1 : 1;
      const i = Math.max(0, Math.min(pts.length - 1, southEnd + dir * 12));
      const p = pts[i];
      const a = pts[Math.max(0, i - 2)];
      const b = pts[Math.min(pts.length - 1, i + 2)];
      const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const nx = -(b.z - a.z) / tl;
      const nz = (b.x - a.x) / tl;
      const mid = pts[Math.floor((br.i0 + br.i1) / 2)];
      for (const side of [-1, 1]) {
        const spot = this.findSpot(p.x + nx * 22 * side, p.z + nz * 22 * side, 5, 3, 30);
        if (!spot) {
          continue;
        }
        this.rules.take(spot.x, spot.z, 6);
        // Front (firing slits) towards the bridge's middle.
        const yaw = Math.atan2(mid.x - spot.x, mid.z - spot.z);
        jobs.push({ kind: 'bunker', x: spot.x, z: spot.z, yaw, seed: Math.floor(rand() * 1e9) });
        this.counts.bunkers += 2;
      }
    }
    // Two more on the ridges, facing north.
    for (const [x, z] of [[-1180, 760], [900, 960]]) {
      const spot = this.findSpot(x, z, 5, 4, 60);
      if (spot) {
        this.rules.take(spot.x, spot.z, 6);
        jobs.push({ kind: 'bunker', x: spot.x, z: spot.z, yaw: Math.PI, seed: Math.floor(rand() * 1e9) });
        this.counts.bunkers += 2;
      }
    }
  }

  planLandmarks(jobs, rand) {
    const size = { windmill: 6, watertower: 7, mast: 6, manor: 20 };
    for (const l of LANDMARKS_BLUE) {
      const spot = this.findSpot(l.x, l.z, size[l.kind], 5, 80);
      if (!spot) {
        continue;
      }
      this.rules.take(spot.x, spot.z, size[l.kind] + 2);
      jobs.push({ kind: l.kind, x: spot.x, z: spot.z, yaw: rand() * Math.PI * 2, seed: Math.floor(rand() * 1e9) });
      this.counts.landmarks += 2;
    }
  }

  planIndustry(jobs) {
    const y = INDUSTRY[0];
    this.rules.take(y.x, y.z, Math.hypot(y.hw, y.hd));
    jobs.push({ kind: 'industry', x: y.x, z: y.z, yaw: 0, level: y.level, seed: 4242 });
  }

  planFarms(jobs, rand) {
    const roads = this.t.roads.filter((r) => r.team === 0 && !r.track);
    for (let tries = 0; tries < 400 && this.counts.farms < 12; tries++) {
      const road = roads[Math.floor(rand() * roads.length)];
      const i = 20 + Math.floor(rand() * Math.max(1, road.pts.length - 40));
      const p = road.pts[i];
      if (!p || p.z < 120) {
        continue;
      }
      let far = true;
      for (const q of POINTS) {
        if (Math.hypot(q.x - p.x, q.z - p.z) < 260) {
          far = false;
        }
      }
      if (!far) {
        continue;
      }
      const a = road.pts[Math.max(0, i - 2)];
      const b = road.pts[Math.min(road.pts.length - 1, i + 2)];
      const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const side = rand() < 0.5 ? -1 : 1;
      const nx = (-(b.z - a.z) / tl) * side;
      const nz = ((b.x - a.x) / tl) * side;
      const off = road.width / 2 + 30;
      const x = p.x + nx * off;
      const z = p.z + nz * off;
      this.t.withZones(x, z, 0);
      if (this.t.zoneW > 0.02 || this.t.woodAt(x, z) || !this.rules.ok(x, z, 22, 4)) {
        continue;
      }
      this.rules.take(x, z, 24);
      // Yard faces the road.
      jobs.push({ kind: 'farm', x, z, yaw: Math.atan2(-nx, -nz), seed: Math.floor(rand() * 1e9) });
      this.counts.farms += 2;
    }
  }

  // Village name boards where roads leave the villages and the town.
  planSigns(jobs, rand) {
    for (const p of POINTS) {
      if (p.id === 'D' || p.id === 'E') {
        continue;
      }
      const R = p.kind === 'town' ? 270 : 150;
      for (const road of this.t.roads) {
        if (road.track) {
          continue;
        }
        for (let i = 1; i < road.pts.length; i++) {
          const a = road.pts[i - 1];
          const b = road.pts[i];
          const da = Math.hypot(a.x - p.x, a.z - p.z);
          const db = Math.hypot(b.x - p.x, b.z - p.z);
          if ((da - R) * (db - R) > 0 || b.z < 25) {
            continue;
          }
          const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
          let nx = -(b.z - a.z) / tl;
          let nz = (b.x - a.x) / tl;
          const x = b.x + nx * (road.width / 2 + 2.5);
          const z = b.z + nz * (road.width / 2 + 2.5);
          if (!this.rules.ok(x, z, 0.6, 0.8)) {
            nx = -nx;
            nz = -nz;
          }
          const x2 = b.x + nx * (road.width / 2 + 2.5);
          const z2 = b.z + nz * (road.width / 2 + 2.5);
          if (!this.rules.ok(x2, z2, 0.6, 0.8)) {
            continue;
          }
          // Board faces travellers arriving from outside the village.
          const outward = Math.atan2(db < da ? a.x - b.x : b.x - a.x, db < da ? a.z - b.z : b.z - a.z);
          this.rules.take(x2, z2, 1);
          jobs.push({ kind: 'sign', x: x2, z: z2, yaw: outward, text: p.name, seed: Math.floor(rand() * 1e9) });
          this.counts.signs += 2;
        }
      }
    }
  }

  planPoles(jobs, rand) {
    const ids = ['blue-gate-A', 'A-B', 'B-C', 'A-C', 'B-bridge-red-gate'];
    for (const road of this.t.roads) {
      if (!ids.includes(road.id)) {
        continue;
      }
      let prev = null;
      for (let i = 10; i < road.pts.length - 10; i += 22) {
        const p = road.pts[i];
        if (p.z < 25 || road.bridge[i]) {
          prev = null;
          continue;
        }
        const a = road.pts[i - 2];
        const b = road.pts[i + 2];
        const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const nx = -(b.z - a.z) / tl;
        const nz = (b.x - a.x) / tl;
        const x = p.x + nx * (road.width / 2 + 6.5);
        const z = p.z + nz * (road.width / 2 + 6.5);
        if (!this.rules.ok(x, z, 0.6, 2.5)) {
          prev = null;
          continue;
        }
        const dmg = this.t.damageAt(x, z);
        const broken = rand() < dmg * 0.4;
        const pole = { kind: 'pole', x, z, yaw: Math.atan2(b.x - a.x, b.z - a.z), broken, lean: (rand() - 0.5) * (0.05 + dmg * 0.25), seed: Math.floor(rand() * 1e9) };
        if (prev && !prev.broken && !broken && Math.hypot(prev.x - x, prev.z - z) < 60) {
          jobs.push({ kind: 'wires', x: (prev.x + x) / 2, z: (prev.z + z) / 2, yaw: 0, ax: prev.x, az: prev.z, bx: x, bz: z });
        }
        jobs.push(pole);
        this.counts.poles += 2;
        prev = pole;
      }
    }
  }

  // Abandoned and burnt-out cars, vans and carts on the verges; drums and rubble.
  planRoadside(jobs, rand) {
    for (const road of this.t.roads) {
      if (road.team === 1 || road.track) {
        continue;
      }
      for (let i = 8; i < road.pts.length - 8; i += 18 + Math.floor(rand() * 30)) {
        const p = road.pts[i];
        if (p.z < 30 || road.bridge[i]) {
          continue;
        }
        const dmg = this.t.damageAt(p.x, p.z);
        this.t.withZones(p.x, p.z, 0);
        if (this.t.zoneW > 0.3 && Math.abs(p.z) > 1750) {
          continue;
        }
        if (rand() > 0.22 + dmg * 0.55) {
          continue;
        }
        const a = road.pts[i - 2];
        const b = road.pts[i + 2];
        const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const side = rand() < 0.5 ? -1 : 1;
        const nx = (-(b.z - a.z) / tl) * side;
        const nz = ((b.x - a.x) / tl) * side;
        const along = Math.atan2(b.x - a.x, b.z - a.z);
        const roll = rand();
        if (roll < 0.72) {
          const off = road.width / 2 + 3.2 + rand() * 2;
          const x = p.x + nx * off;
          const z = p.z + nz * off;
          if (!this.rules.ok(x, z, 2.4, 0.6)) {
            continue;
          }
          this.rules.take(x, z, 3);
          const r = rand();
          jobs.push({
            kind: 'car',
            type: r < 0.5 ? 'sedan' : r < 0.8 ? 'hatch' : 'van',
            x,
            z,
            yaw: along + (rand() - 0.5) * 0.9 + (rand() < 0.5 ? Math.PI : 0),
            state: rand() < 0.3 + dmg * 0.5 ? 'burnt' : 'abandoned',
            flip: rand() < 0.12 ? Math.PI : rand() < 0.12 ? Math.PI / 2 : 0,
            paint: PAINT[Math.floor(rand() * PAINT.length)],
            seed: Math.floor(rand() * 1e9),
          });
          this.counts.cars += 2;
        } else {
          const off = road.width / 2 + 2.5 + rand() * 3;
          const x = p.x + nx * off;
          const z = p.z + nz * off;
          if (!this.rules.ok(x, z, 2, 0.8)) {
            continue;
          }
          this.rules.take(x, z, 2.5);
          jobs.push({ kind: roll < 0.84 ? 'cart' : roll < 0.93 ? 'drums' : 'rubble', x, z, yaw: along + rand() * 2, seed: Math.floor(rand() * 1e9) });
          this.counts.junk += 2;
        }
      }
    }
  }

  planBales(jobs, rand) {
    const f = {};
    for (let tries = 0; tries < 1500 && this.counts.bales < 140; tries++) {
      const x = (rand() * 2 - 1) * (GROUND_BOUNDS.x - 80);
      const z = 60 + rand() * 1800;
      fieldAt(x, z, f);
      if ((f.crop !== 2 && f.crop !== 4) || this.t.damageAt(x, z) > 0.45 || this.t.woodAt(x, z)) {
        continue;
      }
      if (!this.rules.ok(x, z, 9, 8)) {
        continue;
      }
      this.rules.take(x, z, 10);
      jobs.push({ kind: 'bales', x, z, yaw: rand() * Math.PI, seed: Math.floor(rand() * 1e9) });
      this.counts.bales += 2;
    }
  }

  // ---------- building ----------

  build(j, rand) {
    // Kept for tests and the map (where everything ended up).
    this.sites.push({ kind: j.kind, x: j.x, z: j.z, yaw: j.yaw });
    const sb = this.sb(j.x, j.z);
    const y = this.g(j.x, j.z);
    switch (j.kind) {
      case 'crate': {
        sb.box(j.x, y + 0.45, j.z, 1.3, 0.8, 0.8, { color: 0x4f5a34, surface: 'wood' }, 0, j.yaw, 0);
        sb.box(j.x, y + 0.87, j.z, 1.32, 0.04, 0.82, { color: 0x3c4428, surface: 'wood', collide: false }, 0, j.yaw, 0);
        this.crates.push({ x: j.x, y, z: j.z });
        this.counts.crates++;
        break;
      }
      case 'bunker':
        this.bunker(sb, j, y);
        break;
      case 'windmill':
        this.windmill(sb, j, y);
        break;
      case 'watertower':
        this.waterTower(sb, j, y);
        break;
      case 'mast':
        this.mast(sb, j, y);
        break;
      case 'manor': {
        const h = this.houseAt(j.x, j.z, j.yaw, { type: 'house', w: 24, d: 13, storeys: 3, wallColor: 0xc9bea6, roofColor: 0x5c5f63 });
        h.ruin = this.t.damageAt(j.x, j.z) * 0.5;
        buildHouse(sb, h, rand);
        this.newHouses.push(h);
        break;
      }
      case 'industry':
        this.industry(j, rand);
        break;
      case 'farm':
        this.farm(sb, j, rand);
        break;
      case 'sign':
        this.sign(sb, j, y);
        break;
      case 'pole':
        this.pole(sb, j, y, rand);
        break;
      case 'wires':
        this.wires(sb, j);
        break;
      case 'car':
        this.car(sb, j, y, rand);
        break;
      case 'cart':
        this.cart(sb, j, y, rand);
        break;
      case 'drums':
        for (let k = 0; k < 4; k++) {
          const a = rand() * Math.PI * 2;
          const r = rand() * 1.4;
          sb.cylinder(j.x + Math.cos(a) * r, y + 0.45, j.z + Math.sin(a) * r, 0.3, 0.9, { color: rand() < 0.5 ? 0x5a3a2a : 0x3e4f3a, surface: 'metal', collide: k === 0 });
        }
        break;
      case 'rubble':
        for (let k = 0; k < 9; k++) {
          const a = rand() * Math.PI * 2;
          const r = rand() * 1.6;
          const s = 0.3 + rand() * 0.7;
          sb.box(j.x + Math.cos(a) * r, y + s * 0.3, j.z + Math.sin(a) * r, s * 1.4, s * 0.6, s, { color: rand() < 0.5 ? 0x8a8378 : 0x8d5a46, surface: 'concrete', collide: k < 2 }, rand(), rand() * 3, rand() * 0.5);
        }
        break;
      case 'bales':
        for (let k = 0; k < 3 + Math.floor(rand() * 5); k++) {
          const a = rand() * Math.PI * 2;
          const r = rand() * 7;
          const bx = j.x + Math.cos(a) * r;
          const bz = j.z + Math.sin(a) * r;
          const geo = new THREE.CylinderGeometry(0.75, 0.75, 1.2, 12);
          geo.rotateZ(Math.PI / 2);
          geo.rotateY(rand() * Math.PI);
          geo.translate(bx, this.g(bx, bz) + 0.7, bz);
          sb.addGeometry(geo, 0xb59a52);
          this.physics.batchBox(bx, this.g(bx, bz) + 0.7, bz, 0.7, 0.7, 0.7, null, { kind: 'static', surface: 'hedge' });
        }
        break;
      default:
        break;
    }
  }

  bunker(sb, j, y) {
    const conc = { color: 0x8a877d, surface: 'concrete' };
    const h = { x: j.x, z: j.z, yaw: j.yaw };
    const f = new Frame(h);
    const W = 6.4;
    const T = 0.6;
    const H = 2.3;
    const y0 = y + 0.05;
    sb.box(j.x, y0 - 0.5, j.z, W + 0.6, 1.2, W + 0.6, conc, 0, j.yaw, 0);
    const slit = (at) => ({ at, w: 2.2, bottom: 1.15, top: 1.55 });
    const walls = [
      [[-W / 2, W / 2 - T / 2], [W / 2, W / 2 - T / 2], [slit(W / 2)]],
      [[-W / 2, -W / 2 + T / 2], [W / 2, -W / 2 + T / 2], [{ at: W / 2, w: 1.1, bottom: 0, top: 2.0 }]],
      [[-W / 2 + T / 2, -W / 2 + T], [-W / 2 + T / 2, W / 2 - T], [slit(W / 2 - T)]],
      [[W / 2 - T / 2, -W / 2 + T], [W / 2 - T / 2, W / 2 - T], [slit(W / 2 - T)]],
    ];
    for (const [a, b, open] of walls) {
      const pa = f.p(a[0], a[1]);
      const pb = f.p(b[0], b[1]);
      sb.wall(pa.x, pa.z, pb.x, pb.z, y0, H, T, conc, open);
    }
    sb.box(j.x, y0 + H + 0.25, j.z, W + 0.4, 0.5, W + 0.4, conc, 0, j.yaw, 0);
    // Sandbags along the front.
    const sand = { color: 0xa8976f, surface: 'dirt' };
    const fr = f.p(0, W / 2 + 1.1);
    sb.box(fr.x, y + 0.45, fr.z, W + 2, 0.9, 0.8, sand, 0, j.yaw, 0);
  }

  windmill(sb, j, y) {
    const stone = 0xbdb3a0;
    sb.cylinder(j.x, y + 5, j.z, 3.4, 10, { color: stone, surface: 'concrete' });
    sb.cylinder(j.x, y + 13, j.z, 2.8, 6, { color: stone, surface: 'concrete' });
    const cap = new THREE.ConeGeometry(3.3, 3.2, 10);
    cap.translate(j.x, y + 17.6, j.z);
    sb.addGeometry(cap, 0x4f4a44);
    // Four sails on the front, one broken off.
    const f = new Frame({ x: j.x, z: j.z, yaw: j.yaw });
    const hub = f.p(0, 3.2);
    for (let k = 0; k < 4; k++) {
      if (k === 3 && this.t.damageAt(j.x, j.z) > 0.3) {
        continue;
      }
      const a = k * (Math.PI / 2) + 0.4;
      const len = 11;
      const cx = hub.x + Math.cos(j.yaw) * Math.cos(a) * len * 0.5;
      const cz = hub.z - Math.sin(j.yaw) * Math.cos(a) * len * 0.5;
      sb.box(cx, y + 15.5 + Math.sin(a) * len * 0.5, cz, len, 0.25, 0.15, { color: 0x6b5a44, collide: false }, 0, j.yaw, a);
      sb.box(cx, y + 15.5 + Math.sin(a) * len * 0.5, cz, len * 0.8, 1.6, 0.06, { color: 0xd8d0bc, collide: false }, 0, j.yaw, a);
    }
  }

  waterTower(sb, j, y) {
    const steel = { color: 0x7a7c78, surface: 'metal' };
    for (const [dx, dz] of [[-2.6, -2.6], [2.6, -2.6], [2.6, 2.6], [-2.6, 2.6]]) {
      sb.box(j.x + dx, y + 9, j.z + dz, 0.4, 18, 0.4, steel);
    }
    for (const hy of [5, 10, 15]) {
      sb.box(j.x, y + hy, j.z - 2.6, 5.6, 0.2, 0.2, { ...steel, collide: false });
      sb.box(j.x, y + hy, j.z + 2.6, 5.6, 0.2, 0.2, { ...steel, collide: false });
      sb.box(j.x - 2.6, y + hy, j.z, 0.2, 0.2, 5.6, { ...steel, collide: false });
      sb.box(j.x + 2.6, y + hy, j.z, 0.2, 0.2, 5.6, { ...steel, collide: false });
    }
    sb.cylinder(j.x, y + 21, j.z, 4.4, 6, { color: 0x9a9c96, surface: 'metal' });
    const roof = new THREE.ConeGeometry(4.6, 2, 14);
    roof.translate(j.x, y + 25, j.z);
    sb.addGeometry(roof, 0x6c6e6a);
  }

  mast(sb, j, y) {
    const steel = { color: 0xb8432f, surface: 'metal' };
    const H = 46;
    const legs = [0, 1, 2].map((k) => k * ((Math.PI * 2) / 3) + j.yaw);
    for (const a of legs) {
      sb.box(j.x + Math.cos(a) * 1.3, y + H / 2, j.z + Math.sin(a) * 1.3, 0.25, H, 0.25, { ...steel, collide: false });
    }
    for (let hy = 4; hy < H; hy += 5) {
      for (let k = 0; k < 3; k++) {
        const a = legs[k];
        const b = legs[(k + 1) % 3];
        const ax = j.x + Math.cos(a) * 1.3;
        const az = j.z + Math.sin(a) * 1.3;
        const bx = j.x + Math.cos(b) * 1.3;
        const bz = j.z + Math.sin(b) * 1.3;
        sb.box((ax + bx) / 2, y + hy, (az + bz) / 2, 0.12, 0.12, Math.hypot(bx - ax, bz - az), { color: hy % 10 < 5 ? 0xd8d4cc : 0xb8432f, collide: false }, 0, Math.atan2(bx - ax, bz - az), 0);
      }
    }
    sb.box(j.x, y + 1.2, j.z, 3.6, 2.4, 3.6, { color: 0x8c8a82, surface: 'concrete' });
    sb.box(j.x, y + H + 0.3, j.z, 0.5, 0.5, 0.5, { color: 0xff2a1a, collide: false, noShade: true });
  }

  farm(sb, j, rand) {
    const f = new Frame({ x: j.x, z: j.z, yaw: j.yaw });
    const ruin = Math.min(0.7, this.t.damageAt(j.x, j.z) * 0.8);
    const hp = f.p(-8, -2);
    const house = this.houseAt(hp.x, hp.z, j.yaw, { type: 'house', w: 10, d: 8, storeys: 2, wallColor: rand() < 0.5 ? 0xcdbf9f : 0xa59f92, roofColor: 0x7a4332 });
    house.ruin = ruin;
    buildHouse(sb, house, rand);
    const bp = f.p(9, -6);
    const barn = this.houseAt(bp.x, bp.z, j.yaw + Math.PI / 2, { type: 'barn', w: 14, d: 9, storeys: 1.6, wallColor: 0x7a5a3d, roofColor: 0x5c5f63 });
    barn.ruin = ruin * 0.8;
    buildHouse(sb, barn, rand);
    this.newHouses.push(house, barn);
    // Stone yard wall round the back with a gate facing the road.
    const stone = { color: 0x9a9488, surface: 'concrete' };
    const corners = [f.p(-17, 8), f.p(-17, -16), f.p(18, -16), f.p(18, 8)];
    for (let k = 0; k < 3; k++) {
      const a = corners[k];
      const b = corners[k + 1];
      const gy = Math.min(this.g(a.x, a.z), this.g(b.x, b.z)) - 0.3;
      sb.wall(a.x, a.z, b.x, b.z, gy, 1.5, 0.5, { ...stone, ruin: ruin * 0.6, rand }, k === 1 ? [{ at: 12, w: 3, bottom: 0, top: 3 }] : []);
    }
    // Front wall with a wide gate.
    const a = corners[3];
    const b = corners[0];
    const gy = Math.min(this.g(a.x, a.z), this.g(b.x, b.z)) - 0.3;
    sb.wall(a.x, a.z, b.x, b.z, gy, 1.5, 0.5, stone, [{ at: 17.5, w: 5, bottom: 0, top: 3 }]);
  }

  industry(j, rand) {
    const y = j.level;
    const add = (lx, lz, yaw, t) => {
      const h = this.houseAt(j.x + lx, j.z + lz, yaw, t);
      h.ruin = 0.25 + rand() * 0.3;
      buildHouse(this.sb(h.x, h.z), h, rand);
      this.newHouses.push(h);
    };
    add(-45, 15, 0, { type: 'barn', w: 40, d: 20, storeys: 2.4, wallColor: 0x8d5a46, roofColor: 0x5c5f63 });
    add(30, 28, 0, { type: 'barn', w: 28, d: 14, storeys: 2, wallColor: 0x8f8e7c, roofColor: 0x5a5d60 });
    add(30, 0, 0, { type: 'barn', w: 28, d: 14, storeys: 2, wallColor: 0x8f8e7c, roofColor: 0x5a5d60 });
    const sb = this.sb(j.x, j.z);
    sb.cylinder(j.x - 80, y + 16, j.z - 22, 1.8, 32, { color: 0x8d5a46, surface: 'concrete' });
    sb.cylinder(j.x + 75, y + 4, j.z + 30, 4, 8, { color: 0xa8a89e, surface: 'metal' });
    sb.cylinder(j.x + 75, y + 4, j.z + 42, 4, 8, { color: 0xa8a89e, surface: 'metal' });
    // Railway siding: two tracks on ballast with sleepers and rails, and freight wagons.
    for (const tz of [-38, -46]) {
      sb.box(j.x, y + 0.2, j.z + tz, 210, 0.4, 3.4, { color: 0x6e6a62, surface: 'dirt' });
      for (let x = -104; x <= 104; x += 0.9) {
        sb.box(j.x + x, y + 0.44, j.z + tz, 0.24, 0.12, 2.6, { color: 0x4a3c2c, collide: false });
      }
      for (const side of [-0.72, 0.72]) {
        sb.box(j.x, y + 0.55, j.z + tz + side, 210, 0.12, 0.08, { color: 0x5b5650, collide: false });
      }
    }
    for (let k = 0; k < 5; k++) {
      const wx = j.x - 70 + k * 30 + rand() * 6;
      const wz = j.z + (k % 2 ? -38 : -46);
      const tipped = rand() < 0.35;
      const wagon = { color: rand() < 0.5 ? 0x6a4a33 : 0x5a3a2a, surface: 'metal' };
      sb.box(wx, y + (tipped ? 1.6 : 2.3), wz + (tipped ? 2.2 : 0), 12, 2.6, 2.8, wagon, 0, 0, tipped ? 0.75 : 0);
      if (tipped) {
        continue;
      }
      for (const bx of [-4.5, 4.5]) {
        sb.box(wx + bx, y + 0.9, wz, 2.2, 0.7, 2.2, { color: 0x2a2826, collide: false });
      }
    }
  }

  sign(sb, j, y) {
    const post = { color: 0x5c4630, surface: 'wood' };
    const c = Math.cos(j.yaw);
    const s = Math.sin(j.yaw);
    sb.box(j.x - c * 0.9, y + 1, j.z + s * 0.9, 0.1, 2, 0.1, post, 0, j.yaw, 0);
    sb.box(j.x + c * 0.9, y + 1, j.z - s * 0.9, 0.1, 2, 0.1, post, 0, j.yaw, 0);
    const cell = this.labels.add(j.text.toUpperCase());
    for (const back of [0, 1]) {
      const g = new THREE.PlaneGeometry(2.2, 0.75);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, cell.u0 + (cell.u1 - cell.u0) * uv.getX(i), cell.v0 + (cell.v1 - cell.v0) * uv.getY(i));
      }
      g.rotateY(j.yaw + (back ? Math.PI : 0));
      g.translate(j.x + s * (back ? -0.03 : 0.03), y + 2.1, j.z + c * (back ? -0.03 : 0.03));
      this.signGeos.push(g);
    }
  }

  buildSigns() {
    if (!this.signGeos.length) {
      return;
    }
    let count = 0;
    for (const g of this.signGeos) {
      count += g.attributes.position.count;
    }
    const pos = new Float32Array(count * 3);
    const nrm = new Float32Array(count * 3);
    const uvs = new Float32Array(count * 2);
    const idx = [];
    let off = 0;
    for (const g of this.signGeos) {
      pos.set(g.attributes.position.array, off * 3);
      nrm.set(g.attributes.normal.array, off * 3);
      uvs.set(g.attributes.uv.array, off * 2);
      for (const i of g.index.array) {
        idx.push(i + off);
      }
      off += g.attributes.position.count;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: this.labels.texture(), roughness: 0.9 }));
    this.scene.add(mesh);
  }

  pole(sb, j, y) {
    const wood = { color: 0x4b3d2c, surface: 'wood' };
    if (j.broken) {
      sb.box(j.x, y + 1.2, j.z, 0.26, 2.4, 0.26, wood, 0.2, j.yaw, 0.15);
      sb.box(j.x + 2.6, y + 0.2, j.z, 0.24, 0.24, 5, { ...wood, collide: false }, 1.45, j.yaw + 0.6, 0);
      return;
    }
    sb.box(j.x, y + 3.8, j.z, 0.26, 7.6, 0.26, wood, j.lean, j.yaw, 0);
    sb.box(j.x, y + 7.1, j.z, 1.8, 0.14, 0.14, { ...wood, collide: false }, 0, j.yaw + Math.PI / 2, 0);
  }

  wires(sb, j) {
    const ya = this.g(j.ax, j.az) + 7.05;
    const yb = this.g(j.bx, j.bz) + 7.05;
    const len = Math.hypot(j.bx - j.ax, j.bz - j.az);
    const ry = Math.atan2(j.bx - j.ax, j.bz - j.az);
    const pitch = Math.atan2(yb - ya, len);
    for (const off of [-0.7, 0.7]) {
      const ox = Math.cos(ry) * off;
      const oz = -Math.sin(ry) * off;
      sb.box((j.ax + j.bx) / 2 + ox, (ya + yb) / 2 - 0.25, (j.az + j.bz) / 2 + oz, 0.035, 0.035, len, { color: 0x2a2826, collide: false, noShade: true }, -pitch, ry, 0);
    }
  }

  car(sb, j, y, rand) {
    const burnt = j.state === 'burnt';
    const paint = burnt ? (rand() < 0.5 ? 0x3a3530 : 0x5a3f2e) : j.paint;
    const glass = burnt ? 0x1c1b1a : 0x30383c;
    const f = { x: j.x, z: j.z, yaw: j.yaw };
    const roll = j.flip;
    // Upside-down cars rest on their roofs, cars on their side on a door.
    const lift = roll === Math.PI ? -0.35 : roll ? 0.15 : 0;
    const dims = j.type === 'van' ? { w: 1.9, l: 4.9, h: 1.9, cab: 0 } : j.type === 'hatch' ? { w: 1.7, l: 3.8, h: 0.75, cab: 1.9 } : { w: 1.8, l: 4.5, h: 0.75, cab: 2.2 };
    const put = (lx, ly, lz, w, h, d, color, collide) => {
      const c = Math.cos(f.yaw);
      const s = Math.sin(f.yaw);
      // Rolled cars: flip the local height about the car's long axis.
      let px = lx;
      let py = ly;
      if (roll) {
        const cr = Math.cos(roll);
        const sr = Math.sin(roll);
        px = lx * cr - (ly - 0.8) * sr;
        py = lx * sr + (ly - 0.8) * cr + 0.8;
      }
      const x = f.x + px * c + lz * s;
      const z = f.z - px * s + lz * c;
      sb.box(x, y + py + lift, z, w, h, d, { color, surface: 'metal', collide }, 0, f.yaw, roll);
    };
    if (j.type === 'van') {
      put(0, 1.25, 0, dims.w, dims.h, dims.l, paint, true);
      put(0, 1.6, dims.l / 2 - 0.3, dims.w - 0.1, 0.6, 0.62, glass, false);
    } else {
      put(0, 0.65, 0, dims.w, dims.h, dims.l, paint, true);
      put(0, 1.3, -0.2, dims.w - 0.15, 0.6, dims.cab, glass, false);
      put(0, 1.62, -0.2, dims.w - 0.2, 0.06, dims.cab - 0.3, paint, false);
    }
    if (!burnt || rand() < 0.5) {
      for (const lz of [dims.l / 2 - 0.8, -dims.l / 2 + 0.8]) {
        for (const side of [-1, 1]) {
          put(side * (dims.w / 2 - 0.1), 0.33, lz, 0.25, 0.62, 0.62, 0x161514, false);
        }
      }
    }
  }

  cart(sb, j, y, rand) {
    const wood = { color: 0x6b5236, surface: 'wood' };
    const c = Math.cos(j.yaw);
    const s = Math.sin(j.yaw);
    const tilt = rand() < 0.4 ? 0.35 : 0;
    sb.box(j.x, y + 0.9, j.z, 1.6, 0.15, 3, wood, tilt, j.yaw, 0);
    sb.box(j.x + c * 0.8, y + 1.2, j.z - s * 0.8, 0.1, 0.5, 3, { ...wood, collide: false }, tilt, j.yaw, 0);
    sb.box(j.x - c * 0.8, y + 1.2, j.z + s * 0.8, 0.1, 0.5, 3, { ...wood, collide: false }, tilt, j.yaw, 0);
    for (const side of [-1, 1]) {
      const geo = new THREE.CylinderGeometry(0.55, 0.55, 0.12, 10);
      geo.rotateZ(Math.PI / 2);
      geo.rotateY(j.yaw);
      geo.translate(j.x + c * 0.9 * side, y + 0.55, j.z - s * 0.9 * side);
      sb.addGeometry(geo, 0x4a3c2c);
    }
  }

  avoidCircles() {
    const out = [];
    for (const o of this.rules.taken) {
      out.push(o, { x: -o.x, z: -o.z, r: o.r });
    }
    return out;
  }

  setQuality(q) {
    this.dist = EXTRA_DIST[q] || EXTRA_DIST.medium;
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

