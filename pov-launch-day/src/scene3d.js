// The 3D cockpit. Panels are folded flat sections in front of the eye; their faces are painted by the
// 2D painter (cockpit.js, plates, labels, screens) and every raised part is a real block on top.
// Units: metres. The camera (the astronaut's eyes) sits at the origin looking down -z.
import * as THREE from 'three';
import { C, clamp, lerp, seg, easeIO, hash, vnoise, mixHex, plate, breaker, text } from './draw.js';
import { drawCockpitFlat, checklist, L } from './cockpit.js';
import { WIN, skyAt } from './window.js';
import { ALT } from './timeline.js';
import { buildWorld, inCloud } from './world3d.js';
import { CAUTION_AT, ALARM_AT, BOOM } from './timeline.js';

export const PX = 0.0007;                 // metres per layout pixel
const TEX = 2;                            // texture pixels per layout pixel
const deg = Math.PI / 180;

// ---- materials: flat colours, one tone per face from the light ----
const mats = new Map();
export function M(hex, opts = {}) {
  const key = hex + JSON.stringify(opts);
  if (!mats.has(key)) mats.set(key, new THREE.MeshLambertMaterial({ color: new THREE.Color(hex), flatShading: true, ...opts }));
  return mats.get(key);
}
export const box = (w, h, d, mat, x = 0, y = 0, z = 0, parent = null) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof mat === 'string' ? M(mat) : mat);
  m.position.set(x, y, z); if (parent) parent.add(m); return m;
};
const cyl = (r, h, seg, mat, parent = null) => {
  const g = new THREE.CylinderGeometry(r, r, h, seg); g.rotateX(Math.PI / 2); g.translate(0, 0, h / 2);
  const m = new THREE.Mesh(g, typeof mat === 'string' ? M(mat) : mat); if (parent) parent.add(m); return m;
};

// ---- the folded panel: sections of the 1080 x 1920 layout, each a flat plane at its own tilt ----
// tilt: angle of "down the panel" from straight down; + leans the lower edge towards the eye.
const SECTIONS = [
  { id: 'ceil', v0: 0, v1: 110, tilt: -68 },
  { id: 'upper', v0: 110, v1: 540, tilt: -30 },
  { id: 'main', v0: 540, v1: 1080, tilt: 0 },
  { id: 'switch', v0: 1080, v1: 1292, tilt: 38 },
  { id: 'lower', v0: 1292, v1: 1750, tilt: 64 },
];
(function place() {
  const at = (id) => SECTIONS.find((s) => s.id === id);
  const main = at('main'); main.O = new THREE.Vector3(0, 0.29, -0.8);
  for (const s of SECTIONS) { s.D = new THREE.Vector3(0, -Math.cos(s.tilt * deg), Math.sin(s.tilt * deg)); }
  // downwards from main
  let prev = main;
  for (const id of ['switch', 'lower']) { const s = at(id); s.O = prev.O.clone().addScaledVector(prev.D, (prev.v1 - prev.v0) * PX); prev = s; }
  // upwards from main: the section's top point = next section's top minus its length along D
  let below = main;
  for (const id of ['upper', 'ceil']) { const s = at(id); s.O = below.O.clone().addScaledVector(s.D, -(s.v1 - s.v0) * PX); below = s; }
  for (const s of SECTIONS) { s.R = new THREE.Vector3(1, 0, 0); s.N = new THREE.Vector3().crossVectors(s.D, s.R).normalize(); s.U = s.D.clone().negate(); }
})();

// where a layout pixel is in 3D, and the panel's axes there (x right, y up the panel, z out of it)
export function frameAt(x, y) {
  const s = SECTIONS.find((q) => y < q.v1) ?? SECTIONS[SECTIONS.length - 1];
  const pos = s.O.clone().addScaledVector(s.R, (x - 540) * PX).addScaledVector(s.D, (y - s.v0) * PX);
  return { pos, R: s.R, U: s.U, N: s.N, s };
}
function mount(obj, x, y, lift = 0) {
  const f = frameAt(x, y);
  obj.position.copy(f.pos).addScaledVector(f.N, lift);
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.R, f.U, f.N));
  return obj;
}

