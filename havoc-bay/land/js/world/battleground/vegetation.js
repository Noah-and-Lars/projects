// Trees and hedgerows, instanced per 600 m cell: one draw call per kind per cell, and cells
// beyond the draw distance for the graphics level are hidden. Trunks and hedges are solid.

import * as THREE from 'three';
import { mergeGeometries } from '../../../lib/BufferGeometryUtils.js';
import { mulberry32 } from '../../core/mathx.js';
import { FIELD, regionHedges, regionWoods, toWorld } from './fields.js';
import { SPAWNS, POINT_SPAWNS, POINTS, RIVER, WOODS } from './layout.js';

const CELL = 600;
const AREA = 3000;
export const VEG_DIST = {
  low: { trees: 550, hedges: 400 },
  medium: { trees: 900, hedges: 650 },
  high: { trees: 1300, hedges: 900 },
};

// ---------- shapes (unit size, vertex coloured, merged into one geometry each) ----------

function colored(geo, hex) {
  geo.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo.index ? geo.toNonIndexed() : geo;
}

function trunk(height, r) {
  const g = new THREE.CylinderGeometry(r * 0.7, r, height, 6, 1, true);
  g.translate(0, height / 2, 0);
  return colored(g, 0x4a3a29);
}

function blob(r, x, y, z, sy, hex) {
  const g = new THREE.IcosahedronGeometry(r, 0);
  g.scale(1, sy, 1);
  g.translate(x, y, z);
  return colored(g, hex);
}

function makeShapes() {
  const oak = mergeGeometries([
    trunk(3.2, 0.28),
    blob(2.6, 0, 4.6, 0, 0.85, 0x5b7c34),
    blob(2.0, 1.3, 5.6, 0.6, 0.85, 0x66873a),
    blob(1.9, -1.1, 5.4, -0.8, 0.85, 0x557530),
  ]);
  const poplar = mergeGeometries([trunk(2.2, 0.22), blob(1.6, 0, 6.2, 0, 2.7, 0x5f8136)]);
  const pineCone = (r, h, y) => {
    const g = new THREE.ConeGeometry(r, h, 7, 1, true);
    g.translate(0, y, 0);
    return colored(g, 0x3a5a2e);
  };
  const pine = mergeGeometries([trunk(2.5, 0.25), pineCone(2.3, 4.5, 4.2), pineCone(1.7, 3.6, 6.6), pineCone(1.0, 2.6, 8.6)]);
  // Hedge: a box whose top is pulled in, so it reads as rounded from the side.
  const hg = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1);
  const p = hg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0) {
      p.setX(i, p.getX(i) * 0.62);
    }
  }
  hg.translate(0, 0.5, 0);
  hg.computeVertexNormals();
  const hedge = colored(hg, 0x52733a);
  // Shell-shattered tree: a bare grey trunk with a couple of broken limbs; and a burnt stump.
  const limb = (len, r, x, y, z, rz, rx) => {
    const g = new THREE.CylinderGeometry(r * 0.6, r, len, 5, 1, true);
    g.translate(0, len / 2, 0);
    g.rotateZ(rz);
    g.rotateX(rx);
    g.translate(x, y, z);
    return colored(g, 0x4b4741);
  };
  const deadTrunk = new THREE.CylinderGeometry(0.16, 0.3, 5.5, 6, 1, true);
  deadTrunk.translate(0, 2.75, 0);
  const dead = mergeGeometries([
    colored(deadTrunk, 0x4b4741),
    limb(2.2, 0.12, 0, 3.6, 0, 0.9, 0.2),
    limb(1.6, 0.1, 0, 4.4, 0, -1.0, -0.3),
    limb(1.2, 0.08, 0, 2.6, 0, 0.3, 1.1),
  ]);
  const stumpG = new THREE.CylinderGeometry(0.3, 0.38, 1.4, 6, 1, false);
  stumpG.translate(0, 0.7, 0);
  const stump = colored(stumpG, 0x2e2a26);
  // Dry-stone field wall (unit box, scaled per piece).
  const wg = new THREE.BoxGeometry(1, 1, 1);
  wg.translate(0, 0.5, 0);
  const wall = colored(wg, 0x8f897c);
  for (const g of [oak, poplar, pine, hedge, dead, stump, wall]) {
    g.computeVertexNormals();
  }
  return { oak, poplar, pine, hedge, dead, stump, wall };
}

