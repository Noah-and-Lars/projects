// The director. For any moment t (seconds) it opens the machine, lights the plasma,
// runs the pipes and the turbine, moves the camera, and reports where things are on
// screen so the HUD can point at them.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H, FPS, DURATION, T, HITS, speedAt, microAt, openAt, plasmaOnAt, hotAt, tempAt, wallHeatAt, powerSolidAt } from './timeline.js';
import { G, PAL } from './materials.js';
import { DEG, FLOOR_Y, RC, A, OFF, dPoint, buildSpecks } from './geo.js';
import { buildReactor, buildMicro } from './models.js';
import { buildPlant } from './plant.js';

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const fract = (x) => ((x % 1) + 1) % 1;
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const hash = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const F = FLOOR_Y;

// Which slices come off when the machine is opened (the ones facing the camera).
const OPEN_MACHINE = [1, 2, 3, 4, 5, 6, 7];
const OPEN_FLASK = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const MICRO = [0, 300, 0];                 // the close-up world floats high above the hall
const HOOK = { pos: [5, 30, 50], look: [0, 3.5, 0], fov: 40 };

// ---- the camera's moves. cut: true = jump straight there (a hard cut) ----
const KEYS = [
  { t: 0, ...HOOK },
  { t: 3.2, pos: [4.4, 28.6, 47.2], look: [0, 3.3, 0], fov: 40, ease: 'lin' },
  // the whole machine, shut; then it bursts open
  { t: 3.2, cut: true, pos: [-12, 20, 74], look: [0, 1.5, 6], fov: 44 },
  { t: 4.8, pos: [-10, 21, 71], look: [0, 1, 6], fov: 44, ease: 'lin' },
  { t: 5.7, pos: [2, 30, 56], look: [0, 1, 2], fov: 42, ease: 'o' },
  { t: 6.4, pos: [3, 30, 54], look: [0, 1, 1], fov: 42, ease: 'lin' },
  // 1 fuel: the store, then the gas in the ring, then inside the plasma
  { t: 6.4, cut: true, pos: [32, 25, 9], look: [24.2, -3.5, -15.5], fov: 40 },
  { t: 8.8, pos: [31, 23.5, 7.5], look: [24, -3.3, -15.3], fov: 40, ease: 'lin' },
  { t: 8.8, cut: true, pos: [5, 30, 50], look: [0, 2.5, 0], fov: 40 },
  { t: 9.2, pos: [5, 29, 48], look: [0, 2.3, 0.5], fov: 40, ease: 'lin' },
  { t: 9.6, pos: [3, 15, 27], look: [0, 0.5, 5], fov: 30, ease: 'i' },
  { t: 9.6, cut: true, pos: [MICRO[0], MICRO[1], 26], look: MICRO, fov: 40 },
  { t: 12.8, pos: [MICRO[0] + 1, MICRO[1], 24.5], look: MICRO, fov: 40, ease: 'lin' },
  { t: 12.8, cut: true, pos: [9, 25, 47], look: [0, 2.5, 0], fov: 40 },
  { t: 14.4, pos: [7.5, 24.5, 45], look: [0, 2.5, 0], fov: 40, ease: 'lin' },
  // 2 heat: centre magnet, beam gun, microwave tubes, then the white-hot ring
  { t: 14.4, cut: true, pos: [4, 17, 31], look: [0, 2.2, 0], fov: 34 },
  { t: 16.0, pos: [3, 15.5, 28.5], look: [0, 2.0, 0], fov: 34, ease: 'lin' },
  { t: 16.0, cut: true, pos: [42, 6, 21], look: [19, 0.5, -1], fov: 46 },
  { t: 17.6, pos: [40, 6.4, 22.5], look: [18.5, 0.3, -0.5], fov: 44, ease: 'lin' },
  { t: 17.6, cut: true, pos: [-43, 5, 19], look: [-24, 0.5, -3], fov: 46 },
  { t: 19.2, pos: [-41.5, 5.5, 18], look: [-23.5, 0.8, -3], fov: 44, ease: 'lin' },
  { t: 19.2, cut: true, ...HOOK },
  { t: 20.4, pos: [4.5, 28.4, 47], look: [0, 3.3, 0], fov: 40, ease: 'lin' },
  { t: 20.8, pos: [3, 15, 27], look: [0, 0.5, 5], fov: 30, ease: 'i' },
  { t: 20.8, cut: true, pos: [MICRO[0], MICRO[1], 26], look: MICRO, fov: 40 },
  { t: 24.0, pos: [MICRO[0] - 1, MICRO[1], 24.5], look: MICRO, fov: 40, ease: 'lin' },
  // 3 magnets, the gap, the cold plant, coldest next to hottest
  { t: 24.0, cut: true, pos: [-23, 10, 29], look: [-7, 1.5, 4], fov: 36 },
  { t: 25.4, pos: [-21.5, 10, 28], look: [-7, 1.5, 4], fov: 36, ease: 'lin' },
  { t: 26.1, pos: [22, 21, 31], look: [6, 3.2, 3], fov: 34, ease: 'whip' },
  { t: 27.2, pos: [21, 20.5, 30], look: [6, 3.2, 3], fov: 34, ease: 'lin' },
  { t: 27.2, cut: true, pos: [-9, 6.5, 32], look: [6.0, 0.6, 2.3], fov: 32 },
  { t: 28.8, pos: [-8, 6, 30], look: [6.0, 0.6, 2.3], fov: 32, ease: 'lin' },
  { t: 28.8, cut: true, pos: [-41, 9, 6], look: [-27, -3.5, -16], fov: 46 },
  { t: 30.4, pos: [-40, 8.4, 5], look: [-27, -3.7, -16], fov: 44, ease: 'lin' },
  { t: 30.4, cut: true, pos: [-5, 5, 26], look: [7.6, 0.9, 2.6], fov: 30 },
  { t: 33.6, pos: [-4, 4.6, 24.5], look: [7.6, 0.9, 2.6], fov: 30, ease: 'lin' },
  // 4 energy: neutrons into the wall (slow motion), then boiler, turbine, generator, pylon
  { t: 33.6, cut: true, pos: [-3, 3, 20], look: [8.6, 0.6, 3.2], fov: 32 },
  { t: 36.8, pos: [-2, 2.6, 18.5], look: [8.8, 0.5, 3.2], fov: 32, ease: 'lin' },
  { t: 36.8, cut: true, pos: [-33, 5, 46], look: [-16, -1.5, 26], fov: 42 },
  { t: 38.1, pos: [-32, 5, 45], look: [-16, -1.5, 26], fov: 42, ease: 'lin' },
  { t: 38.8, pos: [-9, 2, 49], look: [-4.5, -3.6, 27], fov: 40, ease: 'whip' },
  { t: 39.7, pos: [-8.5, 2, 48.5], look: [-4.3, -3.6, 27], fov: 40, ease: 'lin' },
  { t: 40.4, pos: [25, 4, 48], look: [10.5, -2.6, 27], fov: 42, ease: 'whip' },
  { t: 41.6, pos: [24.5, 4, 47.5], look: [10.5, -2.6, 27], fov: 42, ease: 'lin' },
  { t: 41.6, cut: true, pos: [16, 4, 63], look: [13, -4.6, 27], fov: 44 },
  { t: 43.2, pos: [15, 4.4, 61], look: [13, -4.6, 27], fov: 44, ease: 'lin' },
  // 5 is it real yet?
  { t: 43.2, cut: true, pos: [6, 28, 52], look: [0, 9.5, 0], fov: 42 },
  { t: 46.4, pos: [3, 27, 50], look: [0, 9.5, 0], fov: 42, ease: 'lin' },
  { t: 46.4, cut: true, pos: [3, 5, 66], look: [4, -4.4, 27], fov: 44 },
  { t: 48.8, pos: [6, 5.4, 64], look: [5, -4.4, 27], fov: 44, ease: 'lin' },
  { t: 48.8, cut: true, pos: [-8, 27, 51], look: [0, 9.5, 0], fov: 42 },
  { t: 51.2, pos: [-5, 27, 50], look: [0, 9.5, 0], fov: 42, ease: 'lin' },
  // the whole chain from above, then back to the opening shot (which makes the loop seamless)
  { t: 51.2, cut: true, pos: [8, 70, 84], look: [0, -3, 8], fov: 44 },
  { t: 52.8, pos: [9, 67, 81], look: [0, -3, 8], fov: 44, ease: 'lin' },
  { t: 53.6, ...HOOK, ease: 'whip' },
  { t: 54.4, ...HOOK },
];
const EASE = {
  lin: (u) => u, io: smooth, i: (u) => u * u * u, o: (u) => 1 - (1 - u) * (1 - u),
  whip: (u) => (u < 0.5 ? 16 * u ** 5 : 1 - ((-2 * u + 2) ** 5) / 2),
};

