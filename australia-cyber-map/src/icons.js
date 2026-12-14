// Small line icons, drawn in a 100 x 100 box with round strokes. icon(ctx, name, x, y, size, colour)
const P = Math.PI;
const D = {
  cart(c) { c.moveTo(8, 22); c.lineTo(22, 22); c.lineTo(32, 66); c.lineTo(80, 66); c.lineTo(90, 34); c.lineTo(27, 34); c.stroke(); c.beginPath(); c.arc(38, 80, 6, 0, 2 * P); c.moveTo(80, 80); c.arc(74, 80, 6, 0, 2 * P); },
  envelope(c) { c.rect(10, 24, 80, 54); c.moveTo(10, 26); c.lineTo(50, 56); c.lineTo(90, 26); },
  bank(c) { c.moveTo(10, 36); c.lineTo(50, 12); c.lineTo(90, 36); c.closePath(); for (const x of [22, 40, 60, 78]) { c.moveTo(x, 44); c.lineTo(x, 74); } c.moveTo(10, 84); c.lineTo(90, 84); },
  cross(c) { c.moveTo(38, 12); c.lineTo(62, 12); c.lineTo(62, 38); c.lineTo(88, 38); c.lineTo(88, 62); c.lineTo(62, 62); c.lineTo(62, 88); c.lineTo(38, 88); c.lineTo(38, 62); c.lineTo(12, 62); c.lineTo(12, 38); c.lineTo(38, 38); c.closePath(); },
  hammer(c) { c.moveTo(56, 40); c.lineTo(20, 86); c.moveTo(36, 14); c.lineTo(58, 14); c.lineTo(84, 30); c.lineTo(76, 42); c.lineTo(62, 34); c.lineTo(52, 46); c.lineTo(38, 36); c.lineTo(46, 26); c.closePath(); },
  bag(c) { c.moveTo(18, 34); c.lineTo(82, 34); c.lineTo(88, 88); c.lineTo(12, 88); c.closePath(); c.moveTo(36, 44); c.lineTo(36, 26); c.arc(50, 26, 14, P, 0); c.lineTo(64, 44); },
  home(c) { c.moveTo(12, 48); c.lineTo(50, 14); c.lineTo(88, 48); c.moveTo(22, 40); c.lineTo(22, 86); c.lineTo(78, 86); c.lineTo(78, 40); c.moveTo(50, 74); c.bezierCurveTo(30, 60, 36, 46, 50, 56); c.bezierCurveTo(64, 46, 70, 60, 50, 74); },
  scales(c) { c.moveTo(50, 12); c.lineTo(50, 86); c.moveTo(30, 86); c.lineTo(70, 86); c.moveTo(16, 26); c.lineTo(84, 26); c.moveTo(16, 26); c.lineTo(6, 56); c.lineTo(26, 56); c.closePath(); c.moveTo(84, 26); c.lineTo(74, 56); c.lineTo(94, 56); c.closePath(); },
  server(c) { c.rect(16, 12, 68, 22); c.rect(16, 40, 68, 22); c.rect(16, 68, 68, 22); c.moveTo(70, 23); c.arc(68, 23, 2, 0, 2 * P); c.moveTo(70, 51); c.arc(68, 51, 2, 0, 2 * P); c.moveTo(70, 79); c.arc(68, 79, 2, 0, 2 * P); },
  phone(c) { c.roundRect(28, 8, 44, 84, 7); c.moveTo(44, 80); c.lineTo(56, 80); },
  lock(c) { c.rect(22, 44, 56, 44); c.moveTo(34, 44); c.lineTo(34, 30); c.arc(50, 30, 16, P, 0); c.lineTo(66, 44); c.moveTo(50, 60); c.lineTo(50, 72); },
  file(c) { c.moveTo(22, 8); c.lineTo(62, 8); c.lineTo(80, 26); c.lineTo(80, 92); c.lineTo(22, 92); c.closePath(); c.moveTo(62, 8); c.lineTo(62, 26); c.lineTo(80, 26); c.moveTo(34, 46); c.lineTo(68, 46); c.moveTo(34, 60); c.lineTo(68, 60); c.moveTo(34, 74); c.lineTo(56, 74); },
  person(c) { c.arc(50, 30, 16, 0, 2 * P); c.moveTo(16, 90); c.bezierCurveTo(18, 60, 82, 60, 84, 90); },
  globe(c) { c.arc(50, 50, 38, 0, 2 * P); c.moveTo(12, 50); c.lineTo(88, 50); c.moveTo(50, 12); c.bezierCurveTo(26, 30, 26, 70, 50, 88); c.moveTo(50, 12); c.bezierCurveTo(74, 30, 74, 70, 50, 88); },
  building(c) { c.rect(24, 12, 52, 78); for (let y = 24; y < 70; y += 14) for (const x of [36, 56]) c.rect(x, y, 8, 7); c.moveTo(44, 90); c.lineTo(44, 76); c.lineTo(56, 76); c.lineTo(56, 90); },
  school(c) { c.moveTo(6, 40); c.lineTo(50, 20); c.lineTo(94, 40); c.lineTo(50, 60); c.closePath(); c.moveTo(24, 50); c.lineTo(24, 72); c.bezierCurveTo(40, 84, 60, 84, 76, 72); c.lineTo(76, 50); },
};
export function icon(ctx, name, x, y, size, colour = '#141414', width = 7) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(size / 100, size / 100);
  ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); (D[name] ?? D.building)(ctx); ctx.stroke();
  ctx.restore();
}
