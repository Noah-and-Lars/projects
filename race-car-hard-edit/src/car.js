// The race car: a made-up open-wheel single-seater in plain colours (cream, violet, yellow) with
// its own number, 62. No real team, sponsor or logo. Sizes are real-world metres.
// The car's own directions: x = forwards (nose), y = up, z = right. Origin: on the ground,
// half way between the axles.
//
// What moves: wheels spin and the front ones steer, the brake discs heat up, the rear wing flap opens,
// the shift lights and the screen on the steering wheel, the pistons and turbo inside the engine,
// the gears in the gearbox. The engine cover and sidepods are a "skin" that can be made see-through.
import * as THREE from 'three';
import { PAL, partMaterial, screenMaterial } from './materials.js';
import { Kit, loft, prism, bx, blk, cy, barGeo, sweep, tf, merge, DEG, TAU } from './geo.js';
import { buildPerson } from './people.js';

export const WHEEL = { r: 0.36, rim: 0.23, base: 1.7, trackF: 0.8, trackR: 0.78, wF: 0.15, wR: 0.19 };
export const WHEELS = [
  { name: 'FL', x: WHEEL.base, z: -WHEEL.trackF, w: WHEEL.wF, front: true },
  { name: 'FR', x: WHEEL.base, z: WHEEL.trackF, w: WHEEL.wF, front: true },
  { name: 'RL', x: -WHEEL.base, z: -WHEEL.trackR, w: WHEEL.wR, front: false },
  { name: 'RR', x: -WHEEL.base, z: WHEEL.trackR, w: WHEEL.wR, front: false },
];
// points of interest for labels and cameras (car space)
export const CP = {
  nose: [2.9, 0.22, 0], frontWing: [2.7, 0.15, 0.8], rearWing: [-2.3, 0.9, 0.4], halo: [0.6, 0.86, 0],
  sidepod: [0.1, 0.45, 0.75], engine: [-0.7, 0.5, 0], turbo: [-1.18, 0.48, 0], battery: [-0.2, 0.17, 0],
  mguk: [-0.62, 0.22, 0.24], gearbox: [-1.65, 0.3, 0], wheelFR: [1.7, 0.36, 0.95], discFR: [1.7, 0.36, 0.66],
  steering: [0.86, 0.6, 0], helmet: [0.42, 0.78, 0], diffuser: [-2.3, 0.15, 0], floor: [-0.6, 0.04, 0.75],
};

/** An eight-point cross-section (chamfered box, possibly narrower at the top) for loft(). */
function sec(x, { hb, yb, hs = hb, ys, ht, yt, zc = 0, r = 0.04 }) {
  return { x, pts: [[zc + hb, yb + r], [zc + hs, ys], [zc + ht, yt], [zc - ht, yt], [zc - hs, ys], [zc - hb, yb + r], [zc - hb + r, yb], [zc + hb - r, yb]] };
}
/** a flat plate in the x-z plane cut to an outline, between heights y0 and y1 */
const plate = (poly, y0, y1) => prism(poly, y0, y1);
/** a flat plate standing upright (x-y outline) between z0 and z1 */
function upright(poly, z0, z1) {
  return prism(poly.map(([x, y]) => [x, -y]), z0, z1).rotateX(Math.PI / 2);      // built flat, then stood up
}
/** a wing element: an aerofoil-ish slab along z, chord along x, tilted by `tilt` degrees (nose down = +) */
function wingEl(x0, x1, y, th, z0, z1, tilt = 0) {
  const c = (x0 + x1) / 2, L = x1 - x0;
  const pts = [[-L / 2, 0], [-L * 0.35, th * 0.55], [L * 0.1, th], [L / 2, th * 0.3], [L / 2, 0], [L * 0.1, -th * 0.15], [-L * 0.35, -th * 0.1]];
  const g = upright(pts, z0, z1);
  g.rotateZ(-tilt * DEG); g.translate(c, y, 0);
  return g;
}

// ---- seven-segment digits made of thin boxes (for the car number), drawn in the y-z plane facing +x by default ----
const DIGITS = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
/** number geometry: digits side by side along +x, height h, standing in the x-y plane, thickness t along z */
export function numberGeo(str, h = 0.2, t = 0.012) {
  const w = h * 0.55, s = h * 0.17, gap = w * 0.35, out = [];
  [...str].forEach((ch, i) => {
    const ox = i * (w + gap) - ((str.length - 1) * (w + gap)) / 2;      // digit centre
    const seg = { a: [0, h / 2 - s / 2, w, s], g: [0, 0, w, s], d: [0, -h / 2 + s / 2, w, s],
      b: [w / 2 - s / 2, h / 4, s, h / 2], c: [w / 2 - s / 2, -h / 4, s, h / 2], f: [-w / 2 + s / 2, h / 4, s, h / 2], e: [-w / 2 + s / 2, -h / 4, s, h / 2] };
    for (const k of DIGITS[ch]) { const [x, y, sw, sh] = seg[k]; out.push(bx(sw, sh, t, ox + x, y + h / 2, 0)); }
  });
  return merge(out);
}

