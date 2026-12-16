// Your own arms (hoodie sleeves) and bare blocky hands, plus the things you hold: the phone (with its torch)
// and the tennis racket. A two-bone arm runs from a shoulder below the view to the wrist; each finger curls
// by pose. shots.js says where each palm is and which way it faces; this file only builds and poses.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, rb, cy, group } from './geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CURL = { // [index, middle, ring, little, thumb] curl (0 straight .. ~1.6 fist)
  relax: [0.35, 0.45, 0.5, 0.55, 0.3], grip: [1.25, 1.3, 1.35, 1.4, 0.9], point: [0.05, 1.45, 1.5, 1.55, 0.9],
  flat: [0.05, 0.05, 0.08, 0.1, 0.15], phone: [1.05, 1.1, 1.15, 1.2, 0.15], fist: [1.5, 1.55, 1.55, 1.6, 1.1],
  limp: [0.5, 0.6, 0.65, 0.7, 0.4], open: [0.15, 0.2, 0.25, 0.3, 0.2],
};
const SK = '#f0bd95', SKd = '#e2a57d', HO = '#5c8ecb', CUFF = '#4a78b0';      // blue pyjama-hoodie sleeves

function limb(len, w, col) { const g = new RoundedBoxGeometry(w, w * 0.92, len, 2, w * 0.32); g.translate(0, 0, len / 2); return new THREE.Mesh(g, M(col)); }

function buildHand(side) {
  const m = side === 'R' ? 1 : -1;
  const root = group(null);
  const upper = limb(0.31, 0.13, HO), fore = limb(0.27, 0.12, HO);
  root.add(upper, fore);
  // hand: local +y = fingers, +z = back of the hand, -z = palm; thumb on the -x side for the right hand
  const hand = group(root);
  rb(0.105, 0.07, 0.085, CUFF, 0, -0.085, 0, hand, 0.025);                  // ribbed sleeve cuff over the wrist
  for (let i = 0; i < 3; i++) rb(0.108, 0.008, 0.088, '#3f6aa0', 0, -0.075 + i * 0.02, 0, hand, 0.003);
  rb(0.06, 0.05, 0.045, SK, 0, -0.03, 0, hand, 0.015);                       // wrist
  rb(0.086, 0.1, 0.034, SK, 0, 0, 0, hand, 0.014);                           // palm
  const fingers = [];
  const xs = [-0.031, -0.0105, 0.0105, 0.031], lens = [0.042, 0.047, 0.044, 0.034];
  for (let i = 0; i < 4; i++) {
    const j1 = group(hand, m * xs[i], 0.097, 0);
    rb(0.019, lens[i] + 0.004, 0.022, SK, 0, -0.002, 0, j1, 0.008);
    const j2 = group(j1, 0, lens[i], 0);
    rb(0.018, lens[i] * 0.85, 0.02, SK, 0, 0, 0, j2, 0.008);
    rb(0.012, 0.012, 0.004, '#f8d6bd', 0, lens[i] * 0.85 - 0.016, 0.0095, j2, 0.002);   // nail
    fingers.push([j1, j2]);
  }
  rb(0.07, 0.012, 0.03, SKd, 0, 0.088, 0.002, hand, 0.005);                   // knuckle line
  const t1 = group(hand, m * -0.045, 0.02, -0.006);
  rb(0.024, 0.042, 0.024, SK, 0, 0, 0, t1, 0.009);
  const t2 = group(t1, 0, 0.04, 0);
  rb(0.022, 0.034, 0.022, SK, 0, 0, 0, t2, 0.008);
  const hold = group(hand, 0, 0.05, -0.017);                                  // the palm centre
  return { root, upper, fore, hand, fingers, thumb: [t1, t2], m, hold };
}

function curlHand(h, c) {
  h.fingers.forEach(([a, b], i) => { a.rotation.x = -c[i] * 0.65; b.rotation.x = -c[i] * 0.8; });
  h.thumb[0].rotation.set(-c[4] * 0.35, 0, h.m * (0.65 - c[4] * 0.5)); h.thumb[1].rotation.x = -c[4] * 0.6;
}

