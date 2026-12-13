// Two close-up worlds that float far above the kitchen:
//   buildMicro    inside the food: water molecules being twisted by the wave
//   buildMeshSet  a piece of the door's metal screen, hugely enlarged
// Plus the little moving things: wave ribbons, steam, hot spots.
import * as THREE from 'three';
import { PAL, partMaterial, meshMaterial } from './materials.js';
import { TAU, Kit, bx, blk, cy, ball, buildSpecks, rng } from './geo.js';

export const MICRO_AT = [0, 600, 0], MESH_AT = [0, 1200, 0];
const fract = (x) => ((x % 1) + 1) % 1;
const hash = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);

/** A wiggly glowing line made of many small cubes. draw(fn): fn(u 0..1) -> [x, y, z, scale?] or null to hide. */
export function buildRibbon(n, color, size, emissive = 0.95) {
  const s = buildSpecks(n, color, size, { emissive });
  const draw = (fn) => { for (let i = 0; i < n; i++) { const p = fn(i / (n - 1), i); if (p) s.set(i, p[0], p[1], p[2], p[3] ?? 1); else s.set(i, 0, -9999, 0, 0); } s.done(); };
  draw(() => null);
  return { mesh: s.mesh, draw, n, material: s.mesh.material };
}

export function buildMicro() {
  const group = new THREE.Group(); group.position.set(...MICRO_AT);
  const back = partMaterial(0x3a2026);
  const bg = new THREE.Mesh(blk(-120, 120, -170, 170, -46, -45), back); group.add(bg);
  // soft shapes far behind: the food the water sits in
  const kb = new Kit(), r = rng(5);
  for (let i = 0; i < 14; i++) kb.add(0x4a2a2c, ball(9 + r() * 12, -70 + r() * 140, -120 + r() * 240, -44 + r() * 3, 8));
  const blobMat = kb.build(group)[0x4a2a2c];

  // water molecules: one big red oxygen, two small white hydrogens. The hydrogen end is slightly +, the oxygen end slightly -
  const oMat = partMaterial(PAL.oxygen), hMat = partMaterial(PAL.hydrogen);
  const oGeo = ball(2.5, 0, -0.5, 0, 14), hGeo = ball(1.55, 0, 0, 0, 10);
  const mols = [];
  const spots = [[0, 0, 1.9], [-19, 21, 1], [17, 25, 1], [-22, -6, 1], [21, -4, 1.05], [-13, -27, 1], [14, -29, 1], [-2, 44, 1], [1, -50, 1], [-27, 48, 0.95], [27, 50, 0.95], [-28, -52, 0.95], [28, -54, 0.95]];
  spots.forEach(([x, y, sc], i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(oGeo, oMat));
    for (const sx of [-1, 1]) { const h = new THREE.Mesh(hGeo, hMat); h.position.set(sx * 2.35, 1.45, 0); g.add(h); }
    g.scale.setScalar(sc); g.userData = { x, y, z: i === 0 ? 4 : -2 - (i % 3) * 3, i };
    group.add(g); mols.push(g);
  });
  // the + and - marks on the big one in the middle
  const signs = new Kit();
  for (const sx of [-1, 1]) { signs.add(PAL.yellow, bx(1.3, 0.36, 0.3, sx * 2.35, 1.45, 1.75), { emissive: 0.9 }, 'plus'); signs.add(PAL.yellow, bx(0.36, 1.3, 0.3, sx * 2.35, 1.45, 1.75), { emissive: 0.9 }, 'plus'); }
  signs.add(PAL.wave, bx(1.7, 0.42, 0.3, 0, -1.2, 2.7), { emissive: 0.9 }, 'minus');
  signs.build(mols[0]);
  // arrows that show which way the wave is pushing
  const arrows = [];
  const aMat = partMaterial(PAL.waveDeep, { emissive: 0.6 });
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group(), k = new Kit();
    k.add(PAL.waveDeep, bx(2.2, 11, 1, 0, -2, 0));
    k.add(PAL.waveDeep, new THREE.CylinderGeometry(0, 4.2, 6.5, 4).rotateY(Math.PI / 4).scale(1, 1, 0.25).translate(0, 6.5, 0));
    for (const b of k.bins.values()) for (const geo of b.list) g.add(new THREE.Mesh(geo, aMat));
    g.position.set(-33 + i * 22, 0, -20); group.add(g); arrows.push(g);
  }
  const wave = buildRibbon(240, PAL.wave, 1.5); group.add(wave.mesh);
  const cold = new THREE.Color(0x3a2026), warm = new THREE.Color(0x8a2c1c), cold2 = new THREE.Color(0x4a2a2c), warm2 = new THREE.Color(0xa8401f);

  /**
   * phase: how far through its swing the wave is (one full turn = 2 pi)
   * heat: 0..1, the molecules jostle harder and the background warms
   * t: seconds, for the jostling
   */
  function update({ phase = 0, heat = 0, t = 0, on = 1 }) {
    const field = Math.cos(phase) * on;
    for (const g of mols) {
      const { x, y, z, i } = g.userData;
      const dir = i % 2 ? -1 : 1, lag = 0.25 + hash(i, 3) * 0.5;
      g.rotation.z = on ? dir * Math.PI * (0.5 - 0.5 * Math.cos(phase - lag)) : (hash(i, 9) - 0.5) * 4;
      const j = heat * 2.6;
      g.position.set(x + j * Math.sin(t * (17 + i * 3.1) + i), y + j * Math.cos(t * (19 + i * 2.3) + i * 2), z);
    }
    for (const a of arrows) { a.visible = on > 0; a.scale.set(1, field >= 0 ? Math.max(0.12, field) : Math.min(-0.12, field), 1); a.position.y = 0; }
    aMat.uniforms.uColor.value.set(Math.abs(field) > 0.6 ? PAL.wave : PAL.waveDeep);
    wave.mesh.visible = on > 0;
    wave.draw((u) => { const x = -60 + u * 120; return [x, -74 + 9 * Math.cos(phase - (x / 120) * TAU * 1.5), -24]; });
    back.uniforms.uColor.value.copy(cold).lerp(warm, heat);
    blobMat.uniforms.uColor.value.copy(cold2).lerp(warm2, heat);
    oMat.uniforms.uHeat.value = heat * 0.35;
  }
  update({});
  return { group, mols, update };
}

