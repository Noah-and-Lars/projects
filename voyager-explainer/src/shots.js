// The staging of every shot: for a time t it returns a "state" that scene.js can pose.
// Each shot is a small function of u (0 at its first frame .. 1 at its last) and tl (seconds into it).
// In space the probe's dish (+y in its own space) points back home, towards the Sun, so the Sun's
// light comes from +y and the probe travels towards -y.
import { DURATION, SHOTS, shotAt, B } from './timeline.js';
import { clamp01, smooth, lerp } from './geo.js';
import { liftAt } from './launch.js';

const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const easeOut = (u) => 1 - (1 - clamp01(u)) ** 3;
const easeIn = (u) => clamp01(u) ** 3;
const easeInOut = (u) => { u = clamp01(u); return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2; };
const cam = (pos, look, fov = 40, roll = 0) => ({ pos, look, fov, roll });
/** a point d units from the probe towards the planet at the origin */
const toward = (P, d) => { const l = Math.hypot(...P); return P.map((v) => v - (v / l) * d); };
const camMix = (a, b, u) => ({ pos: mix(a.pos, b.pos, u), look: mix(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll ?? 0, b.roll ?? 0, u) });

export const SUN = [0.22, 1, 0.3];
const SUN_SKY = [0.1, 1, 0.16];
// in the two shots that look along the probe's path the probe is turned so home is +z (the camera cannot look straight up)
const HOME = [0.15, 0.3, 1], HOME_SKY = [0.06, 0.1, 1];
const space = (o = {}) => ({ sunDir: null, ...o });
const probe = (o = {}) => ({ pos: [0, 0, 0], rot: [0, 0, 0], ...o });

// the opening close-up, which is also the last frame (the video loops)
export const CLOSE = cam([5.2, 3.2, 8.6], [0.4, 0.1, 0], 42, -6);
const FARCAM = cam([30, 10, 68], [0, -1, 0], 22, -6);
// a slow spin of the probe so it never looks frozen; the same at t = 0 and t = 45
const spin = (t) => [0, 18 + 8 * Math.sin((t / DURATION) * Math.PI * 2), -14];

