// The director. For any moment t (seconds) it finds the current shot in the timeline,
// places the people, moves the camera and reports where things are on screen
// so the HUD can label them. Shot kinds:
//   title / recap / outro - the "tower": every group on its own floor, top of the chain at the top
//   intro                 - one group standing together on the stage (a roll call)
//   hero                  - one character's hero shot: low camera, slow push-in and turn
//   levels / classes      - a few characters on the stage, dimmed behind a chart
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H, T, HITS, DURATION, shotAt } from './timeline.js';
import { G, PAL } from './materials.js';
import { buildPerson, buildStage, buildTower, TOWER_X, FLOOR_H } from './models.js';
import { ROLES, GROUPS, roleById, groupById } from './roles.js';

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const mix = (a, b, u) => a + (b - a) * u;
const fract = (x) => ((x % 1) + 1) % 1;
const whip = (u) => (u < 0.5 ? 16 * u ** 5 : 1 - ((-2 * u + 2) ** 5) / 2);

// Hero-shot camera styles: start position, end position, look-at height, the character's turn, field of view
export const HERO_CAMS = [
  { from: [1.9, 0.35, 4.6], to: [1.4, 0.3, 4.1], look: 0.8, ry: [-0.55, -0.3], fov: 50 },       // low, three-quarter view from the stock side, pushing in
  { from: [-2.0, 0.35, 4.5], to: [-1.5, 0.3, 4.1], look: 0.8, ry: [0.5, 0.25], fov: 50 },       // low, three-quarter view from the other side
  { from: [2.6, 0.25, 4.2], to: [2.1, 0.22, 3.9], look: 0.82, ry: [-0.2, -0.45], fov: 50 },     // very low and wide, turning away
  { from: [-2.9, 1.5, 4.2], to: [-2.2, 1.3, 4.0], look: 0.68, ry: [0.1, 0.4], fov: 48 },        // shoulder height, slow orbit
  { from: [2.9, 1.5, 4.2], to: [2.2, 1.3, 4.0], look: 0.68, ry: [-0.15, -0.45], fov: 48 },      // shoulder height, from the stock side
];
const GUN_CAMS = [0, 2, 4];      // a carried gun reads best in profile from the stock side, so armed roles are shot from there
const armed = (role) => ['low', 'aim'].includes(role.look.hold?.[1]);

// Camera path for the tower shots. cut: true = jump straight there.
const TX = TOWER_X, TOP = FLOOR_H * 7;
const START = { pos: [TX + 2.6, 0.7, 8.6], look: [TX - 0.2, 2.5, 0], fov: 58 };             // first frame = last frame, so the video loops
const TOWER_KEYS = [
  { t: 0, ...START },
  { t: T.whip, pos: [TX + 2.2, 0.9, 7.8], look: [TX - 0.2, 2.9, 0], fov: 58, ease: 'lin' },
  { t: T.whip + 1.2, pos: [TX + 1.0, TOP + 1.5, 7.5], look: [TX, TOP + 1.3, 0], fov: 50, ease: 'whip' },
  { t: 6, pos: [TX + 0.4, TOP + 1.5, 7.0], look: [TX, TOP + 1.2, 0], fov: 50, ease: 'lin' },
  { t: T.recap, cut: true, pos: [TX - 1.5, TOP + 1.6, 9.5], look: [TX, TOP + 1.1, 0], fov: 50 },
  { t: T.pull, pos: [TX + 1.5, 1.8, 10], look: [TX, 1.3, 0], fov: 50, ease: 'io' },
  { t: T.pull + 0.9, pos: [TX, 11.6, 46.5], look: [TX, 11.2, 0], fov: 40, ease: 'whip' },
  { t: T.outro + 2.5, pos: [TX, 11.5, 45], look: [TX, 11.1, 0], fov: 40, ease: 'lin' },
  { t: DURATION, ...START, ease: 'io' },
];
const EASE = { lin: (u) => u, io: smooth, whip };

