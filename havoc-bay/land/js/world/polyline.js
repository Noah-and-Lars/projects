// Smooth lines through control points (roads, the river), resampled at an even spacing,
// with a bucket index for fast "how far is this point from the line" questions.

export function catmullRom(pts, perSegment) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(n - 1, i + 2)];
    for (let k = 0; k < perSegment; k++) {
      const t = k / perSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const z =
        0.5 *
        (2 * p1.z + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 +
          (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3);
      out.push({ x, z });
    }
  }
  out.push({ x: pts[n - 1].x, z: pts[n - 1].z });
  return out;
}

// Points every `step` metres along the line (the last point is always kept).
export function resample(pts, step) {
  const out = [{ x: pts[0].x, z: pts[0].z }];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const seg = Math.hypot(b.x - a.x, b.z - a.z);
    if (seg < 1e-9) {
      continue;
    }
    let pos = step - carry;
    while (pos <= seg) {
      const t = pos / seg;
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
      pos += step;
    }
    carry = seg - (pos - step);
  }
  const last = pts[pts.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(last.x - tail.x, last.z - tail.z) > step * 0.3) {
    out.push({ x: last.x, z: last.z });
  } else {
    out[out.length - 1] = { x: last.x, z: last.z };
  }
  return out;
}

export function smoothPoints(pts, perSegment, step) {
  return resample(catmullRom(pts, perSegment || 24), step || 2);
}

// Index of many lines' segments in a grid of `cell`-metre buckets.
// Each line: { pts: [{x, z}], data: any }. Queries return the nearest segment within `maxDist`.
export class LineIndex {
  constructor(cell) {
    this.cell = cell;
    this.buckets = new Map();
    this.lines = [];
  }

  key(bx, bz) {
    return bx * 100003 + bz;
  }

  add(line) {
    const li = this.lines.length;
    this.lines.push(line);
    const pts = line.pts;
    const c = this.cell;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const x0 = Math.floor(Math.min(a.x, b.x) / c);
      const x1 = Math.floor(Math.max(a.x, b.x) / c);
      const z0 = Math.floor(Math.min(a.z, b.z) / c);
      const z1 = Math.floor(Math.max(a.z, b.z) / c);
      for (let bx = x0; bx <= x1; bx++) {
        for (let bz = z0; bz <= z1; bz++) {
          const k = this.key(bx, bz);
          let list = this.buckets.get(k);
          if (!list) {
            list = [];
            this.buckets.set(k, list);
          }
          list.push(li, i);
        }
      }
    }
    return li;
  }

  // Nearest point on any line to (x, z), searching buckets within `maxDist`.
  // Returns { d, line, seg, t } or null. `filter(line, seg)` can skip segments.
  nearest(x, z, maxDist, filter) {
    const c = this.cell;
    const r = Math.ceil(maxDist / c);
    const bx = Math.floor(x / c);
    const bz = Math.floor(z / c);
    let best = maxDist;
    let bestLine = -1;
    let bestSeg = 0;
    let bestT = 0;
    for (let i = -r; i <= r; i++) {
      for (let j = -r; j <= r; j++) {
        const list = this.buckets.get(this.key(bx + i, bz + j));
        if (!list) {
          continue;
        }
        for (let k = 0; k < list.length; k += 2) {
          const li = list[k];
          const si = list[k + 1];
          if (filter && !filter(this.lines[li], si)) {
            continue;
          }
          const pts = this.lines[li].pts;
          const a = pts[si];
          const b = pts[si + 1];
          const abx = b.x - a.x;
          const abz = b.z - a.z;
          const len2 = abx * abx + abz * abz || 1e-9;
          let t = ((x - a.x) * abx + (z - a.z) * abz) / len2;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const px = a.x + abx * t;
          const pz = a.z + abz * t;
          const d = Math.hypot(x - px, z - pz);
          if (d < best) {
            best = d;
            bestLine = li;
            bestSeg = si;
            bestT = t;
          }
        }
      }
    }
    if (bestLine < 0) {
      return null;
    }
    return { d: best, line: this.lines[bestLine], seg: bestSeg, t: bestT };
  }
}
