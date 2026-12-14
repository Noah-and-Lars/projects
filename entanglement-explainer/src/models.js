// The models: the two photons (particles of light, with their trails, their polarisation arrows and the
// dotted "linked" line), the burst they are born in, the measuring device, Earth and the far-off world.
// Sizes: a photon's core has radius 1. Planets have radius 1 and are scaled by the scene.
import * as THREE from 'three';
import { PAL, partMaterial, haloMaterial, texMaterial, planetMaterial } from './materials.js';
import { bx, merge } from './geo.js';

// ---------------------------------------------------------------- particles
/** A glowing particle: a bright core and two layers of dithered glow. kind 'cool' or 'warm'. */
export function buildParticle(kind) {
  const c = kind === 'cool' ? [PAL.coolCore, PAL.cool, PAL.coolDeep] : [PAL.warmCore, PAL.warm, PAL.warmDeep];
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), partMaterial(c[0], { emissive: 1, id: 0 })));
  const h1 = haloMaterial(c[1], c[2]), h2 = haloMaterial(c[2], 0x0a0c18);
  h1.uniforms.uFade.value = 0.62; h2.uniforms.uFade.value = 0.5;
  const m1 = new THREE.Mesh(new THREE.SphereGeometry(1.7, 18, 14), h1), m2 = new THREE.Mesh(new THREE.SphereGeometry(2.8, 18, 14), h2);
  m1.renderOrder = -2; m2.renderOrder = -3;                 // glows first, so the bright core is drawn on top of them
  group.add(m1, m2);
  // the trail: little glowing blocks left behind, getting smaller and dimmer
  const N = 28;
  const trail = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), partMaterial(c[1], { emissive: 0.9, id: 0 }), N);
  trail.frustumCulled = false;
  const tail = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), partMaterial(c[2], { emissive: 0.6, id: 0 }), N);
  tail.frustumCulled = false;
  // the polarisation arrow: which way this photon's light wave vibrates, a double-headed arrow through it.
  // Before it is measured it has no set direction: drawn faint and slowly turning.
  const arrowGeo = (() => {
    const L = 3.5, head = new THREE.ConeGeometry(0.72, 1.0, 4).rotateY(Math.PI / 4);
    return merge([bx(0.46, 2 * L - 1.4, 0.46), head.clone().translate(0, L - 0.5, 0), head.clone().rotateZ(Math.PI).translate(0, -L + 0.5, 0)]);
  })();
  const arrowCol = kind === 'cool' ? 0xd8f0ff : 0xffe6c0;
  const pol = new THREE.Group(); group.add(pol);
  const arrow = new THREE.Mesh(arrowGeo, partMaterial(arrowCol, { emissive: 0.35 }));
  pol.add(arrow);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    group, trail, tail,
    /** angle in degrees (0 = vertical, 90 = horizontal), blur 0..1 (1 = not measured yet: a turning blur), show */
    /** along: 'x' when the photon is flying along x (in the measuring device), so its arrow turns round that line */
    setPol({ show = true, angle = 0, blur = 0, along = 'z' } = {}) {
      pol.visible = show;
      pol.rotation.y = along === 'x' ? Math.PI / 2 : 0;
      arrow.rotation.z = angle * Math.PI / 180;
      arrow.material.uniforms.uAlpha.value = blur > 0.5 ? 0.4 : 1;      // not measured yet: faint (and, in the video, slowly turning)
    },
    /** pts: past positions, newest first (world). size: the core's radius */
    setTrail(pts, size = 1) {
      const n = Math.min(N, pts.length);
      for (let i = 0; i < n; i++) {
        const k = 1 - i / N;
        p.set(...pts[i]); s.setScalar(size * 0.75 * k); trail.setMatrixAt(i, m4.compose(p, q, s));
        s.setScalar(size * 1.25 * k * k); tail.setMatrixAt(i, m4.compose(p, q, s));
      }
      trail.count = tail.count = n;
      trail.instanceMatrix.needsUpdate = tail.instanceMatrix.needsUpdate = true;
    },
  };
}

