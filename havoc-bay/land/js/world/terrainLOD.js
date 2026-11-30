// Quadtree terrain: square chunks of RES x RES cells. Near the camera the chunks are small
// (leaf cells match the 5 m physics grid); further away they double in size. Chunks are
// built a few per frame and cached; a parent stays on screen until all its children exist,
// so there are never holes. Skirts (short walls hanging from each edge) hide the cracks
// between neighbours of different sizes.

import * as THREE from 'three';

// Cells per chunk side. Leaf chunks are 240 m, so leaf cells are 5 m like the physics grid.
const RES = 48;

export class TerrainLOD {
  constructor(scene, source, opts) {
    this.scene = scene;
    this.src = source;
    this.rootSize = opts.rootSize;
    this.leafSize = opts.leafSize;
    this.splitK = opts.splitK || 1.6;
    this.buildsPerFrame = opts.buildsPerFrame || 3;
    this.material = opts.material;
    // Detail texture repeats every 1 / uvScale metres.
    this.uvScale = opts.uvScale || 1 / 7;
    this.cache = new Map();
    this.queue = [];
    this.queued = new Set();
    this.frame = 0;
    this.visibleCount = 0;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.col = { r: 0, g: 0, b: 0 };
  }

  key(level, ix, iz) {
    return level + ':' + ix + ':' + iz;
  }

  // Builds every chunk down to `level` around a point right away (used at load).
  prebuild(x, z, maxLevel) {
    const visit = (level, ix, iz) => {
      this.getOrBuild(level, ix, iz);
      if (level < maxLevel) {
        const size = this.rootSize / (1 << level);
        const half = this.rootSize / 2;
        const cx = -half + (ix + 0.5) * size;
        const cz = -half + (iz + 0.5) * size;
        if (Math.hypot(x - cx, z - cz) < size * this.splitK * 1.2) {
          for (let k = 0; k < 4; k++) {
            visit(level + 1, ix * 2 + (k & 1), iz * 2 + (k >> 1));
          }
        }
      }
    };
    visit(0, 0, 0);
  }

  getOrBuild(level, ix, iz) {
    const k = this.key(level, ix, iz);
    let c = this.cache.get(k);
    if (!c) {
      c = this.build(level, ix, iz);
      this.cache.set(k, c);
    }
    return c;
  }

  request(level, ix, iz) {
    const k = this.key(level, ix, iz);
    if (!this.cache.has(k) && !this.queued.has(k)) {
      this.queued.add(k);
      this.queue.push({ level, ix, iz, k });
    }
  }

  update(cam) {
    this.frame++;
    for (const c of this.cache.values()) {
      c.mesh.visible = false;
    }
    const show = [];
    const maxLevel = Math.round(Math.log2(this.rootSize / this.leafSize));
    const half = this.rootSize / 2;
    const visit = (level, ix, iz) => {
      const size = this.rootSize / (1 << level);
      const x0 = -half + ix * size;
      const z0 = -half + iz * size;
      const dx = Math.max(x0 - cam.x, 0, cam.x - (x0 + size));
      const dz = Math.max(z0 - cam.z, 0, cam.z - (z0 + size));
      const c = this.cache.get(this.key(level, ix, iz));
      const ground = c ? c.midY : 0;
      const dy = Math.max(0, cam.y - ground - size * 0.25);
      const dist = Math.hypot(dx, dz, dy);
      if (level < maxLevel && dist < size * this.splitK) {
        // Split only once all four children are ready; until then draw this one.
        let ready = true;
        for (let k = 0; k < 4; k++) {
          const cx = ix * 2 + (k & 1);
          const cz = iz * 2 + (k >> 1);
          if (!this.cache.has(this.key(level + 1, cx, cz))) {
            ready = false;
            this.request(level + 1, cx, cz);
          }
        }
        if (ready || !c) {
          for (let k = 0; k < 4; k++) {
            visit(level + 1, ix * 2 + (k & 1), iz * 2 + (k >> 1));
          }
          return;
        }
      }
      if (c) {
        show.push(c);
      } else {
        this.request(level, ix, iz);
      }
    };
    visit(0, 0, 0);
    for (const c of show) {
      c.mesh.visible = true;
      c.used = this.frame;
    }
    this.visibleCount = show.length;

    // Build the nearest queued chunks first.
    this.queue.sort((a, b) => this.queueDist(a, cam) - this.queueDist(b, cam));
    let built = 0;
    while (this.queue.length && built < this.buildsPerFrame) {
      const q = this.queue.shift();
      this.queued.delete(q.k);
      if (!this.cache.has(q.k)) {
        this.cache.set(q.k, this.build(q.level, q.ix, q.iz));
        built++;
      }
    }
    if (this.queue.length > 64) {
      this.queue.length = 64;
      this.queued = new Set(this.queue.map((q) => q.k));
    }
    this.evict();
  }

  queueDist(q, cam) {
    const size = this.rootSize / (1 << q.level);
    const half = this.rootSize / 2;
    const cx = -half + (q.ix + 0.5) * size;
    const cz = -half + (q.iz + 0.5) * size;
    return Math.hypot(cx - cam.x, cz - cam.z) / size;
  }

