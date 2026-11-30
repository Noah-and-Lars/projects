// Particle effects for explosions, splashes and fires, pooled and instanced:
//  - two billboard layers (alpha-blended smoke and dust; additive flashes and flames), each one
//    geometry of camera-facing quads rebuilt on the CPU every frame, one draw call per layer;
//  - a debris layer of small instanced boxes (dirt clods) that fly and settle.
// Nothing here allocates per particle; dead particles are swapped out of the live range.

import * as THREE from 'three';
import { mulberry32 } from '../core/mathx.js';

const WIND_X = 1.4;
const WIND_Z = 0.5;

function softTexture(lumpy) {
  const n = 128;
  const c = document.createElement('canvas');
  c.width = n;
  c.height = n;
  const g = c.getContext('2d');
  const rand = mulberry32(lumpy ? 17 : 3);
  const blobs = lumpy ? 9 : 1;
  for (let i = 0; i < blobs; i++) {
    const x = n / 2 + (lumpy ? (rand() - 0.5) * n * 0.35 : 0);
    const y = n / 2 + (lumpy ? (rand() - 0.5) * n * 0.35 : 0);
    const r = lumpy ? n * (0.2 + rand() * 0.18) : n * 0.5;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, lumpy ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,1)');
    grd.addColorStop(lumpy ? 1 : 0.35, lumpy ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,0.5)');
    if (!lumpy) {
      grd.addColorStop(1, 'rgba(255,255,255,0)');
    }
    g.fillStyle = grd;
    g.fillRect(0, 0, n, n);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

class BillboardLayer {
  constructor(scene, max, additive) {
    this.max = max;
    this.n = 0;
    // Smoke and dust colours are given as screen (sRGB) colours; flames are given as light.
    this.linear = !additive;
    // Per particle: position, velocity, age, life, size start/end, colour start/end, peak alpha,
    // rotation, rise (buoyancy, m/s^2; negative falls), drag, wind.
    this.f = new Float32Array(max * 20);
    const pos = new Float32Array(max * 12);
    const col = new Float32Array(max * 16);
    const uv = new Float32Array(max * 8);
    const idx = new Uint32Array(max * 6);
    for (let q = 0; q < max; q++) {
      uv.set([0, 0, 1, 0, 1, 1, 0, 1], q * 8);
      idx.set([q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3], q * 6);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.setDrawRange(0, 0);
    const mat = new THREE.MeshBasicMaterial({
      map: softTexture(!additive),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      toneMapped: !additive,
      fog: !additive,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 7 : 6;
    scene.add(this.mesh);
  }

  // p: { x, y, z, vx, vy, vz, life, s0, s1, c0: [r,g,b], c1: [r,g,b], a, rise, drag, wind }
  spawn(p) {
    if (this.n >= this.max) {
      return;
    }
    const o = this.n * 20;
    const f = this.f;
    f[o] = p.x;
    f[o + 1] = p.y;
    f[o + 2] = p.z;
    f[o + 3] = p.vx || 0;
    f[o + 4] = p.vy || 0;
    f[o + 5] = p.vz || 0;
    f[o + 6] = 0;
    f[o + 7] = p.life;
    f[o + 8] = p.s0;
    f[o + 9] = p.s1;
    const L = this.linear ? 2.2 : 1;
    f[o + 10] = Math.pow(p.c0[0], L);
    f[o + 11] = Math.pow(p.c0[1], L);
    f[o + 12] = Math.pow(p.c0[2], L);
    f[o + 13] = Math.pow(p.c1[0], L);
    f[o + 14] = Math.pow(p.c1[1], L);
    f[o + 15] = Math.pow(p.c1[2], L);
    f[o + 16] = p.a;
    f[o + 17] = Math.random() * Math.PI * 2;
    f[o + 18] = p.rise || 0;
    f[o + 19] = (p.drag || 0) + (p.wind ? 100 : 0);
    this.n++;
  }

  update(dt, camera) {
    const f = this.f;
    const geo = this.mesh.geometry;
    const pos = geo.attributes.position.array;
    const col = geo.attributes.color.array;
    const e = camera.matrixWorld.elements;
    const rx = e[0];
    const ry = e[1];
    const rz = e[2];
    const ux = e[4];
    const uy = e[5];
    const uz = e[6];
    let i = 0;
    while (i < this.n) {
      const o = i * 20;
      f[o + 6] += dt;
      if (f[o + 6] >= f[o + 7]) {
        // Swap the last live particle into this slot.
        this.n--;
        if (i !== this.n) {
          f.copyWithin(o, this.n * 20, this.n * 20 + 20);
        }
        continue;
      }
      let dragWind = f[o + 19];
      const wind = dragWind >= 100;
      if (wind) {
        dragWind -= 100;
      }
      const k = Math.max(0, 1 - dragWind * dt);
      f[o + 3] *= k;
      f[o + 4] = f[o + 4] * k + f[o + 18] * dt;
      f[o + 5] *= k;
      if (wind) {
        f[o + 3] += (WIND_X - f[o + 3]) * dt * 0.3;
        f[o + 5] += (WIND_Z - f[o + 5]) * dt * 0.3;
      }
      f[o] += f[o + 3] * dt;
      f[o + 1] += f[o + 4] * dt;
      f[o + 2] += f[o + 5] * dt;
      const t = f[o + 6] / f[o + 7];
      const size = f[o + 8] + (f[o + 9] - f[o + 8]) * Math.sqrt(t);
      const alpha = Math.min(1, t * 10) * (1 - t) * (1 - t * 0.3) * f[o + 16];
      const cr = f[o + 10] + (f[o + 13] - f[o + 10]) * t;
      const cg = f[o + 11] + (f[o + 14] - f[o + 11]) * t;
      const cb = f[o + 12] + (f[o + 15] - f[o + 12]) * t;
      const rot = f[o + 17] + t * 0.6;
      const cs = Math.cos(rot) * size;
      const sn = Math.sin(rot) * size;
      const ax = rx * cs + ux * sn;
      const ay = ry * cs + uy * sn;
      const az = rz * cs + uz * sn;
      const bx = -rx * sn + ux * cs;
      const by = -ry * sn + uy * cs;
      const bz = -rz * sn + uz * cs;
      const px = f[o];
      const py = f[o + 1];
      const pz = f[o + 2];
      const p = i * 12;
      pos[p] = px - ax - bx;
      pos[p + 1] = py - ay - by;
      pos[p + 2] = pz - az - bz;
      pos[p + 3] = px + ax - bx;
      pos[p + 4] = py + ay - by;
      pos[p + 5] = pz + az - bz;
      pos[p + 6] = px + ax + bx;
      pos[p + 7] = py + ay + by;
      pos[p + 8] = pz + az + bz;
      pos[p + 9] = px - ax + bx;
      pos[p + 10] = py - ay + by;
      pos[p + 11] = pz - az + bz;
      const c = i * 16;
      for (let v = 0; v < 4; v++) {
        col[c + v * 4] = cr;
        col[c + v * 4 + 1] = cg;
        col[c + v * 4 + 2] = cb;
        col[c + v * 4 + 3] = alpha;
      }
      i++;
    }
    geo.setDrawRange(0, this.n * 6);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    geo.attributes.position.updateRanges = [];
    geo.attributes.color.updateRanges = [];
  }
}

class DebrisLayer {
  constructor(scene, max, groundAt) {
    this.max = max;
    this.n = 0;
    this.groundAt = groundAt;
    this.f = new Float32Array(max * 11);
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: 0x4a3c2c, roughness: 1 });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
  }

  spawn(x, y, z, vx, vy, vz, size, life) {
    if (this.n >= this.max) {
      return;
    }
    const o = this.n * 11;
    this.f.set([x, y, z, vx, vy, vz, 0, life, size, Math.random() * 6, Math.random() * 10], o);
    this.n++;
  }

  update(dt) {
    const f = this.f;
    let i = 0;
    while (i < this.n) {
      const o = i * 11;
      f[o + 6] += dt;
      if (f[o + 6] >= f[o + 7]) {
        this.n--;
        if (i !== this.n) {
          f.copyWithin(o, this.n * 11, this.n * 11 + 11);
        }
        continue;
      }
      f[o + 4] -= 9.81 * dt;
      f[o] += f[o + 3] * dt;
      f[o + 1] += f[o + 4] * dt;
      f[o + 2] += f[o + 5] * dt;
      const g = this.groundAt(f[o], f[o + 2]);
      if (f[o + 1] < g + f[o + 8] * 0.5) {
        f[o + 1] = g + f[o + 8] * 0.5;
        f[o + 3] *= 0.3;
        f[o + 5] *= 0.3;
        f[o + 4] = Math.abs(f[o + 4]) > 3 ? -f[o + 4] * 0.25 : 0;
      } else {
        f[o + 9] += dt * 4;
      }
      // Shrink away at the end.
      const t = f[o + 6] / f[o + 7];
      const s = f[o + 8] * (t > 0.8 ? (1 - t) * 5 : 1);
      this._e.set(f[o + 9], f[o + 10], f[o + 9] * 0.7);
      this._q.setFromEuler(this._e);
      this._p.set(f[o], f[o + 1], f[o + 2]);
      this._s.set(s, s * 0.7, s);
      this._m.compose(this._p, this._q, this._s);
      this.mesh.setMatrixAt(i, this._m);
      i++;
    }
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export const FX_QUALITY = {
  low: { smoke: 900, glow: 500, debris: 250, detail: 0.5 },
  medium: { smoke: 1800, glow: 900, debris: 500, detail: 0.8 },
  high: { smoke: 2600, glow: 1400, debris: 800, detail: 1 },
};

export class ParticleFX {
  constructor(scene, groundAt, quality) {
    const q = FX_QUALITY[quality] || FX_QUALITY.medium;
    // Pools are sized for High; lower settings just emit fewer particles.
    this.smoke = new BillboardLayer(scene, FX_QUALITY.high.smoke, false);
    this.glow = new BillboardLayer(scene, FX_QUALITY.high.glow, true);
    this.debris = new DebrisLayer(scene, FX_QUALITY.high.debris, groundAt);
    this.detail = q.detail;
    this.fires = [];
    this.fireAcc = 0;
  }

  setQuality(q) {
    this.detail = (FX_QUALITY[q] || FX_QUALITY.medium).detail;
  }

  count(n) {
    return Math.max(1, Math.round(n * this.detail));
  }

  // A shell landing on earth. `s` scales it (1 = 155 mm-ish shell).
  explosion(x, y, z, s) {
    const R = Math.random;
    this.glow.spawn({ x, y: y + 1.5, z, life: 0.16, s0: 14 * s, s1: 24 * s, c0: [4, 3.2, 2.2], c1: [2.4, 1.3, 0.4], a: 1 });
    for (let i = 0; i < this.count(7); i++) {
      const a = R() * Math.PI * 2;
      const sp = (4 + R() * 8) * s;
      this.glow.spawn({
        x,
        y: y + 1 + R() * 2,
        z,
        vx: Math.cos(a) * sp,
        vy: (6 + R() * 10) * s,
        vz: Math.sin(a) * sp,
        life: 0.45 + R() * 0.3,
        s0: 3 * s,
        s1: 9 * s,
        c0: [2.2, 1.1, 0.3],
        c1: [0.5, 0.12, 0.02],
        a: 0.9,
        drag: 2.5,
      });
    }
    // Fountain of earth.
    for (let i = 0; i < this.count(12); i++) {
      const a = R() * Math.PI * 2;
      const sp = R() * 6 * s;
      this.smoke.spawn({
        x: x + Math.cos(a) * R() * 2,
        y: y + 1,
        z: z + Math.sin(a) * R() * 2,
        vx: Math.cos(a) * sp,
        vy: (16 + R() * 20) * s,
        vz: Math.sin(a) * sp,
        life: 2.2 + R() * 1.5,
        s0: 3 * s,
        s1: 10 * s,
        c0: [0.2, 0.15, 0.1],
        c1: [0.36, 0.31, 0.25],
        a: 0.85,
        rise: -7,
        drag: 0.8,
      });
    }
    // Dust ring racing out along the ground.
    for (let i = 0; i < this.count(10); i++) {
      const a = (i / 10) * Math.PI * 2 + R() * 0.3;
      const sp = (14 + R() * 8) * s;
      this.smoke.spawn({
        x,
        y: y + 0.8,
        z,
        vx: Math.cos(a) * sp,
        vy: 1,
        vz: Math.sin(a) * sp,
        life: 1.8 + R(),
        s0: 2.5 * s,
        s1: 9 * s,
        c0: [0.4, 0.35, 0.27],
        c1: [0.5, 0.46, 0.4],
        a: 0.5,
        drag: 2.2,
      });
    }
    // Lingering smoke drifting off with the wind.
    for (let i = 0; i < this.count(9); i++) {
      this.smoke.spawn({
        x: x + (R() - 0.5) * 6 * s,
        y: y + 2 + R() * 3,
        z: z + (R() - 0.5) * 6 * s,
        vx: (R() - 0.5) * 2,
        vy: 1.5 + R() * 2,
        vz: (R() - 0.5) * 2,
        life: 9 + R() * 7,
        s0: 6 * s,
        s1: 26 * s,
        c0: [0.12, 0.11, 0.1],
        c1: [0.4, 0.38, 0.35],
        a: 0.55,
        rise: 0.15,
        drag: 0.3,
        wind: true,
      });
    }
    // Clods of earth.
    for (let i = 0; i < this.count(16); i++) {
      const a = R() * Math.PI * 2;
      const sp = (4 + R() * 14) * s;
      this.debris.spawn(x, y + 1, z, Math.cos(a) * sp, (8 + R() * 18) * s, Math.sin(a) * sp, 0.25 + R() * 0.45, 3 + R() * 2);
    }
  }

  // A shell landing in the river: a column of white spray.
  splash(x, y, z, s) {
    const R = Math.random;
    this.glow.spawn({ x, y: y + 1, z, life: 0.1, s0: 6 * s, s1: 9 * s, c0: [1.8, 1.6, 1.3], c1: [1, 0.8, 0.5], a: 0.8 });
    for (let i = 0; i < this.count(18); i++) {
      const a = R() * Math.PI * 2;
      const sp = R() * 4 * s;
      this.smoke.spawn({
        x,
        y: y + 0.5,
        z,
        vx: Math.cos(a) * sp,
        vy: (14 + R() * 18) * s,
        vz: Math.sin(a) * sp,
        life: 1.6 + R() * 1.2,
        s0: 2 * s,
        s1: 7 * s,
        c0: [0.85, 0.88, 0.9],
        c1: [0.75, 0.78, 0.8],
        a: 0.75,
        rise: -9,
        drag: 0.6,
      });
    }
  }

  // A gun firing far away: just a flash on the horizon.
  muzzleFlash(x, y, z, s) {
    this.glow.spawn({ x, y, z, life: 0.18, s0: 18 * s, s1: 30 * s, c0: [2.5, 1.9, 1.1], c1: [1.4, 0.7, 0.2], a: 0.9 });
    this.smoke.spawn({ x, y: y + 3, z, vy: 2, life: 6, s0: 10 * s, s1: 30 * s, c0: [0.3, 0.28, 0.26], c1: [0.45, 0.43, 0.4], a: 0.35, wind: true, drag: 0.2 });
  }

  // One anti-aircraft tracer round, fired from (x, y, z) along (dx, dy, dz).
  tracer(x, y, z, dx, dy, dz, speed) {
    this.glow.spawn({
      x,
      y,
      z,
      vx: dx * speed,
      vy: dy * speed,
      vz: dz * speed,
      life: 2.6,
      s0: 2.6,
      s1: 2.2,
      c0: [3, 1.1, 0.35],
      c1: [2.2, 0.6, 0.15],
      a: 1,
      rise: -4,
    });
  }

  // A flak shell bursting high up: a quick flash and a black puff that hangs in the sky.
  flak(x, y, z) {
    this.glow.spawn({ x, y, z, life: 0.12, s0: 8, s1: 12, c0: [3, 2.2, 1.2], c1: [1.5, 0.6, 0.2], a: 1 });
    for (let i = 0; i < 3; i++) {
      this.smoke.spawn({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        z: z + (Math.random() - 0.5) * 6,
        life: 6 + Math.random() * 3,
        s0: 5,
        s1: 16,
        c0: [0.08, 0.08, 0.08],
        c1: [0.3, 0.3, 0.3],
        a: 0.7,
        wind: true,
        drag: 0.5,
      });
    }
  }

  // Steady flames at a spot (burning wrecks and buildings).
  addFire(x, y, z, s) {
    this.fires.push({ x, y, z, s });
  }

  update(dt, camera) {
    // Flames: a few small additive puffs per fire, per frame, near the camera only.
    this.fireAcc += dt;
    if (this.fireAcc > 0.1) {
      this.fireAcc = 0;
      const cam = camera.position;
      for (const f of this.fires) {
        // Flames are small: only worth drawing within about a kilometre.
        if (Math.abs(f.x - cam.x) > 1200 || Math.abs(f.z - cam.z) > 1200) {
          continue;
        }
        const R = Math.random;
        this.glow.spawn({
          x: f.x + (R() - 0.5) * 2 * f.s,
          y: f.y,
          z: f.z + (R() - 0.5) * 2 * f.s,
          vx: (R() - 0.5) * 0.6,
          vy: 2 + R() * 2,
          vz: (R() - 0.5) * 0.6,
          life: 0.5 + R() * 0.4,
          s0: 1.2 * f.s,
          s1: 0.4 * f.s,
          c0: [2.2, 1.0, 0.25],
          c1: [0.8, 0.15, 0.02],
          a: 0.85,
        });
      }
    }
    this.smoke.update(dt, camera);
    this.glow.update(dt, camera);
    this.debris.update(dt);
  }
}
