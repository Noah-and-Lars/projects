// The two galaxies, made of particles, and the crash between them.
//
// Each galaxy is a few tens of thousands of "tracer" particles: stars (most of them), pink star-forming
// clouds along the arms, and dark dust that dims the light behind it. They are laid out like the real
// galaxies (the Milky Way: a barred spiral; Andromeda: bigger, with a big bright middle, a dusty ring and
// two small companion galaxies) and set spinning at the right speed for where they sit.
//
// The crash is a "restricted" simulation, the classic way of showing galaxy mergers (Toomre & Toomre, 1972):
// each galaxy's dark matter halo is a smooth pull centred on the galaxy; the two centres pull on each other
// and slowly lose speed to friction when they overlap (so they fall back together and merge); every star
// simply follows the pull of both centres. Stars never pull on, or hit, each other - which is also the truth:
// they are far too far apart.
//
// Units: 1 length unit = 1 kiloparsec (about 3,260 light-years). 1 time unit is about 10 million years.
// No THREE.js in here, so tools can run it in plain Node too.

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const TAU = Math.PI * 2;

// Kinds of particle (the colour and the job)
export const KIND = { star: 0, young: 1, cloud: 2, dust: 3, core: 4 };

/** The halo's pull towards its centre: a flat rotation curve (speed v0) outside a soft core rc, falling off past rt. */
function pull(dx, dy, dz, g) {
  const r2 = dx * dx + dy * dy + dz * dz;
  let k = (g.v0 * g.v0) / (r2 + g.rc * g.rc);
  if (r2 > g.rt * g.rt) k *= g.rt / Math.sqrt(r2);
  return k;
}
/** Circular speed at radius r (what a star needs to orbit) */
function vcirc(r, g) { const k = pull(r, 0, 0, g); return Math.sqrt(k) * r; }

/**
 * Builds one galaxy in its own frame (the disc lies flat in x-z, it spins about +y).
 * Returns plain arrays: position, velocity, colour (rgb, brightness built in), kind.
 */
