// Model sheets: fixed camera spots that show each set and model on its own, before any
// timing exists.   node tools/render.js sheets   ->  out/sheets/*.png
import { W, H } from './timeline.js';
import { C, text, textW, plate, rect } from './hud.js';
import { drawMap, leaderCard, flag } from './map.js';
import { droneMap, craneConsole, robotFeed } from './screens.js';
import { ROOM_AT, PRESS_AT } from './room.js';
import { LINEUP_AT } from './scene.js';

const R = (x, y, z) => [ROOM_AT[0] + x, ROOM_AT[1] + y, ROOM_AT[2] + z];
const P = (x, y, z) => [PRESS_AT[0] + x, PRESS_AT[1] + y, PRESS_AT[2] + z];
const L = (x, y, z) => [LINEUP_AT[0] + x, LINEUP_AT[1] + y, LINEUP_AT[2] + z];

// Checked 13 December 2026 (see README). Re-check before publishing.
export const LEADERS = [
  { code: 'UA', country: 'UKRAINE', office: 'PRESIDENT', name: 'V. ZELENSKYY', note: 'THE PLANT IS HERE', noteColor: 'yellow' },
  { code: 'BY', country: 'BELARUS', office: 'PRESIDENT', name: 'A. LUKASHENKO', note: 'BORDER WITH UKRAINE CLOSED', noteColor: 'orange' },
  { code: 'RU', country: 'RUSSIA', office: 'PRESIDENT', name: 'V. PUTIN', note: 'AT WAR WITH UKRAINE', noteColor: 'orange' },
  { code: 'PL', country: 'POLAND', office: 'PRIME MINISTER', name: 'D. TUSK', note: 'EU + NATO. MAIN AID ROUTE', noteColor: 'cyan' },
  { code: 'SK', country: 'SLOVAKIA', office: 'PRIME MINISTER', name: 'R. FICO', note: 'EU + NATO. BORDER OPEN', noteColor: 'cyan' },
  { code: 'HU', country: 'HUNGARY', office: 'PRIME MINISTER', name: 'P. MAGYAR', note: 'EU + NATO. BORDER OPEN', noteColor: 'cyan' },
  { code: 'RO', country: 'ROMANIA', office: 'PRESIDENT', name: 'N. DAN', note: 'EU + NATO. BORDER OPEN', noteColor: 'cyan' },
  { code: 'MD', country: 'MOLDOVA', office: 'PRESIDENT', name: 'M. SANDU', note: 'EU CANDIDATE. BORDER OPEN', noteColor: 'cyan' },
];