// ---------------------------------------------------------------- wheels
/** One wheel: tyre with a coloured stripe, 18-inch rim behind a wheel cover, brake disc and calliper inside. sx = -1 left / +1 right */
function buildWheel(W, sx, heatMat) {
  const g = new THREE.Group(); g.position.set(W.x, WHEEL.r, W.z);
  const steer = new THREE.Group(); g.add(steer);
  const spin = new THREE.Group(); steer.add(spin);
  const k = new Kit(), w = W.w, R = WHEEL.r, ri = WHEEL.rim;
  const toZ = (geo) => geo.rotateX(Math.PI / 2);          // swept round y -> turned to spin round z
  // the tyre: tread, rounded shoulders, sidewalls
  const tyre = [[ri, -w], [R - 0.05, -w], [R - 0.01, -w + 0.035], [R, -w + 0.08], [R, w - 0.08], [R - 0.01, w - 0.035], [R - 0.05, w], [ri, w]];
  k.add(PAL.tyre, toZ(sweep(tyre, 0, TAU, { segs: 28, caps: false })));
  // tread blocks? Racing slicks are smooth: instead a few darker bands so the spin can be seen
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.add(PAL.tread, toZ(sweep([[R + 0.004, -w + 0.09], [R + 0.004, w - 0.09], [R - 0.004, w - 0.09], [R - 0.004, -w + 0.09]], a, a + 0.32, { segs: 2 }))); }
  // coloured stripe on both sidewalls (stands 1 cm proud, no flicker)
  for (const s of [-1, 1]) {
    const zf = s * (w + 0.006);
    k.add(PAL.stripe, toZ(sweep([[R - 0.06, zf - 0.006], [R - 0.035, zf - 0.006], [R - 0.035, zf + 0.006], [R - 0.06, zf + 0.006]], 0, TAU, { segs: 28 })));
    // tyre lettering is left out on purpose (no brands): two plain marks instead
    for (const a of [0.6, 3.74]) k.add(PAL.white, toZ(sweep([[R - 0.1, zf - 0.005], [R - 0.07, zf - 0.005], [R - 0.07, zf + 0.005], [R - 0.1, zf + 0.005]], a, a + 0.5, { segs: 3 })));
  }
  // rim + wheel cover on the outside face, a nut in the middle
  const face = (W.z > 0 ? 1 : -1);
  k.add(PAL.rim, toZ(sweep([[ri - 0.03, -w + 0.01], [ri, -w + 0.01], [ri, w - 0.01], [ri - 0.03, w - 0.01]], 0, TAU, { segs: 24 })));
  k.add(PAL.rimEdge, toZ(sweep([[ri - 0.02, face * w - 0.012], [ri + 0.012, face * w - 0.012], [ri + 0.012, face * w + 0.004], [ri - 0.02, face * w + 0.004]].map(([r, y]) => [r, y]), 0, TAU, { segs: 24 })));
  const cover = cy(ri - 0.02, ri - 0.02, 0.02, 0, 0, face * (w - 0.02), 'z', 20);
  k.add(PAL.carbonB, cover);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; k.add(PAL.carbon, bx(0.03, ri - 0.08, 0.012, Math.cos(a) * (ri - 0.08) / 2 + Math.cos(a) * 0.04, Math.sin(a) * (ri - 0.08) / 2 + Math.sin(a) * 0.04, face * (w - 0.006), [0, 0, a + Math.PI / 2])); }
  k.add(PAL.accent, cy(0.05, 0.05, 0.05, 0, 0, face * (w - 0.004), 'z', 6), { emissive: 0 }, 'nut');
  k.build(spin);
  // brake disc on the inner side (spins), with three rows of cooling holes round its edge
  const dz = -face * (w - 0.06), Rd = W.front ? 0.164 : 0.14;
  const disc = new THREE.Mesh(merge([cy(Rd, Rd, 0.032, 0, 0, dz, 'z', 24), cy(Rd * 0.55, Rd * 0.55, 0.05, 0, 0, dz, 'z', 12)]), heatMat);
  spin.add(disc); disc.userData.keep = true;
  const holes = [];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 36; i++) { const a = ((i + row * 0.5) / 36) * TAU, r = Rd + 0.0005; holes.push(bx(0.008, 0.008, 0.007, Math.cos(a) * r, Math.sin(a) * r, dz - 0.011 + row * 0.011, [0, 0, a])); }
  spin.add(Object.assign(new THREE.Mesh(merge(holes), partMaterial(0x16161a)), { userData: { keep: true } }));
  const bolts = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; bolts.push(cy(0.012, 0.012, 0.052, Math.cos(a) * Rd * 0.42, Math.sin(a) * Rd * 0.42, dz, 'z', 6)); }
  spin.add(Object.assign(new THREE.Mesh(merge(bolts), partMaterial(PAL.titanium)), { userData: { keep: true } }));
  // calliper (does not spin): a curved block over the back-top of the disc, with a cooling duct
  const kc = new Kit();
  const cal = sweep([[Rd - 0.035, -0.03], [Rd + 0.025, -0.03], [Rd + 0.025, 0.03], [Rd - 0.035, 0.03]], 0, 1.1, { segs: 4 });
  cal.rotateX(Math.PI / 2); cal.rotateZ(0.55 * Math.PI); cal.translate(0, 0, dz);
  kc.add(PAL.caliper, cal);
  kc.add(PAL.accent, bx(0.05, 0.016, 0.064, Math.cos(1.9) * (Rd + 0.03), Math.sin(1.9) * (Rd + 0.03), dz, [0, 0, 1.9 + Math.PI / 2]));
  // upright (hub carrier) and the brake duct
  kc.add(PAL.steelDark, bx(0.06, 0.2, 0.05, 0, 0.06, dz - face * 0.075));
  kc.add(PAL.carbon, cy(0.07, 0.07, 0.06, -0.05, -0.12, dz - face * 0.08, 'z', 8));
  kc.build(steer);
  return { group: g, steer, spin, disc };
}

