// The staging of every shot: for a time t it returns a "state" that scene.js can pose.
// Each shot is a small function of u (0 at its first frame .. 1 at its last) and tl (seconds into it).
// The jet stays near the middle of the world; "scroll" slides the clouds and desert past it.
import { FPS, DURATION, SHOTS, HITS, shotAt, speedAt, B, BEAT } from './timeline.js';
import { DEG, clamp01, smooth, lerp, fract, hash } from './geo.js';
import { EP } from './engine.js';
import { RACKS, SHOT as FIRED } from './jet.js';
import { HUD_GLASS } from './cockpit.js';

const V = 240;                                 // how fast the world slides past, metres a second
const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const easeOut = (u) => 1 - (1 - clamp01(u)) ** 3;
const easeIn = (u) => clamp01(u) ** 3;
const snap = (u) => 1 - Math.exp(-clamp01(u) * 9) * Math.cos(clamp01(u) * 16);      // overshoots a little, then settles
const cam = (pos, look, fov = 40, roll = 0) => ({ pos, look, fov, roll });
const camMix = (a, b, u) => ({ pos: mix(a.pos, b.pos, u), look: mix(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) });
const rotZ = (p, deg) => { const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; };
const BELOW = [0.3, -0.7, 0.5];                 // light from underneath, for the belly shots
const PITCH = 32;                              // the missile climbs at this angle while we ride it
const MS = 8;                                  // close-up scale of the missile
// a square wave that snaps between -1 and +1 every `period` seconds, with a quick ease
const flip = (tl, period) => { const k = Math.floor(tl / period), f = (tl - k * period) / period; const to = k % 2 ? -1 : 1; return to * (2 * smooth(f / 0.35) - 1); };

// engine space (x along the engine, metres) -> world, with the engine standing on its tail
const E = (x, y = 0, z = 0) => [-y * 6, x * 6, z * 6];
const engineBase = (clock, o = {}) => ({ rot: [0, 0, 90], spin: clock * 5.2, flow: clock * 0.55, air: 1, burn: 1, ab: 0, ...o });
// missile space -> world while riding it (scaled, pitched up)
const Mw = (p, s = MS) => rotZ([p[0] * s, p[1] * s, p[2] * s], PITCH);
const camM = (pos, look, fov, roll = 0) => cam(rotZ(pos, PITCH), rotZ(look, PITCH), fov, roll);
const ride = (o = {}) => ({ pos: [0, 0, 0], rot: [0, 0, PITCH], scale: MS, burn: 1, plume: 2.4, ...o });

// ---- the engine tour is one smooth camera move: it rests on each part, then glides to the next one
// so that it arrives exactly on the beat. No cuts, no shake, no punch-ins in this stretch. ----
const STOPS = {
  fan: cam([0.8, EP.fan * 6 + 1.5, 28], [0, EP.fan * 6 + 0.6, 0], 34),
  comp: cam([0, EP.comp * 6 + 0.4, 23], [0, EP.comp * 6 - 0.3, 0], 34),
  burner: cam([0.3, 0.6, 20], [0, -0.2, 0], 34),
  blast: cam([0, -8, 34], [0, -8.6, 0], 34),
  whole: cam([1.5, -3, 66], [0, -3.5, 0], 34, -3),
  spray: cam([0.8, -9.5, 24], [0, -9.8, 0], 34),
};
const glide = (from, to, u) => {
  const k = to ? smooth((u - 0.58) / 0.42) : 0, c = to ? camMix(from, to, k) : { ...from, pos: [...from.pos] };
  c.pos[2] *= 1 - 0.035 * Math.min(u, 0.58) / 0.58 * (1 - k);          // a slow push-in while it rests
  return c;
};
const tour = { vel: [0, 1, 0], nearClouds: false, noPunch: true, calm: true };

