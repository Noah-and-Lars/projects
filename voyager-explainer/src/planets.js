// The two giant planets Voyager 1 flew past: Jupiter (March 1979) and Saturn (November 1980),
// plus a few of their moons. Every planet has radius 1 in its own space; the scene scales it.
// The planets are never tilted in their own space: the camera does the tilting, so the
// ring shadow maths in materials.js can work in plain world directions.
import * as THREE from 'three';
import { planetMaterial, ringMaterial, partMaterial } from './materials.js';

function moon(color, r) { return new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), partMaterial(color)); }

export function buildJupiter() {
  const group = new THREE.Group();
  const mat = planetMaterial(0);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), mat);
  ball.scale.set(1, 0.935, 1);           // Jupiter spins so fast it bulges at the equator
  group.add(ball);
  // Io (sulphur yellow) and Europa (pale ice), much further out in reality: placed for the picture
  const io = moon(0xd8c15a, 0.026); const europa = moon(0xcfc6b4, 0.022);
  group.add(io, europa);
  return {
    group, moons: { io, europa },
    set({ spin = 0, sun = [1, 0.1, 0.3], io: pi = null, europa: pe = null } = {}) {
      mat.uniforms.uSpin.value = spin; mat.uniforms.uSun.value.set(...sun).normalize();
      io.visible = !!pi; if (pi) io.position.set(...pi);
      europa.visible = !!pe; if (pe) europa.position.set(...pe);
    },
  };
}

export function buildSaturn() {
  const group = new THREE.Group();
  const mat = planetMaterial(1, { ring: 1 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), mat);
  ball.scale.set(1, 0.90, 1);            // the flattest planet
  group.add(ball);
  const rmat = ringMaterial(1);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.36, 160, 8), rmat);
  ring.rotation.x = -Math.PI / 2; group.add(ring);
  const titan = moon(0xd99a4a, 0.04);        // Titan: hazy orange, Voyager 1 flew close past it
  group.add(titan);
  return {
    group,
    set({ spin = 0, sun = [1, 0.25, 0.3], titan: pt = null } = {}) {
      mat.uniforms.uSpin.value = spin; mat.uniforms.uSun.value.set(...sun).normalize();
      rmat.uniforms.uSun.value.set(...sun).normalize();
      group.updateMatrixWorld(); rmat.uniforms.uCentre.value.setFromMatrixPosition(group.matrixWorld);
      rmat.uniforms.uR.value = group.scale.x;
      titan.visible = !!pt; if (pt) titan.position.set(...pt);
    },
  };
}