function sectionMesh(s, tex) {
  const g = new THREE.BufferGeometry();
  const P = [[0, s.v0], [1080, s.v0], [0, s.v1], [1080, s.v1]].map(([x, y]) => frameAt(x, Math.min(y, s.v1 - 1e-6)).pos);
  // the last row needs the true end point
  P[2] = s.O.clone().addScaledVector(s.R, -540 * PX).addScaledVector(s.D, (s.v1 - s.v0) * PX);
  P[3] = s.O.clone().addScaledVector(s.R, 540 * PX).addScaledVector(s.D, (s.v1 - s.v0) * PX);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p) => [p.x, p.y, p.z]), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1 - s.v0 / 1920, 1, 1 - s.v0 / 1920, 0, 1 - s.v1 / 1920, 1, 1 - s.v1 / 1920], 2));
  g.setIndex([0, 2, 1, 2, 3, 1]); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide }));
  // the window hole lets light through in the shadow map too
  m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
  return m;
}

// side wings: the cabin wall bends round towards the eye on both sides, covered in more breakers
function wingTexture() {
  const cv = document.createElement('canvas'); cv.width = 600; cv.height = 1400; const c = cv.getContext('2d');
  c.fillStyle = C.hull; c.fillRect(0, 0, 600, 1400);
  const names = ['HTR', 'LTS', 'FAN', 'PMP', 'VLV', 'BUS', 'AUX', 'O2', 'N2', 'H2O', 'COM', 'REC'];
  for (let p = 0; p < 3; p++) {
    const y0 = 40 + p * 450;
    plate(c, 40, y0, 520, 400, { title: ['CB  AUX 1', 'CB  ECS', 'CB  AUX 2'][p] });
    for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) {
      const x = 90 + k * 84, y = y0 + 90 + r * 80;
      text(c, names[(r * 6 + k + p) % names.length] + ' ' + (r + 1), x, y - 24, { size: 13, weight: 700 });
      breaker(c, x, y, (p * 7 + r * 3 + k) % 11 === 0);
    }
  }
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; return t;
}

// ---------- raised parts ----------
function stripesTexture() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const c = cv.getContext('2d');
  c.fillStyle = C.yellow; c.fillRect(0, 0, 128, 128); c.fillStyle = C.yellowDark;
  for (let i = -4; i < 8; i++) { c.beginPath(); c.moveTo(i * 32, 128); c.lineTo(i * 32 + 16, 128); c.lineTo(i * 32 + 144, 0); c.lineTo(i * 32 + 128, 0); c.fill(); }
  return new THREE.CanvasTexture(cv);
}

