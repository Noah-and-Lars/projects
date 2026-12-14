// Draws one frame of the video at time t (seconds). Clean vector style: off-white paper, thin black
// lines, one accent colour (red). Every element is a function of t only, so any frame can be drawn alone.
import { SEC, DURATION } from './timeline.js';
import { HEADLINE, ATTACKS, HOW, TODO, OUTRO, RULER } from './facts.js';
import { proj, CITIES, drawGrid, drawLand, drawCities } from './map.js';
import { icon } from './icons.js';

const INK = '#141414', GREY = '#6b6860', LIGHT = '#a9a59b', PAPER = '#f4f2ec', RED = '#d8261f';
const W = 1080;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
const easeOut = (x) => 1 - Math.pow(1 - x, 3);
const easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, x) => a + (b - a) * x;
const back = (x) => { const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

// ---------- the pins ----------
// several organisations in one city sit in a small cluster around the city's dot
const PINS = (() => {
  const seen = {};
  return ATTACKS.map((a) => {
    const [lon, lat] = CITIES[a.city];
    const k = (seen[a.city] = (seen[a.city] ?? -1) + 1);
    const ang = k * 2.4 + 0.6, rad = k ? 0.55 + 0.22 * Math.sqrt(k) : 0;   // degrees
    return { lon: lon + (rad * Math.cos(ang)) / 0.89, lat: lat + rad * Math.sin(ang) };
  });
})();
// when each pin appears in the hook (fast, all of them) and in the day-by-day replay
const HOOK_T = ATTACKS.map((_, i) => 0.05 + (i / Math.max(1, ATTACKS.length - 1)) * 1.6);
const R0 = SEC.replay[0] + 0.5, R1 = SEC.replay[1] - 0.3;
const REPLAY_T = ATTACKS.map((_, i) => R0 + (i * (R1 - R0)) / ATTACKS.length);
const CARD_LEN = (R1 - R0) / ATTACKS.length;
export const CUE_TIMES = { hookPins: HOOK_T, replayPins: REPLAY_T };

// ---------- camera ----------
const HOME = { lon: 133.5, lat: -27.0, zoom: 1 };
const ZOOM_PIN = ATTACKS.findIndex((a) => a.zoomHere) >= 0 ? ATTACKS.findIndex((a) => a.zoomHere) : 0;
function camera(t) {
  const [h0] = SEC.how, [o0] = SEC.outro;
  if (t < SEC.replay[0]) return HOME;
  if (t < SEC.replay[1]) return HOME;   // the map holds still while the cards come and go
  const from = HOME;
  if (t < o0) { // dive into one pin, then stay there (the map is faded out behind the diagrams)
    const p = PINS[ZOOM_PIN], x = easeIO(seg(t, h0, h0 + 0.9));
    const z = from.zoom * Math.pow(6 / from.zoom, x);
    return { lon: lerp(from.lon, p.lon, x), lat: lerp(from.lat, p.lat, x), zoom: z };
  }
  const p = PINS[ZOOM_PIN], x = easeIO(seg(t, o0, o0 + 0.6));   // pull back out to the whole country
  return { lon: lerp(p.lon, HOME.lon, x), lat: lerp(p.lat, HOME.lat, x), zoom: 6 * Math.pow(1 / 6, x) };
}

// ---------- text helpers ----------
function txt(ctx, s, x, y, { font = '700 40px Inter', color = INK, align = 'left', base = 'alphabetic', spacing = 0, a = 1 } = {}) {
  if (a <= 0) return 0;
  ctx.save(); ctx.globalAlpha *= a; ctx.font = font; ctx.letterSpacing = `${spacing}px`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base;
  ctx.fillText(s, x, y); const w = ctx.measureText(s).width; ctx.restore(); return w;
}
const tw = (ctx, s, font, spacing = 0) => { ctx.save(); ctx.font = font; ctx.letterSpacing = `${spacing}px`; const w = ctx.measureText(s).width; ctx.restore(); return w; };
function arrow(ctx, x0, y0, x1, y1, { color = INK, width = 4, head = 18, p = 1, dash = null } = {}) {
  if (p <= 0) return;
  const x = lerp(x0, x1, p), y = lerp(y0, y1, p), ang = Math.atan2(y1 - y0, x1 - x0);
  ctx.save(); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x - Math.cos(ang) * head * 0.6, y - Math.sin(ang) * head * 0.6); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - head * Math.cos(ang - 0.42), y - head * Math.sin(ang - 0.42)); ctx.lineTo(x - head * Math.cos(ang + 0.42), y - head * Math.sin(ang + 0.42)); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function box(ctx, x, y, w, h, { fill = '#fff', stroke = INK, width = 3, r = 6, a = 1 } = {}) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha *= a; ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); } ctx.restore();
}
// engineering-drawing style corner marks around the frame
function frameMarks(ctx) {
  ctx.save(); ctx.strokeStyle = LIGHT; ctx.lineWidth = 2;
  for (const [x, y, sx, sy] of [[40, 40, 1, 1], [1040, 40, -1, 1], [40, 1880, 1, -1], [1040, 1880, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x + sx * 40, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * 40); ctx.stroke();
  }
  ctx.restore();
}

// ---------- pins ----------
function pinState(i, t) {
  // returns { on: 0..1 (red), ghost: 0..1 (grey outline), age (s since it lit) }
  if (t < SEC.replay[0]) { const age = t - HOOK_T[i]; return { on: age >= 0 ? 1 : 0, ghost: 0, age }; }
  if (t < SEC.replay[1] + 0.01) {
    const age = t - REPLAY_T[i], dim = seg(t, SEC.replay[0], SEC.replay[0] + 0.3);
    if (age >= 0) return { on: 1, ghost: 0, age };
    return { on: 1 - dim, ghost: dim, age: 99 };
  }
  if (t < SEC.outro[1] - 0.35) return { on: 1, ghost: 0, age: 99 };
  const x = seg(t, SEC.outro[1] - 0.35, SEC.outro[1] - 0.05);       // shrink away so the end joins the first frame
  return { on: 1 - x, ghost: 0, age: 99, shrink: x };
}
function drawPins(ctx, cam, t, a = 1) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  PINS.forEach((p, i) => {
    const s = pinState(i, t), [x, y] = proj(p.lon, p.lat, cam);
    if (s.ghost > 0) { ctx.globalAlpha = a * s.ghost; ctx.strokeStyle = LIGHT; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = a; }
    if (s.on <= 0) return;
    const pop = s.age < 0.35 ? back(clamp(s.age / 0.35)) : 1;
    const r = 11 * pop * (1 - (s.shrink ?? 0));
    // two rings spread out from a new pin
    for (const d of [0, 0.22]) {
      const k = (s.age - d) / 0.9; if (k < 0 || k > 1) continue;
      ctx.globalAlpha = a * (1 - k) * s.on; ctx.strokeStyle = RED; ctx.lineWidth = 3.5 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(x, y, 12 + 70 * easeOut(k), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = a * s.on;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = a;
  });
  ctx.restore();
}
function washes(t) {
  return PINS.map((p, i) => { const s = pinState(i, t); return { lon: p.lon, lat: p.lat, r: 170, a: s.on * clamp(s.age / 0.6) }; }).filter((w) => w.a > 0);
}

// ---------- header (title + counter) ----------
function header(ctx, t, a = 1) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = RED; ctx.fillRect(80, 118, 18, 18);
  txt(ctx, `${HEADLINE.kicker}  ·  PINS AT HEAD OFFICES`, 112, 136, { font: '500 25px Plex', color: GREY, spacing: 2 });
  HEADLINE.title.forEach((l, i) => txt(ctx, l, 76, 226 + i * 86, { font: '800 84px Inter', spacing: -1 }));
  // the counter races up in the hook, then counts organisations as the replay goes, then holds
  let n;
  if (t < SEC.replay[0]) n = Math.round(HEADLINE.count * easeOut(seg(t, 0.03, 1.75)));
  else n = Math.round(HEADLINE.count * (1 - seg(t, SEC.outro[1] - 0.35, SEC.outro[1] - 0.05)));
  const y = 452;
  const nw = txt(ctx, String(n).padStart(2, '0') + (HEADLINE.plus && n === HEADLINE.count ? '+' : ''), 72, y, { font: '800 150px Inter', color: RED, spacing: -4 });
  txt(ctx, HEADLINE.unit[0], 72 + Math.max(nw, 160) + 22, y - 66, { font: '800 46px Inter' });
  txt(ctx, HEADLINE.unit[1], 72 + Math.max(nw, 160) + 22, y - 12, { font: '700 46px Inter', color: GREY });
  txt(ctx, HEADLINE.source, 1000, 1500, { font: '500 20px Plex', color: GREY, align: 'right', spacing: 1 });
  ctx.restore();
}
// the day ruler shown during the replay: Day 1 ... Day N with the current day marked
function dayRuler(ctx, t, a) {
  if (a <= 0) return;
  const days = RULER.to - RULER.from + 1, x0 = 80, x1 = 1000, y = 560;
  // current day = day of the latest card shown
  let cur = 0; REPLAY_T.forEach((rt, i) => { if (t >= rt) cur = i; });
  const dayNow = t >= REPLAY_T[0] ? ATTACKS[cur].date - RULER.from + 1 : 0;
  ctx.save(); ctx.globalAlpha = a;
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
  for (let d = 1; d <= days; d++) {
    const x = lerp(x0, x1, (d - 0.5) / days), hit = ATTACKS.some((q, i) => q.date - RULER.from + 1 === d && t >= REPLAY_T[i]);
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 8); ctx.stroke();
    if (hit) { ctx.fillStyle = d === dayNow ? RED : '#e9a19c'; ctx.fillRect(lerp(x0, x1, (d - 1) / days) + 3, y - 6, (x1 - x0) / days - 6, 12); }
    txt(ctx, String(d + RULER.from - 1), x, y + 40, { font: `${d === dayNow ? 700 : 500} 24px Plex`, color: d === dayNow ? RED : GREY, align: 'center' });
  }
  txt(ctx, RULER.label, x0 - 2, y - 22, { font: '500 22px Plex', color: GREY, spacing: 2 });
  ctx.restore();
}

