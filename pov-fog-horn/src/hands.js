// Your own arms (a dark hoodie) and bare blocky hands, the cordless phone (1989: beige, an antenna, a
// little green screen behind a dark smoked window that also REFLECTS what is behind you), and your hood,
// which exists only for that reflection (a dark shape with no face: the opening is pure black).
// A two-bone arm runs from a shoulder below the view to the wrist; each finger curls by pose.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, rb, cy, group } from './geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CURL = { // [index, middle, ring, little, thumb] curl (0 straight .. ~1.6 fist)
  relax: [0.35, 0.45, 0.5, 0.55, 0.3], grip: [1.25, 1.3, 1.35, 1.4, 0.9], point: [0.05, 1.45, 1.5, 1.55, 0.9],
  flat: [0.05, 0.05, 0.08, 0.1, 0.15], phone: [1.15, 1.2, 1.25, 1.3, 0.2], fist: [1.5, 1.55, 1.55, 1.6, 1.1],
  tense: [0.6, 0.7, 0.75, 0.8, 0.5], table: [0.25, 0.3, 0.35, 0.4, 0.25],
};
const SK = '#e8b48e', SKd = '#d49e78', HO = '#2b3138', CUFF = '#22272d';

function limb(len, w, col) { const g = new RoundedBoxGeometry(w, w * 0.92, len, 2, w * 0.32); g.translate(0, 0, len / 2); return new THREE.Mesh(g, M(col)); }

function buildHand(side) {
  const m = side === 'R' ? 1 : -1;
  const root = group(null);
  const upper = limb(0.31, 0.14, HO), fore = limb(0.27, 0.13, HO);
  root.add(upper, fore);
  // hand: local +y = fingers, +z = back of the hand, -z = palm; thumb on the -x side for the right hand
  const hand = group(root);
  rb(0.112, 0.075, 0.09, CUFF, 0, -0.09, 0, hand, 0.025);                    // ribbed cuff over the wrist
  for (let i = 0; i < 3; i++) rb(0.115, 0.008, 0.093, '#1b1f24', 0, -0.08 + i * 0.021, 0, hand, 0.003);
  rb(0.06, 0.05, 0.045, SK, 0, -0.03, 0, hand, 0.015);
  rb(0.086, 0.1, 0.034, SK, 0, 0, 0, hand, 0.014);
  const fingers = [];
  const xs = [-0.031, -0.0105, 0.0105, 0.031], lens = [0.042, 0.047, 0.044, 0.034];
  for (let i = 0; i < 4; i++) {
    const j1 = group(hand, m * xs[i], 0.097, 0);
    rb(0.019, lens[i] + 0.004, 0.022, SK, 0, -0.002, 0, j1, 0.008);
    const j2 = group(j1, 0, lens[i], 0);
    rb(0.018, lens[i] * 0.85, 0.02, SK, 0, 0, 0, j2, 0.008);
    rb(0.012, 0.012, 0.004, '#f0c9ad', 0, lens[i] * 0.85 - 0.016, 0.0095, j2, 0.002);
    fingers.push([j1, j2]);
  }
  rb(0.07, 0.012, 0.03, SKd, 0, 0.088, 0.002, hand, 0.005);
  const t1 = group(hand, m * -0.045, 0.02, -0.006);
  rb(0.024, 0.042, 0.024, SK, 0, 0, 0, t1, 0.009);
  const t2 = group(t1, 0, 0.04, 0);
  rb(0.022, 0.034, 0.022, SK, 0, 0, 0, t2, 0.008);
  const hold = group(hand, 0, 0.05, -0.017);
  return { root, upper, fore, hand, fingers, thumb: [t1, t2], m, hold };
}
function curlHand(h, c) {
  h.fingers.forEach(([a, b], i) => { a.rotation.x = -c[i] * 0.65; b.rotation.x = -c[i] * 0.8; });
  h.thumb[0].rotation.set(-c[4] * 0.35, 0, h.m * (0.65 - c[4] * 0.5)); h.thumb[1].rotation.x = -c[4] * 0.6;
}

