// Model sheets: fixed views of every model, to check them before any timing exists.
//   node tools/render.js sheets   ->   out/sheets/*.png
const P = (o = {}) => ({ pos: [0, 0, 0], rot: [0, 0, 0], ...o });
const SUN = [0.75, 0.55, 0.45];                     // for the probe sheets: light from above the dish
export const SHEETS = [
  { name: '01-probe-alone', caption: 'OPENING: A TINY PROBE, ALONE IN BLACK SPACE', probe: P({ rot: [0, 30, -20] }), cam: { pos: [26, 9, 64], look: [0, -2, 0], fov: 26 }, light: SUN, space: {} },
  { name: '02-probe-whole', caption: 'VOYAGER 1: THE WHOLE PROBE WITH ITS 13 M BOOM', probe: P({ rot: [0, 20, 0] }), cam: { pos: [9, 5, 21], look: [-2.2, -2, -2], fov: 52 }, light: SUN, space: {} },
  { name: '03-probe-dish', caption: 'THE 3.7 M DISH, ALWAYS POINTED AT EARTH', probe: P({ rot: [0, 30, 0] }), cam: { pos: [3.5, 8.5, 6], look: [0, 0.4, 0], fov: 46 }, light: SUN, space: {} },
  { name: '04-probe-side', caption: 'SIDE VIEW: DISH, BUS, SCIENCE BOOM (RIGHT), POWER (LEFT)', probe: P(), cam: { pos: [0, 0.6, 12], look: [0, 0.1, 0], fov: 40, roll: 0 }, light: [0.3, 0.6, 0.8], space: {} },
  { name: '05-probe-record-side', caption: 'THE GOLDEN RECORD, BOLTED TO THE SIDE', probe: P(), cam: { pos: [-2.4, 0.6, 3.3], look: [-0.55, 0.05, 0.75], fov: 46 }, light: [-0.6, 0.5, 0.7], space: {} },
  { name: '06-probe-cameras', caption: 'THE SCAN PLATFORM: CAMERAS AND SENSORS', probe: P(), cam: { pos: [5.2, 0.9, 3.6], look: [3.4, -0.35, 0.9], fov: 44 }, light: [0.5, 0.6, 0.7], space: {} },
  { name: '07-probe-power', caption: 'THREE NUCLEAR POWER UNITS (RTGS) ON THEIR BOOM', probe: P(), cam: { pos: [-2.6, 0.9, 3.4], look: [-2.4, -0.4, -0.15], fov: 44 }, light: [-0.3, 0.6, 0.8], space: {} },
  { name: '08-record-closed', caption: 'THE RECORD (CLOSED): HOW-TO-PLAY DRAWINGS', record: P({ open: 0 }), cam: { pos: [0, 5.2, 2.2], look: [0, 0.2, 0.15], fov: 40 }, light: [0.3, 0.9, 0.4], tol: 0.04, space: {} },
  { name: '09-record-open', caption: 'THE RECORD (OPEN): GOLD-PLATED, 30 CM ACROSS', record: P({ open: 1 }), cam: { pos: [0, 4.6, 3.6], look: [0, 0.3, -0.3], fov: 44 }, light: [0.3, 0.9, 0.4], tol: 0.04, space: {} },
  { name: '10-launch-1977', caption: '1977: THE LAUNCH (OLD-FILM LOOK)', launch: { t: 4.6 }, cam: { pos: [22, 12, 128], look: [-3, 26, 0], fov: 44 }, light: [0.6, 0.45, 0.4], ambient: 1, old: 1, tol: 1 },
  { name: '11-launch-pad', caption: '1977: ON THE PAD, SECONDS BEFORE', launch: { t: 0 }, cam: { pos: [12, 2, 58], look: [-4, 28, 0], fov: 50 }, light: [0.6, 0.45, 0.4], ambient: 1, old: 1, tol: 1 },
  { name: '12-jupiter', caption: 'JUPITER, MARCH 1979 (WITH IO AND EUROPA)', jupiter: { pos: [0, 0, 0], scale: 700, spin: 0.3, sun: [1, 0.05, 0.65], io: [1.25, 0.05, 1.2], europa: [-1.1, -0.2, 1.6] }, cam: { pos: [0, 120, 3500], look: [0, 0, 0], fov: 40 }, space: {} },
  { name: '13-jupiter-flyby', caption: 'THE PROBE SWINGS PAST JUPITER', jupiter: { pos: [0, 0, 0], scale: 700, spin: 1.2, sun: [0.9, 0.2, 0.5] }, probe: P({ pos: [260, 120, 800], rot: [10, -40, -30] }), cam: { pos: [267, 126, 818], look: [150, 60, 400], fov: 50 }, light: [0.9, 0.2, 0.5], space: {} },
  { name: '14-saturn', caption: 'SATURN, NOVEMBER 1980 (WITH TITAN)', saturn: { pos: [0, 0, 0], scale: 600, sun: [0.7, 0.35, 0.6], titan: [-2.5, 0.35, 1.2] }, cam: { pos: [0, 1500, 7200], look: [0, -60, 0], fov: 40, roll: -14 }, space: {} },
  { name: '15-saturn-flyby', caption: 'THE PROBE SWINGS PAST SATURN', saturn: { pos: [0, 0, 0], scale: 600, sun: [0.7, 0.35, 0.6] }, probe: P({ pos: [500, 520, 1700], rot: [0, 60, 20] }), cam: { pos: [506, 527, 1714], look: [0, 0, 0], fov: 54, roll: -14 }, light: [0.7, 0.35, 0.6], space: {} },
  { name: '16-starfield', caption: 'DEEP SPACE: REAL-LOOKING STARS, NO GLOW', cam: { pos: [0, 0, 0], look: [1, 0.25, 0.3], fov: 40 }, space: {} },
  { name: '17-milky-way', caption: 'LOOKING ALONG THE MILKY WAY', cam: { pos: [0, 0, 0], look: [0.92, -0.4, 0], fov: 40 }, space: {} },
  { name: '18-sun-far-behind', caption: 'THE SUN FROM 26 BILLION KM: JUST THE BRIGHTEST STAR', probe: P({ pos: [0, 0, -18], rot: [70, 0, 0] }), cam: { pos: [0, 0, 0], look: [0.05, 0.1, -1], fov: 40 }, light: [0.05, 0.1, -1], space: { sunDir: [0.08, 0.32, -1] } },
  { name: '19-far-star', caption: 'IN ABOUT 40,000 YEARS: A RED DWARF STAR', dwarf: { pos: [0, 30, -400], scale: 7 }, probe: P({ pos: [-2, -4, -16], rot: [20, 40, -60] }), cam: { pos: [0, 0, 0], look: [0, 0.03, -1], fov: 40 }, light: [0.05, 0.1, -1], space: {} },
].map((s) => ({ clock: 1.3, ...s }));
if (typeof location !== 'undefined' && location.search.includes('debug')) SHEETS.push(
  { name: 'dbg-front', caption: 'FRONT', launch: { t: 0 }, cam: { pos: [0, 25, 120], look: [0, 25, 0], fov: 30 }, light: [0.6, 0.45, 0.4], ambient: 1, tol: 1, clock: 1 },
  { name: 'dbg-side', caption: 'SIDE', launch: { t: 0 }, cam: { pos: [120, 25, 0.1], look: [0, 25, 0], fov: 30 }, light: [0.6, 0.45, 0.4], ambient: 1, tol: 1, clock: 1 },
  { name: 'dbg-top', caption: 'TOP', launch: { t: 0 }, cam: { pos: [0.1, 140, 0.1], look: [0, 0, 0], fov: 20 }, light: [0.6, 0.45, 0.4], ambient: 1, tol: 1, clock: 1 });