/** Where each member of a group stands for a roll call: rows of two, filling the tall frame front to back. */
function formation(ids) {
  const out = {}, odd = ids.length % 2;
  ids.forEach((id, i) => {
    const k = odd ? i + 1 : i, row = Math.floor(k / 2), single = odd && i === 0;
    out[id] = { x: single ? 0 : (k % 2 ? 0.85 : -0.85), z: 2.4 - row * 1.7, ry: single ? 0 : (k % 2 ? -0.18 : 0.18), row };
  });
  return out;
}

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, LOW_W / LOW_H, 0.4, 600);
  const stage = buildStage(); scene.add(stage.group);
  const tower = buildTower(GROUPS.map((g) => g.accent)); scene.add(tower.group);
  const shell = new THREE.Group(); scene.add(shell);
  const people = {};
  for (const r of ROLES) { const p = buildPerson(r.look); p.pose({ visible: false }); scene.add(p.group); people[r.id] = p; }
  const v = new THREE.Vector3(), pos = new THREE.Vector3(), look = new THREE.Vector3(), right = new THREE.Vector3(), upv = new THREE.Vector3();
  const project = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };
  const hideAllBut = (keep) => { for (const [k, p] of Object.entries(people)) if (!keep[k]) p.pose({ visible: false }); };

  // where everyone stands in the tower: floor 0 (top) = command ... floor 7 (bottom) = Class-D
  const towerSpot = {};
  GROUPS.forEach((g, f) => {
    const ids = ROLES.filter((r) => r.group === g.id).map((r) => r.id);
    ids.forEach((id, j) => { towerSpot[id] = { x: TX + (j - (ids.length - 1) / 2) * 1.2, y: (7 - f) * FLOOR_H, z: 0.2 }; });
  });

  function heroShot(id, u, cam, t) {
    const role = roleById[id], accent = groupById[role.group].accent;
    hideAllBut({ [id]: 1 });
    stage.setAccent(accent);
    G.uRimCol.value.set(accent);
    const c = HERO_CAMS[armed(role) ? GUN_CAMS[cam % GUN_CAMS.length] : cam % 4], e = 1 - (1 - clamp01(u)) ** 2;
    G.uRim.value = id === 'o5' ? 0.25 : 0.5;
    G.uLightDir.value.set(c.from[0] > 0 ? -0.7 : 0.7, 0.55, 0.6).normalize(); G.uRimDir.value.set(c.from[0] > 0 ? 0.75 : -0.75, 0.25, -0.6).normalize();
    const turn = armed(role) ? 1 : 0.4;      // unarmed people face the camera more
    people[id].pose({ ry: mix(c.ry[0], c.ry[1], e) * turn, breathe: t });
    const s = role.look.scale ?? 1;
    pos.set(mix(c.from[0], c.to[0], e) * s, mix(c.from[1], c.to[1], e), mix(c.from[2], c.to[2], e) * s);
    look.set(0, c.look * s, 0);
    return { fov: c.fov, role, accent };
  }

  function groupShot(ids, accent, u, t, dim) {
    const f = formation(ids), keep = {}, rows = Math.max(...Object.values(f).map((p) => p.row)) + 1;
    for (const id of ids) { keep[id] = 1; people[id].pose({ x: f[id].x, z: f[id].z, ry: f[id].ry, breathe: t + f[id].x }); }
    hideAllBut(keep);
    stage.setAccent(accent); G.uRimCol.value.set(accent); G.uRim.value = 0.4;
    G.uLightDir.value.set(-0.5, 0.8, 0.6).normalize(); G.uRimDir.value.set(0.8, 0.3, -0.5).normalize();
    const back = 2.4 - (rows - 1) * 1.7, mid = (2.4 + back) / 2, e = dim ? u : 1 - (1 - clamp01(u)) ** 2;
    const d = 5.2 + rows * 1.5;
    pos.set(mix(1.1, -0.4, e), 2.6 + rows * 0.75, mid + mix(d + 0.9, d, e));
    look.set(0, 1.25, mid - 0.2);
    return { fov: 44, accent };
  }

  function towerShot(t) {
    const keep = {};
    for (const r of ROLES) { const s = towerSpot[r.id]; keep[r.id] = 1; people[r.id].pose({ x: s.x, y: s.y, z: s.z, breathe: t + s.x }); }
    G.uRim.value = 0.35; G.uRimCol.value.set(PAL.red);
    G.uLightDir.value.set(-0.5, 0.75, 0.65).normalize(); G.uRimDir.value.set(0.8, 0.2, -0.5).normalize();
    let ka = TOWER_KEYS[0], kb = TOWER_KEYS[TOWER_KEYS.length - 1];
    for (let i = 0; i < TOWER_KEYS.length; i++) if (TOWER_KEYS[i].t <= t) { ka = TOWER_KEYS[i]; kb = TOWER_KEYS[Math.min(i + 1, TOWER_KEYS.length - 1)]; }
    if (kb.cut) kb = ka;
    const u = kb === ka || kb.t === ka.t ? 0 : EASE[kb.ease ?? 'io'](clamp01((t - ka.t) / (kb.t - ka.t)));
    pos.set(...ka.pos).lerp(v.set(...kb.pos), u);
    look.set(...ka.look).lerp(v.set(...kb.look), u);
    // alarm lamps: flashing red in the hook and at the very end, steady otherwise
    const alarm = t < 6 || t > DURATION - 2.5;
    tower.setAlarm(alarm ? (fract(t * 2) < 0.5 ? 1 : 0.15) : 0.5);
    return { fov: ka.fov + (kb.fov - ka.fov) * u };
  }

  function update(t) {
    const s = shotAt(t), u = (t - s.t0) / (s.t1 - s.t0);
    let info;
    if (s.kind === 'hero') info = heroShot(s.id, u, s.n, t - s.t0);
    else if (s.kind === 'intro') info = groupShot(ROLES.filter((r) => r.group === s.group).map((r) => r.id), groupById[s.group].accent, u, t);
    else if (s.kind === 'levels') info = groupShot(['cleanup', 'researcher', 'guard', 'director', 'o5'], PAL.gold, u, t, true);
    else if (s.kind === 'classes') info = groupShot(['classd', 'containment', 'researcher', 'director', 'o5'], PAL.orange, u, t, true);
    else info = towerShot(t);
    const onTower = !['hero', 'intro', 'levels', 'classes'].includes(s.kind);
    stage.group.visible = !onTower; tower.group.visible = onTower;

    let shake = 0, punch = 0;
    for (const [ht, st] of HITS) {
      const age = t - ht;
      if (age < 0 || age > 0.5) continue;
      shake += st * Math.exp(-age * 11); punch += st * Math.exp(-age * 8);
    }
    camera.fov = info.fov * (1 - 0.05 * Math.min(1.2, punch));
    camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(look);
    if (shake > 0.01) {
      const dist = Math.min(12, pos.distanceTo(look));
      camera.updateMatrixWorld();
      right.setFromMatrixColumn(camera.matrixWorld, 0); upv.setFromMatrixColumn(camera.matrixWorld, 1);
      const sx = shake * 0.009 * dist * Math.sin(t * 173), sy = shake * 0.009 * dist * Math.cos(t * 131);
      camera.position.addScaledVector(right, sx).addScaledVector(upv, sy);
      look.addScaledVector(right, sx).addScaledVector(upv, sy);
      camera.lookAt(look);
    }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();

    const anchors = {};
    if (onTower) GROUPS.forEach((g, f) => { anchors['floor' + f] = project(TX, (7 - f) * FLOOR_H + 2.52, 1.3); });
    return { t, shot: s, xray: 0, nv: 0, shake, anchors, role: info.role, accent: info.accent };
  }
  /** A plain three-quarter view of one character, for the line-up sheets. */
  function sheetPose(id) {
    const role = roleById[id], accent = groupById[role.group].accent;
    hideAllBut({ [id]: 1 }); stage.group.visible = true; tower.group.visible = false;
    stage.setAccent(accent); G.uRimCol.value.set(accent); G.uRim.value = 0.25;
    G.uLightDir.value.set(-0.5, 0.8, 0.6).normalize(); G.uRimDir.value.set(0.8, 0.2, -0.5).normalize();
    people[id].pose({ ry: armed(role) ? -0.55 : 0.5 });
    camera.fov = 30; camera.position.set(0, 1.25, 6.3); camera.lookAt(0, 1.08, 0);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }
  return { scene, camera, shell, update, sheetPose };
}