export const MESH_PITCH = 6;
export function buildMeshSet() {
  const group = new THREE.Group(); group.position.set(...MESH_AT);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(132, 24, 1.2), meshMaterial(PAL.steelDark, MESH_PITCH)); plate.position.y = 12; group.add(plate);
  const k = new Kit();
  k.add(PAL.charcoal, blk(-68, 68, -3, 0, -2.5, 2.5));
  k.add(PAL.charcoal, blk(-68, 68, 24, 26.5, -2.5, 2.5));
  k.add(PAL.cavity, blk(-68, 68, -4, -3, -260, -2.5));        // inside the oven: its painted floor
  k.add(PAL.wood, blk(-68, 68, -4.5, -3.5, 2.5, 140));          // outside: the kitchen
  k.build(group);
  const wave = buildRibbon(360, PAL.wave, 2.4, 0.7); group.add(wave.mesh);
  // light is a wave too, but far, far shorter, so it slips straight through the holes
  const lk = new Kit();
  const rows = [[-6, 0], [-3, 1], [0, 0], [3, 1], [6, 0]];      // [hole across, hole up]
  for (const [m, n] of rows) lk.add(PAL.yellow, bx(0.9, 0.9, 250, (m + 0.5 - 0.5 * (((n % 2) + 2) % 2)) * MESH_PITCH, 12 + (n + 0.5) * MESH_PITCH, 5), { emissive: 0.7 }, 'light');
  lk.build(group);
  /**
   * time: seconds into the shot. One burst of wave arrives from inside (z < 0), meets the screen 0.9 s in,
   * and is thrown back the way it came. It is many holes wide, so it cannot get through.
   * Returns where the middle of the burst is, for the label.
   */
  function update({ time = 0 }) {
    const L = 46, HALF = L * 1.25, WALL = -4;            // one wavelength in this enlarged world; half the burst's length
    const zc = WALL - 107 + 119 * time;                  // the middle of the burst, as if the screen were not there
    const fold = (z) => (z > WALL ? 2 * WALL - z : z);   // ... and folded back at the screen
    wave.draw((u) => {
      const z = zc - HALF + u * 2 * HALF, env = Math.cos((Math.PI * (z - zc)) / (2 * HALF)) ** 2;
      return [26 * env * Math.sin((TAU * (z - zc)) / L) * (z > WALL ? -1 : 1), 12, fold(z)];
    });
    return [0, 12, fold(zc)];
  }
  update({});
  return { group, update };
}

/** Steam: pale puffs that rise and thin out. */
export function buildSteam(n = 44) {
  const s = buildSpecks(n, 0xf4f1e6, 0.8, { alpha: 0.6 });
  /** origin [x,y,z], spread, amount 0..1, t seconds */
  const update = (o, amount, t) => {
    s.mesh.visible = amount > 0.02;
    for (let i = 0; i < n; i++) {
      const u = fract(hash(i, 1) + t * (0.35 + 0.25 * hash(i, 2)));
      const on = hash(i, 4) < amount;
      s.set(i, o[0] + (hash(i, 5) - 0.5) * 13 + Math.sin(u * 6 + i) * 1.2, o[1] + u * 13, o[2] + (hash(i, 6) - 0.5) * 9, on ? (1 - u) * 1.5 + 0.3 : 0);
    }
    s.done();
  };
  update([0, 0, 0], 0, 0);
  return { mesh: s.mesh, update };
}
