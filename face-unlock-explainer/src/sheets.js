// Model sheets: fixed states that show each model and each look on its own, before any
// timing exists.   node tools/render.js sheets   ->  out/sheets/*.png
import { W } from './timeline.js';
import { C, text, textW, plate } from './pixfont.js';
import { PHONE } from './phone.js';

const X = PHONE.parts, PY = PHONE.pill.y, F = PHONE.D / 2;
const up = { lift: 1 };

export const SHEETS = [
  { name: '01-bedroom', caption: 'THE BEDROOM AT NIGHT', cam: { pos: [1.6, 1.75, 3.3], look: [-0.2, 1.0, 0.0], fov: 46 }, me: up, glow: 1 },
  { name: '02-person', caption: 'PICKING UP THE PHONE', cam: { pos: [-0.75, 1.75, 2.3], look: [-0.36, 1.25, 0.6], fov: 40 }, me: up, glow: 1 },
  { name: '03-dots-burst', caption: 'THE DOTS (REALLY INVISIBLE)', cam: { pos: [-0.7, 1.68, 1.95], look: [-0.37, 1.3, 0.75], fov: 38 }, me: up, glow: 1, dots: { on: 1 }, laser: true },
  { name: '04-phone-front', caption: 'A MADE-UP PHONE: NO LOGO', cam: { frame: 'phone', pos: [55, 30, 210], look: [0, 4, 0], fov: 38 }, me: up, glow: 1 },
  { name: '05-top-edge', caption: 'THE TOP EDGE: FACE UNLOCK PARTS', cam: { frame: 'phone', pos: [0, PY - 30, F + 88], look: [0, PY - 4, F], fov: 40 }, me: up, glow: 0.6, night: 0.35 },
  { name: '06-top-edge-firing', caption: 'FLOOD LIGHT + DOTS FIRING', cam: { frame: 'phone', pos: [0, PY - 30, F + 88], look: [0, PY - 4, F], fov: 40 }, me: up, glow: 0.6, night: 0.35, flood: 1, laser: true },
  { name: '07-ir-view', caption: 'WHAT THE INFRARED CAMERA SEES', cam: { frame: 'phone', pos: [X.ir, PY, F + 1], look: [X.ir, PY + 20, 400], fov: 62 }, me: up, ir: 1, flood: 1, dots: { on: 1 } },
  { name: '08-dots-face', caption: 'DOTS BEND OVER THE NOSE', cam: { frame: 'head', pos: [0.55, 0.12, 0.95], look: [0.0, -0.02, 0.2], fov: 40 }, me: up, glow: 1, dots: { on: 1 }, night: 0.6 },
  { name: '09-depth-map', caption: 'THE 3D DEPTH MAP', cam: { frame: 'head', pos: [0.95, 0.22, 0.95], look: [0.03, -0.02, 0.08], fov: 40 }, me: up, glow: 1, dots: { on: 1, depth: 1 }, night: 0.6 },
  { name: '10-board', caption: 'INSIDE: THE BOARD AND MAIN CHIP', cam: { frame: 'phone', pos: [30, -40, 190], look: [0, 0, 0], fov: 46 }, me: up, xray: 1, glow: 0.4, night: 0.4 },
  { name: '11-chip-vault', caption: 'IN THE CHIP: A LOCKED VAULT', show: 'die', night: 0, cam: { frame: 'die', pos: [0.9, 2.1, 2.3], look: [0.2, 0, 0.1], fov: 40 } },
  { name: '12-vault-open', caption: 'MATCH: THE LOCK OPENS', show: 'die', night: 0, lock: 1, cam: { frame: 'die', pos: [1.05, 0.5, 1.75], look: [0.72, 0.1, 0.9], fov: 40 } },
  { name: '13-photo', caption: 'A PRINTED PHOTO: DOTS STAY IN ROWS', cam: { pos: [0.3, 1.55, 1.95], look: [-0.36, 1.35, 0.6], fov: 38 }, me: { ...up, photo: 1 }, glow: 1, dots: { on: 1 } },
  { name: '14-photo-flat', caption: 'ITS DEPTH MAP IS FLAT: LOCKED', cam: { pos: [0.3, 1.55, 1.95], look: [-0.36, 1.35, 0.6], fov: 38 }, me: { ...up, photo: 1 }, glow: 1, dots: { on: 1, depth: 1 }, screen: 'fail' },
  { name: '15-twin', caption: 'AN IDENTICAL TWIN', cam: { pos: [0.6, 1.6, 2.6], look: [0.05, 1.3, 0.3], fov: 42 }, me: up, twin: { x: 0.45, z: 0.3, sit: true, headTurn: -0.5 }, glow: 1, screen: 'open' },
  { name: '16-face-close', caption: 'THE FACE, CLOSE UP', cam: { frame: 'head', pos: [-0.35, 0.08, 0.75], look: [0.0, 0.0, 0.2], fov: 40 }, me: up, glow: 1, night: 0.6 },
  { name: '17-dots-only', caption: 'THE DOTS ALONE: YOU CAN READ THE FACE', cam: { frame: 'head', pos: [0.3, 0.05, 1.45], look: [0.0, -0.01, 0.2], fov: 40 }, me: up, glow: 0, ir: 1, flood: 0, dots: { on: 1, dark: 1 } },
];

export function drawSheetHud(ctx, sheet) {
  const s = textW(sheet.caption, 3) <= 900 ? 3 : 2, w = textW(sheet.caption, s) + 48;
  plate(ctx, Math.round((W - w) / 2), 1640, w, 8 * s + 40, C.ink, { border: 4, shadow: 8, stroke: C.yellow });
  text(ctx, sheet.caption, Math.round((W - w) / 2) + 24, 1660, s, C.white);
  text(ctx, 'MODEL SHEET', 40, 60, 2, '#6a7080');
}
