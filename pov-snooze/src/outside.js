// The view out of the bedroom window, painted on a canvas every frame.
// Day 0 is the first morning: 16 Dec, 7:00. As the time-lapse speeds up, days and nights, seasons,
// holidays (lights, a snowman, New Year fireworks, a birthday, summer, Halloween) and then whole decades
// (a growing tree, a growing city, repainted houses, new cars) fly past.
// When many days pass in one frame, the frame shows the blend of several moments (like a camera shutter),
// so fast days and nights smear into a soft dusk instead of strobing.
import { clamp, lerp, seg, hash, mixHex } from './kit.js';

export const OUT_W = 12, OUT_H = 9;                 // metres the backdrop covers (canvas 1024 x 768)
const CW = 1024, CH = 768;
const START_DOY = 349, START_HOUR = 7;              // 16 Dec (Jan 1 = 0), 7:00
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MLEN = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// calendar for a moment d days after the first morning
export function calendar(d) {
  const abs = START_DOY + (START_HOUR + d * 24) / 24;
  const doy = ((Math.floor(abs) % 365) + 365) % 365;
  const hour = (abs - Math.floor(abs)) * 24;
  let m = 0, left = doy; while (left >= MLEN[m]) { left -= MLEN[m]; m++; }
  return { doy, hour, month: m, date: left + 1, label: `${MONTHS[m]} ${left + 1}`, years: d / 365 };
}
const inDays = (doy, a, b) => (a <= b ? doy >= a && doy <= b : doy >= a || doy <= b);   // a..b, may wrap over New Year

// sun height: -1 (midnight) .. 1 (high summer noon); sunrise about 7:15 in December, 4:30 in June
function sun(cal) {
  const dayLen = 13.25 - 3.75 * Math.cos((2 * Math.PI * (cal.doy + 10)) / 365);
  const rise = 12 - dayLen / 2;
  const p = (cal.hour - rise) / dayLen;
  const top = 0.45 + 0.55 * (1 - Math.cos((2 * Math.PI * (cal.doy + 10)) / 365)) / 2;
  const e = p >= 0 && p <= 1 ? Math.sin(Math.PI * p) * top : -Math.sin(Math.PI * Math.min(1, (p < 0 ? -p : p - 1) * dayLen / (24 - dayLen))) * 0.6;
  return { e, p };
}
// how bright it is outside, 0 (night) .. 1 (full day): used for the room light too
export const daylight = (d) => clamp((sun(calendar(d)).e + 0.12) / 0.4);

// ---------- what changes over the decades ----------
const HOUSE_COLS = [['#e9a98b', '#c96f5a'], ['#9fc7e8', '#5a86b8'], ['#f2d27a', '#d08a4b'], ['#b7d9a8', '#6f9d6a'], ['#d9b8e8', '#9a6fb8'], ['#f4efe6', '#7c8494']];
const houseCol = (i, y) => HOUSE_COLS[(i * 2 + Math.floor((y + i * 5) / 13)) % HOUSE_COLS.length];
const CAR_COLS = ['#e8574b', '#5c8ecb', '#f2b134', '#7cc6a4', '#3d424c', '#f4efe6', '#b48ad6', '#f07c5c', '#4f8f5c', '#ff8a3d'];
// background towers: [year it is built, x, width, height]
const TOWERS = [[3, 4.1, 0.7, 1.6], [9, 7.6, 0.8, 2.3], [15, 5.6, 0.6, 2.9], [21, 3.6, 0.55, 2.0], [27, 6.6, 0.9, 3.4], [33, 8.3, 0.6, 1.9], [39, 4.8, 0.7, 3.8], [46, 7.1, 0.5, 2.6], [52, 3.95, 0.6, 4.2], [58, 6.0, 0.75, 4.6], [62, 8.0, 0.65, 3.6]];

// ---------- painting one moment ----------
const rr = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const circ = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 2 * Math.PI); c.fill(); };

function skyCols(e) {
  // night -> dawn -> day
  const N = ['#101a3c', '#26346a'], T = ['#3d4f95', '#f4a27c'], D = ['#5aaef0', '#cdebff'];
  if (e < -0.18) return N;
  if (e < 0.02) { const x = seg(e, -0.18, 0.02); return [mixHex(N[0], T[0], x), mixHex(N[1], T[1], x)]; }
  const x = seg(e, 0.02, 0.3); return [mixHex(T[0], D[0], x), mixHex(T[1], D[1], x)];
}

