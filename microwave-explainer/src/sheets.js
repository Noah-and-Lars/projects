// Model sheets: fixed camera spots that show each model on its own, before any timing
// exists.   node tools/render.js sheets   ->  out/sheets/*.png
import { W } from './timeline.js';
import { C, text, textW, plate } from './pixfont.js';
import { MICRO_AT, MESH_AT } from './micro.js';
import { WAVE_LEN } from './scene.js';

const M = (x, y, z) => [MICRO_AT[0] + x, MICRO_AT[1] + y, MICRO_AT[2] + z];
const S = (x, y, z) => [MESH_AT[0] + x, MESH_AT[1] + y, MESH_AT[2] + z];
const frozen = { on: 'plate', frost: 1 };
const INSIDE = ['case', 'panel', 'board', 'cavOut'];

export const SHEETS = [
  { name: '01-kitchen', caption: 'THE KITCHEN (OPENING SHOT)', cam: { pos: [36, 44, 190], look: [0, 17, 0], fov: 40 }, display: '12:00' },
  { name: '02-kitchen-wide', caption: 'THE WHOLE KITCHEN', cam: { pos: [30, 70, 350], look: [8, 12, 0], fov: 42 }, display: '12:00' },
  { name: '03-meal-goes-in', caption: 'A FROZEN MEAL GOES IN', cam: { pos: [52, 44, 128], look: [-2, 13, 8], fov: 40 }, door: 1, lamp: 1, display: '12:00',
    meal: { on: 'free', pos: [-6, 9.5, 27], ry: 0.12, frost: 1 }, arm: { pos: [-1, 10.2, 33.5], ry: -0.5, rx: -0.12 } },
  { name: '04-running', caption: 'DOOR SHUT, LIGHT ON, PLATE TURNING', cam: { pos: [-38, 32, 132], look: [0, 14, 4], fov: 36 }, lamp: 1, display: ' 2:00', spin: 0.6, meal: frozen },
  { name: '05-display', caption: 'CONTROL PANEL AND DISPLAY', cam: { pos: [40, 24, 78], look: [18, 15, 23], fov: 34 }, lamp: 1, display: ' 1:47', spin: 2, meal: frozen },
  { name: '06-see-through', caption: 'SEE-THROUGH CASE: ALL THE PARTS', cam: { pos: [60, 62, 132], look: [-1, 12, 0], fov: 36 }, lamp: 1, display: ' 1:47', ghost: INSIDE, spin: 0.4, meal: frozen },
  { name: '07-magnetron', caption: 'MAGNETRON: IT MAKES THE WAVES', cam: { pos: [54, 36, 36], look: [17, 19.5, -3], fov: 32 }, lamp: 1, ghost: INSIDE, meal: frozen },
  { name: '08-transformer', caption: 'TRANSFORMER, CAPACITOR, FAN', cam: { pos: [78, 34, 30], look: [18, 9, -2], fov: 34 }, lamp: 1, ghost: INSIDE, meal: frozen },
  { name: '09-tunnel', caption: 'THE METAL TUNNEL INTO THE BOX', cam: { pos: [44, 70, 62], look: [3, 22, -2], fov: 36 }, lamp: 1, ghost: ['case', 'panel', 'board'], meal: frozen, spin: 1 },
  { name: '10-waves-bounce', caption: 'WAVES BOUNCE OFF THE METAL WALLS', cam: { pos: [14, 34, 112], look: [-1, 15, 0], fov: 36 }, lamp: 1, ghost: [...INSIDE, 'door'], meal: frozen, spin: 1,
    guideSee: 1, wave: { from: 0, to: WAVE_LEN, phase: 0.1 } },
  { name: '11-door-screen', caption: 'THE DOOR: A METAL SCREEN FULL OF HOLES', cam: { pos: [-44, 24, 84], look: [-6, 14, 20], fov: 34 }, lamp: 1, display: ' 1:12', spin: 3.3, meal: { on: 'plate', frost: 0.4 } },
  { name: '12-screen-close-up', caption: 'CLOSE-UP: WAVE TOO BIG, LIGHT FITS', cam: { pos: S(44, 128, 112), look: S(0, 2, -26), fov: 40 }, mesh: { time: 0.62 } },
  { name: '13-turntable', caption: 'TURNTABLE: PLATE, ROLLER RING, MOTOR', cam: { pos: [22, 40, 70], look: [-7, 7, 2], fov: 34 }, door: 1, lamp: 1, plateLift: 9, ghost: [...INSIDE, 'cavFloor'] },
  { name: '14-meal-frozen', caption: 'THE MEAL: FROZEN', cam: { pos: [16, 34, 62], look: [-7, 8, 2], fov: 30 }, door: 1, lamp: 1, meal: frozen },
  { name: '15-meal-hot', caption: 'THE MEAL: HOT', cam: { pos: [16, 34, 62], look: [-7, 8, 2], fov: 30 }, door: 1, lamp: 1, meal: { on: 'plate', frost: 0, heat: 0.22, steam: 1 }, t: 1.3 },
  { name: '16-hot-cold-spots', caption: 'HOT SPOTS AND COLD SPOTS', cam: { pos: [2, 74, 78], look: [-6, 8, 2], fov: 34 }, lamp: 1, ghost: [...INSIDE, 'door'], spots: 1,
    meal: { on: 'plate', frost: [0, 1, 0, 1, 0, 1, 1, 1], heat: [0.7, 0, 0.7, 0, 0.7, 0, 0, 0] } },
  { name: '17-water-molecules', caption: 'INSIDE THE FOOD: WATER MOLECULES', cam: { pos: M(0, 0, 150), look: M(0, 0, 0), fov: 40 }, micro: { phase: 0.5, heat: 0.15 } },
  { name: '18-molecules-hot', caption: 'FLIPPING, BUMPING, HEATING UP', cam: { pos: M(0, 0, 150), look: M(0, 0, 0), fov: 40 }, micro: { phase: 2.4, heat: 1 }, t: 0.7 },
];

export function drawSheetHud(ctx, sheet) {
  const s = textW(sheet.caption, 3) <= 960 ? 3 : 2, w = textW(sheet.caption, s) + 48;
  plate(ctx, Math.round((W - w) / 2), 1700, w, 8 * s + 40, C.ink, { border: 4, shadow: 8, stroke: C.yellow });
  text(ctx, sheet.caption, Math.round((W - w) / 2) + 24, 1720, s, C.white);
  text(ctx, 'MODEL SHEET', 40, 60, 2, '#6a7080');
}