// ---------- the attack card ----------
function card(ctx, cam, t, i) {
  const a0 = REPLAY_T[i], age = t - a0, len = CARD_LEN;
  if (age < 0 || age > len + 0.05) return;
  const inn = easeOut(seg(age, 0, 0.22)), out = 1 - ease(seg(age, len - 0.18, len));
  const A = ATTACKS[i], [px, py] = proj(PINS[i].lon, PINS[i].lat, cam);
  const x = 50, w = 570, h = 214, y = 1262 + (1 - inn) * 30;
  ctx.save(); ctx.globalAlpha = inn * out;
  // leader line from the pin to the card corner
  const cx = x + w, cy = y + 40;
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(cx, cy); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
  box(ctx, x + 8, y + 8, w, h, { fill: 'rgba(20,20,20,0.08)', stroke: null, r: 4 });
  box(ctx, x, y, w, h, { r: 4 });
  ctx.fillStyle = RED; ctx.fillRect(x + 1.5, y + 1.5, 128, h - 3);
  icon(ctx, A.icon, x + 20, y + 62, 90, '#fff', 9);
  const tx = x + 152, room = w - 172;
  const fit = (s, weight, big, small) => { let f = big; while (tw(ctx, s, `${weight} ${f}px Inter`) > room && f > small) f -= 1; return f; };
  txt(ctx, `${A.date} DEC · ${A.city.toUpperCase()} HQ`, tx, y + 44, { font: '500 22px Plex', color: GREY, spacing: 1 });
  txt(ctx, A.org, tx, y + 102, { font: `800 ${fit(A.org, 800, 50, 26)}px Inter` });
  txt(ctx, A.line, tx, y + 150, { font: `800 ${fit(A.line, 800, 34, 24)}px Inter`, color: RED });
  if (A.sub) txt(ctx, A.sub, tx, y + 190, { font: `600 ${fit(A.sub, 600, 25, 18)}px Inter`, color: GREY });
  ctx.restore();
}

