// The real 3D world outside, at true scale (metres). The rocket climbs through it; the cabin stays at
// the origin and the whole world is moved by the inverse of the rocket's pose, so parallax is genuine.
// World frame W: ground at y = 0, the pad at the origin, the rocket's nose +y, downrange -z.
// Inside the world: pad, launch tower with gantry arms beside the cabin, roads, buildings, the coast;
// a cloud layer at 1.8-2.7 km we fly into and out of; the Earth as a sphere of true radius with sea,
// land and cloud systems and a thin glowing atmosphere; the sky dome; stars; the sun (also the light).
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, hash, vnoise, mixHex } from './draw.js';
import { ALT, CAUTION_AT, ALARM_AT, BOOM } from './timeline.js';

// The Earth is drawn at a fifth of its real radius so its curve shows at our ~25 km (a stylised touch).
export const R_EARTH = 6371000 / 5;
const EYE = 55;                                    // the cabin's height above the pad, metres

// ---- the flight: where the cabin is and how it is turned, from the timeline ----
// altitude above the pad: gentle off the pad (tower clears at ~2.5 s), then the timeline's real climb
export const height = (t) => lerp(10 * t * t + 2 * t, ALT(t) * 1000, ease(seg(t, 2.5, 7)));
export const downrange = (t) => 0.45 * ALT(t) * 1000 * ease(seg(t, 5, 22));
export const pitchOver = (t) => (13 * Math.PI / 180) * easeIO(seg(t, 6.5, 21));
// the crew lie back in their seats: the cabin's straight-ahead points down 26 degrees from the rocket's side,
// so the window (33 degrees up on the panel) looks just above the horizon
const BASE_TILT = (26 * Math.PI) / 180;
export const rollAngle = (t) => (-34 * Math.PI / 180) * easeIO(seg(t, 4.9, 8.2));
export function cabinPose(t) {
  const fail = seg(t, ALARM_AT, BOOM);
  const m = new THREE.Matrix4().makeTranslation(0, EYE + height(t), -downrange(t));
  m.multiply(new THREE.Matrix4().makeRotationX(-pitchOver(t) + 0.05 * fail * vnoise(t * 2.1)));
  m.multiply(new THREE.Matrix4().makeRotationZ(0.08 * fail * vnoise(t * 1.7 + 4)));
  m.multiply(new THREE.Matrix4().makeRotationY(rollAngle(t)));
  m.multiply(new THREE.Matrix4().makeRotationX(-BASE_TILT));
  return m;
}

const MAT = new Map();
function Mt(hex, extra = {}) { const k = hex + JSON.stringify(extra); if (!MAT.has(k)) MAT.set(k, new THREE.MeshLambertMaterial({ color: new THREE.Color(hex), flatShading: true, ...extra })); return MAT.get(k); }
const G = new THREE.BoxGeometry(1, 1, 1);
function ob(w, h, d, hex, x, y, z, parent, extra) { const m = new THREE.Mesh(G, Mt(hex, extra)); m.scale.set(w, h, d); m.position.set(x, y, z); parent.add(m); return m; }
const stand = (w, h, d, hex, x, z, parent) => ob(w, h, d, hex, x, h / 2, z, parent);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function beam(a, b, t, hex, parent) { const m = new THREE.Mesh(G, Mt(hex)); const d = b.clone().sub(a); m.scale.set(t, t, d.length()); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b.clone()); parent.add(m); return m; }


// ---- noise and the land's shape ----
function vn2(x, z) { const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const h = (a, b) => hash(a * 157.31 + b * 311.7); return lerp(lerp(h(xi, zi), h(xi + 1, zi), u), lerp(h(xi, zi + 1), h(xi + 1, zi + 1), u), v); }
const fbm = (x, z) => 0.55 * vn2(x, z) + 0.3 * vn2(x * 2.1 + 5, z * 2.1) + 0.15 * vn2(x * 4.3 + 9, z * 4.3);
export const coastZ = (x) => -7000 + 1500 * (fbm(x / 6000, 3.7) - 0.5) * 2 + 500 * (vn2(x / 1500, 8) - 0.5);
const inRect = (x, z, x0, x1, z0, z1, m) => Math.min(seg(x, x0 - m, x0), 1 - seg(x, x1, x1 + m), seg(z, z0 - m, z0), 1 - seg(z, z1, z1 + m));
// height of the land in metres (sea floor below 0 off the coast; flat round the pad, the hangars and the town)
export function landH(x, z) {
  const d = Math.hypot(x, z + 300);
  let amp = 95 * ease(seg(d, 2600, 9000));
  amp *= 1 - inRect(x, z, -2900, -400, -6100, -4900, 500);
  let h = amp * (fbm(x / 2600, z / 2600) - 0.35) * 1.6 + 6 * (fbm(x / 400, z / 400) - 0.5) * ease(seg(d, 1500, 3000));
  const c = coastZ(x);
  h = lerp(h, -12, ease(seg(z, c + 150, c - 250)));                     // down under the sea past the coast
  return h;
}