// The "world clock": it runs at full speed normally and crawls during slow motion.
// It drives the plasma's shimmer and the blobs in the pipes.
const CLOCK = [0];
for (let f = 1; f <= DURATION * FPS; f++) CLOCK.push(CLOCK[f - 1] + (0.07 + 0.93 * speedAt(f / FPS)) / FPS);
const LOOP = 10 / 9;                        // the plasma's streak pattern repeats every 1.11 s of clock time
const CLOCK_K = (Math.ceil(CLOCK[CLOCK.length - 1] / LOOP) * LOOP) / CLOCK[CLOCK.length - 1];
const clockAt = (t) => { const f = clamp01(t / DURATION) * DURATION * FPS, i = Math.floor(f); return (CLOCK[i] + (CLOCK[Math.min(i + 1, CLOCK.length - 1)] - CLOCK[i]) * (f - i)) * CLOCK_K; };

// turn a point given in the beam gun's own frame into hall coordinates (the gun is turned 20 degrees)
const gun = (x, y, z) => { const a = 20 * DEG; return [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)]; };
const polar = (r, y, deg) => [r * Math.cos(deg * DEG), y, r * Math.sin(deg * DEG)];

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, LOW_W / LOW_H, 0.5, 900);
  const R = buildReactor(); scene.add(R.root);
  const P = buildPlant(); scene.add(P.group);
  const M = buildMicro(); M.group.position.set(...MICRO); scene.add(M.group);
  const shell = new THREE.Group(); scene.add(shell);
  const NN = 70, neutrons = buildSpecks(NN, PAL.white, 0.2); scene.add(neutrons.mesh);
  const nSeed = [];
  for (let i = 0; i < NN; i++) nSeed.push({ ph: i === 0 ? 34 : 24 + hash(i, 1) * 132, th: i === 0 ? 8 : hash(i, 2) * 360, u0: i === 0 ? 0 : hash(i, 3) });
  const motes = buildSpecks(40, PAL.magenta, 0.5); M.group.add(motes.mesh);

  const v = new THREE.Vector3(), pos = new THREE.Vector3(), look = new THREE.Vector3(), right = new THREE.Vector3(), upv = new THREE.Vector3();
  const project = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };
  const coilCol = new THREE.Color(PAL.coil), iceCol = new THREE.Color(PAL.ice), lampOff = new THREE.Color(PAL.steelDark), lampOn = new THREE.Color(PAL.yellow);

  function neutronAt(i, phase) {
    const s = nSeed[i], u = fract(s.u0 + phase), th = s.th * DEG;
    const w = dPoint(th, OFF.wallIn + 0.05);
    const r = RC + 0.5 * Math.cos(th) + (w[0] - RC - 0.5 * Math.cos(th)) * u, y = 0.7 * Math.sin(th) + (w[1] - 0.7 * Math.sin(th)) * u;
    return [...polar(r, y, s.ph), u];
  }

  function update(t) {
    const micro = microAt(t), open = openAt(t), clock = clockAt(t), speed = speedAt(t);
    const hot = hotAt(t), on = plasmaOnAt(t), heat = wallHeatAt(t);
    G.uTime.value = clock;

    // ---- the machine: slices fly outwards as it opens ----
    for (const s of R.sectors) {
      const off = OPEN_MACHINE.includes(s.userData.i) ? open : 0;
      s.visible = off < 0.98; s.position.set(s.userData.dir[0] * off * 34, off * 6, s.userData.dir[1] * off * 34);
    }
    for (const c of R.cryoSecs) {
      const off = OPEN_FLASK.includes(c.userData.i) ? open : 0;
      c.visible = off < 0.98; c.position.set(c.userData.dir[0] * off * 40, 0, c.userData.dir[1] * off * 40);
    }
    R.lid.visible = open < 0.98; R.lid.position.y = open * 46;
    R.plasmaMat.uniforms.uHot.value = hot; R.plasmaMat.uniforms.uOn.value = on;
    R.plasma.visible = on > 0.01; R.legs.visible = on > 0.5 && hot > 0.5;
    R.M.strike.uniforms.uEmissive.value = hot > 0.5 ? 0.8 : 0;
    R.M.strike.uniforms.uColor.value.set(hot > 0.5 ? PAL.hot : PAL.tungsten);
    for (const m of R.M.firstWall) m.uniforms.uHeat.value = heat;
    for (const m of R.M.wall) m.uniforms.uHeat.value = heat * 0.5;
    R.M.hotMain.uniforms.uHeat.value = t >= T.ch4 && t < T.ch5 ? heat * 0.8 : 0;
    // magnets: status lights blink on the beat; the D magnets flash when they are introduced
    const beat = Math.exp(-5 * fract(t / 0.4));
    R.M.coilLight.uniforms.uEmissive.value = 0.55 + 0.4 * beat;
    const flashD = t >= T.ch3 && t < T.rings ? Math.exp(-4 * fract((t - T.ch3) / 0.8)) : 0;
    R.M.coil.forEach((m, k) => m.uniforms.uColor.value.copy(coilCol).lerp(iceCol, flashD * (k ? 0.75 : 0.45)));
    const solOn = (t >= T.ch2 && t < T.beam) || (t >= T.rings && t < T.gap);
    R.solBands.forEach((b, k) => { const p = solOn ? (Math.floor(t / 0.1) % 6 === k ? 1 : 0.35) : 0.6; b.material.uniforms.uEmissive.value = 0.3 + 0.65 * p; b.material.uniforms.uColor.value.set(solOn && p === 1 ? PAL.white : PAL.cyan); });

    // ---- heating ----
    const beamOn = t >= T.beam && t < T.micro2;
    P.beam.visible = beamOn && Math.floor(t * 30) % 4 !== 3;
    P.nbiLight.material.uniforms.uEmissive.value = beamOn ? 0.95 : 0.25;
    const wavesOn = t >= T.waves && t < T.micro2;
    P.tubes.forEach((b, k) => { b.material.uniforms.uEmissive.value = wavesOn ? (Math.floor(t * 10 + k) % 2 ? 0.95 : 0.5) : 0.15; });
    P.racks.forEach((b, k) => { b.material.uniforms.uEmissive.value = hash(k, Math.floor(t * 3)) > 0.3 ? 0.8 : 0.2; });
    P.hall.screens.forEach((b, k) => { b.material.uniforms.uEmissive.value = hash(k + 9, Math.floor(t * 2)) > 0.25 ? 0.6 : 0.3; });

    // ---- fuel, cold and power lines ----
    const fuelOn = t >= T.inject - 0.4 && t < T.micro1 ? 1 : 0;
    P.fuelFlow.update((t - T.inject) * 1.1, fuelOn);
    P.drum.rotation.y = fuelOn ? t * 14 : 0;
    P.coldFlow.update(clock * 0.22, 1);
    const solid = powerSolidAt(t), flick = t >= T.notYet && t < T.notYet + 0.5 ? Math.floor(t * 30) % 2 : 0;
    for (const m of P.powerMats) m.uniforms.uAlpha.value = solid || flick ? 1 : 0.42;
    P.hotFlow.update((t - T.boiler) * 0.3, solid ? ramp(t, T.boiler, T.boiler + 1.0) : 0);
    P.steamFlow.update((t - T.boiler) * 0.45, solid ? ramp(t, T.boiler + 0.8, T.turbine) : 0);
    const lit = t >= T.power && t < T.notYet;
    P.wireFlow.update((t - T.power) * 0.6, lit ? ramp(t, T.power, T.power + 0.5) : 0);
    P.lamp.material.uniforms.uEmissive.value = lit ? 0.95 : 0; P.lamp.material.uniforms.uColor.value.copy(lit ? lampOn : lampOff);
    P.genBand.material.uniforms.uEmissive.value = lit ? 0.7 : solid ? 0.2 : 0;
    const tau = clamp01((t - (T.turbine - 0.4)) / 1) , run = Math.max(0, Math.min(t, T.notYet) - (T.turbine - 0.4));
    const spin = solid || t >= T.notYet ? (run < 1 ? 4.5 * run * run : 4.5 + 9 * (run - 1)) : 0;
    P.rotor.rotation.x = spin; P.shaft.rotation.x = spin;

    // ---- neutrons flying out of the plasma into the wall (chapter 4) ----
    const nOn = t >= T.ch4 && t < T.ch5;
    neutrons.mesh.visible = nOn;
    const nPhase = t < T.boiler ? (t - T.ch4) * 0.15 : (T.boiler - T.ch4) * 0.15 + (t - T.boiler) * 0.7;
    if (nOn) { for (let i = 0; i < NN; i++) { const p = neutronAt(i, nPhase); neutrons.set(i, p[0], p[1], p[2], p[3] > 0.93 ? 1.9 : 1); } neutrons.done(); }

    // ---- inside the plasma ----
    M.group.visible = micro > 0;
    let nucD = [0, 99, 0], nucT = [0, -99, 0], nucHe = [0, -99, 0], nucN = [0, 99, 0];
    if (micro) {
      M.backMat.uniforms.uColor.value.set(micro === 1 ? 0x2a1848 : 0x6a1c4c);
      for (let i = 0; i < motes.n; i++) { const sp = micro === 1 ? 1.2 : 5; motes.set(i, ((hash(i, 5) * 60 + (t * sp + i) * (0.6 + hash(i, 6))) % 60) - 30, hash(i, 7) * 44 - 22, -6 - hash(i, 8) * 26, 0.6 + hash(i, 9)); }
      motes.done();
      let d, fused = false;
      if (micro === 1) {
        d = t < T.bounce ? 11 - 8.4 * (1 - (1 - ramp(t, T.micro1, T.bounce)) ** 2.2) : 2.6 + 6 * smooth(ramp(t, T.bounce, T.cold + 0.4));
      } else {
        d = 10.5 - 9.6 * ramp(t, T.micro2, T.fuse) ** 1.6; fused = t >= T.fuse;
      }
      const wob = micro === 1 && Math.abs(t - T.bounce) < 0.25 ? Math.sin(t * 90) * 0.12 : 0;
      nucD = [0.35 + wob, d, 0]; nucT = [-0.35 - wob, -d, 0];
      M.D.visible = M.T.visible = !fused; M.He.visible = M.N.visible = fused;
      M.D.position.set(...nucD); M.T.position.set(...nucT);
      M.D.rotation.set(t * 0.7, t * 0.9, 0); M.T.rotation.set(-t * 0.6, t * 0.8, 0.4);
      const a = t - T.fuse;
      if (fused) {
        nucHe = [-0.4 - a * 0.9, -0.6 - a * 1.5, 0]; nucN = [0.8 + a * 5.2, 0.8 + a * 11.5, 0];
        M.He.position.set(...nucHe); M.He.rotation.set(t, t * 0.7, 0);
        M.N.position.set(...nucN);
      }
      M.flash.visible = fused && a < 0.4; M.flash.scale.setScalar(1 + a * 34);
      M.flash.material.uniforms.uAlpha.value = fused ? clamp01(1 - a / 0.4) : 1;
      M.trail.forEach((b, i) => { b.visible = fused; const k = Math.max(0, a - 0.035 * (i + 1)); b.position.set(0.8 + k * 5.2, 0.8 + k * 11.5, -0.2); });
    }

    // ---- camera ----
    let ka = KEYS[0], kb = KEYS[KEYS.length - 1];
    for (let i = 0; i < KEYS.length; i++) if (KEYS[i].t <= t) { ka = KEYS[i]; kb = KEYS[Math.min(i + 1, KEYS.length - 1)]; }
    if (kb.cut) kb = ka;
    const u = kb === ka || kb.t === ka.t ? 0 : EASE[kb.ease ?? 'io'](clamp01((t - ka.t) / (kb.t - ka.t)));
    pos.set(...ka.pos).lerp(v.set(...kb.pos), u);
    look.set(...ka.look).lerp(v.set(...kb.look), u);
    const fov = ka.fov + (kb.fov - ka.fov) * u;
    let shake = 0, punch = 0;
    for (const [ht, s] of HITS) {
      const age = t - ht;
      if (age < 0 || age > 0.5) continue;
      shake += s * Math.exp(-age * 11); punch += s * Math.exp(-age * 8);
    }
    camera.fov = fov * (1 - 0.07 * Math.min(1.2, punch));
    camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(look);
    if (shake > 0.01) {
      const dist = Math.min(60, pos.distanceTo(look));
      camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0); upv.setFromMatrixColumn(camera.matrixWorld, 1);
      const sx = shake * 0.012 * dist * Math.sin(t * 173), sy = shake * 0.012 * dist * Math.cos(t * 131);
      camera.position.addScaledVector(right, sx).addScaledVector(upv, sy);
      look.addScaledVector(right, sx).addScaledVector(upv, sy);
      camera.lookAt(look);
    }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();

    // ---- where things are on screen ----
    const mp = (p) => project(MICRO[0] + p[0], MICRO[1] + p[1], MICRO[2] + p[2]);
    const cut = (r, y) => project(...polar(r, y, 20));               // a point on the right-hand cut face
    const n0 = neutronAt(0, nPhase);
    const anchors = {
      lidEdge: project(-9, 11, 10), person: project(9, F + 1.9, 19.5),
      tankD: project(21.5, F + 4.5, -17.4), tankT: project(27.5, F + 4.5, -17.4), gun: project(20.4, -1.0, -9.9),
      nucD: mp(nucD), nucT: mp(nucT), nucHe: mp(nucHe), nucN: mp(nucN),
      plasma: project(0, 1.2, RC + 0.8), solenoid: project(0, 4.2, 1.7),
      nbi: project(...gun(21.5, 2.3, 8.7)), tubes: project(-24.4, F + 4.4, -0.8),
      dcoil: project(...polar(RC + A + OFF.coilOut, 0.5, 165)), ring: project(...polar(11.9, 2.7, 12)),
      plasmaCut: project(...polar(RC + 0.6, 0.6, 32)), gapCut: cut(RC + A + 0.08, 0), coilCut: project(...polar(RC + A + 2.3, 1.2, 5)), tileCut: cut(RC + A + 0.7, -0.9),
      coldTanks: project(-29, F + 4.9, -15.6), neutron: project(n0[0], n0[1], n0[2]),
      boiler: project(-18, F + 8.6, 29.6), turbine: project(-3.3, F + 7.6, 27), generator: project(7, F + 6.9, 29.3), lamp: project(23.5, 7.9, 27),
    };
    return { t, xray: 0, anchors, shake, speed, temp: tempAt(t), micro, hot };
  }
  return { scene, camera, update, shell };
}
