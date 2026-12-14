// The bank card: a made-up card (no real bank, no card network), 85.6 x 54 x 0.76 mm like every
// bank card. Its own frame: x along the long side, z along the short side, the printed front faces +y.
// Inside (shown when the card is see-through): the antenna, a coil of fine wire looped round the
// inside of the edge, and the chip module under the gold contacts, joined to the coil's two ends.
import * as THREE from 'three';
import { PAL, printMaterial, partMaterial } from './materials.js';
import { Kit, blk, bx, cy } from './geo.js';
import { glyphs } from './pixfont.js';

export const CARD = { W: 85.6, H: 54, T: 0.76, PX: 6 };          // PX: picture pixels per mm
// where the chip's gold contacts sit (card frame, mm): left of centre, a little above the middle
export const CHIP = { x: -85.6 / 2 + 16, z: -3, w: 11.5, h: 9 };
const TURNS = 4, INSET = 3.2, PITCH = 1.3, WIRE = 0.55;

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; }
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
function word(g, str, x, y, s, col) { g.drawImage(glyphs(str, col), Math.round(x), Math.round(y), str.length * 8 * s, 8 * s); }

/** the front: blue with a lighter wave, a made-up emblem, the chip's contacts, the wave sign, the number */
function drawFront() {
  const P = CARD.PX, [c, g] = canvas(Math.round(CARD.W * P), Math.round(CARD.H * P));
  const W = c.width, H = c.height;
  g.fillStyle = hex(PAL.card); g.fillRect(0, 0, W, H);
  // a soft lighter wave across the card, in steps (pixel style)
  for (let x = 0; x < W; x += 3) {
    const y0 = H * 0.62 + Math.sin(x / W * 4.2 + 0.4) * H * 0.12, y1 = y0 + H * 0.16 + Math.sin(x / W * 3) * H * 0.05;
    g.fillStyle = '#3f86e8'; g.fillRect(x, Math.round(y0 / 3) * 3, 3, H);
    g.fillStyle = '#2459b8'; g.fillRect(x, Math.round(y1 / 3) * 3, 3, H);
  }
  g.fillStyle = hex(PAL.cardDeep); g.fillRect(0, H - 4, W, 4);
  // emblem: a little white square with a cut corner and a dot, then two short lines (no name)
  g.fillStyle = '#f4f1e6'; g.fillRect(6 * P, 5 * P, 7 * P, 7 * P);
  g.fillStyle = hex(PAL.card); g.fillRect(9 * P, 5 * P, 4 * P, 3 * P); g.fillRect(8 * P, 9 * P, 2 * P, 2 * P);
  g.fillStyle = '#f4f1e6'; g.fillRect(15 * P, 6 * P, 16 * P, 2 * P); g.fillRect(15 * P, 9.5 * P, 10 * P, 1.4 * P);
  word(g, 'DEBIT', W - 6 * P - 5 * 8 * 2, 5.4 * P, 2, '#f4f1e6');
  // the chip's gold contacts (printed here; the real module sits under them)
  const cx = (CHIP.x + CARD.W / 2) * P, cz = (CHIP.z + CARD.H / 2) * P, cw = CHIP.w * P, ch = CHIP.h * P;
  g.fillStyle = hex(PAL.goldDark); g.fillRect(cx - cw / 2 - 2, cz - ch / 2 - 2, cw + 4, ch + 4);
  g.fillStyle = hex(PAL.gold); g.fillRect(cx - cw / 2, cz - ch / 2, cw, ch);
  g.fillStyle = hex(PAL.goldDark);
  g.fillRect(cx - cw / 2, cz - 1, cw, 2);                                 // the contact pads: lines between them
  g.fillRect(cx - cw * 0.17, cz - ch / 2, 2, ch); g.fillRect(cx + cw * 0.17, cz - ch / 2, 2, ch);
  g.fillRect(cx - cw / 2, cz - ch * 0.28, cw * 0.33, 2); g.fillRect(cx - cw / 2, cz + ch * 0.26, cw * 0.33, 2);
  g.fillRect(cx + cw * 0.17, cz - ch * 0.28, cw * 0.33, 2); g.fillRect(cx + cw * 0.17, cz + ch * 0.26, cw * 0.33, 2);
  g.fillStyle = '#f6d98a'; g.fillRect(cx - cw / 2 + 3, cz - ch / 2 + 3, cw * 0.25, 3);
  // the wave sign beside the chip (three arcs: "tap here")
  g.strokeStyle = '#f4f1e6'; g.lineWidth = 0.8 * P;
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(cx + cw / 2 + 2.5 * P, cz, (1.8 + i * 1.6) * P, -0.75, 0.75); g.stroke(); }
  // number, expiry, name: pixel font, obviously not a real number
  word(g, '1234 5678 9012 3456', 6 * P, 34.5 * P, 2, '#f4f1e6');
  word(g, 'VALID', 32 * P, 41.6 * P, 1, '#bcd4f6'); word(g, 'THRU', 32 * P, 43.4 * P, 1, '#bcd4f6');
  word(g, '12/30', 38 * P, 42 * P, 2, '#f4f1e6');
  word(g, 'A CUSTOMER', 6 * P, 47.5 * P, 2, '#f4f1e6');
  return c;
}