  evict() {
    if (this.cache.size < 420) {
      return;
    }
    const old = [...this.cache.entries()]
      .filter(([, c]) => c.level > 1 && this.frame - c.used > 120)
      .sort((a, b) => a[1].used - b[1].used);
    for (let i = 0; i < old.length && this.cache.size > 300; i++) {
      const [k, c] = old[i];
      this.group.remove(c.mesh);
      c.mesh.geometry.dispose();
      this.cache.delete(k);
    }
  }

  build(level, ix, iz) {
    const size = this.rootSize / (1 << level);
    const half = this.rootSize / 2;
    const x0 = -half + ix * size;
    const z0 = -half + iz * size;
    const cell = size / RES;
    const n = RES + 1;
    const src = this.src;
    const skirtVerts = RES * 4 + 4;
    const total = n * n + skirtVerts;
    const pos = new Float32Array(total * 3);
    const nrm = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    const uvs = new Float32Array(total * 2);
    const uvK = this.uvScale;
    const heights = new Float32Array(n * n);
    let minY = Infinity;
    let maxY = -Infinity;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = x0 + i * cell;
        const z = z0 + j * cell;
        const h = src.sample(x, z);
        heights[j * n + i] = h;
        const v = (j * n + i) * 3;
        pos[v] = x;
        pos[v + 1] = h;
        pos[v + 2] = z;
        if (h < minY) {
          minY = h;
        }
        if (h > maxY) {
          maxY = h;
        }
      }
    }
    const e = Math.max(cell, 5);
    const c = this.col;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = x0 + i * cell;
        const z = z0 + j * cell;
        const hl = i > 0 ? heights[j * n + i - 1] : src.sample(x - cell, z);
        const hr = i < RES ? heights[j * n + i + 1] : src.sample(x + cell, z);
        const hd = j > 0 ? heights[(j - 1) * n + i] : src.sample(x, z - cell);
        const hu = j < RES ? heights[(j + 1) * n + i] : src.sample(x, z + cell);
        let nx = hl - hr;
        let ny = 2 * cell;
        let nz = hd - hu;
        const len = Math.hypot(nx, ny, nz);
        nx /= len;
        ny /= len;
        nz /= len;
        const v = (j * n + i) * 3;
        nrm[v] = nx;
        nrm[v + 1] = ny;
        nrm[v + 2] = nz;
        src.colorAt(x, z, heights[j * n + i], ny, c, e);
        // Hollows a little darker, crests a little lighter: reads as depth from any angle.
        const h0 = heights[j * n + i];
        const lap = (hl + hr + hd + hu - 4 * h0) / cell;
        const shade = 1 - Math.max(-0.08, Math.min(0.22, lap * 0.6));
        col[v] = c.r * shade;
        col[v + 1] = c.g * shade;
        col[v + 2] = c.b * shade;
        const w = (j * n + i) * 2;
        uvs[w] = x * uvK;
        uvs[w + 1] = z * uvK;
      }
    }
    const idx = [];
    for (let j = 0; j < RES; j++) {
      for (let i = 0; i < RES; i++) {
        const a = j * n + i;
        const b = a + 1;
        const cc = a + n;
        const d = cc + 1;
        idx.push(a, cc, b, b, cc, d);
      }
    }
    // Skirts: copy each edge vertex, drop it, and join with a strip.
    const drop = cell * 1.5 + 3;
    let sv = n * n;
    const edge = (list) => {
      const start = sv;
      for (const vi of list) {
        const s = vi * 3;
        const d = sv * 3;
        pos[d] = pos[s];
        pos[d + 1] = pos[s + 1] - drop;
        pos[d + 2] = pos[s + 2];
        nrm[d] = nrm[s];
        nrm[d + 1] = nrm[s + 1];
        nrm[d + 2] = nrm[s + 2];
        col[d] = col[s];
        col[d + 1] = col[s + 1];
        col[d + 2] = col[s + 2];
        uvs[sv * 2] = uvs[vi * 2];
        uvs[sv * 2 + 1] = uvs[vi * 2 + 1];
        sv++;
      }
      for (let k = 0; k < list.length - 1; k++) {
        const a = list[k];
        const b = list[k + 1];
        const a2 = start + k;
        const b2 = start + k + 1;
        idx.push(a, a2, b, b, a2, b2, a, b, a2, b, b2, a2);
      }
    };
    const top = [];
    const bottom = [];
    const left = [];
    const right = [];
    for (let i = 0; i < n; i++) {
      top.push(i);
      bottom.push(RES * n + i);
      left.push(i * n);
      right.push(i * n + RES);
    }
    edge(top);
    edge(bottom);
    edge(left);
    edge(right);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, sv * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm.subarray(0, sv * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col.subarray(0, sv * 3), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs.subarray(0, sv * 2), 2));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    geo.computeBoundingBox();
    const mesh = new THREE.Mesh(geo, this.material);
    mesh.receiveShadow = true;
    mesh.visible = false;
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    return { mesh, level, ix, iz, used: this.frame, midY: (minY + maxY) / 2 };
  }
}