// ---------------- the cordless phone ----------------
// local frame: origin at the bottom centre of the back, +y up the handset, +z out of the front (screen side)
export const HS = { w: 0.1, h: 0.3, d: 0.048, scr: { w: 0.084, h: 0.112, y: 0.215 } };
function handset() {
  const g = group(null);
  const BEIGE = '#4a4844', DARK = '#1e1d1c';         // a dark grey handset
  rb(HS.w, HS.h, HS.d, BEIGE, 0, 0, 0, g, 0.016);
  rb(HS.w - 0.012, 0.03, 0.006, '#34332f', 0, HS.h - 0.04, HS.d / 2 - 0.001, g, 0.003);          // earpiece slot
  for (let i = 0; i < 4; i++) rb(0.05, 0.003, 0.004, '#1a1918', 0, HS.h - 0.034 + i * 0.006, HS.d / 2 + 0.002, g, 0.001);
  rb(0.014, 0.12, 0.014, DARK, -HS.w / 2 + 0.014, HS.h - 0.02, -0.006, g, 0.006);                 // antenna
  // keypad: 4 x 3 rubber keys and a green TALK key
  for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) rb(0.022, 0.014, 0.008, '#6a6862', (k - 1) * 0.027, 0.028 + r * 0.022, HS.d / 2 - 0.002, g, 0.004);
  const talk = rb(0.05, 0.016, 0.009, '#4f9a5a', 0, 0.123, HS.d / 2 - 0.002, g, 0.005);
  // the smoked window: one plane, its shader mixes the reflection and the little LCD
  const lcdCv = document.createElement('canvas'); lcdCv.width = 336; lcdCv.height = 448;
  const lcd = new THREE.CanvasTexture(lcdCv); lcd.colorSpace = THREE.NoColorSpace;
  const mat = new THREE.ShaderMaterial({
    uniforms: { refl: { value: null }, lcd: { value: lcd }, reflK: { value: 0.0 }, sheen: { value: 0.05 }, seed: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D refl; uniform sampler2D lcd; uniform float reflK; uniform float sheen; uniform float seed; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed * 7.13) * 43758.5453); }
      void main(){
        vec3 base = vec3(0.025, 0.03, 0.028);
        // the reflection, faint, in the grainy black-and-white photocopy look
        vec3 r = vec3(0.0);
        if (reflK > 0.0) {
          float gl = dot(texture2D(refl, vec2(1.0 - vUv.x, vUv.y)).rgb, vec3(0.3, 0.59, 0.11));
          gl = smoothstep(0.02, 0.42, gl + (h(floor(vUv * vec2(170.0, 226.0))) - 0.5) * 0.09);
          r = vec3(gl) * 0.8 * reflK;
        }
        vec4 l = texture2D(lcd, vUv);
        float s = sheen * smoothstep(0.55, 0.0, abs(vUv.x - vUv.y * 0.6 - 0.1));          // a soft diagonal gloss
        vec3 c = base + r + vec3(s);
        c = mix(c, l.rgb, l.a);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(HS.scr.w, HS.scr.h), mat);
  scr.position.set(0, HS.scr.y, HS.d / 2 + 0.0015); g.add(scr);
  rb(HS.scr.w + 0.01, HS.scr.h + 0.01, 0.004, '#1a1a19', 0, HS.scr.y - HS.scr.h / 2 - 0.005, HS.d / 2 - 0.002, g, 0.002);   // bezel (just behind the window)
  return { g, scr, mat, lcd, lcdCv, talk };
}
// the LCD: a small backlit strip at the top of the smoked window. ui: { lit 0..1, ring, lines:[a,b], t }
export function drawLCD(P, ui) {
  const c = P.lcdCv.getContext('2d'), W = P.lcdCv.width, H = P.lcdCv.height;
  c.clearRect(0, 0, W, H);
  const lit = ui.lit ?? 0;
  if (lit <= 0.001 && !ui.lines) { P.lcd.needsUpdate = true; return; }
  const sh = Math.round(H * 0.27);
  // backlight (yellow-green), its glow spilling a little into the dark window below
  const on = `rgba(${Math.round(25 + 110 * lit)},${Math.round(32 + 140 * lit)},${Math.round(24 + 60 * lit)},1)`;     // a dim backlight
  c.fillStyle = on; c.fillRect(10, 10, W - 20, sh);
  const gr = c.createLinearGradient(0, sh + 10, 0, sh + 70); gr.addColorStop(0, `rgba(150,230,120,${0.08 * lit})`); gr.addColorStop(1, 'rgba(150,230,120,0)');
  c.fillStyle = gr; c.fillRect(10, sh + 10, W - 20, 60);
  // segment-style text (dark on the backlight)
  c.fillStyle = `rgba(12,24,10,${0.35 + 0.65 * Math.min(1, lit * 2 + 0.25)})`; c.textAlign = 'center'; c.textBaseline = 'middle';
  const [a, b] = ui.lines ?? ['', ''];
  c.font = '800 34px Inter'; c.fillText(a, W / 2, 10 + sh * 0.3);
  c.font = '800 50px Inter'; c.fillText(b, W / 2, 10 + sh * 0.72);
  if (ui.ring && Math.floor(ui.t * 4) % 2 === 0) { c.font = '800 34px Inter'; c.fillText('((', 34, 10 + sh * 0.72); c.fillText('))', W - 34, 10 + sh * 0.72); }
  P.lcd.needsUpdate = true;
}

