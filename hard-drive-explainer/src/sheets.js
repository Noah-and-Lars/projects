// Model sheets: fixed camera spots that show each model on its own, before any timing
// exists.   node tools/render.js sheets   ->  out/sheets/*.png
import { W } from './timeline.js';
import { C, text, textW, plate } from './pixfont.js';
import { GAP_AT, BITS_AT } from './micro.js';

const A = (x, y, z) => [GAP_AT[0] + x, GAP_AT[1] + y, GAP_AT[2] + z];
const B = (x, y, z) => [BITS_AT[0] + x, BITS_AT[1] + y, BITS_AT[2] + z];
const nm = { near: 0.5, far: 1e6 };

export const SHEETS = [
  { name: '01-opening', caption: 'THE OPENING SHOT: A DRIVE, OPENED UP', cam: { pos: [70, 250, 300], look: [-2, 8, 36], fov: 40 }, spin: 0.3, arm: 32 },
  { name: '02-desk', caption: 'THE DESK AND THE COMPUTER IT CAME FROM', cam: { pos: [-150, 640, 1500], look: [40, 160, -80], fov: 40 }, spin: 0.3, arm: 32 },
  { name: '03-tower', caption: 'INSIDE THE COMPUTER: AN EMPTY DRIVE BAY', cam: { pos: [120, 380, 520], look: [500, 200, -120], fov: 40 }, spin: 0.3, arm: 32 },
  { name: '04-drive-closed', caption: 'THE DRIVE, LID ON', cam: { pos: [110, 230, 240], look: [0, 12, 36], fov: 38 }, lid: 'on', arm: 52 },
  { name: '05-drive-open', caption: 'LID OFF: ALL THE PARTS', cam: { pos: [0, 300, 150], look: [0, 10, 38], fov: 40 }, spin: 0.9, arm: 30 },
  { name: '06-platters', caption: 'THREE PLATTERS ON THE SPINDLE MOTOR', cam: { pos: [95, 55, 175], look: [0, 12, 62], fov: 36 }, ghost: ['base'], spin: 0.5, arm: 52 },
  { name: '07-arm', caption: 'THE ARMS: ONE HEAD ON EACH SIDE OF A DISK', cam: { look: 'coil', rel: [70, 130, 95], fov: 34 }, spin: 0.5, arm: 30 },
  { name: '08-coil', caption: 'THE MOTOR THAT SWINGS THE ARM: COIL + MAGNETS', cam: { look: 'coil', rel: [12, 120, 30], fov: 34 }, ghost: ['magTop'], spin: 0.5, arm: 36 },
  { name: '09-head', caption: 'THE HEAD AT THE TIP OF THE ARM', cam: { look: 'head', rel: [-14, 16, 34], fov: 32 }, spin: 0.5, arm: 34 },
  { name: '10-ramp', caption: 'PARKED: THE HEADS REST ON A RAMP', cam: { look: 'ramp', rel: [-36, 40, 50], fov: 34 }, spin: 0.5, arm: 52 },
  { name: '11-board', caption: 'UNDERNEATH: THE CIRCUIT BOARD', cam: { pos: [110, 210, 230], look: [0, 30, 36], fov: 38 }, flip: true, lid: 'on' },
  { name: '12-gap', caption: 'THE HEAD FLIES 3 NANOMETRES UP', cam: { pos: A(-700, 3, 45), look: A(-590, 2, 0), fov: 30, ...nm }, gap: { air: 0.2 } },
  { name: '13-dust', caption: 'A SMOKE SPECK AND A DUST SPECK, TO SCALE', cam: { pos: A(-3300, 1300, 9500), look: A(-3900, 1100, -1000), fov: 40, ...nm }, gap: { air: 0.2 } },
  { name: '14-hair', caption: 'A HAIR, TO SCALE', cam: { pos: A(-50000, 60000, 260000), look: A(-60000, 40000, -20000), fov: 40, ...nm }, gap: { air: 0.2 } },
  { name: '15-bits', caption: 'THE DATA: TINY MAGNETS, UP OR DOWN', cam: { pos: B(-20, 120, 320), look: B(-10, 20, 0), fov: 40, near: 1, far: 5000 }, bits: { slide: 0, write: 0, tipX: -42 } },
];

export function drawSheetHud(ctx, sheet) {
  const s = textW(sheet.caption, 3) <= 960 ? 3 : 2, w = textW(sheet.caption, s) + 48;
  plate(ctx, Math.round((W - w) / 2), 1700, w, 8 * s + 40, C.ink, { border: 4, shadow: 8, stroke: C.yellow });
  text(ctx, sheet.caption, Math.round((W - w) / 2) + 24, 1720, s, C.white);
  text(ctx, 'MODEL SHEET', 40, 60, 2, '#6a7080');
}
