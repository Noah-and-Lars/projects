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

// a cloud: a heap of white blocks, flat underneath; s = size in metres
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
  const W = 1024, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const n2 = (x, y, s, o = 0) => { x += o; const xi = Math.floor(x / s), yi = Math.floor(y / s), fx = x / s - xi, fy = y / s - yi; const h = (a, b) => hash(((a % (W / s)) + W / s) % (W / s) * 57.1 + b * 13.7 + s); const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v); };
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const land = 0.55 * n2(x, y, 64) + 0.3 * n2(x, y, 16) + 0.15 * n2(x, y, 6);
    const swirl = 0.6 * n2(x + 7 * Math.sin(y / 9), y, 24, 400) + 0.4 * n2(x, y * 1.5, 8, 900);
    let col = land > 0.53 ? (land > 0.66 ? '#8d7c52' : land > 0.58 ? '#4d7838' : '#b9ad74') : (land > 0.49 ? '#2f78b8' : '#1d4f94');
    if (swirl > 0.6) col = swirl > 0.67 ? '#f5f8fc' : '#cfdcec';
    c.fillStyle = col; c.fillRect(x, y, 2, 2);
  }
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = THREE.RepeatWrapping; return t;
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
  ob(120000, 1, 60000, '#5c8244', 0, -0.5, 24000, ground);                        // land behind and round the pad
  ob(120000, 1, 9000, '#5c8244', 0, -0.5, -2500, ground);
  ob(120000, 1, 200000, '#2766a6', 0, -0.6, -107000, ground);                     // sea from 7 km downrange
  ob(120000, 1.2, 300, '#d8c68e', 0, -0.2, -7100, ground);                        // beach
  for (let i = 0; i < 60; i++) ob(300 + hash(i) * 1200, 1.3, 14, '#4b88c4', (hash(i * 2) - 0.5) * 40000, -0.1, -7400 - hash(i * 3) * 30000, ground);
  for (let i = 0; i < 160; i++) ob(60 + hash(i) * 600, 1.5, 50 + hash(i * 3) * 500, ['#6e9550', '#527a3c', '#82a35b', '#3e6530'][i % 4], (hash(i * 5) - 0.5) * 16000, 0, 3000 - hash(i * 7) * 9800, ground);
  for (let i = 0; i < 120; i++) stand(25 + hash(i * 9) * 70, 12 + hash(i * 4) * 10, 25 + hash(i) * 60, '#2e5227', (hash(i * 11) - 0.5) * 9000, 2500 - hash(i * 13) * 9000, ground);
  // roads and markings
  ob(16, 2, 9000, '#8b8b87', 60, 0, -2800, ground); ob(14000, 2, 14, '#8b8b87', 0, 0, -1500, ground);
  ob(16000, 2, 14, '#8b8b87', 0, 0, -6200, ground); ob(14, 2, 6000, '#8b8b87', -1100, 0, -3000, ground);
  ob(14, 2, 5000, '#8b8b87', 1600, 0, 1000, ground);
  for (let i = 0; i < 40; i++) ob(3, 2.2, 20, '#e6e2cc', 60, 0.2, -250 - i * 170, ground);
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
  for (let i = 0; i < 90; i++) {
    const x = -2600 + (i % 15) * 130 + hash(i) * 50, z = -5200 - Math.floor(i / 15) * 150 + hash(i * 3) * 60;
    stand(35 + hash(i * 5) * 55, 8 + hash(i * 7) * (i % 11 ? 20 : 70), 30 + hash(i * 9) * 50, ['#e4ddd0', '#c9c3b6', '#a9b4bf', '#d9c9b0', '#b46a50'][i % 5], x, z, ground);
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
  for (let i = 0; i < 30; i++) steam.push({ g: cloud(ground, 300 + i, 12 + hash(i) * 18, 0, 0, 0), a: (hash(i * 3) - 0.5) * 3.4 - Math.PI / 2, r0: 30 + hash(i * 5) * 50, sp: 8 + hash(i * 7) * 14 });

  // ---- the cloud layer: volumes on and around our path that we fly into, and a wide deck ----
  const clouds = new THREE.Group(); W.add(clouds);
  const path = (h) => -0.45 * h * clamp((h - 300) / 4000);                     // rough downrange at a height (for placing clouds on the path)
  for (let i = 0; i < 7; i++) { const h = 1850 + i * 120 + hash(i) * 60; cloud(clouds, 40 + i, 260 + hash(i * 3) * 220, (hash(i * 5) - 0.5) * 140, h, path(h) + (hash(i * 7) - 0.5) * 120); }
  for (let i = 0; i < 260; i++) {
    const a = hash(i * 3.7) * 6.283, r = 300 + Math.pow(hash(i * 1.9), 0.8) * 26000;
    cloud(clouds, 500 + i, 300 + hash(i * 2.2) * 900, Math.cos(a) * r, 1800 + hash(i * 4.1) * 700, Math.sin(a) * r - 1500);
  }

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