const F = {
  // ---------- hook ----------
  pass(u, tl) {
    const x = 15 - 58 * easeOut(u * 1.15);
    return {
      jet: { rot: [18, 0, 4], ctl: { ab: 1, vapour: 0.25, pitch: 0.3 } },
      cam: cam([x, -3 + 6 * u, 4.5 + 6 * u], [lerp(0, -4, u), 0, 0], lerp(48, 32, easeOut(u))),
      smear: tl > 0.03 && u < 0.2 ? [-0.35, 0.08] : null,
    };
  },
  top(u) {
    // from straight above, nose up the screen, framed low so the title does not cover it
    return { jet: { rot: [-28 * smooth(u * 1.4), 0, 0], ctl: { ab: 1, roll: -0.8 * (1 - u), vapour: 0.5 } }, cam: cam([7.01, 62 - 5 * u, 0], [7, 0, 0], 30, 180) };
  },
  pull(u) {
    const p = 6 + 82 * smooth(u);
    return { jet: { rot: [0, 0, p], ctl: { ab: 1, pitch: 1, vapour: 1, flap: 0.6 } }, cam: cam([3, 4 - 3 * u, 46 - 4 * u], [0, 8, 0], 34), vel: [Math.cos(p * DEG), Math.sin(p * DEG), 0] };
  },
  'dive-in'(u) {
    const k = easeIn(u * 1.02);
    return { jet: { rot: [0, 0, 90], ctl: { ab: 1 } }, cam: { ...cam(mix([7, -30, 10], [0.35, -9.0, -0.75], k), mix([0, 2, 0], [0, -7.4, -0.95], Math.min(1, k * 2)), lerp(40, 58, k)), near: 0.1 }, vel: [0, 1, 0], whiteout: clamp01((u - 0.78) / 0.22), light: [0.5, -0.6, 0.6], noPunch: true };
  },
  // ---------- engines ----------
  fan(u, tl, c) {
    return { ...tour, engine: engineBase(c), cam: glide(STOPS.fan, STOPS.comp, u), anchors: { fan: E(1.75, 0.42, 0.05) } };
  },
  compressor(u, tl, c) {
    return { ...tour, engine: engineBase(c), cam: glide(STOPS.comp, STOPS.burner, u), anchors: { comp: E(0.74, -0.33, 0.05) } };
  },
  burner(u, tl, c) {
    return { ...tour, engine: engineBase(c), cam: glide(STOPS.burner, STOPS.blast, u), anchors: { burner: E(0.05, -0.28, 0.05) } };
  },
  blast(u, tl, c) {
    return { ...tour, engine: engineBase(c), cam: glide(STOPS.blast, STOPS.whole, u), anchors: { turbine: E(-0.54, 0.34, 0.05) } };
  },
  'engine-whole'(u, tl, c) {
    return { ...tour, engine: engineBase(c), cam: glide(STOPS.whole, STOPS.spray, u) };
  },
  spray(u, tl, c) {
    // fuel mist: pale blue squares drifting down the tail pipe, more and more of them
    const specks = [];
    for (let i = 0; i < 70; i++) {
      if (hash(i, 7) > 0.25 + u * 0.9) continue;
      const k = fract(hash(i, 1) + c * 0.9), a = hash(i, 2) * 6.283, r = 0.1 + hash(i, 3) * 0.36;
      specks.push([...E(-1.22 - k * 0.72, Math.cos(a) * r, 0.06 + Math.abs(Math.sin(a)) * 0.2), 0.16 + 0.1 * hash(i, 4), i % 3 ? 0xbfefff : 0xffffff]);
    }
    return { ...tour, engine: engineBase(c), cam: glide(STOPS.spray, null, u), specks, anchors: { spray: E(-1.22, 0.38, 0.1) } };
  },
  light(u, tl, c) {
    const ab = snap(u * 1.6);
    return { engine: engineBase(c, { ab }), cam: cam([0.5, -10.5, 23 + 4 * easeOut(u)], [0, -11.5, 0], 34), vel: [0, 1, 0], nearClouds: false };
  },
  climb(u) {
    return { jet: { rot: [20 * u, 0, 90], ctl: { ab: 1, flameLen: 1.25 } }, cam: cam([11 - 3 * u, -32, 17], [0, -9, 0], 36, -8), vel: [0, 1, 0], light: [0.5, -0.6, 0.6] };
  },
  vector(u, tl) {
    const v = flip(tl, 0.2);
    return { jet: { rot: [0, 0, 4 + v * 5], ctl: { ab: 0.75, vector: v, pitch: v * 0.6, flameLen: 0.7 } }, cam: cam([-25 + 2 * u, 4.5, 10], [-8.6, -0.2, 0.4], 30), anchors: { nozzle: ['jet', [-8.0, 0.5, 0.95]] } };
  },
  // ---------- controls ----------
  cockpit(u) {
    return { cockpit: { rot: [-8 * u, 0, 2], stick: [-0.4 * u, 0], look: 10 }, cam: cam([-9.5 + u, 11.5, 5.5], [3, 5.6, 0.6], 50) };
  },
  stick(u, tl) {
    const s = snap(u * 1.5);
    return { cockpit: { rot: [-8 + 30 * s * u, 0, 2 + 6 * u], stick: [s * 0.95, 0.5 * s] }, cam: cam([-1.6, 8.6, 6.6], [1.6, 4.7, 2.15], 34), anchors: { stick: ['cockpit', [0.27, 0.93, 0.36]] } };
  },
  eyes(u, tl) {
    const roll = 16 + 34 * smooth(u), pitch = 6 + 5 * u;
    return {
      cockpit: { rot: [roll, 0, pitch], stick: [0.8 - 1.2 * smooth(u * 2 - 1), 0.5], info: { power: 0.95 } },
      cam: cam([0.7, 6.25, 0.1], [5.2, 5.5, 0.0], 62),
      anchors: { hud: ['cockpit', [HUD_GLASS.x, HUD_GLASS.y0 + 0.01, 0]] },
      hudGlass: { c: ['cockpit', [HUD_GLASS.x, (HUD_GLASS.y0 + HUD_GLASS.y1) / 2, 0]], a: ['cockpit', [HUD_GLASS.x, HUD_GLASS.y0, -HUD_GLASS.z]], b: ['cockpit', [HUD_GLASS.x, HUD_GLASS.y1, HUD_GLASS.z]], roll, pitch },
      noPunch: true,
    };
  },
  wires(u, tl) {
    const r = flip(tl, 0.2);
    // signals: bright squares running from the cockpit down the spine and out along both wings
    const specks = [];
    for (let i = 0; i < 14; i++) {
      const k = fract(i / 14 + tl * 2.6);
      const p = k < 0.55 ? [5 - (k / 0.55) * 8.4, 1.0, 0] : null;
      if (p) specks.push([...p, 0.34, 0x3df2ff]);
      else for (const s of [1, -1]) { const q = (k - 0.55) / 0.45; specks.push([-3.4 - 0.2 * q, 0.5, s * 5.6 * q, 0.34, 0x3df2ff]); }
    }
    return { jet: { rot: [r * 9, 0, 3], ctl: { roll: r, ab: 0.2 } }, cam: cam([-23, 13, 7 - 2 * u], [-1, 0, 1.2], 32), specks: specks.map((s) => jetPt(s, [r * 9, 0, 3])), anchors: { aileron: ['jet', [-3.4, 0.2, 5.6]] } };
  },
  tail(u, tl) {
    const p = flip(tl, 0.2);
    return { jet: { rot: [0, 0, 4 + p * 4], ctl: { pitch: p, ab: 0.2 } }, cam: cam([-21 + u, 3.5, 11], [-7.6, 0, 2.2], 28), anchors: { stab: ['jet', [-8.2, 0.2, 3.6]] } };
  },
  rudders(u, tl) {
    const y = flip(tl, 0.2);
    return { jet: { rot: [0, y * 5, 3], ctl: { yaw: y, ab: 0.2 } }, cam: cam([-27 + u, 11, 4], [-5.5, 1.4, 0], 30), anchors: { rudder: ['jet', [-6.8, 2.2, 2.6]] } };
  },
  flaps(u, tl) {
    const f = snap(u * 1.8);
    return { jet: { rot: [-22, 0, 9], ctl: { flap: f, ab: 0.2, vapour: 0.4 * f } }, cam: cam([15 - u, 8, 13], [-1.5, 0, 3.2], 30), anchors: { lef: ['jet', [0.2, 0.2, 4.6]] } };
  },
  roll(u, tl) {
    const r = 360 * smooth(clamp01(u * 1.25));
    return { jet: { rot: [r, 0, 2], ctl: { roll: u < 0.8 ? 1 : 0, ab: 0.6, vapour: 1 } }, cam: cam([-36 + 6 * u, 7 - 3 * u, 4 * Math.sin(u * 3)], [0, 0, 0], 34, -r * 0.08), smear: u < 0.8 ? [0.25, 0] : null };
  },
  // ---------- launch ----------
  belly(u) {
    return { jet: { rot: [0, 0, 0], ctl: {} }, cam: cam([1.41, -27 + 11 * easeOut(u), 0], [1.4, 0, 0], 34), light: BELOW, anchors: {} };
  },
  doors(u, tl) {
    const d = snap(tl / 0.32);
    return { jet: { rot: [0, 0, 0], ctl: { door: d } }, missile: stowed(0), cam: cam([1.41, -14.5 + 3.5 * easeOut(u), 0], [1.4, 0, 0], 34), light: BELOW, anchors: { bay: ['jet', [0.4, -0.9, 0.6]] } };
  },
  eject(u, tl) {
    const push = snap(tl / 0.22), drop = Math.max(0, tl - 0.18) * 1.45 + Math.max(0, tl - 0.18) ** 2 * 0.9;
    return { jet: { rot: [0, 0, 0], ctl: { door: 1, push: push * Math.max(0, 1 - Math.max(0, tl - 0.3) * 4) } }, missile: stowed(push * 0.32 + drop, -2.5 * u), cam: cam([9.5 - u, -3.6 - 0.6 * u, 3.4], [1.3, -1.25 - 0.5 * u, 0.42], 36, -6), light: BELOW, tol: 0.25, anchors: { arm: ['jet', [RACKS[FIRED][0] + 0.45, RACKS[FIRED][1] - 0.1, RACKS[FIRED][2]]] } };
  },
  ignite(u, tl) {
    const R = RACKS[FIRED], y0 = R[1] - 0.32 - 1.45 * 0.62 - 0.62 ** 2 * 0.9;
    const x = R[0] + 70 * tl * tl + 8 * tl, y = y0 - 0.5 * easeOut(u * 3);
    const follow = smooth((tl - 0.1) / 0.45);
    const puffs = [];
    for (let i = 0; i < 30; i++) { const px = R[0] - 2 + (x - R[0]) * (i / 30); if (px > x - 2.5) continue; puffs.push([px, y + (hash(i, 3) - 0.5) * 0.5, R[2] + (hash(i, 5) - 0.5) * 0.5, 0.5 + 0.8 * hash(i, 2) + tl * 1.4, 0.8 + 0.2 * hash(i, 4)]); }
    const cx = lerp(R[0] + 1, x - 1, follow);
    return {
      jet: { rot: [0, 0, 0], ctl: { door: 1 - smooth(tl / 0.5), ab: 0.2 } },
      missile: { pos: [x, y, R[2]], rot: [tl * 200, 0, 1 + 5 * u], burn: snap(tl / 0.1), plume: 1.5, plumeW: 0.2 },
      cam: cam([cx + 5 - 8 * follow, -4.5 + 0.5 * follow, 13 - 5 * follow], [cx, y + 0.5 - 0.4 * follow, 0], lerp(34, 40, follow), 3 - 10 * follow),
      light: BELOW, tol: 0.25, puffs, smear: tl > 0.12 && tl < 0.45 ? [0.25, 0] : null,
    };
  },
  // ---------- the missile ----------
  xray(u, tl) {
    const x = clamp01(tl / 0.16);
    return { missile: ride({ skin: tl < 0.2 ? 1 : 0, burn: 1 }), xray: tl < 0.2 ? x : 0, cam: camM([1.5, 4, 54], [-0.6, 0.9, 0], 34, -26), tol: 0.3, freeze: true, nearClouds: false, noPunch: true,
      anchors: { mSeeker: Mw([1.5, 0.05, 0.05]), mGuide: Mw([1.05, -0.06, 0.05]), mWarhead: Mw([0.55, 0.06, 0.08]), mMotor: Mw([-0.6, -0.06, 0.05]), mFins: Mw([-1.7, 0.22, 0.1]) } };
  },
  seeker(u, tl, c) {
    const a = Math.sin(tl * 9) * 0.5, b = Math.cos(tl * 6.5) * 0.35;
    const specks = pulses(tl, 5, 16);
    return { missile: ride({ skin: 0, gimbal: [a, b] }), cam: camM([14.2 - u, 2.6, 13], [12.4, 0.3, 0], 30, -24), tol: 0.12, specks, nearClouds: false, anchors: { dish: Mw([1.49, 0.02, 0.05]) } };
  },
  search(u, tl) {
    const specks = pulses(tl, 6, 60);
    const d = droneFar(u);
    return { missile: ride({ steer: [0.2 * Math.sin(tl * 8), 0] }), drone: d, cam: camM([-27 + 3 * u, 6, 9], [40, 9, -2], 40, -8), tol: 0.3, specks, anchors: { target: d.pos } };
  },
  fins(u, tl) {
    const p = flip(tl, 0.2);
    return { missile: ride({ skin: 0, steer: [p * 0.55, 0.2 * p], rot: [0, 0, PITCH + p * 3], plumeW: 0.1, plume: 1.4 }), cam: camM([-15.6 + u, 4.5, 16], [-12.6, 0.2, 0], 34, -20), tol: 0.12, nearClouds: false, anchors: { fin: Mw([-1.68, 0.2, 0.16]) } };
  },
  turn(u, tl) {
    // seen from far off: the missile pulls up through a hard quarter-turn, its smoke trail hanging in the sky behind it
    const R = 40, C = [-30, 30, 0];
    const at = (k) => { const a = (4 + 104 * (1 - (1 - clamp01(k)) ** 1.6)) * DEG; return [C[0] + R * Math.sin(a), C[1] - R * Math.cos(a), 0, a / DEG]; };
    const p = at(u);
    const puffs = [];
    for (let i = 1; i <= 44; i++) { const k = u - i * 0.03; if (k < -0.5) break; const q = k < 0 ? [C[0] + R * Math.sin(4 * DEG) + k * 150, C[1] - R * Math.cos(4 * DEG), 0] : at(k); puffs.push([q[0] + (hash(i, 1) - 0.5), q[1] + (hash(i, 2) - 0.5), (hash(i, 3) - 0.5) * 2, 2.2 + i * 0.16, 0.82 + 0.18 * hash(i, 4)]); }
    return { missile: { pos: [p[0], p[1], 0], rot: [u * 200, 0, p[3]], scale: 5, burn: 1, plume: 1.3, plumeW: 0.22, steer: [0.6, 0] }, cam: cam([-12, 12, 124 - 14 * u], [-12, 12, 0], 40, 8 - 10 * u), tol: 0.3, puffs, vel: [0.4, 0.3, 0] };
  },
  motor(u, tl) {
    return { missile: ride({ skin: 0, plume: 2.8 }), cam: camM([-5 - 2 * u, 3, 25], [-5 - 2 * u, 0, 0], 34, -24), tol: 0.15, nearClouds: false, anchors: { grain: Mw([-1.05, -0.02, 0.04]) } };
  },
  ride(u, tl) {
    return { missile: ride({ plume: 3.2, plumeW: 0.16, rot: [tl * 120, 0, PITCH] }), cam: camM([-27 + 8 * u, 9, 16 - 3 * u], [3, 0, 0], 40, -14), tol: 0.3, velK: 3 };
  },
  // ---------- the drone ----------
  drone(u, tl) {
    return { drone: { pos: [0, 0, 0], rot: [6 * Math.sin(tl * 4), 0, 2], scale: 3 }, cam: cam([27 - 3 * u, 8, 30], [0, 0.2, 0], 34, -6), tol: 0.3, anchors: { target: [0, 0, 0] }, lock: 1 };
  },
  closing(u, tl) {
    // from behind the missile: the drone grows ahead of it, and time slows as the gap closes
    const x = -170 + 150 * (1 - (1 - clamp01(u)) ** 2.6);
    const puffs = [];
    for (let i = 0; i < 12; i++) puffs.push([x - 9 - i * 5, -1.2 + (hash(i, 1) - 0.5), (hash(i, 2) - 0.5), 1 + i * 0.3, 0.85]);
    return { drone: { pos: [0, 0, 0], rot: [0, 0, 2], scale: 3 }, missile: { pos: [x, -1.2, 0.6], rot: [tl * 90, 0, 1], scale: 3, burn: 0.8, plume: 1.2, steer: [0.2, 0] }, cam: cam([x - 19, 5.5, 6], [x + 30, -0.5, 0], 36, -5), tol: 0.3, puffs, anchors: { target: [0, 0, 0] }, lock: 2 };
  },
  hit(u, tl) {
    // slow motion: a ball of fire grows where the drone was; pieces tumble away
    const fire = [], puffs = [];
    const g = easeOut(u * 1.4);
    for (let i = 0; i < 70; i++) {
      const a = hash(i, 1) * 6.283, b = (hash(i, 2) - 0.5) * 3.0, r = (1.5 + 10 * hash(i, 3)) * g;
      const p = [Math.cos(b) * Math.cos(a) * r * 0.8, Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r];
      const hot = (1 - hash(i, 3)) * (1.3 - u);
      fire.push([...p, (3.2 + 3.6 * hash(i, 5)) * (0.45 + 0.55 * g) * (1 - 0.35 * u), hot > 0.62 ? 0xfff6d0 : hot > 0.36 ? 0xffd56a : hot > 0.14 || u < 0.3 ? 0xff9a3c : 0xd9622a]);
    }
    for (let i = 0; i < 26; i++) {
      const a = hash(i, 11) * 6.283, b = (hash(i, 12) - 0.5) * 2.4, r = (6 + 26 * hash(i, 13)) * g;
      puffs.push([Math.cos(b) * Math.cos(a) * r * 0.6, Math.sin(b) * r - 4 * u * u, Math.sin(a) * Math.cos(b) * r, 0.6 + 1.2 * hash(i, 14), 0.55, 1]);
    }
    // dark smoke rolling out round the edge of the fire as it cools
    for (let i = 0; i < 22; i++) { const a = hash(i, 21) * 6.283, b = (hash(i, 22) - 0.5) * 2.6, r = (11 + 6 * hash(i, 23)) * g; if (i < 14 && u > 0.25 + 0.5 * hash(i, 24)) puffs.push([Math.cos(b) * Math.cos(a) * r * 0.7 - 3, Math.sin(b) * r + 2 * u, Math.sin(a) * Math.cos(b) * r, (2.2 + 2.6 * hash(i, 25)) * Math.min(1, (u - 0.25) * 3 + 0.3), 0.4 + 0.12 * hash(i, 26)]); }
    return { cam: cam([-39 - 6 * u, 5.5, 6], [10, -0.5, 0], 36, -5), tol: 0.3, fire, puffs };
  },
  return(u) {
    // a long lens that widens as the jet arrives, so it is big in the frame the whole way in
    const x = 15 + 100 * (1 - u) + 130 * (1 - u) ** 3;
    return { jet: { rot: [18, 0, 4], ctl: { ab: 1, vapour: 0.25, pitch: 0.3 } }, cam: cam([x, -3, 4.5], [0, 0, 0], lerp(11, 48, u ** 2.2)), noPunch: true };
  },
};

