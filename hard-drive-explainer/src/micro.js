// The two close-up worlds. They sit at the origin like the room, but the room is hidden while a
// close-up is on screen and the other way round. (They used to sit far away, but positions in the
// hundreds of thousands lost precision on the graphics card and the thin layers jittered.)
//   GAP_AT   the head flying over the disk, to scale: 1 unit = 1 nanometre.
//            The head floats about 3 nm up. A smoke particle, a dust speck and a hair
//            sit on the disk nearby at their real sizes.
//   BITS_AT  the magnetic layer seen from above: tracks of tiny magnets (bits) pointing
//            up or down, and the head's tip that writes and reads them. Not to scale with GAP_AT.
import * as THREE from 'three';
import { PAL, partMaterial } from './materials.js';
import { TAU, Kit, rng, bx, blk, cy, ball, barGeo, merge } from './geo.js';
import { FACTS_N as FACTS } from './timeline.js';

export const GAP_AT = [0, 0, 0];
export const BITS_AT = [0, 0, 0];

/** A rough rock: a ball with its corners pushed in and out. */
function rock(r, seed) {
  const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, rr = rng(seed), v = new THREE.Vector3();
  const bump = new Map();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const key = v.toArray().map((n) => Math.round(n)).join(',');
    if (!bump.has(key)) bump.set(key, 0.75 + rr() * 0.4);
    v.multiplyScalar(bump.get(key)); v.y *= 0.8;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function mergeArrow() {
  // an arrow 14 tall standing on its middle: a square shaft and a four-sided head
  return merge([new THREE.BoxGeometry(1.6, 9, 1.6).translate(0, -2.5, 0), new THREE.ConeGeometry(3.4, 5, 4).rotateY(Math.PI / 4).translate(0, 4.5, 0)]);
}

/** Break points from a to b: small steps near the head (x = -600, z = 0), growing further away.
 *  Huge single faces seen from a few units away drew unevenly frame to frame, so long things are cut up. */
function breaks(a, b, focus, step = 40, grow = 1.35) {
  const out = new Set([a, b]);
  for (const dir of [-1, 1]) { let x = focus, st = step; while ((dir < 0 ? x > a : x < b)) { out.add(Math.max(a, Math.min(b, x))); x += dir * st; st *= grow; } }
  return [...out].sort((p, q) => p - q);
}
/** A box from corners, cut into pieces along x and z. */
function slab(k, color, x0, x1, y0, y1, z0, z1, opts = null, name = null) {
  const xs = breaks(x0, x1, -600), zs = breaks(z0, z1, 0);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) k.add(color, blk(xs[i], xs[i + 1], y0, y1, zs[j], zs[j + 1]), opts, name);
}

