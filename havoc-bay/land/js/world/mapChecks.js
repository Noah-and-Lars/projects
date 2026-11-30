// Automatic checks for a map's layout (battleground or desert) (lessons from Island Front: roads into walls,
// steep grades, narrow bridges, props on spawns, teams that never meet).
// These catch mistakes; they don't say whether the map is fun. That's the playtest.

// The map passes its own layout as `bg.layout`: { SPAWNS, POINT_SPAWNS, POINTS, BASES, TRAVEL, GROUND_BOUNDS }.

export const LIMITS = {
  grade: 0.125, // 1 in 8 along the road
  trackGrade: 0.15, // dirt tracks: 1 in 6.7
  cross: 0.08, // sideways tilt across the road
  junctionCross: 0.12, // within 14 m of where roads meet
  clearWidth: 4.6, // tank 3.7 m plus room
  clearHeight: 3.2,
  bridgeWidth: 12,
  bridgeStep: 0.35,
  spawnSlope: 0.1,
};

export function runChecks(bg) {
  const { SPAWNS, POINT_SPAWNS, GROUND_BOUNDS } = bg.layout;
  const physics = bg.physics;
  const R = physics.R;
  const terrain = bg.terrain;
  const issues = [];
  const ground = (x, z, from) => physics.groundY(x, z, from);
  const isGround = (col) => {
    const tag = physics.tagOf(col);
    return tag && tag.kind === 'ground';
  };

  // Does anything solid (not the ground) stand inside this box?
  physics.ensureQueries();
  const blocked = (x, y, z, hx, hy, hz, yaw) => {
    const shape = new R.Cuboid(hx, hy, hz);
    const rot = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
    let found = null;
    physics.world.intersectionsWithShape({ x, y, z }, rot, shape, (col) => {
      if (isGround(col)) {
        return true;
      }
      const tag = physics.tagOf(col);
      // Boundary walls and players don't count: only things built on the map.
      if (tag && (tag.boundary || tag.kind === 'player')) {
        return true;
      }
      found = tag || { kind: 'unknown' };
      return false;
    });
    return found;
  };

  // ---------- roads ----------
  const roadStats = [];
  for (const road of terrain.roads) {
    let maxGrade = 0;
    let maxCross = 0;
    let fails = 0;
    const pts = road.pts;
    const half = road.width / 2 - 0.3;
    let prevY = null;
    let prevP = null;
    for (let i = 0; i < pts.length; i += 2) {
      const p = pts[i];
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b.x - a.x;
      let tz = b.z - a.z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl;
      tz /= tl;
      const top = road.h[i] + 30;
      const y = ground(p.x, p.z, top);
      if (prevY !== null) {
        const ds = Math.hypot(p.x - prevP.x, p.z - prevP.z);
        const g = Math.abs(y - prevY) / ds;
        if (g > maxGrade) {
          maxGrade = g;
        }
        if (g > (road.track ? LIMITS.trackGrade : LIMITS.grade)) {
          fails++;
          issues.push({ kind: 'road-grade', road: road.id, x: p.x, z: p.z, value: +g.toFixed(3) });
        }
      }
      prevY = y;
      prevP = p;
      const yl = ground(p.x - tz * half, p.z + tx * half, top);
      const yr = ground(p.x + tz * half, p.z - tx * half, top);
      const cross = Math.abs(yl - yr) / (half * 2);
      // Where roads meet, the other road's slope shows up as tilt; allow more there.
      const atJunction = i < 7 || i > pts.length - 8;
      const crossLimit = atJunction ? LIMITS.junctionCross : LIMITS.cross;
      if (cross > maxCross && !atJunction) {
        maxCross = cross;
      }
      if (cross > crossLimit) {
        fails++;
        issues.push({ kind: 'road-tilt', road: road.id, x: p.x, z: p.z, value: +cross.toFixed(3) });
      }
      const yaw = Math.atan2(tx, tz);
      const hit = blocked(p.x, y + 0.25 + LIMITS.clearHeight / 2, p.z, LIMITS.clearWidth / 2, LIMITS.clearHeight / 2, 1, yaw);
      if (hit) {
        fails++;
        issues.push({ kind: 'road-blocked', road: road.id, x: p.x, z: p.z, by: hit.kind + '/' + (hit.surface || '') });
      }
    }
    const len = (pts.length - 1) * 2;
    roadStats.push({
      road: road.id,
      lengthM: len,
      maxGrade: +maxGrade.toFixed(3),
      maxTilt: +maxCross.toFixed(3),
      problems: fails,
    });
  }

  // ---------- bridges ----------
  const bridgeStats = [];
  for (const br of terrain.bridges) {
    const pts = br.road.pts;
    const ends = [Math.max(0, br.i0 - 4), Math.min(pts.length - 1, br.i1 + 4)];
    let worstStep = 0;
    for (const i of ends) {
      const p = pts[i];
      const deck = physics.groundY(p.x, p.z, br.deckY + 10);
      const j = i < br.i0 ? Math.max(0, i - 4) : Math.min(pts.length - 1, i + 4);
      const q = pts[j];
      const land = physics.groundY(q.x, q.z, br.deckY + 10);
      const ds = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      // A step is a height change much steeper than the road allows.
      const step = Math.max(0, Math.abs(deck - land) - LIMITS.grade * ds);
      worstStep = Math.max(worstStep, step);
      if (step > LIMITS.bridgeStep) {
        issues.push({ kind: 'bridge-step', road: br.road.id, x: p.x, z: p.z, value: +step.toFixed(2) });
      }
    }
    if (br.width < LIMITS.bridgeWidth) {
      const p = pts[br.i0];
      issues.push({ kind: 'bridge-narrow', road: br.road.id, x: p.x, z: p.z, value: br.width });
    }
    bridgeStats.push({
      road: br.road.id,
      lengthM: (br.i1 - br.i0) * 2,
      width: br.width,
      endStep: +worstStep.toFixed(2),
    });
  }

  // ---------- spawns ----------
  const spawnList = [...SPAWNS, ...POINT_SPAWNS];
  let spawnProblems = 0;
  for (const s of spawnList) {
    const y = ground(s.x, s.z, 200);
    const r = Math.max(s.radius, 2);
    const yx = ground(s.x + r, s.z, 200);
    const yz = ground(s.x, s.z + r, 200);
    const slope = Math.max(Math.abs(yx - y), Math.abs(yz - y)) / r;
    const wet = terrain.waterAt(s.x, s.z) !== null;
    const inside = Math.abs(s.x) < GROUND_BOUNDS.x && Math.abs(s.z) < GROUND_BOUNDS.z;
    const hit = blocked(s.x, y + 0.3 + 1.2, s.z, r, 1.2, r, s.yaw || 0);
    const what = !inside ? 'outside' : wet ? 'water' : slope > LIMITS.spawnSlope ? 'slope ' + slope.toFixed(2) : hit ? 'blocked by ' + hit.kind : null;
    if (what) {
      spawnProblems++;
      issues.push({ kind: 'spawn', type: s.type, x: s.x, z: s.z, what });
    }
  }

  // ---------- contact: road distance from each base gate to each point ----------
  const contact = travelTimes(terrain, bg.layout);

  return {
    ok: issues.length === 0,
    issues,
    roads: roadStats,
    bridges: bridgeStats,
    spawns: { checked: spawnList.length, problems: spawnProblems },
    contact,
  };
}