// ---------- placement ----------

export class Vegetation {
  constructor(scene, terrain, physics, quality, extraAvoid) {
    this.scene = scene;
    this.terrain = terrain;
    this.physics = physics;
    this.shapes = makeShapes();
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
    this.cells = new Map();
    this.dist = VEG_DIST[quality] || VEG_DIST.medium;
    this.counts = { trees: 0, hedges: 0 };
    this.avoid = [
      ...SPAWNS.map((s) => ({ x: s.x, z: s.z, r: 14 })),
      ...POINT_SPAWNS.map((s) => ({ x: s.x, z: s.z, r: 10 })),
      ...POINTS.filter((p) => p.flag).map((p) => ({ x: p.flag.x, z: p.flag.z, r: 8 })),
      ...(extraAvoid || []),
    ];
    this.place();
    this.buildMeshes();
  }

  cellOf(x, z) {
    const ix = Math.floor((x + AREA) / CELL);
    const iz = Math.floor((z + AREA) / CELL);
    const key = ix * 100 + iz;
    let c = this.cells.get(key);
    if (!c) {
      c = { ix, iz, oak: [], poplar: [], pine: [], dead: [], stump: [], hedge: [], wall: [], meshes: [], cx: -AREA + (ix + 0.5) * CELL, cz: -AREA + (iz + 0.5) * CELL };
      this.cells.set(key, c);
    }
    return c;
  }

  // Can a tree stand here? (Off roads, out of the river, away from spawns, flags, bases.)
  treeOk(x, z, roadClear) {
    if (Math.abs(x) > AREA - 30 || Math.abs(z) > AREA - 30) {
      return false;
    }
    const t = this.terrain;
    t.withZones(x, z, 0);
    if (t.zoneW > 0.05) {
      return false;
    }
    if (t.riverDist(x, z) < RIVER.halfWidth + RIVER.bankWidth + 6) {
      return false;
    }
    const r = t.roadIndex.nearest(x, z, roadClear + 6);
    if (r && r.d < r.line.width / 2 + roadClear) {
      return false;
    }
    for (const a of this.avoid) {
      if (Math.abs(a.x - x) < a.r && Math.abs(a.z - z) < a.r) {
        return false;
      }
    }
    return true;
  }

  addTree(kind, x, z, s, rand) {
    if (!this.treeOk(x, z, 3)) {
      return;
    }
    // Near the front, shellfire has shattered or burnt many trees.
    const dmg = this.terrain.damageAt(x, z);
    const r = rand();
    if (r < dmg * 0.55) {
      kind = r < dmg * 0.22 ? 'stump' : 'dead';
    }
    const y = this.terrain.sample(x, z) - 0.15;
    this.cellOf(x, z)[kind].push({ x, y, z, s, ry: rand() * Math.PI * 2, tint: 0.82 + rand() * 0.36 });
    const trunkH = kind === 'poplar' ? 2.2 : kind === 'stump' ? 1.4 : kind === 'dead' ? 5 : 3.0;
    this.physics.batchBox(x, y + (trunkH * s) / 2, z, 0.25 * s, (trunkH * s) / 2, 0.25 * s, null, {
      kind: 'static',
      surface: 'wood',
      tree: true,
    });
    this.counts.trees++;
  }

