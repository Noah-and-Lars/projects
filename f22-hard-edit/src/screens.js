// The pictures on the cockpit screens, drawn pixel by pixel on small canvases.
// They are laid out like real fighter displays: a map-like "situation" picture with range
// rings in the middle, a radar picture on the left, a weapons/stores page on the right, an
// engine and fuel page below, and two small text read-outs at the top. Everything is generic.
const GREEN = '#52e07a', DIM = '#1f6a3c', CYAN = '#3df2ff', WHITE = '#e9efe6', YEL = '#ffe23d', BG = '#05080a', AMB = '#ff9a3c';
// 3x5 digits and a few letters
const F = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111', '.': '000000000000010', '-': '000000111000000', ' ': '000000000000000', M: '101111111101101', G: '111100101101111', N: '111101101101101', R: '110101110101101', F: '111100110100100', L: '100100100100111', A: '010101111101101', K: '101101110101101', T: '111010010010010', E: '111100110100111', S: '111100111001111', O: '111101101101111', H: '101101111101101', D: '110101101101110', C: '111100100100111', I: '111010010010111', U: '101101101101111', P: '111101111100100', B: '110101110101110', X: '101101010101101', Y: '101101010010010', W: '101101111111101', V: '101101101101010', '%': '101001010100101', '>': '100010001010100', '/': '001001010100100' };
export function tiny(g, str, x, y, color, s = 1) {
  g.fillStyle = color;
  for (const ch of String(str)) { const b = F[ch] ?? F[' ']; for (let i = 0; i < 15; i++) if (b[i] === '1') g.fillRect(x + (i % 3) * s, y + Math.floor(i / 3) * s, s, s); x += 4 * s; }
}
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ring = (g, cx, cy, r, color) => { g.fillStyle = color; for (let a = 0; a < 64; a++) { const t = (a / 64) * Math.PI * 2; g.fillRect(Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r), 1, 1); } };
function keys(g, w, h) { g.fillStyle = DIM; for (let i = 0; i < 5; i++) { g.fillRect(6 + i * ((w - 12) / 4) - 2, 1, 5, 2); g.fillRect(6 + i * ((w - 12) / 4) - 2, h - 3, 5, 2); } }

export function drawScreens(scr, t = 0, info = {}) {
  if (!scr) scr = { centre: mk(64, 64), left: mk(48, 48), right: mk(48, 48), lower: mk(48, 48), upL: mk(36, 24), upR: mk(36, 24) };
  const tick = Math.floor(t * 4);
  // centre: the situation picture
  let g = scr.centre.getContext('2d'); g.fillStyle = BG; g.fillRect(0, 0, 64, 64); keys(g, 64, 64);
  for (const r of [12, 24, 36]) ring(g, 32, 52, r, DIM);
  g.fillStyle = DIM; g.fillRect(32, 8, 1, 44);
  g.fillStyle = WHITE; g.fillRect(31, 50, 3, 1); g.fillRect(32, 49, 1, 4); g.fillRect(30, 52, 5, 1);                         // own aircraft
  g.fillStyle = GREEN; g.fillRect(20, 40, 3, 3); g.fillRect(44, 44, 3, 3);                                                   // wingmen
  g.fillStyle = YEL; g.fillRect(36, 16 + (tick % 2), 4, 1); g.fillRect(36, 19 + (tick % 2), 4, 1); g.fillRect(36, 16 + (tick % 2), 1, 4); g.fillRect(39, 16 + (tick % 2), 1, 4);   // the target drone's track
  g.fillStyle = CYAN; g.fillRect(8, 26, 14, 1); g.fillRect(22, 26, 1, 12);                                                   // range boundary
  tiny(g, '40', 50, 22, DIM); tiny(g, '20', 46, 36, DIM); tiny(g, 'RNG', 4, 6, GREEN); tiny(g, 'TGT 1', 40, 6, YEL);
  // left: the radar picture (a grid, a sweeping line, one contact)
  g = scr.left.getContext('2d'); g.fillStyle = BG; g.fillRect(0, 0, 48, 48); keys(g, 48, 48);
  g.fillStyle = DIM; for (let i = 1; i < 4; i++) { g.fillRect(6, 6 + i * 9, 36, 1); g.fillRect(6 + i * 9, 6, 1, 36); }
  g.strokeStyle = DIM; g.strokeRect(6.5, 6.5, 36, 36);
  g.fillStyle = GREEN; g.fillRect(7 + ((tick * 3) % 34), 7, 1, 35);
  g.fillStyle = YEL; g.fillRect(27, 15, 3, 3); tiny(g, 'RDR', 8, 37, GREEN);
  // right: weapons page: the jet from above with its six missile stations
  g = scr.right.getContext('2d'); g.fillStyle = BG; g.fillRect(0, 0, 48, 48); keys(g, 48, 48);
  g.fillStyle = DIM; g.fillRect(23, 6, 2, 30); g.fillRect(12, 22, 24, 2); g.fillRect(8, 26, 32, 2); g.fillRect(18, 34, 12, 2);
  for (let i = 0; i < 6; i++) { const fired = info.fired && i === 4; g.fillStyle = fired ? '#30343a' : GREEN; g.fillRect(13 + i * 4, 12, 2, 8); }
  tiny(g, info.fired ? '5' : '6', 10, 38, WHITE); tiny(g, 'MSL', 16, 38, GREEN);
  // lower: engines and fuel
  g = scr.lower.getContext('2d'); g.fillStyle = BG; g.fillRect(0, 0, 48, 48); keys(g, 48, 48);
  const p = Math.round(8 + 22 * (info.power ?? 0.7));
  for (const x of [10, 20]) { g.fillStyle = DIM; g.fillRect(x, 8, 6, 30); g.fillStyle = (info.power ?? 0) > 0.9 ? AMB : GREEN; g.fillRect(x, 38 - p, 6, p); }
  g.fillStyle = DIM; g.fillRect(32, 8, 8, 30); g.fillStyle = CYAN; g.fillRect(32, 18, 8, 20);
  tiny(g, 'ENG', 9, 40, GREEN); tiny(g, 'FUEL', 30, 40, CYAN);
  // the two small read-outs under the HUD
  g = scr.upL.getContext('2d'); g.fillStyle = BG; g.fillRect(0, 0, 36, 24); tiny(g, 'COM 1', 3, 3, GREEN); tiny(g, '251.0', 3, 10, WHITE); tiny(g, 'NAV', 3, 17, DIM);
  g = scr.upR.getContext('2d'); g.fillStyle = BG; g.fillRect(0, 0, 36, 24); tiny(g, 'STPT 4', 3, 3, GREEN); tiny(g, '118 NM', 3, 10, WHITE); tiny(g, 'TEST', 3, 17, DIM);
  return scr;
}