function makeGalaxy(o) {
  const r = rng(o.seed);
  const gauss = () => { let u = 0; for (let i = 0; i < 4; i++) u += r(); return (u - 2) * 1.73; };
  const P = [], V = [], C = [], K = [];
  const add = (x, y, z, col, kind, spin = 1, vscale = 1) => {
    const rr = Math.hypot(x, z) || 1e-3;
    const v = vcirc(rr, o.halo) * spin * vscale;
    // counter-clockwise seen from +y; a little random motion keeps it from looking machine-made
    P.push(x, y, z);
    V.push(-z / rr * v + gauss() * 0.04, gauss() * 0.02, x / rr * v + gauss() * 0.04);
    C.push(col[0], col[1], col[2]); K.push(kind);
  };
  const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const armTheta = (rr, a) => a.phase - Math.log(rr / a.r0) / Math.tan(a.pitch);     // trailing log spiral
  const expR = (scale, max, min = 0) => { for (;;) { const x = -scale * Math.log(1 - r() * 0.9999); if (x < max && x > min) return x; } };

  // ---- the bulge (and the bar): old, warm-coloured stars, crowded towards the middle ----
  for (let i = 0; i < o.nBulge; i++) {
    let x, y, z;
    const rr = Math.pow(r(), 2.2) * o.bulgeR;
    const th = r() * TAU, ph = Math.acos(r() * 2 - 1);
    x = rr * Math.sin(ph) * Math.cos(th); y = rr * Math.cos(ph) * o.bulgeFlat; z = rr * Math.sin(ph) * Math.sin(th);
    if (o.bar && i % 4 !== 0) {
      // the bar: a long box of stars through the middle
      x = (r() - r()) * o.bar.len * 1.15; y = gauss() * 0.3 * (1 - 0.6 * Math.abs(x) / o.bar.len); z = gauss() * o.bar.len * o.bar.w * (1 - 0.65 * Math.abs(x) / o.bar.len);
      const c = Math.cos(o.bar.angle), s = Math.sin(o.bar.angle); [x, z] = [x * c - z * s, x * s + z * c];
    }
    const warm = (0.75 + r() * 0.35) * o.bulgeGlow * (o.bar ? (i % 4 !== 0 ? o.bar.glow : 2.2) : 1);
    add(x, y, z, tint(o.colBulge, warm), Math.hypot(x, y, z) < o.bulgeR * 0.12 ? KIND.core : KIND.star, 1, 0.85);
  }
  // ---- the disc: older stars spread evenly, younger blue stars crowded into the arms ----
  for (let i = 0; i < o.nDisc; i++) {
    const onArm = r() < o.armShare;
    const rMin = onArm ? o.armMin ?? o.rMin : o.rMin;
    let rr = expR(o.scale, o.rMax, rMin);
    while (r() > Math.min(1, (rr - rMin) / 3 + 0.15)) rr = expR(o.scale, o.rMax, rMin);      // thin out right at the inner edge
    let th;
    if (onArm) {
      const a = o.arms[Math.floor(Math.pow(r(), o.armBias ?? 1) * o.arms.length)];
      th = armTheta(rr, a) + gauss() * (o.armWidth / Math.max(rr, 2)) * (a.weak ? 1.6 : 1);
    } else th = r() * TAU;
    const x = rr * Math.cos(th), z = rr * Math.sin(th), y = gauss() * o.thick;
    if (onArm && r() < 0.62) add(x, y * 0.6, z, tint(o.colYoung, 1.0 + r() * 0.6), KIND.young);
    else add(x, y, z, tint(o.colOld, 0.55 + r() * 0.4), KIND.star);
  }
  // ---- pink star-forming clouds, in knots along the arms ----
  for (let k = 0; k < o.nClouds; k++) {
    const a = o.arms[k % o.arms.length];
    const rr = o.rMin + 1 + r() * (o.rMax * 0.75 - o.rMin);
    const th = armTheta(rr, a) + gauss() * 0.06;
    const cx = rr * Math.cos(th), cz = rr * Math.sin(th);
    for (let j = 0; j < 9; j++) add(cx + gauss() * 0.18, gauss() * 0.05, cz + gauss() * 0.18, tint(o.colCloud, 0.9 + r() * 0.3), KIND.cloud);
  }
  // ---- dust: dark lanes along the inside edge of each arm (and the ring, for Andromeda) ----
  for (let i = 0; i < o.nDust; i++) {
    let x, z;
    if (o.ring && r() < o.ring.share) {
      const rr = o.ring.r + gauss() * o.ring.w, th = r() * TAU;
      x = rr * Math.cos(th) * (1 + 0.06 * Math.sin(th * 2)); z = rr * Math.sin(th);
    } else {
      const a = o.arms[Math.floor(r() * o.arms.length)];
      if (a.weak && r() < 0.6) continue;
      const rr = o.rMin + 0.5 + Math.pow(r(), 0.9) * (o.rMax * 0.7);
      const th = armTheta(rr, a) + o.dustLead / Math.max(rr, 2) + gauss() * 0.45 / Math.max(rr, 2);
      if (Math.sin(th * 7 + rr * 1.3) + Math.sin(rr * 2.9) > 0.9) continue;      // patchy, not a drawn line
      x = rr * Math.cos(th); z = rr * Math.sin(th);
    }
    add(x, gauss() * o.thick * 0.4, z, [0, 0, 0], KIND.dust);
  }
  // ---- companion galaxies (Andromeda's two small neighbours) ----
  for (const c of o.companions ?? []) {
    for (let i = 0; i < c.n; i++) {
      const rr = Math.pow(r(), 1.8) * c.r, th = r() * TAU, ph = Math.acos(r() * 2 - 1);
      const x = c.at[0] + rr * Math.sin(ph) * Math.cos(th) * c.stretch, y = c.at[1] + rr * Math.cos(ph), z = c.at[2] + rr * Math.sin(ph) * Math.sin(th);
      // the companion swings round the big galaxy at the circular speed for its distance
      const cr = Math.hypot(c.at[0], c.at[2]) || 1, cv = vcirc(cr, o.halo);
      P.push(x, y, z); V.push(-c.at[2] / cr * cv, 0, c.at[0] / cr * cv); C.push(...tint(o.colBulge, 0.7 + r() * 0.4)); K.push(KIND.star);
    }
  }
  return { P, V, C, K };
}

