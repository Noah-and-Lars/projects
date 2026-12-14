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
  // Before it is measured it has no set direction: drawn as a fast-turning, see-through blur (ghosts).
  const arrowGeo = (() => {
    const L = 3.5, head = new THREE.ConeGeometry(0.72, 1.0, 4).rotateY(Math.PI / 4);
    return merge([bx(0.46, 2 * L - 1.4, 0.46), head.clone().translate(0, L - 0.5, 0), head.clone().rotateZ(Math.PI).translate(0, -L + 0.5, 0)]);
  })();
  const arrowCol = kind === 'cool' ? 0xd8f0ff : 0xffe6c0;
  const pol = new THREE.Group(); group.add(pol);
  const arrow = new THREE.Mesh(arrowGeo, partMaterial(arrowCol, { emissive: 0.35 }));
  pol.add(arrow);
  const ghosts = [0.45, 0.3, 0.18].map((a) => { const m = new THREE.Mesh(arrowGeo, partMaterial(arrowCol, { emissive: 0.35, alpha: a })); pol.add(m); return m; });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    group, trail, tail,
    /** angle in degrees (0 = vertical, 90 = horizontal), blur 0..1 (1 = not measured yet: a turning blur), show */
    setPol({ show = true, angle = 0, blur = 0 } = {}) {
      pol.visible = show;
      arrow.rotation.z = angle * Math.PI / 180;
      arrow.material.uniforms.uAlpha.value = blur > 0.5 ? 0.55 : 1;
      ghosts.forEach((g, i) => { g.visible = blur > 0; g.rotation.z = (angle - (i + 1) * 26 * blur) * Math.PI / 180; });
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

/** The dotted line that says "these two are linked". Nothing travels along it: the dots just pulse together. */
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
      h1.scale.setScalar(2.5 + 7 * (1 - Math.exp(-u / 0.2))); g1.uniforms.uFade.value = Math.exp(-u / 0.28);
      h2.scale.setScalar(4 + 12 * (1 - Math.exp(-u / 0.3))); g2.uniforms.uFade.value = 0.8 * Math.exp(-u / 0.45);
      h1.visible = g1.uniforms.uFade.value > 0.08; h2.visible = g2.uniforms.uFade.value > 0.08;
    },
  };
}