// ---- a cumulus cloud as faceted round puffs: a flat base, a heaped dome ----
const PUFF = new THREE.IcosahedronGeometry(1, 1);
function cloudPuffs(seed, s) {
  const out = [];
  const n = 9 + Math.floor(hash(seed * 3.3) * 9);
  for (let k = 0; k < n; k++) {
    const u = hash(seed * 13 + k * 1.7) - 0.5, v = hash(seed * 5 + k * 2.3) - 0.5;
    const dome = Math.cos(u * Math.PI) * Math.cos(v * 2.4);
    const r = (0.16 + 0.22 * dome + hash(seed * 7 + k) * 0.08) * s;
    out.push({ x: u * s * 1.1, y: r * 0.45 + dome * 0.32 * s * hash(seed + k * 2.9), z: v * s * 0.8, sx: r * 1.15, sy: r * 0.85, sz: r, c: k % 4 ? 0 : 1 });
  }
  for (let k = 0; k < 4; k++) out.push({ x: (k / 3 - 0.5) * s * 0.9, y: 0.06 * s, z: (hash(seed + k) - 0.5) * s * 0.4, sx: 0.32 * s, sy: 0.09 * s, sz: 0.28 * s, c: 2 });   // shaded flat base
  return out;
}
const CLOUD_COL = [new THREE.Color('#f6f8fb'), new THREE.Color('#e1e8f0'), new THREE.Color('#b9c6d4')];
// many clouds in one instanced mesh: list of { x, y, z, s, seed, rot }
function cloudField(list, emissive = '#5c6a7a') {
  const parts = list.flatMap((c) => cloudPuffs(c.seed, c.s).map((p) => ({ p, c })));
  const mat = new THREE.MeshLambertMaterial({ flatShading: true, emissive: new THREE.Color(emissive), side: THREE.DoubleSide });
  const im = new THREE.InstancedMesh(PUFF, mat, parts.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  parts.forEach(({ p, c }, i) => {
    const a = c.rot ?? hash(c.seed) * 6.28, ca = Math.cos(a), sa = Math.sin(a);
    q.setFromEuler(e.set(hash(i) * 0.6, hash(i * 3) * 6.28, hash(i * 5) * 0.6));
    m.compose(V(c.x + p.x * ca - p.z * sa, c.y + p.y, c.z + p.x * sa + p.z * ca), q, V(p.sx, p.sy, p.sz));
    im.setMatrixAt(i, m); im.setColorAt(i, CLOUD_COL[p.c]);
  });
  return im;
}
// a road that follows the land: a ribbon through points [x, z]
function road(pts, w, hex, parent, lift = 0.6) {
  const pos = [], idx = [];
  const P = []; for (let i = 0; i < pts.length - 1; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 40)); for (let k = 0; k < n; k++) P.push([lerp(x0, x1, k / n), lerp(z0, z1, k / n)]); } P.push(pts[pts.length - 1]);
  P.forEach(([x, z], i) => { const [xa, za] = P[Math.max(0, i - 1)], [xb, zb] = P[Math.min(P.length - 1, i + 1)]; const dx = xb - xa, dz = zb - za, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2;
    pos.push(x + nx, landH(x + nx, z + nz) + lift, z + nz, x - nx, landH(x - nx, z - nz) + lift, z - nz); if (i) { const b = (i - 1) * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, Mt(hex, { side: THREE.DoubleSide })); parent.add(m); return m;
}

// a small cloud of puffs as its own group (for steam that moves)
function cloudGroup(parent, seed, s) { const g = new THREE.Group(); g.add(cloudField([{ x: 0, y: 0, z: 0, s, seed }], '#707b88')); parent.add(g); return g; }
// (old) a cloud: a heap of white blocks, flat underneath; s = size in metres
function cloud(parent, seed, s, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = hash(seed) * 6.28; parent.add(g);
  const n = 10 + Math.floor(hash(seed * 3.3) * 8);
  for (let k = 0; k < n; k++) {
    const u = hash(seed * 13 + k * 1.7) - 0.5, v = hash(seed * 5 + k * 2.3) - 0.5;
    const hgt = Math.cos(u * Math.PI) * Math.cos(v * 2) * (0.35 + hash(seed + k * 2.9) * 0.45) * s;
    const w = (0.18 + hash(seed * 7 + k) * 0.22) * s;
    ob(w * 1.3, hgt, w, k % 3 ? '#f7f9fc' : '#e4ebf3', u * s, hgt / 2, v * s * 0.7, g, { side: THREE.DoubleSide, emissive: new THREE.Color('#6f7f92') });
  }
  ob(s * 1.1, s * 0.06, s * 0.8, '#c3d0de', 0, s * 0.03, 0, g, { side: THREE.DoubleSide, emissive: new THREE.Color('#55606e') });
  return g;
}

function earthTexture() {
  const W = 2048, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const n2 = (x, y, s, o = 0) => { x += o; const xi = Math.floor(x / s), yi = Math.floor(y / s), fx = x / s - xi, fy = y / s - yi; const h = (a, b) => hash(((a % (W / s)) + W / s) % (W / s) * 57.1 + b * 13.7 + s); const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v); };
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const land = 0.5 * n2(x, y, 128) + 0.3 * n2(x, y, 32) + 0.2 * n2(x, y, 8);
    const swirl = 0.6 * n2(x + 7 * Math.sin(y / 9), y, 24, 400) + 0.4 * n2(x, y * 1.5, 8, 900);
    let col = land > 0.53 ? (land > 0.67 ? '#8d7c52' : land > 0.62 ? '#6a7a44' : land > 0.56 ? '#4d7838' : '#b9ad74') : (land > 0.5 ? '#3583c0' : land > 0.42 ? '#24609f' : '#1b4a8a');
    c.fillStyle = col; c.fillRect(x, y, 2, 2);
  }
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = THREE.RepeatWrapping; return t;
}

