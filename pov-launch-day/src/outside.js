// What the crew sees through the window, in the same blocky flat-colour 3D, changing through the climb:
// the pad and tower with gantry arms, cables, lights and steam; the pad area, roads, buildings and the
// coast shrinking below; cloud layers rushing past and dropping below; exhaust glow and a vapour trail at
// the edge of the view; the sun's glare; then deep blue to black, stars, and the curved Earth with sea,
// land and cloud patterns. Everything lives in a group that looks out of the window (-z out, +y up).
import * as THREE from 'three';
import { clamp, lerp, seg, ease, easeIO, hash, vnoise, mixHex } from './draw.js';
import { skyAt } from './window.js';
import { ALT, CAUTION_AT, ALARM_AT, BOOM } from './timeline.js';

const OM = new Map();
// outside materials glow a little, so they read as lit by daylight from our side
function O(hex, glow = 0.55, extra = {}) {
  const k = hex + glow + JSON.stringify(extra);
  if (!OM.has(k)) { const c = new THREE.Color(hex); OM.set(k, new THREE.MeshLambertMaterial({ color: c, emissive: c.clone().multiplyScalar(glow), flatShading: true, ...extra })); }
  return OM.get(k);
}
const G = new THREE.BoxGeometry(1, 1, 1);
function ob(w, h, d, hex, x, y, z, parent, glow) { const m = new THREE.Mesh(G, O(hex, glow)); m.scale.set(w, h, d); m.position.set(x, y, z); parent.add(m); return m; }
// a box standing on the ground (y = bottom)
const stand = (w, h, d, hex, x, z, parent, glow) => ob(w, h, d, hex, x, h / 2, z, parent, glow);
function beam(a, b, t, hex, parent) {     // a thin box from point a to point b
  const m = new THREE.Mesh(G, O(hex)); const d = b.clone().sub(a);
  m.scale.set(t, t, d.length()); m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b); parent.add(m); return m;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// height of the eye above the ground as seen out of the window (metres): slow off the pad, then the real climb
export const hView = (t) => lerp(14 * t * t + 2 * t, ALT(t) * 1000, ease(seg(t, 2.5, 7)));

function earthTexture() {
  const W = 256, H = 128, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const n2 = (x, y, s) => { const xi = Math.floor(x / s), yi = Math.floor(y / s), fx = x / s - xi, fy = y / s - yi; const h = (a, b) => hash(a * 57.1 + b * 13.7 + s); const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v); };
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const land = 0.6 * n2(x, y, 40) + 0.3 * n2(x, y, 14) + 0.1 * n2(x, y, 5);
    const cl = 0.65 * n2(x + 300, y, 18) + 0.35 * n2(x + 300, y * 2, 6);
    let col = land > 0.5 ? (land > 0.64 ? '#8a7a4e' : land > 0.54 ? '#4f7a3c' : '#c9b67a') : (land > 0.46 ? '#2f74b4' : '#1f4f93');
    if (cl > 0.64) col = cl > 0.71 ? '#f4f7fb' : '#c9d8ea';
    c.fillStyle = col; c.fillRect(x, y, 2, 2);
  }
  const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t;
}

function cloudHeap(parent, seed, scale, tone = 0) {
  const g = new THREE.Group(); parent.add(g);
  const n = 12 + Math.floor(hash(seed * 3.3) * 8);
  for (let k = 0; k < n; k++) {
    const u = hash(seed * 13 + k * 1.7) - 0.5, hgt = Math.cos(u * Math.PI) * (8 + hash(seed + k * 2.9) * 9);
    const s0 = 5 + hash(seed * 7 + k) * 7;
    ob(s0 * 1.3, hgt, s0, k % 3 ? (tone ? '#eef2f6' : '#f8fafc') : '#e3eaf2', u * 50, hgt / 2, (hash(k * 5 + seed) - 0.5) * 14, g, 0.75);
  }
  ob(54, 3, 16, '#c6d3e0', 0, 0.5, 0, g, 0.6);
  g.scale.setScalar(scale);
  return g;
}

