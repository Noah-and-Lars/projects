// Rapier physics world and shared helpers.
// Every collider can carry a tag ({ kind, surface, ... }) looked up by its handle,
// so bullets and footsteps know what they touched.

import RAPIER from '../../lib/rapier.es.js';

export const GRAVITY = 9.81;

// Static boxes are merged per BATCH_CELL x BATCH_CELL metres (and per surface).
const BATCH_CELL = 400;

// The 12 triangles of a box whose 8 corners are numbered by bits (x = 1, y = 2, z = 4),
// wound to face outwards.
const BOX_FACES = [
  0, 2, 3, 0, 3, 1, // -z
  4, 5, 7, 4, 7, 6, // +z
  0, 4, 6, 0, 6, 2, // -x
  1, 3, 7, 1, 7, 5, // +x
  0, 1, 5, 0, 5, 4, // -y
  2, 6, 7, 2, 7, 3, // +y
];

export class Physics {
  static async create() {
    await RAPIER.init();
    return new Physics();
  }

  constructor() {
    this.R = RAPIER;
    this.world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
    this.world.timestep = 1 / 60;
    this.tags = new Map();
    this.batches = new Map();
    this.batchStats = { colliders: 0, boxes: 0 };
    this.fixedBody = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  }

  tag(collider, info) {
    this.tags.set(collider.handle, info);
    // New colliders aren't visible to ray and shape queries until the scene queries are
    // updated (normally by world.step); see ensureQueries.
    this.queriesDirty = true;
    return collider;
  }

  ensureQueries() {
    if (this.queriesDirty) {
      this.world.updateSceneQueries();
      this.queriesDirty = false;
    }
  }

  tagOf(collider) {
    return this.tags.get(collider.handle) || null;
  }

  // A heightfield of n x n cells, `size` metres across, centred on (0, 0).
  // `heights` is row-major by z: heights[iz * (n + 1) + ix].
  addHeightfield(n, size, heights, surface) {
    const cm = new Float32Array((n + 1) * (n + 1));
    for (let iz = 0; iz <= n; iz++) {
      for (let ix = 0; ix <= n; ix++) {
        // Rapier wants column-major with rows along z and columns along x.
        cm[iz + ix * (n + 1)] = heights[iz * (n + 1) + ix];
      }
    }
    const desc = RAPIER.ColliderDesc.heightfield(n, n, cm, { x: size, y: 1, z: size });
    desc.setFriction(0.9);
    const col = this.world.createCollider(desc, this.fixedBody);
    return this.tag(col, { kind: 'ground', surface: surface || 'grass' });
  }

  // A fixed box. `q` is an optional {x, y, z, w} rotation.
  addBox(cx, cy, cz, hx, hy, hz, q, info) {
    const desc = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(cx, cy, cz);
    if (q) {
      desc.setRotation(q);
    }
    desc.setFriction(0.8);
    const col = this.world.createCollider(desc, this.fixedBody);
    return this.tag(col, info || { kind: 'static', surface: 'concrete' });
  }

  // A fixed box that will be merged with its neighbours into one triangle-mesh collider when
  // flushBatches() runs. Tens of thousands of separate box colliders made every physics step
  // take 30 ms; merged, the same boxes cost almost nothing. Use addBox for anything that has
  // to be switched on and off on its own (range targets).
  batchBox(cx, cy, cz, hx, hy, hz, q, info) {
    const tag = info || { kind: 'static', surface: 'concrete' };
    const key =
      tag.kind + '|' + (tag.surface || '') + '|' + (tag.hedge ? 'h' : '') + (tag.tree ? 't' : '') + '|' +
      Math.floor(cx / BATCH_CELL) + ',' + Math.floor(cz / BATCH_CELL);
    let b = this.batches.get(key);
    if (!b) {
      b = { tag, boxes: [] };
      this.batches.set(key, b);
    }
    b.boxes.push(cx, cy, cz, hx, hy, hz, q ? q.x : 0, q ? q.y : 0, q ? q.z : 0, q ? q.w : 1);
  }

