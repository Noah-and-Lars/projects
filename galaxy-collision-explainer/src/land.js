// The night landscape for the opening and chapter 3: blocky hills (columns of soil with a grass cap),
// rocks, pine trees and a small cabin with a warm lit window. Sizes in metres; the viewer stands at
// the origin. Further away the blocks get bigger, so the hills reach the horizon without millions of
// blocks. Nothing flat sits on anything flat: every cap pokes up out of its column.
import * as THREE from 'three';
import { PAL, partMaterial } from './materials.js';
import { Kit, bx, rng } from './geo.js';

const r0 = rng(5);
const N2 = Array.from({ length: 512 }, () => r0());
const hashN = (i, j) => N2[((i * 73856093) ^ (j * 19349663)) & 511];
function vnoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hashN(i, j), b = hashN(i + 1, j), c = hashN(i, j + 1), d = hashN(i + 1, j + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
/** Height of the land (metres). The viewer stands in a meadow; a wooded ridge rises ahead (towards -z),
 *  low hills on both sides, far hills on the horizon behind. */
const sstep = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
export function heightAt(x, z) {
  const d = Math.hypot(x, z);
  let h = vnoise(x / 40, z / 40) * 6 + vnoise(x / 15 + 7, z / 15) * 2.5 + vnoise(x / 6, z / 6 + 3) * 0.8;
  h += sstep(30, 150, -z + 0.25 * x) * (20 + 14 * vnoise(x / 45, 3.5));       // the ridge ahead
  h += Math.max(0, Math.abs(x) - 50) * 0.18;                                      // hills on both sides
  h += Math.max(0, d - 400) * 0.06 * (0.5 + vnoise(x / 150, z / 150));            // far hills
  const near = Math.exp(-(d * d) / (14 * 14));
  return h * (1 - near) + 2.5 * near;
}

export function buildLand() {
  const group = new THREE.Group();
  const r = rng(21);
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4(), c = new THREE.Color();

  // ---- the ground: rings of columns, finer near the viewer ----
  const rings = [{ cell: 2, from: 0, to: 110 }, { cell: 6, from: 110, to: 330 }, { cell: 18, from: 330, to: 1400 }];
  const cols = [];
  for (const g of rings) {
    for (let x = -g.to; x < g.to; x += g.cell) for (let z = -g.to; z < g.to; z += g.cell) {
      const cx = x + g.cell / 2, cz = z + g.cell / 2, d = Math.max(Math.abs(cx), Math.abs(cz));
      if (d < g.from || d >= g.to) continue;
      cols.push([cx, cz, g.cell, Math.round(heightAt(cx, cz) / (g.cell * 0.25)) * g.cell * 0.25]);
    }
  }
  const soil = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), partMaterial(0xffffff, { tex: 1 }), cols.length);
  const cap = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), partMaterial(0xffffff, { tex: 1 }), cols.length);
  cols.forEach(([x, z, cell, h], i) => {
    const base = -40;
    v.set(x, (h + base) / 2 - cell * 0.12, z); s.set(cell, h - base, cell); soil.setMatrixAt(i, m.compose(v, q, s));
    const rock = false;
    c.set(rock ? PAL.rock : PAL.soil).multiplyScalar(0.85 + 0.3 * hashN(Math.round(z), Math.round(x)));
    soil.setColorAt(i, c);
    v.set(x, h - cell * 0.12 + cell * 0.07, z); s.set(cell, cell * 0.38, cell); cap.setMatrixAt(i, m.compose(v, q, s));
    const snow = false;
    c.set(snow ? 0x8a93a6 : rock ? PAL.rock : hashN(Math.round(x * 3), Math.round(z)) > 0.6 ? PAL.grassHi : PAL.grass).multiplyScalar(0.9 + 0.2 * hashN(Math.round(x), Math.round(z * 3)));
    cap.setColorAt(i, c);
  });
  for (const im of [soil, cap]) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.frustumCulled = false; group.add(im); }

  const CX = 7, CZ = -27;
  // ---- pine trees: a trunk and three stacked blocks that get smaller ----
  const kit = new Kit();
  const pine = (x, z, k) => {
    const y = heightAt(x, z) - 0.3;
    kit.add(PAL.trunk, bx(0.5 * k, 1.6 * k, 0.5 * k, x, y + 0.8 * k, z));
    const tiers = [[3.2, 1.6, 1.4], [2.4, 1.5, 2.8], [1.5, 1.4, 4.1], [0.7, 1.0, 5.2]];
    for (const [w, h, yy] of tiers) kit.add(k > 1.2 ? PAL.pineDark : PAL.pine, bx(w * k, h * k, w * k, x, y + yy * k, z, [0, r() * 1.5, 0]));
  };
  for (let i = 0; i < 900; i++) {
    const a = r() * Math.PI * 2, d = 16 + Math.pow(r(), 0.8) * 190;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(x - CX) < 12 && z > CZ - 8) continue;                 // keep the cabin and the view to it clear
    const onRidge = z < -45 || Math.abs(x) > 55;
    if (vnoise(x / 30 + 11, z / 30) < (onRidge ? 0.3 : 0.62)) continue;  // trees grow in clumps, thickest on the ridge
    pine(x, z, 1.1 + r() * 1.2);
  }
  // two big pines close by, one each side, frame the view
  pine(-16, -18, 2.7); pine(-9, -26, 2.1); pine(19, -34, 2.0);
  // ---- low bushes in the meadow ----
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2, d = 7 + Math.pow(r(), 0.7) * 30, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (Math.abs(x - CX) < 9 && Math.abs(z - CZ) < 8) continue;
    const y = heightAt(x, z), k = 0.5 + r() * 0.6;
    kit.add(0x1c3a30, bx(1.6 * k, 1.0 * k, 1.4 * k, x, y + 0.3 * k, z, [0, r() * 3, 0]));
    kit.add(0x24463a, bx(1.0 * k, 0.8 * k, 1.0 * k, x + 0.3 * k, y + 0.9 * k, z - 0.2 * k, [0, r() * 3, 0]));
  }
  // ---- a few rocks ----
  for (let i = 0; i < 40; i++) {
    const a = r() * Math.PI * 2, d = 6 + r() * 40, x = Math.cos(a) * d, z = Math.sin(a) * d, k = 0.5 + r() * 1.1;
    kit.add(PAL.rock, bx(k * 1.4, k, k, x, heightAt(x, z) + k * 0.3, z, [0, r() * 3, 0.2]));
  }
  // ---- the cabin: log walls, a dark roof, a warm lit window and a chimney ----
  const cy = heightAt(CX, CZ) + 0.5;
  kit.add(PAL.wood, bx(6, 3.2, 4.4, CX, cy + 1.6, CZ));
  for (let k = 0; k < 4; k++) kit.add(PAL.woodDark, bx(6.2, 0.22, 4.6, CX, cy + 0.5 + k * 0.8, CZ));      // log lines
  kit.add(PAL.roof, bx(7, 0.5, 3.0, CX, cy + 3.9, CZ - 1.15, [0.62, 0, 0]));
  kit.add(PAL.roof, bx(7, 0.5, 3.0, CX, cy + 3.9, CZ + 1.15, [-0.62, 0, 0]));
  kit.add(PAL.rock, bx(0.8, 2.2, 0.8, CX + 2, cy + 4.4, CZ - 0.8));
  kit.add(PAL.window, bx(1.3, 1.0, 0.2, CX - 1.2, cy + 1.7, CZ + 2.25), { emissive: 1 });
  kit.add(PAL.window, bx(0.2, 1.0, 1.2, CX - 3.05, cy + 1.7, CZ), { emissive: 1 });
  kit.add(PAL.woodDark, bx(1.1, 2.1, 0.2, CX + 1.4, cy + 1.05, CZ + 2.25));
  kit.build(group);
  return { group, cabin: [CX, cy + 1.7, CZ] };
}