export function buildOutside(scene, frameAt, WINC) {
  const root = new THREE.Group(); scene.add(root);
  const wc = frameAt(WINC.cx, WINC.cy), dir = wc.pos.clone().normalize();
  root.lookAt(dir.clone().negate());
  const roll = new THREE.Group(); root.add(roll);

  // ---- sky: a far gradient wall, the sun with glare, stars ----
  const skyU = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(600000, 600000), new THREE.ShaderMaterial({
    depthWrite: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float h = clamp(vP.y / 90000.0 + 0.45, 0.0, 1.0); gl_FragColor = vec4(mix(bot, top, h), 1.0); }',
  }));
  sky.position.z = -100000; sky.renderOrder = -10; roll.add(sky);
  const sp = []; for (let i = 0; i < 700; i++) sp.push((hash(i * 1.3) - 0.5) * 90000, (hash(i * 7.9) - 0.5) * 90000, -95000);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const starM = new THREE.PointsMaterial({ color: 0xffffff, size: 2.5, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false });
  roll.add(new THREE.Points(sg, starM));
  const sun = new THREE.Group(); roll.add(sun);
  const add = (hex, op) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
  const sunCore = new THREE.Mesh(new THREE.CircleGeometry(1, 16), new THREE.MeshBasicMaterial({ color: 0xfffbe8 })); sunCore.scale.setScalar(1300); sun.add(sunCore);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(1, 16), add('#fff2c8', 0.3)); halo.scale.setScalar(2600); halo.position.z = 10; sun.add(halo);
  sun.position.set(-11000, 9000, -90000);
  const halo2 = new THREE.Mesh(new THREE.CircleGeometry(1, 16), add('#fff6dc', 0.12)); halo2.scale.setScalar(5200); halo2.position.z = 5; sun.add(halo2);

  // ---- the ground near the pad, then the coast; a big flat world that drops away ----
  const ground = new THREE.Group(); roll.add(ground);
  ob(200000, 1, 120000, '#5f8446', 0, -0.5, 20000, ground);                          // land
  ob(200000, 1, 300000, '#2a6aa8', 0, -0.4, -6500 - 150000, ground, 0.5);            // sea
  ob(200000, 1.2, 260, '#d9c78f', 0, -0.3, -6400, ground);                            // beach
  for (let i = 0; i < 40; i++) ob(400 + hash(i) * 900, 1.3, 16, '#4f8cc6', (hash(i * 2) - 0.5) * 30000, -0.2, -6800 - hash(i * 3) * 20000, ground, 0.6); // wave lines
  // fields and woods
  for (let i = 0; i < 90; i++) ob(80 + hash(i) * 500, 1.5, 60 + hash(i * 3) * 400, ['#6e9550', '#53773d', '#7fa15a', '#3f6631'][i % 4], (hash(i * 5) - 0.5) * 9000, 0, -300 - hash(i * 7) * 5800, ground);
  for (let i = 0; i < 70; i++) stand(30 + hash(i * 9) * 60, 14 + hash(i * 4) * 10, 30 + hash(i) * 50, '#2f5428', (hash(i * 11) - 0.5) * 6000, -200 - hash(i * 13) * 5000, ground);
  // roads: one long straight road to the coast, a crossing road, a ring round the pad
  ob(18, 2, 7000, '#8a8a86', 40, 0, -3300, ground); ob(9000, 2, 16, '#8a8a86', 0, 0, -1500, ground);
  ob(12000, 2, 14, '#8a8a86', 0, 0, -5600, ground); ob(14, 2, 2600, '#8a8a86', -900, 0, -2800, ground);
  for (let i = 0; i < 24; i++) ob(4, 2.2, 22, '#e8e4cf', 40, 0.2, -300 - i * 280, ground);                       // road markings
  // the pad: concrete apron, flame trench, water tower, lightning masts, fuel tanks
  ob(420, 2, 420, '#b9b6ad', 0, 0.2, 0, ground); ob(40, 2.5, 260, '#5a5753', 0, 0.4, -150, ground);
  for (const [x, z] of [[-90, -90], [95, -100], [-95, 80], [90, 85]]) { stand(3, 110, 3, '#c9c9c4', x, z, ground); stand(8, 4, 8, '#b7302a', x, z, ground).position.y = 112; }
  const wt = new THREE.Group(); ground.add(wt); wt.position.set(-200, 0, -340);
  stand(6, 60, 6, '#9aa0a6', 0, 0, wt); const tank = new THREE.Mesh(new THREE.SphereGeometry(16, 8, 6), O('#e6e6e2')); tank.position.y = 72; wt.add(tank);
  for (const [x, z] of [[160, -260], [190, -230]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(14, 8, 6), O('#f0f0ec')); s.position.set(x, 14, z); ground.add(s); }
  // buildings: the big assembly hall, hangars, offices and parking lots
  stand(160, 150, 220, '#d8d6ce', 380, -2400, ground); ob(161, 30, 221, '#3d6fa6', 380, 110, -2400, ground);
  stand(150, 2, 230, '#9b9b96', 380, -2150, ground);
  for (let i = 0; i < 26; i++) {
    const x = -1600 + (i % 9) * 140 + hash(i) * 40, z = -3300 - Math.floor(i / 9) * 190 + hash(i * 3) * 50;
    stand(50 + hash(i * 5) * 70, 12 + hash(i * 7) * 34, 40 + hash(i * 9) * 60, ['#e2ddd2', '#c8c3b8', '#a9b4bf', '#d9cbb3'][i % 4], x, z, ground);
  }
  for (let i = 0; i < 10; i++) stand(70, 1, 40, '#7d7d79', -1500 + i * 150, -3050, ground);
  for (let i = 0; i < 6; i++) { stand(90, 24, 60, '#b8c0c8', 900 + i * 130, -1400, ground); ob(92, 4, 62, '#8e9aa6', 900 + i * 130, 26, -1400, ground); }

  // ---- the launch tower beside us: lattice, gantry arms, cables, lights ----
  const tower = new THREE.Group(); ground.add(tower);
  const tw = 5, th = 75, red = '#b4482c', redLo = '#7c3020';
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ob(0.7, th, 0.7, red, x * tw / 2, th / 2, z * tw / 2, tower);
  for (let y = 0; y < th; y += 5) {
    ob(tw, 0.45, 0.45, red, 0, y, tw / 2, tower); ob(tw, 0.45, 0.45, red, 0, y, -tw / 2, tower);
    ob(0.45, 0.45, tw, red, -tw / 2, y, 0, tower); ob(0.45, 0.45, tw, red, tw / 2, y, 0, tower);
    beam(V(-tw / 2, y, tw / 2), V(tw / 2, y + 5, tw / 2), 0.3, redLo, tower);
    beam(V(-tw / 2, y + 5, -tw / 2), V(tw / 2, y, -tw / 2), 0.3, redLo, tower);
  }
  // gantry arms reaching towards the rocket (us), with walkways, rails and a hanging umbilical
  for (const [y, len] of [[24, 9], [40, 10], [56, 8.5], [66, 7]]) {
    ob(len, 1.0, 2.2, '#6f7177', -tw / 2 - len / 2, y, 0, tower); ob(len, 0.25, 2.4, '#a2a5ab', -tw / 2 - len / 2, y + 0.6, 0, tower);
    ob(len, 0.9, 0.15, '#e0c32e', -tw / 2 - len / 2, y + 1.3, 1.1, tower);
    beam(V(-tw / 2 - len + 1, y - 0.5, 0.5), V(-tw / 2 - len + 2.5, y - 9, 0.8), 0.35, '#2a2b2e', tower);
  }
  // cables from the top down to the ground
  for (const [x, z] of [[-30, 10], [25, -12], [-12, -30]]) beam(V(0, th, 0), V(x, 0, z), 0.25, '#3a3b3e', tower);
  ob(0.8, 4, 0.8, '#55565a', 0, th + 2, 0, tower);
  const beacons = [];
  for (const y of [th + 4.5, 50, 30]) { const b = ob(1.1, 1.1, 1.1, '#ff3a26', -tw / 2 - 0.4, y, tw / 2 + 0.4, tower, 1.0); beacons.push(b); }
  tower.position.set(6, 0, -34);

  // steam and vapour rolling off the pad
  const steam = [];
  for (let i = 0; i < 22; i++) { const g = cloudHeap(ground, 300 + i, 0.5 + hash(i) * 0.6); steam.push({ g, a: -Math.PI / 2 + (hash(i * 3) - 0.5) * 2.6, r0: 70 + hash(i * 5) * 120, sp: 8 + hash(i * 7) * 12 }); }

  // ---- clouds: puffs we fly through, then a cloud deck far below ----
  const clouds = [];
  for (let i = 0; i < 18; i++) clouds.push({ g: cloudHeap(roll, 100 + i * 13, 1), tc: 4.2 + i * 0.36 + hash(i * 3.3) * 0.4, x: (hash(i * 5.5) - 0.5) * 150, z: -110 - hash(i * 2.2) * 120 });
  const deck = new THREE.Group(); roll.add(deck);
  for (let i = 0; i < 140; i++) { const g = cloudHeap(deck, 700 + i, 18 + hash(i) * 24); g.position.set((hash(i * 3.1) - 0.5) * 60000, 0, -2000 - Math.pow(hash(i * 5.3), 0.7) * 50000); g.rotation.y = hash(i) * 3; }
  // a vapour trail of our own, streaming past the lower edge of the view
  const trail = [];
  for (let i = 0; i < 10; i++) trail.push(cloudHeap(roll, 900 + i, 0.35, 1));

  // ---- the Earth from high up: a sphere with sea, land and clouds, and a glowing edge ----
  const earth = new THREE.Group(); roll.add(earth);
  const em = new THREE.Mesh(new THREE.SphereGeometry(300, 64, 32), new THREE.MeshLambertMaterial({ map: earthTexture(), emissive: 0x223344, flatShading: false }));
  em.rotation.set(0.4, 0, 0.2); earth.add(em);
  const atm = new THREE.Mesh(new THREE.SphereGeometry(306, 64, 32), new THREE.MeshBasicMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0.5, side: THREE.BackSide, depthWrite: false })); earth.add(atm);
  const atm2 = new THREE.Mesh(new THREE.SphereGeometry(312, 64, 32), new THREE.MeshBasicMaterial({ color: 0x4f8fe0, transparent: true, opacity: 0.25, side: THREE.BackSide, depthWrite: false })); earth.add(atm2);

  // ---- engine glow on the lower lip of the window, inside the frame ----
  const wb = frameAt(WINC.cx, WINC.bot - 8);
  const gcv = document.createElement('canvas'); gcv.width = 4; gcv.height = 64; const gc = gcv.getContext('2d'); const gg = gc.createLinearGradient(0, 0, 0, 64); gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(1, 'rgba(255,255,255,1)'); gc.fillStyle = gg; gc.fillRect(0, 0, 4, 64);
  const glowM = add('#ff9a3c', 0.0); glowM.map = new THREE.CanvasTexture(gcv);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.16), glowM);
  glow.position.copy(wb.pos).addScaledVector(wb.N, -0.02).addScaledVector(wb.U, 0.03);
  glow.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(wb.R, wb.U, wb.N)); scene.add(glow);
  const glowTint = add('#ff7a2a', 0.0);
  const tint = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36), glowTint);
  const wcf = frameAt(WINC.cx, WINC.cy); tint.position.copy(wcf.pos).addScaledVector(wcf.N, -0.005);
  tint.quaternion.copy(glow.quaternion); scene.add(tint);

  return (t, camera) => {
    const alt = ALT(t), [top, bot] = skyAt(alt), h = hView(t);
    skyU.top.value.set(top); skyU.bot.value.set(bot);
    roll.rotation.z = -0.32 * easeIO(seg(t, 4.9, 8.2)) + 0.012 * vnoise(t * 3) + (t > ALARM_AT ? 0.05 * vnoise(t * 2.2) * seg(t, ALARM_AT, BOOM) : 0);
    starM.opacity = seg(t, 14, 20) * 0.95;
    // ground drops away
    ground.position.y = -(55 + h); ground.visible = t < 10.5;
    tower.visible = t < 5;
    beacons.forEach((b, i) => { b.visible = ((t * 1.6 + i * 0.33) % 1) < 0.5; });
    steam.forEach((s, i) => {
      const r = s.r0 + s.sp * (t + 2), a = s.a + t * 0.04;
      s.g.position.set(Math.cos(a) * r, 2 + (t + 2) * (1.5 + (i % 3)), Math.sin(a) * r);
    });
    // clouds we pass through (they rush downwards past the window), then the deck below us
    for (const c of clouds) {
      const dur = lerp(0.9, 0.5, clamp((c.tc - 4) / 5)), p = (t - c.tc) / dur;
      c.g.visible = Math.abs(p) < 1.6;
      c.g.position.set(c.x, -p * 140, c.z);
    }
    const deckY = -(h - 2600);
    deck.position.y = Math.min(-5, deckY); deck.visible = h > 2300 && t < 15;
    // our own vapour trail: puffs streaming down along the lower right edge, faster with speed
    trail.forEach((g, i) => {
      const ph = ((t * lerp(0.8, 2.2, seg(t, 0, 10)) + i / trail.length) % 1);
      g.position.set(lerp(40, 70, hash(i)) , lerp(-20, -95, ph), -120 - hash(i * 3) * 40);
      g.visible = t > 1.2 && t < 13;
    });
    // the Earth rises into the window, more and more curved
    earth.visible = t >= 8.5;
    const e = easeIO(seg(t, 8.5, 15));
    earth.position.set(lerp(-60, 0, e), lerp(-440, -322, e), lerp(-520, -430, e));
    em.rotation.y = t * 0.01;
    // engine glow: flickers, and goes ragged and redder once the pressure warning starts
    const bad = seg(t, CAUTION_AT, ALARM_AT), worse = seg(t, ALARM_AT, BOOM);
    const fl = 0.55 + 0.25 * vnoise(t * 23) + 0.2 * vnoise(t * 61 + 4) - bad * 0.35 * Math.max(0, vnoise(t * 9)) - worse * 0.5 * Math.max(0, vnoise(t * 14 + 3));
    glowM.opacity = clamp(fl) * 0.45; glowM.color.set(mixHex('#ff9a3c', '#ff4a24', bad * 0.6 + worse * 0.4));
    glowTint.opacity = clamp(fl) * lerp(0.05, 0.02, seg(t, 6, 18)) + worse * 0.05;
    glowTint.color.set(mixHex('#ff7a2a', '#ff2a1a', worse));
  };
}
