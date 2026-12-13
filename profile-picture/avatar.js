// The account's profile picture: a blocky little engineer in the same pixel-art look as the videos.
// It reuses the red team video's shading and outline code, draws one tiny picture and blows it up.
import * as THREE from 'three';
import { PAL, partMaterial } from '../red-team-explainer/src/materials.js';
import { createPixelPass } from '../red-team-explainer/src/pixelpass.js';
import { LOW_W, LOW_H } from '../red-team-explainer/src/timeline.js';

THREE.ColorManagement.enabled = false;

const GRID = 135;                 // the picture is 135 x 135 big pixels, blown up 8x to 1080 x 1080
const C = {
  back: 0x2b56c8, gear: 0x4f7cf0, hat: 0xffc21a, hatDark: 0xe09a00, skin: PAL.skin, eye: 0x1a1420,
  vest: 0xff6a1f, stripe: 0xf4f1e6, shirt: 0x2a3140, lamp: 0xfff2b0,
};

const FLAT = 0.02;               // a tiny "glow" value: the part is drawn in one flat colour, with no shading dots
const box = (w, h, d, color, opts) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), partMaterial(color, opts));
function put(parent, mesh, x, y, z) { mesh.position.set(x, y, z); parent.add(mesh); return mesh; }

const scene = new THREE.Scene();
const shell = new THREE.Group(); scene.add(shell);

// background and a big gear behind the head
put(scene, box(60, 60, 0.2, C.back, { emissive: FLAT }), 0, 0, -6);
const gear = new THREE.Group();
const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.2, 40), partMaterial(C.gear, { emissive: FLAT }));
disc.rotation.x = Math.PI / 2; gear.add(disc);
for (let i = 0; i < 10; i++) {
  const tooth = box(0.36, 0.34, 0.2, C.gear, { id: disc.material.uniforms.uId.value, emissive: FLAT });
  const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
  tooth.position.set(Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0); tooth.rotation.z = a + Math.PI / 2;
  gear.add(tooth);
}
gear.position.set(0, 0.36, -3);
scene.add(gear);

// the engineer: head and shoulders
const me = new THREE.Group();
put(me, box(1.0, 0.86, 0.9, C.skin), 0, 0, 0);                                  // head
for (const sx of [-1, 1]) {
  put(me, box(0.16, 0.28, 0.06, C.eye, { emissive: FLAT }), sx * 0.23, 0.0, 0.46);          // eyes
  put(me, box(0.06, 0.08, 0.02, 0xffffff, { emissive: FLAT }), sx * 0.23 - 0.04, 0.08, 0.5); // a little shine in each eye
  put(me, box(0.06, 0.06, 0.06, C.eye, { emissive: FLAT }), sx * 0.2, -0.235, 0.46);        // corners of the smile
}
put(me, box(0.34, 0.06, 0.06, C.eye, { emissive: FLAT }), 0, -0.29, 0.46);          // smile
put(me, box(1.14, 0.4, 1.04, C.hat), 0, 0.56, 0);                               // hard hat
put(me, box(0.9, 0.16, 0.84, C.hat), 0, 0.82, 0);
put(me, box(0.2, 0.1, 0.9, C.hatDark), 0, 0.94, 0);                             // ridge along the top
put(me, box(1.28, 0.09, 1.34, C.hatDark), 0, 0.38, 0.12);                       // brim
put(me, box(0.3, 0.2, 0.08, C.lamp, { emissive: 0.9 }), 0, 0.6, 0.54);          // head lamp
put(me, box(0.4, 0.2, 0.4, C.skin), 0, -0.5, 0);                                // neck
put(me, box(1.5, 2.4, 0.74, C.shirt), 0, -1.77, 0);                             // shoulders
put(me, box(1.14, 2.42, 0.8, C.vest), 0, -1.78, 0);                             // hi-vis vest
for (const sx of [-1, 1]) put(me, box(0.14, 2.44, 0.82, C.stripe), sx * 0.32, -1.78, 0.005);
me.rotation.y = -0.42;
me.position.set(0, -0.12, 0);
scene.add(me);

const camera = new THREE.PerspectiveCamera(20, LOW_W / LOW_H, 0.4, 600);
camera.position.set(0, 3.4, 27.5); camera.lookAt(0, 0.05, 0);

const low = document.createElement('canvas');
low.width = LOW_W; low.height = LOW_H;
const renderer = new THREE.WebGLRenderer({ canvas: low, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false, alpha: false });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setPixelRatio(1); renderer.setSize(LOW_W, LOW_H, false); renderer.autoClear = false;
const pixel = createPixelPass(renderer);

const out = document.getElementById('out');
const ctx = out.getContext('2d');
window.renderPicture = () => {
  pixel.render(scene, camera, shell, 0, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(low, (LOW_W - GRID) / 2, (LOW_H - GRID) / 2, GRID, GRID, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
};
window.renderPicture();
window.ready = true;
