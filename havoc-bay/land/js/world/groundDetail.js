// Fine ground detail drawn on a canvas at load: grass blades and soil grain as a brightness
// texture plus a matching normal map, tiled every few metres over the terrain's own colours.
// Both are plain textures on the standard material (no custom shaders).

import * as THREE from 'three';
import { mulberry32 } from '../core/mathx.js';

const N = 512;
// Average brightness of the detail texture; the material colour makes up for it.
export const DETAIL_MEAN = 0.84;

// opts.style 'sand' (the desert): no grass blades; soft wind ripples instead.
export function makeGroundDetail(anisotropy, opts) {
  const sand = !!(opts && opts.style === 'sand');
  const rand = mulberry32(99);
  const height = new Float32Array(N * N);
  // Soil grain: value noise on lattices that wrap at the texture edge, so it tiles cleanly.
  const octaves = [
    { period: 8, amp: 0.45 },
    { period: 16, amp: 0.3 },
    { period: 32, amp: 0.18 },
    { period: 64, amp: 0.1 },
  ];
  for (const o of octaves) {
    const P = o.period;
    const lattice = new Float32Array(P * P);
    for (let i = 0; i < lattice.length; i++) {
      lattice[i] = rand() * 2 - 1;
    }
    const cell = N / P;
    for (let y = 0; y < N; y++) {
      const fy = y / cell;
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const ya = y0 % P;
      const yb = (y0 + 1) % P;
      for (let x = 0; x < N; x++) {
        const fx = x / cell;
        const x0 = Math.floor(fx);
        const tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const xa = x0 % P;
        const xb = (x0 + 1) % P;
        const top = lattice[ya * P + xa] + (lattice[ya * P + xb] - lattice[ya * P + xa]) * sx;
        const bot = lattice[yb * P + xa] + (lattice[yb * P + xb] - lattice[yb * P + xa]) * sx;
        height[y * N + x] += o.amp * (top + (bot - top) * sy);
      }
    }
  }
  if (sand) {
    // Wind ripples: whole waves across the tile (so it still tiles), bent by the grain noise.
    const grain = height.slice();
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const warp = grain[y * N + x] * 9;
        const ph = ((x * 8 + y * 22) / N) * Math.PI * 2 + warp;
        // Ripples are steeper on the lee side.
        const w = Math.sin(ph);
        height[y * N + x] = grain[y * N + x] * 0.6 + (w > 0 ? w * 0.42 : w * 0.26);
      }
    }
  }
  // Grass blades: short bright strokes leaning in random directions.
  for (let i = 0; i < (sand ? 0 : 9000); i++) {
    const x0 = rand() * N;
    const y0 = rand() * N;
    const len = 4 + rand() * 9;
    const ang = -Math.PI / 2 + (rand() - 0.5) * 1.2;
    const k = 0.25 + rand() * 0.35;
    for (let s = 0; s < len; s++) {
      const px = Math.floor(x0 + Math.cos(ang) * s + N) % N;
      const py = Math.floor(y0 + Math.sin(ang) * s + N) % N;
      height[py * N + px] += k * (1 - s / len);
    }
  }
  let min = Infinity;
  let max = -Infinity;
  for (const v of height) {
    min = Math.min(min, v);
    max = Math.max(max, v);
  }

  const cBright = document.createElement('canvas');
  cBright.width = N;
  cBright.height = N;
  const cNormal = document.createElement('canvas');
  cNormal.width = N;
  cNormal.height = N;
  const gB = cBright.getContext('2d');
  const gN = cNormal.getContext('2d');
  const imgB = gB.createImageData(N, N);
  const imgN = gN.createImageData(N, N);
  const at = (x, y) => (height[((y + N) % N) * N + ((x + N) % N)] - min) / (max - min);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const t = at(x, y);
      const v = Math.round(255 * (DETAIL_MEAN - 0.1 + t * 0.2));
      const i = (y * N + x) * 4;
      imgB.data[i] = v;
      imgB.data[i + 1] = v;
      imgB.data[i + 2] = v;
      imgB.data[i + 3] = 255;
      const dx = (at(x + 1, y) - at(x - 1, y)) * 2.2;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 2.2;
      const len = Math.hypot(dx, dy, 1);
      imgN.data[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      imgN.data[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      imgN.data[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      imgN.data[i + 3] = 255;
    }
  }
  gB.putImageData(imgB, 0, 0);
  gN.putImageData(imgN, 0, 0);
  const map = new THREE.CanvasTexture(cBright);
  const normalMap = new THREE.CanvasTexture(cNormal);
  for (const t of [map, normalMap]) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy || 4;
    t.colorSpace = THREE.NoColorSpace;
  }
  return { map, normalMap };
}
