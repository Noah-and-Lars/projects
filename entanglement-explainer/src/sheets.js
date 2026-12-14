// Model sheets: fixed states that show each model on its own, before the timing is final.
//   sh tools/sheetcheck.sh   ->  out/sheets/*.png and contact sheets out/sheets/check-*.png
// A sheet with `title: t` is a frame of the video at time t, with the words on top.
import { hookState, GALAXY } from './shots.js';

const EARTH_SUN = [-0.9, 0.4, 0.15];
const FAR_LIGHT = [0.1, 0.75, -0.1];

export const SHEETS = [
  { name: '01-hook-first-frame', title: 0, ...hookState(0) },
  { name: '02-hook-0.7s', title: 0.7, ...hookState(0.7) },
  { name: '03-hook-1.5s', title: 1.5, ...hookState(1.5) },
  {
    name: '04-the-pair', caption: 'TWO PHOTONS (PARTICLES OF LIGHT), LINKED',
    cam: { pos: [0, 2, 34], look: [0, 0, 0], fov: 40 },
    galaxy: { ...GALAXY, fade: 0.6 },
    pA: { pos: [-4.5, -5, 0], scale: 1 }, pB: { pos: [4.5, 5, 0], scale: 1 },
    link: { a: [-4.5, -5, 0], b: [4.5, 5, 0], pulse: 1, gap: 1.2, size: 0.25, trim: 2.6 },
  },
  {
    name: '05-measured', caption: 'MEASURED: ONE VERTICAL, ONE HORIZONTAL',
    cam: { pos: [0, 0.6, 30], look: [0, 0, 0], fov: 40 },
    pA: { pos: [-3.2, -5, 0], pol: { angle: 0 } }, pB: { pos: [3.2, 5, 0], pol: { angle: 90 } },
    link: { a: [-3.2, -5, 0], b: [3.2, 5, 0], pulse: 1, gap: 1.2, size: 0.25, trim: 3 },
  },
  {
    name: '06-not-yet', caption: 'BEFORE MEASURING: NO SET DIRECTION YET',
    cam: { pos: [0, 0.6, 30], look: [0, 0, 0], fov: 40 },
    pA: { pos: [-3.2, -5, 0], pol: { angle: 35, blur: 1 } }, pB: { pos: [3.2, 5, 0], pol: { angle: 120, blur: 1 } },
    link: { a: [-3.2, -5, 0], b: [3.2, 5, 0], pulse: 1, gap: 1.2, size: 0.25, trim: 3 },
  },
  {
    name: '07-device', caption: 'THE MEASURING DEVICE: A POLARISING SPLITTER',
    cam: { pos: [6, 2.6, 13], look: [0, 0.4, 0], fov: 40 }, light: [-0.5, 0.55, 0.7],
    detA: { pos: [0, 0, 0], color: '#f4f1e6' }, pA: { pos: [0, 0, 0], scale: 0.45, pol: { angle: 40, blur: 1 } },
  },
  {
    name: '08-earth', caption: 'ON EARTH: MEASURED. VERTICAL!',
    cam: { pos: [3.4, 2.4, 15], look: [0, -1.2, 0], fov: 42 }, light: EARTH_SUN,
    detA: { pos: [0, 0, 0], rot: [0, -8, 0], result: 'V', lamp: true }, pA: { pos: [0, 0, 0], rot: [0, -8, 0], scale: 0.45, pol: { angle: 0 } },
    earth: { pos: [10, -70, -90], rot: [-40, 0, 15], scale: 58, spin: 2.1, sun: EARTH_SUN },
  },
  {
    name: '09-far-away', caption: 'LIGHT-YEARS AWAY: HORIZONTAL. INSTANTLY',
    cam: { pos: [-3.2, 1.6, 15], look: [0, 0.6, 0], fov: 42 }, light: FAR_LIGHT,
    detB: { pos: [0, 0, 0], rot: [0, 10, 0], result: 'H', lamp: true, color: '#ffc070' }, pB: { pos: [0, 0, 0], rot: [0, 10, 0], scale: 0.45, pol: { angle: 90 } },
    far: { pos: [16, -38, -70], scale: 26, spin: 0.5, sun: [0.15, 0.75, -0.65] },
    star: { pos: [30, 82, -330], scale: 8 },
  },
];