// ---------------- props ----------------
// the torch beam you can see in the dark: a soft cone, brightest at the phone and along its middle
const beamMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { strength: { value: 0 }, colour: { value: new THREE.Color('#fff2d6') } },
  vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform float strength; uniform vec3 colour; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.0); float along = pow(vY, 2.2); gl_FragColor = vec4(colour * strength * edge * along, 1.0); }',
});
function phone() {
  const g = group(null);
  rb(0.074, 0.152, 0.009, '#2b2f38', 0, -0.076, 0, g, 0.008);
  const cv = document.createElement('canvas'); cv.width = 300; cv.height = 620;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.144), new THREE.MeshBasicMaterial({ map: tex }));
  scr.position.set(0, 0, 0.0052); g.add(scr);
  const light = new THREE.PointLight('#dfe6ff', 0, 1.2, 1.8); light.position.set(0, 0.03, 0.12); g.add(light);
  rb(0.03, 0.008, 0.004, '#3d424c', 0.018, 0.045, -0.0062, g, 0.002);            // camera bump on the back
  const lens = cy(0.006, 0.006, 0.003, '#fff8e0', 0.026, 0.048, -0.0085, g, 10); lens.rotation.x = Math.PI / 2;
  // the torch: a spot light out of the back of the phone (the back faces -z)
  const torch = new THREE.SpotLight('#fff1d6', 0, 14, 0.5, 0.85, 1.4);
  torch.position.set(0.026, 0.048, -0.02); torch.target.position.set(0.026, 0.048, -1); g.add(torch, torch.target);
  torch.castShadow = true; torch.shadow.mapSize.set(1024, 1024); torch.shadow.bias = -0.0006; torch.shadow.normalBias = 0.015; torch.shadow.camera.near = 0.08; torch.shadow.camera.far = 12;
  const L = 3.2, R = Math.tan(0.42) * L;
  const cone = new THREE.CylinderGeometry(R, 0.012, L, 32, 1, true); cone.translate(0, -L / 2, 0); cone.rotateX(-Math.PI / 2);   // apex at 0, opening along -z
  // uv.y: 1 at the phone, 0 at the far end
  const beam = new THREE.Mesh(cone, beamMat); beam.position.copy(torch.position); beam.renderOrder = 5; g.add(beam);
  return { g, cv, tex, light, torch, beam };
}
// a tennis racket, standing along +y: handle 0..0.27, throat, then the oval head; the strings face +z
function racket() {
  const g = group(null);
  rb(0.032, 0.25, 0.026, '#2d2f36', 0, 0, 0, g, 0.01);                          // grip tape
  for (let i = 0; i < 6; i++) { const r = rb(0.034, 0.008, 0.028, '#3a3d46', 0, 0.02 + i * 0.04, 0, g, 0.003); r.rotation.z = 0.35; }
  rb(0.036, 0.02, 0.03, '#e8574b', 0, 0.25, 0, g, 0.008);                       // butt-cap colour band
  for (const s of [-1, 1]) { const th = rb(0.018, 0.13, 0.018, '#e8574b', s * 0.022, 0.255, 0, g, 0.006); th.rotation.z = -s * 0.42; }
  const head = group(g, 0, 0.5, 0);
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.011, 8, 40), M('#e8574b')); hoop.scale.set(0.8, 1.0, 1.0); head.add(hoop);
  const sTex = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 160; const c = cv.getContext('2d'); c.clearRect(0, 0, 128, 160); c.strokeStyle = '#f4f1e8'; c.lineWidth = 2; for (let x = 4; x < 128; x += 9) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 160); c.stroke(); } for (let y = 4; y < 160; y += 9) { c.beginPath(); c.moveTo(0, y); c.lineTo(128, y); c.stroke(); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; return t; })();
  const strings = new THREE.Mesh(new THREE.CircleGeometry(0.128, 40), new THREE.MeshLambertMaterial({ map: sTex, alphaTest: 0.4, transparent: false, side: THREE.DoubleSide }));
  strings.scale.set(0.8, 1, 1); head.add(strings);
  // a small yellow dampener on the strings
  rb(0.022, 0.014, 0.012, '#ffd23f', 0, -0.105, 0, head, 0.005);
  return { g };
}

export function buildHands(scene) {
  const H = { R: buildHand('R'), L: buildHand('L') };
  scene.add(H.R.root, H.L.root);
  const P = { phone: phone(), racket: racket() };
  for (const k of Object.keys(P)) scene.add(P[k].g);
  for (const h of [H.R, H.L]) h.root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });
  P.phone.g.traverse((o) => { if (o.isMesh) { o.castShadow = false; } });
  P.racket.g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } });

  // one arm: shoulder (world), palm target {p, f (fingers), b (back of hand)}, curl, pole (elbow hint)
  function place(h, sh, tgt, curl, pole) {
    const Y = tgt.f.clone().normalize();
    const Z = tgt.b.clone().addScaledVector(Y, -tgt.b.dot(Y)).normalize();
    const X = new THREE.Vector3().crossVectors(Y, Z);
    const palm = tgt.p.clone();
    const wrist = palm.clone().addScaledVector(Y, -0.05).addScaledVector(Z, 0.017);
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
  // S: { body: {pos, quat}, R/L: {p, f, b, curl, hide}, props: {name: {hand, off, rot} | {pos, quat} } }
  return {
    P,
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
      for (const k of Object.keys(P)) {
        const g = P[k].g, ps = S.props?.[k];
        g.visible = !!ps;
        if (!ps) continue;
        if (ps.hand) {
          const h = H[ps.hand]; h.hold.updateMatrixWorld(true);
          const off = ps.off ?? [0, 0, 0], r = ps.rot ?? [0, 0, 0];
          const local = new THREE.Object3D(); local.position.set(...off); local.rotation.set(...r); local.updateMatrix();
          tmpM.multiplyMatrices(h.hold.matrixWorld, local.matrix);
          tmpM.decompose(g.position, g.quaternion, g.scale);
        } else { g.position.copy(ps.pos); g.quaternion.copy(ps.quat ?? new THREE.Quaternion()); g.scale.setScalar(1); }
      }
      // the torch
      const tr = S.torch ?? 0;
      P.phone.torch.intensity = tr * 2.4 * Math.PI;
      P.phone.torch.visible = tr > 0.001;
      beamMat.uniforms.strength.value = tr * (S.beam ?? 0.09);
      P.phone.beam.visible = tr > 0.001 && P.phone.g.visible;
    },
  };
}