// ---- helpers used by the shots ----
// a point in the jet's own space -> world, for a jet turned by rot = [roll, yaw, pitch] (degrees)
function jetPt(s, rot) {
  let [x, y, z] = s; const rest = s.slice(3);
  const r = rot[0] * DEG, p = rot[2] * DEG, w = rot[1] * DEG;
  [y, z] = [y * Math.cos(r) - z * Math.sin(r), y * Math.sin(r) + z * Math.cos(r)];
  [x, y] = [x * Math.cos(p) - y * Math.sin(p), x * Math.sin(p) + y * Math.cos(p)];
  [x, z] = [x * Math.cos(w) + z * Math.sin(w), -x * Math.sin(w) + z * Math.cos(w)];
  return [x, y, z, ...rest];
}
// the missile that is fired, still on (or just below) its launcher. down = metres below its rack
function stowed(down, pitch = 0) { const R = RACKS[FIRED]; return { pos: [R[0], R[1] - down, R[2]], rot: [0, 0, pitch] }; }
// radar pulses: arcs of bright squares leaving the missile's nose
function pulses(tl, n, reach) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const d = fract(tl * 2.2 + k / n) * reach;
    for (let j = -4; j <= 4; j++) { const a = j * 0.085; out.push([...Mw([1.86 + d * Math.cos(a) / MS * 6, d * Math.sin(a) / MS * 6, 0.02]), 0.22 + d * 0.012, 0x3df2ff]); }
  }
  return out;
}
const droneFar = (u) => ({ pos: rotZ([330 - 60 * u, 26, -14], PITCH), rot: [0, 0, 0], scale: 3 });