function paintMoment(c, d) {
  const cal = calendar(d), { e, p } = sun(cal), Y = cal.years;
  const night = clamp((-e - 0.02) / 0.2), dark = clamp((0.05 - e) / 0.25);
  const doy = cal.doy;
  // seasons: snow Dec-Feb, blossom Apr, green May-Sep, orange Oct-Nov
  const snow = inDays(doy, 340, 58) ? 1 : 0;
  const leaf = inDays(doy, 90, 120) ? '#f6b6c8' : inDays(doy, 121, 272) ? '#5fa36a' : inDays(doy, 273, 325) ? '#f08a3d' : null;
  const grass = snow ? '#f4f7fb' : inDays(doy, 273, 339) ? '#b3a35c' : '#79b867';
  // sky
  const [top, bot] = skyCols(e);
  const g = c.createLinearGradient(0, 2, 0, 7.2); g.addColorStop(0, top); g.addColorStop(1, bot);
  c.fillStyle = g; c.fillRect(0, 0, OUT_W, OUT_H);
  // stars and the moon at night
  if (night > 0) {
    c.globalAlpha = night;
    for (let i = 0; i < 60; i++) circ(c, 3 + hash(i) * 6, 2 + hash(i + 50) * 3.6, 0.025, '#fff6d8');
    circ(c, 7.6, 2.9, 0.26, '#fff3c4'); circ(c, 7.72, 2.82, 0.22, top);
    c.globalAlpha = 1;
  }
  // the sun on its arc
  if (p > -0.05 && p < 1.05) {
    const sx = lerp(3.2, 8.8, p), sy = 6.9 - 4.2 * Math.max(0, e);
    const glow = c.createRadialGradient(sx, sy, 0.1, sx, sy, 1.2); glow.addColorStop(0, 'rgba(255,236,170,0.55)'); glow.addColorStop(1, 'rgba(255,236,170,0)');
    c.fillStyle = glow; c.fillRect(sx - 1.2, sy - 1.2, 2.4, 2.4);
    circ(c, sx, sy, 0.3, e < 0.12 ? '#ffc07a' : '#fff4c4');
  }
  // clouds drifting
  c.fillStyle = mixHex('#ffffff', '#4a5688', dark);
  for (let i = 0; i < 4; i++) {
    const cx = 2 + ((hash(i + 3) * 9 + d * (0.7 + 0.3 * hash(i))) % 9), cy = 2.4 + hash(i + 9) * 1.6;
    for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(cx + k * 0.28, cy - (k % 2) * 0.12, 0.26 + (k % 2) * 0.08, 0, 2 * Math.PI); c.fill(); }
  }
  // New Year fireworks (31 Dec 21:00 .. 1 Jan 1:00)
  if ((doy === 364 && cal.hour > 21) || (doy === 0 && cal.hour < 1.2)) {
    const tt = cal.hour * 9;
    for (let b = 0; b < 4; b++) {
      const ph = (tt + b * 0.27) % 1, bx = 3.8 + hash(b + Math.floor(tt + b * 0.27) * 7) * 4.4, by = 2.4 + hash(b + 11 + Math.floor(tt)) * 1.4;
      const col = ['#ff6b6b', '#ffd23f', '#7cf0c8', '#b48ad6'][b];
      c.globalAlpha = 1 - ph;
      for (let k = 0; k < 14; k++) { const a = (k / 14) * 2 * Math.PI; circ(c, bx + Math.cos(a) * ph * 0.75, by + Math.sin(a) * ph * 0.75, 0.05, col); }
      c.globalAlpha = 1;
    }
  }
  // the city growing behind the houses
  for (const [y0, x, w, h] of TOWERS) {
    const up = clamp((Y - y0) / 0.8);
    if (up <= 0) continue;
    const hh = h * up * 1.15, base = 7.6;
    c.fillStyle = mixHex('#9fb0c8', '#2a3358', dark); c.fillRect(x, base - hh, w, hh);
    c.fillStyle = night > 0.3 ? '#ffd36b' : mixHex('#cfe0ef', '#3a4670', dark);
    for (let r = 0.25; r < hh - 0.15; r += 0.32) for (let k = 0; k < Math.floor(w / 0.22); k++) if (hash(r * 13 + k + x * 7) > 0.45) c.fillRect(x + 0.08 + k * 0.22, base - hh + r, 0.1, 0.14);
    if (up < 1) { c.fillStyle = '#f2b134'; c.fillRect(x + w * 0.5, base - hh - 0.9, 0.06, 0.9); c.fillRect(x + w * 0.5 - 0.5, base - hh - 0.9, 0.9, 0.06); }   // a crane while it is built
  }
  // the street, drawn smaller (further away) so the sky and the growing city fill the window
  c.save(); c.translate(6, 9); c.scale(0.55, 0.55); c.translate(-6, -9);
  // ground, road
  c.fillStyle = mixHex(grass, '#1d2640', dark * 0.75); c.fillRect(0, 6.95, OUT_W, 2.1);
  c.fillStyle = mixHex('#8d939c', '#2a2f40', dark * 0.75); c.fillRect(0, 7.45, OUT_W, 0.5);
  c.fillStyle = snow ? '#e9eef5' : '#d9d2c0'; for (let x = 0; x < OUT_W; x += 0.8) c.fillRect(x, 7.68, 0.4, 0.05);
  // three houses across the road
  const HOUSES = [[3.2, 1.5, 1.7], [5.05, 1.6, 2.1], [6.95, 1.45, 1.8]];
  HOUSES.forEach(([x, w, h], i) => {
    const [wall, roof] = houseCol(i, Y), base = 7.0;
    c.fillStyle = mixHex(wall, '#26304d', dark * 0.7); c.fillRect(x, base - h, w, h);
    c.fillStyle = mixHex(roof, '#1b2238', dark * 0.7);
    c.beginPath(); c.moveTo(x - 0.15, base - h); c.lineTo(x + w / 2, base - h - 0.75); c.lineTo(x + w + 0.15, base - h); c.fill();
    if (snow) { c.fillStyle = '#f7fafc'; c.beginPath(); c.moveTo(x - 0.15, base - h); c.lineTo(x + w / 2, base - h - 0.75); c.lineTo(x + w + 0.15, base - h); c.lineTo(x + w / 2, base - h - 0.6); c.fill(); }
    // windows (lit at night) and a door
    for (const [wx, wy] of [[0.25, 0.45], [w - 0.6, 0.45], [0.25, 1.1], [w - 0.6, 1.1]]) if (wy < h - 0.3) {
      c.fillStyle = night > 0.3 && hash(i * 7 + wx + Math.floor(d)) > 0.3 ? '#ffd36b' : mixHex('#d8ecf7', '#33406a', dark); c.fillRect(x + wx, base - h + wy, 0.35, 0.35);
    }
    rr(c, x + w / 2 - 0.18, base - 0.7, 0.36, 0.7, 0.04, mixHex('#7a5238', '#2a2030', dark * 0.6));
    // Christmas lights along the roof (1 Dec .. 6 Jan)
    if (inDays(doy, 334, 5)) {
      const cols = ['#ff5a5a', '#ffd23f', '#5ae08c', '#5ab4ff'];
      for (let k = 0; k <= 10; k++) {
        const x0 = x - 0.15 + (w + 0.3) * (k / 10), y0 = base - h - 0.75 * (1 - Math.abs(k / 10 - 0.5) * 2) + 0.06;
        circ(c, x0, y0, 0.055, cols[(k + i + Math.floor(cal.hour * 2)) % 4]);
      }
    }
    // pumpkins on the steps (24 Oct .. 1 Nov)
    if (inDays(doy, 296, 304)) for (const px of [-0.45, 0.4]) { circ(c, x + w / 2 + px, base - 0.12, 0.14, '#f07c1c'); c.fillStyle = '#3d2a14'; c.fillRect(x + w / 2 + px - 0.06, base - 0.17, 0.04, 0.04); c.fillRect(x + w / 2 + px + 0.03, base - 0.17, 0.04, 0.04); }
  });
  // a snowman in the front garden (while there is snow, from 20 Dec)
  if (inDays(doy, 353, 45)) { circ(c, 4.55, 8.25, 0.3, '#ffffff'); circ(c, 4.55, 7.82, 0.21, '#ffffff'); c.fillStyle = '#f08a3d'; c.fillRect(4.55, 7.8, 0.14, 0.04); c.fillStyle = '#e8574b'; c.fillRect(4.36, 7.95, 0.38, 0.06); }
  // a birthday: balloons on the fence (12-13 May)
  if (inDays(doy, 131, 132)) ['#ff6b6b', '#ffd23f', '#5ab4ff'].forEach((col, k) => { circ(c, 5.4 + k * 0.25, 7.6 - k * 0.12, 0.17, col); c.fillStyle = '#ffffff'; c.fillRect(5.4 + k * 0.25, 7.75 - k * 0.12, 0.012, 0.6); });
  // summer: a paddling pool and a beach ball (1 Jul .. 25 Aug)
  if (inDays(doy, 181, 236)) { c.fillStyle = '#5ab4ff'; c.beginPath(); c.ellipse(4.6, 8.35, 0.55, 0.15, 0, 0, 2 * Math.PI); c.fill(); circ(c, 5.4, 8.3, 0.13, '#ff6b6b'); }
  // a car parked on the road: a new one every 7 years or so
  {
    const ci = Math.floor((Y + 2) / 7), cx = 6.1 + 0.3 * hash(ci), col = mixHex(CAR_COLS[ci % CAR_COLS.length], '#1d2333', dark * 0.6);
    rr(c, cx, 7.36, 1.15, 0.28, 0.08, col); rr(c, cx + 0.22, 7.16, 0.62, 0.26, 0.1, col);
    c.fillStyle = mixHex('#cfe8f5', '#2a3355', dark); c.fillRect(cx + 0.3, 7.21, 0.22, 0.16); c.fillRect(cx + 0.56, 7.21, 0.22, 0.16);
    circ(c, cx + 0.25, 7.66, 0.1, '#22252c'); circ(c, cx + 0.9, 7.66, 0.1, '#22252c');
  }
  // the tree in front: grows over the decades; bare with snow in winter
  {
    const s = 0.6 + 0.75 * clamp(Y / 45), bx = 7.95, by = 9.0;
    c.fillStyle = mixHex('#7a5238', '#2a2030', dark * 0.6);
    c.beginPath(); c.moveTo(bx - 0.1 * s, by); c.lineTo(bx - 0.06 * s, by - 2.6 * s); c.lineTo(bx + 0.06 * s, by - 2.6 * s); c.lineTo(bx + 0.1 * s, by); c.fill();
    for (const [a, l] of [[-0.7, 1.0], [0.6, 0.9], [-0.3, 1.2], [0.25, 1.1]]) { c.save(); c.translate(bx, by - 1.6 * s - l * 0.3 * s); c.rotate(a); c.fillRect(-0.025 * s, -l * s, 0.05 * s, l * s); c.restore(); }
    if (leaf) {
      const col = mixHex(leaf, '#1d2a30', dark * 0.7);
      for (let k = 0; k < 9; k++) circ(c, bx + (hash(k) - 0.5) * 1.6 * s, by - 2.7 * s + (hash(k + 20) - 0.5) * 1.3 * s, (0.42 + 0.2 * hash(k + 40)) * s, col);
      if (inDays(doy, 290, 325)) for (let k = 0; k < 8; k++) circ(c, bx + (hash(k + 60) - 0.5) * 2.4, by - 0.3 - ((hash(k + 70) + d * 3) % 1) * 2.2 * s, 0.05, col);   // falling leaves
    } else if (snow) for (let k = 0; k < 5; k++) circ(c, bx + (hash(k) - 0.5) * 1.1 * s, by - 2.6 * s - hash(k + 5) * 0.7 * s, 0.09 * s, '#f7fafc');
  }
  c.restore();
  // falling snow
  if (snow && inDays(doy, 345, 40)) { c.fillStyle = '#ffffff'; for (let k = 0; k < 40; k++) c.fillRect(3 + hash(k) * 6, 2 + ((hash(k + 99) * 6 + d * 30 + cal.hour * 2) % 6), 0.04, 0.04); }
}