// ---- the two galaxies, with real sizes (kiloparsecs) ----
export const MW = {
  name: 'milky way', seed: 11,
  halo: { v0: 1.0, rc: 6, rt: 10 },
  nBulge: 8000, nDisc: 23000, nClouds: 70, nDust: 7000,
  bulgeR: 2.2, bulgeFlat: 0.6, bulgeGlow: 0.5, bar: { len: 4.4, w: 0.2, angle: 0.45, glow: 1.5 },
  scale: 3.8, rMin: 3.2, rMax: 15, thick: 0.18, armShare: 0.66, armWidth: 1.1, dustLead: 0.7, armMin: 3.6,
  arms: [
    { phase: 0.45, r0: 4.4, pitch: 0.3 },
    { phase: 0.45 + Math.PI, r0: 4.4, pitch: 0.3 },
    { phase: 0.45 + Math.PI / 2, r0: 5.5, pitch: 0.3, weak: true },
    { phase: 0.45 + 1.5 * Math.PI, r0: 5.5, pitch: 0.3, weak: true },
  ],
  colBulge: [1.0, 0.82, 0.55], colOld: [1.0, 0.88, 0.70], colYoung: [0.70, 0.82, 1.0], colCloud: [1.0, 0.42, 0.62],
};
export const M31 = {
  name: 'andromeda', seed: 31,
  halo: { v0: 1.12, rc: 8, rt: 12.5 },
  nBulge: 7000, nDisc: 30000, nClouds: 60, nDust: 9000,
  bulgeR: 5.0, bulgeFlat: 0.8, bulgeGlow: 0.5, bar: null,
  scale: 5.2, rMin: 2.5, rMax: 22, thick: 0.25, armShare: 0.5, armWidth: 1.1, dustLead: 0.6,
  arms: [
    { phase: 0.0, r0: 8.0, pitch: 0.12 },
    { phase: Math.PI, r0: 8.0, pitch: 0.12 },
  ],
  ring: { r: 10.5, w: 0.7, share: 0.55 },
  companions: [
    { n: 700, r: 0.9, at: [3.2, 4.0, -5.5], stretch: 1.0, vel: [0, 0, 0] },        // the small round one, right next to the middle
    { n: 900, r: 2.2, at: [-6.0, -7.0, 9.0], stretch: 1.7, vel: [0, 0, 0] },       // the stretched one, further out
  ],
  colBulge: [1.0, 0.84, 0.60], colOld: [1.0, 0.90, 0.74], colYoung: [0.72, 0.84, 1.0], colCloud: [1.0, 0.45, 0.65],
};

// ---- how the two discs are tilted, and where the crash starts ----
// (rotation of each disc: tilt about x, then turn about y; radians)
const SETUP = {
  mw: { tilt: [0.25, 0.0], at: [-38, 0, -18], vel: [0.36, 0.0, 0.2] },
  m31: { tilt: [-0.35, 0.9], at: [38, 6, 18], vel: [-0.36, -0.06, -0.2] },
  dt: 0.05,
  friction: 0.15,   // how strongly the centres slow down when the halos overlap
};

function orient(P, V, tilt) {
  const [ax, ay] = tilt, cx = Math.cos(ax), sx = Math.sin(ax), cy = Math.cos(ay), sy = Math.sin(ay);
  const rot = (a, i) => {
    let x = a[i], y = a[i + 1], z = a[i + 2];
    [y, z] = [y * cx - z * sx, y * sx + z * cx];
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];
    a[i] = x; a[i + 1] = y; a[i + 2] = z;
  };
  for (let i = 0; i < P.length; i += 3) { rot(P, i); rot(V, i); }
}

/**
 * Builds both galaxies and the crash. Returns:
 *   n, which (0 = Milky Way, 1 = Andromeda), col (rgb), kind
 *   local(g): each galaxy's particles in its own frame (flat disc, for the calm shots)
 *   at(t, out): every particle's position at sim time t (positions relative to the scene, kpc)
 *   centres(t): the two centres at time t
 */