// ---------- "how they got in" diagrams ----------
const DIA_T0 = SEC.how[0] + 1.0, DIA_LEN = (SEC.how[1] - DIA_T0) / 4;
function howHeader(ctx, t, a) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = RED; ctx.fillRect(80, 118, 18, 18);
  txt(ctx, 'HOW THEY GOT IN', 112, 136, { font: '500 25px Plex', color: GREY, spacing: 3 });
  const k = clamp(Math.floor((t - DIA_T0) / DIA_LEN), 0, 3);
  for (let j = 0; j < 4; j++) {   // four tabs that fill in as the chapter goes
    const x = 80 + j * 232;
    ctx.fillStyle = j < k ? INK : j === k ? RED : '#dedbd2';
    ctx.fillRect(x, 168, 216, 8);
    txt(ctx, HOW[j].tab, x, 210, { font: `${j === k ? 700 : 500} 22px Plex`, color: j === k ? RED : GREY, spacing: 1 });
  }
  ctx.restore();
}
function diagram(ctx, t, j) {
  const t0 = DIA_T0 + j * DIA_LEN, u = t - t0;
  if (u < -0.01 || u > DIA_LEN + 0.01) return;
  const a = ease(seg(u, 0, 0.25)) * (1 - ease(seg(u, DIA_LEN - 0.25, DIA_LEN)));
  const d = HOW[j];
  ctx.save(); ctx.globalAlpha = a;
  txt(ctx, `0${j + 1}`, 80, 330, { font: '500 40px Plex', color: RED });
  d.title.forEach((l, i) => txt(ctx, l, 80, 400 + i * 78, { font: '800 74px Inter', spacing: -1 }));
  const yT = 400 + d.title.length * 78 + 30;
  DRAW[d.kind](ctx, u, yT);
  d.say.forEach((l, i) => txt(ctx, l, 80, 1400 + i * 54, { font: '600 42px Inter', color: i === d.say.length - 1 && d.redLast ? RED : INK }));
  ctx.restore();
}
const travel = (ctx, pts, p, color = RED, r = 9) => {     // a dot moving along a polyline, p in 0..1
  if (p <= 0 || p >= 1) return;
  const L = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(l); tot += l; }
  let s = p * tot, i = 0; while (i < L.length - 1 && s > L[i]) { s -= L[i]; i++; }
  const k = s / L[i], x = lerp(pts[i][0], pts[i + 1][0], k), y = lerp(pts[i][1], pts[i + 1][1], k);
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
};
const DRAW = {
  // fake email -> fake log-in page -> password goes to the attackers -> they log in as staff
  phishing(ctx, u, y0) {
    const s = (a, b) => ease(seg(u, a, b));
    const ex = 120, ey = y0 + 20, ew = 520, eh = 290;
    box(ctx, ex, ey, ew, eh, { a: s(0.1, 0.4) });
    ctx.save(); ctx.globalAlpha *= s(0.1, 0.4);
    icon(ctx, 'envelope', ex + 24, ey + 18, 64, INK, 8);
    txt(ctx, 'FROM: IT HELP DESK', ex + 104, ey + 52, { font: '500 24px Plex', color: GREY });
    txt(ctx, 'Your password', ex + 30, ey + 140, { font: '700 40px Inter' });
    txt(ctx, 'expires today', ex + 30, ey + 186, { font: '700 40px Inter' });
    box(ctx, ex + 30, ey + 212, 220, 56, { fill: RED, stroke: null, r: 6 });
    txt(ctx, 'LOG IN', ex + 140, ey + 249, { font: '800 28px Inter', color: '#fff', align: 'center', spacing: 2 });
    // a tag pointing out the fake
    ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.roundRect(ex - 10, ey - 10, ew + 20, eh + 20, 10); ctx.stroke(); ctx.setLineDash([]);
    txt(ctx, 'FAKE', ex + ew + 20, ey + 30, { font: '800 34px Inter', color: RED });
    ctx.restore();
    // arrow down to a copied log-in page
    const lx = 380, ly = ey + eh + 110;
    arrow(ctx, ex + 140, ey + eh + 6, ex + 140, ly - 10, { p: s(0.8, 1.1) });
    box(ctx, 120, ly, 520, 250, { a: s(1.0, 1.3) });
    ctx.save(); ctx.globalAlpha *= s(1.0, 1.3);
    txt(ctx, 'COPY OF THE REAL LOG-IN PAGE', 150, ly + 50, { font: '500 22px Plex', color: GREY });
    box(ctx, 150, ly + 80, 460, 56, { fill: '#f4f2ec', stroke: LIGHT, width: 2 });
    txt(ctx, 'jsmith@company', 170, ly + 118, { font: '500 28px Plex' });
    box(ctx, 150, ly + 152, 460, 56, { fill: '#f4f2ec', stroke: LIGHT, width: 2 });
    const dots = Math.floor(clamp((u - 1.3) / 0.5) * 9);
    txt(ctx, '•'.repeat(dots), 170, ly + 191, { font: '700 30px Inter' });
    ctx.restore();
    // the password travels out to the attackers
    const ax = 840, ay = ly + 125;
    arrow(ctx, 640, ly + 180, ax - 70, ay + 40, { p: s(1.9, 2.2), color: RED });
    ctx.save(); ctx.globalAlpha *= s(2.0, 2.3);
    ctx.strokeStyle = RED; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(ax, ay, 66, 0, Math.PI * 2); ctx.stroke();
    icon(ctx, 'person', ax - 40, ay - 42, 80, RED, 8);
    txt(ctx, 'ATTACKERS', ax, ay + 110, { font: '800 30px Inter', color: RED, align: 'center', spacing: 1 });
    ctx.restore();
  },
  // a known hole in old software; the fix exists but was not installed
  unpatched(ctx, u, y0) {
    const s = (a, b) => ease(seg(u, a, b));
    const top = y0 - 30;
    // a wall of servers, one of them old
    for (let k = 0; k < 4; k++) {
      const x = 110 + k * 220, old = k === 2;
      box(ctx, x, top + 300, 180, 280, { a: s(0.05 + k * 0.08, 0.35 + k * 0.08), stroke: old ? RED : INK, width: old ? 5 : 3 });
      ctx.save(); ctx.globalAlpha *= s(0.05 + k * 0.08, 0.35 + k * 0.08);
      icon(ctx, 'server', x + 30, top + 360, 120, old ? RED : INK, 6);
      txt(ctx, old ? 'v 1.0' : 'v 4.2', x + 90, top + 540, { font: '700 32px Plex', color: old ? RED : GREY, align: 'center' });
      ctx.restore();
    }
    // the update note that nobody installed
    ctx.save(); ctx.globalAlpha *= s(0.7, 1.0);
    box(ctx, 370, top + 40, 440, 170, { fill: '#fff', stroke: INK });
    txt(ctx, 'UPDATE AVAILABLE', 400, top + 92, { font: '800 34px Inter' });
    txt(ctx, 'fixes a known hole', 400, top + 140, { font: '600 30px Inter', color: GREY });
    box(ctx, 400, top + 158, 150, 36, { fill: '#dedbd2', stroke: null, r: 4 });
    txt(ctx, 'NOT INSTALLED', 400 + 6, top + 186, { font: '700 21px Plex', color: RED });
    ctx.restore();
    arrow(ctx, 590, top + 210, 590, top + 290, { p: s(0.9, 1.15), dash: [8, 8], color: GREY });
    // attackers' traffic comes in through the old one only
    for (let k = 0; k < 3; k++) {
      const p = clamp((u - 1.4 - k * 0.35) / 0.9);
      const pts = [[120 + k * 40, top + 680], [570, top + 680], [570, top + 560]];
      ctx.save(); ctx.globalAlpha *= s(1.3, 1.5);
      if (k === 0) { ctx.strokeStyle = RED; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(110, top + 680); ctx.lineTo(570, top + 680); ctx.lineTo(570, top + 590); ctx.stroke(); ctx.setLineDash([]); }
      travel(ctx, pts, p);
      ctx.restore();
    }
    ctx.save(); ctx.globalAlpha *= s(2.0, 2.3);
    txt(ctx, 'WAY IN', 600, top + 660, { font: '800 32px Inter', color: RED });
    ctx.restore();
  },
  // a flood of fake visits until the bank's app stops answering; nothing is stolen
  flood(ctx, u, y0) {
    const s = (a, b) => ease(seg(u, a, b));
    const sx = 540, sy = y0 + 420;
    // streams of dots from everywhere
    ctx.save(); ctx.globalAlpha *= s(0.1, 0.3);
    const n = Math.floor(10 + 90 * clamp(u / 1.8));
    for (let k = 0; k < n; k++) {
      const ang = -Math.PI * (0.1 + 0.8 * ((k * 0.618) % 1)), speed = 0.55 + ((k * 0.37) % 0.5);
      const ph = ((u * speed + k * 0.173) % 1);
      const R = 520 * (1 - ph) + 110;
      const x = sx + Math.cos(ang) * R, y = sy + Math.sin(ang) * R * 0.95;
      ctx.fillStyle = k % 7 === 0 ? INK : RED; ctx.globalAlpha = a0(ctx) * Math.min(1, ph * 4);
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    box(ctx, sx - 120, sy - 90, 240, 210, { fill: '#fff', stroke: INK, width: 4 });
    icon(ctx, 'server', sx - 70, sy - 70, 140, INK, 6);
    // a load gauge that runs into the red
    const g = clamp(u / 2.0), gy = sy + 190;
    txt(ctx, 'TRAFFIC', 140, gy - 16, { font: '500 24px Plex', color: GREY, spacing: 2 });
    box(ctx, 140, gy, 800, 40, { fill: '#fff', stroke: INK, r: 4 });
    ctx.fillStyle = g > 0.55 ? RED : INK; ctx.fillRect(144, gy + 4, 792 * Math.min(1, g * 1.2), 32);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(140 + 800 * 0.45, gy - 12); ctx.lineTo(140 + 800 * 0.45, gy + 52); ctx.stroke(); ctx.setLineDash([]);
    txt(ctx, 'NORMAL', 140 + 800 * 0.45, gy + 82, { font: '500 22px Plex', color: GREY, align: 'center' });
    // the phone says the app is down
    ctx.save(); ctx.globalAlpha *= s(1.7, 2.0);
    box(ctx, 760, sy - 470, 200, 340, { fill: '#fff', stroke: INK, width: 4, r: 26 });
    txt(ctx, 'BANKING', 860, sy - 380, { font: '800 26px Inter', align: 'center' });
    txt(ctx, 'UNAVAILABLE', 860, sy - 300, { font: '800 24px Inter', color: RED, align: 'center' });
    txt(ctx, 'try later', 860, sy - 262, { font: '600 24px Inter', color: GREY, align: 'center' });
    ctx.restore();
  },
  // copy the data out, then demand money not to publish it
  extortion(ctx, u, y0) {
    const s = (a, b) => ease(seg(u, a, b));
    const dx = 120, dy = y0 + 60;
    // the records store
    ctx.save(); ctx.globalAlpha *= s(0.05, 0.3);
    for (let k = 0; k < 3; k++) { box(ctx, dx, dy + k * 70, 300, 64, { fill: '#fff', stroke: INK, r: 30 }); }
    txt(ctx, 'RECORDS', dx + 150, dy + 260, { font: '700 30px Plex', align: 'center', color: GREY });
    ctx.restore();
    // files copied out one by one
    for (let k = 0; k < 4; k++) {
      const p = clamp((u - 0.5 - k * 0.22) / 0.7);
      if (p <= 0) continue;
      const x = lerp(dx + 200, 560 + k * 95, easeIO(p)), y = lerp(dy + 70, dy + 90, easeIO(p));
      icon(ctx, 'file', x, y, 90, p < 1 ? RED : INK, 7);
    }
    ctx.save(); ctx.globalAlpha *= s(0.5, 0.7);
    txt(ctx, 'COPIED', 700, dy + 30, { font: '700 26px Plex', color: RED, align: 'center', spacing: 2 });
    ctx.restore();
    // the demand note
    ctx.save(); ctx.globalAlpha *= s(1.6, 1.9);
    const ny = dy + 390;
    ctx.translate(540, ny + 140); ctx.rotate(-0.025 * s(1.6, 1.9)); ctx.translate(-540, -(ny + 140));
    box(ctx, 160, ny, 760, 280, { fill: '#fff', stroke: RED, width: 5, r: 4 });
    icon(ctx, 'lock', 200, ny + 50, 110, RED, 8);
    txt(ctx, 'PAY US,', 350, ny + 110, { font: '800 60px Inter', color: RED });
    txt(ctx, 'OR WE PUBLISH', 350, ny + 180, { font: '800 60px Inter', color: RED });
    txt(ctx, 'YOUR CUSTOMERS’ DATA', 350, ny + 232, { font: '600 30px Inter', color: GREY });
    ctx.restore();
  },
};
const a0 = (ctx) => 1;   // helper kept simple: alpha of the dots inside the flood (outer alpha applied by save/restore)

// ---------- checklist ----------
function checklist(ctx, t, a) {
  if (a <= 0) return;
  const [s0] = SEC.todo, u = t - s0;
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = RED; ctx.fillRect(80, 118, 18, 18);
  txt(ctx, 'IF YOUR DETAILS LEAKED', 112, 136, { font: '500 25px Plex', color: GREY, spacing: 3 });
  txt(ctx, 'WHAT TO DO', 76, 260, { font: '800 96px Inter', spacing: -2 });
  txt(ctx, 'TODAY', 76, 356, { font: '800 96px Inter', spacing: -2, color: RED });
  TODO.forEach((it, i) => {
    const ti = 0.5 + i * 1.6, y = 470 + i * 255;
    const sh = easeOut(seg(u, ti - 0.35, ti));
    ctx.save(); ctx.globalAlpha *= sh; ctx.translate((1 - sh) * 40, 0);
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(80, y, 76, 76);
    // the tick draws itself
    const p = seg(u, ti + 0.25, ti + 0.6);
    if (p > 0) {
      ctx.strokeStyle = RED; ctx.lineWidth = 11; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const pts = [[96, y + 40], [114, y + 60], [146, y + 18]];
      ctx.beginPath(); ctx.moveTo(...pts[0]);
      if (p < 0.4) ctx.lineTo(lerp(pts[0][0], pts[1][0], p / 0.4), lerp(pts[0][1], pts[1][1], p / 0.4));
      else { ctx.lineTo(...pts[1]); const q = (p - 0.4) / 0.6; ctx.lineTo(lerp(pts[1][0], pts[2][0], q), lerp(pts[1][1], pts[2][1], q)); }
      ctx.stroke();
    }
    it.head.forEach((l, k) => txt(ctx, l, 190, y + 36 + k * 54, { font: '800 48px Inter' }));
    txt(ctx, it.note, 190, y + 36 + it.head.length * 54 + 6, { font: '600 31px Inter', color: GREY });
    ctx.restore();
  });
  ctx.restore();
}

// ---------- ending ----------
function outro(ctx, t, a) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const y = 560;   // in the band between the counter and the map
  txt(ctx, OUTRO.ask.join(' '), 76, y, { font: '800 50px Inter' });
  // a small arrow pointing down to the comments
  const b = Math.sin(t * 9) * 5;
  arrow(ctx, 1000, y - 50 + b, 1000, y + 10 + b, { color: RED, width: 6, head: 22 });
  ctx.restore();
}

