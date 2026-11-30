// The battleground's layout as plain data: bases, capture points, river, roads, spawns.
// Red's half is Blue's half turned 180 degrees about the centre (x, z) -> (-x, -z),
// so neither side has an easier map. Blue is in the south (+z), Red in the north (-z).
//
// Distances: bases 4.5 km apart (gate to gate 4.1 km); the nearest capture point is under
// 1 km from each base; the centre town is about 2.2 km by road from each base gate.

export const WORLD = {
  size: 20000,
  fineSize: 6000,
  fineCell: 5,
  coarseCell: 40,
  waterY: 12,
};

// Ground units stay inside this box (jets have the whole 20 km).
export const GROUND_BOUNDS = { x: 2300, z: 2900 };

export const TEAMS = [
  { name: 'Blue', color: 0x3f6fb5 },
  { name: 'Red', color: 0xc0463e },
];

export function mirror(p) {
  return { x: -p.x, z: -p.z };
}

function mirrorYaw(yaw) {
  return yaw + Math.PI;
}

// ---------- bases ----------

function blueBase() {
  return {
    team: 0,
    center: { x: 0, z: 2250 },
    gate: { x: 0, z: 2030 },
    core: { x0: -280, x1: 280, z0: 2030, z1: 2380 },
    apron: { x0: -320, x1: 320, z0: 2380, z1: 2575 },
    runway: { x0: -950, x1: 950, z: 2610, width: 45 },
  };
}

function mirrorRect(r) {
  return { x0: -r.x1, x1: -r.x0, z0: -r.z1, z1: -r.z0 };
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
  };
}

export const BASES = [blueBase(), redBase()];

// ---------- capture points ----------

export const POINTS = [
  { id: 'A', name: 'Ashford', x: -450, z: 1350, radius: 40, kind: 'village', start: 0 },
  { id: 'B', name: 'Bramley', x: -1350, z: 250, radius: 40, kind: 'village', start: -1 },
  { id: 'C', name: 'Millbridge', x: 0, z: 0, radius: 60, kind: 'town', start: -1 },
  { id: 'D', name: 'Dunmore', x: 1350, z: -250, radius: 40, kind: 'village', start: -1 },
  { id: 'E', name: 'Elmsworth', x: 450, z: -1350, radius: 40, kind: 'village', start: 1 },
];

// ---------- river (west to east, through the centre) ----------

const RIVER_WEST = [
  { x: -10200, z: 2200 },
  { x: -6500, z: 1600 },
  { x: -4200, z: 1150 },
  { x: -3000, z: 800 },
  { x: -2200, z: 480 },
  { x: -1700, z: 120 },
  { x: -1100, z: -150 },
  { x: -500, z: 80 },
];

export const RIVER = {
  control: [
    ...RIVER_WEST,
    { x: 0, z: 0 },
    ...RIVER_WEST.slice().reverse().map(mirror),
  ],
  halfWidth: 18,
  bankWidth: 10,
  depth: 2.6,
  valley: 180,
};

// ---------- roads ----------
// Each road is a list of control points; `mirror: true` roads get a Red copy.
// Where a road crosses the river it becomes a bridge automatically.

export const ROADS = [
  {
    id: 'blue-gate-A',
    mirror: true,
    width: 8,
    pts: [
      { x: 0, z: 2030 },
      { x: -120, z: 1800 },
      { x: -320, z: 1550 },
      { x: -450, z: 1350 },
    ],
  },
  {
    id: 'A-C',
    mirror: true,
    width: 8,
    pts: [
      { x: -450, z: 1350 },
      { x: -380, z: 1000 },
      { x: -200, z: 620 },
      { x: -50, z: 260 },
      { x: 0, z: 110 },
    ],
  },
  {
    id: 'C-bridge',
    mirror: false,
    width: 8,
    pts: [
      { x: 0, z: 110 },
      { x: 0, z: 40 },
      { x: 0, z: -40 },
      { x: 0, z: -110 },
    ],
  },
  {
    id: 'A-B',
    mirror: true,
    width: 8,
    pts: [
      { x: -450, z: 1350 },
      { x: -760, z: 1060 },
      { x: -1120, z: 700 },
      { x: -1350, z: 250 },
    ],
  },
  {
    id: 'B-C',
    mirror: true,
    width: 8,
    pts: [
      { x: -1350, z: 250 },
      { x: -900, z: 330 },
      { x: -450, z: 270 },
      { x: -140, z: 150 },
      { x: 0, z: 110 },
    ],
  },
  {
    id: 'B-bridge-red-gate',
    mirror: true,
    width: 8,
    pts: [
      { x: -1350, z: 250 },
      { x: -1345, z: 120 },
      { x: -1400, z: -15 },
      { x: -1455, z: -150 },
      { x: -1260, z: -650 },
      { x: -800, z: -1300 },
      { x: -350, z: -1820 },
      { x: 0, z: -2030 },
    ],
  },
];

