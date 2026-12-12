// The "director". Given a time in seconds it poses the robot and the dirt,
// aims the camera, and reports what the HUD needs (where labels point, etc).
import * as THREE from 'three';
import { G, PAL, partMaterial } from './materials.js';
import { buildRobot, buildRoom, buildCrumbs, buildAir, buildLaserFx, castRay, ROBOT, rng } from './models.js';
import {
  T, W, H, FPS, DURATION, SLOW, ROLLER_RPM, SIDE_RPM, LASER_HZ, TRACK, PATH,
  speedAt, distAt, spinTimeAt, poseAt,
} from './timeline.js';

const TAU = Math.PI * 2;
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const ramp = (t, a, b) => smooth((t - a) / (b - a));
const EASE = {
  io: smooth,
  i: (u) => u * u,
  o: (u) => 1 - (1 - u) * (1 - u),
  lin: (u) => u,
  whip: (u) => { u = clamp01(u); return u < 0.5 ? 16 * u ** 5 : 1 - 16 * (1 - u) ** 5; },
};

// ---- Camera keyframes -----------------------------------------------------------
// frame: 'local' = rides with the robot and turns with it
//        'track' = rides with the robot but does not turn
// pos / look are in cm relative to the robot. ease says how to arrive at this key.
const HOOK_A = { pos: [36, 42, 86], look: [1, 13, 8] };
const HOOK_B = { pos: [30, 35, 72], look: [1, 12, 7] };
const hookAt = (tau) => ({
  pos: HOOK_A.pos.map((v, i) => v + (HOOK_B.pos[i] - v) * (tau / 4)),
  look: HOOK_A.look.map((v, i) => v + (HOOK_B.look[i] - v) * (tau / 4)),
});
const UP = [0, 1, 0], FWD = [0, 0.05, 1];
const KEYS = [
  { t: 0, frame: 'local', ...hookAt(0), fov: 44, up: UP },
  { t: 4, frame: 'local', ...hookAt(4), fov: 44, up: UP, ease: 'lin' },
  // dive under the glass floor while time slows down
  { t: 4.9, frame: 'local', pos: [50, 6, 44], look: [4, 4, 8], fov: 44, up: UP, ease: 'i' },
  { t: 5.8, frame: 'local', pos: [9, -66, 13], look: [1.5, 2, 4.5], fov: 44, up: FWD, ease: 'o' },
  { t: 8.0, frame: 'local', pos: [7, -60, 11], look: [1.5, 2, 4.5], fov: 44, up: FWD, ease: 'lin' },
  // 1: side brush, then roller
  { t: 8.9, frame: 'local', pos: [17, -31, 20], look: [9.5, 1, 9.5], fov: 44, up: FWD, ease: 'io' },
  { t: 11.0, frame: 'local', pos: [16, -28, 19], look: [9.5, 1, 9.5], fov: 44, up: FWD, ease: 'lin' },
  { t: 11.9, frame: 'local', pos: [-1, -44, 7], look: [0, 1.5, 4], fov: 44, up: FWD, ease: 'io' },
  { t: 14.0, frame: 'local', pos: [-1, -40, 6], look: [0, 1.5, 4], fov: 44, up: FWD, ease: 'lin' },
  // 2: swing out to the side, up and over, look down into the bin from behind
  { t: 14.6, frame: 'local', pos: [46, -3, -30], look: [0, 3, -3], fov: 42, up: UP, ease: 'i' },
  { t: 15.4, frame: 'local', pos: [8, 62, -46], look: [0, 3.5, -4], fov: 40, up: UP, ease: 'o' },
  { t: 20.0, frame: 'local', pos: [6, 58, -42], look: [0, 3.5, -4], fov: 40, up: UP, ease: 'lin' },
  // 3: higher, from behind: both wheels in view while the robot curves left
  { t: 21.0, frame: 'track', pos: [-4, 92, -50], look: [1, 2, 1], fov: 46, up: UP, ease: 'io' },
  { t: 26.0, frame: 'track', pos: [-2, 88, -46], look: [2, 2, 2], fov: 46, up: UP, ease: 'lin' },
  // 4: pull way back to see the room
  { t: 27.2, frame: 'track', pos: [34, 175, -135], look: [10, 0, 24], fov: 48, up: UP, ease: 'io' },
  { t: 32.0, frame: 'track', pos: [30, 165, -125], look: [10, 0, 24], fov: 48, up: UP, ease: 'lin' },
  // recap: whole robot from above
  { t: 33.0, frame: 'local', pos: [-16, 112, -52], look: [0, 2, 1], fov: 46, up: UP, ease: 'io' },
  { t: 36.0, frame: 'local', pos: [-12, 106, -48], look: [0, 2, 1], fov: 46, up: UP, ease: 'lin' },
  // outro: cut back to the start of the lane, speed up, settle into the opening shot
  { t: 36.0, frame: 'local', pos: [52, 20, 36], look: [0, 4, 4], fov: 44, up: UP, cut: true },
  { t: 38.5, frame: 'local', pos: [50, 26, 52], look: [0, 4, 6], fov: 44, up: UP, ease: 'lin' },
  { t: 39.3, frame: 'local', ...hookAt(-0.7), fov: 44, up: UP, ease: 'io' },
  { t: 40.0, frame: 'local', ...hookAt(0), fov: 44, up: UP, ease: 'lin' },
];

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, W / H, 2, 2500);

  const { room, aboveOnly, setCleanUpTo } = buildRoom();
  const R = buildRobot();
  const crumbs = buildCrumbs();          // must come after buildRoom (needs the obstacle list)
  const air = buildAir();
  const laserFx = buildLaserFx();
  R.robot.add(air.mesh);
  scene.add(room, crumbs.mesh, R.robot, laserFx.group);
  // shell parts also live on layer 1, so they can be drawn on their own for the x-ray outline
  R.shell.traverse((o) => { if (o.isMesh && o.userData.xray) o.layers.enable(1); });

  // soft dark patch under the robot
  const blob = new THREE.Mesh(new THREE.CircleGeometry(18.6, 32), partMaterial(0x0c0c24, { alpha: 0.5 }));
  blob.rotation.x = -Math.PI / 2; blob.material.polygonOffset = true; blob.material.polygonOffsetFactor = -4; blob.material.polygonOffsetUnits = -4;
  aboveOnly.add(blob);

  // side-brush phase: an arm sweeps inwards across the front exactly at t = 7 (and every second after)
  const sideRate = -TAU * (SIDE_RPM / 60);
  const sidePhase = -0.5 - sideRate * spinTimeAt(7.0);

  // sparkles on the freshly cleaned floor: work out when each one is born
  const sparkles = [];
  {
    const r = rng(404);
    const pts = [];
    for (let q = PATH.D_START - 40; q < PATH.D_END; q += 7) pts.push({ q: q + r() * 5, l: -12 + r() * 26 });
    let prev = distAt(0);
    for (let f = 1; f <= DURATION * 60; f++) {
      const t = f / 60, d = distAt(t);
      if (d > prev) for (const p of pts) if (p.q + 24 > prev && p.q + 24 <= d) {
        const ps = poseAt(p.q);
        sparkles.push({ t, pos: new THREE.Vector3(ps.x + Math.cos(ps.heading) * p.l, 0.3, ps.z - Math.sin(ps.heading) * p.l), size: 0.7 + r() * 0.6 });
      }
      prev = d;
    }
  }

  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const dotM = new THREE.Matrix4();
  const mapDotAnchor = new THREE.Vector3(22, ROBOT.turret.y, 291.5);

  function keyWorld(k, pose, outPos, outLook) {
    const c = k.frame === 'local' ? Math.cos(pose.heading) : 1, s = k.frame === 'local' ? Math.sin(pose.heading) : 0;
    const rot = (a, out) => out.set(pose.x + a[0] * c + a[2] * s, a[1], pose.z - a[0] * s + a[2] * c);
    rot(k.pos, outPos); rot(k.look, outLook);
  }

  function project(world) {
    tmp.copy(world).project(camera);
    return [(tmp.x * 0.5 + 0.5) * W, (-tmp.y * 0.5 + 0.5) * H, tmp.z < 1];
  }

  /** Pose everything for video time t. Returns the state the HUD and pixel pass need. */
  function update(t) {
    t = Math.min(Math.max(t, 0), DURATION);
    const k = speedAt(t), D = distAt(t), S = spinTimeAt(t);
    const pose = poseAt(D);

    // ---- robot ----
    R.robot.position.set(pose.x, 0, pose.z);
    R.robot.rotation.y = pose.heading;
    R.robot.updateMatrixWorld(true);
    blob.position.set(pose.x, 0.05, pose.z);

    const P = R.parts;
    P.roller.rotation.x = TAU * (ROLLER_RPM / 60) * S;
    P.sideBrush.rotation.y = sideRate * S + sidePhase;
    P.fan.rotation.y = -TAU * 8 * S;
    P.laser.rotation.y = TAU * LASER_HZ * S;
    const turn = pose.heading * TRACK / 2;
    P.wheels[0].rotation.x = (D - turn) / ROBOT.wheel.r;     // left wheel (inside of the curve: slower)
    P.wheels[1].rotation.x = (D + turn) / ROBOT.wheel.r;     // right wheel
    const real = ramp(k, 0.3, 0.8);                           // 1 at real speed
    P.rollerBlur.visible = real > 0.03; P.rollerBlur.material.uniforms.uAlpha.value = 0.8 * real;
    P.rollerFins.forEach((f) => { f.visible = real < 0.6; });
    P.sideBlur.visible = real > 0.03; P.sideBlur.material.uniforms.uAlpha.value = 0.4 * real;
    P.fanBlur.material.uniforms.uAlpha.value = 0.3 + 0.5 * real;
    P.led.material.uniforms.uEmissive.value = (t * 2) % 1 < 0.5 ? 0.9 : 0.0;
    P.led.material.uniforms.uColor.value.set((t * 2) % 1 < 0.5 ? PAL.pink : PAL.maroon);

    // ---- dirt and the clean stripe ----
    crumbs.update(D, R.robot);
    setCleanUpTo(D + 3);

    // ---- look of the world ----
    const tech = t < T.outro ? ramp(t, 4.2, 5.6) : 1 - ramp(t, 36.0, 36.8);
    G.uTech.value = tech;
    let xray = 0;
    if (t >= 14.3 && t < 26.2) xray = ramp(t, 14.5, 15.3);
    else if (t >= 26.2 && t < 32.1) xray = 1 - ramp(t, 26.2, 26.9);
    else if (t >= 32.1 && t < 38.5) xray = ramp(t, 32.1, 32.8);
    else if (t >= 38.5) xray = 1 - ramp(t, 38.5, 39.1);

    // ---- camera ----
    let a = KEYS[0], b = KEYS[0];
    for (let i = 0; i < KEYS.length; i++) if (KEYS[i].t <= t) { a = KEYS[i]; b = KEYS[i + 1] ?? KEYS[i]; }
    if (b.cut) b = a;                                         // hold until the cut
    const u = b.t > a.t ? EASE[b.ease ?? 'io'](clamp01((t - a.t) / (b.t - a.t))) : 0;
    keyWorld(a, pose, v1, v2);
    const aPos = v1.clone(), aLook = v2.clone();
    keyWorld(b, pose, v1, v2);
    camera.position.lerpVectors(aPos, v1, u);
    v3.lerpVectors(aLook, v2, u);
    const hc = Math.cos(pose.heading), hs = Math.sin(pose.heading);
    const upW = (kk) => (kk.frame === 'local' ? [kk.up[0] * hc + kk.up[2] * hs, kk.up[1], -kk.up[0] * hs + kk.up[2] * hc] : kk.up);
    const ua = upW(a), ub = upW(b);
    camera.up.set(ua[0] + (ub[0] - ua[0]) * u, ua[1] + (ub[1] - ua[1]) * u, ua[2] + (ub[2] - ua[2]) * u).normalize();
    camera.fov = a.fov + (b.fov - a.fov) * u;
    camera.updateProjectionMatrix();
    camera.lookAt(v3);
    camera.updateMatrixWorld(true);

    const under = camera.position.y < 0;
    aboveOnly.visible = !under;
    const ly = Math.max(-1, Math.min(1, camera.position.y / 8));
    G.uLightDir.value.set(0.45, 0.8 * ly + (Math.abs(ly) < 0.15 ? 0.15 : 0), 0.4).normalize();

    // ---- air arrows (chapter 2) ----
    air.update(t, ramp(t, 15.4, 16.0) * (1 - ramp(t, 19.8, 20.3)));

    // ---- laser beam and map dots (chapter 4) ----
    const laserOn = t >= 26.9 && t < 32.15;
    laserFx.group.visible = laserOn;
    if (laserOn) {
      const t0 = 26.9, dt = (7.2 / 360) / (LASER_HZ / SLOW);
      const beamAt = (tt) => {
        const ps = poseAt(distAt(tt));
        const ang = ps.heading + TAU * LASER_HZ * spinTimeAt(tt);
        const ox = ps.x + Math.sin(ps.heading) * ROBOT.turret.z, oz = ps.z + Math.cos(ps.heading) * ROBOT.turret.z;
        const dx = Math.sin(ang), dz = Math.cos(ang);
        const len = castRay(ox, oz, dx, dz, 190);
        return { ox, oz, dx, dz, len, ang };
      };
      const bm = beamAt(t);
      laserFx.beam.position.set(bm.ox + bm.dx * bm.len / 2, ROBOT.turret.y, bm.oz + bm.dz * bm.len / 2);
      laserFx.beam.rotation.y = bm.ang;
      laserFx.beam.scale.set(1, 1, bm.len);
      const n = Math.floor((t - t0) / dt);
      let count = 0;
      for (let i = Math.max(0, n - laserFx.maxDots + 1); i <= n; i++) {
        const h = beamAt(t0 + i * dt);
        if (h.len >= 189) continue;
        dotM.makeTranslation(h.ox + h.dx * h.len, ROBOT.turret.y, h.oz + h.dz * h.len);
        laserFx.dots.setMatrixAt(count++, dotM);
      }
      laserFx.dots.count = count;
      laserFx.dots.instanceMatrix.needsUpdate = true;
    }

    // ---- things the HUD needs ----
    const anchors = {};
    for (const [name, obj] of Object.entries(R.anchors)) anchors[name] = project(obj.getWorldPosition(v1));
    anchors.mapDot = project(mapDotAnchor);

    // circle of arrows round the side brush
    const ring = [];
    for (let i = 0; i <= 40; i++) {
      const ang = 2.3 - (i / 40) * 4.2;
      v1.set(ROBOT.side.x + Math.sin(ang) * 9.6, 0.4, ROBOT.side.z + Math.cos(ang) * 9.6);
      ring.push(project(R.robot.localToWorld(v1)));
    }
    // arrows on the floor next to each wheel: longer = faster
    const wheelArrows = [];
    const curving = D > PATH.D_ARC0 && D < PATH.D_ARC1;
    for (const [sgn, speed] of [[1, 1 - TRACK / 2 / 20], [-1, 1 + TRACK / 2 / 20]]) {
      const len = 10 * (curving ? speed : 1);
      const x = sgn * ROBOT.wheel.x;
      const p0 = project(R.robot.localToWorld(v1.set(x, 10, ROBOT.wheel.z - 3)));
      const p1 = project(R.robot.localToWorld(v1.set(x, 10, ROBOT.wheel.z - 3 + len)));
      wheelArrows.push([p0, p1]);
    }
    const sp = [];
    for (const s of sparkles) {
      const age = t - s.t;
      if (age >= 0 && age < 0.6 && !under && tech < 0.5) { const p = project(s.pos); if (p[2]) sp.push({ x: p[0], y: p[1], age: age / 0.6, size: s.size }); }
    }

    return { t, k, D, xray, tech, under, anchors, ring, wheelArrows, sparkles: sp, counter: ROLLER_RPM * k };
  }

  return { scene, camera, update, shell: R.shell };
}
