// Asset Ripper cockpit — 3D model pane (glb / gltf) with three.js bundled in ./vendor (no CDN: strict CSP).
import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";
import { OrbitControls } from "./vendor/OrbitControls.js";

let R = null, scene, cam, ctl, root = null, box = null, wireOn = false, host = null, raf = 0, idle = 0;

function ensure(container) {
  host = container;
  if (R) { if (R.domElement.parentNode !== container) container.appendChild(R.domElement); return; }
  R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  R.setPixelRatio(window.devicePixelRatio || 1);
  R.domElement.style.cssText = "display:block;width:100%;height:100%";
  container.appendChild(R.domElement);
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x07090a);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x202830, 2.2));
  const d = new THREE.DirectionalLight(0xffffff, 2); d.position.set(3, 5, 4); scene.add(d);
  const grid = new THREE.GridHelper(10, 20, 0x2a3540, 0x161c21); grid.name = "__grid"; scene.add(grid);
  cam = new THREE.PerspectiveCamera(45, 1, 0.01, 1000); cam.position.set(3, 2, 4);
  ctl = new OrbitControls(cam, R.domElement); ctl.enableDamping = true;
  ctl.addEventListener("change", kick);
  loop();
}
function loop() {
  raf = requestAnimationFrame(loop);
  if (!host || !host.offsetParent) return;
  const w = host.clientWidth, h = host.clientHeight;
  const c = R.domElement;
  if (c.width !== Math.floor(w * R.getPixelRatio()) || c.height !== Math.floor(h * R.getPixelRatio())) { R.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); idle = 0; }
  if (idle++ > 90) return; // nothing moving: stop drawing until something changes
  ctl.update();
  R.render(scene, cam);
}
function kick() { idle = 0; }

const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };

async function parse(bytes, path, resolve) {
  const loader = new GLTFLoader();
  let data;
  const isGlb = bytes[0] === 0x67 && bytes[1] === 0x6c && bytes[2] === 0x54 && bytes[3] === 0x46;
  if (isGlb) data = bytes.slice().buffer;
  else {
    const j = JSON.parse(new TextDecoder().decode(bytes));
    for (const list of [j.buffers || [], j.images || []]) for (const x of list) {
      if (!x.uri || /^data:/.test(x.uri)) continue;
      const u = await resolve(x.uri).catch(() => null);
      if (u) x.uri = "data:" + (x.mimeType || "application/octet-stream") + ";base64," + b64(u);
    }
    data = JSON.stringify(j);
  }
  return new Promise((res, rej) => loader.parse(data, "", res, (e) => rej(e instanceof Error ? e : new Error(String(e && e.message || e)))));
}

function stats(obj) {
  const mats = new Set(), tex = new Set(); let meshes = 0, tris = 0, verts = 0;
  obj.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    const g = o.geometry, pos = g.attributes.position;
    if (pos) verts += pos.count;
    tris += g.index ? g.index.count / 3 : pos ? pos.count / 3 : 0;
    for (const m of [].concat(o.material || [])) { mats.add(m); for (const k in m) if (m[k] && m[k].isTexture) tex.add(m[k]); }
  });
  return { meshes, materials: mats.size, textures: tex.size, tris: Math.round(tris), verts };
}

function frame() {
  if (!root) return;
  box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const r = Math.max(size.x, size.y, size.z) || 1;
  ctl.target.copy(center);
  cam.position.copy(center).add(new THREE.Vector3(r * 1.2, r * 0.8, r * 1.6));
  cam.near = r / 200; cam.far = r * 200; cam.updateProjectionMatrix();
  const grid = scene.getObjectByName("__grid"); grid.position.y = box.min.y; grid.scale.setScalar(r / 4);
  kick();
}

function setWire(on) {
  wireOn = !!on;
  if (root) root.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material || [])) m.wireframe = wireOn; });
  kick();
}

async function show(container, bytes, path, resolve) {
  ensure(container);
  const gltf = await parse(bytes, path, resolve);
  if (root) { scene.remove(root); root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  root = gltf.scene || gltf.scenes[0];
  scene.add(root);
  setWire(wireOn);
  frame();
  return stats(root);
}

window.MDL = { show, wire: setWire, reset: frame, kick, get wireframe() { return wireOn; } };