  place() {
    const t = this.terrain;
    const rand = mulberry32(31337);
    const R = FIELD.region;
    const r0 = Math.floor(-AREA / R);
    const r1 = Math.floor(AREA / R);

    for (let rx = r0; rx <= r1; rx++) {
      for (let rz = r0; rz <= r1; rz++) {
        // Hedgerows along banked field edges, cut into ~10 m pieces.
        for (const seg of regionHedges(rx, rz)) {
          const len = Math.hypot(seg.b.x - seg.a.x, seg.b.z - seg.a.z);
          const n = Math.max(1, Math.round(len / 10));
          const ry = Math.atan2(seg.b.x - seg.a.x, seg.b.z - seg.a.z);
          for (let k = 0; k < n; k++) {
            const t0 = k / n;
            const t1 = (k + 1) / n;
            const mx = seg.a.x + (seg.b.x - seg.a.x) * ((t0 + t1) / 2);
            const mz = seg.a.z + (seg.b.z - seg.a.z) * ((t0 + t1) / 2);
            if (t.hedgeMask(mx, mz) < 0.5 || !this.treeOk(mx, mz, 6)) {
              continue;
            }
            // Shellfire has torn more gaps in the hedges near the front.
            if (rand() < t.damageAt(mx, mz) * 0.4) {
              continue;
            }
            const plen = len / n + 0.6;
            const y = t.sample(mx, mz) - 0.2;
            // About one field edge in five is a dry-stone wall instead of a hedge.
            const edgeHash = Math.abs(Math.sin(Math.round(seg.a.x) * 12.9898 + Math.round(seg.a.z) * 78.233) * 43758.5453) % 1;
            if (edgeHash < 0.2) {
              const wh = 1.05 + rand() * 0.2;
              this.cellOf(mx, mz).wall.push({ x: mx, y: y - 0.1, z: mz, ry, len: plen, h: wh, w: 0.65, tint: 0.85 + rand() * 0.3 });
              this.physics.batchBox(
                mx,
                y - 0.1 + wh / 2,
                mz,
                0.33,
                wh / 2,
                plen / 2,
                { x: 0, y: Math.sin(ry / 2), z: 0, w: Math.cos(ry / 2) },
                { kind: 'static', surface: 'concrete' },
              );
              this.counts.walls = (this.counts.walls || 0) + 1;
              continue;
            }
            const h = 1.7 + rand() * 0.8;
            const w = 1.4 + rand() * 0.5;
            this.cellOf(mx, mz).hedge.push({ x: mx, y, z: mz, ry: ry + (rand() - 0.5) * 0.04, len: plen, h, w, tint: 0.8 + rand() * 0.4 });
            this.physics.batchBox(
              mx,
              y + h / 2,
              mz,
              w * 0.4,
              h / 2,
              plen / 2,
              { x: 0, y: Math.sin(ry / 2), z: 0, w: Math.cos(ry / 2) },
              { kind: 'static', surface: 'hedge', hedge: true },
            );
            this.counts.hedges++;
            // Now and then a tree grows out of the hedge.
            if (rand() < 0.28) {
              this.addTree(rand() < 0.75 ? 'oak' : 'poplar', mx + (rand() - 0.5) * 2, mz + (rand() - 0.5) * 2, 0.8 + rand() * 0.5, rand);
            }
          }
        }
        // Woods fill their fields.
        for (const wd of regionWoods(rx, rz)) {
          const step = 8.5;
          for (let u = wd.i * FIELD.w + 4; u < (wd.i + 1) * FIELD.w - 4; u += step) {
            for (let v = wd.j * FIELD.d + 4; v < (wd.j + 1) * FIELD.d - 4; v += step) {
              const p = toWorld(u + (rand() - 0.5) * 6, v + (rand() - 0.5) * 6, wd.ca, wd.sa);
              this.addTree(rand() < 0.72 ? 'oak' : 'pine', p.x, p.z, 0.75 + rand() * 0.55, rand);
            }
          }
        }
      }
    }

    // The two big woods on each side.
    for (const wd of WOODS) {
      const c = Math.cos(wd.ang);
      const sn = Math.sin(wd.ang);
      for (let u = -wd.hw + 4; u < wd.hw - 4; u += 8) {
        for (let v = -wd.hd + 4; v < wd.hd - 4; v += 8) {
          const uu = u + (rand() - 0.5) * 6;
          const vv = v + (rand() - 0.5) * 6;
          // Inverse of woodAt's turn: world = centre + R(-ang) (u, v).
          const x = wd.x + uu * c + vv * sn;
          const z = wd.z - uu * sn + vv * c;
          this.addTree(rand() < 0.6 ? 'oak' : 'pine', x, z, 0.8 + rand() * 0.6, rand);
        }
      }
    }

    // Lone trees in the open.
    for (let i = 0; i < 260; i++) {
      this.addTree('oak', (rand() * 2 - 1) * (AREA - 50), (rand() * 2 - 1) * (AREA - 50), 0.9 + rand() * 0.6, rand);
    }

    // Poplars lining the roads out of each base towards the first village, and willow-like
    // oaks along the river banks.
    for (const road of t.roads) {
      if (!road.id.startsWith('blue-gate-A') && !road.id.startsWith('A-B')) {
        continue;
      }
      for (let i = 20; i < road.pts.length - 20; i += 7) {
        const a = road.pts[i - 1];
        const b = road.pts[i + 1];
        const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const nx = -(b.z - a.z) / tl;
        const nz = (b.x - a.x) / tl;
        for (const side of [-1, 1]) {
          const off = 9 + rand();
          this.addTree('poplar', road.pts[i].x + nx * off * side, road.pts[i].z + nz * off * side, 0.9 + rand() * 0.3, rand);
        }
      }
    }
    for (let i = 0; i < t.riverPts.length; i++) {
      const p = t.riverPts[i];
      if (Math.abs(p.x) > AREA - 50 || Math.abs(p.z) > AREA - 50 || rand() < 0.35) {
        continue;
      }
      const a = t.riverPts[Math.max(0, i - 1)];
      const b = t.riverPts[Math.min(t.riverPts.length - 1, i + 1)];
      const tl = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const nx = -(b.z - a.z) / tl;
      const nz = (b.x - a.x) / tl;
      const side = rand() < 0.5 ? -1 : 1;
      const off = RIVER.halfWidth + RIVER.bankWidth + 9 + rand() * 12;
      this.addTree('oak', p.x + nx * off * side, p.z + nz * off * side, 0.8 + rand() * 0.4, rand);
    }
  }

