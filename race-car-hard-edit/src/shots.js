// The staging of every shot: for a time t it returns a "state" that scene.js can pose.
// Each shot is a small function of u (0 at its first frame .. 1 at its last), tl (seconds into it)
// and the shot's own record s. The car stays at the middle of the world (the origin, facing +x);
// "scroll" says which point of the circuit is under it, so the track slides past.
// A camera "fixed to the track" is written in track space and moved by -scroll every frame.
import { FPS, DURATION, SHOTS, HITS, shotAt, speedAt, B, BEAT, LAUNCH, GEARS_T, SHIFTS, BRAKE, TIMER, LIGHTS_ON, REVS } from './timeline.js';
import { DEG, clamp01, smooth, lerp, fract, hash } from './geo.js';
import { GRID1, BOX } from './track.js';

const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const easeOut = (u) => 1 - (1 - clamp01(u)) ** 3;
const easeIn = (u) => clamp01(u) ** 3;
const cam = (pos, look, fov = 40, roll = 0, near = 0.3) => ({ pos, look, fov, roll, near });
const camMix = (a, b, u) => ({ pos: mix(a.pos, b.pos, u), look: mix(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll ?? 0, b.roll ?? 0, u), near: Math.min(a.near ?? 0.3, b.near ?? 0.3) });
/** a camera fixed to the circuit (track space) -> where it is relative to the car */
const fixed = (p, sc) => [p[0] - sc[0], p[1] - sc[1], p[2] - sc[2]];
const R = 0.36;                                     // wheel radius
/** a speed ramp: fast in, slow motion as the car goes by, fast out */
const ramp = (u) => u + (0.65 / (2 * Math.PI)) * Math.sin(2 * Math.PI * u);

// ---------------------------------------------------------------- how fast the car is going (m/s, real time)
const A = 100 / 3.6 / 2.6;                          // 0-100 km/h in 2.6 s: about 10.7 m/s every second
export const launchT = (t) => t + LAUNCH.lead;      // seconds since the lights went out
const launchDist = (t) => 0.5 * A * launchT(t) ** 2;
export function kmhAt(t) {
  const s = shotAt(t);
  if (s.sec === 0) return A * launchT(t) * 3.6;
  if (s.sec === 1) return 200;
  if (s.sec === 2) return lerp(120, 320, clamp01((t - GEARS_T[0]) / (GEARS_T[1] - GEARS_T[0])));
  if (s.sec === 3) return 260;
  if (s.sec === 4) return lerp(BRAKE.from, BRAKE.to, smooth((t - BRAKE.t0) / (BRAKE.t1 - BRAKE.t0)) * 0.85 + 0.15 * clamp01((t - BRAKE.t0) / (BRAKE.t1 - BRAKE.t0)));
  if (s.sec === 6 && s.id === 'flat-pass') return 350;
  return 0;
}
// how far the world has slid at every frame (slow motion slows it), and the world clock
const N = Math.round(DURATION * FPS);
const DIST = [0], CLOCK = [0];
for (let f = 0; f < N; f++) { const t = (f + 0.5) / FPS, k = speedAt(t) / FPS; DIST.push(DIST[f] + (kmhAt(t) / 3.6) * k); CLOCK.push(CLOCK[f] + k); }
const table = (T, t) => { const f = clamp01(t / DURATION) * N, i = Math.min(N - 1, Math.floor(f)), u = f - i; return T[i] + (T[i + 1] - T[i]) * u; };
const distAt = (t) => table(DIST, t);

/** the gear and how many shift lights are lit at time t */
export function gearAt(t) {
  if (t < GEARS_T[0] || t >= GEARS_T[1]) return null;
  let g = 1, last = GEARS_T[0];
  for (const s of SHIFTS) if (t >= s) { g++; last = s; }
  const next = SHIFTS[g - 1] ?? GEARS_T[1];
  const k = clamp01((t - last) / (next - last));
  const lights = g === 8 ? Math.min(1, 0.55 + 0.6 * k) : 0.15 + 0.85 * k;
  return { gear: g, lights, flash: lights > 0.94 && Math.floor(t * 14) % 2 === 0, rpm: 9000 + 3200 * k };
}

