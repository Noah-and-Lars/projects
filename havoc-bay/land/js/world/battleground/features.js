// Things laid on the battleground terrain: road surfaces, bridges, the river surface,
// runways and base pads, capture-point flags and the ground-unit boundary.

import * as THREE from 'three';
import { mergeGeometries } from '../../../lib/BufferGeometryUtils.js';
import { BASES, POINTS, RIVER, WORLD, GROUND_BOUNDS, SPAWNS } from './layout.js';
import { TERRAIN_CONST } from './terrain.js';
import { faceUp } from '../geomUtil.js';

const ROAD_LIFT = 0.07;

// Road surfaces: ribbons for the whole network, heights read back from physics so the surface
// sits exactly on what wheels and feet touch. Bridge spans are left to the bridges.
// Tarmac roads get the worn asphalt texture (and mud near the front); dirt tracks are plain.
export function buildRoadMesh(terrain, physics, roadTex) {
  const parts = { tarmac: newPart(), track: newPart() };
  const mud = new THREE.Color(0x6a5a44);
  const dirt = new THREE.Color(0x7a6a50);
  const c = new THREE.Color();
  for (const road of terrain.roads) {
    const part = road.track ? parts.track : parts.tarmac;
    const pts = road.pts;
    const half = road.width / 2;
    let prev = -1;
    let dist = 0;
    for (let i = 0; i < pts.length; i++) {
      if (i > 0) {
        dist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      }
      if (road.bridge[i]) {
        prev = -1;
        continue;
      }
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b.x - a.x;
      let tz = b.z - a.z;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl;
      tz /= tl;
      const nx = -tz;
      const nz = tx;
      const row = part.pos.length / 3;
      const dmg = terrain.damageAt(pts[i].x, pts[i].z);
      // Three vertices across: edge, middle, edge (the middle follows a crowned road).
      for (const s of [-1, 0, 1]) {
        const x = pts[i].x + nx * half * s;
        const z = pts[i].z + nz * half * s;
        const y = physics.groundY(x, z, road.h[i] + 30) + ROAD_LIFT + (s === 0 ? 0.03 : 0);
        part.pos.push(x, y, z);
        part.uv.push((s + 1) / 2, dist / roadTex.tileLength);
        const k = 0.9 + (((i * 7919 + s * 31) % 17) / 17) * 0.18;
        if (road.track) {
          c.copy(dirt).multiplyScalar(k);
        } else {
          // Near the front the tarmac is caked with mud from the fields.
          c.setRGB(k, k, k).lerp(mud, dmg * 0.45 * (s === 0 ? 0.7 : 1));
        }
        part.col.push(c.r, c.g, c.b);
      }
      if (prev >= 0) {
        for (let k = 0; k < 2; k++) {
          const a0 = prev + k;
          const a1 = prev + k + 1;
          const b0 = row + k;
          const b1 = row + k + 1;
          part.idx.push(a0, b0, a1, a1, b0, b1);
        }
      }
      prev = row;
    }
  }
  const group = new THREE.Group();
  for (const [name, part] of Object.entries(parts)) {
    if (!part.idx.length) {
      continue;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(part.pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(part.col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(part.uv, 2));
    geo.setIndex(part.idx);
    faceUp(geo);
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: name === 'tarmac' ? 0.9 : 1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    if (name === 'tarmac') {
      mat.map = roadTex.map;
      mat.normalMap = roadTex.normalMap;
      mat.normalScale = new THREE.Vector2(0.8, 0.8);
    }
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

function newPart() {
  return { pos: [], col: [], uv: [], idx: [] };
}

// Concrete bridges: a deck in short straight pieces following the road, railings, piers.
export function buildBridges(terrain, sb) {
  const deck = { color: 0x8a877e, surface: 'concrete' };
  const rail = { color: 0x77746b, surface: 'concrete' };
  const pier = { color: 0x6f6c64, surface: 'concrete' };
  const out = [];
  for (const br of terrain.bridges) {
    const pts = br.road.pts;
    // Run the deck a little onto land at both ends.
    const i0 = Math.max(0, br.i0 - 2);
    const i1 = Math.min(pts.length - 1, br.i1 + 2);
    const step = 3;
    for (let i = i0; i < i1; i += step) {
      const j = Math.min(i + step, i1);
      const a = pts[i];
      const b = pts[j];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const ry = Math.atan2(b.x - a.x, b.z - a.z);
      const mx = (a.x + b.x) / 2;
      const mz = (a.z + b.z) / 2;
      const top = (br.road.h[i] + br.road.h[j]) / 2;
      sb.box(mx, top - 0.5, mz, br.width, 1.0, len + 0.3, deck, 0, ry, 0);
      const ox = Math.cos(ry) * (br.width / 2 - 0.2);
      const oz = -Math.sin(ry) * (br.width / 2 - 0.2);
      sb.box(mx + ox, top + 0.5, mz + oz, 0.4, 1.0, len + 0.3, rail, 0, ry, 0);
      sb.box(mx - ox, top + 0.5, mz - oz, 0.4, 1.0, len + 0.3, rail, 0, ry, 0);
      const d = terrain.riverDist(mx, mz);
      if (d < RIVER.halfWidth && i % 9 === 0) {
        const bed = TERRAIN_CONST.WATER - RIVER.depth - 1;
        sb.box(mx, (bed + top - 1) / 2, mz, br.width - 2, top - 1 - bed, 2.2, pier, 0, ry, 0);
      }
    }
    const mid = pts[Math.floor((br.i0 + br.i1) / 2)];
    out.push({ x: mid.x, z: mid.z, width: br.width, length: (br.i1 - br.i0) * 2, road: br.road.id });
  }
  return out;
}

// The river surface: a ribbon along the whole river at water level.
export function buildWater(terrain) {
  const pts = terrain.riverPts;
  const half = RIVER.halfWidth + RIVER.bankWidth * 0.6;
  const pos = [];
  const idx = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    let tx = b.x - a.x;
    let tz = b.z - a.z;
    const tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    pos.push(pts[i].x - tz * half, WORLD.waterY, pts[i].z + tx * half);
    pos.push(pts[i].x + tz * half, WORLD.waterY, pts[i].z - tx * half);
    if (i > 0) {
      const r = i * 2;
      idx.push(r - 2, r, r - 1, r - 1, r, r + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  faceUp(geo);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x3d6573,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.86,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  return mesh;
}

// Runways, taxiways, aprons and the vehicle depot pads at each base.
export function buildBases(sb, markings, ammo) {
  const concrete = { color: 0x8c8b85, surface: 'concrete', noShade: true };
  const tarmac = { color: 0x5c5b56, surface: 'concrete', noShade: true };
  const white = { color: 0xe9e7df, collide: false, noShade: true };
  const yellow = { color: 0xd6b23c, collide: false, noShade: true };
  for (const b of BASES) {
    const y = b.level;
    const rw = b.runway;
    const len = rw.x1 - rw.x0;
    const cx = (rw.x0 + rw.x1) / 2;
    sb.box(cx, y - 0.3 + 0.05, rw.z, len, 0.6, rw.width, tarmac);
    // Markings: threshold bars, centre-line dashes, edge lines, aiming blocks.
    const m = markings;
    const my = y + 0.07;
    for (const end of [-1, 1]) {
      const ex = end < 0 ? rw.x0 + 12 : rw.x1 - 12;
      for (let k = 0; k < 8; k++) {
        const off = -rw.width / 2 + 4 + k * ((rw.width - 8) / 7);
        m.box(ex, my, rw.z + off, 30, 0.02, 1.8, white);
      }
      const ax = end < 0 ? rw.x0 + 320 : rw.x1 - 320;
      m.box(ax, my, rw.z - 6, 45, 0.02, 6, white);
      m.box(ax, my, rw.z + 6, 45, 0.02, 6, white);
    }
    for (let x = rw.x0 + 70; x < rw.x1 - 70; x += 60) {
      m.box(x + 15, my, rw.z, 30, 0.02, 0.9, white);
    }
    m.box(cx, my, rw.z - rw.width / 2 + 1, len - 4, 0.02, 0.8, white);
    m.box(cx, my, rw.z + rw.width / 2 - 1, len - 4, 0.02, 0.8, white);
    // Apron, taxiway and the depot.
    const ap = b.apron;
    sb.box((ap.x0 + ap.x1) / 2, y - 0.3 + 0.04, (ap.z0 + ap.z1) / 2, ap.x1 - ap.x0, 0.6, ap.z1 - ap.z0, concrete);
    const blue = b.team === 0;
    const tzA = blue ? ap.z1 : ap.z0;
    const tzB = blue ? rw.z - rw.width / 2 : rw.z + rw.width / 2;
    sb.box(0, y - 0.3 + 0.045, (tzA + tzB) / 2, 24, 0.6, Math.abs(tzB - tzA) + 2, tarmac);
    m.box(0, my, (tzA + tzB) / 2, 0.4, 0.02, Math.abs(tzB - tzA), yellow);
    const depotZ = blue ? 2205 : -2205;
    sb.box(0, y - 0.3 + 0.04, depotZ, 380, 0.6, 130, concrete);
    // Painted bays for the vehicle spawns.
    for (const s of SPAWNS) {
      if (s.team !== b.team || (s.type !== 'tank' && s.type !== 'humvee')) {
        continue;
      }
      const w = s.type === 'tank' ? 6 : 4.5;
      const l = s.type === 'tank' ? 11 : 8;
      m.box(s.x - w / 2, my, s.z, 0.25, 0.02, l, yellow);
      m.box(s.x + w / 2, my, s.z, 0.25, 0.02, l, yellow);
      m.box(s.x, my, s.z + (blue ? l / 2 : -l / 2), w, 0.02, 0.25, yellow);
    }
    // Ammo crate beside the infantry spawn.
    const ax = blue ? 9 : -9;
    const az = blue ? 2156 : -2156;
    sb.box(ax, y + 0.45, az, 1.3, 0.8, 0.8, { color: 0x4f5a34, surface: 'wood' });
    ammo.push({ x: ax, y, z: az, team: b.team });
  }
}

// A flag on a pole at each capture point, with a ring of marker posts round the area.
export function buildPointMarkers(terrain, sb) {
  const pole = { color: 0xcfcfc8, surface: 'metal' };
  const post = { color: 0xe8e4d8, surface: 'wood' };
  const flagColor = new THREE.Color(0x9a9a92);
  const flagGeos = [];
  for (const p of POINTS) {
    // Villages sit on road junctions: put the flag on the nearest spot clear of the roads.
    let fx = p.x;
    let fz = p.z;
    search: for (let r = 0; r <= 40; r += 4) {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const x = p.x + Math.cos(a) * r;
        const z = p.z + Math.sin(a) * r;
        if (!nearRoad(terrain, x, z, 5) && terrain.waterAt(x, z) === null) {
          fx = x;
          fz = z;
          break search;
        }
      }
    }
    p.flag = { x: fx, z: fz };
    const gy = terrain.sample(fx, fz);
    sb.box(fx, gy + 5, fz, 0.18, 10, 0.18, pole);
    const g = new THREE.BoxGeometry(2.4, 1.5, 0.05);
    g.translate(fx + 1.3, gy + 9.1, fz);
    flagGeos.push(g);
    const n = Math.round((p.radius * Math.PI * 2) / 8);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const x = p.x + Math.cos(a) * p.radius;
      const z = p.z + Math.sin(a) * p.radius;
      if (terrain.waterAt(x, z) !== null || nearRoad(terrain, x, z, 6)) {
        continue;
      }
      const y = terrain.sample(x, z);
      sb.box(x, y + 0.35, z, 0.14, 0.7, 0.14, { ...post, collide: false });
    }
  }
  const geo = mergeGeometries(flagGeos, false);
  const flags = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: flagColor, roughness: 0.8 }));
  flags.castShadow = true;
  return flags;
}

function nearRoad(terrain, x, z, dist) {
  const hit = terrain.roadIndex.nearest(x, z, dist + 4);
  return !!hit && hit.d < hit.line.width / 2 + dist;
}

// The battlefield edge is a warning (see main.js); these invisible walls 300 m further out
// are only a backstop. Jets will ignore them later.
export function buildGroundBounds(physics) {
  const X = GROUND_BOUNDS.x + 300;
  const Z = GROUND_BOUNDS.z + 300;
  const info = { kind: 'static', surface: 'grass', boundary: true };
  physics.addBox(0, 150, -Z - 1, X + 2, 400, 1, null, info);
  physics.addBox(0, 150, Z + 1, X + 2, 400, 1, null, info);
  physics.addBox(-X - 1, 150, 0, 1, 400, Z + 2, null, info);
  physics.addBox(X + 1, 150, 0, 1, 400, Z + 2, null, info);
}
