// Grass tufts round the camera (Medium and High). Each 1.2 m ground cell gets the same tuft
// every time (from a hash of its position), so nothing shuffles as you move; only cells that
// come into range are worked out. One instanced draw call.

import * as THREE from 'three';
import { fieldAt } from './battleground/fields.js';
import { BASES } from './battleground/layout.js';

const CELL = 1.2;
export const GRASS = {
  low: { radius: 0, max: 0 },
  medium: { radius: 38, max: 4200 },
  high: { radius: 55, max: 8500 },
};

function hash2(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// A clump of five blades, each drawn from both sides (normals kept pointing up).
function tuftGeometry() {
  const pos = [];
  const col = [];
  const nrm = [];
  const base = new THREE.Color(0x2f4419);
  const tip = new THREE.Color(0x8aa04a);
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + b * 0.7;
    const r = 0.06 + (b % 2) * 0.05;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const w = 0.035;
    const h = 0.38 + (b % 3) * 0.1;
    const lean = 0.12;
    const px = -Math.sin(a) * w;
    const pz = Math.cos(a) * w;
    const tri = [
      [x - px, 0, z - pz, base],
      [x + px, 0, z + pz, base],
      [x + Math.cos(a) * lean, h, z + Math.sin(a) * lean, tip],
    ];
    for (const order of [
      [0, 1, 2],
      [0, 2, 1],
    ]) {
      for (const k of order) {
        const v = tri[k];
        pos.push(v[0], v[1], v[2]);
        col.push(v[3].r, v[3].g, v[3].b);
        nrm.push(0, 1, 0);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return g;
}

function inRect(r, x, z, pad) {
  return x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad;
}

export class GrassTufts {
  constructor(scene, terrain, quality) {
    this.terrain = terrain;
    this.cache = new Map();
    this.field = {};
    this.color = { r: 0, g: 0, b: 0 };
    this.center = null;
    const cap = GRASS.high.max;
    this.mesh = new THREE.InstancedMesh(
      tuftGeometry(),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
      cap,
    );
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    scene.add(this.mesh);
    this.setQuality(quality);
  }

  setQuality(q) {
    this.cfg = GRASS[q] || GRASS.medium;
    this.center = null;
    if (this.cfg.radius === 0) {
      this.mesh.count = 0;
      this.mesh.visible = false;
    } else {
      this.mesh.visible = true;
    }
  }

  // The tuft for one ground cell, or null if none grows there.
  cellTuft(ix, iz) {
    const key = ix * 65536 + iz;
    if (this.cache.has(key)) {
      return this.cache.get(key);
    }
    let out = null;
    const r = hash2(ix, iz);
    const x = (ix + hash2(iz, ix)) * CELL;
    const z = (iz + hash2(ix + 7, iz - 3)) * CELL;
    const t = this.terrain;
    const f = fieldAt(x, z, this.field);
    // How thick the grass is: pasture and margins thick, crops thin, ploughed soil none.
    let density = [0.75, 0.7, 0.25, 0.0, 0.2, 0.8, 0.6, 0.45][f.crop];
    if (Math.min(f.eu, f.ev) < 3.5) {
      density = 0.9;
    }
    if (r < density && t.waterAt(x, z) === null && !this.onPaving(x, z)) {
      const y = t.sample(x, z);
      t.colorAt(x, z, y, 0.97, this.color);
      const k = 1.25 + hash2(ix * 3, iz * 5) * 0.35;
      out = {
        x,
        y: y - 0.02,
        z,
        ry: r * 40,
        s: 0.75 + hash2(ix - 11, iz + 13) * 0.7,
        r: Math.min(1.6, (this.color.r * k) / 0.2),
        g: Math.min(1.6, (this.color.g * k) / 0.25),
        b: Math.min(1.6, (this.color.b * k) / 0.12),
      };
    }
    this.cache.set(key, out);
    return out;
  }

  onPaving(x, z) {
    for (const b of BASES) {
      if (inRect(b.core, x, z, 4) || inRect(b.apron, x, z, 4)) {
        return true;
      }
      const rw = b.runway;
      if (x > rw.x0 - 6 && x < rw.x1 + 6 && Math.abs(z - rw.z) < rw.width / 2 + 6) {
        return true;
      }
    }
    const road = this.terrain.roadIndex.nearest(x, z, 8);
    return !!road && road.d < road.line.width / 2 + 0.8;
  }

  update(cam) {
    if (this.cfg.radius === 0) {
      return;
    }
    if (this.center && Math.hypot(cam.x - this.center.x, cam.z - this.center.z) < 4 && Math.abs(cam.y - this.center.y) < 30) {
      return;
    }
    this.center = { x: cam.x, y: cam.y, z: cam.z };
    const groundY = this.terrain.sample(cam.x, cam.z);
    if (cam.y - groundY > 60) {
      this.mesh.count = 0;
      return;
    }
    const R = this.cfg.radius;
    const n = Math.ceil(R / CELL);
    const cx = Math.floor(cam.x / CELL);
    const cz = Math.floor(cam.z / CELL);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    let count = 0;
    for (let i = -n; i <= n && count < this.cfg.max; i++) {
      for (let j = -n; j <= n && count < this.cfg.max; j++) {
        if (i * i + j * j > n * n) {
          continue;
        }
        const tf = this.cellTuft(cx + i, cz + j);
        if (!tf) {
          continue;
        }
        q.setFromAxisAngle(up, tf.ry);
        p.set(tf.x, tf.y, tf.z);
        s.set(tf.s, tf.s, tf.s);
        m.compose(p, q, s);
        this.mesh.setMatrixAt(count, m);
        col.setRGB(tf.r, tf.g, tf.b);
        this.mesh.setColorAt(count, col);
        count++;
      }
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    // Forget cells far behind.
    if (this.cache.size > 60000) {
      for (const k of this.cache.keys()) {
        const ix = Math.floor(k / 65536);
        const iz = k - ix * 65536;
        if (Math.abs(ix - cx) > n * 2 || Math.abs(iz - cz) > n * 2) {
          this.cache.delete(k);
        }
      }
    }
  }
}

