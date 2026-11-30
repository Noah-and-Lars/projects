// Things laid on the desert terrain: the sea, runways and base pads, capture-point flags and
// the ground-unit boundary. (The road surfaces use the shared road mesh.)

import * as THREE from 'three';
import { mergeGeometries } from '../../../lib/BufferGeometryUtils.js';
import { BASES, POINTS, WORLD, GROUND_BOUNDS, SPAWNS } from './layout.js';
import { faceUp } from '../geomUtil.js';

// The sea: one big plane at sea level. The ground hides it on land; in the shallows the sand
// shows through.
export function buildSea() {
  const size = WORLD.size * 2.2;
  const geo = new THREE.PlaneGeometry(size, size, 1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, WORLD.seaY, 0);
  faceUp(geo);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x2e7287,
    roughness: 0.14,
    metalness: 0.1,
    transparent: true,
    opacity: 0.8,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  return mesh;
}

// Runways, taxiways, aprons and the vehicle depot pads at each base.
export function buildBases(sb, markings, ammo) {
  const concrete = { color: 0xa39a88, surface: 'concrete', noShade: true };
  const tarmac = { color: 0x5f5b54, surface: 'concrete', noShade: true };
  const white = { color: 0xe9e7df, collide: false, noShade: true };
  const yellow = { color: 0xd6b23c, collide: false, noShade: true };
  for (const b of BASES) {
    const y = b.level;
    const blue = b.team === 0;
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
      const ax = end < 0 ? rw.x0 + 200 : rw.x1 - 200;
      m.box(ax, my, rw.z - 6, 40, 0.02, 5, white);
      m.box(ax, my, rw.z + 6, 40, 0.02, 5, white);
    }
    for (let x = rw.x0 + 60; x < rw.x1 - 60; x += 50) {
      m.box(x + 12, my, rw.z, 24, 0.02, 0.9, white);
    }
    m.box(cx, my, rw.z - rw.width / 2 + 1, len - 4, 0.02, 0.8, white);
    m.box(cx, my, rw.z + rw.width / 2 - 1, len - 4, 0.02, 0.8, white);
    // Apron and the taxiway from it to the runway.
    const ap = b.apron;
    sb.box((ap.x0 + ap.x1) / 2, y - 0.3 + 0.04, (ap.z0 + ap.z1) / 2, ap.x1 - ap.x0, 0.6, ap.z1 - ap.z0, concrete);
    const tzA = blue ? ap.z1 : ap.z0;
    const tzB = blue ? rw.z - rw.width / 2 : rw.z + rw.width / 2;
    for (const tx of [-200, 200]) {
      sb.box(tx, y - 0.3 + 0.045, (tzA + tzB) / 2, 22, 0.6, Math.abs(tzB - tzA) + 2, tarmac);
      m.box(tx, my, (tzA + tzB) / 2, 0.4, 0.02, Math.abs(tzB - tzA), yellow);
    }
    // The vehicle depot, with painted bays for the vehicle spawns.
    const dp = b.depot;
    sb.box(dp.x, y - 0.3 + 0.04, dp.z, dp.w, 0.6, dp.d, concrete);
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
    const inf = SPAWNS.find((s) => s.team === b.team && s.type === 'infantry');
    const ax = inf.x + (blue ? 15 : -15);
    const az = inf.z + (blue ? 6 : -6);
    sb.box(ax, y + 0.45, az, 1.3, 0.8, 0.8, { color: 0x6b6440, surface: 'wood' });
    ammo.push({ x: ax, y, z: az, team: b.team });
  }
}

// A flag on a pole at each capture point, with a ring of marker posts round the area.
export function buildPointMarkers(terrain, sb) {
  const pole = { color: 0xcfcfc8, surface: 'metal' };
  const post = { color: 0xe8e4d8, surface: 'wood', collide: false };
  const flagGeos = [];
  for (const p of POINTS) {
    // Points sit on road junctions: put the flag on the nearest spot clear of the roads.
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
      sb.box(x, y + 0.35, z, 0.14, 0.7, 0.14, post);
    }
  }
  const geo = mergeGeometries(flagGeos, false);
  const flags = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x9a9a92, roughness: 0.8 }));
  flags.castShadow = true;
  return flags;
}

function nearRoad(terrain, x, z, dist) {
  const hit = terrain.roadIndex.nearest(x, z, dist + 4);
  return !!hit && hit.d < hit.line.width / 2 + dist;
}

// The battlefield edge is a warning (see main.js); these invisible walls 300 m further out
// (out at sea on the east and west) are only a backstop. Jets will ignore them later.
export function buildGroundBounds(physics) {
  const X = GROUND_BOUNDS.x + 300;
  const Z = GROUND_BOUNDS.z + 300;
  const info = { kind: 'static', surface: 'grass', boundary: true };
  physics.addBox(0, 150, -Z - 1, X + 2, 400, 1, null, info);
  physics.addBox(0, 150, Z + 1, X + 2, 400, 1, null, info);
  physics.addBox(-X - 1, 150, 0, 1, 400, Z + 2, null, info);
  physics.addBox(X + 1, 150, 0, 1, 400, Z + 2, null, info);
}