export function buildMicro() {
  const group = new THREE.Group();

  // ================= world A: the gap, in nanometres =================
  const gap = new THREE.Group(); gap.position.set(...GAP_AT); group.add(gap);
  const A = {};
  {
    const k = new Kit();
    // the disk's layers, cut open at the front edge (z = 0): substrate, magnetic layer, carbon, lubricant
    const X0 = -120000, X1 = 60000, Z0 = -60000;
    // the layers are only a slice deep; behind them one solid block carries the top surface back.
    // (long thin stacked layers blinked through each other at a distance: the depth buffer is coarse)
    const ZL = -40;
    slab(k, PAL.substrate, X0, X1, -400, -22, ZL, 0);
    slab(k, PAL.magLayer, X0, X1, -22, -6, ZL, 0);
    slab(k, PAL.carbon, X0, X1, -6, -1.5, ZL, 0);
    slab(k, PAL.lube, X0, X1, -1.5, 0, ZL, 0);
    slab(k, PAL.lube, X0, X1, -400, 0, Z0, ZL, null, 'back');
    // the magnetic layer is made of grains: show their boundaries on the cut face (slightly in front, with a gap)
    for (let x = -1200; x < 1200; x += 9 + ((x * 7) % 5 + 5) % 5) k.add(0x4a3e66, blk(x, x + 1.2, -21, -7, 0.3, 0.6), null, 'grain');
    // the head (its slider): a huge block. Its underside flies FLY nm above the disk. Steps on its
    // underside are the shaped "air bearing" that makes it fly.
    const F = FACTS.flyNm;
    slab(k, PAL.slider, -600, 200000, F + 40, 300000, -40000, 0.4, null, 'slider');
    slab(k, PAL.slider, -600, 60000, F, F + 40, -30000, 0.4, null, 'rail');
    // the trailing edge (left, the disk moves from right to left under it): the write pole and the
    // read sensor are layers in its tip, drawn as coloured stripes on the end face
    k.add(0xd9b24a, blk(-640, -600, F, 2000, -400, 0.4), null, 'tip');
    k.add(PAL.north, blk(-646, -640, F + 2, 700, -60, 0.8), { emissive: 0.6 }, 'writer');
    k.add(PAL.wave, blk(-646, -640, 900, 1400, -60, 0.8), { emissive: 0.6 }, 'reader');
    // things that would never fit under it: a smoke particle, a dust speck, a hair (all real sizes)
    k.add(PAL.smoke, rock(FACTS.smokeNm / 2, 3).translate(-2200, FACTS.smokeNm * 0.36, -600), null, 'smoke');
    k.add(PAL.dust, rock(FACTS.dustNm / 2, 7).translate(-6500, FACTS.dustNm * 0.37, -2200), null, 'dust');
    const hr = FACTS.hairNm / 2;
    k.add(PAL.hair, cy(hr, hr, 260000, -210000, hr, -70000, 'x', 20), null, 'hair');
    A.M = k.build(gap);
  }
  // air streaming through the gap: short bright dashes that slide along
  const airN = 40;
  const air = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), partMaterial(PAL.air, { emissive: 0.8 }), airN);
  air.frustumCulled = false; gap.add(air);

  // ================= world B: the bits =================
  const bits = new THREE.Group(); bits.position.set(...BITS_AT); group.add(bits);
  const B = { tracks: 5, n: 22, len: 12, wid: 36, guard: 8, hgt: 10 };
  const nb = B.tracks * B.n;
  const top = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), partMaterial(0xffffff), nb);
  const bot = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), partMaterial(0xffffff), nb);
  const arrowGeo = mergeArrow();
  const arrow = new THREE.InstancedMesh(arrowGeo, partMaterial(PAL.white), nb);
  for (const m of [top, bot, arrow]) { m.frustumCulled = false; bits.add(m); }
  {
    const k = new Kit();
    const span = B.n * B.len, depth = B.tracks * (B.wid + B.guard);
    // (layers kept a few units thick: the depth buffer is coarse, and thin stacked layers blinked through each other)
    k.add(PAL.substrate, blk(-span, span, -40, -B.hgt / 2 - 4, -depth, depth));
    k.add(PAL.carbon, blk(-span, span, -B.hgt / 2 - 4, -B.hgt / 2, -depth, depth));
    // guard bands between the tracks
    for (let i = 0; i <= B.tracks; i++) { const z = (i - B.tracks / 2) * (B.wid + B.guard); k.add(PAL.magLayer, blk(-span, span, -B.hgt / 2, B.hgt / 2 - 1, z - B.guard / 2, z + B.guard / 2)); }
    k.build(bits);
  }
  // the head's tip over the middle track: a block with the write pole (red) and read sensor (cyan) at its tip
  const tip = new THREE.Group(); bits.add(tip);
  {
    const k = new Kit();
    k.add(PAL.slider, blk(-14, 14, 30, 60, -40, 40));
    k.add(0xd9b24a, blk(-14, 14, 22, 30, -22, 22));
    k.add(PAL.north, blk(-10, -4, 19, 22, -16, 16), { emissive: 0.7 }, 'writer');
    k.add(PAL.wave, blk(4, 10, 19, 22, -16, 16), { emissive: 0.7 }, 'reader');
    k.build(tip);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(), flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
  /** The pattern of bits: 1 = north up (red on top). */
  const pattern = (tr, i) => (Math.sin(tr * 12.9898 + i * 78.233) * 43758.5453 % 1 + 1) % 1 > 0.5 ? 1 : 0;

  /**
   * gap:  { air: phase }          bits: { slide: how far the disk has moved (in bits), write: 0..1 how far the head has rewritten
   *        the middle track, tipX }
   */
  function update(st) {
    gap.visible = !!st.gap; bits.visible = !!st.bits;
    if (st.gap) {
      const ph = st.gap.air ?? 0;
      for (let i = 0; i < airN; i++) {
        // slow, short streaks just in front of the cut edge, so they read clearly in the close-up
        const u = ((i * 0.618 + ph) % 1 + 1) % 1;
        const x = -380 - u * 320, y = 0.7 + (i % 3) * 0.8, z = 0.5;
        p.set(x, y, z); s.set(3 + (i % 3) * 1.5, 0.3, 0.3);
        air.setMatrixAt(i, m4.compose(p, q.identity(), s));
      }
      air.instanceMatrix.needsUpdate = true;
    }
    if (st.bits) {
      const { slide = 0, from = null, tipX = 0 } = st.bits;
      tip.position.set(tipX, 0, 0);
      let n = 0;
      for (let tr = 0; tr < B.tracks; tr++) for (let i = 0; i < B.n; i++, n++) {
        const z = (tr - (B.tracks - 1) / 2) * (B.wid + B.guard);
        let x = (i - B.n / 2 + 0.5) * B.len - ((slide % 1) * B.len);
        const idx = i + Math.floor(slide);
        let up = pattern(tr, idx);
        // the middle track: bits that have passed under the writer take the new pattern
        if (tr === (B.tracks - 1) >> 1 && from !== null && x < tipX && x > tipX - (slide - from) * B.len) up = pattern(tr + 7, idx) ^ (pattern(tr, idx) === pattern(tr + 7, idx) ? 1 : 0);      // every bit that passes under the writer gets flipped
        const gapX = 2.4;           // a clear dark gap between neighbours (a thin one shimmered as the track moved)
        // lower and upper halves of each little magnet
        p.set(x, -B.hgt / 4, z); s.set(B.len - gapX, B.hgt / 2, B.wid);
        bot.setMatrixAt(n, m4.compose(p, q.identity(), s)); bot.setColorAt(n, col.set(up ? PAL.south : PAL.north));
        p.set(x, B.hgt / 4, z);
        top.setMatrixAt(n, m4.compose(p, q.identity(), s)); top.setColorAt(n, col.set(up ? PAL.north : PAL.south));
        // a little arrow standing on it, pointing the way the magnet points
        p.set(x, B.hgt / 2 + 9, z); s.set(1, 1, 1);
        arrow.setMatrixAt(n, m4.compose(p, up ? q.identity() : flip, s));
      }
      for (const m of [top, bot, arrow]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
  }
  return { group, update, A, B };
}
