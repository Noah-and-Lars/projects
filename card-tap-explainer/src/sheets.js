// Model sheets: fixed states that show each model on its own, before any timing exists.
//   sh tools/sheetcheck.sh   ->  out/sheets/*.png and contact sheets out/sheets/check-*.png
import { W } from './timeline.js';
import { C, text, textW, plate } from './pixfont.js';
import { tapState } from './shots.js';
import { codePanel } from './hud.js';
import { ROUTE_AT } from './route.js';

const SCREEN = [-200, 1106, -187];                      // the middle of the reader's screen (world, mm)
const R = (x, y, z) => [ROUTE_AT[0] + x, ROUTE_AT[1] + y, ROUTE_AT[2] + z];
const town = { fov: 40, near: 60, far: 40000 };
const FRONT = [Math.PI / 2, 0, 0], BACK = [Math.PI / 2, Math.PI, 0];
const CARDAT = [-1300, 1300, 1400];

export const SHEETS = [
  { name: '00-opening', caption: 'THE OPENING: TAP, BEEP, APPROVED', title: 1.2, ...tapState(1.2) },
  { name: '01-cafe', caption: 'THE CAFE: COUNTER, READER, CUSTOMER, BARISTA', cam: { pos: [-2100, 1900, 2600], look: [0, 1150, -900], fov: 44 }, hold: true, card: { h: 30, wob: [0, 0.12, 0.05] }, screen: { mode: 'pay' } },
  { name: '02-people', caption: 'THE CUSTOMER AND THE BARISTA', cam: { pos: [1850, 1300, 7600], look: [1850, 900, 1200], fov: 30 }, customer: { x: 1450, z: 1200, ry: 0.35 }, barista: { x: 2250, z: 1200, ry: -0.35 }, card: { hidden: true }, screen: { mode: 'pay' } },
  { name: '03-reader', caption: 'THE CARD READER (MADE UP, NO BRAND)', cam: { pos: [-400, 1330, 120], look: [-200, 1085, -185], fov: 34, near: 5 }, screen: { mode: 'pay', t: 0.9 }, lit: 1 },
  { name: '04-screen', caption: 'ITS SCREEN AND THE FOUR GREEN LIGHTS', cam: { pos: [-200, 1270, 50], look: [-200, 1102, -195], fov: 26, near: 5 }, screen: { mode: 'ok', t: 1 }, lit: 4 },
  { name: '05-card-front', caption: 'THE CARD: FRONT', cam: { pos: [CARDAT[0], CARDAT[1], CARDAT[2] + 300], look: CARDAT, fov: 34, near: 5 }, card: { pos: CARDAT, rot: FRONT } },
  { name: '06-card-back', caption: 'THE CARD: BACK', cam: { pos: [CARDAT[0], CARDAT[1], CARDAT[2] + 300], look: CARDAT, fov: 34, near: 5 }, card: { pos: CARDAT, rot: BACK } },
  { name: '07-card-xray', caption: 'SEE-THROUGH: THE COIL AND THE CHIP', cam: { pos: [CARDAT[0], CARDAT[1], CARDAT[2] + 300], look: CARDAT, fov: 34, near: 5 }, card: { pos: CARDAT, rot: FRONT, see: 1 } },
  { name: '08-chip', caption: 'THE CHIP, JOINED TO THE COIL', cam: { pos: [CARDAT[0] - 20, CARDAT[1] - 6, CARDAT[2] + 62], look: [CARDAT[0] - 26, CARDAT[1] + 2, CARDAT[2]], fov: 34, near: 2 }, card: { pos: CARDAT, rot: FRONT, see: 1 } },
  { name: '09-field', caption: 'THE READER\'S INVISIBLE MAGNETIC FIELD', cam: { pos: [-520, 1220, -40], look: [-200, 1120, -185], fov: 34, near: 5 }, field: 1, screen: { mode: 'pay', t: 0.5 } },
  { name: '10-powered', caption: 'CARD IN THE FIELD: THE COIL POWERS THE CHIP', cam: { pos: [-480, 1310, 110], look: [-200, 1110, -185], fov: 32, near: 5 }, hold: true, card: { h: 18, wob: [0, 0.12, 0.05], see: 1, power: 1 }, field: 1, screen: { mode: 'read', t: 0.2 }, lit: 2 },
  { name: '11-too-far', caption: 'TOO FAR AWAY: NOT ENOUGH POWER', cam: { pos: [-600, 1260, 60], look: [-200, 1150, -185], fov: 34, near: 5 }, hold: true, card: { h: 75, wob: [0, 0.12, 0.05], see: 1, power: 0 }, field: 1, screen: { mode: 'pay', t: 0.5 } },
  { name: '12-code', caption: 'THE CHIP SENDS A ONE-TIME CODE', codeHud: true, cam: { pos: [-480, 1320, 60], look: [-200, 1120, -185], fov: 30, near: 5 }, hold: true, card: { h: 10, wob: [0, 0.12, 0.05], see: 1, power: 1 }, code: 1, field: 0.4, screen: { mode: 'read', t: 0.3 }, lit: 3 },
  { name: '13-route', caption: 'SHOP > PAYMENT NETWORK > YOUR BANK', cam: { pos: R(1800, 5600, 6400), look: R(0, 0, -100), ...town }, route: { u: 0.62 } },
  { name: '14-route-back', caption: 'AND BACK: APPROVED', cam: { pos: R(1800, 5600, 6400), look: R(0, 0, -100), ...town }, route: { u: 0.25, back: true } },
];

export function drawSheetHud(ctx, sheet) {
  const s = textW(sheet.caption, 3) <= 900 ? 3 : 2, w = textW(sheet.caption, s) + 48;
  plate(ctx, Math.round((W - w) / 2), 1700, w, 8 * s + 40, C.ink, { border: 4, shadow: 8, stroke: C.yellow });
  text(ctx, sheet.caption, Math.round((W - w) / 2) + 24, 1720, s, C.white);
  text(ctx, 'MODEL SHEET', 40, 60, 2, '#6a7080');
  if (sheet.codeHud) codePanel(ctx, 3);
}
