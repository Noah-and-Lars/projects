// The desert map's layout as plain data: coastline, bases, capture points, wadis, roads, spawns.
//
// The fight is on an isthmus: a strip of desert about 3.5 km wide with the sea on both sides,
// widening into open desert to the north and south (the jets' room). Blue's base is in the
// south (+z), Red's in the north (-z). Like the battleground, Red's half is Blue's turned
// 180 degrees about the centre, (x, z) -> (-x, -z), so neither side has an easier map.
//
// Distances: bases 2.66 km apart; the nearest capture point is about 0.7 km by road from each
// base gate, the old town in the centre about 1.4 km.

export const WORLD = {
  size: 20000,
  fineSize: 4800,
  fineCell: 5,
  coarseCell: 40,
  seaY: 0,
};

// Ground units stay inside this box (it reaches out over the sea on both sides).
export const GROUND_BOUNDS = { x: 2000, z: 1850 };

export const TEAMS = [
  { name: 'Blue', color: 0x3f6fb5 },
  { name: 'Red', color: 0xc0463e },
];

export function mirror(p) {
  return { x: -p.x, z: -p.z };
}

function mirrorRect(r) {
  return { x0: -r.x1, x1: -r.x0, z0: -r.z1, z1: -r.z0 };
}

// ---------- the coastline ----------
// The east coast is x = eastCoast(z); the west coast is x = -eastCoast(-z), which makes the
// land point-symmetric. A bay cuts into the east coast at z = -250 (Red's side), so the west
// coast has one at z = +250 (Blue's side): each bay holds a port.

export const COAST = {
  width: 1900, // half-width of the isthmus at its narrowest
  widen: 0.00012, // how fast it opens out to the north and south
  bayZ: -250,
  bayDepth: 520,
  bayWidth: 380,
};

export function bayWeight(z) {
  const t = (z - COAST.bayZ) / COAST.bayWidth;
  return Math.exp(-t * t);
}

export function eastCoast(z) {
  const b = bayWeight(z);
  const wiggle = 140 * Math.sin(z / 870 + 0.4) + 70 * Math.sin(z / 330 + 2.1) + 25 * Math.sin(z / 120);
  return COAST.width + COAST.widen * z * z + wiggle * (1 - b) - COAST.bayDepth * b;
}

export function westCoast(z) {
  return -eastCoast(-z);
}

// ---------- bases ----------

function blueBase() {
  return {
    team: 0,
    center: { x: 0, z: 1330 },
    gate: { x: 0, z: 1150 },
    core: { x0: -260, x1: 260, z0: 1150, z1: 1460 },
    apron: { x0: -300, x1: 300, z0: 1460, z1: 1580 },
    runway: { x0: -575, x1: 575, z: 1625, width: 42 },
    depot: { x: 0, z: 1385, w: 380, d: 90 },
  };
}

function redBase() {
  const b = blueBase();
  return {
    team: 1,
    center: mirror(b.center),
    gate: mirror(b.gate),
    core: mirrorRect(b.core),
    apron: mirrorRect(b.apron),
    runway: { x0: -b.runway.x1, x1: -b.runway.x0, z: -b.runway.z, width: b.runway.width },
    depot: { ...b.depot, ...mirror(b.depot) },
  };
}

export const BASES = [blueBase(), redBase()];

// ---------- capture points ----------
// Names are made up. A and E are oasis villages near each base, B and D the ports in the
// bays, C the walled old town on its hill in the middle.

export const POINTS = [
  { id: 'A', name: 'Palm Wells', x: -520, z: 640, radius: 40, kind: 'village', start: 0 },
  { id: 'B', name: 'West Harbour', x: -1180, z: 250, radius: 45, kind: 'port', start: -1 },
  { id: 'C', name: 'Old Town', x: 0, z: 0, radius: 60, kind: 'town', start: -1 },
  { id: 'D', name: 'East Harbour', x: 1180, z: -250, radius: 45, kind: 'port', start: -1 },
  { id: 'E', name: 'Date Grove', x: 520, z: -640, radius: 40, kind: 'village', start: 1 },
];

// The flat quay at each port reaches out into its bay (Blue's half: the west bay).
const PORT_BLUE = { x0: -1470, x1: -1130, z0: 110, z1: 390, level: 2.4 };
export const PORTS = [PORT_BLUE, { ...mirrorRect(PORT_BLUE), level: PORT_BLUE.level }];

// The old town sits on a flat-topped hill this much above the land round it.
export const TOWN = { radius: 150, fade: 190, rise: 16 };

// ---------- ridges and wadis (Blue's; Red gets the same turned round) ----------

export const RIDGES_BLUE = [
  // The ridge outpost: looks over the old town and the road to East Harbour.
  { ax: 350, az: 520, bx: 1050, bz: 250, h: 22, w: 105 },
  // A long rocky rise on Blue's west flank, behind Palm Wells.
  { ax: -1300, az: 1050, bx: -800, bz: 1380, h: 18, w: 125 },
  // A low spur north of the base: cover for the first push.
  { ax: 250, az: 980, bx: 650, bz: 820, h: 9, w: 90 },
];

// Dry river beds: about 3.5 m deep, cover for tanks and soldiers, running down to the sea.
// Roads dip through them (no bridges).
const WADI_BLUE = [
  { x: 1150, z: 1500 },
  { x: 800, z: 1060 },
  { x: 350, z: 720 },
  { x: -150, z: 430 },
  { x: -700, z: 380 },
  { x: -1150, z: 480 },
  { x: -1650, z: 560 },
];

