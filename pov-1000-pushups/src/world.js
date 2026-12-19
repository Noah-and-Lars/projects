// The five places you do push-ups in, each built around its own origin (far apart, one shown at a time so
// lights never leak): a bedroom floor at dawn, a rainy street at night, a snowy park, a beach at sunset and an
// airport floor. You are always at the place's origin, in a plank facing -z. Plus the blue whale.
import * as THREE from 'three';
import { M, GLOW, rb, bx, cy, ball, group, paintTex, panel } from './geo.js';
import { hash, clamp, lerp, vnoise } from './kit.js';

export const PLACE_AT = { bed: [0, 0, 0], rain: [100, 0, 0], snow: [200, 0, 0], beach: [300, 0, 0], airport: [400, 0, 0] };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// a floor: a big painted square, `rep` metres per texture tile
function floor(g, size, rep, paint, px = 512) {
  const tex = paintTex(px, px, paint);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(size / rep, size / rep);
  const m = panel(size, size, tex, g); m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
  return m;
}
// a sky: a huge glowing backdrop with a vertical gradient (stops: [pos, colour])
function sky(g, stops, z = -40, w = 160, h = 70, extra = null) {
  const tex = paintTex(64, 512, (c, W, H) => {
    const gr = c.createLinearGradient(0, 0, 0, H); for (const [p, col] of stops) gr.addColorStop(p, col);
    c.fillStyle = gr; c.fillRect(0, 0, W, H); if (extra) extra(c, W, H);
  });
  const m = panel(w, h, tex, g, { basic: true }); m.position.set(0, h / 2 - 8, z);
  return m;
}
function lightsFor(g, { hemi, sky: s, ground, sun, sunCol, sunPos, shadowSize = 3 }) {
  const H = new THREE.HemisphereLight(s, ground, hemi); g.add(H);
  const D = new THREE.DirectionalLight(sunCol, sun * Math.PI); D.position.copy(sunPos); D.target.position.set(0, 0, -0.3);
  g.add(D, D.target);
  D.castShadow = true; D.shadow.mapSize.set(2048, 2048);
  const cam = D.shadow.camera; cam.left = -shadowSize; cam.right = shadowSize; cam.top = shadowSize; cam.bottom = -shadowSize; cam.near = 0.1; cam.far = 40;
  D.shadow.bias = -0.0004; D.shadow.normalBias = 0.02;
  return { H, D };
}
const shadowAll = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

// ---------- falling particles (rain streaks, snow flakes) ----------
function particles(g, n, geo, mat, area) {
  const im = new THREE.InstancedMesh(geo, mat, n); im.frustumCulled = false; g.add(im);
  const seeds = Array.from({ length: n }, (_, i) => [hash(i * 3.1), hash(i * 7.7 + 1), hash(i * 1.9 + 5), hash(i * 5.3 + 2)]);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  return (t, speed, drift = 0, tilt = 0) => {
    q.setFromEuler(new THREE.Euler(tilt, 0, 0));
    seeds.forEach(([a, b, c, d], i) => {
      const y = ((c * area.h - t * speed * (0.8 + 0.4 * d)) % area.h + area.h) % area.h;
      p.set(area.x0 + a * (area.x1 - area.x0) + drift * Math.sin(t * 1.3 + i), y + 0.02, area.z0 + b * (area.z1 - area.z0) - tilt * y * 0.5);
      m4.compose(p, q, s); im.setMatrixAt(i, m4);
    });
    im.instanceMatrix.needsUpdate = true;
  };
}

