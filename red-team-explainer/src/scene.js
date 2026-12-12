// The director. For any moment t (seconds) it places the people, opens the doors,
// lights the screens and moves the camera, and reports where things are on
// screen so the HUD can point at them.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H, T, HITS, nightVisionAt } from './timeline.js';
import { PAL } from './materials.js';
import { buildOffice, buildHQ, buildPerson, HQ_X, FLOOR_H, DOOR_X, DESK_X, JEWEL_X } from './models.js';

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const fract = (x) => ((x % 1) + 1) % 1;
const ramp = (t, a, b) => clamp01((t - a) / (b - a));
const hash = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const mix = (a, b, u) => a + (b - a) * u;

// ---- the camera's moves. cut: true = jump straight there (a hard cut) ----
const KEYS = [
  // hook: looking up at the building at night
  { t: 0, pos: [-14, 1.4, 21], look: [-3.5, 5.0, 4], fov: 50 },
  { t: 4.0, pos: [-11.5, 1.3, 19], look: [-3.2, 4.6, 4], fov: 50, ease: 'lin' },
  { t: 5.0, pos: [-17, 3.2, 24], look: [-3, 4.6, 4], fov: 52, ease: 'i' },
  // HQ
  { t: 5.0, cut: true, pos: [HQ_X + 11.5, 5.6, 4.5], look: [HQ_X - 1, 1.6, -0.4], fov: 42 },
  { t: 8.4, pos: [HQ_X + 9.5, 4.8, 3.6], look: [HQ_X - 1, 1.5, -0.4], fov: 40, ease: 'lin' },
  { t: 8.4, cut: true, pos: [HQ_X + 3.0, 4.6, 4.2], look: [HQ_X + 1.9, 1.1, -0.1], fov: 34 },
  { t: 12, pos: [HQ_X + 2.6, 4.0, 3.6], look: [HQ_X + 1.9, 1.1, -0.1], fov: 32, ease: 'lin' },
  // 2 stakeout, from the van
  { t: 12, cut: true, pos: [9.5, 2.2, 17], look: [-1, 4.8, 4], fov: 46 },
  { t: 18, pos: [7, 2.2, 15.5], look: [-3, 4.0, 4], fov: 38, ease: 'io' },
  // 3 the fake email (office floor, front wall see-through)
  { t: 18, cut: true, pos: [3.6, 5.9, 10], look: [-0.6, 4.4, -1], fov: 36 },
  { t: 20.0, pos: [2.0, 5.5, 5.6], look: [-0.9, 4.55, -1.3], fov: 32, ease: 'io' },
  { t: 21, pos: [1.9, 5.5, 5.4], look: [-0.9, 4.55, -1.3], fov: 32, ease: 'lin' },
  //   the held door
  { t: 21, cut: true, pos: [5.5, 2.6, 24], look: [-4.2, 2.3, 4.5], fov: 40 },
  { t: 24, pos: [4.5, 2.4, 22.5], look: [-4.0, 2.2, 4.5], fov: 38, ease: 'lin' },
  // 4 the blue team's room
  { t: 24, cut: true, pos: [7.2, 8.9, 9.5], look: [4.1, 7.7, -1.5], fov: 38 },
  { t: 26.5, pos: [6.4, 8.7, 8.4], look: [4.1, 7.7, -1.5], fov: 36, ease: 'lin' },
  //   the server room
  { t: 26.5, cut: true, pos: [-7.6, 8.6, 8.5], look: [-4.6, 7.5, -2], fov: 40 },
  { t: 28.0, pos: [-5.2, 8.3, 6.6], look: [-2.6, 7.7, -2.2], fov: 34, ease: 'io' },
  { t: 28.6, pos: [-5.1, 8.3, 6.5], look: [-2.6, 7.7, -2.2], fov: 34, ease: 'lin' },
  //   ...and back to the blue team as their screen goes red
  { t: 28.6, cut: true, pos: [5.6, 8.3, 6.2], look: [4.1, 7.9, -2], fov: 40 },
  { t: 30, pos: [5.2, 8.3, 5.6], look: [4.1, 7.9, -2], fov: 38, ease: 'lin' },
  // wrap-up at HQ
  { t: 30, cut: true, pos: [HQ_X + 11, 5.6, 2.2], look: [HQ_X - 0.8, 1.6, 0], fov: 42 },
  { t: 36, pos: [HQ_X + 9.5, 5.0, -0.6], look: [HQ_X - 0.8, 1.6, 0], fov: 40, ease: 'lin' },
  // next job: back to the opening shot (which makes the loop seamless)
  { t: 36, cut: true, pos: [-19, 3.4, 29], look: [-3.5, 5.2, 4], fov: 52 },
  { t: 40, pos: [-14, 1.4, 21], look: [-3.5, 5.0, 4], fov: 50, ease: 'o' },
];
const EASE = { lin: (u) => u, io: smooth, i: (u) => u * u, o: (u) => 1 - (1 - u) * (1 - u) };

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, LOW_W / LOW_H, 0.4, 600);
  const office = buildOffice(); scene.add(office.group);
  const hq = buildHQ(); scene.add(hq.group);
  const P = {
    alpha: buildPerson('red'), red2: buildPerson('red'), red3: buildPerson('red'), boss: buildPerson('boss'),
    worker1: buildPerson('worker'), worker2: buildPerson('worker', { torso: PAL.plant, hair: 0x8a5a2a }), holder: buildPerson('worker', { torso: PAL.cyan, hair: 0x1c1c1c }),
    guard: buildPerson('guard'), blue1: buildPerson('blue'), blue2: buildPerson('blue', { skin: PAL.skin }),
  };
  for (const p of Object.values(P)) scene.add(p.group);

  const v = new THREE.Vector3(), pos = new THREE.Vector3(), look = new THREE.Vector3(), right = new THREE.Vector3(), upv = new THREE.Vector3();
  const project = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };
  const WALK = 2.27;                              // walking speed, metres a second
  const y1 = FLOOR_H, y2 = FLOOR_H * 2, PI = Math.PI;

  // the opening walk to the door, as a function of "hook time" h (also played backwards for the rewind)
  function hookWalk(h) {
    if (h < 3.0) { const turn = smooth(ramp(h, 2.5, 3.0)); return { x: -9 + WALK * h, z: mix(6.4, 5.1, smooth(ramp(h, 2.2, 3.0))), ry: mix(PI / 2, PI, turn), walk: h }; }
    if (h < 3.5) return { x: -2.2, z: 5.1, ry: PI, walk: null, carry: h > 3.05 && h < 3.4 };
    const u = smooth(ramp(h, 3.5, 4.0));
    return { x: mix(-2.2, DOOR_X, u), z: mix(5.1, 3.3, u), ry: PI, walk: h };
  }

  function update(t) {
    const inHook = t < T.rewind, inRewind = t >= T.rewind && t < T.hq, inOutro = t >= T.outro;
    const atHQ1 = t >= T.hq && t < T.ch2, atHQ2 = t >= T.recap && t < T.outro, atHQ = atHQ1 || atHQ2;
    const doorShot = t >= T.door && t < T.ch4;
    const h = inHook ? t : inRewind ? 4 * (1 - smooth((t - T.rewind) / 0.9)) : inOutro ? t - 40 : -1;

    // ---- the lead red teamer ----
    let alphaHead = [0, 0, 0];
    {
      let p = { visible: false };
      if (inHook || inRewind) p = hookWalk(h);
      else if (inOutro) p = { x: -9 + WALK * h, z: 6.4, ry: PI / 2, walk: h };
      else if (atHQ1) p = { x: HQ_X + 3.5, z: 0, ry: -PI / 2, sit: true };
      else if (atHQ2) p = { x: HQ_X + 1.7, z: -1.95 };
      else if (doorShot) {
        const d = t - T.door;
        if (d < 1.7) p = { x: -8.4 + 3.12 * d, z: 6.3, ry: PI / 2, walk: d * 1.6, carry: true };
        else { const u = smooth(ramp(d, 1.7, 2.7)); p = { x: mix(-3.1, DOOR_X, u), z: mix(6.3, 2.4, u), ry: mix(PI / 2, PI, smooth(ramp(d, 1.7, 2.0))), walk: d * 1.6, carry: true }; }
      } else if (t >= T.sneak && t < T.recap) {
        const u = smooth(ramp(t, T.sneak, 27.7));
        p = { x: mix(-7.6, JEWEL_X - 1.0, u), y: y2, z: -1.3, ry: u < 1 ? PI / 2 : PI * 0.85, walk: u < 1 ? (t - T.sneak) * 0.8 : null, crouch: u < 1 ? 0.28 : 0, carry: t >= 27.75 && t < 28.3 };
      }
      P.alpha.pose(p);
      P.alpha.vest.visible = P.alpha.parcel.visible = doorShot;
      alphaHead = [p.x ?? 0, (p.y ?? 0) + (p.sit ? 1.5 : 1.85 - (p.crouch ?? 0)), p.z ?? 0];
    }
    // ---- the rest of the cast ----
    P.red2.pose(atHQ1 ? { x: HQ_X - 0.7, z: -1.95 } : atHQ2 ? { x: HQ_X + 0.3, z: -1.95 } : { visible: false });
    P.red3.pose(atHQ1 ? { x: HQ_X + 1.2, z: -1.95 } : atHQ2 ? { x: HQ_X - 1.1, z: -1.95 } : { visible: false });
    P.boss.pose(atHQ1 ? { x: HQ_X - 3.5, z: 0, ry: PI / 2, sit: true } : atHQ2 ? { x: HQ_X - 3.7, z: 0, ry: PI / 2 } : { visible: false });
    P.worker1.pose({ x: DESK_X - 0.4, y: y1, z: 0.3, ry: PI, sit: true });
    P.worker2.pose({ x: 3.6, y: y1, z: 0.3, ry: PI, sit: true });
    P.guard.pose({ x: 4.4, z: -2.1 });
    P.blue1.pose(atHQ2 ? { x: HQ_X + 1.0, z: 1.95, ry: PI } : { x: 2.9, y: y2, z: 0.15, ry: PI, sit: true });
    P.blue2.pose(atHQ2 ? { x: HQ_X - 0.6, z: 1.95, ry: PI } : { x: 5.3, y: y2, z: 0.15, ry: PI, sit: true });
    let holderHead = [0, 0, 0];
    if (doorShot) {
      const d = t - T.door;
      let p;
      if (d < 1.1) p = { x: -6.2 + 2.6 * d, z: 6.3, ry: PI / 2, walk: d * 1.6 };
      else if (d < 1.9) { const u = smooth(ramp(d, 1.1, 1.9)); p = { x: mix(-3.3, -3.9, u), z: mix(6.3, 3.6, u), ry: mix(PI / 2, PI, smooth(ramp(d, 1.1, 1.4))), walk: d * 1.6 }; }
      else p = { x: -3.9, z: 3.6, ry: mix(PI, PI * 0.25, smooth(ramp(d, 1.9, 2.2))) };
      P.holder.pose(p); holderHead = [p.x, 1.9, p.z];
    } else P.holder.pose({ visible: false });

    // ---- door and lock ----
    let granted = false, open = 0;
    if (h >= 0) { granted = h >= T.granted; open = smooth(ramp(h, 3.3, 3.7)); }
    else if (doorShot) { granted = t >= T.door + 1.05; open = smooth(ramp(t, T.door + 1.1, T.door + 1.5)); }
    office.lockLight.material.uniforms.uColor.value.set(granted ? PAL.green : PAL.red);
    office.doorL.position.x = DOOR_X - 0.54 - open * 0.95; office.doorR.position.x = DOOR_X + 0.54 + open * 0.95;
    office.mastLight.material.uniforms.uEmissive.value = fract(t) < 0.5 ? 0.9 : 0;
    office.mastLight.material.uniforms.uColor.value.set(fract(t) < 0.5 ? PAL.red : PAL.redDark);
    office.dish.rotation.y = t * 1.5;

    // ---- screens ----
    const clicked = t >= T.click && t < T.ch4;
    office.screens[1].material.uniforms.uColor.value.set(clicked ? (Math.floor(t * 8) % 2 ? PAL.red : PAL.redDark) : PAL.cyan);
    office.mail.visible = t >= 18.5 && t < T.click && (t > 18.9 || Math.floor(t * 12) % 2 === 0);
    const alarm = t >= T.spotted && t < T.recap;
    const flash = Math.floor(t * 6) % 2 === 0;
    office.bigScreen.material.uniforms.uColor.value.set(alarm ? (flash ? PAL.red : PAL.redDark) : PAL.blueDark);
    office.blips.forEach((b, i) => { b.material.uniforms.uColor.value.set(alarm ? PAL.white : PAL.cyan); b.scale.y = 0.5 + 0.9 * hash(i, Math.floor(t * 5)); });
    office.smallScreens.forEach((s) => s.material.uniforms.uColor.value.set(alarm ? PAL.red : PAL.cyan));
    office.leds.forEach((l, i) => {
      const on = hash(i, Math.floor(t * 4 + i * 0.3)) > 0.3;
      l.material.uniforms.uEmissive.value = on ? 0.9 : 0;
      l.material.uniforms.uColor.value.set(!on ? PAL.charcoal : alarm ? PAL.red : i % 5 === 0 ? PAL.amber : PAL.green);
    });
    const flagUp = t >= T.flag && t < T.recap;
    office.flag.visible = flagUp;
    if (flagUp) office.flag.scale.setScalar(1 + 0.6 * clamp01(1 - (t - T.flag) / 0.2));

    // ---- HQ props ----
    hq.letter.visible = atHQ1; hq.report.visible = atHQ2;
    hq.letter.position.x = mix(-2.0, 1.9, smooth(ramp(t, 6.6, 7.6)));
    hq.stamp.visible = t >= T.approved;
    hq.target.visible = Math.floor(t * 3) % 2 === 0;

    // ---- see through the front wall? ----
    const xray = (t >= T.ch3 && t < T.door) || (t >= T.ch4 && t < T.recap) ? 1 : 0;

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
    camera.fov = fov * (1 - 0.06 * Math.min(1.2, punch));
    camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(look);
    if (shake > 0.01) {
      const dist = pos.distanceTo(look);
      camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0); upv.setFromMatrixColumn(camera.matrixWorld, 1);
      const sx = shake * 0.011 * dist * Math.sin(t * 173), sy = shake * 0.011 * dist * Math.cos(t * 131);
      camera.position.addScaledVector(right, sx).addScaledVector(upv, sy);
      look.addScaledVector(right, sx).addScaledVector(upv, sy);
      camera.lookAt(look);
    }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();

    // ---- where things are on screen ----
    const anchors = {
      boss: project(HQ_X - 3.5, 1.6, 0),
      redTeam: project(HQ_X + (atHQ2 ? 0.3 : 1.2), 1.9, -1.95),
      blueTeam: project(HQ_X - 0.6, 1.9, 1.95),
      report: project(HQ_X, 1.4, 0),
      letter: project(HQ_X + hq.letter.position.x, 1.1, 0),
      reader: project(DOOR_X + 1.6, 1.4, 4.35),
      windowWorker: project(-3.9, y1 + 1.6, 4.3),
      camera: project(-7.2, 3.45, 4.6),
      monitor: project(DESK_X, y1 + 1.42, -1.36),
      alpha: project(...alphaHead),
      holder: project(...holderHead),
      blue: project(2.9, y2 + 1.6, 0.15),
      jewels: project(JEWEL_X, y2 + 1.3, -2.1),
    };
    return { t, xray, nv: nightVisionAt(t), anchors, shake };
  }

  return { scene, camera, update, shell: office.shell };
}