// ---------------------------------------------------------------- the steering wheel
/** About 28 cm across. Built facing -x (towards the driver), centre at the origin. */
function buildSteeringWheel() {
  const g = new THREE.Group();
  const k = new Kit();
  // the body: a wide flat-bottomed shape, grips on both sides
  const face = [[-0.06, -0.07], [0.06, -0.07], [0.1, -0.04], [0.11, 0.06], [0.08, 0.085], [-0.08, 0.085], [-0.11, 0.06], [-0.1, -0.04]];
  const body = prism(face.map(([z, y]) => [z, y]), -0.018, 0.018);       // outline in (z, y) laid in x-z; turn it upright
  body.applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1));    // (x,y,z) <- (y, z, x)
  k.add(PAL.carbon, body);
  for (const s of [-1, 1]) {
    k.add(PAL.glove, bx(0.045, 0.13, 0.045, 0.005, 0.0, s * 0.135));                    // grips
    k.add(PAL.carbonB, bx(0.04, 0.03, 0.06, 0, 0.075, s * 0.115));
    k.add(PAL.carbonB, bx(0.04, 0.03, 0.06, 0, -0.07, s * 0.11));
    // paddles behind (gear shift up on the right, down on the left)
    k.add(PAL.titanium, bx(0.006, 0.06, 0.05, 0.03, 0.04, s * 0.085), null, 'paddle');
  }
  // the screen frame
  k.add(PAL.ink, bx(0.006, 0.05, 0.09, -0.021, 0.02, 0));
  // buttons and rotary dials in plain colours (no words)
  const btn = [[0.055, 0.045, PAL.red], [-0.055, 0.045, PAL.green], [0.07, 0.0, PAL.blue], [-0.07, 0.0, PAL.yellow], [0.05, -0.04, PAL.white], [-0.05, -0.04, PAL.hot], [0.085, 0.04, PAL.cyan], [-0.085, 0.04, PAL.white]];
  for (const [z, y, c] of btn) k.add(c, bx(0.008, 0.014, 0.014, -0.022, y, z), { emissive: 0.15 });
  for (const [z, y] of [[0.025, -0.045], [-0.025, -0.045], [0, -0.055]]) { k.add(PAL.alu, cy(0.008, 0.008, 0.008, -0.023, y, z, 'x', 8)); k.add(PAL.yellow, bx(0.004, 0.006, 0.003, -0.028, y + 0.004, z)); }
  k.add(PAL.titanium, cy(0.018, 0.018, 0.06, 0.04, 0, 0, 'x', 8));                       // the quick-release hub
  k.build(g);
  // the screen: a little picture drawn on a canvas (gear, speed, a bar)
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 36;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.084, 0.046).rotateY(-Math.PI / 2), screenMaterial(cv));
  scr.position.set(-0.0245, 0.02, 0); g.add(scr);
  // the shift lights: 15 LEDs across the top (5 green, 5 red, 5 blue), each its own material so they can light one by one
  const leds = [];
  for (let i = 0; i < 15; i++) {
    const col = i < 5 ? PAL.green : i < 10 ? PAL.red : PAL.blue;
    const m = partMaterial(col, { emissive: 0.95 });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.008), m);
    led.position.set(-0.021, 0.068, -0.07 + i * 0.01); g.add(led);
    leds.push({ m, on: new THREE.Color(col), off: new THREE.Color(col).multiplyScalar(0.22) });
  }
  const ctx = cv.getContext('2d');
  /** gear 1-8 (0 = N), speed km/h, lights 0..1 (how many shift lights are lit), flash: blue blink at the shift point */
  function set({ gear = 1, speed = 0, lights = 0, flash = false } = {}) {
    const n = Math.round(lights * 15);
    leds.forEach((l, i) => { const on = flash ? i >= 10 || i < 5 : i < n; l.m.uniforms.uColor.value.copy(on ? l.on : l.off); l.m.uniforms.uEmissive.value = on ? 0.95 : 0; });
    drawScreen(ctx, gear, speed, lights);
    scr.material.userData.tex.needsUpdate = true;
  }
  set({});
  return { group: g, set };
}
// tiny block digits for the wheel's screen (the canvas is 64 x 36)
const MINI = { 0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'], N: ['101', '111', '111', '111', '101'] };
function miniText(ctx, s, x, y, sc, col) {
  ctx.fillStyle = col;
  [...s].forEach((ch, i) => { const m = MINI[ch]; if (!m) return; m.forEach((row, r) => [...row].forEach((b, c) => { if (b === '1') ctx.fillRect(x + (i * 4 + c) * sc, y + r * sc, sc, sc); })); });
}
function drawScreen(ctx, gear, speed, lights) {
  ctx.fillStyle = '#0d1016'; ctx.fillRect(0, 0, 64, 36);
  ctx.fillStyle = '#1d2533'; ctx.fillRect(2, 2, 60, 32);
  miniText(ctx, gear === 0 ? 'N' : String(gear), 26, 5, 4, '#ffe23d');                // the gear, big in the middle
  miniText(ctx, String(Math.round(speed)).padStart(3, '0'), 4, 8, 2, '#f4f1e6');      // speed on the left
  ctx.fillStyle = '#52e07a'; ctx.fillRect(44, 8, 2 + Math.round(14 * Math.min(1, lights)), 4);   // a rev bar on the right
  ctx.fillStyle = '#3d7dff'; ctx.fillRect(44, 18, 16, 4);
  ctx.fillStyle = '#ff8a2a'; ctx.fillRect(4, 26, 56, 2);
}

// ---------------------------------------------------------------- the engine, turbo, battery, gearbox
/** The power unit sits behind the driver, x -0.35 .. -1.3. A V6: two banks of three cylinders at 90 degrees. */
function buildPowerUnit(heatTurbo) {
  const g = new THREE.Group();
  const k = new Kit();
  const x0 = -0.38, x1 = -1.05, xm = (x0 + x1) / 2, L = x0 - x1;
  // crankcase and sump
  k.add(PAL.block, blk(x1, x0, 0.12, 0.3, -0.16, 0.16));
  k.add(PAL.steelDark, blk(x1 + 0.03, x0 - 0.03, 0.08, 0.12, -0.12, 0.12));
  // the right bank: a solid block and head, tilted 45 degrees
  const bank = (s) => { const o = new THREE.Group(); o.position.set(0, 0.28, s * 0.03); o.rotation.x = s * 45 * DEG; return o; };
  const right = bank(-1); g.add(right);          // the solid bank (on the left side of the car)
  const kr = new Kit();
  kr.add(PAL.block, blk(x1, x0, 0, 0.2, -0.09, 0.09));
  kr.add(PAL.head, blk(x1 - 0.01, x0 + 0.01, 0.2, 0.29, -0.1, 0.1));
  kr.add(PAL.bodyB, blk(x1 + 0.02, x0 - 0.02, 0.29, 0.31, -0.08, 0.08));           // cam cover in the team's violet
  for (let i = 0; i < 3; i++) kr.add(PAL.ink, blk(x1 + 0.08 + i * 0.2, x1 + 0.13 + i * 0.2, 0.31, 0.36, -0.03, 0.03));   // ignition coils
  kr.build(right);
  // the left bank, cut open: three cylinders with pistons and rods that move
  const left = bank(1); g.add(left);              // the cut-open bank (on the right side, open towards the ground and outwards)
  const kl = new Kit();
  kl.add(PAL.block, blk(x1, x0, 0, 0.2, -0.09, -0.07));                               // back wall only: the side facing the vee is open
  kl.add(PAL.block, blk(x1, x1 + 0.02, 0, 0.2, -0.09, 0.09)); kl.add(PAL.block, blk(x0 - 0.02, x0, 0, 0.2, -0.09, 0.09));
  kl.add(PAL.head, blk(x1 - 0.01, x0 + 0.01, 0.2, 0.29, -0.1, -0.03));
  const bores = [];
  for (let i = 0; i < 3; i++) {
    const cx = x1 + 0.11 + i * 0.22 * (L / 0.67);
    kl.add(PAL.steel, sweep([[0.044, 0.04], [0.05, 0.04], [0.05, 0.2], [0.044, 0.2]], Math.PI * 0.75, Math.PI * 2.25, { segs: 10 }).translate(cx, 0, 0));
    bores.push(cx);
  }
  kl.build(left);
  const pistons = bores.map((cx, i) => {
    const p = new THREE.Group(); p.position.set(cx, 0.12, 0); left.add(p);
    const pk = new Kit();
    pk.add(PAL.white, cy(0.042, 0.042, 0.045, 0, 0.02, 0, 'y', 12));
    pk.add(PAL.steelDark, cy(0.043, 0.043, 0.006, 0, 0.035, 0, 'y', 12));
    pk.add(PAL.steel, blk(-0.01, 0.01, -0.12, 0.0, -0.012, 0.012));                   // connecting rod
    pk.build(p);
    const fire = new THREE.Mesh(cy(0.04, 0.04, 0.03, cx, 0.185, 0, 'y', 10), partMaterial(PAL.hot, { emissive: 0.95 }));
    left.add(fire);
    return { g: p, fire, phase: [0, 2.094, 4.189][i] };
  });
  // crankshaft with counterweights (turns)
  const crank = new THREE.Group(); crank.position.set(0, 0.2, 0); g.add(crank);
  const kk = new Kit();
  kk.add(PAL.steel, cy(0.02, 0.02, L + 0.06, xm, 0, 0, 'x', 8));
  for (let i = 0; i < 4; i++) kk.add(PAL.steelDark, blk(x1 + 0.02 + i * 0.2, x1 + 0.05 + i * 0.2, -0.06, 0.02, -0.04, 0.04));
  kk.build(crank);
  // intake: a plenum in the vee with six trumpets, fed from the airbox above
  k.add(PAL.alu, blk(x1 + 0.03, x0 - 0.03, 0.46, 0.56, -0.08, 0.08));
  k.add(PAL.carbon, blk(x0 - 0.06, x0 + 0.08, 0.5, 0.56, -0.06, 0.06));
  k.add(PAL.carbon, barGeo([x0 + 0.08, 0.53, 0], [x0 + 0.38, 0.82, 0], 0.1, 0.12));         // the duct from the airbox
  // exhaust: three pipes from each bank merging into the turbine
  const tx = -1.2, ty = 0.47;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const sx = x1 + 0.11 + i * 0.22, a = [sx, 0.2, s * 0.2], m = [sx - 0.05, 0.16, s * 0.24], b = [x1 - 0.04, 0.38, s * 0.12];
    k.add(PAL.turbo, barGeo(a, m, 0.035), { heat: 0 }, 'pipes');
    k.add(PAL.turbo, barGeo(m, b, 0.035), { heat: 0 }, 'pipes');
  }
  for (const s of [-1, 1]) k.add(PAL.turbo, barGeo([x1 - 0.04, 0.38, s * 0.12], [tx + 0.04, ty, s * 0.05], 0.05), { heat: 0 }, 'pipes');
  // MGU-K: the electric motor on the side of the engine, orange high-voltage cables to the battery
  k.add(PAL.steelDark, cy(0.06, 0.06, 0.16, -0.62, 0.22, -0.2, 'x', 12));
  k.add(PAL.orangeCable, cy(0.062, 0.062, 0.02, -0.62, 0.22, -0.2, 'x', 12));
  k.add(PAL.orangeCable, barGeo([-0.55, 0.24, -0.24], [-0.33, 0.2, -0.2], 0.022));
  k.add(PAL.orangeCable, barGeo([-0.33, 0.2, -0.2], [-0.25, 0.18, -0.12], 0.022));
  // the battery under the fuel tank, in green cells
  k.add(PAL.ink, blk(-0.36, 0.02, 0.06, 0.1, -0.2, 0.2));
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) k.add(PAL.battery, blk(-0.35 + i * 0.062, -0.35 + i * 0.062 + 0.054, 0.1, 0.18, -0.19 + j * 0.13, -0.19 + j * 0.13 + 0.115), { emissive: 0 }, 'cells');
  k.build(g);
  // the fuel tank (a dark bag) above the battery, and the radiators in the sidepods: these come away with the skin
  const covered = new THREE.Group(), kc = new Kit();
  kc.add(PAL.carbon, blk(-0.34, 0.02, 0.19, 0.55, -0.22, 0.22));
  for (const s of [-1, 1]) {
    const core = [];
    for (let i = 0; i < 9; i++) core.push(bx(0.012, 0.34, 0.24, 0.3 - i * 0.05, 0.32, s * 0.53, [0.0, 0, 0.35]));
    kc.add(PAL.copper, merge(core));
    kc.add(PAL.steelDark, bx(0.48, 0.04, 0.26, 0.1, 0.13, s * 0.53));
  }
  kc.build(covered);
  // the turbo: turbine (hot side) and compressor (cold side) on one shaft
  const turbo = new THREE.Group(); turbo.position.set(tx, ty, 0); g.add(turbo);
  const kt = new Kit();
  kt.add(PAL.turbo, sweep([[0.02, -0.05], [0.095, -0.05], [0.11, 0], [0.095, 0.05], [0.02, 0.05]], 0.0, Math.PI * 1.5, { segs: 10 }).rotateZ(Math.PI / 2).translate(0.04, 0, 0), null, 'tHot');
  kt.add(PAL.turboCold, sweep([[0.02, -0.05], [0.1, -0.05], [0.12, 0], [0.1, 0.05], [0.02, 0.05]], 0.0, Math.PI * 1.5, { segs: 10 }).rotateZ(Math.PI / 2).translate(-0.16, 0, 0));
  kt.add(PAL.steelDark, cy(0.04, 0.04, 0.1, -0.06, 0, 0, 'x', 10));
  kt.add(PAL.turboCold, barGeo([-0.16, 0.1, 0], [0.1, 0.36, 0], 0.07));        // compressed air up to the intake
  kt.add(PAL.turbo, barGeo([0.04, -0.06, 0], [-0.2, -0.04, 0], 0.08), null, 'tHot');
  const ktMats = kt.build(turbo);
  const wheels = [];
  for (const [ox, col] of [[0.04, PAL.titanium], [-0.16, PAL.alu]]) {
    const w = new THREE.Group(); w.position.set(ox, 0, 0); turbo.add(w);
    const blades = [cy(0.025, 0.025, 0.08, 0, 0, 0, 'x', 8)];
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; blades.push(bx(0.07, 0.075, 0.008, 0, Math.cos(a) * 0.045, Math.sin(a) * 0.045, [a, 0.3, 0])); }
    w.add(new THREE.Mesh(merge(blades), partMaterial(col)));
    wheels.push(w);
  }
  // the tailpipe out of the back, above the gearbox
  const tail = new THREE.Mesh(cy(0.045, 0.05, 0.95, -1.75, 0.46, 0, 'x', 10), partMaterial(PAL.turbo, { heat: 0 }));
  g.add(tail);
  // the gearbox: a casing cut open on the right side to show 8 pairs of gears on two shafts
  const box8 = new THREE.Group(); g.add(box8);
  const kg = new Kit();
  kg.add(PAL.steelDark, blk(-2.0, -1.28, 0.14, 0.38, -0.12, -0.1));
  kg.add(PAL.steelDark, blk(-2.0, -1.28, 0.12, 0.14, -0.12, 0.12));
  kg.add(PAL.steelDark, blk(-2.0, -1.28, 0.38, 0.4, -0.12, 0.12));
  kg.add(PAL.steelDark, blk(-2.02, -2.0, 0.12, 0.4, -0.12, 0.12));
  kg.add(PAL.carbon, blk(-2.45, -2.02, 0.2, 0.36, -0.1, 0.1));                     // crash structure behind it
  kg.build(box8);
  const gears = [];
  for (const [shaftY, dir] of [[0.31, 1], [0.2, -1]]) {
    const sh = new THREE.Group(); sh.position.set(0, shaftY, 0); box8.add(sh);
    const parts = [cy(0.012, 0.012, 0.7, -1.64, 0, 0, 'x', 6)];
    for (let i = 0; i < 8; i++) {
      const r = dir > 0 ? 0.03 + i * 0.006 : 0.075 - i * 0.006, x = -1.36 - i * 0.075;
      parts.push(cy(r, r, 0.025, x, 0, 0, 'x', 14));
      for (let t = 0; t < 12; t++) { const a = (t / 12) * TAU; parts.push(bx(0.025, 0.012, 0.012, x, Math.cos(a) * (r + 0.004), Math.sin(a) * (r + 0.004), [a, 0, 0])); }
    }
    sh.add(new THREE.Mesh(merge(parts), partMaterial(PAL.gear)));
    gears.push({ g: sh, dir });
  }
  const hot = [ktMats.tHot, tail.material, k.mats.pipes];
  return {
    group: g, covered,
    set({ angle = 0, heat = 0.35 }) {
      crank.rotation.x = angle;
      for (const p of pistons) { const c = Math.cos(angle + p.phase); p.g.position.y = 0.12 + c * 0.035; p.fire.visible = c > 0.75 && Math.sin(angle + p.phase) < 0; }
      for (const w of wheels) w.rotation.x = angle * 1.7;
      for (const gg of gears) gg.g.rotation.x = angle * 0.6 * gg.dir;
      for (const m of hot) if (m) m.uniforms.uHeat.value = heat;
    },
  };
}