// ================= 1. BEDROOM FLOOR AT DAWN (warm peach and lilac) =================
function bedroom(root) {
  const g = group(root, ...PLACE_AT.bed);
  floor(g, 12, 1.2, (c, W, H) => {
    const cols = ['#c98a5a', '#bf7f51', '#d29463', '#c4865a'];
    for (let i = 0; i < 6; i++) { c.fillStyle = cols[i % 4]; c.fillRect(0, i * H / 6, W, H / 6); c.fillStyle = 'rgba(70,35,15,0.55)'; c.fillRect(0, i * H / 6, W, 3);
      const off = hash(i) * W; c.fillRect(off, i * H / 6, 3, H / 6);
      c.strokeStyle = 'rgba(110,60,30,0.18)'; c.lineWidth = 2; for (let k = 0; k < 4; k++) { c.beginPath(); const yy = i * H / 6 + 12 + k * 18; c.moveTo(0, yy); c.bezierCurveTo(W * 0.3, yy + 6, W * 0.6, yy - 6, W, yy + 2); c.stroke(); } }
  }).rotation.z = Math.PI / 2;
  // a striped rug ahead (a thick soft block, so nothing flat sits on the floor)
  const rugT = paintTex(256, 256, (c, W, H) => { const cs = ['#7b6fd6', '#f2c4a0', '#e86f8a', '#f6ead8']; for (let i = 0; i < 8; i++) { c.fillStyle = cs[i % 4]; c.fillRect(0, i * H / 8, W, H / 8); } });
  const rug = rb(1.8, 0.025, 1.0, new THREE.MeshLambertMaterial({ map: rugT }), 0, 0, -1.45, g, 0.01);
  // the bed
  rb(2.0, 0.32, 1.5, '#8a5a3c', 0.2, 0.0, -2.7, g, 0.03);
  rb(1.95, 0.22, 1.45, '#f4efe6', 0.2, 0.32, -2.7, g, 0.06);
  rb(2.05, 0.12, 1.2, '#a99be8', 0.2, 0.5, -2.55, g, 0.05);
  rb(0.7, 0.16, 0.4, '#ffffff', -0.35, 0.56, -3.25, g, 0.07); rb(0.7, 0.16, 0.4, '#ffffff', 0.65, 0.56, -3.25, g, 0.07);
  // slippers, a water bottle, a towel
  rb(0.11, 0.06, 0.27, '#f28fa0', -0.75, 0.0, -0.55, g, 0.03); rb(0.11, 0.06, 0.27, '#f28fa0', -0.6, 0.0, -0.5, g, 0.03).rotation.y = 0.3;
  cy(0.045, 0.045, 0.24, '#5ec6e8', 0.62, 0.0, -0.75, g, 12); cy(0.03, 0.03, 0.03, '#ffffff', 0.62, 0.24, -0.75, g, 10);
  rb(0.5, 0.04, 0.35, '#ffd36b', 0.75, 0.0, 0.1, g, 0.02).rotation.y = 0.4;
  // the wall and the dawn window behind the bed
  const wallT = paintTex(512, 256, (c, W, H) => { c.fillStyle = '#e9c7c0'; c.fillRect(0, 0, W, H); c.clearRect(W * 0.36, H * 0.12, W * 0.32, H * 0.55); });
  const wall = panel(10, 5, wallT, g, { alpha: true }); wall.position.set(0, 2.5, -3.6);
  rb(3.2, 0.06, 0.25, '#f6ead8', 0, 1.75, -3.55, g, 0.02);
  const dawn = sky(g, [[0, '#6c74d8'], [0.45, '#e9a0c3'], [0.62, '#ffc58f'], [1, '#ffe9b8']], -9, 40, 24);
  ball(0.9, GLOW('#fff1c4'), 0.6, 2.0, -8.8, g, 2);
  shadowAll(g); dawn.castShadow = false; wall.receiveShadow = true;
  const L = lightsFor(g, { hemi: 1.15, sky: '#ffe2d2', ground: '#8a5f4a', sun: 2.2, sunCol: '#ffd2a8', sunPos: V(0.8, 2.2, -4.0) });
  return { g, L, update() {} };
}