// ---------- the frame ----------
export function drawFrame(ctx, t) {
  t = ((t % DURATION) + DURATION) % DURATION;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, 1920);
  const cam = camera(t);
  const [h0, h1] = SEC.how, [d0, d1] = SEC.todo, [o0, o1] = SEC.outro;
  // the map fades out while we dive into the pin, and back in for the ending
  const mapA = t < h0 ? 1 : t < o0 ? 1 - ease(seg(t, h0 + 0.5, h0 + 1.0)) : ease(seg(t, o0 - 0.1, o0 + 0.4));
  drawGrid(ctx, cam, 1);
  if (mapA > 0) {
    ctx.save(); ctx.globalAlpha = mapA;
    drawLand(ctx, cam, { washes: washes(t) });
    drawCities(ctx, cam, cam.zoom < 2 ? 1 : 0);
    ctx.restore();
    drawPins(ctx, cam, t, mapA);
  }
  // header: title and counter in the hook, replay and ending
  const headA = t < h0 + 0.3 ? 1 - ease(seg(t, h0, h0 + 0.3)) : ease(seg(t, o0 + 0.5, o0 + 0.8));
  header(ctx, t, headA);
  dayRuler(ctx, t, t < SEC.replay[1] ? ease(seg(t, SEC.replay[0], SEC.replay[0] + 0.3)) * (1 - ease(seg(t, h0, h0 + 0.3))) : 0);
  if (t >= SEC.replay[0] && t < SEC.replay[1] + 0.1) ATTACKS.forEach((_, i) => card(ctx, cam, t, i));
  if (t >= h0 && t < h1 + 0.01) {
    const a = ease(seg(t, h0 + 0.7, h0 + 1.0)) * (1 - ease(seg(t, h1 - 0.25, h1)));
    howHeader(ctx, t, a);
    for (let j = 0; j < 4; j++) diagram(ctx, t, j);
  }
  if (t >= d0 && t < d1 + 0.01) checklist(ctx, t, ease(seg(t, d0, d0 + 0.3)) * (1 - ease(seg(t, d1 - 0.3, d1))));
  if (t >= o0) outro(ctx, t, ease(seg(t, o0 + 0.7, o0 + 1.0)) * (1 - ease(seg(t, o1 - 0.45, o1 - 0.2))));
  frameMarks(ctx);
}

// fixed moments for checkpoint stills (style test)
export const STILLS = {
  '1-map': 1.9,
  '2-attack-card': REPLAY_T[0] + CARD_LEN * 0.6,
  '3-how-phishing': DIA_T0 + DIA_LEN * 0.85,
  '4-checklist': SEC.todo[1] - 0.6,
};

// moments the sound lines up with (read by tools/music.js)
export const CUES = {
  hookPins: HOOK_T,
  cards: REPLAY_T,
  dive: SEC.how[0],
  diagrams: [0, 1, 2, 3].map((j) => DIA_T0 + j * DIA_LEN),
  ticks: TODO.map((_, i) => SEC.todo[0] + 0.5 + i * 1.6 + 0.25),
  rows: TODO.map((_, i) => SEC.todo[0] + 0.5 + i * 1.6 - 0.35),
  outro: SEC.outro[0],
  reset: SEC.outro[1] - 0.35,
};
