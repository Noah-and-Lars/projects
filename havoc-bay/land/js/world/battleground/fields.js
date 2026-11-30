// Farmland layout shared by the ground colours, the hedgerows (and the earth banks under them)
// and the woods: each 900 m region has its own rotated grid of 170 x 115 m fields.
// Field coordinates (u, v) are world (x, z) turned by the region's angle.

import { mulberry32 } from '../../core/mathx.js';

export const FIELD = { region: 900, w: 170, d: 115 };
export const WOODLAND = 7;
const CROP_TYPES = 7;

function hash3(a, b, c) {
  let h = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return (h ^ (h >>> 15)) >>> 0;
}

export function regionAngle(rx, rz) {
  return ((hash3(rx, rz, 7) & 1023) / 1023) * 0.9 - 0.45;
}

// Everything about the field under (x, z). `out` is reused to avoid garbage.
export function fieldAt(x, z, out) {
  const rx = Math.floor(x / FIELD.region);
  const rz = Math.floor(z / FIELD.region);
  const ang = regionAngle(rx, rz);
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const u = x * ca - z * sa;
  const v = x * sa + z * ca;
  const fi = Math.floor(u / FIELD.w);
  const fj = Math.floor(v / FIELD.d);
  const h = hash3(fi, fj, rx * 1000 + rz);
  out.rx = rx;
  out.rz = rz;
  out.ca = ca;
  out.sa = sa;
  out.u = u;
  out.v = v;
  out.fi = fi;
  out.fj = fj;
  out.hash = h;
  out.crop = h % 29 === 3 ? WOODLAND : h % CROP_TYPES;
  out.eu = Math.min(u - fi * FIELD.w, (fi + 1) * FIELD.w - u);
  out.ev = Math.min(v - fj * FIELD.d, (fj + 1) * FIELD.d - v);
  return out;
}

export function toWorld(u, v, ca, sa) {
  return { x: u * ca + v * sa, z: -u * sa + v * ca };
}

// Does this field edge have a hedge? axis 0: the edge at u = i * w (running along v, cell j);
// axis 1: the edge at v = j * d (running along u, cell i).
export function edgeHasHedge(rx, rz, axis, i, j) {
  return hash3(i * 2 + axis, j, rx * 1000 + rz + 555) % 100 < 60;
}

// The hedge pieces along an edge, as [t0, t1] metres from its start, with gateways between.
const pieceCache = new Map();
export function edgePieces(rx, rz, axis, i, j) {
  const key = rx + ',' + rz + ',' + axis + ',' + i + ',' + j;
  let p = pieceCache.get(key);
  if (p) {
    return p;
  }
  const len = axis === 0 ? FIELD.d : FIELD.w;
  const rand = mulberry32(hash3(i + axis * 7, j, rx * 1000 + rz + 999));
  p = [];
  let t = rand() < 0.5 ? 0 : 4 + rand() * 10;
  while (t < len - 8) {
    const piece = 30 + rand() * 50;
    const t1 = Math.min(len, t + piece);
    p.push([t, t1]);
    t = t1 + 5 + rand() * 6;
  }
  if (pieceCache.size > 50000) {
    pieceCache.clear();
  }
  pieceCache.set(key, p);
  return p;
}

function onPiece(pieces, t, tol) {
  for (const [a, b] of pieces) {
    if (t >= a - tol && t <= b + tol) {
      return true;
    }
  }
  return false;
}

// Distance from (x, z) to the nearest hedge line of its own field (Infinity if none near).
export function hedgeDistance(f) {
  let best = Infinity;
  const W = FIELD.w;
  const D = FIELD.d;
  // West and east edges (along v).
  for (const i of [f.fi, f.fi + 1]) {
    const d = Math.abs(f.u - i * W);
    if (d < best && edgeHasHedge(f.rx, f.rz, 0, i, f.fj)) {
      const t = f.v - f.fj * D;
      if (onPiece(edgePieces(f.rx, f.rz, 0, i, f.fj), t, 1)) {
        best = d;
      }
    }
  }
  // North and south edges (along u).
  for (const j of [f.fj, f.fj + 1]) {
    const d = Math.abs(f.v - j * D);
    if (d < best && edgeHasHedge(f.rx, f.rz, 1, f.fi, j)) {
      const t = f.u - f.fi * W;
      if (onPiece(edgePieces(f.rx, f.rz, 1, f.fi, j), t, 1)) {
        best = d;
      }
    }
  }
  return best;
}