const F = {
  // ---------- hook: close on the probe, then pull back until it is a speck ----------
  hook(u, tl, t) {
    return { probe: probe({ rot: spin(t) }), cam: camMix(CLOSE, FARCAM, easeOut(u * 1.05)), light: SUN, space: space(), dust: 0.4 };
  },
  // ---------- 1977, old film ----------
  ignite(u, tl) {
    const lt = -0.3 + tl * 1.0;                                  // the boosters light 0.3 s in
    return { launch: { t: lt }, cam: cam([13, -3.5, 34], [0, 9 + 2 * u, 0], 52, 0), light: [0.6, 0.45, 0.4], ambient: 1, old: 1, tol: 1, shake: lt > 0 ? 0.6 : 0 };
  },
  liftoff(u, tl) {
    const lt = 1.2 + tl * 2.2;
    const L = liftAt(lt);
    return { launch: { t: lt }, cam: cam([24, 10, 132], [-3, 26 + L * 0.6, 0], 44, 0), light: [0.6, 0.45, 0.4], ambient: 1, old: 1, tol: 1, shake: 0.25 };
  },
  climb(u, tl) {
    const lt = 6 + tl * 4.5;
    const L = liftAt(lt);
    return { launch: { t: lt }, cam: cam([60, 4, 160], [0, 26 + L, 0], lerp(40, 30, u), -4), light: [0.6, 0.45, 0.4], ambient: 1, old: 1, tol: 1.5, shake: 0.15 };
  },
  // ---------- the planets: the camera rides with the probe, the planet slides past behind ----------
  jupiter(u, tl) {
    const P = mix([-1100, 520, 2650], [820, 300, 2500], u);
    const off = [3.5, 3.5, 0];
    return {
      jupiter: { pos: [0, 0, 0], scale: 700, spin: 0.6 + tl * 0.05, sun: [0.85, 0.15, 0.6], io: [1.35, 0.06, 0.9] },
      probe: probe({ pos: P, rot: [10, -30 + 25 * u, -20] }),
      cam: cam(P.map((v, i) => v + off[i] + (v / Math.hypot(...P)) * 22), toward(P, 300), 50, -8 + 6 * u),
      light: [0.85, 0.15, 0.6], space: space(), smear: tl < 0.12 ? [-0.6, 0.1] : null,
    };
  },
  saturn(u, tl) {
    const P = mix([1300, 1200, 3300], [-700, 800, 3300], u);
    const off = [0.5, 3.5, 0];
    return {
      saturn: { pos: [0, 0, 0], scale: 600, sun: [0.7, 0.35, 0.6], titan: [-2.4, 0.3, 1.5] },
      probe: probe({ pos: P, rot: [0, 60 - 30 * u, 18] }),
      cam: cam(P.map((v, i) => v + off[i] + (v / Math.hypot(...P)) * 22), toward(P, 300), 52, -14 + 6 * u),
      light: [0.7, 0.35, 0.6], space: space(), smear: tl < 0.1 ? [0.6, -0.1] : null,
    };
  },
  away(u, tl) {
    // the probe shoots off into the dark; Saturn falls away behind the camera
    const d = 10 + 260 * easeIn(u * 0.9 + 0.1);
    return {
      saturn: { pos: [-900, -500, -2600], scale: 600, sun: [0.7, 0.35, 0.6] },
      probe: probe({ pos: [0, -d * 0.25, -d], rot: [-60, 20, 10 + 40 * u] }),
      cam: cam([3, 2.5, 9], [0, -1, -12], lerp(44, 36, u), 4), light: [0.4, 0.8, 0.45], space: space(), dust: 1.6 + 2 * u, dustDir: [0, 0.25, 1], smear: tl < 0.1 ? [-0.5, -0.3] : null,
    };
  },
  // ---------- 1. how far: from behind the probe, looking back at the Sun ----------
  far(u) {
    // the dish points home (+z here); the camera hangs behind the probe and looks back past it at the Sun
    return {
      probe: probe({ rot: [90, 0, 25 + 10 * u] }),
      cam: camMix(cam([3, -7.5, -27], [3, 2.5, 30], 40, 6), cam([2.2, -6, -21], [3, 2.2, 30], 40, 2), easeInOut(u)),
      light: HOME, space: space({ sunDir: HOME_SKY }), dust: 0.3, dustDir: [0, 0, 1],
    };
  },
  // ---------- 2. the record: glide in to the bay it is bolted to, then the record itself ----------
  toRecord(u) {
    const a = cam([7, 2.2, 9], [0, 0, 0], 40, 0), b = cam([-1.6, 0.35, 2.4], [-0.56, 0.0, 0.76], 40, 0);
    return { probe: probe(), cam: camMix(a, b, easeInOut(u)), light: [-0.5, 0.55, 0.75], space: space() };
  },
  record(u, tl, t) {
    const open = smooth((t - B(44.6)) / (B(46.2) - B(44.6)));
    return {
      record: { pos: [0, 0, 0], open },
      cam: camMix(cam([0, 3.1, 2.7], [0, 0.2, 0.1], 44), cam([0, 4.6, 1.15], [0, 0.0, -0.7], 46), easeInOut(open)),
      light: [0.3, 0.9, 0.45], tol: 0.04, space: space(),
    };
  },
  // ---------- 3. what happens next: a slow turn round the probe ----------
  power(u, tl, t) {
    const a = 0.3 + 0.5 * u;
    return {
      probe: probe({ rot: spin(t) }),
      cam: cam([Math.sin(a) * 13, 3 - 1.5 * u, Math.cos(a) * 13], [-0.5, -0.6, 0], 40, -4), light: SUN, space: space(),
    };
  },
  // ---------- the slow drift towards a far-off star ----------
  drift(u) {
    // the probe drifts away from home (-z) towards a far red dwarf
    return {
      dwarf: { pos: [-150, 260, -2600], scale: 14 + 6 * u },
      probe: probe({ rot: [90, 0, 30 + 6 * u] }),
      cam: camMix(cam([7, 6.5, 40], [-1.2, 1.6, -60], 34, -3), cam([5.5, 5.2, 32], [-1.4, 2.2, -60], 32, -3), u),
      light: HOME, space: space(),
    };
  },
  // ---------- the ending: from far away, slowly back in to the opening close-up ----------
  end(u, tl, t) {
    // a slow drift in while the words are up, then (once they have gone) a quick glide back to the opening close-up
    const k = clamp01((t - B(88)) / (DURATION - B(88)));
    const far = camMix(cam([60, 22, 150], [0, -2, 0], 20, -6), cam([48, 18, 120], [0, -2, 0], 20, -6), u);
    return { probe: probe({ rot: spin(t) }), cam: camMix(far, CLOSE, easeInOut(k)), light: SUN, space: space(), dust: 0.4 };
  },
};

export function stateAt(t) {
  t = ((t % DURATION) + DURATION) % DURATION;
  const s = shotAt(t);
  const u = (t - s.t0) / (s.t1 - s.t0), tl = t - s.t0;
  const st = F[s.id](u, tl, t);
  return { ...st, t, shot: s, clock: t };
}
export { SHOTS };
