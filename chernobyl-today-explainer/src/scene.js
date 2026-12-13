// The director. Builds every set once, then for any "shot" (a camera plus a description of
// what the world looks like at that moment) arranges the world and reports where things are
// on screen so the HUD can point at them.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H } from './timeline.js';
import { G, PAL, partMaterial } from './materials.js';
import { buildSite } from './plant.js';
import { buildArch, buildArchYard, ARCH } from './arch.js';
import { buildDrone, buildRobot, buildDemoMachine, buildSurveyTruck, buildTruck, buildFireTruck, buildHelicopter, buildOldRobot, buildCommandPost, buildDecon, buildCheckpoint } from './kit.js';
import { buildPerson } from './people.js';
import { buildDecisionRoom, buildPressRoom, ROOM_AT, PRESS_AT } from './room.js';

const fract = (x) => ((x % 1) + 1) % 1;
const hash = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
export const LINEUP_AT = [6000, 0, 800];

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, LOW_W / LOW_H, 0.5, 6000);
  const shell = new THREE.Group(); scene.add(shell);
  const S = buildSite(); scene.add(S.group);
  const A = buildArch(), Y = buildArchYard(); scene.add(A.group, Y.group);

  // ---- today's response kit, staged in the yard north-west of the ruin ----
  const today = new THREE.Group(); scene.add(today);
  const at = (o, x, y, z, ry = 0, parent = today) => { o.group.position.set(x, y, z); o.group.rotation.y = ry; parent.add(o.group); return o; };
  const survey = at(buildSurveyTruck(), 112, 0, 100, 0.5);
  const fire1 = at(buildFireTruck(), 92, 0, 112, 0.2), fire2 = at(buildFireTruck(), 84, 0, 122, 0.35);
  const truck1 = at(buildTruck(), 150, 0, 122, -2.6), truck2 = at(buildTruck(), 162, 0, 116, -2.7);
  const post = at(buildCommandPost(), 150, 0, 100, -0.5);
  const decon = at(buildDecon(), 172, 0, 100, -0.3);
  const robot = at(buildRobot(), 127, 0, 112.5, 2.5), robot2 = at(buildRobot(), 60, 0, 78, 2.9);
  const demo = at(buildDemoMachine(), 120.5, 0, 116.5, 2.7);
  const drones = [at(buildDrone(), 130, 2.6, 111, 0.6), at(buildDrone(), 122, 5.5, 106, 2.0), at(buildDrone(), 30, 84, 30, 1.0), at(buildDrone(), -10, 96, 40, 2.4), at(buildDrone(), 50, 70, 60, 0.2)];
  const DRONE_HOME = drones.map((d) => d.group.position.toArray());
  const checkpoint = at(buildCheckpoint(), 560, 0, 300, Math.PI / 2);
  at(buildTruck(), 566, 0, 322, Math.PI / 2 + 0.1); at(buildPerson('officer'), 553.5, 0, 302.5, 0.3); at(buildPerson('hazmat'), 566.5, 0, 303, -0.4);
  // a convoy on the road in front of the plant, heading for it
  const convoy = [at(buildSurveyTruck(), 300, 0, 172, Math.PI), at(buildTruck(), 316, 0, 172, Math.PI), at(buildTruck(), 330, 0, 172, Math.PI), at(buildFireTruck(), 345, 0, 172, Math.PI), at(buildTruck(), 360, 0, 172, Math.PI)];
  const crew = [
    at(buildPerson('hazmat'), 131.5, 0, 113.6, -2.2), at(buildPerson('hazmat'), 125, 0, 110, 0.6), at(buildPerson('engineer'), 133.2, 0, 111.6, -1.9),
    at(buildPerson('firefighter'), 97, 0, 116, 1.2), at(buildPerson('officer'), 147, 0, 106, -0.4), at(buildPerson('hazmat'), 170, 0, 104, 2.6),
  ];
  crew[2].tablet.visible = true; crew[0].pose({ x: 131.5, z: 113.6, ry: -2.2, carry: true }); crew[0].tablet.visible = true;

  // ---- 1986: the helicopters and the roof crews ----
  const then = new THREE.Group(); scene.add(then);
  const heli = at(buildHelicopter(true), 30, 118, 10, 2.9, then), heli2 = at(buildHelicopter(true), 150, 135, -60, 2.7, then);
  const oldRobot = at(buildOldRobot(), -52, 47, 22, 0.4, then);
  const roofCrew = [];
  for (let i = 0; i < 7; i++) { const p = at(buildPerson('soldier86'), -62 + i * 2.6 + (i % 2), 47, 24 + (i % 3) * 2.2, 0.3 + i * 0.5, then); p.shovel.visible = true; roofCrew.push(p); }
  // rubble on that roof: lumps of the reactor's graphite thrown out by the blast
  const roofRubble = new THREE.Group(); then.add(roofRubble);
  const sootMat = partMaterial(PAL.soot);
  for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3 + hash(i, 1) * 0.4, 0.2 + hash(i, 2) * 0.25, 0.3 + hash(i, 3) * 0.4), sootMat); m.position.set(-66 + hash(i, 4) * 26, 47.15, 20 + hash(i, 5) * 12); m.rotation.y = hash(i, 6) * 3; roofRubble.add(m); }

  // ---- indoor sets and their people ----
  const R = buildDecisionRoom(), P = buildPressRoom(); scene.add(R.group, P.group);
  const seat = (kind, i, opts) => { const [x, z] = R.chairs[i]; const p = buildPerson(kind, opts); R.group.add(p.group); const ry = Math.abs(x) > 5.5 ? (x < 0 ? Math.PI / 2 : -Math.PI / 2) : z < 3 ? 0 : Math.PI; p.pose({ x, y: 0.1, z, ry, sit: true }); return p; };
  const table = [seat('leader', 10), seat('officer', 0), seat('minister', 5), seat('scientist', 1), seat('minister', 6, { hair: 0x8a6a40, torso: 0x5a4a56 }), seat('engineer', 2, { top: 'hair' }), seat('officer', 7), seat('leaderB', 3), seat('minister', 8, { torso: 0x3a4a44 }), seat('scientist', 4, { skin: PAL.skin, hair: 0x7a5a3a })];
  R.desks.forEach(([x, z], i) => { const p = buildPerson('operator', i % 3 === 1 ? { skin: PAL.skin, torso: 0x4a4a6a } : {}); R.group.add(p.group); p.pose({ x, y: 0.1, z: z + 0.8, ry: Math.PI, sit: true }); });
  const standing = buildPerson('officer'); R.group.add(standing.group); standing.pose({ x: -9.2, z: -5.6, ry: 0.9, point: true });
  const speaker = buildPerson('leader'); P.group.add(speaker.group); speaker.pose({ x: 0, z: -0.25, ry: 0 });
  // ---- a line-up of the leader figure (all the same on purpose; the HUD adds a flag and a label) ----
  const lineup = new THREE.Group(); lineup.position.set(...LINEUP_AT); scene.add(lineup);
  { const fl = new THREE.Mesh(new THREE.BoxGeometry(40, 0.3, 14), partMaterial(0x2b303b)); fl.position.y = -0.11; lineup.add(fl); }
  const leaders = [];
  for (let i = 0; i < 8; i++) { const p = buildPerson(i % 2 ? 'leaderB' : 'leader', i % 3 === 2 ? { hair: 0x6a4a30 } : {}); lineup.add(p.group); p.pose({ x: (i % 4) * 2.2 - 3.3, z: i < 4 ? -1.2 : 1.6, y: i < 4 ? 3.1 : 0.05 }); leaders.push(p); }
  { const st = new THREE.Mesh(new THREE.BoxGeometry(11, 3.1, 2.4), partMaterial(0x3a404e)); st.position.set(0, 1.55, -1.2); lineup.add(st); const bw = new THREE.Mesh(new THREE.BoxGeometry(60, 30, 0.4), partMaterial(0x1d2029)); bw.position.set(0, 10, -4); lineup.add(bw); }

  const v = new THREE.Vector3(), look = new THREE.Vector3(), right = new THREE.Vector3(), upv = new THREE.Vector3();
  const project = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };

  /**
   * shot: { pos, look, fov, t, block: 'whole'|'wreck'|'cover', arch: null | 0..1 (how far it has slid),
   *         archWall: show the arch's west end wall, yard: building yard, day: 0|1, old: 0..1 (1986 look),
   *         kit: today's vehicles and crews, then: 1986 helicopters and roof crews, near/far }
   */
  function update(shot) {
    const t = shot.t ?? 0;
    G.uTime.value = t; G.uDay.value = shot.day ?? 0;
    S.whole.visible = shot.block === 'whole'; S.wreck.group.visible = shot.block === 'wreck'; S.cover.group.visible = shot.block === 'cover';
    const hasArch = shot.arch !== null && shot.arch !== undefined;
    A.group.visible = hasArch; Y.group.visible = hasArch || !!shot.yard; if (hasArch) A.place(shot.arch);
    A.westWall.visible = shot.archWall !== false;
    today.visible = !!shot.kit; then.visible = !!shot.then; S.modern.visible = !(shot.old > 0.5);
    // glow and smoke of the open reactor
    if (S.wreck.group.visible) {
      const fl = 0.8 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.3);
      S.wreck.mats.glow.uniforms.uEmissive.value = fl; S.wreck.mats.glowCore.uniforms.uEmissive.value = 0.95;
      S.wreck.mats.embers.uniforms.uEmissive.value = 0.6 + 0.3 * Math.sin(t * 3);
      const sm = S.wreck.smoke;
      for (let i = 0; i < sm.n; i++) { const u = fract(i / sm.n + t * 0.05), w = u * u; sm.set(i, 2 + (hash(i, 1) - 0.5) * (8 + u * 30) - w * 50, 53 + u * 170, -4 + (hash(i, 2) - 0.5) * (8 + u * 26) + w * 20, 0.7 + u * 2.6); }
      sm.done();
    }
    // lights that blink, rotors that turn
    const blink = Math.floor(t * 1.25) % 2;
    S.mats.beacon.uniforms.uEmissive.value = blink ? 0.95 : 0.25; S.modernMats.beacon.uniforms.uEmissive.value = blink ? 0.25 : 0.95;
    S.blades.forEach((b, i) => { b.rotation.z = t * 0.9 + i; });
    convoy.forEach((c, i) => { c.group.position.x = [300, 316, 330, 345, 360][i] - (shot.convoyFrom !== undefined ? (t - shot.convoyFrom) * 9 : 0); }); convoy[3].mats.blue.uniforms.uEmissive.value = Math.floor(t * 6) % 2 ? 0.95 : 0.3;
    for (const f of [fire1, fire2]) f.mats.blue.uniforms.uEmissive.value = Math.floor(t * 6) % 2 ? 0.95 : 0.3;
    drones.forEach((d, i) => {
      d.rotors.forEach((r, k) => { r.rotation.y = t * 40 + k; });
      const h = DRONE_HOME[i], bob = Math.sin(t * 2.2 + i * 1.7) * (i < 2 ? 0.12 : 0.8);
      if (i < 2) d.group.position.set(h[0], h[1] + bob, h[2]);
      else { d.group.position.set(h[0], h[1] + bob * 0.4, h[2]); d.group.rotation.y = 0.8 + i + Math.sin(t * 0.5 + i) * 0.4; }
    });
    heli.main.rotation.y = t * 22; heli.tail.rotation.z = t * 30; heli2.main.rotation.y = t * 22 + 1; heli2.tail.rotation.z = t * 30;
    roofCrew.forEach((p, i) => p.pose({ x: p.group.position.x, y: 47, z: p.group.position.z, ry: p.group.rotation.y, dig: i % 3 === 2 ? null : t + i, walk: i % 3 === 2 ? t + i : null, carry: i % 3 === 2 }));

    camera.near = shot.near ?? 0.5; camera.far = shot.far ?? 6000;
    camera.fov = shot.fov ?? 42; camera.position.set(...shot.pos); camera.up.set(0, 1, 0); look.set(...shot.look); camera.lookAt(look);
    if (shot.shake > 0.01) {
      const dist = Math.min(60, camera.position.distanceTo(look));
      camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0); upv.setFromMatrixColumn(camera.matrixWorld, 1);
      const sx = shot.shake * 0.012 * dist * Math.sin(t * 173), sy = shot.shake * 0.012 * dist * Math.cos(t * 131);
      camera.position.addScaledVector(right, sx).addScaledVector(upv, sy); look.addScaledVector(right, sx).addScaledVector(upv, sy);
      camera.lookAt(look);
    }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    S.sky.position.copy(camera.position);

    const L = (x, y, z) => project(LINEUP_AT[0] + x, LINEUP_AT[1] + y, LINEUP_AT[2] + z);
    const anchors = { core: project(2, 52, -4), stack: project(-56, 150, -6), archTop: project(A.group.position.x, 108, ARCH.z) };
    anchors.survey = project(111, 3.4, 100.5);
    anchors.tableLeader = project(ROOM_AT[0] + R.chairs[10][0], 1.9, ROOM_AT[2] + R.chairs[10][1]); anchors.checkpoint = project(560, 1.3, 300);
    drones.forEach((d, i) => { anchors['drone' + i] = project(d.group.position.x, d.group.position.y + 0.5, d.group.position.z); });
    leaders.forEach((p, i) => { anchors['leader' + i] = L(p.group.position.x, p.group.position.y + 2.35, p.group.position.z); });
    return { t, xray: 0, anchors, old: shot.old ?? 0, nv: shot.nv ?? 0, dim: shot.dim ?? 0 };
  }
  return { scene, camera, update, shell };
}