function makePart(p) {
  const g = new THREE.Group();
  if (p.type === 'toggle') {
    const k = p.k;
    cyl(19 * k * PX, 0.002, 16, C.metalLo, g);
    const nut = cyl(14 * k * PX, 0.009, 6, C.metal, g); nut.position.z = 0.002;
    const piv = new THREE.Group(); piv.position.z = 0.011; g.add(piv);
    const lev = box(8 * k * PX, 8 * k * PX, 0.024 * k, C.metalHi, 0, 0, 0.012 * k, piv);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(8 * k * PX, 8, 6), M(C.metal)); tip.position.z = 0.025 * k; piv.add(tip);
    g.userData.update = (q) => { piv.rotation.x = lerp(0.55, -0.55, q.s); };
  } else if (p.type === 'guard') {
    const w = p.w * PX, h = p.h * PX;
    for (const sx of [-1, 1]) box(12 * PX, h, 0.03, C.metalLo, sx * w / 2, 0, 0.015, g);
    const hinge = new THREE.Group(); hinge.position.set(0, h / 2 - 4 * PX, 0.032); g.add(hinge);
    box(w + 24 * PX, 10 * PX, 10 * PX, C.metal, 0, 0, 0, hinge);
    const faceMat = p.stripes ? new THREE.MeshLambertMaterial({ map: stripesTexture(), flatShading: true }) : M(p.color);
    const side = M(p.dark);
    const cover = new THREE.Mesh(new THREE.BoxGeometry(w + 8 * PX, h - 6 * PX, 0.005), [side, side, side, side, faceMat, M(mixHex(p.dark, '#000000', 0.3))]);
    cover.position.set(0, -(h - 6 * PX) / 2, 0); hinge.add(cover);
    // side walls of the cover (a shallow box lid)
    for (const sx of [-1, 1]) box(4 * PX, h - 6 * PX, 0.024, side, sx * (w / 2 + 2 * PX), -(h - 6 * PX) / 2, -0.012, hinge);
    box(w + 8 * PX, 4 * PX, 0.024, side, 0, -(h - 6 * PX) + 2 * PX, -0.012, hinge);
    box(28 * PX, 10 * PX, 0.012, side, 0, -(h - 6 * PX) - 3 * PX, 0.004, hinge);   // finger tab
    g.userData.update = (q) => { hinge.rotation.x = -q.open * 1.95; };
  } else if (p.type === 'knob') {
    const r = p.r * PX;
    cyl(r * 1.12, 0.006, 12, '#1b1e22', g);
    const top = cyl(r, 0.016, 10, '#2f343b', g); top.position.z = 0.006;
    const ptr = new THREE.Group(); ptr.position.z = 0.022; g.add(ptr);
    box(r * 0.75, r * 0.16, 0.003, C.white, r * 0.5, 0, 0, ptr);
    box(r * 0.5, r * 1.1, 0.008, '#3d434c', 0, 0, -0.002, ptr);   // the grip ridge across the top
    g.userData.update = (q) => { ptr.rotation.z = -q.ang; top.rotation.z = -q.ang; };
  } else if (p.type === 'breaker') {
    const b = cyl(10 * PX, 0.007, 8, '#1d1f23', g); b.position.z = 0.0;
    const collar = cyl(10.5 * PX, 0.004, 8, C.white, g); collar.position.z = 0.001; collar.visible = !!p.pulled;
    if (p.pulled) b.position.z = 0.004;
  } else if (p.type === 'gauge') {
    const r = p.r * PX;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 6 * PX, 7 * PX, 4, 28), M(C.metal)); ring.position.z = 0.004; g.add(ring);
    const nd = new THREE.Group(); nd.position.z = 0.004; g.add(nd);
    box(r * 1.08, 4.5 * PX, 0.002, C.white, r * 0.34, 0, 0, nd);
    cyl(r * 0.1, 0.006, 10, C.metal, g);
    g.userData.update = (q) => { nd.rotation.z = -q.ang; };
  } else if (p.type === 'light' || p.type === 'button') {
    const w = (p.w + 8) * PX, h = (p.h + 8) * PX, t = 6 * PX, d = 0.01;
    box(w, t, d, '#24282e', 0, h / 2 - t / 2, d / 2, g); box(w, t, d, '#24282e', 0, -h / 2 + t / 2, d / 2, g);
    box(t, h, d, '#24282e', -w / 2 + t / 2, 0, d / 2, g); box(t, h, d, '#24282e', w / 2 - t / 2, 0, d / 2, g);
  } else if (p.type === 'mfd') {
    const w = p.w * PX, h = p.h * PX, t = 14 * PX, d = 0.016;
    box(w, t, d, '#2c3138', 0, h / 2 - t / 2, d / 2, g); box(w, t, d, '#2c3138', 0, -h / 2 + t / 2, d / 2, g);
    box(t, h, d, '#30363e', -w / 2 + t / 2, 0, d / 2, g); box(t, h, d, '#30363e', w / 2 - t / 2, 0, d / 2, g);
    // a hood over the top of the screen to cut glare
    box(w, 0.004, 0.03, '#262b31', 0, h / 2 - 2 * PX, 0.03, g);
    return mount(g, p.x + p.w / 2, p.y + p.h / 2);
  }
  return p.x === undefined ? g : mount(g, p.x, p.y);
}
const makePartLocal = (p) => makePart(p);

