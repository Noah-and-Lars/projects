// The thing outside. A tall, thin, dark blocky body (2.45 m standing) with long arms and long fingers,
// a blocky head with a hinged jaw (only ever seen as a shadow), and a FLAT CARD in front of the head with
// a 2D drawn face: one lit eye, a too-wide smile. Everything except the eye and the smile is near black.
// pose(P) takes plain numbers; paintFace(F) repaints the card (smile width, light side, light colour).
import * as THREE from 'three';
import { M, rb, group } from './geo.js';
import { clamp, lerp, hash } from './kit.js';

const BODY = '#0e0d10', BODY2 = '#141217';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------- the face card ----------------
// The card is wider than the head (so the smile can run past the edge of the face into the dark).
export const CARD = { w: 1.2, h: 0.92, px: 560 };          // metres, pixels per metre
const HEAD = { w: 0.24, h: 0.4 };                            // the skull block behind the card
function card() {
  const cv = document.createElement('canvas');
  cv.width = Math.round(CARD.w * CARD.px); cv.height = Math.round(CARD.h * CARD.px);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.02, fog: true, depthWrite: true });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CARD.w, CARD.h), mat);
  // its shadow only where the face is drawn
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
  mesh.customDistanceMaterial = new THREE.MeshDistanceMaterial({ map: tex, alphaTest: 0.5 });
  return { cv, tex, mesh, ctx: cv.getContext('2d', { willReadFrequently: true }) };
}

// a hand-drawn line: a path with a small fixed wobble (no boiling between frames)
function sketchPath(c, pts, seed, amp = 1.6) {
  c.beginPath();
  pts.forEach(([x, y], i) => { const jx = (hash(seed + i * 3.1) - 0.5) * amp, jy = (hash(seed + i * 7.7) - 0.5) * amp; i ? c.lineTo(x + jx, y + jy) : c.moveTo(x + jx, y + jy); });
}

// The face (fourth direction, 16 Dec): our own creature, with stretched proportions as the idea. About twice
// as long as a normal face, a narrow chin, hollow cheeks, pale thin skin pulled over bone, and a long jaw
// hanging slightly open (a dark gap, no teeth) whose corners still curl up into the too-wide smile. Deep
// sockets with a pinprick of light far inside, fine cracks like old paint, heavy grain. Mostly darkness:
// only the long jawline and ONE cheekbone catch the light (a little of the lip on that side too).
// Drawn as a grainy, high-contrast black-and-white photocopy (a dither of dots).
// F: { smile 0..1 (stretched past the face), open 0..1 (jaw gap), k: brightness, pins: [l, r], pinSize, pinGlow,
//      seed: grain frame, cheek / jaw / mouth: 0..1 (which parts catch light), mouthSpan: how far across the lip is lit }
const FACE = { w: 0.36, h: 0.64 };                             // metres: long and narrow
const NOISE = (() => { const a = new Float32Array(65536); let s = 99; for (let i = 0; i < a.length; i++) { s = (s * 16807) % 2147483647; a[i] = s / 2147483647; } return a; })();
// half width of the skull down its length (v: -0.5 top .. 0.5 chin, in face heights; width in face widths)
const KEYS = [[-0.52, 0], [-0.46, 0.3], [-0.37, 0.43], [-0.22, 0.47], [-0.06, 0.48], [0.06, 0.42], [0.2, 0.38], [0.33, 0.33], [0.43, 0.24], [0.5, 0.12], [0.53, 0]];   // a fuller, heavier jaw
function halfW(v) {
  if (v <= KEYS[0][0] || v >= KEYS[KEYS.length - 1][0]) return 0;
  let i = 0; while (KEYS[i + 1][0] < v) i++;
  const [v0, w0] = KEYS[i], [v1, w1] = KEYS[i + 1], x = (v - v0) / (v1 - v0);
  return w0 + (w1 - w0) * x * x * (3 - 2 * x);
}
const g2 = (x, y, sx, sy) => Math.exp(-((x * x) / (sx * sx) + (y * y) / (sy * sy)));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// fine cracks, drawn once into a small mask (1 px = 2 mm of face)
const CRACK = (() => {
  const W = 130, H = 320, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  c.strokeStyle = '#000'; c.lineCap = 'round';
  const walk = (x, y, a, n, w, depth) => {
    c.lineWidth = w; c.beginPath(); c.moveTo(x, y);
    for (let i = 0; i < n; i++) {
      a += (r() - 0.5) * 0.9; x += Math.cos(a) * 4; y += Math.sin(a) * 4; c.lineTo(x, y);
      if (depth < 2 && r() < 0.13) { c.stroke(); walk(x, y, a + (r() < 0.5 ? 1 : -1) * (0.6 + r() * 0.6), Math.floor(n * 0.45), w * 0.7, depth + 1); c.lineWidth = w; c.beginPath(); c.moveTo(x, y); }
    }
    c.stroke();
  };
  for (const [x, y, a, n] of [[20, 20, 1.2, 40], [90, 10, 1.9, 34], [120, 90, 2.5, 30], [8, 140, 0.3, 26], [30, 190, 1.0, 34], [100, 210, 2.2, 28], [60, 260, 1.7, 20], [70, 120, 0.8, 14]]) walk(x, y, a, n, 1.4, 0);
  const d = c.getImageData(0, 0, W, H).data, m = new Float32Array(W * H);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4] / 255;
  return { W, H, m };
})();
const crackAt = (u, v) => { const x = Math.floor((u + 0.5) * CRACK.W), y = Math.floor((v + 0.5) * CRACK.H); return x < 0 || y < 0 || x >= CRACK.W || y >= CRACK.H ? 1 : CRACK.m[y * CRACK.W + x]; };