const EASE = { lin: (u) => u, io: (u) => u * u * (3 - 2 * u), i: (u) => u * u * u, o: (u) => 1 - (1 - u) * (1 - u), whip: (u) => (u < 0.5 ? 16 * u ** 5 : 1 - ((-2 * u + 2) ** 5) / 2) };
/** Works out the shot for time t from a part's KEYS list (camera moves) and HITS (shake and zoom punches). */
export function shotAt(PART, t) {
  const K = PART.KEYS;
  let ka = K[0], kb = K[K.length - 1];
  for (let i = 0; i < K.length; i++) if (K[i].t <= t) { ka = K[i]; kb = K[Math.min(i + 1, K.length - 1)]; }
  if (kb.cut) kb = ka;
  const u = kb === ka || kb.t === ka.t ? 0 : EASE[kb.ease ?? 'io'](Math.min(1, Math.max(0, (t - ka.t) / (kb.t - ka.t))));
  const mix = (a, b) => a.map((x, i) => x + (b[i] - x) * u);
  let shake = 0, punch = 0;
  for (const [ht, s] of PART.HITS) { const age = t - ht; if (age < 0 || age > 0.5) continue; shake += s * Math.exp(-age * 11); punch += s * Math.exp(-age * 8); }
  const { t: _t, cut, ease, ...world } = ka;
  return { ...world, t, pos: mix(ka.pos, kb.pos), look: mix(ka.look, kb.look), fov: (ka.fov + (kb.fov - ka.fov) * u) * (1 - 0.07 * Math.min(1.2, punch)), shake };
}
