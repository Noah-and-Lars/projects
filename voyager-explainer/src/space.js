// Deep space: a nearly black sky with the faint Milky Way, a few thousand real stars (points that
// stay put when the camera turns), the Sun as seen from very far away (just the brightest star),
// and the far-off red dwarf the probe will drift past in about 40,000 years.
import * as THREE from 'three';
import { spaceMaterial, starMaterial, haloMaterial, partMaterial } from './materials.js';
import { rng, TAU } from './geo.js';

const R = 20000;

export function buildSpace() {
  const group = new THREE.Group();
  const bgMat = spaceMaterial();
  const bg = new THREE.Mesh(new THREE.SphereGeometry(R * 1.2, 24, 16), bgMat);
  bg.frustumCulled = false; bg.renderOrder = -10; group.add(bg);

  // ---- the stars: most are faint single pixels; one in 25 is a bright 2x2; one in 200 a small plus ----
  const r = rng(77), N = 12000;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
  const axis = new THREE.Vector3(0.35, 0.8, -0.48).normalize();
  const tint = [[1, 1, 1], [0.80, 0.88, 1.0], [0.70, 0.80, 1.0], [1.0, 0.94, 0.80], [1.0, 0.82, 0.62], [1.0, 0.70, 0.55]];
  const v = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    // half the stars crowd towards the Milky Way, the rest are spread evenly
    for (;;) {
      const z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z);
      v.set(Math.cos(a) * s, z, Math.sin(a) * s);
      const h = Math.abs(v.dot(axis));
      if (i % 2 === 0 || r() > h * 2.2) break;
    }
    pos.set([v.x * R, v.y * R, v.z * R], i * 3);
    const m = r();
    const t = tint[Math.floor(Math.pow(r(), 1.6) * tint.length)];
    let b, s;
    if (m < 0.003) { b = 1.0; s = 3; } else if (m < 0.022) { b = 0.85 + r() * 0.15; s = 2; } else { b = 0.30 + Math.pow(r(), 1.8) * 0.6; s = 1; }
    col.set([t[0] * b, t[1] * b, t[2] * b], i * 3);
    size[i] = s;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const starMat = starMaterial();
  const stars = new THREE.Points(geo, starMat); stars.frustumCulled = false; stars.renderOrder = -9; group.add(stars);

  // ---- the Sun, seen from 26 billion km: still by far the brightest star, but only a point ----
  const sun = new THREE.Group(); group.add(sun);
  sun.add(new THREE.Mesh(new THREE.SphereGeometry(28, 10, 8), partMaterial(0xfffbe8, { emissive: 1, id: 0 })));
  const sunHalo = new THREE.Mesh(new THREE.SphereGeometry(90, 12, 10), haloMaterial(0xfff4d0, 0x8a7a5a)); sun.add(sunHalo);

  /** follow the camera so the sky is always "infinitely" far away */
  function update(camera, o = {}) {
    group.position.copy(camera.position);
    starMat.uniforms.uFade.value = o.starFade ?? 1;
    bgMat.uniforms.uBand.value = o.band ?? 1;
    sun.visible = !!o.sunDir;
    if (o.sunDir) { v.set(...o.sunDir).normalize().multiplyScalar(R * 0.9); sun.position.copy(v); }
  }
  return { group, update };
}

/**
 * The red dwarf star Gliese 445 (smaller and cooler than the Sun). The probe will pass about
 * 1.6 light-years from it in roughly 40,000 years. Radius 1 here; scale it in the scene.
 */
export function buildRedDwarf() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), partMaterial(0xffc890, { emissive: 1, id: 0 })));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(2.1, 18, 14), haloMaterial(0xff9a5a, 0x7a2c1c)));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(3.6, 18, 14), haloMaterial(0x7a2c1c, 0x2a0d0c)));
  return { group: g };
}