// A dirt track across the ford between Bramley and Millbridge (and its mirror image).
ROADS.push({
  id: 'ford-track',
  mirror: true,
  width: 5,
  track: true,
  pts: [
    // Starts and ends exactly on the roads it joins.
    { x: -734.08, z: 321.4 },
    { x: -716, z: 160 },
    { x: -700, z: 3 },
    { x: -745, z: -170 },
    { x: -960, z: -420 },
    { x: -1259.51, z: -650.84 },
  ],
});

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

// ---------- fords, woods, the industrial yard, landmarks ----------
// Fords: shallow gravel crossings (about 0.75 m of water) where vehicles and soldiers can wade.
const FORDS_BLUE = [{ x: -700 }, { x: -2050 }];
export const FORDS = [...FORDS_BLUE, ...FORDS_BLUE.map((f) => ({ x: -f.x }))];

// Big woods: rotated rectangles (centre, half sizes, angle).
const WOODS_BLUE = [
  { x: -1750, z: 1150, hw: 220, hd: 140, ang: 0.3 },
  { x: 350, z: 1150, hw: 180, hd: 120, ang: -0.2 },
];
export const WOODS = [...WOODS_BLUE, ...WOODS_BLUE.map((w) => ({ ...w, x: -w.x, z: -w.z }))];

// Industrial yard on each side's flank: factory, warehouses, chimney, a railway siding.
const INDUSTRY_BLUE = { x: 950, z: 1650, hw: 110, hd: 60, ang: 0 };
export const INDUSTRY = [INDUSTRY_BLUE, { ...INDUSTRY_BLUE, x: -INDUSTRY_BLUE.x, z: -INDUSTRY_BLUE.z }];

// Landmarks you can spot from anywhere (Blue's; Red gets the same turned round).
export const LANDMARKS_BLUE = [
  { kind: 'windmill', x: -1400, z: 790 },
  { kind: 'watertower', x: -540, z: 1440 },
  { kind: 'mast', x: 1100, z: 1080 },
  { kind: 'manor', x: -1700, z: 1880 },
];

// ---------- spawns ----------
// yaw: 0 faces north (-z). Blue faces north, Red faces south.

function blueSpawns() {
  const s = [];
  for (let i = -1; i <= 1; i++) {
    s.push({ team: 0, type: 'infantry', x: i * 6, z: 2150, yaw: 0, radius: 2 });
  }
  for (let i = 0; i < 4; i++) {
    s.push({ team: 0, type: 'humvee', x: -170 + i * 30, z: 2230, yaw: 0, radius: 4 });
    s.push({ team: 0, type: 'tank', x: 80 + i * 30, z: 2230, yaw: 0, radius: 5 });
  }
  s.push({ team: 0, type: 'jet', x: -900, z: 2598, yaw: -Math.PI / 2, radius: 12 });
  s.push({ team: 0, type: 'jet', x: -870, z: 2622, yaw: -Math.PI / 2, radius: 12 });
  return s;
}

export const SPAWNS = [
  ...blueSpawns(),
  ...blueSpawns().map((s) => ({ ...s, team: 1, ...mirror(s), yaw: mirrorYaw(s.yaw) })),
];

// Infantry spawn spots at each capture point (used once a team holds it). Like everything
// else they are point-symmetric: Red's points get Blue's spots turned round.
function pointSpawns(p) {
  if (p.kind === 'town') {
    // The town sits on the river: spots on each bank.
    return [
      { x: -40, z: 85 },
      { x: 75, z: 70 },
      { x: 40, z: -85 },
      { x: -75, z: -70 },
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