export function buildWorld(scene, camera) {
  const W = new THREE.Group(); W.matrixAutoUpdate = false; scene.add(W);
  const skyRot = new THREE.Group(); scene.add(skyRot);          // only the world's rotation (sky, stars, sun)

  // ---- sky dome round the eye: colour by height above the horizon and by our altitude, a glow round the sun ----
  const SU = { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, below: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, upW: { value: new THREE.Vector3() }, dip: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(5e7, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: SU,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 zen; uniform vec3 hor; uniform vec3 below; uniform vec3 sun; uniform vec3 upW; uniform float dip; varying vec3 vD;
      void main(){ float e = dot(vD, upW) + dip; vec3 c = e > 0.0 ? mix(hor, zen, pow(clamp(e * 3.5, 0.0, 1.0), 0.5)) : below;
        float s = max(dot(vD, sun), 0.0); c += vec3(1.0, 0.92, 0.75) * (pow(s, 120.0) * 0.3 + pow(s, 900.0) * 0.6);
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  sky.renderOrder = -20; scene.add(sky);
  const sp = []; for (let i = 0; i < 1500; i++) { const u = hash(i * 1.3) * 2 - 1, a = hash(i * 7.9) * 6.283, r = Math.sqrt(1 - u * u); sp.push(Math.cos(a) * r * 4e7, u * 4e7, Math.sin(a) * r * 4e7); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const starM = new THREE.PointsMaterial({ color: 0xffffff, size: 2.4, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false });
  const stars = new THREE.Points(sg, starM); stars.renderOrder = -19; skyRot.add(stars);
  const SUNW = V(-0.2, 0.705, -0.677).normalize();     // high in front: its light falls through the window onto the console and hands               // the sun, high in front and to the left
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0xfffcf0, depthWrite: false }));
  sunDisc.position.copy(SUNW).multiplyScalar(3e7); sunDisc.lookAt(0, 0, 0); sunDisc.scale.setScalar(2.4e5); sunDisc.renderOrder = -18; skyRot.add(sunDisc);

  // ---- the ground round the pad (flat, true scale) ----
  const ground = new THREE.Group(); W.add(ground);
  // far fill out to the horizon (land behind, sea ahead), just under the detailed land
  ob(300000, 1, 150000, '#557a40', 0, -14, 87000, ground);
  ob(300000, 1, 300000, '#2766a6', 0, -2, -160000, ground);
  // the detailed land: 40 x 26 km of rolling ground, each triangle one flat colour (fields, woods, sand, rock)
  {
    const X0 = -20000, X1 = 20000, Z0 = -14000, Z1 = 12000, NX = 260, NZ = 170;
    const g = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, NX, NZ); g.rotateX(-Math.PI / 2); g.translate((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
    const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i); pa.setY(i, landH(x, z)); }
    const ng = g.toNonIndexed(); const P = ng.attributes.position, cols = [];
    const FIELD = ['#6f9a4e', '#86a85a', '#5b8741', '#9fae62', '#7a9447', '#a9a06a'].map((c) => new THREE.Color(c));
    for (let i = 0; i < P.count; i += 3) {
      const x = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, z = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3, y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3;
      const c = coastZ(x), wood = fbm(x / 900 + 3, z / 900) > 0.58;
      let col;
      if (z < c + 120 && z > c - 160) col = new THREE.Color('#dccb92');                       // beach
      else if (y > 55) col = new THREE.Color(y > 75 ? '#8e8a78' : '#6c7a4e');                   // hill tops
      else if (wood) col = new THREE.Color(hash(Math.floor(x / 60) * 7 + Math.floor(z / 60)) > 0.5 ? '#355f2c' : '#2f5627');
      else col = FIELD[Math.floor(hash(Math.floor(x / 420) * 13.1 + Math.floor(z / 300) * 7.7) * FIELD.length)];
      for (let k = 0; k < 3; k++) cols.push(col.r, col.g, col.b);
    }
    ng.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); ng.computeVertexNormals();
    const land = new THREE.Mesh(ng, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, color: new THREE.Color('#9a9a9a') })); ground.add(land);
    // the sea: a big low-poly swell that catches the light
    const sg2 = new THREE.PlaneGeometry(40000, 30000, 160, 120); sg2.rotateX(-Math.PI / 2); sg2.translate(0, 0, -21000);
    const sp2 = sg2.attributes.position; for (let i = 0; i < sp2.count; i++) sp2.setY(i, 1.4 * Math.sin(sp2.getX(i) / 37 + sp2.getZ(i) / 53) + 1.0 * vn2(sp2.getX(i) / 90, sp2.getZ(i) / 90) - 0.5);
    sg2.computeVertexNormals();
    ground.add(new THREE.Mesh(sg2, new THREE.MeshLambertMaterial({ color: new THREE.Color('#215a92'), flatShading: true, emissive: new THREE.Color('#06142a') })));
    // white surf along the beach
    const surf = []; for (let x = -20000; x <= 20000; x += 120) surf.push([x, coastZ(x) - 190]);
    road(surf, 22, '#e8f0f4', ground, 0.4);
    // woods: thousands of low-poly trees where the land is wooded
    const trees = []; for (let i = 0; i < 26000 && trees.length < 9000; i++) {
      const x = (hash(i * 1.13) - 0.5) * 22000, z = 9000 - hash(i * 2.71) * 15500;
      if (fbm(x / 900 + 3, z / 900) < 0.6 || z < coastZ(x) + 250 || Math.hypot(x, z) < 700 || inRect(x, z, -2900, -400, -6100, -4900, 100) > 0) continue;
      trees.push([x, z, 0.7 + hash(i * 5) * 0.8]);
    }
    const tg = new THREE.ConeGeometry(5, 16, 6); tg.translate(0, 8, 0);
    const tm = new THREE.InstancedMesh(tg, new THREE.MeshLambertMaterial({ flatShading: true, color: new THREE.Color('#9a9a9a') }), trees.length);
    const mm = new THREE.Matrix4(), tc = [new THREE.Color('#2d5a28'), new THREE.Color('#3b6b2f'), new THREE.Color('#24491f')];
    trees.forEach(([x, z, k], i) => { mm.makeScale(k, k * (0.8 + hash(i) * 0.6), k); mm.setPosition(x, landH(x, z) - 0.5, z); tm.setMatrixAt(i, mm); tm.setColorAt(i, tc[i % 3]); });
    ground.add(tm);
  }
  // roads that follow the land
  road([[60, -300], [60, -2000], [200, -3500], [-300, -5000], [-1200, -5600], [-2400, -5500]], 14, '#7f7f7b', ground);
  road([[-8000, -1500], [-2000, -1520], [0, -1500], [3000, -1450], [9000, -1700]], 12, '#7f7f7b', ground);
  road([[-9000, -6000], [-5000, -5900], [-2900, -5800], [0, -6100], [4000, -6300], [9000, -6000]], 12, '#7f7f7b', ground);
  road([[1500, -1450], [1600, 1500], [2500, 5000], [2300, 9000]], 11, '#7f7f7b', ground);
  road([[60, -300], [60, -2000]], 2, '#e6e2cc', ground, 0.8);
  // the pad: concrete apron, flame trench, lightning masts, water tower, spherical tanks, a crawler way
  ob(380, 2, 380, '#bdbab1', 0, 0.3, 0, ground); ob(30, 3, 300, '#4f4c48', 0, 0.5, 120, ground);
  ob(40, 2.4, 1400, '#a7a49b', 0, 0.2, 900, ground);
  for (const [x, z] of [[-70, -60], [80, -70], [-75, 70], [70, 80]]) { stand(2.5, 105, 2.5, '#d2d2cc', x, z, ground); ob(7, 4, 7, '#b7302a', x, 107, z, ground); }
  const tower = new THREE.Group(); ground.add(tower);
  stand(5, 55, 5, '#a0a6ac', -160, -260, ground); { const s = new THREE.Mesh(new THREE.SphereGeometry(13, 10, 8), Mt('#e8e8e3')); s.position.set(-160, 66, -260); ground.add(s); }
  for (const [x, z] of [[150, -200], [180, -170], [-210, 120]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(12, 10, 8), Mt('#f2f2ee')); s.position.set(x, 12, z); ground.add(s); }
  // buildings: a big assembly hall, hangars, a town by the coast
  stand(150, 140, 200, '#dcdad2', 420, -2300, ground); ob(151, 26, 201, '#3d6fa6', 420, 104, -2300, ground);
  for (let i = 0; i < 6; i++) { stand(80, 22, 55, '#b8c0c8', 1000 + i * 120, -1300, ground); ob(82, 4, 57, '#8e9aa6', 1000 + i * 120, 24, -1300, ground); }
  const roof = new THREE.ConeGeometry(0.75, 1, 4); roof.rotateY(Math.PI / 4);
  for (let i = 0; i < 140; i++) {
    const x = -2750 + (i % 14) * 160 + hash(i) * 60, z = -5050 - Math.floor(i / 14) * 105 + hash(i * 3) * 40;
    const tall = i % 13 === 0, w = 22 + hash(i * 5) * 30, d = 18 + hash(i * 9) * 26, h = tall ? 40 + hash(i) * 50 : 7 + hash(i * 7) * 8;
    stand(w, h, d, ['#e8e1d2', '#d6cdbd', '#c3ccd4', '#e2d2b4'][i % 4], x, z, ground);
    if (!tall) { const r = new THREE.Mesh(roof, Mt(['#a4553d', '#8c4a3a', '#6d6f75'][i % 3])); r.scale.set(w * 1.45, 6 + hash(i) * 3, d * 1.45); r.position.set(x, h + r.scale.y / 2, z); ground.add(r); }
  }


  // ---- the launch tower, right beside the cabin: lattice, gantry arms reaching to us, cables, lights ----
  const tw = 6, th = 80, red = '#b5482c', redLo = '#7d3020';
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ob(0.8, th, 0.8, red, x * tw / 2, th / 2, z * tw / 2, tower);
  for (let y = 0; y < th; y += 5) {
    for (const z of [-1, 1]) ob(tw, 0.5, 0.5, red, 0, y, z * tw / 2, tower);
    for (const x of [-1, 1]) ob(0.5, 0.5, tw, red, x * tw / 2, y, 0, tower);
    beam(V(-tw / 2, y, tw / 2), V(tw / 2, y + 5, tw / 2), 0.35, redLo, tower); beam(V(-tw / 2, y + 5, -tw / 2), V(tw / 2, y, -tw / 2), 0.35, redLo, tower);
    beam(V(tw / 2, y, -tw / 2), V(tw / 2, y + 5, tw / 2), 0.35, redLo, tower); beam(V(-tw / 2, y + 5, -tw / 2), V(-tw / 2, y, tw / 2), 0.35, redLo, tower);
    ob(tw - 0.6, 0.25, tw - 0.6, '#8a8c90', 0, y + 0.1, 0, tower);                // floor grating
  }
  // arms reach from the tower towards the rocket (+z), at different heights, one at cabin height
  for (const [y, len] of [[18, 7], [33, 8], [47, 7.5], [57, 9], [70, 6]]) {
    const arm = new THREE.Group(); arm.position.set(0, y, tw / 2); tower.add(arm);
    ob(2.4, 1.1, len, '#6e7076', 0, 0, len / 2, arm); ob(2.6, 0.25, len, '#a6a9ae', 0, 0.68, len / 2, arm);
    for (const sx of [-1, 1]) { ob(0.12, 1.1, len, '#e2c42e', sx * 1.2, 1.3, len / 2, arm); for (let k = 0; k <= len; k += 1.5) ob(0.12, 1.2, 0.12, '#e2c42e', sx * 1.2, 1.2, k, arm); }
    beam(V(0.4, -0.5, len - 0.5), V(0.7, -10, len + 1), 0.4, '#2b2c2f', arm);    // hanging umbilical hose
    beam(V(-0.4, -0.5, len - 1), V(-0.6, -8, len + 0.5), 0.3, '#3a3b3e', arm);
  }
  for (const [x, z] of [[-40, 15], [30, -20], [-15, -40]]) beam(V(0, th, 0), V(x, 0, z), 0.3, '#3a3b3e', tower);
  ob(1, 5, 1, '#56575b', 0, th + 2.5, 0, tower);
  const beacons = []; for (const y of [th + 5.5, 60, 40, 20]) beacons.push(ob(1.2, 1.2, 1.2, '#ff3a26', tw / 2 + 0.6, y, tw / 2 + 0.6, tower, { emissive: new THREE.Color('#ff3a26') }));
  tower.position.set(3, 0, -16);                                               // just outside the window side of the rocket

  // steam and smoke rolling out from the pad
  const steam = [];
  for (let i = 0; i < 30; i++) steam.push({ g: cloudGroup(ground, 300 + i, 14 + hash(i) * 20), a: (hash(i * 3) - 0.5) * 3.4 - Math.PI / 2, r0: 30 + hash(i * 5) * 50, sp: 8 + hash(i * 7) * 14 });

  // ---- the cloud layer: volumes on and around our path that we fly into, and a wide deck ----
  const clouds = new THREE.Group(); W.add(clouds);
  const path = (h) => -0.45 * h * clamp((h - 300) / 4000);                     // rough downrange at a height (for placing clouds on the path)
  const field = [];
  for (let i = 0; i < 7; i++) { const h = 1850 + i * 120 + hash(i) * 60; field.push({ x: (hash(i * 5) - 0.5) * 140, y: h, z: path(h) + (hash(i * 7) - 0.5) * 120, s: 300 + hash(i * 3) * 250, seed: 40 + i }); }
  for (let i = 0; i < 420; i++) { const a = hash(i * 3.7) * 6.283, r = 350 + Math.pow(hash(i * 1.9), 0.8) * 30000; field.push({ x: Math.cos(a) * r, y: 1800 + hash(i * 4.1) * 600, z: Math.sin(a) * r - 1500, s: 300 + hash(i * 2.2) * 1100, seed: 500 + i }); }
  clouds.add(cloudField(field));

  // ---- the Earth: a cap of a sphere of true radius, with sea, land and cloud systems, and the air glowing at the edge ----
  const earth = new THREE.Group(); W.add(earth); earth.position.set(0, -R_EARTH - 40, 0);
  const cap = new THREE.SphereGeometry(R_EARTH, 720, 96, 0, Math.PI * 2, 0, 0.36);
  const em = new THREE.Mesh(cap, new THREE.MeshLambertMaterial({ map: earthTexture(), color: new THREE.Color('#8a8f96'), emissive: new THREE.Color('#08101c') }));
  em.rotation.y = 1.2; earth.add(em);
  const AU = { glowCol: { value: new THREE.Color('#7fc4ff') } };
  const atm = new THREE.Mesh(new THREE.SphereGeometry(R_EARTH + 8000, 720, 96, 0, Math.PI * 2, 0, 0.37), new THREE.ShaderMaterial({
    side: THREE.FrontSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: AU,
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 glowCol; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - abs(dot(vN, vV)); gl_FragColor = vec4(glowCol * pow(f, 14.0) * 0.9, 1.0); }',
  }));
  earth.add(atm);
  // cloud systems on the Earth: thousands of flattened puffs in swirling bands, sitting above the surface
  {
    const list = [];
    for (let i = 0; i < 9000 && list.length < 2600; i++) {
      const th = 0.01 + Math.sqrt(hash(i * 1.7)) * 0.33, ph = hash(i * 3.1) * 6.283;
      const band = vn2(Math.cos(ph) * th * 40 + Math.sin(th * 30) * 2, Math.sin(ph) * th * 40);
      if (band < 0.55) continue;
      const n = V(Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph));
      list.push({ n, s: 4000 + hash(i * 5) * 9000 * (band - 0.4) * 2, i });
    }
    const im = new THREE.InstancedMesh(PUFF, new THREE.MeshLambertMaterial({ flatShading: true, emissive: new THREE.Color('#3a4656') }), list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    list.forEach(({ n, s, i }, j) => { q.setFromUnitVectors(V(0, 1, 0), n); m.compose(n.clone().multiplyScalar(R_EARTH + 2500), q, V(s, s * 0.22, s * (0.6 + hash(i) * 0.6))); im.setMatrixAt(j, m); im.setColorAt(j, CLOUD_COL[i % 3 === 0 ? 1 : 0]); });
    earth.add(im);
  }

  scene.fog = new THREE.FogExp2(0xb4daf4, 0.00003);
  starM.fog = false; sunDisc.material.fog = false;
  const inv = new THREE.Matrix4(), rot = new THREE.Quaternion(), tmp = new THREE.Vector3();
  const skyAt = (alt) => {   // zenith and horizon colours by altitude (km)
    const k = clamp(alt / 26);
    return [mixHex('#3a86d8', '#000006', Math.pow(k, 0.6)), mixHex('#b4daf4', '#1d4aa0', Math.pow(k, 0.85)), mixHex('#8fb4c8', '#2d5a92', k)];
  };
  return {
    sunW: SUNW,
    update(t) {
      const pose = cabinPose(t);
      inv.copy(pose).invert(); W.matrix.copy(inv); W.matrixWorldNeedsUpdate = true;
      pose.decompose(tmp, rot, new THREE.Vector3()); skyRot.quaternion.copy(rot).invert();
      const alt = (EYE + height(t)) / 1000, [zen, hor, below] = skyAt(alt);
      SU.zen.value.set(zen); SU.hor.value.set(hor); SU.below.value.set(below);
      scene.fog.color.set(hor); scene.fog.density = 0.000045 / (1 + alt * alt * 0.5);
      SU.upW.value.set(0, 1, 0).applyQuaternion(skyRot.quaternion);
      SU.sun.value.copy(SUNW).applyQuaternion(skyRot.quaternion);
      SU.dip.value = Math.sqrt(2 * alt * 1000 / R_EARTH);                   // the horizon sinks as we climb
      starM.opacity = seg(alt, 12, 24) * 0.95;
      ground.visible = alt < 6; tower.visible = t < 6;
      clouds.visible = alt < 14;
      earth.visible = alt > 2.2; atm.visible = alt > 9;
      beacons.forEach((b, i) => { b.visible = ((t * 1.5 + i * 0.27) % 1) < 0.5; });
      steam.forEach((s, i) => { const r = s.r0 + s.sp * (t + 3); s.g.position.set(Math.cos(s.a) * r, 1 + (t + 3) * (0.6 + (i % 3) * 0.5), Math.sin(s.a) * r); });
      return { alt, sunC: SU.sun.value.clone() };
    },
  };
}

// how deep inside cloud the cabin is (0..1): a white-out while crossing the layer on our path
export function inCloud(t) {
  const h = (EYE + height(t));
  return clamp(seg(h, 1880, 1990) * (1 - seg(h, 2480, 2700))) * (0.75 + 0.25 * vnoise(h / 40));
}