// ---------- window frame, built from the same outline as the hole ----------
function winShape(grow, n = 14) {
  const { cx, top, bot, wt, wb, r } = WIN;
  const T = top - grow, B = bot + grow, a = wt + grow, b = wb + grow;
  const corners = [[cx - a, T], [cx + a, T], [cx + b, B], [cx - b, B]];
  const pts = [];
  for (let i = 0; i < 4; i++) {
    const p0 = corners[(i + 3) % 4], p1 = corners[i], p2 = corners[(i + 1) % 4];
    const d0 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), d2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const A = [p1[0] + (p0[0] - p1[0]) * (r / d0), p1[1] + (p0[1] - p1[1]) * (r / d0)], Bq = [p1[0] + (p2[0] - p1[0]) * (r / d2), p1[1] + (p2[1] - p1[1]) * (r / d2)];
    for (let k = 0; k <= n; k++) { const u = k / n; pts.push([(1 - u) * (1 - u) * A[0] + 2 * (1 - u) * u * p1[0] + u * u * Bq[0], (1 - u) * (1 - u) * A[1] + 2 * (1 - u) * u * p1[1] + u * u * Bq[1]]); }
  }
  return pts.map(([x, y]) => new THREE.Vector2((x - WIN.cx) * PX, -(y - WIN.cy) * PX));
}
function ring(outer, inner, depth, mat) {
  const sh = new THREE.Shape(winShape(outer)); sh.holes.push(new THREE.Path(winShape(inner).reverse()));
  return new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 1 }), typeof mat === 'string' ? M(mat) : mat);
}
function windowFrame() {
  const g = new THREE.Group();
  const a = ring(44, 2, 0.012, '#3a414b'); g.add(a);
  const b = ring(30, 6, 0.03, '#4b535e'); b.position.z = 0.0; g.add(b);
  const c = ring(14, 4, 0.045, '#353c45'); g.add(c);
  const tunnel = ring(6, 0, 0.12, '#20252c'); tunnel.position.z = -0.12; g.add(tunnel);
  // bolts round the frame
  const { cx, top, bot, wt, wb } = WIN;
  const pts = [];
  for (let i = 0; i <= 4; i++) { pts.push([lerp(-wt + 10, wt - 10, i / 4), top - 20]); pts.push([lerp(-wb + 10, wb - 10, i / 4), bot + 20]); }
  for (let i = 1; i < 4; i++) { const y = lerp(top, bot, i / 4), w = lerp(wt, wb, i / 4); pts.push([-w - 20, y], [w + 20, y]); }
  for (const [x, y] of pts) { const bo = cyl(6 * PX, 0.006, 6, C.metal, g); bo.position.set(x * PX, -(y - WIN.cy) * PX, 0.03); }
  return mount(g, WIN.cx, WIN.cy);
}

// ---------- outside: sky, ground, the Earth, tower, clouds, stars ----------
// ---------- the astronaut's own body: thighs, checklist on the left knee, straps ----------
function buildBody(scene) {
  const body = new THREE.Group(); scene.add(body);
  const suit = '#e4e1d8', suitSh = '#c9c5b9';
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group(); body.add(leg);
    box(0.17, 0.15, 0.5, suit, 0, 0, -0.25, leg);
    box(0.175, 0.03, 0.12, suitSh, 0, 0.06, -0.3, leg);          // knee pad strap
    box(0.12, 0.05, 0.14, '#9aa2ab', sx * 0.0, 0.08, -0.15, leg); // pocket
    leg.position.set(sx * 0.15, -0.62, -0.1); leg.rotation.x = 0.42;
  }
  // checklist board clipped to the left of the lower console
  const cv = document.createElement('canvas'); cv.width = 680; cv.height = 920; const c = cv.getContext('2d');
  c.setTransform(2, 0, 0, 2, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 8;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(340 * PX, 460 * PX), new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.5 }));
  const bg = new THREE.Group(); bg.add(board); board.position.z = 0.012;
  box(310 * PX, 420 * PX, 0.01, '#6f767f', 0, -4 * PX, 0.005, bg);
  mount(bg, L.clip.x, L.clip.y + 10, 0.004); bg.rotateZ(0.04); scene.add(bg);
  // shoulder straps and the round buckle, close to the eye
  const strap = (x0, y0, x1, y1) => { const s = box(0.075, Math.hypot(x1 - x0, y1 - y0), 0.012, C.strap, (x0 + x1) / 2, (y0 + y1) / 2, -0.2, body); s.rotation.z = Math.atan2(x1 - x0, -(y1 - y0)) * -1; box(0.012, Math.hypot(x1 - x0, y1 - y0), 0.014, C.strapHi, 0, 0, 0, s).position.x = -0.026; return s; };
  strap(-0.3, -0.22, -0.06, -0.42); strap(0.3, -0.22, 0.06, -0.42);
  const bk = cyl(0.06, 0.02, 12, C.metal, body); bk.position.set(0, -0.43, -0.22); bk.rotation.x = -0.4;
  const bk2 = cyl(0.035, 0.03, 12, '#d23a2c', body); bk2.position.set(0, -0.43, -0.22); bk2.rotation.x = -0.4;
  return { body, setChecklist: (S) => { c.clearRect(0, 0, 340, 460); checklist(c, S, 170, 232, 0); tex.needsUpdate = true; } };
}