// ================= 2. RAINY STREET AT NIGHT (deep blue, neon magenta and amber) =================
function rainy(root) {
  const g = group(root, ...PLACE_AT.rain);
  // wet paving slabs with puddles that catch the neon
  floor(g, 14, 1.0, (c, W, H) => {
    c.fillStyle = '#2b3148'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { c.fillStyle = ['#313852', '#2a3049', '#343b57', '#2e3550'][i * 2 + j]; c.fillRect(i * W / 2 + 4, j * H / 2 + 4, W / 2 - 8, H / 2 - 8); }
    for (let k = 0; k < 3; k++) { const x = hash(k + 3) * W, y = hash(k + 9) * H, r = 50 + 60 * hash(k + 4);
      const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,90,200,0.55)'); gr.addColorStop(0.5, 'rgba(90,160,255,0.35)'); gr.addColorStop(1, 'rgba(90,160,255,0)');
      c.fillStyle = gr; c.beginPath(); c.ellipse(x, y, r, r * 0.6, hash(k) * 3, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.08)'; for (let k = 0; k < 120; k++) c.fillRect(hash(k * 2.1) * W, hash(k * 3.3) * H, 2, 2);
  });
  // kerb and road ahead, buildings across the road with glowing windows and neon strips (no words)
  rb(14, 0.12, 0.3, '#4a5068', 0, 0, -2.2, g, 0.02);
  const road = paintTex(256, 256, (c, W, H) => { c.fillStyle = '#1c2133'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(255,220,120,0.5)'; c.fillRect(0, H * 0.48, W * 0.5, H * 0.04); });
  const rd = panel(14, 6, road, g); rd.rotation.x = -Math.PI / 2; rd.position.set(0, -0.06, -5.4); rd.receiveShadow = true;
  const neon = ['#ff4fd8', '#ffb23f', '#4fd8ff', '#9b6bff'];
  for (let i = -3; i <= 3; i++) {
    const h = 4 + 3 * hash(i + 20), w = 2.3;
    rb(w, h, 2, ['#262b45', '#2e2a4a', '#23314a'][(i + 3) % 3], i * 2.45, 0, -10, g, 0.05);
    for (let r = 0; r < Math.floor(h / 1.1); r++) for (let k = 0; k < 2; k++) if (hash(i * 13 + r * 7 + k) > 0.35) rb(0.55, 0.6, 0.05, GLOW(hash(i + r + k) > 0.5 ? '#ffd890' : '#8fb4ff'), i * 2.45 - 0.5 + k, 0.5 + r * 1.1, -8.98, g, 0.02);
    rb(w * 0.9, 0.14, 0.08, GLOW(neon[(i + 3) % 4]), i * 2.45, 0.35 + 3 * hash(i), -8.92, g, 0.03);
  }
  // street lamps
  for (const x of [-2.6, 2.4]) { cy(0.06, 0.07, 3.6, '#3c4258', x, 0, -2.6, g, 8); rb(0.5, 0.12, 0.2, '#3c4258', x - 0.2, 3.55, -2.6, g, 0.03); rb(0.3, 0.06, 0.16, GLOW('#ffd58a'), x - 0.32, 3.5, -2.6, g, 0.02); }
  sky(g, [[0, '#0b0e22'], [0.6, '#1c2147'], [1, '#3a2c5c']], -14, 60, 30);
  shadowAll(g);
  const L = lightsFor(g, { hemi: 0.75, sky: '#6f86d8', ground: '#2a2440', sun: 1.3, sunCol: '#ffcf8a', sunPos: V(-1.2, 3.2, -2.2) });
  const pink = new THREE.PointLight('#ff4fd8', 2.5 * Math.PI, 7, 1.6); pink.position.set(1.3, 1.4, -1.4); g.add(pink);
  // rain: thin streaks around you
  const drops = particles(g, 420, new THREE.BoxGeometry(0.006, 0.24, 0.006), new THREE.MeshBasicMaterial({ color: '#b9d4ff', transparent: true, opacity: 0.55 }), { x0: -2.2, x1: 2.2, z0: -3.5, z1: 0.6, h: 3.2 });
  // splash rings on the slabs (little flat crowns that pop up and vanish)
  const splashes = Array.from({ length: 26 }, (_, i) => { const m = rb(0.05, 0.012, 0.05, M('#c9dcff', { transparent: true, opacity: 0.7 }), (hash(i * 4.4) - 0.5) * 1.6, 0.004, -0.1 - hash(i * 2.2) * 2.2, g, 0.005); m.castShadow = false; return m; });
  return { g, L, update(t) { drops(t, 7.5, 0, 0.12); splashes.forEach((m, i) => { const ph = (t * 2.2 + hash(i)) % 1; m.scale.set(0.3 + 1.1 * ph, 1, 0.3 + 1.1 * ph); m.material.opacity = 0.4 * (1 - ph); }); } };
}

// ================= 3. SNOWY PARK (white, ice blue, pine green) =================
function snowy(root) {
  const g = group(root, ...PLACE_AT.snow);
  floor(g, 20, 1.6, (c, W, H) => {
    c.fillStyle = '#eef4ff'; c.fillRect(0, 0, W, H);
    for (let k = 0; k < 40; k++) { c.fillStyle = 'rgba(150,180,230,0.25)'; c.beginPath(); c.ellipse(hash(k*9.1)*W, hash(k*4.7)*H, 40+60*hash(k), 18+20*hash(k*2), hash(k)*3, 0, Math.PI*2); c.fill(); }
    for (let k = 0; k < 900; k++) { c.fillStyle = hash(k) > 0.5 ? 'rgba(150,180,230,0.5)' : 'rgba(255,255,255,0.9)'; const s = 2 + 5 * hash(k * 1.7); c.fillRect(hash(k * 3.1) * W, hash(k * 5.9) * H, s, s); }
    for (let k = 0; k < 6; k++) { c.fillStyle = 'rgba(120,150,205,0.6)'; c.beginPath(); c.ellipse(80 + k * 70, 100 + (k % 2) * 60 + k * 40, 22, 36, 0.2, 0, Math.PI * 2); c.fill(); }   // footprints
  });
  const tree = (x, z, s) => { cy(0.09 * s, 0.11 * s, 0.6 * s, '#6b4a33', x, 0, z, g, 7); for (let k = 0; k < 3; k++) { cy(0, (0.75 - k * 0.18) * s, 0.8 * s, '#2f6b4f', x, (0.45 + k * 0.55) * s, z, g, 7); cy(0, (0.45 - k * 0.12) * s, 0.3 * s, '#f4f8ff', x, (0.95 + k * 0.55) * s, z, g, 7); } };
  [[-2.4, -4, 1.4], [2.6, -5.5, 1.7], [-0.6, -8, 2.0], [3.8, -9, 1.6], [-4.2, -7, 1.8], [1.2, -12, 2.2]].forEach((p) => tree(...p));
  // a park bench with snow on it, a lamp post
  rb(1.6, 0.08, 0.45, '#8a5a3c', 1.4, 0.42, -2.6, g, 0.02); rb(1.6, 0.06, 0.48, '#ffffff', 1.4, 0.5, -2.6, g, 0.03);
  rb(1.6, 0.4, 0.08, '#8a5a3c', 1.4, 0.55, -2.85, g, 0.02);
  for (const x of [0.75, 2.05]) rb(0.08, 0.42, 0.4, '#3a3f4a', x, 0, -2.6, g, 0.02);
  cy(0.05, 0.06, 3.0, '#2c3340', -1.6, 0, -3.2, g, 8); ball(0.16, GLOW('#fff4d0'), -1.6, 3.1, -3.2, g, 1);
  // drifts (soft mounds)
  for (let k = 0; k < 6; k++) ball(0.6 + hash(k) * 0.6, '#f4f8ff', (hash(k * 3) - 0.5) * 9, -0.35, -3 - hash(k * 5) * 6, g, 1).scale.set(1.6, 0.6, 1.2);
  sky(g, [[0, '#9cc4ef'], [0.7, '#dbe9fb'], [1, '#f2f7ff']], -16, 70, 32);
  shadowAll(g);
  const L = lightsFor(g, { hemi: 0.95, sky: '#dce9ff', ground: '#8aa0c8', sun: 1.2, sunCol: '#fff6e8', sunPos: V(1.5, 4.5, -1.5) });
  const flakes = particles(g, 360, new THREE.IcosahedronGeometry(0.012, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' }), { x0: -2.5, x1: 2.5, z0: -4, z1: 0.6, h: 3.0 });
  // your breath: puffs that bloom in front of your face at the top of each rep
  const puffs = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); g.add(m); return m; });
  return { g, L, puffs, update(t) { flakes(t, 0.55, 0.25, 0); } };
}

// ================= 4. BEACH AT SUNSET (orange, coral pink, purple) =================
function beach(root) {
  const g = group(root, ...PLACE_AT.beach);
  floor(g, 24, 1.4, (c, W, H) => {
    c.fillStyle = '#f0b77a'; c.fillRect(0, 0, W, H);
    for (let k = 0; k < 14; k++) { c.strokeStyle = k % 2 ? 'rgba(190,120,70,0.35)' : 'rgba(255,220,170,0.45)'; c.lineWidth = 6; c.beginPath(); const y = k * H / 14; c.moveTo(0, y); for (let x = 0; x <= W; x += 32) c.lineTo(x, y + 8 * Math.sin(x * 0.03 + k)); c.stroke(); }
    for (let k = 0; k < 500; k++) { c.fillStyle = hash(k) > 0.5 ? 'rgba(150,90,50,0.4)' : 'rgba(255,235,200,0.6)'; c.fillRect(hash(k * 2.3) * W, hash(k * 4.1) * H, 3, 3); }
  });
  // the sea: glowing bands, with a strip of foam at the edge
  const seaT = paintTex(64, 256, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2c2a6e'); gr.addColorStop(0.6, '#5a3f9a'); gr.addColorStop(1, '#8a4f9a'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    for (let k = 0; k < 18; k++) { c.fillStyle = 'rgba(255,200,140,0.35)'; c.fillRect(W * 0.3 + hash(k) * W * 0.2, hash(k * 3) * H, W * 0.25, 3); } });
  const sea = panel(80, 30, seaT, g, { basic: true }); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.08, -19);
  const foam = rb(80, 0.03, 0.25, '#fff1e0', 0, -0.06, -4.0, g, 0.01);
  sky(g, [[0, '#3c2a7a'], [0.45, '#c2508a'], [0.72, '#ff8a5a'], [0.86, '#ffc06a'], [1, '#ffd98a']], -34, 120, 40);
  const sun = ball(2.4, GLOW('#ffe39a'), -1.0, 3.2, -33, g, 2);
  // a palm tree, a towel, a flip-flop
  const palm = group(g, -1.25, 0, -3.4);
  for (let k = 0; k < 7; k++) { const s = rb(0.24 - k * 0.012, 0.42, 0.24 - k * 0.012, k % 2 ? '#6a4630' : '#7d5538', k * 0.07, k * 0.4, 0, palm, 0.04); s.rotation.z = -0.1; }
  for (let k = 0; k < 6; k++) { const leaf = rb(1.3, 0.04, 0.28, '#2f6b4f', 0, 0, 0, null, 0.02); const pv = group(palm, 0.5, 2.85, 0); pv.rotation.y = k * Math.PI / 3; pv.add(leaf); leaf.position.x = 0.62; leaf.rotation.z = -0.4; }
  const towelT = paintTex(128, 256, (c, W, H) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#ff5a7a'; c.fillRect(0, i * H / 8, W, H / 8); } });
  rb(0.8, 0.02, 1.6, new THREE.MeshLambertMaterial({ map: towelT }), 1.2, 0, -1.2, g, 0.008).rotation.y = 0.25;
  rb(0.1, 0.025, 0.26, '#2fb5c9', -0.6, 0.0, -0.9, g, 0.012).rotation.y = -0.5;
  shadowAll(g); sun.castShadow = false;
  const L = lightsFor(g, { hemi: 1.0, sky: '#ffb08a', ground: '#7a4a6a', sun: 2.6, sunCol: '#ffb060', sunPos: V(-0.5, 1.3, -4.5) });
  return { g, L, update(t) { foam.position.z = -4.0 + 0.35 * Math.sin(t * 1.3); } };
}

// ================= 5. AIRPORT FLOOR (clean white, mint, navy) =================
// travellers (only their legs and a suitcase are in view; plain blocky, no faces)
function traveller(g, trouser, shoe) {
  const p = group(g);
  const legs = [-1, 1].map((s) => { const hip = group(p, s * 0.1, 0.85, 0); rb(0.14, 0.85, 0.16, trouser, 0, -0.85, 0, hip, 0.03); rb(0.13, 0.08, 0.26, shoe, 0, -0.85, -0.05, hip, 0.03); return hip; });
  rb(0.36, 0.5, 0.22, trouser === '#2c3550' ? '#d84a4a' : '#5f7cff', 0, 0.85, 0, p, 0.05);
  return { p, legs };
}
function airport(root) {
  const g = group(root, ...PLACE_AT.airport);
  floor(g, 30, 1.2, (c, W, H) => {
    c.fillStyle = '#8f98a8'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#c7cdd8' : '#aab3c2'; c.fillRect(i * W / 2 + 3, j * H / 2 + 3, W / 2 - 6, H / 2 - 6); }
    const gr = c.createLinearGradient(0, 0, W, H); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
  });
  // a mint stripe walkway marking: a thin raised strip, not paint on paint
  rb(0.25, 0.006, 30, '#45e0a8', -1.25, 0, -5, g, 0.002);
  // rows of seats
  for (const z of [-2.8, -4.4]) for (let i = -4; i <= 4; i++) { rb(0.5, 0.08, 0.48, '#2c5fd6', i * 0.56 + 1.5, 0.44, z, g, 0.03); rb(0.5, 0.48, 0.08, '#2c5fd6', i * 0.56 + 1.5, 0.48, z - 0.22, g, 0.03); }
  for (const z of [-2.8, -4.4]) { rb(5.2, 0.05, 0.1, '#9aa4b5', 1.5, 0.38, z, g, 0.02); for (const x of [-0.6, 3.6]) rb(0.08, 0.38, 0.08, '#9aa4b5', x, 0, z, g, 0.02); }
  // window wall with a blocky plane outside
  const winT = paintTex(512, 256, (c, W, H) => { c.fillStyle = '#c9d1de'; c.fillRect(0, 0, W, H); for (let i = 0; i < 6; i++) c.clearRect(8 + i * W / 6, 14, W / 6 - 16, H * 0.8); });
  const wall = panel(20, 6, winT, g, { alpha: true }); wall.position.set(0, 3, -8);
  sky(g, [[0, '#6fb6ff'], [0.7, '#bfe0ff'], [1, '#e8f4ff']], -30, 90, 40);
  const plane = group(g, 2.5, 0, -16);
  rb(9, 1.2, 1.2, '#f4f7fb', 0, 1.2, 0, plane, 0.5); rb(1.5, 0.12, 8, '#e3e8ef', 0.5, 1.4, 0, plane, 0.05); rb(1.0, 1.6, 0.12, '#45e0a8', 4.2, 1.8, 0, plane, 0.05);
  rb(0.1, 0.25, 7.6, '#2c5fd6', 0, 1.6, 0.6, plane, 0.02).rotation.y = Math.PI / 2;
  // an information board (bars, no words)
  rb(2.4, 1.2, 0.12, '#1d2440', -2.6, 2.2, -5.5, g, 0.03);
  for (let r = 0; r < 6; r++) { rb(1.4, 0.1, 0.02, GLOW(r % 3 ? '#ffd65a' : '#ffffff'), -2.85, 2.35 + r * 0.16, -5.43, g, 0.01); rb(0.5, 0.1, 0.02, GLOW(r === 2 ? '#ff6a5a' : '#45e0a8'), -1.9, 2.35 + r * 0.16, -5.43, g, 0.01); }
  // the glass roof: beams high above
  for (let i = -4; i <= 4; i++) { rb(0.3, 0.35, 40, '#e8ecf2', i * 3.2, 12.0, -8, g, 0.05); rb(40, 0.35, 0.3, '#e8ecf2', 0, 12.0, -8 + i * 3.6, g, 0.05); }
  const P = [traveller(g, '#2c3550', '#1b1b22'), traveller(g, '#c9a27a', '#ffffff')];
  const bag = group(g); rb(0.42, 0.6, 0.26, '#ff8a3d', 0, 0.07, 0, bag, 0.05); for (const x of [-0.15, 0.15]) cy(0.035, 0.035, 0.03, '#222', x, 0.0, 0.1, bag, 8).rotation.x = Math.PI / 2; cy(0.012, 0.012, 0.35, '#888', 0, 0.67, 0, bag, 6);
  shadowAll(g);
  const L = lightsFor(g, { hemi: 0.8, sky: '#eaf0ff', ground: '#6a7386', sun: 0.85, sunCol: '#ffffff', sunPos: V(0.6, 20, 2.6), shadowSize: 4 });
  return {
    g, L, P, bag,
    update(t) {
      // traveller 1 walks left to right ahead of you; traveller 2 right to left further back pulling the orange suitcase
      const walk = (tr, x, z, dir, ph) => { tr.p.position.set(x, 0, z); tr.p.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2; tr.legs.forEach((l, i) => { l.rotation.x = 0.45 * Math.sin(ph + i * Math.PI); }); };
      walk(P[0], -3 + 1.3 * (t - 13), -1.6, 1, t * 7.5);
      const x2 = 3.2 - 1.15 * (t - 13);
      walk(P[1], x2, -2.15, -1, t * 7.0 + 1);
      bag.position.set(x2 + 0.45, 0, -2.15); bag.rotation.z = 0.35;
    },
  };
}

// ================= the blue whale (a cartoon one: lands on your back for the payoff) =================
export function buildWhale() {
  const g = group(null);
  const top = new THREE.MeshLambertMaterial({ color: '#3b72d6', emissive: '#2a5ab8', emissiveIntensity: 0.55, flatShading: true }), belly = '#dbe7f6';
  const body = group(g);
  rb(1.6, 1.1, 5.2, top, 0, 0, 0.4, body, 0.45);                            // the long back, lying along z over you
  const throat = paintTex(64, 256, (c, W, H) => { c.fillStyle = belly; c.fillRect(0, 0, W, H); c.fillStyle = '#9fb9de'; for (let x = 4; x < W; x += 9) c.fillRect(x, 0, 3, H); });
  rb(1.4, 0.35, 2.0, new THREE.MeshLambertMaterial({ map: throat, emissive: '#ffffff', emissiveMap: throat, emissiveIntensity: 0.45 }), 0, -0.25, -1.65, body, 0.15);   // grooved throat and chin, hanging over the front
  rb(1.3, 0.75, 1.0, top, 0, -0.05, -2.6, body, 0.35);                          // the head end
  const eyes = [0.66, -0.66].map((x) => { const e = rb(0.05, 0.14, 0.14, '#0d1424', x, 0.12, -2.45, body, 0.03); rb(0.052, 0.05, 0.05, '#ffffff', x, 0.2, -2.48, body, 0.01); return e; });   // plain dot eyes
  const fins = [-1, 1].map((s) => { const pv = group(body, s * 0.75, 0.25, -0.7); const fin = rb(0.95, 0.1, 0.32, top, s * 0.45, 0, 0, pv, 0.05); fin.rotation.y = s * 0.35; rb(0.6, 0.06, 0.3, '#ffffff', s * 0.5, -0.06, 0, pv, 0.03).visible = false; return pv; });
  const tail = group(body, 0, 0.35, 2.9); rb(0.7, 0.5, 1.2, top, 0, 0, 0.4, tail, 0.2);
  const fluke = group(tail, 0, 0.25, 1.0); fluke.rotation.x = -0.5; rb(2.4, 0.12, 0.7, top, 0, 0, 0.3, fluke, 0.06);
  for (const s of [-1, 1]) rb(0.5, 0.06, 0.05, '#0d1424', s * 0.705, -0.02, -2.55, body, 0.01).rotation.z = s * 0.1;   // the mouth line
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, body, fins, tail, eyes };
}

export function buildWorld(scene) {
  const P = { bed: bedroom(scene), rain: rainy(scene), snow: snowy(scene), beach: beach(scene), airport: airport(scene) };
  const whale = buildWhale(); P.airport.g.add(whale.g);
  return { P, whale };
}