/** The dotted line that says "these two are linked". It stays still: nothing travels along it. */
export function buildLink() {
  const N = 160;
  const mat = partMaterial(PAL.link, { emissive: 0.5, id: 0 });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, N);
  mesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const A = new THREE.Vector3(), B = new THREE.Vector3();
  return {
    mesh,
    /** trim: leave this much empty at each end (so the dots stop at a photon's glow) */
    set(a, b, { gap = 3, size = 0.35, pulse = 1, trim = 0 } = {}) {
      A.set(...a); B.set(...b);
      if (trim) { const d = B.clone().sub(A).normalize().multiplyScalar(trim); A.add(d); B.sub(d); }
      const len = A.distanceTo(B), n = Math.min(N, Math.max(2, Math.floor(len / gap)));
      for (let i = 0; i < n; i++) { p.copy(A).lerp(B, (i + 0.5) / n); s.setScalar(size); mesh.setMatrixAt(i, m4.compose(p, q, s)); }
      mesh.count = n; mesh.instanceMatrix.needsUpdate = true;
      mat.uniforms.uColor.value.set(PAL.link).multiplyScalar(0.55 + 0.45 * pulse);
    },
  };
}

/** The flash the pair is born in: a white core and a glow that swells and thins out. */
export function buildBurst() {
  const group = new THREE.Group();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), partMaterial(0xffffff, { emissive: 1, id: 0 }));
  const g1 = haloMaterial(0xfff6e8, 0xb8b0ff), g2 = haloMaterial(0x6a5ac8, 0x14122a);
  const h1 = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), g1), h2 = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), g2);
  h1.renderOrder = -2; h2.renderOrder = -3;
  group.add(core, h1, h2);
  return {
    group,
    /** age in seconds since the flash */
    set(age) {
      const u = Math.max(0, age);
      core.scale.setScalar(Math.max(0.001, 3.2 * Math.exp(-u / 0.22)));
      core.visible = u < 0.9;
      h1.scale.setScalar(2.5 + 5 * (1 - Math.exp(-u / 0.2))); g1.uniforms.uFade.value = Math.exp(-u / 0.22);
      h2.scale.setScalar(3.5 + 6 * (1 - Math.exp(-u / 0.3))); g2.uniforms.uFade.value = 0.5 * Math.exp(-u / 0.3);
      h1.visible = g1.uniforms.uFade.value > 0.08; h2.visible = g2.uniforms.uFade.value > 0.08;
    },
  };
}