// the hand controller on the right of the lower console
function buildRHC() {
  const g = new THREE.Group();
  cyl(0.06, 0.012, 10, '#1e2126', g);
  const b2 = cyl(0.045, 0.02, 10, '#2a2e34', g); b2.position.z = 0.012;
  const stick = new THREE.Group(); stick.position.z = 0.03; g.add(stick);
  box(0.022, 0.022, 0.05, '#16181b', 0, 0, 0.025, stick);
  const grip = box(0.05, 0.045, 0.11, '#3a3f46', 0, 0.005, 0.1, stick);
  box(0.052, 0.012, 0.09, '#4a5058', 0, 0.026, 0.1, stick);
  box(0.03, 0.03, 0.02, '#2b2f35', 0, 0, 0.165, stick);
  box(0.01, 0.01, 0.008, '#d23a2c', -0.007, 0.006, 0.178, stick);
  const gripTop = new THREE.Object3D(); gripTop.position.set(0, -0.01, 0.15); stick.add(gripTop);
  return { g: mount(g, L.rhc.x, L.rhc.y), stick, gripTop };
}

// three toggles on the left side panel (beside the main panel), with a little label plate
function buildSideToggles(scene) {
  const s = SECTIONS.find((q) => q.id === 'main');
  const g = new THREE.Group(); g.position.copy(s.O.clone().addScaledVector(s.R, -540 * PX).addScaledVector(s.D, 0.2));
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(s.R, s.U, s.N));
  const piv = new THREE.Group(); piv.rotation.y = 0.95; g.add(piv); scene.add(g);
  const cv = document.createElement('canvas'); cv.width = 400; cv.height = 200; const c = cv.getContext('2d');
  c.setTransform(2, 0, 0, 2, 0, 0); plate(c, 4, 4, 192, 92, { title: 'CABIN' });
  ['FAN 2', 'O2 HTR', 'H2O'].forEach((n, i) => text(c, n, 38 + i * 62, 42, { size: 13, weight: 700 }));
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cv) }));
  pl.position.set(-0.2, 0, 0.002); piv.add(pl);
  const levers = [];
  for (let i = 0; i < 3; i++) {
    const tg = makePartLocal({ type: 'toggle', k: 1 }); tg.position.set(-0.2 - 0.1 + 0.034 + i * 0.062 - 0.004, -0.012, 0.003); piv.add(tg); levers.push(tg);
  }
  const target = new THREE.Object3D(); target.position.set(-0.2 - 0.1 + 0.034 + 0.062 - 0.004, -0.04, 0.028); piv.add(target);
  return { target, update: (S) => { levers.forEach((l, i) => l.userData.update({ s: i === 1 ? S.sideSw : 1 })); } };
}