export function buildCrash() {
  const a = makeGalaxy(MW), b = makeGalaxy(M31);
  const nA = a.K.length, nB = b.K.length, n = nA + nB;
  const localA = Float32Array.from(a.P), localB = Float32Array.from(b.P);
  orient(a.P, a.V, SETUP.mw.tilt); orient(b.P, b.V, SETUP.m31.tilt);
  const pos = new Float64Array(n * 3), vel = new Float64Array(n * 3);
  const col = new Float32Array(n * 3), kind = new Uint8Array(n), which = new Uint8Array(n);
  const put = (g, off, s) => {
    for (let i = 0; i < g.K.length; i++) {
      const j = off + i;
      for (let k = 0; k < 3; k++) { pos[j * 3 + k] = g.P[i * 3 + k] + s.at[k]; vel[j * 3 + k] = g.V[i * 3 + k] + s.vel[k]; col[j * 3 + k] = g.C[i * 3 + k]; }
      kind[j] = g.K[i]; which[j] = off ? 1 : 0;
    }
  };
  put(a, 0, SETUP.mw); put(b, nA, SETUP.m31);
  const H = [MW.halo, M31.halo];
  const c = [[...SETUP.mw.at, ...SETUP.mw.vel], [...SETUP.m31.at, ...SETUP.m31.vel]];

  const dt = SETUP.dt;
  /** one leapfrog step of everything (kick-drift-kick) */
  function step(st) {
    const { p, v, cc } = st;
    const kickC = (h) => {
      const dx = cc[1][0] - cc[0][0], dy = cc[1][1] - cc[0][1], dz = cc[1][2] - cc[0][2];
      const k0 = pull(dx, dy, dz, H[1]), k1 = pull(dx, dy, dz, H[0]);
      const r = Math.hypot(dx, dy, dz);
      const rvx = cc[1][3] - cc[0][3], rvy = cc[1][4] - cc[0][4], rvz = cc[1][5] - cc[0][5];
      const fr = SETUP.friction / (1 + (r / 18) ** 2) * 0.05;
      cc[0][3] += (dx * k0 + rvx * fr) * h; cc[0][4] += (dy * k0 + rvy * fr) * h; cc[0][5] += (dz * k0 + rvz * fr) * h;
      cc[1][3] -= (dx * k1 + rvx * fr) * h; cc[1][4] -= (dy * k1 + rvy * fr) * h; cc[1][5] -= (dz * k1 + rvz * fr) * h;
    };
    const kickP = (h) => {
      for (let i = 0; i < n; i++) {
        const j = i * 3;
        let ax = 0, ay = 0, az = 0;
        for (let g = 0; g < 2; g++) {
          const dx = cc[g][0] - p[j], dy = cc[g][1] - p[j + 1], dz = cc[g][2] - p[j + 2];
          const k = pull(dx, dy, dz, H[g]);
          ax += dx * k; ay += dy * k; az += dz * k;
        }
        v[j] += ax * h; v[j + 1] += ay * h; v[j + 2] += az * h;
      }
    };
    kickC(dt / 2); kickP(dt / 2);
    for (let i = 0; i < n * 3; i++) p[i] += v[i] * dt;
    for (const q of cc) { q[0] += q[3] * dt; q[1] += q[4] * dt; q[2] += q[5] * dt; }
    kickC(dt / 2); kickP(dt / 2);
    st.k++;
  }
  const fresh = () => ({ p: Float64Array.from(pos), v: Float64Array.from(vel), cc: c.map((q) => q.slice()), k: 0 });
  // checkpoints every 400 steps, made on demand, so any moment can be drawn quickly and the same way every time
  const saved = [fresh()];
  const copy = (s) => ({ p: Float64Array.from(s.p), v: Float64Array.from(s.v), cc: s.cc.map((q) => q.slice()), k: s.k });
  let live = copy(saved[0]);
  function stateAt(t) {
    const k = Math.max(0, Math.floor(t / dt + 1e-9));
    if (live.k > k || k - live.k > 400) {
      const ci = Math.min(Math.floor(k / 400), saved.length - 1);
      live = copy(saved[ci]);
    }
    while (live.k < k) {
      step(live);
      if (live.k % 400 === 0 && live.k / 400 === saved.length) saved.push(copy(live));
    }
    return { st: live, frac: t - k * dt };
  }
  function at(t, out) {
    const { st, frac } = stateAt(t);
    for (let i = 0; i < n * 3; i++) out[i] = st.p[i] + st.v[i] * frac;
    return out;
  }
  function centres(t) {
    const { st, frac } = stateAt(t);
    return st.cc.map((q) => [q[0] + q[3] * frac, q[1] + q[4] * frac, q[2] + q[5] * frac]);
  }
  return { n, nA, nB, col, kind, which, localA, localB, at, centres, setup: SETUP };
}