// ---------- one frame: blend several moments if a lot of time passes in it ----------
export function makeOutside() {
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const c = cv.getContext('2d');
  const tmp = document.createElement('canvas'); tmp.width = CW; tmp.height = CH;
  const tc = tmp.getContext('2d');
  return {
    cv,
    // d: days gone at the frame's middle; span: days covered by the frame
    paint(d, span = 0) {
      const K = clamp(Math.ceil(Math.abs(span) * 10), 1, 16);
      let light = 0;
      for (let i = 0; i < K; i++) {
        let di = Math.max(0, K === 1 ? d : d + span * (i / (K - 1) - 0.5));
        // spread the moments evenly over the hours (and, in the decades, over the seasons) so they never all
        // land on the same time of day: that made single frames flash to night or day
        if (span > 1) di = Math.floor(di) + ((d + (i + 0.5) / K) % 1);
        if (span > 365) di = Math.floor(di / 365) * 365 + Math.floor((d + ((i + 0.5) * 365) / K) % 365) + ((d + i * 0.618034) % 1);
        const target = K === 1 ? c : tc;
        target.setTransform(CW / OUT_W, 0, 0, CH / OUT_H, 0, 0);
        paintMoment(target, di);
        target.setTransform(1, 0, 0, 1, 0, 0);
        if (K > 1) { c.globalAlpha = 1 / (i + 1); c.drawImage(tmp, 0, 0); c.globalAlpha = 1; }
        light += daylight(di) / K;
      }
      return light;
    },
  };
}
