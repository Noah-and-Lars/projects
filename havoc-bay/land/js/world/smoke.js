// Columns of smoke rising from burning wrecks and ruins. All puffs live in one geometry of
// camera-facing quads, rebuilt on the CPU each frame (a few hundred quads), so the whole lot
// is one draw call and each puff can fade on its own (vertex alpha, standard material).

import * as THREE from 'three';
import { mulberry32 } from '../core/mathx.js';

export const SMOKE = {
  low: { puffs: 10, range: 1800 },
  medium: { puffs: 18, range: 2600 },
  high: { puffs: 26, range: 3500 },
};
const MAX_PUFFS = 26;
const LIFE = 24;
const WIND = new THREE.Vector3(1.4, 0, 0.5);

function smokeTexture() {
  const n = 128;
  const c = document.createElement('canvas');
  c.width = n;
  c.height = n;
  const g = c.getContext('2d');
  const rand = mulberry32(5);
  // A few overlapping soft blobs make a lumpy puff.
  for (let i = 0; i < 9; i++) {
    const x = n / 2 + (rand() - 0.5) * n * 0.35;
    const y = n / 2 + (rand() - 0.5) * n * 0.35;
    const r = n * (0.2 + rand() * 0.18);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, n, n);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class SmokeColumns {
  constructor(scene, spots, quality) {
    this.spots = spots.map((s, i) => ({ ...s, seed: i * 7.31, phase: (i * 0.37) % 1 }));
    this.cfg = SMOKE[quality] || SMOKE.medium;
    const quads = this.spots.length * MAX_PUFFS;
    this.quads = quads;
    const pos = new Float32Array(quads * 4 * 3);
    const col = new Float32Array(quads * 4 * 4);
    const uv = new Float32Array(quads * 4 * 2);
    const idx = new Uint32Array(quads * 6);
    for (let q = 0; q < quads; q++) {
      uv.set([0, 0, 1, 0, 1, 1, 0, 1], q * 8);
      idx.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const mat = new THREE.MeshBasicMaterial({
      map: smokeTexture(),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
    this.time = 0;
    this._r = new THREE.Vector3();
    this._u = new THREE.Vector3();
    this._c = new THREE.Vector3();
  }

  setQuality(q) {
    this.cfg = SMOKE[q] || SMOKE.medium;
  }

  update(dt, camera) {
    this.time += dt;
    const geo = this.mesh.geometry;
    const pos = geo.attributes.position.array;
    const col = geo.attributes.color.array;
    const e = camera.matrixWorld.elements;
    const right = this._r.set(e[0], e[1], e[2]);
    const up = this._u.set(e[4], e[5], e[6]);
    const c = this._c;
    const cam = camera.position;
    // Far columns first so nearer ones draw over them.
    const order = this.spots
      .map((s) => ({ s, d: Math.hypot(s.x - cam.x, s.z - cam.z) }))
      .sort((a, b) => b.d - a.d);
    let q = 0;
    for (const { s, d } of order) {
      const visible = d < this.cfg.range;
      for (let k = 0; k < MAX_PUFFS; k++, q++) {
        const p = q * 12;
        const cc = q * 16;
        if (!visible || k >= this.cfg.puffs) {
          pos.fill(0, p, p + 12);
          col.fill(0, cc, cc + 16);
          continue;
        }
        // Each puff loops through its life, staggered along the column.
        const t = ((this.time / LIFE + s.phase + k / this.cfg.puffs) % 1 + 1) % 1;
        const age = t * LIFE;
        const wob = Math.sin(s.seed + k * 2.3 + this.time * 0.3) * 2;
        // Rises fast at first, then slows and spreads as it cools.
        const rise = 4.2 * age - 0.045 * age * age;
        c.set(s.x + WIND.x * age * 1.6 + wob, s.y + rise, s.z + WIND.z * age * 1.6 - wob * 0.5);
        const size = (2 + age * 1.05) * (s.size || 1);
        const alpha = Math.min(1, t * 14) * (1 - t) * 0.7;
        // Near-black where it burns, thinning to grey higher up (linear-light values).
        const shade = 0.012 + t * t * 0.11;
        const rot = s.seed + k * 1.7 + this.time * 0.05;
        const cr = Math.cos(rot) * size;
        const sr = Math.sin(rot) * size;
        // Corners: rotated right/up axes.
        const ax = right.x * cr + up.x * sr;
        const ay = right.y * cr + up.y * sr;
        const az = right.z * cr + up.z * sr;
        const bx = -right.x * sr + up.x * cr;
        const by = -right.y * sr + up.y * cr;
        const bz = -right.z * sr + up.z * cr;
        pos[p] = c.x - ax - bx;
        pos[p + 1] = c.y - ay - by;
        pos[p + 2] = c.z - az - bz;
        pos[p + 3] = c.x + ax - bx;
        pos[p + 4] = c.y + ay - by;
        pos[p + 5] = c.z + az - bz;
        pos[p + 6] = c.x + ax + bx;
        pos[p + 7] = c.y + ay + by;
        pos[p + 8] = c.z + az + bz;
        pos[p + 9] = c.x - ax + bx;
        pos[p + 10] = c.y - ay + by;
        pos[p + 11] = c.z - az + bz;
        for (let v = 0; v < 4; v++) {
          col[cc + v * 4] = shade;
          col[cc + v * 4 + 1] = shade * 0.97;
          col[cc + v * 4 + 2] = shade * 0.93;
          col[cc + v * 4 + 3] = alpha;
        }
      }
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }
}
