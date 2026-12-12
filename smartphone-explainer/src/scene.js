// The director. For any moment t (seconds) it poses the phone, the finger, the
// signal and the camera, and reports where things are on screen so the HUD can
// point at them.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H, FPS, DURATION, BEAT, T, TAPS, SLOW_TARGET, HITS, tapPos, speedAt, explodeAt, msSinceTap } from './timeline.js';
import { G, PAL } from './materials.js';
import { buildPhone, buildFinger, buildPulse, buildRoom, LAYER_Y, LAYER_UP, GLASS_TOP, CHIP, MOTOR, RIBBON_Z, TOUCH_RIBBON_X, DISPLAY_RIBBON_X, TRACE_X } from './models.js';

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const fract = (x) => ((x % 1) + 1) % 1;
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const hash = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);

// ---- the camera's moves. cut: true = jump straight there (a hard cut) ----
const KEYS = [
  // hook: looking down at the phone, real speed
  { t: 0, pos: [5.5, 31, -14], look: [-1.3, 0, 4.2], fov: 42 },
  { t: 3.2, pos: [5.0, 30, -13.5], look: [-1.3, 0, 4.2], fov: 42, ease: 'lin' },
  // the slow tap: swoop down low, then the phone bursts open
  { t: 4.0, pos: [11, 9, -19], look: [0, 1.6, 0.5], fov: 44, ease: 'i' },
  { t: 4.8, pos: [17, 11, -27], look: [0, 3.2, 0], fov: 44, ease: 'o' },
  // 1 touch grid
  { t: 4.8, cut: true, pos: [14, 13.5, -16.5], look: [-0.2, 5.4, -0.2], fov: 40 },
  { t: 6.5, pos: [11.5, 12.6, -13.5], look: [-0.5, 5.8, -0.5], fov: 38, ease: 'lin' },
  { t: 8.0, pos: [11.0, 12.3, -13], look: [-0.5, 5.8, -0.5], fov: 38, ease: 'lin' },
  { t: 8.5, pos: [11.0, 12.3, -13], look: [-0.5, 5.8, -0.5], fov: 38 },
  { t: 9.3, pos: [9.5, 10.5, -3.5], look: [-1.8, 5.4, 3.6], fov: 40, ease: 'whip' },
  { t: 11.2, pos: [8.5, 9.6, -1.5], look: [-2.2, 5.0, 5.6], fov: 38, ease: 'lin' },
  // 2 chip
  { t: 12.2, pos: [5.5, 5.4, -2.6], look: [-1.5, 0.7, 4.8], fov: 36, ease: 'whip' },
  { t: 13.2, pos: [4.2, 4.6, -1.2], look: [-1.0, 0.5, 4.4], fov: 32, ease: 'io' },
  { t: 17.6, pos: [2.0, 5.2, -0.6], look: [-0.8, 0.5, 4.4], fov: 32, ease: 'lin' },
  // 3 screen
  { t: 18.5, pos: [8.5, 10.5, -14], look: [0, 3.4, 0.8], fov: 40, ease: 'whip' },
  { t: 19.2, pos: [8.0, 10.2, -13.4], look: [0, 3.4, 0.8], fov: 40, ease: 'lin' },
  { t: 19.2, cut: true, pos: [0.5, 8.7, -7.0], look: [-0.8, 3.4, -0.5], fov: 28 },
  { t: 20.6, pos: [-0.4, 5.1, -2.6], look: [-0.8, 3.4, -0.45], fov: 26, ease: 'io' },
  { t: 22.4, pos: [-0.45, 4.9, -2.4], look: [-0.8, 3.4, -0.45], fov: 26, ease: 'lin' },
  { t: 23.2, pos: [6.5, 11.5, -11], look: [-0.2, 3.4, 0], fov: 38, ease: 'whip' },
  { t: 24.0, pos: [6.2, 11.2, -10.6], look: [-0.2, 3.4, 0], fov: 38, ease: 'lin' },
  // 4 buzz motor
  { t: 24.9, pos: [5.5, 6.0, -14.0], look: [-1.0, 0.4, -5.6], fov: 38, ease: 'whip' },
  { t: 26.4, pos: [4.6, 5.4, -13.2], look: [-1.1, 0.4, -5.8], fov: 36, ease: 'lin' },
  { t: 26.4, cut: true, pos: [0.4, 9.6, -15.5], look: [-1.35, 0.2, -5.9], fov: 34 },
  { t: 30.4, pos: [-2.6, 10.2, -14.8], look: [-1.35, 0.2, -5.9], fov: 32, ease: 'lin' },
  // recap: the whole stack
  { t: 30.4, cut: true, pos: [15, 9.5, -24], look: [0, 2.9, 0], fov: 42 },
  { t: 33.6, pos: [18, 10.5, -21], look: [0, 2.9, 0], fov: 42, ease: 'lin' },
  { t: 35.2, pos: [19, 11, -20], look: [0, 2.9, 0], fov: 42, ease: 'lin' },
  // outro: slam shut, back to the opening shot (which makes the loop seamless)
  { t: 36.2, pos: [6.5, 32, -15], look: [-1.3, 0, 4.2], fov: 42, ease: 'whip' },
  { t: 40, pos: [5.5, 31, -14], look: [-1.3, 0, 4.2], fov: 42, ease: 'lin' },
];
const EASE = {
  lin: (u) => u, io: smooth, i: (u) => u * u, o: (u) => 1 - (1 - u) * (1 - u),
  whip: (u) => (u < 0.5 ? 16 * u ** 5 : 1 - ((-2 * u + 2) ** 5) / 2),
};