/** the back: a black magnetic stripe, a white signature strip with the 3-digit code, small print */
function drawBack() {
  const P = CARD.PX, [c, g] = canvas(Math.round(CARD.W * P), Math.round(CARD.H * P));
  const W = c.width, H = c.height;
  g.fillStyle = hex(PAL.cardDeep); g.fillRect(0, 0, W, H);
  g.fillStyle = '#16181e'; g.fillRect(0, 5 * P, W, 10 * P);
  g.fillStyle = '#f1ece0'; g.fillRect(6 * P, 19 * P, 52 * P, 8 * P);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#e2d9c6' : '#f1ece0'; g.fillRect(6 * P, (19 + i) * P, 52 * P, P); }
  g.fillStyle = '#ffffff'; g.fillRect(60 * P, 19 * P, 14 * P, 8 * P);
  word(g, '123', 62 * P, 21 * P, 2, '#12151f');
  for (let i = 0; i < 5; i++) { g.fillStyle = '#7f9ad0'; g.fillRect(6 * P, (31 + i * 3) * P, (66 - (i * 11) % 30) * P, 1.2 * P); }
  word(g, 'CUSTOMER SERVICE 0000 000 000', 6 * P, 47 * P, 1, '#bcd4f6');
  return c;
}

export function buildCard() {
  const group = new THREE.Group(); group.rotation.order = 'YXZ';
  // the card's body: one box, both faces printed by the shader (no stickers on top of it to flicker)
  const bodyMat = printMaterial(PAL.white, { front: drawFront(), back: drawBack(), size: [CARD.W, CARD.H], axis: 'y' });
  const body = new THREE.Mesh(new THREE.BoxGeometry(CARD.W, CARD.T, CARD.H), bodyMat);
  group.add(body);

  // ---- inside: the antenna coil and the chip module (only drawn while the card is see-through) ----
  const inside = new THREE.Group(); group.add(inside);
  const k = new Kit(), y = 0, hw = WIRE / 2, th = 0.22;
  const x0 = -CARD.W / 2 + INSET, x1 = CARD.W / 2 - INSET, z0 = -CARD.H / 2 + INSET, z1 = CARD.H / 2 - INSET;
  const seg = (ax, az, bx2, bz, yy = y) => k.add(PAL.copper, blk(Math.min(ax, bx2) - hw, Math.max(ax, bx2) + hw, yy - th, yy + th, Math.min(az, bz) - hw, Math.max(az, bz) + hw), { emissive: 0.0 }, 'coil');
  // TURNS loops, each one step further in; the loops are joined at the left so the wire is one spiral
  const pts = [];
  for (let i = 0; i < TURNS; i++) {
    const o = i * PITCH, on = (i + 1) * PITCH;
    pts.push([x0 + o, z0 + 12 + o], [x0 + o, z0 + o], [x1 - o, z0 + o], [x1 - o, z1 - o], [x0 + o, z1 - o], [x0 + o, z0 + 12 + on]);
    if (i < TURNS - 1) pts.push([x0 + on, z0 + 12 + on]);
  }
  for (let i = 0; i < pts.length - 1; i++) seg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
  const inner = pts[pts.length - 1], outer = pts[0];
  // the chip module: a gold contact plate seen from inside, a black resin blob with the chip, two pads
  const mx = CHIP.x, mz = CHIP.z;
  k.add(0x34363e, blk(mx - 4.4, mx + 4.4, -0.3, 0.3, mz - 4, mz + 4));                                    // the module's carrier
  k.add(PAL.die, blk(mx - 2.6, mx + 2.6, -0.32, 0.36, mz - 2.6, mz + 2.6), { emissive: 0 }, 'die');
  k.add(PAL.gold, blk(mx - 6, mx - 4.4, -0.2, 0.2, mz - 2, mz + 2), null, 'padL'); k.add(PAL.gold, blk(mx + 4.4, mx + 6, -0.2, 0.2, mz - 2, mz + 2), null, 'padR');
  // leads from the coil's two ends to the pads
  // the outer end crosses over the other turns on a little bridge (real coils do the same)
  seg(outer[0], outer[1], mx - 4.5, outer[1], 0.12); seg(mx - 4.5, outer[1], mx - 4.5, mz - 2, 0.0);
  seg(inner[0], inner[1], inner[0] + 2, inner[1]); seg(inner[0] + 2, inner[1], inner[0] + 2, mz + 6); seg(inner[0] + 2, mz + 6, mx + 6.5, mz + 6); seg(mx + 6.5, mz + 6, mx + 6.5, mz); seg(mx + 6.5, mz, mx + 4.5, mz);
  const M = k.build(inside);
  // current running round the coil: bright dots that travel along the wire
  const path = pts.map((p) => new THREE.Vector3(p[0], y, p[1]));
  let total = 0; const lens = [0];
  for (let i = 1; i < path.length; i++) { total += path[i].distanceTo(path[i - 1]); lens.push(total); }
  const N = 70;
  const dots = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.6, 1.1), partMaterial(0xfff4a0, { emissive: 1 }), N);
  dots.frustumCulled = false; inside.add(dots);
  const at = (s) => { s = ((s % total) + total) % total; let i = 1; while (lens[i] < s) i++; const u = (s - lens[i - 1]) / (lens[i] - lens[i - 1]); return path[i - 1].clone().lerp(path[i], u); };
  const m4 = new THREE.Matrix4();
  inside.visible = false;

  /** see: show the insides. power 0..1: how strongly the coil is picking up the field (lights the wire and the chip). */
  function setInside(see, power = 0, time = 0) {
    inside.visible = see;
    if (!see) return;
    M.coil.uniforms.uEmissive.value = power > 0.05 ? 0.25 + 0.6 * power : 0;
    M.coil.uniforms.uColor.value.set(power > 0.05 ? new THREE.Color(PAL.copper).lerp(new THREE.Color(0xffd36a), power) : PAL.copper);
    M.die.uniforms.uEmissive.value = power > 0.5 ? 0.9 : 0;
    M.die.uniforms.uColor.value.set(power > 0.5 ? 0x7ff0a0 : PAL.die);
    dots.visible = power > 0.05;
    if (dots.visible) {
      const n = Math.round(N * Math.min(1, power * 1.5));
      dots.count = n;
      for (let i = 0; i < n; i++) dots.setMatrixAt(i, m4.makeTranslation(at(i / N * total + time * 90)));
      dots.instanceMatrix.needsUpdate = true;
    }
  }
  return { group, body, inside, setInside, M, chipAt: new THREE.Vector3(mx, 0.3, mz) };
}
