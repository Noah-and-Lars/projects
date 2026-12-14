// Deep space (taken from the Voyager video): a nearly black sky with the faint Milky Way, 12,000 real
// stars (points that stay put when the camera turns) and the Sun as a bright point when wanted.
// Added here: a whole spiral galaxy made of points (the hook) and a glowing star seen up close.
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

/** A star seen up close: a glowing ball with two layers of dithered halo. Radius 1; scale it in the scene. */
export function buildStar(core = 0xffc890, inner = 0xff9a5a, outer = 0x7a2c1c, deep = 0x2a0d0c) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), partMaterial(core, { emissive: 1, id: 0 })));
  const h1 = new THREE.Mesh(new THREE.SphereGeometry(1.9, 18, 14), haloMaterial(inner, outer)), h2 = new THREE.Mesh(new THREE.SphereGeometry(3.4, 18, 14), haloMaterial(outer, deep));
  h1.material.uniforms.uFade.value = 0.7; h2.material.uniforms.uFade.value = 0.55;
  h1.renderOrder = -2; h2.renderOrder = -3;                 // glows first, the bright ball on top
  g.add(h1, h2);
  return { group: g };
}

/**
 * A spiral galaxy made of points: a warm yellow-white bulge, two arms of pale blue-white stars with
 * darker gaps, a few pink star-forming knots kept faint. Lies in its own x-z plane, radius 1000.
 */
export function buildGalaxy() {
  const r = rng(21), N = 34000;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    let x, y, z, c, b, s = 1;
    const k = r();
    if (k > 0.78) {
      // a thin, faint disc of stars between the arms
      const rad = 80 + Math.pow(r(), 0.7) * 900, a = r() * TAU;
      x = Math.cos(a) * rad; z = Math.sin(a) * rad; y = (r() - 0.5) * 24;
      c = r() < 0.5 ? [0.80, 0.86, 1.0] : [1.0, 0.92, 0.80]; b = 0.18 + 0.25 * r() * (1 - rad / 1100);
    } else if (k < 0.2) {
      // the bulge: a fat, warm, bright middle
      const rad = Math.pow(r(), 1.8) * 230, a = r() * TAU;
      x = Math.cos(a) * rad; z = Math.sin(a) * rad * 0.9; y = (r() - 0.5) * 140 * (1 - rad / 260);
      c = [1.0, 0.90, 0.70]; b = 0.55 + 0.45 * (1 - rad / 230);
      if (rad < 60) s = 2;
    } else {
      // two arms winding out (a logarithmic spiral), stars scattered round each arm
      const arm = k < 0.49 ? 0 : 1, u = Math.pow(r(), 0.9);
      const rad = 140 + u * 860, a = arm * Math.PI + Math.log(rad / 140) * 2.4;
      const spread = 26 + rad * 0.11, off = (r() + r() + r() - 1.5) * spread;
      x = Math.cos(a) * rad - Math.sin(a) * off; z = Math.sin(a) * rad + Math.cos(a) * off; y = (r() - 0.5) * 30;
      const knot = r() < 0.015;
      c = knot ? [1.0, 0.62, 0.72] : r() < 0.6 ? [0.78, 0.86, 1.0] : [1.0, 0.95, 0.86];
      b = (0.25 + 0.6 * Math.pow(r(), 2)) * (1.1 - u * 0.5) * (knot ? 0.9 : 1);
      if (r() < 0.02) s = 2;
    }
    pos.set([x, y, z], i * 3); col.set([c[0] * b, c[1] * b, c[2] * b], i * 3); size[i] = s;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const mat = starMaterial();
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = -8;
  const group = new THREE.Group(); group.add(pts);
  return { group, mat };
}