export const WADIS = [WADI_BLUE, WADI_BLUE.map(mirror)];
export const WADI = { floor: 11, bank: 16, depth: 3.6 };

// The refinery on each side's flank (buildings come in a later phase; the ground is levelled).
const REFINERY_BLUE = { x: 1000, z: 950, hw: 120, hd: 70 };
export const REFINERIES = [REFINERY_BLUE, { ...REFINERY_BLUE, x: -REFINERY_BLUE.x, z: -REFINERY_BLUE.z }];

// ---------- roads ----------
// Each road is a list of control points; `mirror: true` roads get a Red copy.
// Roads meet at their end points (the old town's four streets meet in its square at 0, 0).

export const ROADS = [
  {
    id: 'blue-gate-A',
    mirror: true,
    width: 8,
    pts: [
      { x: 0, z: 1150 },
      { x: -150, z: 980 },
      { x: -380, z: 780 },
      { x: -520, z: 640 },
    ],
  },
  {
    id: 'A-C',
    mirror: true,
    width: 8,
    pts: [
      { x: -520, z: 640 },
      { x: -430, z: 420 },
      { x: -250, z: 240 },
      { x: -70, z: 150 },
      { x: 0, z: 120 },
    ],
  },
  {
    id: 'town-south',
    mirror: true,
    width: 8,
    pts: [
      { x: 0, z: 0 },
      { x: 0, z: 60 },
      { x: 0, z: 120 },
    ],
  },
  {
    id: 'town-west',
    mirror: true,
    width: 8,
    pts: [
      { x: 0, z: 0 },
      { x: -60, z: 0 },
      { x: -120, z: 0 },
    ],
  },
  {
    id: 'A-B',
    mirror: true,
    width: 8,
    pts: [
      { x: -520, z: 640 },
      { x: -800, z: 530 },
      { x: -1010, z: 380 },
      { x: -1180, z: 250 },
    ],
  },
  {
    id: 'B-C',
    mirror: true,
    width: 8,
    pts: [
      { x: -1180, z: 250 },
      { x: -860, z: 150 },
      { x: -450, z: 40 },
      { x: -120, z: 0 },
    ],
  },
  {
    // Up the west coast from West Harbour to Red's gate (and its copy up the east coast).
    id: 'B-red-gate',
    mirror: true,
    width: 8,
    pts: [
      { x: -1180, z: 250 },
      { x: -1260, z: -150 },
      { x: -1060, z: -650 },
      { x: -600, z: -1000 },
      { x: 0, z: -1150 },
    ],
  },
];

export function allRoads() {
  const out = [];
  for (const r of ROADS) {
    out.push({ id: r.id, width: r.width, team: 0, pts: r.pts, track: !!r.track });
    if (r.mirror) {
      out.push({ id: r.id + '-red', width: r.width, team: 1, pts: r.pts.map(mirror), track: !!r.track });
    }
  }
  return out;
}

// ---------- spawns ----------
// yaw: 0 faces north (-z). Blue faces north, Red faces south.

function blueSpawns() {
  const b = BASES[0];
  const s = [];
  for (let i = -1; i <= 1; i++) {
    s.push({ team: 0, type: 'infantry', x: i * 6, z: 1250, yaw: 0, radius: 2 });
  }
  for (let i = 0; i < 4; i++) {
    s.push({ team: 0, type: 'humvee', x: -170 + i * 30, z: b.depot.z, yaw: 0, radius: 4 });
    s.push({ team: 0, type: 'tank', x: 80 + i * 30, z: b.depot.z, yaw: 0, radius: 5 });
  }
  // Jets at the west end of the runway, facing east.
  s.push({ team: 0, type: 'jet', x: -540, z: b.runway.z - 10, yaw: -Math.PI / 2, radius: 12 });
  s.push({ team: 0, type: 'jet', x: -510, z: b.runway.z + 10, yaw: -Math.PI / 2, radius: 12 });
  return s;
}

export const SPAWNS = [
  ...blueSpawns(),
  ...blueSpawns().map((s) => ({ ...s, team: 1, ...mirror(s), yaw: s.yaw + Math.PI })),
];

// Infantry spawn spots at each capture point (used once a team holds it), point-symmetric.
function pointSpawns(p) {
  if (p.kind === 'town') {
    return [
      { x: -45, z: 55 },
      { x: 55, z: 45 },
      { x: 45, z: -55 },
      { x: -55, z: -45 },
    ];
  }
  if (p.kind === 'port') {
    // On the quay and the land behind it (Blue's port faces west).
    return [
      { x: p.x - 120, z: p.z - 70 },
      { x: p.x - 150, z: p.z + 60 },
      { x: p.x + 40, z: p.z + 60 },
    ];
  }
  return [0, 1, 2].map((k) => {
    const a = (k / 3) * Math.PI * 2 + 0.6;
    return { x: p.x + Math.cos(a) * 55, z: p.z + Math.sin(a) * 55 };
  });
}

const POINT_MIRROR = { D: 'B', E: 'A' };

export const POINT_SPAWNS = POINTS.flatMap((p) => {
  const src = POINT_MIRROR[p.id] ? POINTS.find((q) => q.id === POINT_MIRROR[p.id]) : p;
  const spots = pointSpawns(src).map((s) => (src === p ? s : mirror(s)));
  return spots.map((s) => ({ point: p.id, type: 'infantry', x: s.x, z: s.z, radius: 2 }));
});

// Typical speeds for the contact-time estimate (metres per second, on roads).
export const TRAVEL = { humvee: 25, tank: 12.5, infantry: 4.5 };
