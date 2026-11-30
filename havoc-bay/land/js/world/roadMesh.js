// Road surfaces for any map whose terrain has `roads` (with h, bridge per sample),
// `damageAt(x, z)` and is matched by the physics ground. Shared by the battleground and the desert.

import * as THREE from 'three';
import { faceUp } from './geomUtil.js';

const ROAD_LIFT = 0.07;

// Road surfaces: ribbons for the whole network, heights read back from physics so the surface
// sits exactly on what wheels and feet touch. Bridge spans are left to the bridges.
// Tarmac roads get the worn asphalt texture (and mud near the front); dirt tracks are plain.
export function buildRoadMesh(terrain, physics, roadTex, opts) {
  const parts = { tarmac: newPart(), track: newPart() };
  const mud = new THREE.Color(0x6a5a44);
  const dirt = new THREE.Color(0x7a6a50);
  const c = new THREE.Color();
  // Optional windblown sand over the tarmac (the desert): more at the edges than the middle.
  const sand = opts && opts.sand ? new THREE.Color(opts.sand) : null;
  const sandAmount = (opts && opts.sandAmount) || 0;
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
          if (sand) {
            c.lerp(sand, sandAmount * (s === 0 ? 0.45 : 1));
          }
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
