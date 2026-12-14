// The Golden Record up close (built 10x real size so the camera can get near: the real one is
// 30 cm across, a gold-plated copper disc). It sits in a mount under a cover. The cover is engraved
// with instructions for playing it: the record and its stylus seen from the side and from above,
// how fast to play it, a map of 14 pulsars showing where the Sun is, and a hydrogen atom as a key
// to the units. Open = the cover swings away on a hinge and shows the grooves.
import * as THREE from 'three';
import { PAL, partMaterial, texMaterial } from './materials.js';
import { Kit, cy, bx, blk, TAU } from './geo.js';

export const REC_SCALE = 10;
const S = 128;

// drawn at 4x detail (512 px) so the circles stay smooth when the record fills the screen;
// the pixel look then comes from the 270x480 render like everything else
const K = 4;
function canvas() { const c = document.createElement('canvas'); c.width = S * K; c.height = S * K; c.getContext('2d').scale(K, K); return c; }

/** the cover's engravings, dark lines cut into gold */
function coverArt() {
  const c = canvas(), g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#d8ae4a'; g.beginPath(); g.arc(64, 64, 63.5, 0, TAU); g.fill();
  g.fillStyle = '#c49a3c'; for (let r = 63; r > 59; r -= 2) { g.beginPath(); g.arc(64, 64, r, 0, TAU); g.lineWidth = 1; g.strokeStyle = '#b48a32'; g.stroke(); }
  const ink = '#5c4314';
  g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 1;
  const px = (x, y, w = 1, h = 1) => g.fillRect(Math.round(x), Math.round(y), w, h);
  // top left: the record seen from above with the stylus resting on it
  g.beginPath(); g.arc(36, 38, 16, 0, TAU); g.stroke(); g.beginPath(); g.arc(36, 38, 3, 0, TAU); g.stroke();
  g.beginPath(); g.moveTo(52, 24); g.lineTo(40, 48); g.stroke(); px(38, 47, 3, 3);
  for (let i = 0; i < 9; i++) px(24 + (i % 3) * 4 + (i > 5 ? 2 : 0), 59 + Math.floor(i / 3) * 0, i % 2 ? 2 : 1, 1);
  // top right: the record and stylus seen from the side, with binary tick marks
  px(74, 30, 34, 2); px(84, 25, 1, 5); px(84, 24, 16, 1); px(99, 24, 1, 6);
  for (let i = 0; i < 12; i++) px(74 + i * 3, 37, 1, i % 3 === 0 ? 4 : 2);
  // a wave form: how the pictures are coded
  for (let i = 0; i < 30; i++) px(76 + i, 46 + Math.round(Math.sin(i * 0.7) * 3), 1, 1);
  for (let i = 0; i < 4; i++) px(78 + i * 7, 54, 4, 4 - (i % 2) * 2);
  // bottom left: the pulsar map, lines of different length from the Sun
  const sx = 36, sy = 90;
  const lines = [[0.1, 25], [0.55, 18], [0.9, 22], [1.3, 12], [1.8, 26], [2.2, 16], [2.6, 20], [3.0, 10], [3.5, 24], [3.9, 14], [4.4, 21], [4.9, 17], [5.4, 27], [5.9, 13]];
  for (const [a, l] of lines) { g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); g.stroke(); px(sx + Math.cos(a) * l - 1, sy + Math.sin(a) * l, 2, 1); }
  px(sx, sy - 28, 1, 56); px(sx - 28, sy, 56, 1);
  // bottom right: the hydrogen atom, two small circles joined by a line
  g.beginPath(); g.arc(84, 92, 5, 0, TAU); g.stroke(); g.beginPath(); g.arc(102, 92, 5, 0, TAU); g.stroke();
  px(89, 92, 8, 1); px(83, 91, 3, 3); px(101, 91, 3, 3);
  // the centre hole
  g.fillStyle = '#3a2a0c'; g.beginPath(); g.arc(64, 64, 2.5, 0, TAU); g.fill();
  return c;
}
/** the record itself: grooves round a centre label */
function discArt() {
  const c = canvas(), g = c.getContext('2d');
  g.fillStyle = '#d4aa48'; g.beginPath(); g.arc(64, 64, 64, 0, TAU); g.fill();
  // fine grooves: thin rings, a little darker and lighter in turn
  g.lineWidth = 0.18;
  for (let r = 63.4; r > 25; r -= 0.45) { g.strokeStyle = (Math.round(r / 0.45) % 2) ? '#c39a3c' : '#e3bb58'; g.beginPath(); g.arc(64, 64, r, 0, TAU); g.stroke(); }
  g.lineWidth = 0.5; g.strokeStyle = '#f0cc6a'; g.beginPath(); g.arc(64, 64, 63.6, 0, TAU); g.stroke();
  // the gaps between the tracks: greetings, sounds, music...
  g.lineWidth = 0.9; g.strokeStyle = '#a98230';
  for (const r of [54, 47, 40, 33]) { g.beginPath(); g.arc(64, 64, r, 0, TAU); g.stroke(); }
  // the centre label: a plain darker disc with a ring and two short lines of lettering
  g.fillStyle = '#b8902f'; g.beginPath(); g.arc(64, 64, 24, 0, TAU); g.fill();
  g.lineWidth = 0.8; g.strokeStyle = '#8a6a22'; g.beginPath(); g.arc(64, 64, 22, 0, TAU); g.stroke();
  g.fillStyle = '#7a5a1c'; g.fillRect(52, 50, 24, 2); g.fillRect(55, 54, 18, 1.5); g.fillRect(53, 74, 22, 1.5); g.fillRect(56, 77.5, 16, 1.5);
  g.fillStyle = '#2a1e08'; g.beginPath(); g.arc(64, 64, 3.2, 0, TAU); g.fill();
  // a soft streak of reflected light
  const gr = g.createLinearGradient(64, 64, 100, 10);
  gr.addColorStop(0, 'rgba(255,244,200,0)'); gr.addColorStop(0.5, 'rgba(255,244,200,0.75)'); gr.addColorStop(1, 'rgba(255,244,200,0)');
  g.strokeStyle = gr; g.lineWidth = 2.2; g.beginPath(); g.moveTo(80, 39); g.lineTo(98, 11); g.stroke();
  return c;
}
export function buildRecord() {
  const s = REC_SCALE, group = new THREE.Group();
  const k = new Kit();
  // the mount: a ring-shaped aluminium frame bolted to the bus, with six bolts
  k.add(PAL.boomDark, cy(0.19 * s, 0.19 * s, 0.03 * s, 0, 0.015 * s, 0, 'y', 32));
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6; k.add(PAL.boom, cy(0.012 * s, 0.012 * s, 0.02 * s, Math.cos(a) * 0.175 * s, 0.04 * s, Math.sin(a) * 0.175 * s, 'y', 6)); }
  k.add(PAL.recordDark, cy(0.158 * s, 0.158 * s, 0.012 * s, 0, 0.036 * s, 0, 'y', 32));
  // the stylus cartridge, clipped beside the record
  k.add(PAL.instrDark, blk(0.17 * s, 0.24 * s, 0.03 * s, 0.07 * s, -0.04 * s, 0.04 * s));
  k.add(PAL.boom, blk(0.13 * s, 0.2 * s, 0.07 * s, 0.08 * s, -0.008 * s, 0.008 * s));
  k.build(group);
  // the record itself, its top painted with grooves
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.152 * s, 48).rotateX(-Math.PI / 2), texMaterial(discArt(), { smooth: true }));
  disc.position.y = 0.043 * s; group.add(disc);
  // the cover on a hinge at its back edge (z = -0.16 * s)
  const hinge = new THREE.Group(); hinge.position.set(0, 0.05 * s, -0.162 * s); group.add(hinge);
  const coverBody = new THREE.Mesh(new THREE.CylinderGeometry(0.162 * s, 0.162 * s, 0.012 * s, 48), partMaterial(PAL.recordDark));
  coverBody.position.set(0, 0.006 * s, 0.162 * s); hinge.add(coverBody);
  const coverTop = new THREE.Mesh(new THREE.CircleGeometry(0.16 * s, 48).rotateX(-Math.PI / 2), texMaterial(coverArt(), { smooth: true }));
  coverTop.position.set(0, 0.0125 * s, 0.162 * s); hinge.add(coverTop);
  return {
    group,
    /** open: 0 = cover on, 1 = cover swung right back */
    set({ open = 0 } = {}) { hinge.rotation.x = -open * 2.2; },
  };
}