// How far the drifting lights have risen: fast at real speed, a crawl in slow motion.
const RISE = [0];
for (let f = 1; f <= DURATION * FPS; f++) RISE.push(RISE[f - 1] + (0.08 + 5.5 * speedAt(f / FPS)) / FPS);
const riseAt = (t) => { const f = clamp01(t / DURATION) * DURATION * FPS, i = Math.floor(f); return RISE[i] + ((RISE[Math.min(i + 1, RISE.length - 1)] - RISE[i]) * (f - i)); };
const RISE_LOOP = Math.ceil(RISE[RISE.length - 1] / 44) * 44;       // stretch slightly so the loop is seamless
const RISE_K = RISE_LOOP / RISE[RISE.length - 1];

function along(points, u) {
  // position a fraction u of the way along a path of straight pieces
  let total = 0; const lens = [];
  for (let i = 1; i < points.length; i++) { const l = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1], points[i][2] - points[i - 1][2]); lens.push(l); total += l; }
  let d = clamp01(u) * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) { const k = lens[i] ? Math.min(1, d / lens[i]) : 0; return points[i].map((v, j) => v + (points[i + 1][j] - v) * k); }
    d -= lens[i];
  }
  return points[0];
}

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, LOW_W / LOW_H, 0.4, 900);
  const phone = buildPhone(); scene.add(phone.root);
  const finger = buildFinger(); scene.add(finger);
  const room = buildRoom(); scene.add(room.group);
  const pulses = [buildPulse(PAL.yellow), buildPulse(PAL.yellow)];
  for (const p of pulses) scene.add(p.group);

  const v = new THREE.Vector3(), pos = new THREE.Vector3(), look = new THREE.Vector3(), right = new THREE.Vector3(), upv = new THREE.Vector3();
  const project = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };

  // the four journeys the signal makes; e = how far the layers are apart
  function paths(e) {
    const yT = LAYER_Y.touch + LAYER_UP.touch * e + 0.05, yD = LAYER_Y.display + LAYER_UP.display * e + 0.16;
    const [sx, sz] = SLOW_TARGET, [cx, cz] = CHIP, [mx, mz] = MOTOR;
    const chipTop = [cx, 0.8, cz];
    return {
      A: [[sx, yT, sz], [TOUCH_RIBBON_X, yT, sz], [TOUCH_RIBBON_X, yT, 7.0], [TOUCH_RIBBON_X, yT, RIBBON_Z]],
      B: [[TOUCH_RIBBON_X, yT, RIBBON_Z], [TOUCH_RIBBON_X, 1.25, RIBBON_Z], [TOUCH_RIBBON_X, 0.45, 6.9], [TOUCH_RIBBON_X, 0.4, cz], [cx - 0.98, 0.5, cz], chipTop],
      C: [chipTop, [DISPLAY_RIBBON_X, 0.5, cz + 0.98], [DISPLAY_RIBBON_X, 0.45, 6.9], [DISPLAY_RIBBON_X, 1.25, RIBBON_Z], [DISPLAY_RIBBON_X, yD, RIBBON_Z], [DISPLAY_RIBBON_X, yD, 7.0]],
      D: [chipTop, [cx - 0.98, 0.5, 4.0], [TRACE_X, 0.35, 4.0], [TRACE_X, 0.35, mz], [mx - 1.3, 0.45, mz], [mx, 0.6, mz]],
    };
  }
  // which journey each signal ball is on at time t: [path name, start, end]
  const RUNS = [
    [0, 'A', T.caught, 11.0, 'io'], [0, 'B', 11.0, T.chipHit, 'i'],
    [0, 'C', T.ch3, 18.6, 'io'], [0, 'D', T.ch4, T.buzzStart, 'io'],
    [0, 'A', 30.8, 31.15, 'lin'], [0, 'B', 31.15, 31.5, 'lin'], [0, 'C', 31.5, 31.95, 'lin'], [1, 'D', 31.5, 32.0, 'lin'],
  ];

  function update(t) {
    const e = explodeAt(t);
    const recap = t >= T.recap && t < T.outro;

    // ---- layers: height and see-through-ness ----
    const yOf = (k) => LAYER_Y[k] + LAYER_UP[k] * e;
    for (const k of Object.keys(phone.layers)) phone.layers[k].position.y = yOf(k);
    const top = ramp(t, T.explode, T.explode + 0.2) * (1 - ramp(t, 11.6, 12.0)) + (t >= T.recap ? 1 - ramp(t, T.outro + 0.25, T.outro + 0.3) : 0);
    const disp = t < 17.6 ? 1 - ramp(t, 11.6, 12.0) : t < T.recap ? ramp(t, 17.7, 18.0) * (1 - ramp(t, 24.0, 24.3)) : 1;
    const alpha = { glass: top, touch: top, display: disp, mid: 1, back: 1 };
    for (const k of Object.keys(alpha)) {
      phone.layers[k].visible = alpha[k] > 0.02;
      for (const m of phone.mats[k]) m.uniforms.uAlpha.value = m.userData.baseAlpha * alpha[k];
    }
    // flat cables stretch between the layers
    phone.ribbons.visible = e > 0.03;
    for (const [rb, k] of [[phone.touchRibbon, 'touch'], [phone.displayRibbon, 'display']]) {
      const y1 = yOf(k) + (k === 'display' ? 0.05 : 0), y0 = 1.0;
      rb.strip.scale.y = Math.max(0.01, y1 - y0); rb.strip.position.y = (y0 + y1) / 2; rb.tab.position.y = y1;
    }

    // ---- finger ----
    let prev = TAPS[0], next = TAPS[TAPS.length - 1];
    for (let i = 0; i < TAPS.length - 1; i++) if (TAPS[i].t <= t && TAPS[i + 1].t > t) { prev = TAPS[i]; next = TAPS[i + 1]; }
    const a = tapPos(prev), b = tapPos(next);
    const m0 = prev.slow ? T.outro + 0.1 : prev.t + 0.1;
    const mu = smooth((t - m0) / Math.min(next.t - m0 - 0.12, 1.6));
    const fx = a[0] + (b[0] - a[0]) * mu, fz = a[1] + (b[1] - a[1]) * mu;
    let lift = 2.3;
    for (const tap of TAPS) {
      if (tap.slow) continue;
      const d = t - tap.t;
      const k = d < 0 ? smooth(1 + d / 0.14) : 1 - smooth(d / 0.22);
      lift = Math.min(lift, 2.3 * (1 - k));
    }
    if (t >= 4.2 && t < T.contact) lift = 2.3 * (1 - ramp(t, 4.4, T.contact)) ** 1.4;
    else if (t >= T.contact && t < T.outro) lift = 0;
    else if (t >= T.outro && t < 36.2) lift = Math.min(lift, 2.3 * smooth((t - T.outro) / 0.45));
    const glassTop = yOf('glass') + GLASS_TOP;
    finger.position.set(fx, glassTop + lift, fz);
    finger.visible = t < 11.9 || t >= T.recap;

    // ---- screen ----
    const su = phone.screenMat.uniforms;
    let lastReal = null;
    for (const tap of TAPS) if (!tap.slow && tap.t <= t) lastReal = tap;
    if (t >= T.contact && t < T.outro + 0.3) {
      su.uTap.value.set(...SLOW_TARGET); su.uPop.value = 0;
      if (t < 18.73) { su.uLit.value = 0; su.uWaveZ.value = 99; }
      else if (t < T.recap) { su.uLit.value = 1; su.uWaveZ.value = 7.1 - 14.2 * ((t - 18.73) / 4); }
      else if (t < 31.95) { su.uLit.value = 0; su.uWaveZ.value = 99; }
      else { su.uLit.value = 1; su.uWaveZ.value = 7.1 - 14.2 * ((t - 31.95) / 0.5); }
    } else {
      su.uLit.value = 0; su.uWaveZ.value = 99;
      if (lastReal && lastReal.t <= t) { su.uTap.value.set(...tapPos(lastReal)); su.uPop.value = clamp01(1 - (t - lastReal.t) / 0.3); } else su.uPop.value = 0;
    }

    // ---- touch grid ----
    const tu = phone.touchMat.uniforms;
    tu.uTouchPos.value.set(...SLOW_TARGET);
    tu.uTouch.value = t < T.outro ? ramp(t, T.contact - 0.2, T.contact) : 0;
    tu.uScanOn.value = t < T.ch2 || recap ? 1 : 0;
    tu.uScanZ.value = 7.1 - 14.2 * fract((t - 7.11) / 1.6);
    const caughtAt = recap ? 30.8 : T.caught;
    tu.uCaught.value = t >= caughtAt ? clamp01(1 - (t - caughtAt) / 0.8) : 0;

    // ---- chip ----
    const thinking = (t >= T.chipHit && t < T.ch3 + 0.4) || (t >= 31.5 && t < 32.4);
    phone.cores.forEach((c, i) => {
      const on = thinking && hash(i, Math.floor(t * 10)) > 0.5;
      c.material.uniforms.uEmissive.value = on ? 0.9 : 0;
      c.material.uniforms.uColor.value.set(on ? [PAL.yellow, PAL.cyan, PAL.magenta][Math.floor(hash(i, 3 + Math.floor(t * 10)) * 3)] : PAL.plum);
    });
    phone.bits.forEach((bm, i) => {
      bm.visible = thinking && t >= T.chipHit + 0.4;
      bm.position.x = 0.2 + 0.5 * Math.sin((t - T.chipHit) * (5 + i * 1.7) + i * 2);
    });
    const lidFlash = t >= T.chipHit ? clamp01(1 - (t - T.chipHit) / 0.4) : 0;
    phone.lid.material.uniforms.uEmissive.value = lidFlash > 0.4 ? 0.9 : 0;
    phone.lid.material.uniforms.uColor.value.set(lidFlash > 0.4 ? PAL.white : lidFlash > 0 ? PAL.yellow : PAL.metal);

    // ---- buzz motor ----
    let dx = 0, buzzing = 0;
    if (t >= T.buzzStart && t < T.recap) buzzing = ramp(t, T.buzzStart, T.buzzStart + 0.4);
    else if (t >= 32.0 && t < T.outro) buzzing = ramp(t, 32.0, 32.3);
    dx = 0.32 * buzzing * Math.sin(2 * Math.PI * 2.5 * (t - T.buzzStart));
    phone.weight.position.x = MOTOR[0] + dx;
    phone.springs.forEach((s, i) => {
      const left = i < 3, j = (i % 3) + 1;
      const x0 = left ? MOTOR[0] - 1.45 : MOTOR[0] + 0.85 + dx, x1 = left ? MOTOR[0] - 0.85 + dx : MOTOR[0] + 1.45;
      s.position.x = x0 + ((x1 - x0) * j) / 4;
    });
    phone.cover.material.uniforms.uEmissive.value = 0;

    // the phone itself jolts a little on real taps, and trembles while it buzzes
    let jolt = 0;
    if (lastReal && (t < T.slowing + 1 || t > T.outro)) jolt = clamp01(1 - (t - lastReal.t) / 0.12);
    phone.root.position.set(jolt * 0.06 * Math.sin(t * 400) + buzzing * 0.02 * Math.sin(t * 190), -jolt * 0.1, 0);

    // ---- x-ray of the chip lid and the motor cover ----
    let xray = 0;
    if (t >= 13.0 && t < T.ch3) xray = ramp(t, 13.0, 13.4);
    else if (t >= 25.6 && t < T.recap) xray = ramp(t, 25.6, 26.0);

    // ---- the signal ----
    const P = paths(e);
    const shown = [null, null];
    for (const [idx, name, t0, t1, ease] of RUNS) {
      if (t < t0 || t >= t1) continue;
      shown[idx] = [];
      for (let k = 0; k < 7; k++) {
        const u = EASE[ease](clamp01((t - k * 0.022 * Math.min(1.2, (t1 - t0)) - t0) / (t1 - t0)));
        shown[idx].push(along(P[name], u));
      }
    }

    // ---- camera ----
    let ka = KEYS[0], kb = KEYS[KEYS.length - 1];
    for (let i = 0; i < KEYS.length; i++) if (KEYS[i].t <= t) { ka = KEYS[i]; kb = KEYS[Math.min(i + 1, KEYS.length - 1)]; }
    if (kb.cut) kb = ka;
    const u = kb === ka || kb.t === ka.t ? 0 : EASE[kb.ease ?? 'io'](clamp01((t - ka.t) / (kb.t - ka.t)));
    pos.set(...ka.pos).lerp(v.set(...kb.pos), u);
    look.set(...ka.look).lerp(v.set(...kb.look), u);
    let fov = ka.fov + (kb.fov - ka.fov) * u;
    let shake = 0, punch = 0;
    for (const [ht, s] of HITS) {
      const age = t - ht;
      if (age < 0 || age > 0.5) continue;
      shake += s * Math.exp(-age * 11); punch += s * Math.exp(-age * 8);
    }
    camera.fov = fov * (1 - 0.07 * Math.min(1.2, punch));
    camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(look);
    if (shake > 0.01 || buzzing > 0) {
      const dist = pos.distanceTo(look);
      camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0); upv.setFromMatrixColumn(camera.matrixWorld, 1);
      const sx = shake * 0.014 * dist * Math.sin(t * 173) + buzzing * 0.0016 * dist * Math.sin(t * 260);
      const sy = shake * 0.014 * dist * Math.cos(t * 131);
      camera.position.addScaledVector(right, sx).addScaledVector(upv, sy);
      look.addScaledVector(right, sx).addScaledVector(upv, sy);
      camera.lookAt(look);
    }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();

    pulses.forEach((p, idx) => {
      p.group.visible = !!shown[idx];
      if (!shown[idx]) return;
      const d = camera.position.distanceTo(v.set(...shown[idx][0]));
      const sc = Math.min(2.4, Math.max(0.75, d / 13));
      p.balls.forEach((bm, k) => { bm.position.set(...shown[idx][k]); bm.scale.setScalar(sc); });
    });

    // ---- room ----
    G.uBeat.value = Math.exp(-5 * fract(t / BEAT));
    const rise = riseAt(t) * RISE_K;
    G.uScroll.value = (rise * 2.5) % 5;
    room.update(rise);

    // ---- where things are on screen ----
    const yT = yOf('touch'), yD = yOf('display') + 0.105;
    const pulsePos = shown[0] ? shown[0][0] : [TOUCH_RIBBON_X, yT, 7.0];
    const anchors = {
      glass: project(3.2, glassTop, -4.0),
      grid: project(2.6, yT, -5.5),
      pulse: project(...pulsePos),
      chip: project(CHIP[0], 0.72, CHIP[1]),
      memory: project(1.5, 0.5, 4.4),
      screen: project(1.6, yD, 2.0),
      pixel: project(-0.805, yD, -0.315),
      motor: project(MOTOR[0], 0.66, MOTOR[1]),
      weight: project(MOTOR[0] - 0.6 + dx, 0.66, MOTOR[1]),
      spring: project(MOTOR[0] - 1.2 + dx * 0.4, 0.6, MOTOR[1]),
      coil: project(MOTOR[0], 0.27, MOTOR[1] - 0.62),
      gridR: project(-2.8, yT, 5.5),
      screenR: project(-2.9, yD, 3.0),
      battery: project(1.6, 0.67, -2.5),
      touchPoint: project(SLOW_TARGET[0], glassTop, SLOW_TARGET[1]),
    };
    const ripples = [];
    for (const tap of TAPS) {
      const age = t - tap.t;
      if (age < 0 || age > 0.4 || tap.slow) continue;
      const [x, z] = tapPos(tap);
      ripples.push({ p: project(x, glassTop, z), age: age / 0.4 });
    }
    return { t, e, xray, anchors, ripples, ms: msSinceTap(t), speed: speedAt(t), buzzing, shake };
  }

  return { scene, camera, update, shell: phone.shell };
}
