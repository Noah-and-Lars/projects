// The sky: a nearly black sphere with the faint Milky Way band (a shader), and a few thousand real
// stars (points that stay put when the camera turns). It follows the camera, so it is always
// "infinitely" far away; the galaxies (galaxies.js) are drawn over it.
import * as THREE from 'three';
import { spaceMaterial, starMaterial } from './materials.js';
import { rng, TAU } from './geo.js';

const R = 20000;

export function buildSpace() {
  const group = new THREE.Group();
  const bgMat = spaceMaterial();
  const bg = new THREE.Mesh(new THREE.SphereGeometry(R * 1.2, 24, 16), bgMat);
  bg.frustumCulled = false; bg.renderOrder = -10; group.add(bg);

  // most stars are faint single pixels; one in 50 is a bright 2x2; one in 300 a small plus
  const r = rng(77), N = 12000;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
  const axis = new THREE.Vector3(0.35, 0.8, -0.48).normalize();
  const tint = [[1, 1, 1], [0.80, 0.88, 1.0], [0.70, 0.80, 1.0], [1.0, 0.94, 0.80], [1.0, 0.82, 0.62], [1.0, 0.70, 0.55]];
  const v = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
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
    if (m < 0.003) { b = 1.0; s = 3; } else if (m < 0.02) { b = 0.85 + r() * 0.15; s = 2; } else { b = 0.30 + Math.pow(r(), 1.8) * 0.6; s = 1; }
    col.set([t[0] * b, t[1] * b, t[2] * b], i * 3);
    size[i] = s;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const starMat = starMaterial();
  const stars = new THREE.Points(geo, starMat); stars.frustumCulled = false; stars.renderOrder = -9; group.add(stars);

  /** o: starFade (0..1), band (Milky Way band strength), bandAxis, glow + glowDir (a wash of light) */
  function update(camera, o = {}) {
    group.position.copy(camera.position);
    starMat.uniforms.uFade.value = o.starFade ?? 1;
    bgMat.uniforms.uBand.value = o.band ?? 1;
    bgMat.uniforms.uGlow.value = o.glow ?? 0;
    if (o.glowDir) bgMat.uniforms.uGlowDir.value.set(...o.glowDir);
    if (o.bandAxis) bgMat.uniforms.uBandAxis.value.set(...o.bandAxis);
  }
  return { group, update };
}