// ---------------------------------------------------------------- the measuring device
// A chunky square frame holding a polarising splitter: a glass cube with a slanted coating inside that
// sends vertical light one way and horizontal light the other (real experiments use exactly this),
// a detector for each way, a box on top with a little screen.
function screenCanvas() { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 48; return cv; }
export function buildDetector() {
  const group = new THREE.Group();
  const add = (geos, color, opts) => { const mesh = new THREE.Mesh(merge(geos), partMaterial(color, opts)); group.add(mesh); return mesh; };
  const W = 2.0, D = 0.5, T = 0.36;                  // half width of the opening, half depth, bar thickness
  add([bx(2 * W + 2 * T, T, 2 * D, 0, W + T / 2, 0), bx(2 * W + 2 * T, T, 2 * D, 0, -W - T / 2, 0),
    bx(T, 2 * W, 2 * D, -W - T / 2, 0, 0), bx(T, 2 * W, 2 * D, W + T / 2, 0, 0)], PAL.frame);
  // corner blocks and bolts
  const corners = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) corners.push(bx(T * 1.7, T * 1.7, 2 * D + 0.2, sx * (W + T / 2), sy * (W + T / 2), 0));
  add(corners, PAL.frameLight);
  const bolts = [];
  for (const sx of [-1, 1]) for (const sy of [-0.45, 0.45]) bolts.push(bx(0.14, 0.14, 0.12, sx * (W + T / 2), sy * W, D + 0.06));
  add(bolts, PAL.plateGrey);
  // the splitter cube (see-through glass) with its slanted coating, on a small mount
  const glass = new THREE.Mesh(bx(2.2, 2.2, 2.2), partMaterial(PAL.glass, { alpha: 0.28 }));
  const coat = new THREE.Mesh(bx(3.0, 0.08, 2.1, 0, 0, 0, [0, 0, Math.PI / 4]), partMaterial(PAL.coating, { alpha: 0.55 }));
  group.add(glass, coat);
  add([bx(0.5, W - 1.1, 0.5, 0, -W + (W - 1.1) / 2, 0)], PAL.frameLight);
  // two detectors, one for each way out: above (vertical) and to the side (horizontal)
  add([bx(0.9, 0.5, 0.9, 0, W - 0.25, 0), bx(0.5, 0.9, 0.9, W - 0.25, 0, 0)], PAL.frameDark);
  const eyeOn = partMaterial(PAL.white, { emissive: 1, id: 0 }), eyeOff = partMaterial(0x1a2026);
  const eyeV = new THREE.Mesh(bx(0.5, 0.1, 0.5, 0, W - 0.55, 0), eyeOff), eyeH = new THREE.Mesh(bx(0.1, 0.5, 0.5, W - 0.55, 0, 0), eyeOff);
  group.add(eyeV, eyeH);
  // the box on top with its screen and lamp
  add([bx(2.6, 1.0, 0.9, 0, W + T + 0.5, 0)], PAL.frameDark);
  const cv = screenCanvas(), g = cv.getContext('2d');
  const scr = texMaterial(cv, { emissive: 0.85, smooth: true });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.72, 0.06).translate(0, W + T + 0.5, 0.47), scr);
  group.add(screen);
  const lampMat = partMaterial(PAL.lamp, { emissive: 1, id: 0 });
  const lamp = new THREE.Mesh(bx(0.34, 0.24, 0.34, 0.9, W + T + 1.12, 0), lampMat);
  const lampOff = new THREE.Mesh(bx(0.34, 0.24, 0.34, 0.9, W + T + 1.12, 0), partMaterial(0x2a3a30));
  group.add(lamp, lampOff);
  add([bx(0.5, 0.18, 0.5, -0.8, W + T + 1.09, 0)], PAL.frameLight);
  // feet: a short stand so it reads as a machine, not a picture frame
  add([bx(0.5, 0.9, 0.6, 0, -W - T - 0.45, 0), bx(2.6, 0.24, 1.2, 0, -W - T - 1.0, 0)], PAL.frameDark);
  let last = null;
  return {
    group,
    /** text on the little screen ('?' while waiting), the lamp on/off, colour of the text */
    /** result: null (waiting: '?'), 'V' (vertical) or 'H' (horizontal). The matching detector lights up. */
    set({ result = null, lamp: on = false, color = '#52e07a', blink = false } = {}) {
      lamp.visible = on; lampOff.visible = !on;
      eyeV.material = result === 'V' ? eyeOn : eyeOff; eyeH.material = result === 'H' ? eyeOn : eyeOff;
      const key = result + color + blink;
      if (key === last) return;
      last = key;
      g.fillStyle = '#0c1418'; g.fillRect(0, 0, 128, 48);
      g.fillStyle = '#16242a'; for (let y = 0; y < 48; y += 4) g.fillRect(0, y, 128, 2);
      if (blink) { scr.userData.tex.needsUpdate = true; return; }
      g.fillStyle = color;
      if (!result) { g.font = '16px PressStart2P'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 64, 26); }
      else {
        // a big double-headed arrow, the way the screen shows the result
        g.save(); g.translate(64, 24); if (result === 'H') g.rotate(Math.PI / 2);
        g.fillRect(-3, -12, 6, 24);
        g.beginPath(); g.moveTo(-9, -11); g.lineTo(9, -11); g.lineTo(0, -21); g.fill();
        g.beginPath(); g.moveTo(-9, 11); g.lineTo(9, 11); g.lineTo(0, 21); g.fill();
        g.restore();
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
