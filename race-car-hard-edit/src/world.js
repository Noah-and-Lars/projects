// The place: a dusk sky, cloud layers and a desert test range far below.
// The jet stays at the middle of the world and the world slides past it ("scroll"),
// so the camera never has to chase anything.
import * as THREE from 'three';
import { G, skyMaterial, groundMaterial, cloudMaterial } from './materials.js';
import { merge, tf, hash } from './geo.js';

export const GROUND_Y = -1500, DECK_Y = -760;
const wrap = (v, size) => ((((v + size / 2) % size) + size) % size) - size / 2;

function lump(seed) {
  const parts = [];
  const n = 4 + Math.floor(hash(seed, 1) * 3);
  for (let i = 0; i < n; i++) {
    const r = 0.45 + hash(seed, i + 2) * 0.55;
    parts.push(tf(new THREE.IcosahedronGeometry(r, 2), { x: (hash(seed, i + 9) - 0.5) * 2.2, y: (hash(seed, i + 17) - 0.5) * 0.3 + r * 0.25, z: (hash(seed, i + 23) - 0.5) * 1.2 }));
  }
  const g = merge(parts); g.scale(1, 0.55, 1); return g;
}

export function buildWorld() {
  const group = new THREE.Group();
  const skyMat = skyMaterial();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 24, 16), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -10; group.add(sky);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000).rotateX(-Math.PI / 2), groundMaterial());
  ground.position.y = GROUND_Y; group.add(ground);

  const cmat = cloudMaterial();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  // near clouds: big lumps at the jet's own height that rush past
  const NEAR = { n: 9, x: 4200, y: 1600, z: 2600 };
  const near = new THREE.InstancedMesh(lump(3), cmat, NEAR.n); near.frustumCulled = false; group.add(near);
  const nearSeed = [];
  for (let i = 0; i < NEAR.n; i++) {
    const side = i % 2 ? 1 : -1;
    nearSeed.push({ x: (hash(i, 31) - 0.5) * NEAR.x, y: (hash(i, 32) - 0.5) * NEAR.y, z: side * (300 + hash(i, 33) * (NEAR.z / 2 - 300)), s: 45 + hash(i, 34) * 70, r: hash(i, 35) * 6.28 });
  }
  // the deck: a broken layer of cloud far below
  const DECK = { n: 64, size: 11000 };
  const deck = new THREE.InstancedMesh(lump(7), cmat, DECK.n); deck.frustumCulled = false; group.add(deck);
  const deckSeed = [];
  for (let i = 0; i < DECK.n; i++) deckSeed.push({ x: (hash(i, 41) - 0.5) * DECK.size, z: (hash(i, 42) - 0.5) * DECK.size, y: DECK_Y + (hash(i, 43) - 0.5) * 120, s: 130 + hash(i, 44) * 260, r: hash(i, 45) * 6.28 });

  const Y = new THREE.Vector3(0, 1, 0);
  /** scroll: THREE.Vector3, how far the world has slid (metres). showNear: hide the near clouds for studio-like shots. */
  function update(camera, scroll, { showNear = true, deckDrop = 0 } = {}) {
    G.uScroll.value.copy(scroll);
    sky.position.copy(camera.position);
    ground.position.set(camera.position.x, GROUND_Y - scroll.y, camera.position.z);
    near.visible = showNear;
    nearSeed.forEach((c, i) => {
      p.set(wrap(c.x - scroll.x, NEAR.x), wrap(c.y - scroll.y, NEAR.y), c.z);
      q.setFromAxisAngle(Y, c.r); s.setScalar(c.s);
      near.setMatrixAt(i, m4.compose(p, q, s));
    });
    near.instanceMatrix.needsUpdate = true;
    deckSeed.forEach((c, i) => {
      p.set(wrap(c.x - scroll.x, DECK.size), c.y - scroll.y - deckDrop, wrap(c.z - scroll.z, DECK.size));
      q.setFromAxisAngle(Y, c.r); s.set(c.s, c.s * 0.5, c.s);
      deck.setMatrixAt(i, m4.compose(p, q, s));
    });
    deck.instanceMatrix.needsUpdate = true;
  }
  return { group, update, sunDir: skyMat.uniforms.uSunDir.value };
}