// ---------------------------------------------------------------- the measuring device
// A polarising filter (the "picket fence" picture used in textbooks): a frame full of upright slats that
// faces the camera (+z). The photon comes from behind it, flying towards us. Light vibrating up and down
// (vertical) slips through the slots and comes out in front; light vibrating sideways (horizontal) is
// stopped behind the slats. A box on top has a lamp and a little screen with the result.
function screenCanvas() { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 48; return cv; }
export function buildDetector() {
  const group = new THREE.Group();
  const add = (geos, color, opts) => { const mesh = new THREE.Mesh(merge(geos), partMaterial(color, opts)); group.add(mesh); return mesh; };
  const R = 2.0, T = 0.36, D = 0.4;                     // half size of the opening, frame bar thickness, half depth
  add([bx(2 * R + 2 * T, T, 2 * D, 0, R + T / 2, 0), bx(2 * R + 2 * T, T, 2 * D, 0, -R - T / 2, 0),
    bx(T, 2 * R, 2 * D, -R - T / 2, 0, 0), bx(T, 2 * R, 2 * D, R + T / 2, 0, 0)], PAL.frame);
  const corners = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) corners.push(bx(T * 1.6, T * 1.6, 2 * D + 0.16, sx * (R + T / 2), sy * (R + T / 2), 0));
  add(corners, PAL.frameLight);
  // the slats: upright bars with clear gaps between them
  const slats = [];
  for (let i = 0; i < 8; i++) slats.push(bx(0.24, 2 * R, 0.16, -R + 0.25 + i * ((2 * R - 0.5) / 7), 0, 0));
  add(slats, PAL.slat);
  // a stand
  add([bx(0.6, 1.0, 0.6, 0, -R - T - 0.5, 0), bx(2.4, 0.24, 1.4, 0, -R - T - 1.1, 0)], PAL.frameDark);
  // the box on top: screen facing us, lamp on top
  add([bx(2.8, 1.0, 0.9, 0, R + T + 0.5, 0)], PAL.frameDark);
  const cv = screenCanvas(), g = cv.getContext('2d');
  const scr = texMaterial(cv, { emissive: 0.85, smooth: true });
  group.add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.74, 0.06).translate(0, R + T + 0.5, 0.47), scr));
  const lampOn = partMaterial(PAL.lamp, { emissive: 1, id: 0 }), lampNo = partMaterial(PAL.lampNo, { emissive: 1, id: 0 }), lampOff = partMaterial(0x2a3a30);
  const lamp = new THREE.Mesh(bx(0.5, 0.3, 0.5, 0.9, R + T + 1.15, 0), lampOff);
  group.add(lamp);
  let last;
  return {
    group,
    /** result: null (waiting), 'pass' (vertical: it got through) or 'block' (horizontal: stopped) */
    set({ result = null } = {}) {
      lamp.material = result === 'pass' ? lampOn : result === 'block' ? lampNo : lampOff;
      if (result === last) return;
      last = result;
      g.fillStyle = '#0c1418'; g.fillRect(0, 0, 128, 48);
      g.fillStyle = '#16242a'; for (let y = 0; y < 48; y += 4) g.fillRect(0, y, 128, 2);
      const col = result === 'pass' ? '#52e07a' : result === 'block' ? '#ff8a6a' : '#f4f1e6';
      g.fillStyle = col;
      if (!result) { g.font = '16px PressStart2P'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 64, 26); }
      else {
        // the photon's direction as a double arrow, then a tick (got through) or a cross (stopped)
        g.save(); g.translate(40, 24); if (result === 'block') g.rotate(Math.PI / 2);
        g.fillRect(-3, -12, 6, 24);
        g.beginPath(); g.moveTo(-9, -11); g.lineTo(9, -11); g.lineTo(0, -21); g.fill();
        g.beginPath(); g.moveTo(-9, 11); g.lineTo(9, 11); g.lineTo(0, 21); g.fill();
        g.restore();
        g.lineWidth = 7; g.strokeStyle = col; g.beginPath();
        if (result === 'pass') { g.moveTo(72, 24); g.lineTo(82, 34); g.lineTo(102, 12); } else { g.moveTo(74, 12); g.lineTo(98, 36); g.moveTo(98, 12); g.lineTo(74, 36); }
        g.stroke();
      }
      scr.userData.tex.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- planets
export function buildPlanet(kind) {
  const group = new THREE.Group();
  const mat = planetMaterial(kind);
  group.add(new THREE.Mesh(new THREE.SphereGeometry(1, 72, 54), mat));
  // a thin glow of air round the edge (Earth: pale blue; the far world: a faint rusty haze)
  const air = kind === 0 ? haloMaterial(0x9ad4ff, 0x2a5a9a) : haloMaterial(0x8a5a4a, 0x2a1410);
  air.side = THREE.BackSide;
  group.add(new THREE.Mesh(new THREE.SphereGeometry(1.035, 72, 54), air));
  return {
    group,
    set({ spin = 0, sun = [1, 0.2, 0.4], clouds = 1 } = {}) { mat.uniforms.uSpin.value = spin; mat.uniforms.uSun.value.set(...sun).normalize(); mat.uniforms.uClouds.value = clouds; },
  };
}