// ---- loose bits ----
// tyre smoke from the rear wheels at the start: puffs left behind on the track, growing and drifting
function launchSmoke(t, sc) {
  const out = [], lt = launchT(t);
  for (let i = 0; i < 60; i++) {
    const te = (i / 60) * 1.45 - 0.25;                 // when this puff left the tyre (the tyres were already spinning before the lights went out)
    if (te > lt) break;
    const age = lt - te, d = 0.5 * A * Math.max(0, te) ** 2;
    const side = i % 2 ? 1 : -1;
    const strength = 1 - te / 1.25;
    const x = GRID1.x + d - 1.75 - age * 1.2 - sc[0], z = GRID1.z + side * (0.8 + age * 0.9) + (hash(i, 3) - 0.5) * 0.6 - sc[2];
    const y = 0.25 + age * 0.9 + hash(i, 4) * 0.3;
    const size = Math.min(1.5, (0.4 + age * 1.6) * strength + 0.2);
    if (age > 2.5) continue;
    out.push([x, y, z, size, 0.85 - 0.25 * hash(i, 5) - age * 0.08]);
  }
  return out;
}
// air flowing over the car (car space): streams of bright specks; the wings throw the air upwards
function airflow(clock, { n = 7, k = 1 } = {}) {
  const out = [];
  const zs = [-0.85, -0.55, -0.25, 0, 0.25, 0.55, 0.85].slice(0, n);
  const ys = [0.2, 0.62, 1.0];
  zs.forEach((z, a) => ys.forEach((y0, b) => {
    for (let j = 0; j < 9; j++) {
      const x = 5.5 - fract(clock * 1.6 + j / 9 + hash(a, b) * 0.3) * 11;
      let y = y0;
      if (y0 < 0.4 && Math.abs(z) > 0.2) y += 0.3 * smooth((2.9 - x) / 0.8);         // up off the front wing
      if (y0 > 0.5 && y0 < 0.9) y += 0.3 * smooth((1.2 - x) / 1.0) - 0.1 * smooth((-0.5 - x) / 1.5);   // over the body
      if (y0 > 0.9 && Math.abs(z) < 0.6) y += 0.45 * smooth((-2.0 - x) / 0.6);         // up off the rear wing
      out.push([x, y, z, 0.05 * k, j % 3 ? 0x3df2ff : 0xf4f1e6]);
    }
  }));
  return out;
}

const carAt = (t, o = {}) => {
  const c = CLOCK_at(t), d = distAt(t);
  const g = gearAt(t);
  return {
    pos: [0, 0, 0], rot: [0, 0, 0],
    ...o,
    set: { spin: d / R, engine: c * 2 * Math.PI * 3, turboHeat: 0.45, wheel: g ? { gear: g.gear, speed: kmhAt(t), lights: g.lights, flash: g.flash } : { gear: 7, speed: kmhAt(t), lights: 0.5 }, ...(o.set ?? {}) },
  };
};
const CLOCK_at = (t) => table(CLOCK, t);
/** scroll for a moving shot: from `start` along the straight by however far the car has gone since the shot began */
const run = (s, t, start = [0, 0, 1.5]) => [start[0] + distAt(t) - distAt(s.t0), start[1], start[2]];

// the camera behind the car on the grid: the first frame and the last two beats share it, so the loop joins
const GRID_CAM = [GRID1.x - 7.2, 2.0, GRID1.z + 0.3], GRID_LOOK = [GRID1.x + 12, 0.9, GRID1.z + 1.0];

// ---------------------------------------------------------------- the pit stop's own clock
/** 0..1 through the stop (the timer's 2 seconds), or -1 before it starts */
const pitPh = (t) => (t < TIMER.t0 ? -1 : clamp01((t - TIMER.t0) / (TIMER.t1 - TIMER.t0)) * 0.86);