// All hedge pieces whose edges start inside region (rx, rz), as world-space segments.
export function regionHedges(rx, rz) {
  const ang = regionAngle(rx, rz);
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const R = FIELD.region;
  const x0 = rx * R;
  const z0 = rz * R;
  // Bounds of the region in field coordinates (rotated square).
  const corners = [
    [x0, z0],
    [x0 + R, z0],
    [x0, z0 + R],
    [x0 + R, z0 + R],
  ].map(([x, z]) => [x * ca - z * sa, x * sa + z * ca]);
  const umin = Math.min(...corners.map((c) => c[0]));
  const umax = Math.max(...corners.map((c) => c[0]));
  const vmin = Math.min(...corners.map((c) => c[1]));
  const vmax = Math.max(...corners.map((c) => c[1]));
  const inRegion = (x, z) => Math.floor(x / R) === rx && Math.floor(z / R) === rz;
  const out = [];
  const W = FIELD.w;
  const D = FIELD.d;
  for (let i = Math.floor(umin / W); i <= Math.ceil(umax / W); i++) {
    for (let j = Math.floor(vmin / D); j <= Math.ceil(vmax / D); j++) {
      for (const axis of [0, 1]) {
        if (!edgeHasHedge(rx, rz, axis, i, j)) {
          continue;
        }
        const at = (t) => (axis === 0 ? toWorld(i * W, j * D + t, ca, sa) : toWorld(i * W + t, j * D, ca, sa));
        for (const [t0, t1] of edgePieces(rx, rz, axis, i, j)) {
          // Keep the part of the piece inside this region (the region is convex, so it's one run).
          let lo = Infinity;
          let hi = -Infinity;
          for (let t = t0; t <= t1 + 1e-6; t += 1) {
            const p = at(Math.min(t, t1));
            if (inRegion(p.x, p.z)) {
              lo = Math.min(lo, t);
              hi = Math.max(hi, Math.min(t, t1));
            }
          }
          if (hi - lo >= 4) {
            out.push({ a: at(lo), b: at(hi) });
          }
        }
      }
    }
  }
  return out;
}

// Woodland fields whose centre lies in region (rx, rz): their four corners in world space.
export function regionWoods(rx, rz) {
  const ang = regionAngle(rx, rz);
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const R = FIELD.region;
  const out = [];
  const tmp = {};
  const W = FIELD.w;
  const D = FIELD.d;
  const x0 = rx * R;
  const z0 = rz * R;
  const corners = [
    [x0, z0],
    [x0 + R, z0],
    [x0, z0 + R],
    [x0 + R, z0 + R],
  ].map(([x, z]) => [x * ca - z * sa, x * sa + z * ca]);
  const umin = Math.min(...corners.map((c) => c[0]));
  const umax = Math.max(...corners.map((c) => c[0]));
  const vmin = Math.min(...corners.map((c) => c[1]));
  const vmax = Math.max(...corners.map((c) => c[1]));
  for (let i = Math.floor(umin / W); i <= Math.ceil(umax / W); i++) {
    for (let j = Math.floor(vmin / D); j <= Math.ceil(vmax / D); j++) {
      const c = toWorld((i + 0.5) * W, (j + 0.5) * D, ca, sa);
      if (Math.floor(c.x / R) !== rx || Math.floor(c.z / R) !== rz) {
        continue;
      }
      fieldAt(c.x, c.z, tmp);
      if (tmp.crop === WOODLAND && tmp.fi === i && tmp.fj === j) {
        out.push({ i, j, ca, sa, center: c });
      }
    }
  }
  return out;
}