  flushBatches() {
    let made = 0;
    let boxes = 0;
    for (const b of this.batches.values()) {
      const n = b.boxes.length / 10;
      const verts = new Float32Array(n * 8 * 3);
      const idx = new Uint32Array(n * 36);
      for (let i = 0; i < n; i++) {
        const o = i * 10;
        const cx = b.boxes[o];
        const cy = b.boxes[o + 1];
        const cz = b.boxes[o + 2];
        const hx = b.boxes[o + 3];
        const hy = b.boxes[o + 4];
        const hz = b.boxes[o + 5];
        const qx = b.boxes[o + 6];
        const qy = b.boxes[o + 7];
        const qz = b.boxes[o + 8];
        const qw = b.boxes[o + 9];
        for (let k = 0; k < 8; k++) {
          const lx = k & 1 ? hx : -hx;
          const ly = k & 2 ? hy : -hy;
          const lz = k & 4 ? hz : -hz;
          // Rotate (lx, ly, lz) by the quaternion.
          const tx = 2 * (qy * lz - qz * ly);
          const ty = 2 * (qz * lx - qx * lz);
          const tz = 2 * (qx * ly - qy * lx);
          const v = (i * 8 + k) * 3;
          verts[v] = cx + lx + qw * tx + (qy * tz - qz * ty);
          verts[v + 1] = cy + ly + qw * ty + (qz * tx - qx * tz);
          verts[v + 2] = cz + lz + qw * tz + (qx * ty - qy * tx);
        }
        const base = i * 8;
        const faces = BOX_FACES;
        for (let f = 0; f < 36; f++) {
          idx[i * 36 + f] = base + faces[f];
        }
      }
      const desc = RAPIER.ColliderDesc.trimesh(verts, idx);
      desc.setFriction(0.8);
      const col = this.world.createCollider(desc, this.fixedBody);
      this.tag(col, b.tag);
      made++;
      boxes += n;
    }
    this.batches.clear();
    this.batchStats = { colliders: made, boxes };
    return this.batchStats;
  }

  // Ray from `origin` along unit vector `dir`. Returns { distance, point, normal, collider, tag } or null.
  // `staticOnly` skips moving bodies (soldiers, vehicles).
  raycast(origin, dir, maxDist, excludeCollider, staticOnly) {
    this.ensureQueries();
    const ray = new RAPIER.Ray(origin, dir);
    const flags = staticOnly
      ? RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC | RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC
      : undefined;
    const hit = this.world.castRayAndGetNormal(
      ray,
      maxDist,
      true,
      flags,
      undefined,
      excludeCollider || undefined,
    );
    if (!hit) {
      return null;
    }
    const t = hit.timeOfImpact;
    return {
      distance: t,
      point: { x: origin.x + dir.x * t, y: origin.y + dir.y * t, z: origin.z + dir.z * t },
      normal: hit.normal,
      collider: hit.collider,
      tag: this.tagOf(hit.collider),
    };
  }

  // Height of the static world (ground, buildings) under (x, z), searching down from `fromY`.
  groundY(x, z, fromY) {
    const top = fromY === undefined ? 1000 : fromY;
    // A vertical ray exactly through a heightfield vertex slips through (a Rapier quirk),
    // and round-number positions often land on one: nudge it off by a millimetre.
    // Rarely a ray also slips along a triangle edge, so a miss is retried a little aside.
    const nudges = [
      [0.00113, 0.00071],
      [0.0371, -0.0213],
      [-0.0517, 0.0443],
    ];
    for (const [dx, dz] of nudges) {
      const hit = this.raycast({ x: x + dx, y: top, z: z + dz }, { x: 0, y: -1, z: 0 }, top + 1000, null, true);
      if (hit && hit.point.y > -250) {
        return hit.point.y;
      }
    }
    return 0;
  }

  step() {
    this.world.step();
    this.queriesDirty = false;
  }
}
