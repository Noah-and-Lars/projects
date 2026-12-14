// The models: the two particles (with their trails and the dotted "linked" line), the burst they
// are born in, the two coins (the analogy), the measuring device, Earth and the far-off world.
// Sizes: a coin has radius 1. Planets have radius 1 and are scaled by the scene.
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
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    group, trail, tail,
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
    /** trim: leave this much empty at each end (so the dots stop at a coin's rim) */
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

// ---------------------------------------------------------------- coins
function face(letter, metal, dark) {
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  g.fillStyle = hex(metal); g.fillRect(0, 0, S, S);
  // a raised rim and a ring of little dots, as on a real coin
  g.fillStyle = hex(dark);
  for (let a = 0; a < 360; a += 2) { const r = a * Math.PI / 180; g.fillRect(64 + Math.cos(r) * 56 - 3, 64 + Math.sin(r) * 56 - 3, 6, 6); }
  g.fillStyle = hex(metal);
  for (let a = 0; a < 360; a += 1) { const r = a * Math.PI / 180; g.fillRect(64 + Math.cos(r) * 51 - 2, 64 + Math.sin(r) * 51 - 2, 4, 4); }
  for (let a = 0; a < 360; a += 15) { const r = a * Math.PI / 180; g.fillStyle = hex(dark); g.fillRect(64 + Math.cos(r) * 45 - 3, 64 + Math.sin(r) * 45 - 3, 6, 6); }
  // a big blocky letter: H for heads, T for tails
  g.fillStyle = hex(dark);
  if (letter === 'H') { g.fillRect(38, 34, 14, 60); g.fillRect(76, 34, 14, 60); g.fillRect(38, 57, 52, 13); }
  else { g.fillRect(34, 34, 60, 14); g.fillRect(57, 34, 14, 60); }
  return cv;
}

/** A big coin standing on its edge. Heads looks along +z, tails along -z. metal 'silver' or 'gold'. */
export function buildCoin(metal) {
  const m = metal === 'gold' ? [PAL.gold, PAL.goldDark] : [PAL.silver, PAL.silverDark];
  const group = new THREE.Group();
  const geo = new THREE.CylinderGeometry(1, 1, 0.16, 40);
  // the caps' texture coordinates: flip so the letters read the right way round from outside
  const uv = geo.attributes.uv, pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) if (Math.abs(pos.getY(i)) > 0.079) uv.setXY(i, (pos.getY(i) > 0 ? 1 : -1) * pos.getX(i) * 0.5 + 0.5, -pos.getZ(i) * 0.5 + 0.5);
  const side = partMaterial(m[1]);
  const heads = texMaterial(face('H', m[0], m[1]), { smooth: true }), tails = texMaterial(face('T', m[0], m[1]), { smooth: true });
  const coin = new THREE.Mesh(geo, [side, heads, tails]);
  coin.rotation.x = Math.PI / 2;
  const spinner = new THREE.Group(); spinner.add(coin); group.add(spinner);
  // CylinderGeometry: group 1 is the top cap (+y), group 2 the bottom cap (-y). Rotated by +90 deg about x,
  // +y goes to +z. So heads faces +z.
  return { group, spinner };
}

// ---------------------------------------------------------------- the measuring device
// A chunky square frame round the coin, two pointed magnet blocks above and below it (real spin
// measurements use a magnet like this), a box on top with a little screen and a lamp.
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
  // the magnets: a pointed top block (north, muted red) and a flat bottom block (south, muted blue)
  const north = new THREE.Mesh(merge([bx(1.4, 0.32, 0.8, 0, W - 0.16, 0), new THREE.CylinderGeometry(0.7, 0.1, 0.55, 4, 1).rotateY(Math.PI / 4).translate(0, W - 0.6, 0)]), partMaterial(PAL.magnetN));
  const south = new THREE.Mesh(bx(1.4, 0.4, 0.8, 0, -W + 0.2, 0), partMaterial(PAL.magnetS));
  group.add(north, south);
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
    set({ text = '', lamp: on = false, color = '#52e07a', blink = false } = {}) {
      lamp.visible = on; lampOff.visible = !on;
      const key = text + color + blink;
      if (key === last) return;
      last = key;
      g.fillStyle = '#0c1418'; g.fillRect(0, 0, 128, 48);
      g.fillStyle = '#16242a'; for (let y = 0; y < 48; y += 4) g.fillRect(0, y, 128, 2);
      if (text && !blink) { g.font = '16px PressStart2P'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, 64, 26); }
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