// Shortest road distances over the road network (roads meet at their end points).
function travelTimes(terrain, layout) {
  const { BASES, POINTS, TRAVEL } = layout;
  const key = (p) => Math.round(p.x / 4) + ',' + Math.round(p.z / 4);
  const adj = new Map();
  const add = (a, b, len) => {
    if (!adj.has(a)) {
      adj.set(a, []);
    }
    adj.get(a).push({ to: b, len });
  };
  const nodePos = new Map();
  for (const road of terrain.roads) {
    const a = key(road.pts[0]);
    const b = key(road.pts[road.pts.length - 1]);
    nodePos.set(a, road.pts[0]);
    nodePos.set(b, road.pts[road.pts.length - 1]);
    const len = (road.pts.length - 1) * 2;
    add(a, b, len);
    add(b, a, len);
  }
  const dijkstra = (start) => {
    const dist = new Map([[start, 0]]);
    const todo = new Set([start]);
    while (todo.size) {
      let cur = null;
      let best = Infinity;
      for (const k of todo) {
        if (dist.get(k) < best) {
          best = dist.get(k);
          cur = k;
        }
      }
      todo.delete(cur);
      for (const e of adj.get(cur) || []) {
        const nd = best + e.len;
        if (nd < (dist.has(e.to) ? dist.get(e.to) : Infinity)) {
          dist.set(e.to, nd);
          todo.add(e.to);
        }
      }
    }
    return dist;
  };
  const nearestNode = (x, z) => {
    let best = null;
    let bd = Infinity;
    for (const [k, p] of nodePos) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) {
        bd = d;
        best = k;
      }
    }
    return { k: best, d: bd };
  };
  const rows = [];
  for (const b of BASES) {
    const dist = dijkstra(key(b.gate));
    for (const p of POINTS) {
      // The best of the road nodes near the point (the town has one on each bank).
      let m = Infinity;
      for (const [k, np] of nodePos) {
        const d = Math.hypot(np.x - p.x, np.z - p.z);
        if (d < 150 && dist.has(k)) {
          m = Math.min(m, dist.get(k) + d);
        }
      }
      if (m === Infinity) {
        const n = nearestNode(p.x, p.z);
        m = (dist.get(n.k) || Infinity) + n.d;
      }
      rows.push({
        from: b.team === 0 ? 'Blue gate' : 'Red gate',
        to: p.id + ' ' + p.name,
        roadKm: +(m / 1000).toFixed(2),
        humveeSec: Math.round(m / TRAVEL.humvee),
        tankSec: Math.round(m / TRAVEL.tank),
      });
    }
  }
  return rows;
}
