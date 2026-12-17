// Puts a shot (shots.js) onto the 3D world: sky, sun, the road at the right place, traffic, the truck,
// the camera, your hands on the wheel, and the speed on the instrument screen.
import * as THREE from 'three';
import { buildWorld, placeWorld } from './world.js';
import { buildHands } from './hands.js';
import { camQ } from './shots.js';

const SKY_TOP = '#7fb2e5', SKY_LOW = '#d9e8f2';
export function buildStage(renderer) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY_LOW, 70, 260);
  // the sky: a big gradient dome that follows the camera (no fog on it)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, fog: false, depthWrite: false,
    uniforms: { top: { value: new THREE.Color(SKY_TOP) }, low: { value: new THREE.Color(SKY_LOW) } },
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 low; varying float h; void main(){ float k = smoothstep(-0.02, 0.35, h); gl_FragColor = vec4(mix(low, top, k), 1.0); }',
  }));
  sky.renderOrder = -1; scene.add(sky);
  // a few soft clouds on the dome
  const clouds = new THREE.Group(); scene.add(clouds);
  for (let i = 0; i < 9; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 4; j++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#f6f8fb', fog: false })); b.position.set(j * 1.4 - 2, (j % 2) * 0.5, 0); b.scale.set(1.5, 0.9, 0.8); c.add(b); }
    const a = -1.3 + i * 0.33, el = 0.1 + 0.12 * ((i * 37) % 5) / 5;
    c.position.set(Math.sin(a) * 420, Math.sin(el) * 420, -Math.cos(a) * 420); c.lookAt(0, 0, 0); c.scale.setScalar(9 + (i % 3) * 3);
    clouds.add(c);
  }
  const camera = new THREE.PerspectiveCamera(50, 1080 / 1920, 0.03, 700);
  camera.rotation.order = 'YXZ';
  const W = buildWorld(scene);
  const hands = buildHands(scene);
  // light: a sun from ahead-left and high (casts the shadows), sky fill, a little bounce inside the car
  const hemi = new THREE.HemisphereLight('#dfeaf5', '#6d7a5a', 1.25); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3dd', 1.9 * Math.PI);
  sun.position.set(-34, 50, 14); sun.target.position.set(0, 0, -14); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 40, bottom: -20, near: 10, far: 140 }); sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  const inside = new THREE.PointLight('#fff1dc', 0.06 * Math.PI, 1.6, 2); inside.position.set(-0.2, 1.3, -0.2); scene.add(inside);
  const cl = W.cabin.cv.getContext('2d');

  function apply(S) {
    placeWorld(W, S.s, S.gap, S.tau, S.brakeOn, S.steer);
    const cam = S.cam;
    camera.position.copy(cam.pos); camera.quaternion.copy(camQ(cam)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    sky.position.copy(camera.position); clouds.position.copy(camera.position);
    hands.pose(S);
    drawCluster(cl, S);
    // where the truck's brake lights land on screen (frame.js adds a glow there)
    S.glows = [];
    if (S.brakeOn) for (const l of W.truck.lights) { const p = new THREE.Vector3(); l.getWorldPosition(p); p.y += 0.07; p.project(camera); if (p.z < 1) S.glows.push({ x: (p.x + 1) * 540, y: (1 - p.y) * 960, r: 2600 / Math.max(6, S.gap + 2.8) }); }
    W.cabin.tex.needsUpdate = true;
  }
  return { scene, camera, apply, W, hands };
}

// the instrument screen: a round speed dial on the left, the big number, a few lamps (no brand, no words but km/h)
function drawCluster(c, S) {
  const w = 512, h = 220, kmh = Math.round(S.v * 3.6);
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d1118'); g.addColorStop(1, '#151b26');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // dial
  const cx = 120, cy = 120, R = 90, a0 = Math.PI * 0.8, a1 = Math.PI * 2.2;
  c.lineCap = 'round';
  c.strokeStyle = '#2b3446'; c.lineWidth = 12; c.beginPath(); c.arc(cx, cy, R, a0, a1); c.stroke();
  const frac = Math.min(1, kmh / 200);
  c.strokeStyle = '#4fc3ff'; c.beginPath(); c.arc(cx, cy, R, a0, a0 + (a1 - a0) * frac); c.stroke();
  c.strokeStyle = '#8aa0b8'; c.lineWidth = 3;
  for (let i = 0; i <= 10; i++) { const a = a0 + (a1 - a0) * i / 10; c.beginPath(); c.moveTo(cx + Math.cos(a) * (R - 22), cy + Math.sin(a) * (R - 22)); c.lineTo(cx + Math.cos(a) * (R - 12), cy + Math.sin(a) * (R - 12)); c.stroke(); }
  const an = a0 + (a1 - a0) * frac;
  c.strokeStyle = '#ff6a3d'; c.lineWidth = 6; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(an) * (R - 16), cy + Math.sin(an) * (R - 16)); c.stroke();
  c.fillStyle = '#ff6a3d'; c.beginPath(); c.arc(cx, cy, 9, 0, Math.PI * 2); c.fill();
  // the number
  c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  c.font = '800 112px Inter'; c.fillText(String(kmh), 352, 132);
  c.fillStyle = '#9fb3c8'; c.font = '700 34px Inter'; c.fillText('km/h', 352, 180);
  // lamps: a seatbelt light, a brake warning that lights when you brake hard
  c.fillStyle = S.brake > 0.3 ? '#ff3b2f' : '#3a1d1d'; c.beginPath(); c.arc(470, 40, 13, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#26364a'; c.fillRect(250, 196, 210, 8); c.fillStyle = '#4fc3ff'; c.fillRect(250, 196, 150, 8);   // fuel
}