export function buildCockpit3D(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#14171c');
  const camera = new THREE.PerspectiveCamera(80, 1080 / 1920, 0.01, 1.2e8);
  // texture painted by the 2D painter each frame
  const cv = document.createElement('canvas'); cv.width = 1080 * TEX; cv.height = 1920 * TEX;
  const ctx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  for (const s of SECTIONS) scene.add(sectionMesh(s, tex));
  // wings left and right of the upper, main and switch sections
  const wt = wingTexture();
  for (const sid of ['upper', 'main', 'switch', 'lower']) {
    const s = SECTIONS.find((q) => q.id === sid), len = (s.v1 - s.v0) * PX;
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.42, len), new THREE.MeshLambertMaterial({ map: wt, side: THREE.DoubleSide }));
      const edge = s.O.clone().addScaledVector(s.R, sx * 540 * PX).addScaledVector(s.D, len / 2);
      const g = new THREE.Group(); g.position.copy(edge);
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(s.R, s.U, s.N));
      const piv = new THREE.Group(); piv.rotation.y = sx * -0.95; g.add(piv);
      w.position.x = sx * 0.21; piv.add(w); scene.add(g);
    }
  }
  scene.add(windowFrame());
  const bodyParts = buildBody(scene);
  const rhc = buildRHC(); scene.add(rhc.g);
  // roof over everything (the ceiling section ends at the top of the panel)
  const ce = SECTIONS.find((q) => q.id === 'ceil');
  box(2.4, 0.02, 2.2, '#1a1e24', 0, ce.O.y + 0.012, ce.O.z + 1.05, scene);
  // floor of the footwell and the wall under the lower console, so nothing outside shows through
  box(2.4, 0.02, 2.4, '#15181d', 0, -0.78, -0.4, scene);
  const lw = SECTIONS.find((q) => q.id === 'lower'), lowEnd = lw.O.clone().addScaledVector(lw.D, (lw.v1 - lw.v0) * PX);
  box(1.6, 0.5, 0.02, '#1b1f25', 0, lowEnd.y - 0.25, lowEnd.z - 0.05, scene);
  for (const sx of [-1, 1]) box(0.02, 1.2, 1.6, '#181c21', sx * 0.62, -0.3, -0.3, scene);
  // the rest of the capsule wall round the seat (back, sides), so the cabin is closed
  box(2.4, 2.4, 0.02, '#15181d', 0, 0, 0.9, scene);
  for (const sx of [-1, 1]) box(0.02, 2.4, 2.4, '#171a20', sx * 0.95, 0, -0.2, scene);
  // the seat: headrest and side bolsters just in view at the edges
  for (const sx of [-1, 1]) { box(0.09, 0.5, 0.5, '#2a3038', sx * 0.36, -0.5, 0.05, scene); box(0.1, 0.06, 0.52, '#3a424c', sx * 0.36, -0.24, 0.05, scene); }
  // a few toggles on the left side panel (the pilot glances over to flick one)
  const side = buildSideToggles(scene);

  // ---- light ----
  const amb = new THREE.AmbientLight(0xffffff, 0.62 * Math.PI); scene.add(amb);
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x2a2420, 0.2 * Math.PI); scene.add(hemi);
  // the sun: the only hard light, coming in through the window and casting shadows
  const sunL = new THREE.DirectionalLight(0xfff3df, 1.25 * Math.PI);
  sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048);
  Object.assign(sunL.shadow.camera, { left: -1.3, right: 1.3, top: 1.3, bottom: -1.3, near: 0.1, far: 8 });
  sunL.shadow.bias = -0.0006; sunL.shadow.normalBias = 0.004; sunL.shadow.radius = 4;
  scene.add(sunL, sunL.target);
  // glow from the three screens onto the gloves, and the red master alarm washing the cabin
  for (const x of [198, 540, 882]) { const l = new THREE.PointLight(x === 882 ? 0x7dffb0 : 0x7fdcff, 0.012, 0.6, 2); const f = frameAt(x, 700); l.position.copy(f.pos).addScaledVector(f.N, 0.2); scene.add(l); }
  const alarm = new THREE.PointLight(0xff3a2a, 0, 2.2, 1.2); { const f = frameAt(962, 930); alarm.position.copy(f.pos).addScaledVector(f.N, 0.25); } scene.add(alarm);
  const alarm2 = new THREE.PointLight(0xff3a2a, 0, 2.5, 1.0); alarm2.position.set(0, 0.2, -0.1); scene.add(alarm2);

  // ---- outside: the real world, plus the white-out inside cloud and the engine glow on the window lip ----
  const world = buildWorld(scene, camera);
  const wc = frameAt(WIN.cx, WIN.cy);
  const fogM = new THREE.MeshBasicMaterial({ color: 0xf1f4f8, transparent: true, opacity: 0, depthWrite: false });
  const fog = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.4), fogM);
  fog.position.copy(wc.pos).addScaledVector(wc.N, -0.11); fog.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(wc.R, wc.U, wc.N)); scene.add(fog);
  const gcv = document.createElement('canvas'); gcv.width = 4; gcv.height = 64; { const gc = gcv.getContext('2d'); const gg = gc.createLinearGradient(0, 0, 0, 64); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(1, 'rgba(255,255,255,1)'); gc.fillStyle = gg; gc.fillRect(0, 0, 4, 64); }
  const glowM = new THREE.MeshBasicMaterial({ color: 0xff9a3c, map: new THREE.CanvasTexture(gcv), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.14), glowM);
  { const wb = frameAt(WIN.cx, WIN.bot - 10); glow.position.copy(wb.pos).addScaledVector(wb.N, -0.06).addScaledVector(wb.U, 0.035); glow.quaternion.copy(fog.quaternion); } scene.add(glow);
  const engine = new THREE.PointLight(0xff8a3a, 0, 1.6, 1.4); { const wb = frameAt(WIN.cx, WIN.bot); engine.position.copy(wb.pos).addScaledVector(wb.N, -0.05); } scene.add(engine);

  scene.traverse((o) => { if (o.isMesh && !o.material.transparent && !(o.material instanceof THREE.ShaderMaterial)) { o.castShadow = true; o.receiveShadow = true; } });
  let parts = null;
  function paint(S) {
    ctx.setTransform(TEX, 0, 0, TEX, 0, 0); ctx.clearRect(0, 0, 1080, 1920);
    const list = drawCockpitFlat(ctx, S);
    tex.needsUpdate = true;
    if (!parts) { parts = list.map((p) => { const o = makePart(p); o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); scene.add(o); return o; }); }
    list.forEach((p, i) => parts[i].userData.update?.(p));
  }
  return {
    scene, camera, frameAt, PX, rhcGrip: rhc.gripTop,
    side,
    update(S) {
      const t = S.t;
      paint(S);
      const wd = world.update(t);
      // the sun shines from its direction as seen from the cabin; only through the window, thanks to the shadows
      sunL.position.copy(wd.sunC).multiplyScalar(4); sunL.target.position.set(0, -0.2, -0.4);
      sunL.intensity = 1.25 * Math.PI * (1 - 0.85 * inCloud(t));
      amb.intensity = Math.PI * lerp(0.62, 0.5, seg(t, 8, 20));
      hemi.intensity = Math.PI * 0.2 * (1 - seg(t, 8, 20) * 0.7);
      bodyParts.setChecklist(S);
      side.update(S);
      rhc.stick.rotation.set(S.rhcY * 0.01, S.rhcX * 0.01, 0);
      fogM.opacity = inCloud(t);
      const bad = seg(t, CAUTION_AT, ALARM_AT), worse = seg(t, ALARM_AT, BOOM);
      const fl = 0.55 + 0.25 * vnoise(t * 23) + 0.2 * vnoise(t * 61 + 4) - bad * 0.35 * Math.max(0, vnoise(t * 9)) - worse * 0.5 * Math.max(0, vnoise(t * 14 + 3));
      glowM.opacity = clamp(fl) * 0.5; glowM.color.set(mixHex('#ff9a3c', '#ff4a24', bad * 0.6 + worse * 0.4));
      engine.intensity = clamp(fl) * 0.5 * (1 - seg(t, 10, 18) * 0.6);
      alarm.intensity = S.alarmLight ? 0.9 : 0.1 * seg(t, ALARM_AT, ALARM_AT + 0.2);
      alarm2.intensity = S.alarmLight ? 0.35 : 0;
    },
  };
}
