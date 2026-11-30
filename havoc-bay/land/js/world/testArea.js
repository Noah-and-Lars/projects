// Phase 1 test area: a 1.6 x 1.6 km patch of farmland built to test how the soldier feels.
// Spawn pad, shooting range (25-400 m), a two-storey building, slope ramps, step blocks,
// an obstacle course and a hill with a winding road.
//
// Coordinates: x east, z south (so the range runs north, towards -z), y up, metres.

import * as THREE from 'three';
import { mulberry32, makeNoise2D, fbm, smoothstep, clamp, lerp, DEG } from '../core/mathx.js';
import { StaticBuilder } from './staticBuilder.js';
import { LabelAtlas } from './labels.js';

const SIZE = 1600;
const CELLS = 320;
const CELL = SIZE / CELLS;
const HALF = SIZE / 2;
const BOUNDARY = 700;

const HILL = { x: 340, z: 190, r: 230, h: 38 };
const ROAD_HALF = 3.5;
const ROAD_FULL = 4.5;
const ROAD_FADE = 14;
const ROAD_MAX_GRADE = 0.1;

const ZONES = [
  { name: 'spawn', type: 'circle', x: 0, z: 25, r: 30, fade: 40, h: 0 },
  { name: 'range', type: 'rect', x0: -45, x1: 45, z0: -475, z1: 8, fade: 30, h: 0 },
  { name: 'building', type: 'rect', x0: -110, x1: -80, z0: 42, z1: 70, fade: 20, h: 0 },
  { name: 'ramps', type: 'rect', x0: -214, x1: -96, z0: -142, z1: -48, fade: 25, h: 0 },
  { name: 'course', type: 'rect', x0: 50, x1: 122, z0: -27, z1: 42, fade: 20, h: 0 },
];

const RANGE_LANES = [
  { d: 25, x: -14, w: 0.5, h: 1.0 },
  { d: 50, x: -7, w: 0.5, h: 1.0 },
  { d: 100, x: 0, w: 0.5, h: 1.0 },
  { d: 200, x: 7, w: 0.6, h: 1.0 },
  { d: 400, x: 14, w: 1.0, h: 1.4 },
];
const FIRING_LINE_Z = -1;

const RAMPS = [
  { angle: 25, x: -190 },
  { angle: 35, x: -165 },
  { angle: 45, x: -140 },
  { angle: 55, x: -115 },
];
const RAMP_TOP = 5;
const RAMP_EDGE_Z = -110;

const STEPS = [
  { h: 0.2, x: -190 },
  { h: 0.3, x: -170 },
  { h: 0.4, x: -150 },
  { h: 0.5, x: -130 },
];

const C = {
  grass: new THREE.Color(0x5b7a35),
  grass2: new THREE.Color(0x6f8a3c),
  mown: new THREE.Color(0x76944a),
  dirt: new THREE.Color(0x7b6a4a),
  rock: new THREE.Color(0x7d7869),
  verge: new THREE.Color(0x66733f),
};

function zoneWeight(z, x, zz) {
  if (z.type === 'circle') {
    const d = Math.hypot(x - z.x, zz - z.z) - z.r;
    return 1 - smoothstep(0, z.fade, d);
  }
  const dx = Math.max(z.x0 - x, 0, x - z.x1);
  const dz = Math.max(z.z0 - zz, 0, zz - z.z1);
  const d = Math.hypot(dx, dz);
  return 1 - smoothstep(0, z.fade, d);
}

function inZone(z, x, zz, margin) {
  if (z.type === 'circle') {
    return Math.hypot(x - z.x, zz - z.z) < z.r + margin;
  }
  return x > z.x0 - margin && x < z.x1 + margin && zz > z.z0 - margin && zz < z.z1 + margin;
}

export class TestArea {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.noise = makeNoise2D(1337);
    this.targets = [];
    this.spawn = { x: 0, z: 30, yaw: 0 };
    this.boundary = BOUNDARY;
    this.labels = new LabelAtlas();
    this.signGeo = [];