// ---------------- your hood (only the reflection camera sees it) ----------------
export const SELF_LAYER = 2;
function hood() {
  const g = group(null);
  const C = '#262b31';
  rb(0.5, 0.26, 0.3, C, 0, -0.42, 0.06, g, 0.08);                    // shoulders
  rb(0.29, 0.36, 0.33, C, 0, -0.2, 0.02, g, 0.1);                    // the hood round the head
  rb(0.25, 0.06, 0.05, C, 0, 0.1, -0.13, g, 0.02);                   // the hood's front rim, over the brow
  // the opening: pure black, no face (strictly first person)
  const hole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.25, 0.06), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  hole.position.set(0, -0.06, -0.13); g.add(hole);
  for (const s of [-1, 1]) rb(0.012, 0.16, 0.012, '#3a4048', s * 0.05, -0.38, -0.1, g, 0.004);   // drawstrings
  g.traverse((o) => o.layers.set(SELF_LAYER));
  return g;
}

export function buildHands(scene) {
  const H = { R: buildHand('R'), L: buildHand('L') };
  scene.add(H.R.root, H.L.root);
  const phone = handset(); scene.add(phone.g);
  const me = hood(); scene.add(me);
  for (const h of [H.R, H.L]) h.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  phone.g.traverse((o) => { if (o.isMesh && o !== phone.scr) { o.castShadow = true; o.receiveShadow = true; } });

  function place(h, sh, tgt, curl, pole) {
    const Y = tgt.f.clone().normalize();
    const Z = tgt.b.clone().addScaledVector(Y, -tgt.b.dot(Y)).normalize();
    const X = new THREE.Vector3().crossVectors(Y, Z);
    const wrist = tgt.p.clone().addScaledVector(Y, -0.05).addScaledVector(Z, 0.017);
    h.hand.position.copy(wrist); h.hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    curlHand(h, curl);
    const wj = wrist.clone().addScaledVector(Y, -0.07);
    const L1 = 0.31, L2 = 0.27, d = Math.min(L1 + L2 - 1e-3, sh.distanceTo(wj));
    const dir = wj.clone().sub(sh).normalize();
    const a = (L1 * L1 + d * d - L2 * L2) / (2 * d), hgt = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const pl = pole.clone(); pl.addScaledVector(dir, -pl.dot(dir)).normalize();
    const elbow = sh.clone().addScaledVector(dir, a).addScaledVector(pl, hgt);
    h.upper.position.copy(sh); h.upper.lookAt(elbow);
    h.fore.position.copy(elbow); h.fore.lookAt(wj);
    h.fore.scale.z = elbow.distanceTo(wj) / L2;
  }
  const tmpM = new THREE.Matrix4();
  return {
    phone, me, arms: [H.R.root, H.L.root],
    // S: { body: {pos, quat}, R/L: {p, f, b, curl, hide}, phonePose: {hand, off, rot} | {pos, quat} | null, self: {pos, quat} }
    pose(S) {
      const bq = S.body.quat, bp = S.body.pos;
      const toW = (x, y, z) => V(x, y, z).applyQuaternion(bq).add(bp);
      for (const side of ['R', 'L']) {
        const h = H[side], st = S[side];
        h.root.visible = !!st && !st.hide;
        if (!h.root.visible) continue;
        const sh = toW(h.m * 0.2, -0.3, 0.1);
        const pole = V(h.m * 0.9, -1, 0.25).applyQuaternion(bq);
        place(h, sh, st, st.curl, pole);
        h.hand.updateMatrixWorld(true);
      }
      const ps = S.phonePose;
      phone.g.visible = !!ps;
      if (ps) {
        if (ps.hand) {
          const h = H[ps.hand]; h.hold.updateMatrixWorld(true);
          const local = new THREE.Object3D(); local.position.set(...(ps.off ?? [0, 0, 0])); local.rotation.set(...(ps.rot ?? [0, 0, 0])); local.updateMatrix();
          tmpM.multiplyMatrices(h.hold.matrixWorld, local.matrix);
          tmpM.decompose(phone.g.position, phone.g.quaternion, phone.g.scale);
        } else { phone.g.position.copy(ps.pos); phone.g.quaternion.copy(ps.quat); phone.g.scale.setScalar(1); }
      }
      me.visible = !!S.self;
      if (S.self) { me.position.copy(S.self.pos); me.quaternion.copy(S.self.quat); }
    },
  };
}