const site = { block: 'wreck', kit: true };
export const SHEETS = [
  { name: '01-plant-today', caption: 'THE OLD PLANT, TODAY, MINUTES AFTER', pos: [150, 30, 225], look: [-18, 66, 0], fov: 46, ...site },
  { name: '02-wreck', caption: 'REACTOR 4, WRECKED', pos: [96, 92, 150], look: [-4, 44, 6], fov: 36, block: 'wreck' },
  { name: '03-plant-before', caption: 'THE PLANT BEFORE (1980s)', pos: [230, 90, 330], look: [-90, 40, 0], fov: 42, block: 'whole', old: 1 },
  { name: '04-1986-helicopters', caption: '1986: HELICOPTERS AND ROOF CREWS', pos: [120, 122, 150], look: [-10, 72, 0], fov: 40, block: 'wreck', then: true, old: 1 },
  { name: '05-1986-roof', caption: '1986: CLEARING THE ROOF BY HAND', pos: [-72, 52, 38], look: [-52, 48, 25], fov: 34, block: 'wreck', then: true, old: 1 },
  { name: '06-1986-cover', caption: '1986: THE CONCRETE COVER', pos: [150, 70, 190], look: [-6, 40, 4], fov: 38, block: 'cover', old: 1, day: 1 },
  { name: '07-today-kit', caption: 'TODAY: MACHINES GO IN FIRST', pos: [139, 3.4, 121], look: [124, 1.8, 109], fov: 40, ...site },
  { name: '08-today-yard', caption: 'TODAY: THE RESPONSE YARD', pos: [176, 22, 150], look: [120, 2, 104], fov: 40, ...site },
  { name: '09-arch-built', caption: 'TODAY: THE SHELTER, BUILT AT A DISTANCE', pos: [760, 170, 520], look: [250, 50, -20], fov: 42, block: 'cover', arch: 0, day: 1 },
  { name: '10-arch-sliding', caption: 'TODAY: SLID OVER THE RUIN', pos: [470, 120, 430], look: [120, 50, -20], fov: 42, block: 'cover', arch: 0.55, day: 1 },
  { name: '11-arch-over', caption: 'TODAY: THE RUIN SEALED INSIDE', pos: [330, 110, 380], look: [0, 50, -20], fov: 42, block: 'cover', arch: 1, day: 1 },
  { name: '12-arch-inside', caption: 'INSIDE: CRANES RUN BY REMOTE CONTROL', pos: [250, 70, 80], look: [20, 48, -16], fov: 40, block: 'cover', arch: 1, archWall: false },
  { name: '13-decision-room', caption: 'THE DECISION ROOM', pos: R(9.5, 5.2, 12.5), look: R(-2.5, 1.9, -5), fov: 50 },
  { name: '14-table', caption: 'LEADERS, ARMY, ENGINEERS', pos: R(-9.6, 3.4, 8.6), look: R(0.5, 1.1, 2.8), fov: 40 },
  { name: '15-address', caption: 'THE LIVE ADDRESS', pos: P(-1.25, 2.0, 10.6), look: P(0, 1.7, 0), fov: 36 },
  { name: '16-leaders', caption: 'LEADER FIGURES: ALL THE SAME ON PURPOSE', pos: L(0, 3.4, 30), look: L(0, 3.0, 0), fov: 34, hud: 'lineup' },
  { name: '17-map', caption: 'PART 2: THE MAP', pos: R(8.5, 4.6, 9.5), look: R(-1, 1.6, -2), fov: 44, hud: 'map', dim: 0.82 },
  { name: '18-screen-drone-map', caption: 'SCREEN: DRONE RADIATION MAP', pos: [139, 3.4, 121], look: [124, 1.8, 109], fov: 40, ...site, hud: 'droneMap', dim: 0.6 },
  { name: '19-screen-crane', caption: 'SCREEN: REMOTE CRANE DESK', pos: [118, 34, 30], look: [0, 56, -12], fov: 46, block: 'cover', arch: 1, archWall: false, hud: 'crane', dim: 0.6 },
  { name: '20-screen-robot', caption: 'SCREEN: ROBOT CAMERA', pos: [64, 2.2, 82], look: [30, 14, 50], fov: 52, block: 'wreck', hud: 'robot', nv: 0 },
];

export function drawSheetHud(ctx, sheet, state) {
  const t = sheet.t ?? 2.3;
  if (sheet.dim) { ctx.fillStyle = `rgba(6,7,12,${sheet.dim})`; ctx.fillRect(0, 0, W, H); }
  if (sheet.hud === 'droneMap') droneMap(ctx, t, 0.72);
  if (sheet.hud === 'crane') craneConsole(ctx, t);
  if (sheet.hud === 'robot') robotFeed(ctx, t);
  if (sheet.hud === 'lineup') LEADERS.forEach((c, i) => { const a = state.anchors['leader' + i]; if (!a) return; flag(ctx, c.code, a[0] - 30, a[1] - 62, 5); const w = textW(c.country, 2); rect(ctx, a[0] - w / 2 - 6, a[1] - 14, w + 12, 24, C.dark); text(ctx, c.country, a[0] - w / 2, a[1] - 10, 2, C.white); });
  if (sheet.hud === 'map') {
    drawMap(ctx, [48, 250, 984, 520], t, {
      tags: LEADERS.map((c) => [c.code, c.country]),
      links: [{ from: 'UA', to: 'RU', color: 'orange', dash: true }, { from: 'UA', to: 'PL', color: 'cyan' }, { from: 'UA', to: 'RO', color: 'cyan' }],
    });
    LEADERS.forEach((c, i) => leaderCard(ctx, 48 + (i % 2) * 500, 800 + Math.floor(i / 2) * 150, 484, c));
    plate(ctx, 48, 1410, 984, 60, C.ink, { border: 4, shadow: 6, stroke: C.dim });
    rect(ctx, 66, 1432, 30, 14, C.orange); text(ctx, 'WAR / CLOSED BORDER', 108, 1432, 2, C.white); rect(ctx, 540, 1432, 30, 14, C.cyan); text(ctx, 'OPEN ROUTE', 582, 1432, 2, C.white);
  }
  // caption
  const s = textW(sheet.caption, 3) <= 960 ? 3 : 2, w = textW(sheet.caption, s) + 48;
  plate(ctx, Math.round((W - w) / 2), 1560, w, 8 * s + 40, C.ink, { border: 4, shadow: 8, stroke: C.yellow });
  text(ctx, sheet.caption, Math.round((W - w) / 2) + 24, 1580, s, C.white);
  text(ctx, 'MODEL SHEET', 40, 110, 2, '#6a7080');
}