  buildMeshes() {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const col = new THREE.Color();
    for (const c of this.cells.values()) {
      for (const kind of ['oak', 'poplar', 'pine', 'dead', 'stump', 'hedge', 'wall']) {
        const list = c[kind];
        if (!list.length) {
          continue;
        }
        const mesh = new THREE.InstancedMesh(this.shapes[kind], this.material, list.length);
        list.forEach((it, i) => {
          if (kind === 'hedge' || kind === 'wall') {
            e.set(0, it.ry, 0);
            scl.set(it.w, it.h, it.len);
          } else {
            e.set((it.tint - 1) * 0.08, it.ry, 0);
            scl.set(it.s, it.s * (0.9 + (it.tint - 0.8) * 0.4), it.s);
          }
          q.setFromEuler(e);
          pos.set(it.x, it.y, it.z);
          m.compose(pos, q, scl);
          mesh.setMatrixAt(i, m);
          col.setRGB(it.tint, it.tint * (0.95 + (it.tint - 1) * 0.3), it.tint * 0.9);
          mesh.setColorAt(i, col);
        });
        mesh.computeBoundingSphere();
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.kind = kind;
        mesh.matrixAutoUpdate = false;
        this.scene.add(mesh);
        c.meshes.push(mesh);
      }
    }
  }

  setQuality(q) {
    this.dist = VEG_DIST[q] || VEG_DIST.medium;
  }

  // Hide cells beyond the draw distance (hedges vanish sooner than trees).
  update(cam) {
    let visible = 0;
    for (const c of this.cells.values()) {
      const dx = Math.max(Math.abs(cam.x - c.cx) - CELL / 2, 0);
      const dz = Math.max(Math.abs(cam.z - c.cz) - CELL / 2, 0);
      const d = Math.hypot(dx, dz, Math.max(0, cam.y - 300) * 0.5);
      for (const mesh of c.meshes) {
        const k = mesh.userData.kind;
        const limit = k === 'hedge' || k === 'wall' ? this.dist.hedges : this.dist.trees;
        mesh.visible = d < limit;
        if (mesh.visible) {
          visible++;
        }
      }
    }
    this.visibleMeshes = visible;
  }
}

