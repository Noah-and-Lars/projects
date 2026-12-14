// The close-up inside the main chip: the silicon, with its areas (main cores, graphics,
// memory) and a walled-off vault where the face data is kept and compared. Built far from
// the room (DIE_AT) at its own scale: the die is 2 units across. Simplified on purpose.
import * as THREE from 'three';
import { PAL } from './materials.js';
import { Kit, blk, cy, ball } from './geo.js';

export const DIE_AT = [60, 0, 0];
export const VAULT = { x0: 0.18, x1: 0.92, z0: 0.12, z1: 0.92, h: 0.2 };

export function buildDie() {
  const group = new THREE.Group();
  group.position.set(...DIE_AT);
  const k = new Kit();
  // the die and its border of contact pads
  k.add(PAL.die, blk(-1, 1, -0.06, 0, -1, 1));
  k.add(0x2a2448, blk(-1.08, 1.08, -0.12, -0.06, -1.08, 1.08));
  for (let i = 0; i < 18; i++) for (const s of [-1, 1]) {
    const a = -0.92 + i * 0.108;
    k.add(PAL.pin, blk(a - 0.025, a + 0.025, 0, 0.012, s * 0.97 - 0.02, s * 0.97 + 0.02));
    k.add(PAL.pin, blk(s * 0.97 - 0.02, s * 0.97 + 0.02, 0, 0.012, a - 0.025, a + 0.025));
  }
  // main cores: four blocks with a grid of little units on top
  for (let i = 0; i < 4; i++) {
    const x = -0.9 + (i % 2) * 0.42, z = -0.9 + Math.floor(i / 2) * 0.42;
    k.add(PAL.dieCore, blk(x, x + 0.36, 0, 0.05, z, z + 0.36));
    for (let j = 0; j < 9; j++) k.add(0x7a9ae8, blk(x + 0.03 + (j % 3) * 0.11, x + 0.11 + (j % 3) * 0.11, 0.05, 0.07, z + 0.03 + Math.floor(j / 3) * 0.11, z + 0.11 + Math.floor(j / 3) * 0.11));
  }
  // graphics: a field of small green tiles
  for (let i = 0; i < 24; i++) { const x = 0.0 + (i % 6) * 0.15, z = -0.92 + Math.floor(i / 6) * 0.2; k.add(i % 2 ? PAL.dieGfx : 0x3f8a5a, blk(x, x + 0.13, 0, 0.04, z, z + 0.17)); }
  // memory: gold striped blocks
  for (let i = 0; i < 6; i++) { const z = 0.05 + i * 0.14; k.add(PAL.dieMem, blk(-0.92, -0.2, 0, 0.035, z, z + 0.11)); k.add(0xa88030, blk(-0.92, -0.2, 0.035, 0.045, z + 0.04, z + 0.07)); }
  // wiring between the areas
  for (const [a, b, c, d] of [[-0.2, 0.18, 0.4, 0.43], [-0.06, -0.03, -0.06, 0.12], [-0.06, 0.6, -0.08, -0.05], [-0.48, -0.45, -0.06, 0.05]]) k.add(PAL.pin, blk(a, b, 0, 0.015, c, d));
  // ---- the vault: thick walls, a door, a padlock, and the stored face data inside ----
  const { x0, x1, z0, z1, h } = VAULT, t = 0.06;
  k.add(PAL.vault, blk(x0, x1, 0, 0.02, z0, z1));
  k.add(PAL.vaultWall, blk(x0, x1, 0, h, z0, z0 + t));                       // back
  k.add(PAL.vaultWall, blk(x0, x0 + t, 0, h, z0, z1));                       // left
  k.add(PAL.vaultWall, blk(x1 - t, x1, 0, h, z0, z1));                       // right
  k.add(PAL.vaultWall, blk(x0, (x0 + x1) / 2 - 0.1, 0, h, z1 - t, z1));      // front, either side of the door
  k.add(PAL.vaultWall, blk((x0 + x1) / 2 + 0.1, x1, 0, h, z1 - t, z1));
  for (const [a, b, c, d] of [[x0, x1, z0, z0 + t], [x0, x0 + t, z0, z1], [x1 - t, x1, z0, z1], [x0, x1, z1 - t, z1]]) k.add(0xa8b0c4, blk(a + 0.01, b - 0.01, h, h + 0.015, c + 0.01, d - 0.01));   // a lighter cap on the walls
  k.add(0x6a7288, blk((x0 + x1) / 2 - 0.1, (x0 + x1) / 2 + 0.1, 0, h * 0.95, z1 - t * 0.7, z1 - t * 0.3));   // the door
  for (const dx of [-0.05, 0.05]) k.add(0x4a5068, cy(0.012, 0.012, 0.01, (x0 + x1) / 2 + dx, h * 0.75, z1 - t * 0.3 + 0.005, 'z', 6));
  // the stored face data: a little depth map made of coloured tiles
  const heat = [0xf23a40, 0xff9a33, 0xffeb4d, 0x5ad873, 0x4073f2];
  const n = 7, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2 - 0.02, s = 0.065;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const u = (i - (n - 1) / 2) / ((n - 1) / 2), v = (j - (n - 1) / 2) / ((n - 1) / 2);
    const d = Math.min(4, Math.floor((u * u * 1.4 + v * v * 0.9) * 2.2 + (Math.abs(u) < 0.2 && v > -0.4 && v < 0.5 ? -1 : 0) + 0.3));
    k.add(heat[Math.max(0, d)], blk(cx + (i - 3) * s - s * 0.42, cx + (i - 3) * s + s * 0.42, 0.02, 0.05 + (4 - Math.max(0, d)) * 0.012, cz + (j - 3) * s - s * 0.42, cz + (j - 3) * s + s * 0.42));
  }
  // the padlock on the front wall: body, keyhole, and a shackle that lifts and swings open
  const lx = cx + 0.22, lz = z1 + 0.005;
  k.add(PAL.yellow, blk(lx - 0.065, lx + 0.065, 0.02, 0.13, lz, lz + 0.05));
  k.add(0x3a2a10, blk(lx - 0.012, lx + 0.012, 0.05, 0.095, lz + 0.05, lz + 0.056));
  k.build(group);
  const sh = new THREE.Group(); group.add(sh);
  const sk = new Kit();
  const r = 0.045, th = 0.016;
  sk.add(0xc8ccd8, blk(-th / 2, th / 2, 0, 0.05, -th / 2, th / 2));                          // left leg (the pivot)
  sk.add(0xc8ccd8, blk(2 * r - th / 2, 2 * r + th / 2, 0, 0.05, -th / 2, th / 2));           // right leg
  sk.add(0xc8ccd8, new THREE.TorusGeometry(r, th / 2, 6, 12, Math.PI).translate(r, 0.05, 0));
  sk.build(sh);
  const sx0 = lx - r, sy0 = 0.115, sz0 = lz + 0.025;
  sh.position.set(sx0, sy0, sz0);
  return {
    group,
    /** open: 0 = locked, 1 = the shackle lifted and swung round */
    setLock(open) { const up = Math.min(1, open * 2), sw = Math.max(0, open * 2 - 1); sh.position.y = sy0 + 0.04 * up; sh.rotation.y = -1.6 * sw; },
    at: (x, y, z) => [DIE_AT[0] + x, DIE_AT[1] + y, DIE_AT[2] + z],
  };
}
