// The map: a simple projection of Australia (lon/lat -> screen), the coast, faint state lines,
// a faint lat/lon grid, city dots and the red wash. Everything is drawn as smooth vector lines.
export const K = Math.cos((27.5 * Math.PI) / 180);       // squash longitude so the shape looks right at Australia's middle latitude
export const LON0 = 133.5, LAT0 = -27.0;
export const CENTRE = [450, 1050];                       // where the camera's middle lands on screen
export const S0 = 860 / ((154 - 113) * K);               // pixels per degree of latitude at zoom 1 (whole country ~860 px wide, room for labels on the east coast)

let rings = [];
export async function loadMap() { rings = await (await fetch('assets/australia.json')).json(); }

export const plane = (lon, lat) => [(lon - LON0) * K, -(lat - LAT0)];
// cam: { lon, lat, zoom } = the point at the middle of the screen
export function proj(lon, lat, cam) {
  const [x, y] = plane(lon, lat), [cx, cy] = plane(cam.lon, cam.lat), s = S0 * cam.zoom;
  return [CENTRE[0] + (x - cx) * s, CENTRE[1] + (y - cy) * s];
}

export const CITIES = {
  Perth: [115.86, -31.95], Adelaide: [138.60, -34.93], Melbourne: [144.96, -37.81], Sydney: [151.21, -33.87],
  Brisbane: [153.03, -27.47], Hobart: [147.33, -42.88], Darwin: [130.84, -12.46], Canberra: [149.13, -35.28],
  Armidale: [151.67, -30.51],
};
// where each city's label sits: r = right of the dot, l = left, below = under it (in the sea),
// col = in a column at the right edge with a thin leader line (keeps the busy south-east readable)
const LABEL = { Perth: ['r'], Adelaide: ['l'], Melbourne: ['below'], Sydney: ['col', 1205], Brisbane: ['col', 1040], Hobart: ['r'], Darwin: ['r'], Canberra: ['col', 1262], Armidale: ['col', 1122] };
const COL_X = 905;
// state borders, approximate (most are straight lines of longitude/latitude; rivers simplified)
const STATES = [
  [[129, -14.9], [129, -31.7]],
  [[129, -26], [141, -26]],
  [[138, -16.6], [138, -26]],
  [[141, -26], [141, -38.05]],
  [[141, -29], [148.9, -29], [150.0, -28.6], [151.0, -28.9], [152.0, -28.5], [153.55, -28.17]],
  [[141, -34.03], [142.4, -34.75], [144.0, -35.75], [145.5, -35.95], [147.0, -36.05], [148.2, -36.8], [149.98, -37.5]],
];

function path(ctx, cam) {
  ctx.beginPath();
  for (const r of rings) {
    r.forEach(([lo, la], i) => { const [x, y] = proj(lo, la, cam); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.closePath();
  }
}

export function drawGrid(ctx, cam, a = 1) {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.strokeStyle = '#dedbd2'; ctx.lineWidth = 1.5;
  ctx.fillStyle = '#a9a59b'; ctx.font = '500 20px Plex'; ctx.letterSpacing = '1px';
  for (let lon = 100; lon <= 170; lon += 10) {
    const [x] = proj(lon, -27, cam);
    if (x < -10 || x > 1090) continue;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 1920); ctx.stroke();
  }
  for (let lat = 0; lat >= -60; lat -= 10) {
    const [, y] = proj(133, lat, cam);
    if (y < -10 || y > 1930) continue;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1080, y); ctx.stroke();
  }
  ctx.restore();
}

export function drawLand(ctx, cam, { states = 1, washes = [] } = {}) {
  ctx.save();
  // a soft offset shadow line gives the coast a printed feel
  path(ctx, cam);
  ctx.fillStyle = '#ffffff'; ctx.fill('evenodd');
  // red wash inside the land
  if (washes.length) {
    ctx.save(); path(ctx, cam); ctx.clip('evenodd');
    for (const w of washes) {
      const [x, y] = proj(w.lon, w.lat, cam), r = w.r * cam.zoom;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(222,45,38,${0.28 * w.a})`); g.addColorStop(0.55, `rgba(222,45,38,${0.12 * w.a})`); g.addColorStop(1, 'rgba(222,45,38,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    ctx.restore();
  }
  if (states > 0) {
    ctx.save(); ctx.globalAlpha = states; ctx.strokeStyle = '#b8b4aa'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]); ctx.lineCap = 'round';
    for (const s of STATES) { ctx.beginPath(); s.forEach(([lo, la], i) => { const [x, y] = proj(lo, la, cam); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); }
    ctx.restore();
  }
  path(ctx, cam);
  ctx.lineJoin = 'round'; ctx.strokeStyle = '#141414'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}

export function drawCities(ctx, cam, a = 1, only = null) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  for (const [name, [lo, la]] of Object.entries(CITIES)) {
    if (only && !only.includes(name)) continue;
    const [x, y] = proj(lo, la, cam);
    ctx.fillStyle = '#141414'; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
    ctx.font = '600 24px Inter'; ctx.letterSpacing = '1.5px'; ctx.textBaseline = 'middle';
    const [side, cy] = LABEL[name], label = name.toUpperCase();
    ctx.textAlign = side === 'l' ? 'right' : 'left';
    let lx = x + (side === 'l' ? -16 : 16), ly = y - 2;
    if (side === 'below') { ctx.textAlign = 'center'; lx = x + 30; ly = y + 52; }
    if (side === 'col') {
      lx = COL_X; ly = cy * 1;
      const [, yy] = proj(133.5, -27, cam); ly = yy + (cy - 1050) * cam.zoom;   // follow the map if it moves
      ctx.strokeStyle = '#8d897f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.lineTo(COL_X - 34, ly); ctx.lineTo(COL_X - 10, ly); ctx.stroke();
    }
    ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineJoin = 'round'; ctx.strokeText(label, lx, ly);
    ctx.fillStyle = '#3a3a3a'; ctx.fillText(label, lx, ly);
  }
  ctx.restore();
}