const F = {
  // ---------- launch ----------
  'launch-rear'(u, tl, s, t) {
    const sc = [GRID1.x + launchDist(t), 0, GRID1.z];
    const k = easeOut(u);
    return {
      car: carAt(t, { set: { drs: 0 } }), scroll: sc, lights: 0, skid: 1,
      cam: cam(fixed(mix(GRID_CAM, [GRID1.x - 6.0, 1.5, GRID1.z + 0.6], k), sc), fixed(mix(GRID_LOOK, [GRID1.x + 14, 0.6, GRID1.z], k), sc), lerp(46, 26, k)),
      puffs: launchSmoke(t, sc), noPunch: true,
    };
  },
  'launch-head'(u, tl, s, t) {
    // the first frame: the car head-on, filling the frame, already launching in its own smoke
    const sc = [GRID1.x + launchDist(t), 0, GRID1.z];
    return { car: carAt(t), scroll: sc, skid: 1, cam: cam([lerp(6.2, 7.6, easeOut(u)), lerp(0.6, 0.8, u), lerp(0.3, -0.4, u)], [-0.3, 0.5, 0], lerp(44, 38, u)), puffs: launchSmoke(t, sc), noPunch: true };
  },
  'launch-front'(u, tl, s, t) {
    const sc = [GRID1.x + launchDist(t), 0, GRID1.z];
    const cp = [GRID1.x + 17.5, 0.45, GRID1.z - 1.9];
    return { car: carAt(t, { set: { steer: -0.03 } }), scroll: sc, skid: 1, cam: cam(fixed(cp, sc), [0.6, 0.45, 0], lerp(28, 52, easeIn(u))), puffs: launchSmoke(t, sc), smear: u > 0.75 ? [0.0, 0.12] : null };
  },
  'launch-side'(u, tl, s, t) {
    const sc = [GRID1.x + launchDist(t), 0, GRID1.z];
    return { car: carAt(t), scroll: sc, skid: 1, cam: cam([lerp(3.6, 1.2, u), 0.7, -6.0], [0.0, 0.45, 0], 40), puffs: launchSmoke(t, sc) };
  },
  'launch-top'(u, tl, s, t) {
    const sc = [GRID1.x + launchDist(t), 0, lerp(GRID1.z, GRID1.z + 1.2, smooth(u))];
    return { car: carAt(t, { set: { steer: 0.05 * Math.sin(u * 3) } }), scroll: sc, skid: 1, cam: cam([0.3, lerp(14, 10, u), 0.01], [0.3, 0, 0], 40, 90), puffs: launchSmoke(t, sc) };
  },
  // ---------- the engine ----------
  'engine-xray'(u, tl, s, t) {
    const a = lerp(-40, -10, u) * DEG;
    return { car: carAt(t), scroll: run(s, t), xray: clamp01(u * 2.2), cam: cam([-0.8 + 4.2 * Math.sin(a), lerp(2.6, 2.0, u), -4.2 * Math.cos(a)], [-0.8, 0.35, 0], 38), anchors: { engine: ['car', [-0.7, 0.5, 0]] } };
  },
  pistons(u, tl, s, t) {
    return { car: carAt(t, { skin: 0 }), scroll: run(s, t), cam: cam([-0.72, 0.17, lerp(1.25, 1.12, u)], [-0.72, 0.42, 0.2], 42, -90, 0.05), tol: 0.03, anchors: { pistons: ['car', [-0.6, 0.42, 0.28]] } };
  },
  turbo(u, tl, s, t) {
    return { car: carAt(t, { skin: 0, set: { turboHeat: 0.75 } }), scroll: run(s, t), cam: cam([lerp(-0.95, -1.0, u), 0.98, lerp(0.62, 0.55, u)], [-1.22, 0.46, 0], 40, 0, 0.05), tol: 0.03, anchors: { turbo: ['car', [-1.18, 0.5, 0.06]] } };
  },
  battery(u, tl, s, t) {
    return { car: carAt(t, { skin: 0 }), scroll: run(s, t), cam: cam([lerp(-0.15, -0.3, u), 0.32, -1.15], [-0.3, 0.14, 0], 42, 0, 0.05), tol: 0.03, anchors: { battery: ['car', [-0.17, 0.16, -0.08]], mguk: ['car', [-0.62, 0.24, -0.26]] } };
  },
  revs(u, tl, s, t) {
    return { car: carAt(t), scroll: run(s, t), xray: 1 - smooth((u - 0.6) / 0.4), cam: cam([lerp(3.4, 3.0, u), 1.3, -3.6], [-0.3, 0.35, 0], 38) };
  },
  // ---------- gears ----------
  'wheel-a'(u, tl, s, t) {
    return { car: carAt(t), scroll: run(s, t), cam: cam([0.36, 0.76, 0.0], [0.86, 0.6, 0], 48, 0, 0.02), tol: 0.01, anchors: { leds: ['car', [0.82, 0.66, -0.03]] } };
  },
  onboard(u, tl, s, t) {
    return { car: carAt(t), scroll: run(s, t), cam: cam([0.1, 1.2, 0], [8, 0.45, 0], 62, 0, 0.05), tol: 0.05 };
  },
  gearbox(u, tl, s, t) {
    return { car: carAt(t, { skin: 0, set: { bare: [3] } }), scroll: run(s, t), cam: cam([lerp(-1.4, -1.5, u), 0.62, 0.95], [-1.68, 0.27, 0.0], 44, 0, 0.05), tol: 0.03, anchors: { gears: ['car', [-1.62, 0.32, 0.05]] } };
  },
  'wheel-b'(u, tl, s, t) {
    return { car: carAt(t), scroll: run(s, t), cam: cam([0.42, 0.74, 0.0], [0.86, 0.6, 0], 44, 0, 0.02), tol: 0.01 };
  },
  'pass-side'(u, tl, s, t) {
    const rel = lerp(-11, 7, ramp(u));                     // the car, relative to the camera, along the straight
    return { car: carAt(t, { set: { drs: 1 } }), scroll: run(s, t, [0, 0, 2.5]), cam: cam([-rel, 0.7, -6.5], [-rel - 6, 0.5, 0], 34), smear: Math.abs(rel) < 3 ? [-0.25, 0] : null };
  },
  // ---------- downforce ----------
  'air-front'(u, tl, s, t) {
    return { car: carAt(t), scroll: run(s, t), cam: cam([lerp(5.2, 4.6, u), 0.5, 1.2], [1.0, 0.4, 0], 44), specks: airflow(CLOCK_at(t)), anchors: arrows() };
  },
  'wing-front'(u, tl, s, t) {
    return { car: carAt(t), scroll: run(s, t), cam: cam([lerp(3.6, 3.3, u), 1.05, -1.5], [2.6, 0.2, -0.4], 42, 0, 0.1), specks: airflow(CLOCK_at(t), { k: 0.7 }), tol: 0.05, anchors: { fw: ['car', [2.7, 0.22, -0.6]] } };
  },
  'wing-rear'(u, tl, s, t) {
    return { car: carAt(t), scroll: run(s, t), cam: cam([lerp(-3.8, -3.5, u), 1.6, -1.6], [-2.2, 0.8, 0], 42, 0, 0.1), specks: airflow(CLOCK_at(t), { k: 0.7 }), tol: 0.05, anchors: { rw: ['car', [-2.3, 0.95, -0.2]] } };
  },
  press(u, tl, s, t) {
    return { car: carAt(t, { pos: [0, -0.02 * smooth(u * 3), 0] }), scroll: run(s, t), cam: cam([0.2, 1.6, -6.0], [0.0, 0.5, 0], 40), specks: airflow(CLOCK_at(t)), anchors: arrows() };
  },
  'roll-over'(u, tl, s, t) {
    const r = 180 * easeIn(u * 1.02);
    return { car: carAt(t), scroll: run(s, t), cam: cam([lerp(4.0, 3.2, u), lerp(1.0, 0.7, u), -3.0], [0, 0.4, 0], lerp(42, 46, u), Math.min(180, r)), specks: airflow(CLOCK_at(t)), anchors: arrows() };
  },
  upside(u, tl, s, t) {
    return { car: carAt(t), scroll: run(s, t), cam: cam([lerp(5.2, 4.4, u), 0.9, lerp(-4.8, -4.2, u)], [-0.2, 0.5, 0], 44, 180), specks: airflow(CLOCK_at(t)), anchors: arrows() };
  },
  // ---------- braking ----------
  approach(u, tl, s, t) {
    return { car: carAt(t, { set: { heat: 0.15 * u } }), scroll: run(s, t), cam: cam([lerp(7.5, 5.5, u), 1.1, 3.0], [0.4, 0.4, 0], 38), anchors: {} };
  },
  disc(u, tl, s, t) {
    const heat = 0.35 + 0.6 * smooth(u * 1.4);
    return { car: carAt(t, { set: { heat, steer: 0.06 * u } }), scroll: run(s, t), cam: cam([lerp(2.45, 2.3, u), 0.6, 0.28], [1.7, 0.36, 0.72], 50, 0, 0.05), tol: 0.03, anchors: { disc: ['car', [1.7, 0.42, 0.7]] } };
  },
  'g-force'(u, tl, s, t) {
    return { car: carAt(t, { set: { heat: 0.95, lean: 0.35 * smooth(u * 2) } }), scroll: run(s, t), cam: cam([0.95, 1.35, -1.05], [0.0, 0.78, 0], 40, 0, 0.1), tol: 0.05 };
  },
  'brake-wide'(u, tl, s, t) {
    return { car: carAt(t, { set: { heat: lerp(0.95, 0.6, u), steer: 0.12 * smooth(u) } }), scroll: run(s, t, [0, 0, 2.0 - 2.5 * smooth(u)]), cam: cam([lerp(5.0, 6.5, u), 2.8, lerp(-3.5, -4.5, u)], [0.0, 0.3, 0], 40) };
  },
  // ---------- the pit stop ----------
  'pit-in'(u, tl, s, t) {
    const back = 26 * (1 - easeOut(u * 1.05)) ** 1.6;
    const sc = [BOX.x - back, 0, BOX.z];
    return { car: carAt(t, { set: { spin: -back / R, heat: 0.4 } }), scroll: sc, crew: { ph: -1 }, release: 'red', cam: cam(fixed([BOX.x + 8.5, 5.5, BOX.z + 6.0], sc), fixed([BOX.x - 1.5, 0.2, BOX.z], sc), 44) };
  },
  'pit-freeze'(u, tl, s, t) {
    return { car: carAt(t, { set: { spin: 0, heat: 0.4 } }), scroll: [BOX.x, 0, BOX.z], crew: { ph: -1 }, release: 'red', cam: cam([lerp(7.6, 7.2, u), 6.4, 5.6], [0.0, 0.2, 0.2], 44), freeze: true, anchors: { gun: ['car', [1.7, 0.42, 1.2]], jack: ['car', [3.4, 0.3, 0]], tyre: ['car', [0.8, 0.45, 1.55]] } };
  },
  'pit-go'(u, tl, s, t) {
    return { car: carAt(t, { set: { spin: 0, heat: 0.4 } }), scroll: [BOX.x, 0, BOX.z], crew: { ph: pitPh(t) }, release: 'red', cam: cam([0.01, lerp(13, 11.5, u), 0.5], [0, 0, 0.5], 40, 90) };
  },
  ...Object.fromEntries([1, 2, 3, 4].map((n) => [`tyre-${n}`, (u, tl, s, t) => {
    const W = [[1.7, -0.8], [1.7, 0.8], [-1.7, -0.8], [-1.7, 0.8]][s.wheel];
    const sz = Math.sign(W[1]), fx = Math.sign(W[0]);
    // each close-up shows its own wheel going home and the gun tightening it right on the beat
    const ph = lerp(0.555, 0.72, u), i = s.wheel;
    return {
      car: carAt(t, { set: { spin: 0, heat: 0.4 } }), scroll: [BOX.x, 0, BOX.z], crew: { ph }, release: 'red',
      cam: cam([W[0] + 0.01, lerp(3.9, 3.5, u), W[1] + sz * 0.4], [W[0], 0, W[1] + sz * 0.4], 40, 90), tol: 0.1,
    };
  }])),
  release(u, tl, s, t) {
    const ph = 0.86 + 0.14 * clamp01(u * 2.5);
    const go = clamp01((u - 0.4) / 0.6), out = 18 * go * go;
    const sc = [BOX.x + out, 0, BOX.z + 2.5 * smooth((out - 7) / 11)];        // straight out first, then over to the fast lane
    return { car: carAt(t, { set: { spin: out / R } }), scroll: sc, crew: { ph, at: [BOX.x, 0, BOX.z] }, release: u > 0.36 ? 'green' : 'red', cam: cam(fixed([BOX.x + 9, 1.6, BOX.z + 3.5], sc), fixed([BOX.x + 1, 0.6, BOX.z], sc), 40) };
  },
  // ---------- flat out, then back to the grid ----------
  'flat-pass'(u, tl, s, t) {
    const rel = lerp(-22, 12, ramp(u));
    return { car: carAt(t, { set: { drs: 1 } }), scroll: run(s, t, [0, 0, 1.5]), cam: cam([-rel, 0.45, 3.0], [-rel - 6, 0.6, 0], lerp(30, 50, smooth(u))), smear: Math.abs(rel) < 4 ? [0.25, 0] : null, noPunch: true };
  },
  lights(u, tl, s, t) {
    const n = LIGHTS_ON.filter((x) => t >= x - 1e-6).length;
    const sc = [GRID1.x + launchDist(0) * 0, 0, GRID1.z];
    return { car: carAt(t, { set: { spin: 0, engine: CLOCK_at(t) * 30 } }), scroll: sc, lights: n, skid: 1, cam: cam(fixed(GRID_CAM, sc), fixed(GRID_LOOK, sc), 46), noPunch: true };
  },
};
/** arrows pressing down on the wings and body (each has a point and a point under it, for the direction) */
function arrows() {
  return { fw: ['car', [2.7, 0.3, 0]], fwD: ['car', [2.7, -0.4, 0]], rw: ['car', [-2.3, 1.0, 0]], rwD: ['car', [-2.3, 0.3, 0]], body: ['car', [-0.2, 1.05, 0]], bodyD: ['car', [-0.2, 0.35, 0]] };
}

/** The full state at time t (seconds). */
export function stateAt(t) {
  t = ((t % DURATION) + DURATION) % DURATION;
  const s = shotAt(t), u = (t - s.t0) / (s.t1 - s.t0), clock = CLOCK_at(t);
  const st = F[s.id](u, t - s.t0, s, t);
  // on the second beat of a shot the lens snaps tighter: a punch-in, drawn fresh so the pixels stay clean
  const beat = Math.floor((t - s.t0) / BEAT + 1e-4);
  if (beat % 2 === 1 && !st.noPunch && !st.freeze) st.cam.fov *= 0.84;
  // (no camera kicks on the hits: the camera stays steady and the cuts carry the energy)
  // every cut lands with a quick, smooth zoom-in over its first few frames
  if (!st.freeze) { const k = clamp01((t - s.t0) / 0.13); st.cam.fov *= 1 + 0.32 * (1 - k) ** 2; }
  st.shot = s; st.u = u; st.t = t; st.clock = clock; st.speed = speedAt(t);
  st.kmh = kmhAt(t); st.gear = gearAt(t);
  return st;
}