// ---------------------------------------------------------------- the car
export function buildCar() {
  const group = new THREE.Group();
  const skin = new THREE.Group();          // engine cover + sidepods: the part that can turn see-through
  const k = new Kit();
  // ---- nose and front of the chassis (the survival cell) ----
  const nose = [
    sec(3.0, { hb: 0.06, yb: 0.15, ys: 0.22, ht: 0.04, yt: 0.25, r: 0.02 }),
    sec(2.6, { hb: 0.12, yb: 0.14, ys: 0.3, ht: 0.09, yt: 0.34, r: 0.03 }),
    sec(2.2, { hb: 0.17, yb: 0.14, ys: 0.39, ht: 0.13, yt: 0.43 }),
    sec(1.7, { hb: 0.24, yb: 0.12, ys: 0.5, ht: 0.18, yt: 0.55 }),
    sec(1.05, { hb: 0.34, yb: 0.08, ys: 0.58, ht: 0.27, yt: 0.64 }),
  ];
  k.add(PAL.bodyB, loft(nose.slice(0, 2)));
  k.add(PAL.body, loft(nose.slice(1)));
  // the cockpit: two side walls, a dark rim, a seat
  for (const s of [-1, 1]) {
    k.add(PAL.body, blk(0.02, 1.05, 0.08, 0.6, s * 0.27, s * 0.36));
    k.add(PAL.carbon, blk(0.02, 1.0, 0.6, 0.66, s * 0.25, s * 0.36));
    k.add(PAL.bodyB, blk(0.1, 0.9, 0.3, 0.42, s * 0.365, s * 0.375), null, 'stripeV');           // a violet band along the sides
  }
  k.add(PAL.carbon, blk(0.02, 0.12, 0.6, 0.72, -0.27, 0.27));                               // headrest behind the helmet
  k.add(PAL.floor, blk(0.05, 1.0, 0.08, 0.12, -0.27, 0.27));
  k.add(PAL.carbonB, blk(0.05, 0.4, 0.12, 0.3, -0.2, 0.2));                                 // seat
  k.add(PAL.carbon, blk(0.9, 1.05, 0.4, 0.6, -0.26, 0.26));                                 // dashboard
  // ---- floor, plank, diffuser ----
  const floorPoly = [[1.35, 0.3], [1.0, 0.75], [-1.3, 0.82], [-1.42, 0.55], [-1.98, 0.55], [-1.98, -0.55], [-1.42, -0.55], [-1.3, -0.82], [1.0, -0.75], [1.35, -0.3]];
  k.add(PAL.floor, plate(floorPoly, 0.04, 0.07));
  k.add(PAL.accent, blk(-1.9, 1.3, 0.025, 0.04, -0.15, 0.15), null, 'plank');                // the wooden-look plank under the floor
  for (const s of [-1, 1]) k.add(PAL.carbonB, blk(-1.3, 1.0, 0.07, 0.16, s * 0.8, s * 0.83));  // floor edge fences
  // diffuser: a ramp up to the back with upright strakes
  k.add(PAL.carbon, barGeo([-1.98, 0.07, 0], [-2.48, 0.3, 0], 0.03, 1.08));
  for (const z of [-0.54, -0.3, -0.1, 0.1, 0.3, 0.54]) k.add(PAL.carbonB, upright([[-1.98, 0.07], [-2.48, 0.3], [-2.48, 0.06], [-2.1, 0.04]], z - 0.008, z + 0.008));
  // ---- front wing: main plane + three flaps, endplates, pillars to the nose ----
  const fwy = 0.08;
  k.add(PAL.bodyB, wingEl(2.55, 3.05, fwy, 0.04, -0.95, 0.95, -3));
  k.add(PAL.body, wingEl(2.45, 2.74, fwy + 0.07, 0.03, -0.95, -0.2, 12));
  k.add(PAL.body, wingEl(2.45, 2.74, fwy + 0.07, 0.03, 0.2, 0.95, 12));
  k.add(PAL.accent, wingEl(2.38, 2.6, fwy + 0.14, 0.025, -0.95, -0.28, 22));
  k.add(PAL.accent, wingEl(2.38, 2.6, fwy + 0.14, 0.025, 0.28, 0.95, 22));
  k.add(PAL.bodyB, wingEl(2.33, 2.5, fwy + 0.2, 0.02, -0.95, -0.45, 30));
  k.add(PAL.bodyB, wingEl(2.33, 2.5, fwy + 0.2, 0.02, 0.45, 0.95, 30));
  for (const s of [-1, 1]) {
    k.add(PAL.bodyB, upright([[2.3, 0.05], [3.05, 0.05], [3.0, 0.2], [2.6, 0.32], [2.3, 0.33]], s * 0.95 - 0.01, s * 0.95 + 0.01));
    k.add(PAL.carbon, blk(2.55, 2.75, 0.1, 0.16, s * 0.08, s * 0.1));                   // pillars from wing to nose
    // the car number on the endplates, standing 1 cm proud
    const n = numberGeo('62', 0.1, 0.008); if (s < 0) n.rotateY(Math.PI); n.translate(2.62, 0.12, s * (0.96 + 0.006));
    k.add(PAL.white, n, null, 'num');
  }
  // ---- engine cover: roll hoop + airbox above the driver's head, tapering to the back ----
  const cover = [
    sec(0.02, { hb: 0.36, yb: 0.08, hs: 0.34, ys: 0.62, ht: 0.12, yt: 0.98 }),
    sec(-0.3, { hb: 0.33, yb: 0.1, hs: 0.3, ys: 0.6, ht: 0.13, yt: 0.95 }),
    sec(-0.8, { hb: 0.26, yb: 0.12, hs: 0.22, ys: 0.55, ht: 0.12, yt: 0.82 }),
    sec(-1.3, { hb: 0.18, yb: 0.13, hs: 0.15, ys: 0.48, ht: 0.09, yt: 0.64 }),
    sec(-2.02, { hb: 0.1, yb: 0.18, hs: 0.09, ys: 0.4, ht: 0.05, yt: 0.46, r: 0.02 }),
  ];
  const ks = new Kit();
  ks.add(PAL.body, loft(cover.slice(0, 3)));
  ks.add(PAL.bodyB, loft(cover.slice(2)));
  // sidepods: inlets at the front, curving down to the back
  for (const s of [-1, 1]) {
    const pod = [
      sec(0.55, { hb: 0.22, yb: 0.12, ys: 0.5, ht: 0.18, yt: 0.56, zc: s * 0.53 }),
      sec(0.15, { hb: 0.25, yb: 0.1, ys: 0.52, ht: 0.2, yt: 0.58, zc: s * 0.55 }),
      sec(-0.5, { hb: 0.2, yb: 0.1, ys: 0.45, ht: 0.14, yt: 0.5, zc: s * 0.48 }),
      sec(-1.1, { hb: 0.12, yb: 0.12, ys: 0.33, ht: 0.08, yt: 0.37, zc: s * 0.34 }),
      sec(-1.5, { hb: 0.06, yb: 0.15, ys: 0.27, ht: 0.04, yt: 0.29, zc: s * 0.24, r: 0.02 }),
    ];
    ks.add(PAL.bodyB, loft(pod.slice(0, 2)));
    ks.add(PAL.body, loft(pod.slice(1)));
    ks.add(PAL.accent, blk(-0.3, 0.45, 0.555, 0.59, s * 0.7, s * 0.765), null, 'podStripe');       // yellow stripe along the top
  }
  ks.build(skin);
  // inlets: dark mouths with a lip, in front of the sidepods (not part of the see-through skin)
  for (const s of [-1, 1]) {
    k.add(PAL.ink, blk(0.55, 0.6, 0.18, 0.5, s * 0.38, s * 0.72));
    k.add(PAL.carbon, blk(0.56, 0.64, 0.5, 0.53, s * 0.36, s * 0.74));
    // mirrors on stalks
    k.add(PAL.carbon, barGeo([0.75, 0.6, s * 0.34], [0.78, 0.72, s * 0.55], 0.02));
    k.add(PAL.bodyB, blk(0.72, 0.8, 0.68, 0.76, s * 0.5, s * 0.64));
    k.add(PAL.glass, blk(0.715, 0.72, 0.69, 0.75, s * 0.51, s * 0.63), null, 'mirror');
  }
  // airbox mouth and the camera pod on top
  k.add(PAL.ink, blk(0.02, 0.05, 0.82, 0.96, -0.09, 0.09));
  k.add(PAL.carbon, blk(-0.12, 0.06, 0.99, 1.04, -0.1, 0.1));
  k.add(PAL.accent, blk(-0.06, 0.04, 1.04, 1.09, -0.04, 0.04));
  // ---- halo: a titanium hoop over the cockpit on a single front pillar ----
  const hp = [[0.08, 0.68, -0.32], [0.16, 0.84, -0.32], [0.42, 0.9, -0.3], [0.7, 0.9, -0.22], [0.86, 0.88, -0.1], [0.9, 0.88, 0]];
  const haloParts = [];
  for (const s of [-1, 1]) for (let i = 0; i < hp.length - 1; i++) { const a = hp[i], b = hp[i + 1]; haloParts.push(barGeo([a[0], a[1], a[2] * s * -1], [b[0], b[1], b[2] * s * -1], 0.05, 0.06)); }
  haloParts.push(barGeo([0.9, 0.88, 0], [1.1, 0.62, 0], 0.05, 0.06));
  k.add(PAL.halo, merge(haloParts));
  // ---- rear wing: main plane, flap (opens), endplates with the number, pylon, rain light ----
  for (const s of [-1, 1]) {
    k.add(PAL.bodyB, upright([[-1.98, 0.38], [-2.52, 0.38], [-2.55, 1.02], [-2.05, 1.02], [-1.98, 0.9]], s * 0.53 - 0.01, s * 0.53 + 0.01));
    const n = numberGeo('62', 0.14, 0.008); if (s < 0) n.rotateY(Math.PI); n.translate(-2.27, 0.55, s * (0.54 + 0.006)); k.add(PAL.white, n, null, 'num');
    k.add(PAL.accent, blk(-2.55, -2.05, 1.02, 1.04, s * 0.515, s * 0.545));
  }
  k.add(PAL.body, wingEl(-2.5, -2.12, 0.78, 0.05, -0.52, 0.52, -8));
  k.add(PAL.carbon, barGeo([-2.05, 0.4, 0], [-2.3, 0.8, 0], 0.04, 0.06));
  k.add(PAL.red, blk(-2.47, -2.45, 0.3, 0.36, -0.05, 0.05), { emissive: 0.9 }, 'rain');
  // ---- suspension: carbon wishbones from the chassis to each wheel, push rods, track rods ----
  for (const W of WHEELS) {
    const s = Math.sign(W.z), ox = W.x, inner = W.front ? 0.2 : 0.12, wz = s * (Math.abs(W.z) - W.w - 0.07);
    const top = W.front ? 0.5 : 0.48, bot = W.front ? 0.22 : 0.2;
    for (const [y, dy] of [[top, 0], [bot, 0]]) {
      k.add(PAL.carbon, barGeo([ox + 0.22, y + 0.02, s * inner], [ox, y + dy, wz], 0.03, 0.045));
      k.add(PAL.carbon, barGeo([ox - 0.22, y + 0.02, s * inner], [ox, y + dy, wz], 0.03, 0.045));
    }
    k.add(PAL.carbonB, barGeo([ox, bot, wz], [ox - 0.05, top + 0.08, s * 0.16], 0.028));          // push rod
    if (W.front) k.add(PAL.carbon, barGeo([ox + 0.08, 0.36, s * 0.2], [ox + 0.08, 0.36, wz], 0.022));
  }
  k.build(group);
  // ---- the power unit inside, then the skin over it ----
  const pu = buildPowerUnit(); group.add(pu.group); skin.add(pu.covered);
  group.add(skin);
  // ---- wheels ----
  const heatMats = WHEELS.map(() => partMaterial(PAL.disc, { heat: 0 }));
  const wheels = WHEELS.map((W, i) => buildWheel(W, Math.sign(W.z), heatMats[i]));
  for (const w of wheels) group.add(w.group);
  // ---- steering wheel and driver ----
  const sw = buildSteeringWheel(); sw.group.position.set(0.84, 0.58, 0); sw.group.rotation.z = -18 * DEG; group.add(sw.group);
  const driver = buildPerson('driver');
  driver.group.position.set(0.2, 0.12, 0); driver.group.rotation.y = Math.PI / 2;      // facing +x
  group.add(driver.group);
  driver.pose({ seat: 1, handL: [0.135, 0.5, 0.6], handR: [-0.135, 0.5, 0.6], headTilt: 0 });
  // ---- the rear wing flap (opens on the straight), hinged at its front edge ----
  const flap = new THREE.Group(); flap.position.set(-2.12, 0.9, 0); group.add(flap);
  flap.add(new THREE.Mesh(wingEl(-0.3, 0.0, 0.0, 0.035, -0.52, 0.52, -14), partMaterial(PAL.accent)));
  return {
    group, skin, wheels, driver, steeringWheel: sw, pu,
    /** spin: wheel angle (radians), steer (radians), brake heat 0..1, drs 0..1, engine angle, gear lights */
    set({ spin = 0, steer = 0, heat = 0, drs = 0, engine = 0, turboHeat = 0.35, wheel = {}, wheelsOn = [1, 1, 1, 1], lean = 0, bare = [] } = {}) {
      wheels.forEach((w, i) => {
        w.spin.rotation.z = -spin; w.steer.rotation.y = WHEELS[i].front ? steer : 0; w.group.visible = !!wheelsOn[i] || true;
        const showTyre = !!wheelsOn[i] && !bare.includes(i);
        for (const m of w.spin.children) if (!m.userData.keep) m.visible = showTyre;
        w.spin.visible = true;
      });
      heatMats.forEach((m) => { m.uniforms.uHeat.value = heat; });
      flap.rotation.z = drs * 22 * DEG;
      pu.set({ angle: engine, heat: turboHeat });
      sw.set(wheel);
      driver.pose({ seat: 1, handL: [0.135, 0.5, 0.6], handR: [-0.135, 0.5, 0.6], lean });
    },
  };
}