export function paintFace(cardObj, F) {
  const c = cardObj.ctx, Wp = cardObj.cv.width, Hp = cardObj.cv.height, px = cardObj.px ?? CARD.px;
  const cx = Wp / 2, cy = Hp / 2, fw = FACE.w * px, fh = FACE.h * px;
  const k = F.k ?? 1, seed = (F.seed ?? 0) * 7919;
  const cheek = F.cheek ?? 1, jawL = F.jaw ?? 1, mouth = F.mouth ?? 0.6, span = F.mouthSpan ?? -0.05;
  const sm = clamp(F.smile ?? 0), e = sm * sm * (3 - 2 * sm);
  const half = lerp(0.3, 2.1, e), lift = lerp(0.13, 0.22, e);   // smile half-width (face widths) and corner curl (face heights)
  const gap = lerp(0.03, 0.15, clamp(F.open ?? 0.5));            // the long jaw hangs open (a dark gap, no teeth)
  const mouthY = 0.16;
  const lipY = (u, low) => { const a = Math.min(1, Math.abs(u) / half); return mouthY - lift * Math.pow(a, 2.0) + (low ? gap * Math.pow(1 - a * a, 1.3) : -gap * 0.12 * (1 - a * a)); };   // the jaw hangs: a long U of black
  const sock = [[-0.19, -0.17, 0.13, 0.055], [0.2, -0.155, 0.12, 0.05]];
  // long bony fingers curling round the left side of the head (F.hand 0..1), as capsules in metres from the face centre
  const hand = F.hand ?? 0, caps = [];
  if (hand > 0) {
    const fingers = [[-0.25, -0.34, -0.3], [-0.27, -0.24, -0.22], [-0.26, -0.14, -0.15], [-0.23, -0.04, -0.08]];
    fingers.forEach(([x0, y0, a0], fi) => {
      let x = x0 + (1 - hand) * -0.12, y = y0, a = a0, r = 0.0155 - fi * 0.001;
      for (const [len, bend] of [[0.1, 0.55], [0.075, 0.7], [0.055, 0.75]]) {
        const x1 = x + Math.cos(a) * len, y1 = y + Math.sin(a) * len;
        caps.push([x, y, x1, y1, r, r * 0.82]); x = x1; y = y1; a += bend; r *= 0.82;
      }
    });
  }
  const capAt = (X, Y) => {                                    // -> [lit, near] for the point
    let best = 1, lit = 0;
    for (const [ax, ay, bx2, by, ra, rb2] of caps) {
      const dx = bx2 - ax, dy = by - ay, t0 = clamp(((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy));
      const px2 = ax + dx * t0, py = ay + dy * t0, rr = lerp(ra, rb2, t0), dd = Math.hypot(X - px2, Y - py);
      const knob = Math.max(0, 1 - Math.min(t0, 1 - t0) * 8) * 0.0045;          // knuckles
      const dist = dd - rr - knob;
      if (dist < best) { best = dist; const nx = (X - px2) / (dd + 1e-6), ny = (Y - py) / (dd + 1e-6); lit = clamp(-0.6 * nx - 0.8 * ny) * 0.85 + 0.14; }
    }
    return [best < 0 ? lit : -1, best];
  };
  // VHS: a few horizontal bands slide sideways, thin lines drop out (fixed per grain frame)
  const shift = new Int16Array(Hp), drop = new Uint8Array(Hp);
  { let s2 = (F.seed ?? 0) * 31 + 5; const r2 = () => { s2 = (s2 * 16807) % 2147483647; return s2 / 2147483647; };
    for (let b = 0; b < 4; b++) { const y0 = Math.floor(r2() * Hp), h = 2 + Math.floor(r2() * Hp * 0.03), dx = Math.round((r2() - 0.5) * px * 0.02 * (F.vhs ?? 1)); for (let y = y0; y < Math.min(Hp, y0 + h); y++) shift[y] = dx; }
    for (let b = 0; b < 5; b++) drop[Math.floor(r2() * Hp)] = 1; }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const im = c.createImageData(Wp, Hp), d = im.data;
  for (let y = 0; y < Hp; y++) {
    const v0 = (y - cy) / fh;
    for (let x = 0; x < Wp; x++) {
      const xs = x + shift[y], u = (xs - cx) / fw;
      const rs = sstep(-0.2, 0.2, u), v = v0 - 0.02 * rs;     // lopsided: the right side sits lower and narrower (blended, no seam)
      const hw = halfW(v) * (1 - 0.08 * rs);
      const inside = sstep(hw, hw - 0.08, Math.abs(u));
      let L = 0;
      if (inside > 0) {
        // one cheekbone: a thin ridge running down and in under the left socket
        const cu = u + 0.3 - (v + 0.06) * 0.8, ck = cheek * 1.0 * g2(cu, v + 0.04, 0.055, 0.075);
        // the long jawline: the left edge of the face from the cheek hollow down to the narrow chin
        const edge = Math.abs(u) - (hw - 0.06);
        const jw = jawL * 0.9 * (u < 0.12 ? (edge > 0 ? Math.exp(-((edge / 0.018) ** 2)) : Math.exp(-((edge / 0.07) ** 2))) : 0) * sstep(-0.02, 0.1, v) * (u < 0 ? 1 : sstep(0.42, 0.5, v));
        // a little of the lower lip on the lit side
        const lo = lipY(u, true);
        const mo = mouth * g2(0, v - lo - 0.012, 1, 0.012) * sstep(span, -0.3, u) * (Math.abs(u) < half ? 1 : 0);
        // the whole face in dots: pale thin skin over bone, brighter on the left (the light), dimmer on the right
        const skin = (F.skin ?? 0.5) * lerp(0.35, 1, sstep(0.45, -0.35, u)) * sstep(0.56, 0.2, Math.abs(v + 0.02));
        const browR = 0.85 * g2(u + 0.05, v + 0.235, 0.34, 0.028) * lerp(0.4, 1, sstep(0.3, -0.3, u));       // brow ridge
        const nose = 0.6 * g2(u + 0.035, v + 0.04, 0.035, 0.1);                                               // a thin bridge of bone
        const fore = 0.55 * g2(u + 0.12, v + 0.38, 0.22, 0.08);                                               // forehead
        L = Math.max(ck, jw, mo, skin, browR, nose, fore);
        // a faint skin sheen between, so the lit parts belong to one face (pale, thin, over bone)
        L = Math.max(L, 0.18 * cheek * g2(u + 0.22, v - 0.1, 0.16, 0.2));
        // hollow cheeks, sockets that bleed into the black, the open jaw's dark gap
        L *= 1 - 0.92 * Math.max(g2(u + 0.26, v - 0.08, 0.11, 0.09), g2(u - 0.26, v - 0.08, 0.11, 0.09));
        for (const [su, sv, rw, rh] of sock) L *= sstep(0.45, 1.7, Math.hypot((u - su) / rw, (v - sv) / rh));
        if (Math.abs(u) < half && v > lipY(u, false) - 0.004 && v < lo + 0.003) L = 0;
        L *= 1 - 0.6 * Math.max(g2(u + 0.42, v + 0.3, 0.1, 0.08), g2(u - 0.42, v + 0.3, 0.1, 0.08));   // sunken temples
        L *= 0.25 + 0.75 * crackAt(u, v);                     // cracks
        L *= inside;
      }
      // past the face, the stretched smile is a faint lit crease on one side
      if (e > 0.01 && Math.abs(u) > hw && Math.abs(u) < half) L = Math.max(L, mouth * 1.1 * e * g2(0, v - lipY(u, true) - 0.008, 1, 0.007) * (u < 0 ? 1 : 0.2));
      if (caps.length) {                                     // the fingers lie over the face; a dark rim round each
        const [fl, dist] = capAt(u * FACE.w, v0 * FACE.h);
        if (fl >= 0) L = fl * (0.25 + 0.75 * crackAt(u * 0.6 + 0.2, v0 * 0.6)); else if (dist < 0.006) L *= dist / 0.006 * 0.3;
      }
      // charcoal: fine diagonal streaks through the light
      L *= 0.72 + 0.28 * Math.sin((xs * 0.8 + y * 0.6) * (1.1 * 1400 / px) + NOISE[(y * 131 + (xs >> 3)) & 65535] * 5);
      if (drop[y]) L = L * 0.2 + 0.08 * NOISE[(xs * 7 + y) & 65535];
      if (y % 3 === 0) L *= 0.72;                             // scan lines
      L = clamp(L * k * 1.3);
      const r = NOISE[((x * 73856093) ^ (y * 19349663) ^ seed) & 65535];
      const th = 0.5 * r + 0.5 * (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;      // half ordered dots, half random grain
      const val = th < L * L * 1.15 ? 236 : th < L * 1.4 ? 88 : 0;
      const o = (y * Wp + x) * 4;
      d[o] = d[o + 1] = d[o + 2] = val;
      const rr = Math.hypot(u / 0.62, v0 / 0.6);
      d[o + 3] = val > 0 ? 255 : Math.round(255 * clamp(1.6 - rr) * (F.blackK ?? 1));
    }
  }
  c.putImageData(im, 0, 0);
  // a tiny pinprick of light deep inside each socket
  const pins = F.pins ?? [1, 1];
  sock.forEach(([su, sv], i) => {
    if (pins[i] <= 0.01) return;
    const x = cx + (su + (i ? -0.012 : 0.015)) * fw, y = cy + (sv + 0.01 + (i ? 0.012 : 0)) * fh, R = Math.max(1.4, 0.0032 * px) * (F.pinSize ?? 1);
    const gp = c.createRadialGradient(x, y, 0, x, y, R * 2.6);
    gp.addColorStop(0, `rgba(255,255,255,${Math.min(1, pins[i])})`); gp.addColorStop(0.35, `rgba(225,225,225,${Math.min(1, 0.45 * pins[i] * (F.pinGlow ?? 1))})`); gp.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gp; c.beginPath(); c.arc(x, y, R * 2.6, 0, Math.PI * 2); c.fill();
  });
  if (cardObj.tex) cardObj.tex.needsUpdate = true;
}
// a big copy of the face for the close-up (drawn straight onto the screen in frame.js)
export function bigFace(F) {
  if (!bigFace.obj) { const cv = document.createElement('canvas'); cv.width = 1680; cv.height = 1288; bigFace.obj = { cv, ctx: cv.getContext('2d', { willReadFrequently: true }), px: 1400 }; }
  paintFace(bigFace.obj, F);
  return bigFace.obj.cv;
}

// ---------------- the body ----------------
function limbBox(len, w, d, col) { const m = rb(w, len, d, col, 0, 0, 0, null, Math.min(w, d) * 0.25); m.geometry = m.geometry.clone(); m.geometry.translate(0, -len, 0); return m; }   // hangs down from its joint

function buildArm(parent) {
  const A = {};
  A.upper = limbBox(0.72, 0.085, 0.09, BODY); A.fore = limbBox(0.7, 0.07, 0.075, BODY);
  parent.add(A.upper, A.fore);
  A.hand = group(parent);
  rb(0.09, 0.13, 0.04, BODY2, 0, -0.13, 0, A.hand, 0.012);              // palm hangs below the wrist (local -y = fingers)
  A.fingers = [];
  for (let i = 0; i < 4; i++) {
    const j1 = group(A.hand, -0.036 + i * 0.024, -0.13, 0);
    const s1 = limbBox(0.24, 0.02, 0.022, BODY); j1.add(s1);
    const j2 = group(j1, 0, -0.24, 0);
    const s2 = limbBox(0.21, 0.017, 0.02, BODY); j2.add(s2);
    A.fingers.push({ j1, j2, s1, s2 });
  }
  const t1 = group(A.hand, 0.06, -0.05, 0.02); t1.add(limbBox(0.15, 0.014, 0.016, BODY)); t1.rotation.z = 0.5;
  return A;
}

export function buildMonster(scene) {
  const root = group(scene);
  const hips = group(root, 0, 1.36, 0);
  // legs: long, slightly bent, blocky
  const legs = [];
  for (const s of [-1, 1]) {
    const th = group(hips, s * 0.09, 0, 0); th.add(limbBox(0.7, 0.1, 0.11, BODY));
    const sh = group(th, 0, -0.68, 0); sh.add(limbBox(0.66, 0.085, 0.095, BODY));
    rb(0.11, 0.05, 0.26, BODY, 0, -0.68, 0.06, sh, 0.02);
    legs.push({ th, sh });
  }
  const spine = group(hips, 0, 0, 0);
  rb(0.3, 0.5, 0.18, BODY, 0, 0, 0, spine, 0.04);                       // belly (thin)
  const chest = group(spine, 0, 0.48, 0);
  rb(0.38, 0.42, 0.2, BODY2, 0, 0, 0, chest, 0.05);                     // chest and shoulders (narrow, bony)
  rb(0.46, 0.08, 0.18, BODY, 0, 0.34, 0, chest, 0.03);
  const neck = group(chest, 0, 0.4, 0.02);
  rb(0.08, 0.26, 0.08, BODY, 0, 0, 0, neck, 0.02);
  const head = group(neck, 0, 0.24, 0);
  rb(HEAD.w, 0.32, 0.27, BODY, 0, 0.12, 0, head, 0.04);                  // long skull (front is +z)
  const jaw = group(head, 0, 0.13, -0.1);                               // hinge near the back of the skull
  rb(0.21, 0.15, 0.26, BODY2, 0, -0.15, 0.1, jaw, 0.03);
  const fc = card();
  fc.mesh.position.set(0, 0.18, 0.245); head.add(fc.mesh);           // in front of the jaw block
  const shoulders = { L: V(0.22, 0.36, 0), R: V(-0.22, 0.36, 0) };       // in chest space (+x is the monster's left)
  const arms = { L: buildArm(scene), R: buildArm(scene) };
  root.traverse((o) => { if (o.isMesh && o !== fc.mesh) { o.castShadow = true; o.receiveShadow = true; } });
  for (const a of Object.values(arms)) for (const part of [a.upper, a.fore, a.hand]) part.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  fc.mesh.castShadow = false;        // seen edge-on in the shadow shot; the jaw and skull make the shadow

  const tmp = new THREE.Vector3();
  // two-bone arm from the shoulder to a wrist target, elbow bent towards `pole`; fingers point along `fdir`
  function placeArm(A, sh, wrist, pole, fdir, curl, fingerLen) {
    const L1 = 0.72, L2 = 0.7, d = Math.min(L1 + L2 - 1e-3, sh.distanceTo(wrist));
    const dir = wrist.clone().sub(sh).normalize();
    const a = (L1 * L1 + d * d - L2 * L2) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const pl = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const elbow = sh.clone().addScaledVector(dir, a).addScaledVector(pl, h);
    const w = sh.clone().addScaledVector(dir, d);
    const aim = (m, from, to) => { m.position.copy(from); m.quaternion.setFromUnitVectors(V(0, -1, 0), to.clone().sub(from).normalize()); };
    aim(A.upper, sh, elbow); aim(A.fore, elbow, w);
    A.hand.position.copy(w);
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), fdir.clone().normalize());
    // keep the palm facing roughly the pole side (so the fingers curl the right way)
    A.hand.quaternion.copy(q);
    A.fingers.forEach((f, i) => { f.j1.rotation.z = (i - 1.5) * 0.09; f.j1.rotation.x = curl; f.j2.rotation.x = curl * 1.3; f.s1.scale.y = fingerLen[0]; f.j2.position.y = -0.24 * fingerLen[0]; f.s2.scale.y = fingerLen[1]; f.s2.visible = fingerLen[1] > 0.02; });
  }

  return {
    root, head, card: fc, arms,
    // P: { pos, rotY, stoop (forward bend, rad), neck, turn (head yaw), tilt (head roll), nod, jaw (0..1),
    //      arms: { L/R: { wrist (world V3) | null, pole, fdir, curl, fingers: [a,b] } } }
    pose(P) {
      // cardOnly: just the face (hidden in a corner), no body
      const only = !!P.cardOnly;
      root.traverse((o) => { if (o.isMesh && o !== fc.mesh) o.visible = !only; });
      for (const A of Object.values(arms)) A.upper.visible = A.fore.visible = A.hand.visible = !only;
      root.position.copy(P.pos); root.rotation.set(0, P.rotY ?? 0, 0);
      const knee = P.knee ?? 0.08;
      legs.forEach((l) => { l.th.rotation.x = -knee * 0.6 + (P.stoop ?? 0) * 0.15; l.sh.rotation.x = knee * 1.2; });
      hips.position.y = 1.36 - 0.1 * knee;
      spine.rotation.x = (P.stoop ?? 0) * 0.45;
      chest.rotation.x = (P.stoop ?? 0) * 0.55;
      neck.rotation.x = (P.neck ?? 0);
      head.rotation.set(P.nod ?? 0, P.turn ?? 0, P.tilt ?? 0, 'YXZ');
      jaw.rotation.x = (P.jaw ?? 0) * 0.95;
      root.updateMatrixWorld(true);
      // cardAt: move the whole body so the face lands exactly there (easier than placing the feet)
      if (P.cardAt) { const cw = new THREE.Vector3(); fc.mesh.getWorldPosition(cw); root.position.add(P.cardAt.clone().sub(cw)); root.updateMatrixWorld(true); }
      const mouth = fc.mesh.localToWorld(V(0, -0.15, 0.02));
      for (const side of ['L', 'R']) {
        const A = arms[side], a = P.arms?.[side] ?? {};
        const sh = shoulders[side].clone(); chest.localToWorld(sh);
        const down = V(0, -1, 0);
        const wrist = (typeof a.wrist === 'object' && a.wrist) || sh.clone().add(V(0, -1.36, 0)).add(V(side === 'L' ? 0.06 : -0.06, 0, 0.08).applyAxisAngle(V(0, 1, 0), P.rotY ?? 0));
        const pole = (a.pole ?? V(0, 0, -1).applyAxisAngle(V(0, 1, 0), P.rotY ?? 0)).clone();
        const wr = typeof a.wrist === 'function' ? a.wrist(mouth) : wrist;
        placeArm(A, sh, wr, pole, a.fdir ?? down, a.curl ?? 0.15, a.fingers ?? [1, 1]);
      }
      return { mouth };
    },
    paint(F) { paintFace(fc, F); },
    set visible(v) { root.visible = v; arms.L.upper.visible = arms.L.fore.visible = arms.L.hand.visible = v; arms.R.upper.visible = arms.R.fore.visible = arms.R.hand.visible = v; },
  };
}
