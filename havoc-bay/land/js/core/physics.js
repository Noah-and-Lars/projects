// Rapier physics world and shared helpers.
// Every collider can carry a tag ({ kind, surface, ... }) looked up by its handle,
// so bullets and footsteps know what they touched.

import RAPIER from '../../lib/rapier.es.js';

export const GRAVITY = 9.81;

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
