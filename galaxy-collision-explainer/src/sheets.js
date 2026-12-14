// Model sheets: fixed states that show each model on its own, before any timing exists.
//   sh tools/sheetcheck.sh   ->  out/sheets/*.png and contact sheets out/sheets/check-*.png
import { W } from './timeline.js';
import { C, text, textW, plate } from './pixfont.js';
import { skyState, EYE } from './shots.js';

const space = (o) => ({ sky: { band: 0.6, starFade: 0.55 }, tol: 5, ...o });
const crash = (t, cam, o = {}) => space({ exposure: 1.0, dust: 1.0, cam, gal: { mode: 'crash', t, gain: 0.28, haze: 7, hazeGain: 0.03, dustRatio: 0.6, ...o.gal } });

export const SHEETS = [
  { name: '01-milky-way', caption: 'THE MILKY WAY (BARRED SPIRAL)', ...space({ gal: { mode: 'calm', A: { rot: [-62, 0, 0] }, gain: 0.32, haze: 7, hazeGain: 0.04, dustRatio: 1.1 }, exposure: 1.0, dust: 1.2, cam: { pos: [0, 0, 52], look: [0, 0, 0], fov: 40, roll: 90 } }) },
  { name: '02-andromeda', caption: 'ANDROMEDA (BIGGER, SEEN TILTED)', ...space({ gal: { mode: 'calm', B: { rot: [-13, 0, 0] }, gain: 0.45, haze: 7, hazeGain: 0.035, dustRatio: 1.1 }, exposure: 1.0, dust: 1.2, cam: { pos: [0, 0, 70], look: [0, 0, 0], fov: 40, roll: 62 } }) },
  { name: '03-both', caption: '2.5 MILLION LIGHT-YEARS APART', ...space({ gal: { mode: 'calm', A: { pos: [0, -330, 0], rot: [-55, 0, 0] }, B: { pos: [0, 330, 0], rot: [-13, 0, 20] }, gain: 0.5, haze: 2, hazeGain: 0.03, dustRatio: 0.3 }, exposure: 1.2, dust: 1, cam: { pos: [0, 0, 1700], look: [0, 0, 0], fov: 40, far: 80000 } }) },
  { name: '04-night-sky', caption: 'THE NIGHT SKY, ANDROMEDA UP CLOSE', ...skyState() },
  { name: '05-crash-1', caption: 'THE CRASH: FIRST PASS', ...crash(58, { pos: [1.2, 120, 60], look: [1.2, 1.3, 0.5], fov: 40, roll: 90 }, { gal: { gain: 0.22 } }) },
  { name: '06-crash-2', caption: 'THE CRASH: TIDAL TAILS', ...crash(105, { pos: [4.2, 150, 90], look: [4.2, 0.3, 2.1], fov: 40, roll: 90 }, { gal: { gain: 0.2 } }) },
  { name: '07-crash-3', caption: 'FALLING BACK TOGETHER', ...crash(155, { pos: [-0.5, 150, 110], look: [-0.5, -1.5, 2.9], fov: 40, roll: 80 }, { gal: { gain: 0.2 } }) },
  { name: '08-merged', caption: 'ONE BIG GALAXY', ...crash(320, { pos: [-5, 130, 70], look: [-5, -6.5, 3.6], fov: 40, roll: 90 }, { gal: { age: 1, gain: 0.22 } }) },
  { name: '09-two-stars', caption: 'TWO STARS GLIDE PAST: HUGE GAPS', ...space({ sky: { band: 1.2, starFade: 1 }, stars: { a: [-2.2, 3, 0], b: [2.4, -4, -1], ra: 1, rb: 0.75 }, tol: 0.2, clock: 1, cam: { pos: [0, 0, 22], look: [0, 0, 0], fov: 40 } }) },
  { name: '10-hook', caption: '', title: 1.2, ...skyState({ size: 2500 }) },
];

export function drawSheetHud(ctx, sheet) {
  if (!sheet.caption) return;
  const s = textW(sheet.caption, 3) <= 900 ? 3 : 2, w = textW(sheet.caption, s) + 48;
  plate(ctx, Math.round((W - w) / 2), 1700, w, 8 * s + 40, C.ink, { border: 4, shadow: 8, stroke: C.yellow });
  text(ctx, sheet.caption, Math.round((W - w) / 2) + 24, 1720, s, C.white);
  text(ctx, 'MODEL SHEET', 40, 60, 2, '#6a7080');
}
