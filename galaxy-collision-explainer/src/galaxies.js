// The two galaxies as things in the 3D scene. Each is two sets of points on the galaxy layer:
// sharp single pixels (the stars) and big soft dots at low strength (the smooth glow of the disc).
//   set({ mode: 'calm', A: {pos, rot, scale}, B: {...} })   each galaxy flat and whole, placed anywhere
//   set({ mode: 'crash', t, pos, rot, scale })               both galaxies from the crash simulation at time t
import * as THREE from 'three';
import { galaxyMaterial } from './materials.js';
import { GAL_LAYER } from './pixelpass.js';
import { buildCrash } from './galaxy.js';
import { DEG } from './geo.js';

export function buildGalaxies() {
  const crash = buildCrash();
  const sim = new Float32Array(crash.n * 3);
  const parts = [[0, crash.nA, crash.localA], [crash.nA, crash.nB, crash.localB]].map(([off, n, local]) => {
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3); pos.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', pos);
    geo.setAttribute('aCol', new THREE.BufferAttribute(crash.col.slice(off * 3, (off + n) * 3), 3));
    geo.setAttribute('aKind', new THREE.BufferAttribute(Float32Array.from(crash.kind.slice(off, off + n)), 1));
    const group = new THREE.Group();
    const sharp = new THREE.Points(geo, galaxyMaterial({ gain: 1, dust: 1 }));
    const haze = new THREE.Points(geo, galaxyMaterial({ haze: true, size: 6, gain: 0.05, dust: 0.05 }));
    for (const p of [sharp, haze]) { p.layers.set(GAL_LAYER); p.frustumCulled = false; group.add(p); }
    group.rotation.order = 'YXZ';
    return { off, n, local, pos, group, sharp, haze, shown: null };
  });
  const group = new THREE.Group();
  parts.forEach((p) => group.add(p.group));

  const place = (g, o) => {
    const p = o.pos ?? [0, 0, 0], r = o.rot ?? [0, 0, 0];
    g.position.set(p[0], p[1], p[2]); g.rotation.set(r[0] * DEG, r[1] * DEG, r[2] * DEG); g.scale.setScalar(o.scale ?? 1);
  };
  const look = (p, o) => {
    // point size of the soft glow, and the strength of each set (from the shot, so far and near both read well)
    p.haze.material.uniforms.uSize.value = o.haze ?? 6;
    p.haze.material.uniforms.uGain.value = o.hazeGain ?? 0.05;
    p.haze.material.uniforms.uDust.value = (o.hazeGain ?? 0.05) * (o.dustRatio ?? 1);
    p.sharp.material.uniforms.uGain.value = o.gain ?? 1;
    p.sharp.material.uniforms.uDust.value = (o.gain ?? 1) * (o.dustRatio ?? 1);
    p.sharp.material.uniforms.uAge.value = p.haze.material.uniforms.uAge.value = o.age ?? 0;
  };

  function set(s) {
    if (!s) { group.visible = false; return; }
    group.visible = true;
    if (s.mode === 'calm') {
      parts.forEach((p, i) => {
        const o = i === 0 ? s.A : s.B;
        p.group.visible = !!o;
        if (!o) return;
        if (p.shown !== 'calm') { p.pos.array.set(p.local); p.pos.needsUpdate = true; p.shown = 'calm'; }
        place(p.group, o); look(p, { ...s, ...o });
      });
    } else {
      crash.at(s.t, sim);
      parts.forEach((p, i) => {
        p.group.visible = i === 0 ? s.A !== false : s.B !== false;
        p.pos.array.set(sim.subarray(p.off * 3, (p.off + p.n) * 3)); p.pos.needsUpdate = true; p.shown = 'crash';
        place(p.group, s); look(p, s);
      });
    }
  }
  /** a point in simulation space -> world space (both galaxies share one placement in crash mode) */
  const v = new THREE.Vector3();
  const toWorld = (p) => { v.set(p[0], p[1], p[2]).applyMatrix4(parts[0].group.matrixWorld); return [v.x, v.y, v.z]; };
  return { group, set, crash, toWorld };
}