    this.buildRoad();
    this.buildTerrain();
    this.buildRoadMesh();
    this.buildOuterGround();
    this.buildBoundary();

    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
    const sb = new StaticBuilder(physics);
    this.builder = sb;
    this.buildSpawn(sb);
    this.buildRange(sb);
    this.buildHouse(sb);
    this.buildRamps(sb);
    this.buildCourse(sb);
    const staticMesh = sb.build(this.mat);
    if (staticMesh) {
      scene.add(staticMesh);
    }
    this.buildSigns();
    this.buildTrees();
  }

  // ---------- terrain ----------

  natural(x, z) {
    let h = fbm(this.noise, x / 190, z / 190, 3) * 2.6;
    h += this.noise(x / 47 + 31.7, z / 47 - 12.1) * 0.6;
    const dh = Math.hypot(x - HILL.x, z - HILL.z);
    if (dh < HILL.r) {
      h += HILL.h * 0.5 * (1 + Math.cos((Math.PI * dh) / HILL.r));
    }
    const edge = Math.max(Math.abs(x), Math.abs(z));
    h += smoothstep(BOUNDARY - 60, HALF - 10, edge) * 55;
    return h;
  }

  // Terrain before the road is cut in: natural ground, flattened pads, the range backstop.
  beforeRoad(x, z) {
    let h = this.natural(x, z);
    for (const zn of ZONES) {
      const w = zoneWeight(zn, x, z);
      if (w > 0) {
        h = lerp(h, zn.h, w);
      }
    }
    // Earth backstop behind the 400 m target.
    const berm = (1 - smoothstep(0, 24, Math.abs(z + 505))) * (1 - smoothstep(60, 95, Math.abs(x)));
    h += berm * 12;
    return h;
  }

  buildRoad() {
    // Approach from the spawn pad, then one turn of a spiral up the hill.
    const pts = [];
    const th0 = Math.atan2(25 - HILL.z, 0 - HILL.x);
    const r0 = 215;
    const r1 = 22;
    const startX = HILL.x + Math.cos(th0) * r0;
    const startZ = HILL.z + Math.sin(th0) * r0;
    const ax = 22;
    const az = 48;
    const approachLen = Math.hypot(startX - ax, startZ - az);
    for (let s = 0; s < approachLen; s += 2) {
      const t = s / approachLen;
      pts.push(new THREE.Vector2(lerp(ax, startX, t), lerp(az, startZ, t)));
    }
    const steps = 2000;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const th = th0 + t * Math.PI * 2;
      const r = lerp(r0, r1, t);
      pts.push(new THREE.Vector2(HILL.x + Math.cos(th) * r, HILL.z + Math.sin(th) * r));
    }
    // Resample every 2 m.
    const samples = [pts[0].clone()];
    let carry = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const seg = a.distanceTo(b);
      let pos = 2 - carry;
      while (pos <= seg) {
        samples.push(a.clone().lerp(b, pos / seg));
        pos += 2;
      }
      carry = seg - (pos - 2);
    }
    // Heights: follow the ground, smoothed, then limit the grade.
    const raw = samples.map((p) => this.beforeRoad(p.x, p.y));
    const n = samples.length;
    const hs = new Float32Array(n);
    const win = 15;
    for (let i = 0; i < n; i++) {
      let sum = 0;
      let cnt = 0;
      for (let j = Math.max(0, i - win); j <= Math.min(n - 1, i + win); j++) {
        sum += raw[j];
        cnt++;
      }
      hs[i] = sum / cnt;
    }
    const maxStep = ROAD_MAX_GRADE * 2;
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < n; i++) {
        hs[i] = clamp(hs[i], hs[i - 1] - maxStep, hs[i - 1] + maxStep);
      }
      for (let i = n - 2; i >= 0; i--) {
        hs[i] = clamp(hs[i], hs[i + 1] - maxStep, hs[i + 1] + maxStep);
      }
    }
    this.road = { pts: samples, h: hs };
    this.roadEnd = { x: samples[n - 1].x, z: samples[n - 1].y, h: hs[n - 1] };
    // Spatial buckets so nearest-road lookups are quick.
    this.roadBucket = new Map();
    for (let i = 0; i < n - 1; i++) {
      const key = this.bucketKey(samples[i].x, samples[i].y);
      if (!this.roadBucket.has(key)) {
        this.roadBucket.set(key, []);
      }
      this.roadBucket.get(key).push(i);
    }
  }

  bucketKey(x, z) {
    return Math.floor(x / 20) * 10000 + Math.floor(z / 20);
  }

  // Distance from (x, z) to the road centre line and the road height there.
  nearestRoad(x, z) {
    let best = Infinity;
    let bestH = 0;
    const bx = Math.floor(x / 20);
    const bz = Math.floor(z / 20);
    const pts = this.road.pts;
    const hs = this.road.h;
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const list = this.roadBucket.get((bx + i) * 10000 + (bz + j));
        if (!list) {
          continue;
        }
        for (const k of list) {
          const a = pts[k];
          const b = pts[k + 1];
          const abx = b.x - a.x;
          const abz = b.y - a.y;
          const len2 = abx * abx + abz * abz;
          let t = ((x - a.x) * abx + (z - a.y) * abz) / len2;
          t = clamp(t, 0, 1);
          const px = a.x + abx * t;
          const pz = a.y + abz * t;
          const d = Math.hypot(x - px, z - pz);
          if (d < best) {
            best = d;
            bestH = lerp(hs[k], hs[k + 1], t);
          }
        }
      }
    }
    return { d: best, h: bestH };
  }

  heightAt(x, z) {
    let h = this.beforeRoad(x, z);
    const r = this.nearestRoad(x, z);
    if (r.d < ROAD_FADE) {
      const w = 1 - smoothstep(ROAD_FULL, ROAD_FADE, r.d);
      h = lerp(h, r.h, w);
    }
    const e = this.roadEnd;
    const de = Math.hypot(x - e.x, z - e.z);
    if (de < 40) {
      h = lerp(h, e.h, 1 - smoothstep(16, 40, de));
    }
    return h;
  }

  buildTerrain() {
    const n = CELLS;
    const heights = new Float32Array((n + 1) * (n + 1));
    for (let iz = 0; iz <= n; iz++) {
      for (let ix = 0; ix <= n; ix++) {
        heights[iz * (n + 1) + ix] = this.heightAt(-HALF + ix * CELL, -HALF + iz * CELL);
      }
    }
    this.heights = heights;

    const geo = new THREE.BufferGeometry();
    const count = (n + 1) * (n + 1);
    const pos = new Float32Array(count * 3);
    for (let iz = 0; iz <= n; iz++) {
      for (let ix = 0; ix <= n; ix++) {
        const i = iz * (n + 1) + ix;
        pos[i * 3] = -HALF + ix * CELL;
        pos[i * 3 + 1] = heights[i];
        pos[i * 3 + 2] = -HALF + iz * CELL;
      }
    }
    const idx = new Uint32Array(n * n * 6);
    let k = 0;
    for (let iz = 0; iz < n; iz++) {
      for (let ix = 0; ix < n; ix++) {
        const a = iz * (n + 1) + ix;
        const b = a + 1;
        const c = a + (n + 1);
        const d = c + 1;
        idx[k++] = a;
        idx[k++] = c;
        idx[k++] = b;
        idx[k++] = b;
        idx[k++] = c;
        idx[k++] = d;
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();

    const colors = new Float32Array(count * 3);
    const nrm = geo.attributes.normal;
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const x = pos[i * 3];
      const z = pos[i * 3 + 2];
      const ny = nrm.getY(i);
      const v = this.noise(x / 23 + 7.3, z / 23 - 3.1) * 0.5 + 0.5;
      col.copy(C.grass).lerp(C.grass2, v);
      let mown = 0;
      for (const zn of ZONES) {
        mown = Math.max(mown, zoneWeight(zn, x, z));
      }
      col.lerp(C.mown, mown * 0.6);
      const road = this.nearestRoad(x, z);
      if (road.d < ROAD_FADE) {
        col.lerp(C.verge, (1 - smoothstep(ROAD_HALF, ROAD_FADE, road.d)) * 0.7);
      }
      const steep = 1 - smoothstep(0.72, 0.9, ny);
      col.lerp(C.dirt, steep * 0.85);
      if (ny < 0.6) {
        col.lerp(C.rock, 0.6);
      }
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.terrainMesh = mesh;

    this.physics.addHeightfield(n, SIZE, heights, 'grass');
  }

  // The road is drawn as a ribbon just above the ground, its height read back from the
  // physics surface so it matches what the soldier walks on.
  buildRoadMesh() {
    const pts = this.road.pts;
    const n = pts.length;
    const pos = new Float32Array(n * 2 * 3);
    const colors = new Float32Array(n * 2 * 3);
    const base = new THREE.Color(0x77694f);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n - 1, i + 1)];
      let tx = b.x - a.x;
      let tz = b.y - a.y;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl;
      tz /= tl;
      const nx = -tz;
      const nz = tx;
      for (let s = 0; s < 2; s++) {
        const side = s === 0 ? -1 : 1;
        const x = pts[i].x + nx * ROAD_HALF * side;
        const z = pts[i].y + nz * ROAD_HALF * side;
        const y = this.physics.groundY(x, z, this.road.h[i] + 20) + 0.07;
        const j = (i * 2 + s) * 3;
        pos[j] = x;
        pos[j + 1] = y;
        pos[j + 2] = z;
        const v = 0.85 + this.noise(x / 3.1, z / 3.1) * 0.12;
        c.copy(base).multiplyScalar(v);
        colors[j] = c.r;
        colors[j + 1] = c.g;
        colors[j + 2] = c.b;
      }
    }
    const idx = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    // Make sure every normal faces up whichever way the strip was wound.
    const nrm = geo.attributes.normal;
    for (let i = 0; i < nrm.count; i++) {
      if (nrm.getY(i) < 0) {
        nrm.setXYZ(i, -nrm.getX(i), -nrm.getY(i), -nrm.getZ(i));
      }
    }
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  buildOuterGround() {
    const geo = new THREE.RingGeometry(HALF - 2, 9000, 48, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0x5f7a3a, roughness: 1 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 50;
    this.scene.add(mesh);
  }

  buildBoundary() {
    const B = BOUNDARY;
    const info = { kind: 'static', surface: 'grass', boundary: true };
    this.physics.addBox(0, 100, -B - 1, B + 2, 200, 1, null, info);
    this.physics.addBox(0, 100, B + 1, B + 2, 200, 1, null, info);
    this.physics.addBox(-B - 1, 100, 0, 1, 200, B + 2, null, info);
    this.physics.addBox(B + 1, 100, 0, 1, 200, B + 2, null, info);
  }

  // ---------- features ----------

  buildSpawn(sb) {
    sb.box(0, -0.2, 28, 22, 0.5, 22, { color: 0x8c8a82, surface: 'concrete', noShade: true });
    // Ammo crate.
    this.ammo = { x: 8, y: 0.05, z: 33 };
    sb.box(8, 0.05 + 0.4, 33, 1.3, 0.8, 0.8, { color: 0x4f5a34, surface: 'wood' });
    sb.box(8, 0.05 + 0.82, 33, 1.32, 0.04, 0.82, { color: 0x3c4428, surface: 'wood' });
    this.sign(8, 33.7, 0, 'AMMO', 1.4, 1.0);
  }

  buildRange(sb) {
    const bag = { color: 0x8f8160, surface: 'dirt' };
    for (let i = 0; i < 6; i++) {
      const x0 = -24 + i * 8;
      sb.box(x0 + 3, 0.375, FIRING_LINE_Z, 6, 0.75, 0.7, bag);
    }
    this.sign(-30, FIRING_LINE_Z + 0.5, 0, 'RANGE', 2.2, 1.4);

    const plateGeo = new THREE.BoxGeometry(1, 1, 1);
    plateGeo.translate(0, 0.5, 0);
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.3 });
    this.plates = new THREE.InstancedMesh(plateGeo, plateMat, RANGE_LANES.length);
    this.plates.castShadow = true;
    this.plates.receiveShadow = true;
    this.plates.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    RANGE_LANES.forEach((lane, i) => {
      const z = FIRING_LINE_Z - lane.d;
      const gy = this.heightAt(lane.x, z);
      // Sandbag mound in front protects the post; the plate's hinge sits 0.5 m up.
      sb.box(lane.x, gy + 0.22, z + 0.7, lane.w + 0.9, 0.45, 0.6, bag);
      sb.box(lane.x, gy + 0.25, z - 0.12, 0.12, 0.5, 0.12, { color: 0x3a3a38, surface: 'metal' });
      const t = {
        index: i,
        lane,
        x: lane.x,
        z,
        hingeY: gy + 0.5,
        distance: lane.d,
        state: 'up',
        angle: 0,
        timer: 0,
        flash: 0,
        hits: 0,
        collider: null,
      };
      t.collider = this.physics.addBox(
        lane.x,
        t.hingeY + lane.h / 2,
        z,
        lane.w / 2,
        lane.h / 2,
        0.02,
        null,
        { kind: 'target', surface: 'metal', target: t },
      );
      this.targets.push(t);
      this.sign(lane.x + lane.w / 2 + 1.1, z + 0.2, 0, lane.d + ' m', 1.2, 1.2);
      // Small lane marker just past the firing line, off to the side of the line of fire.
      this.sign(lane.x + 2.2, FIRING_LINE_Z - 4, 0, lane.d + ' m', 0.8, 0.25);
    });
    this.updatePlates();
    this.scene.add(this.plates);
  }

  hitTarget(t) {
    t.hits++;
    t.flash = 0.15;
    if (t.state === 'up') {
      t.state = 'falling';
      t.timer = 0;
      t.collider.setEnabled(false);
    }
  }

  updatePlates() {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const col = new THREE.Color();
    for (const t of this.targets) {
      e.set(-t.angle, 0, 0);
      q.setFromEuler(e);
      p.set(t.x, t.hingeY, t.z);
      s.set(t.lane.w, t.lane.h, 0.04);
      m.compose(p, q, s);
      this.plates.setMatrixAt(t.index, m);
      col.set(t.flash > 0 ? 0xff8a3d : 0xe3dfd2);
      this.plates.setColorAt(t.index, col);
    }
    this.plates.instanceMatrix.needsUpdate = true;
    if (this.plates.instanceColor) {
      this.plates.instanceColor.needsUpdate = true;
    }
  }

  buildHouse(sb) {
    // 12 x 10 m, two storeys and a flat roof. Door on the east side, facing the spawn pad.
    const x0 = -101;
    const x1 = -89;
    const z0 = 50;
    const z1 = 60;
    const T = 0.3;
    const plaster = { color: 0xb8b09f, surface: 'concrete' };
    const slab = { color: 0x8b8a84, surface: 'concrete' };
    const stair = { color: 0x9b958a, surface: 'concrete' };
    const g0 = 0.15;
    const f1 = 3.55;
    const roof = 6.8;
    const st = 3.2;

    sb.box((x0 + x1) / 2, g0 / 2 - 0.05, (z0 + z1) / 2, x1 - x0 + 0.6, g0 + 0.1, z1 - z0 + 0.6, slab);

    const win = (at) => ({ at, w: 1.2, bottom: 0.9, top: 2.1 });
    const door = { at: 5, w: 1.4, bottom: 0, top: 2.3 };
    // Ground floor walls (outer faces on the footprint).
    sb.wall(x0, z0 + T / 2, x1, z0 + T / 2, g0, st, T, plaster, [win(3), win(9)]);
    sb.wall(x0, z1 - T / 2, x1, z1 - T / 2, g0, st, T, plaster, [win(3), win(9)]);
    sb.wall(x0 + T / 2, z0 + T, x0 + T / 2, z1 - T, g0, st, T, plaster, [win(4.7)]);
    sb.wall(x1 - T / 2, z0 + T, x1 - T / 2, z1 - T, g0, st, T, plaster, [door]);
    // Flight 1 runs west along the north wall, from x = -95 (open floor by the door) up to
    // x = -99.5, where it lands on the first floor. The slab is open above the flight.
    const steps = 16;
    const tread = 0.28;
    const run = steps * tread;
    const f1Start = -95.0;
    const f1Top = f1Start - run;
    const holeZ = z0 + T + 1.3;
    const slabT = f1 - (g0 + st);
    const slabY = f1 - slabT / 2;
    sb.box((f1Start + x1) / 2, slabY, (z0 + z1) / 2, x1 - f1Start, slabT, z1 - z0, slab);
    sb.box((x0 + f1Start) / 2, slabY, (holeZ + z1) / 2, f1Start - x0, slabT, z1 - holeZ, slab);
    sb.box((x0 + f1Top) / 2, slabY, (z0 + holeZ) / 2, f1Top - x0, slabT, holeZ - z0, slab);
    // Rails along the open side and the end of the stairwell on the first floor.
    sb.box((f1Top + f1Start) / 2 + 0.3, f1 + 0.45, holeZ + 0.05, f1Start - f1Top - 0.6, 0.9, 0.08, plaster);
    sb.box(f1Start + 0.04, f1 + 0.45, (z0 + T + holeZ) / 2, 0.08, 0.9, holeZ - z0 - T, plaster);
    // First floor walls.
    sb.wall(x0, z0 + T / 2, x1, z0 + T / 2, f1, st, T, plaster, [win(3), win(9)]);
    sb.wall(x0, z1 - T / 2, x1, z1 - T / 2, f1, st, T, plaster, [win(3), win(6.5)]);
    sb.wall(x0 + T / 2, z0 + T, x0 + T / 2, z1 - T, f1, st, T, plaster, [win(4.7)]);
    sb.wall(x1 - T / 2, z0 + T, x1 - T / 2, z1 - T, f1, st, T, plaster, [win(3), win(7)]);
    // Flight 2 runs west along the south wall, from x = -92 up to the roof at x = -96.5.
    const f2Start = -92.0;
    const f2Top = f2Start - run;
    const rHoleZ = z1 - T - 1.3;
    const roofT = 0.25;
    const roofY = roof - roofT / 2;
    sb.box((x0 + f2Top) / 2, roofY, (z0 + z1) / 2, f2Top - x0, roofT, z1 - z0, slab);
    sb.box((f2Top + x1) / 2, roofY, (z0 + rHoleZ) / 2, x1 - f2Top, roofT, rHoleZ - z0, slab);
    sb.box((f2Start + x1) / 2, roofY, (rHoleZ + z1) / 2, x1 - f2Start, roofT, z1 - rHoleZ, slab);
    const par = 1.0;
    sb.box((x0 + x1) / 2, roof + par / 2, z0 + 0.1, x1 - x0, par, 0.2, plaster);
    sb.box((x0 + x1) / 2, roof + par / 2, z1 - 0.1, x1 - x0, par, 0.2, plaster);
    sb.box(x0 + 0.1, roof + par / 2, (z0 + z1) / 2, 0.2, par, z1 - z0, plaster);
    sb.box(x1 - 0.1, roof + par / 2, (z0 + z1) / 2, 0.2, par, z1 - z0, plaster);
    // Rails round the roof hatch (the west side stays open: that's where the stairs come out).
    sb.box((f2Top + f2Start) / 2 + 0.3, roof + 0.45, rHoleZ - 0.05, f2Start - f2Top - 0.6, 0.9, 0.08, plaster);
    sb.box(f2Start + 0.04, roof + 0.45, (rHoleZ + z1 - T) / 2, 0.08, 0.9, z1 - T - rHoleZ, plaster);
    // The flights themselves.
    sb.stairs(f1Start, g0, z0 + T + 0.65, -Math.PI / 2, 1.2, steps, (f1 - g0) / steps, tread, stair);
    sb.stairs(f2Start, f1, z1 - T - 0.65, -Math.PI / 2, 1.2, steps, (roof - f1) / steps, tread, stair);
    this.house = {
      x0,
      x1,
      z0,
      z1,
      door: { x: x1, z: z0 + 5 },
      roofY: roof,
      floor1Y: f1,
      flight1: { x: f1Start, z: z0 + T + 0.65, topX: f1Top },
      flight2: { x: f2Start, z: z1 - T - 0.65, topX: f2Top },
    };
  }

  buildRamps(sb) {
    const conc = { color: 0x908c80, surface: 'concrete' };
    // The platform the ramps climb to.
    sb.box(-155, RAMP_TOP / 2 - 0.5, RAMP_EDGE_Z - 12.5, 100, RAMP_TOP + 1, 25, conc);
    this.ramps = [];
    for (const r of RAMPS) {
      const a = r.angle * DEG;
      const L = RAMP_TOP / Math.tan(a);
      const len = RAMP_TOP / Math.sin(a);
      const t = 0.6;
      const midY = RAMP_TOP / 2 - (Math.cos(a) * t) / 2;
      const midZ = RAMP_EDGE_Z + L / 2 - (Math.sin(a) * t) / 2;
      sb.box(r.x, midY, midZ, 6, t, len + 0.4, { color: 0x9d9789, surface: 'concrete' }, a, 0, 0);
      this.ramps.push({ angle: r.angle, x: r.x, bottomZ: RAMP_EDGE_Z + L, topZ: RAMP_EDGE_Z });
      this.sign(r.x - 3.6, RAMP_EDGE_Z + L + 2, 0, r.angle + '°', 1.0, 1.4);
    }
    // Step blocks: 0.4 m is the highest the soldier steps up without jumping.
    this.steps = [];
    for (const s of STEPS) {
      sb.box(s.x, s.h / 2, -62, 4, s.h, 4, { color: 0x8d8579, surface: 'concrete' });
      this.steps.push({ h: s.h, x: s.x, z: -62 });
      this.sign(s.x - 2.6, -58.5, 0, s.h.toFixed(1) + ' m', 0.9, 1.0);
    }
  }

  buildCourse(sb) {
    const brick = { color: 0x8a5a48, surface: 'concrete' };
    const walls = [
      { h: 0.4, z: 30 },
      { h: 0.6, z: 18 },
      { h: 1.0, z: 6 },
      { h: 1.6, z: -6 },
    ];
    for (const w of walls) {
      sb.box(85, w.h / 2, w.z, 14, w.h, 0.35, brick);
      this.sign(76.5, w.z + 0.8, 0, w.h.toFixed(1) + ' m', 0.9, 1.0);
    }
    // Crates for cover, stacked one and two high.
    const wood = { color: 0x7a6040, surface: 'wood' };
    const rand = mulberry32(99);
    for (let i = 0; i < 14; i++) {
      const x = 100 + rand() * 18;
      const z = -22 + rand() * 60;
      const ry = rand() * Math.PI;
      const stack = rand() < 0.35 ? 2 : 1;
      for (let k = 0; k < stack; k++) {
        sb.box(x, 0.6 + k * 1.2, z, 1.2, 1.2, 1.2, wood, 0, ry + k * 0.3, 0);
      }
    }
  }

  // ---------- signs ----------

  // A board on two posts showing `text`, facing +z rotated by `ry`.
  sign(x, z, ry, text, width, height) {
    const gy = this.heightAt(x, z);
    const w = width;
    const bh = Math.max(0.35, w * 0.5);
    const cell = this.labels.add(text);
    const fx = Math.cos(ry);
    const fz = -Math.sin(ry);
    const post = { color: 0x5c4630, surface: 'wood' };
    this.builder.box(x - fx * w * 0.4, gy + height / 2, z - fz * w * 0.4, 0.07, height, 0.07, post, 0, ry, 0);
    this.builder.box(x + fx * w * 0.4, gy + height / 2, z + fz * w * 0.4, 0.07, height, 0.07, post, 0, ry, 0);
    this.builder.box(x, gy + height + bh / 2, z - Math.cos(ry) * 0.03, w + 0.06, bh + 0.06, 0.04, post, 0, ry, 0);
    const g = new THREE.PlaneGeometry(w, bh);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, lerp(cell.u0, cell.u1, uv.getX(i)), lerp(cell.v0, cell.v1, uv.getY(i)));
    }
    g.rotateY(ry);
    g.translate(x + Math.sin(ry) * 0.0, gy + height + bh / 2, z + Math.cos(ry) * 0.0);
    this.signGeo.push(g);
  }

  buildSigns() {
    if (this.signGeo.length === 0) {
      return;
    }
    const geos = this.signGeo;
    // Merge by hand (positions, normals, uvs) into one mesh with the label atlas.
    let count = 0;
    for (const g of geos) {
      count += g.attributes.position.count;
    }
    const pos = new Float32Array(count * 3);
    const nrm = new Float32Array(count * 3);
    const uvs = new Float32Array(count * 2);
    const idx = [];
    let off = 0;
    for (const g of geos) {
      pos.set(g.attributes.position.array, off * 3);
      nrm.set(g.attributes.normal.array, off * 3);
      uvs.set(g.attributes.uv.array, off * 2);
      for (const i of g.index.array) {
        idx.push(i + off);
      }
      off += g.attributes.position.count;
      g.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    const mat = new THREE.MeshStandardMaterial({ map: this.labels.texture(), roughness: 0.9 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.signGeo = [];
  }

  // ---------- trees ----------

  blocked(x, z, margin) {
    for (const zn of ZONES) {
      if (inZone(zn, x, z, margin)) {
        return true;
      }
    }
    if (this.nearestRoad(x, z).d < 9 + margin * 0.3) {
      return true;
    }
    if (Math.hypot(x - this.roadEnd.x, z - this.roadEnd.z) < 30) {
      return true;
    }
    // Keep the range's line of fire and backstop clear.
    if (Math.abs(x) < 70 && z < 10 && z > -540) {
      return true;
    }
    return Math.max(Math.abs(x), Math.abs(z)) > BOUNDARY - 15;
  }

  buildTrees() {
    const rand = mulberry32(4242);
    const spots = [];
    const tryAdd = (x, z) => {
      if (!this.blocked(x, z, 6)) {
        spots.push({ x, z, s: 0.75 + rand() * 0.6, lean: (rand() - 0.5) * 0.06 });
      }
    };
    for (let c = 0; c < 18; c++) {
      const cx = (rand() * 2 - 1) * 620;
      const cz = (rand() * 2 - 1) * 620;
      const r = 20 + rand() * 35;
      const n = 8 + Math.floor(rand() * 22);
      for (let i = 0; i < n; i++) {
        const a = rand() * Math.PI * 2;
        const d = Math.sqrt(rand()) * r;
        tryAdd(cx + Math.cos(a) * d, cz + Math.sin(a) * d);
      }
    }
    for (let i = 0; i < 70; i++) {
      tryAdd((rand() * 2 - 1) * 660, (rand() * 2 - 1) * 660);
    }

    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 1, 6);
    trunkGeo.translate(0, 0.5, 0);
    const crownGeo = new THREE.IcosahedronGeometry(1, 1);
    crownGeo.scale(1, 1.25, 1);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4d3a28, roughness: 1 });
    // White base: each tree's own green comes from its instance colour.
    const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, spots.length);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, spots.length);
    trunks.castShadow = true;
    crowns.castShadow = true;
    crowns.receiveShadow = true;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const col = new THREE.Color();
    spots.forEach((t, i) => {
      const gy = this.heightAt(t.x, t.z) - 0.2;
      const trunkH = 4.5 * t.s;
      e.set(t.lean, rand() * Math.PI * 2, t.lean * 0.7);
      q.setFromEuler(e);
      p.set(t.x, gy, t.z);
      s.set(t.s, trunkH, t.s);
      m.compose(p, q, s);
      trunks.setMatrixAt(i, m);
      const cr = 2.6 * t.s;
      p.set(t.x, gy + trunkH + cr * 0.7, t.z);
      s.set(cr, cr, cr);
      m.compose(p, q, s);
      crowns.setMatrixAt(i, m);
      col.setHSL(0.24 + rand() * 0.05, 0.38 + rand() * 0.15, 0.24 + rand() * 0.08);
      crowns.setColorAt(i, col);
      this.physics.addBox(t.x, gy + trunkH / 2, t.z, 0.22 * t.s, trunkH / 2, 0.22 * t.s, null, {
        kind: 'static',
        surface: 'wood',
      });
    });
    this.scene.add(trunks);
    this.scene.add(crowns);
    this.treeCount = spots.length;
  }

  // ---------- per-frame ----------

  update(dt) {
    let dirty = false;
    for (const t of this.targets) {
      if (t.flash > 0) {
        t.flash -= dt;
        dirty = true;
      }
      if (t.state === 'falling') {
        t.angle += dt * 7;
        if (t.angle >= 85 * DEG) {
          t.angle = 85 * DEG;
          t.state = 'down';
          t.timer = 3;
        }
        dirty = true;
      } else if (t.state === 'down') {
        t.timer -= dt;
        if (t.timer <= 0) {
          t.state = 'rising';
        }
      } else if (t.state === 'rising') {
        t.angle -= dt * 3.5;
        if (t.angle <= 0) {
          t.angle = 0;
          t.state = 'up';
          t.collider.setEnabled(true);
        }
        dirty = true;
      }
    }
    if (dirty) {
      this.updatePlates();
    }
  }
}
