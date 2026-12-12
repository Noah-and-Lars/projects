// The director. At this stage of the project it knows two kinds of shot:
//   'sheet' - a plain three-quarter view used for the character line-up sheets
//   'hero'  - the hero shot: low camera, slow push-in and turn, coloured back light
// (The full video's shot list gets added on top of this.)
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H } from './timeline.js';
import { G } from './materials.js';
import { buildPerson, buildStage } from './models.js';
import { ROLES, roleById, groupById } from './roles.js';

const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
const mix = (a, b, u) => a + (b - a) * u;

// Hero-shot camera styles: [start position, end position, look-at height, start turn, end turn, field of view]
export const HERO_CAMS = [
  { from: [1.9, 0.35, 4.6], to: [1.4, 0.3, 4.1], look: 0.8, ry: [-0.55, -0.3], fov: 50 },       // low, three-quarter view from the weapon side, pushing in
  { from: [-2.0, 0.35, 4.5], to: [-1.5, 0.3, 4.1], look: 0.8, ry: [0.5, 0.25], fov: 50 },       // low, three-quarter view from the other side
  { from: [2.6, 0.25, 4.2], to: [2.1, 0.22, 3.9], look: 0.82, ry: [-0.2, -0.45], fov: 50 },     // very low and wide, turning away
  { from: [-2.9, 1.5, 4.2], to: [-2.2, 1.3, 4.0], look: 0.68, ry: [0.1, 0.4], fov: 48 },        // shoulder height, slow orbit
  { from: [2.9, 1.5, 4.2], to: [2.2, 1.3, 4.0], look: 0.68, ry: [-0.15, -0.45], fov: 48 },      // shoulder height, from the stock side
];
const GUN_CAMS = [0, 2, 4];      // a carried gun reads best in profile from the stock side, so armed roles are shot from there

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, LOW_W / LOW_H, 0.4, 600);
  const stage = buildStage(); scene.add(stage.group);
  const shell = new THREE.Group(); scene.add(shell);
  const people = {};
  for (const r of ROLES) { const p = buildPerson(r.look); p.pose({ visible: false }); scene.add(p.group); people[r.id] = p; }
  const v = new THREE.Vector3();
  const project = (x, y, z) => { v.set(x, y, z).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };

  /** Show one role. shot: 'sheet' or 'hero'; u = 0..1 progress through the shot; cam = which hero camera. */
  function showRole(id, shot, u = 1, cam = 0, t = 0) {
    const role = roleById[id], accent = groupById[role.group].accent;
    for (const [k, p] of Object.entries(people)) if (k !== id) p.pose({ visible: false });
    stage.setAccent(accent, shot === 'hero');
    G.uRimCol.value.set(accent);
    const p = people[id];
    if (shot === 'sheet') {
      G.uRim.value = 0.25; G.uLightDir.value.set(-0.5, 0.8, 0.6).normalize(); G.uRimDir.value.set(0.8, 0.2, -0.5).normalize();
      p.pose({ ry: ['low', 'aim'].includes(role.look.hold?.[1]) ? -0.55 : 0.5 });
      camera.fov = 30; camera.position.set(0, 1.25, 6.3); camera.lookAt(0, 1.08, 0);
    } else {
      const armed = ['low', 'aim'].includes(role.look.hold?.[1]);
      const c = HERO_CAMS[armed ? GUN_CAMS[cam % GUN_CAMS.length] : cam % 4], e = 1 - (1 - clamp01(u)) ** 2;
      G.uRim.value = id === 'o5' ? 0.25 : 0.5; G.uLightDir.value.set(c.from[0] > 0 ? -0.7 : 0.7, 0.55, 0.6).normalize(); G.uRimDir.value.set(c.from[0] > 0 ? 0.75 : -0.75, 0.25, -0.6).normalize();
      p.pose({ ry: mix(c.ry[0], c.ry[1], e), breathe: t });
      const s = role.look.scale ?? 1;
      camera.fov = c.fov;
      camera.position.set(mix(c.from[0], c.to[0], e) * s, mix(c.from[1], c.to[1], e), mix(c.from[2], c.to[2], e) * s);
      camera.lookAt(0, c.look * s, 0);
    }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    return { t, xray: 0, nv: 0, shake: 0, anchors: { head: project(0, 1.8, 0) }, role, accent };
  }
  return { scene, camera, shell, showRole };
}