// ---- how far the world has slid at every frame (so slow motion slows the clouds too) ----
const N = Math.round(DURATION * FPS);
const SCROLL = [[0, 0, 0]];
for (let f = 0; f < N; f++) {
  const t = (f + 0.5) / FPS, s = shotAt(t), st = F[s.id]((t - s.t0) / (s.t1 - s.t0), t - s.t0, 0);
  const v = st.vel ?? [1, 0, 0], k = V * speedAt(t) * (st.velK ?? 1) / FPS, p = SCROLL[f];
  SCROLL.push([p[0] + v[0] * k, p[1] + v[1] * k, p[2] + v[2] * k]);
}
// the world clock: runs at full speed normally, crawls in slow motion (drives spinning blades, flames, air)
const CLOCK = [0];
for (let f = 0; f < N; f++) CLOCK.push(CLOCK[f] + speedAt((f + 0.5) / FPS) / FPS);
const table = (T, t) => { const f = clamp01(t / DURATION) * N, i = Math.min(N - 1, Math.floor(f)), u = f - i; return Array.isArray(T[i]) ? T[i].map((v, k) => v + (T[i + 1][k] - v) * u) : T[i] + (T[i + 1] - T[i]) * u; };

/** The full state at time t (seconds). */
export function stateAt(t) {
  t = ((t % DURATION) + DURATION) % DURATION;
  const s = shotAt(t), u = (t - s.t0) / (s.t1 - s.t0), clock = table(CLOCK, t);
  const st = F[s.id](u, t - s.t0, clock);
  // on the second beat of a shot the lens snaps tighter: a punch-in, drawn fresh so the pixels stay clean
  const beat = Math.floor((t - s.t0) / BEAT + 1e-4);
  if (beat % 2 === 1 && !st.noPunch) st.cam.fov *= 0.82;
  // every hit also kicks the camera round a few degrees; it springs straight back
  if (!st.freeze && !st.calm && !globalThis.CALM) for (const [ht, k] of HITS) { const age = t - ht; if (age > -1e-6 && age < 0.25 && k >= 0.3) st.cam.roll = (st.cam.roll ?? 0) + (Math.round(ht / BEAT * 2) % 2 ? -1 : 1) * 7 * k * Math.exp(-age / 0.06); }
  st.shot = s; st.u = u; st.t = t; st.clock = clock; st.speed = speedAt(t);
  st.scroll = table(SCROLL, t);
  // the last shot runs into the first one, so its clouds are placed by counting back from the loop point
  if (s.id === 'return') st.scroll = [V * (t - DURATION), 0, 0];
  return st;
}
export { V };
