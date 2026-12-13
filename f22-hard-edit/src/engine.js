// One engine, sliced open down the middle so the inside shows (a generic afterburning turbofan
// of the kind this jet has two of). Real size is about 5 m long and 1.2 m across; the whole group
// is scaled up for the camera. x = forwards: air comes in at +x and leaves at -x.
//   fan (3 rows) -> compressor (6 rows) -> burner -> turbines (2 rows) -> afterburner -> flat nozzle
import * as THREE from 'three';
import { PAL, partMaterial, flameMaterial } from './materials.js';
import { TAU, DEG, loft, prism, merge, tf, boxG, cylG, mesh, hinged, hash, fract, lerp, clamp01 } from './geo.js';

// where each part sits along the engine (x, metres) - the HUD and the camera use these too
export const EP = { inlet: 2.6, fan: 1.75, comp: 0.8, burner: 0.08, turbine: -0.5, ab: -1.5, nozzle: -2.3, exit: -2.65 };
export const ENGINE_SCALE = 6;

// a half tube on the far side of the cut (z < 0)
function halfTube(stations, n = 8) {
  const secs = stations.map(([x, r]) => ({ x, pts: Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI / 2 + (i / n) * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r]; }) }));
  return loft(secs, { caps: false, skip: (k, i) => i === n });
}
// the cut edge of a tube wall: two thin strips (top and bottom) lying in the cut plane
function cutEdge(stations, thick) {
  const g = [];
  for (let k = 0; k < stations.length - 1; k++) {
    const [x0, r0] = stations[k], [x1, r1] = stations[k + 1];
    for (const s of [1, -1]) g.push(prism([[x0, s * r0], [x1, s * r1], [x1, s * (r1 + thick)], [x0, s * (r0 + thick)]], -0.012, 0.0).rotateX(-Math.PI / 2));
  }
  return merge(g);
}
function bladeRow(x, hub, tip, n, chord, twist) {
  const g = [];
  for (let k = 0; k < n; k++) {
    const b = new THREE.BoxGeometry(chord, tip - hub, 0.022);
    b.rotateY(twist); b.translate(x, (hub + tip) / 2, 0); b.rotateX((k / n) * TAU);
    g.push(b);
  }
  return merge(g);
}

export function buildEngine() {
  const group = new THREE.Group(); group.scale.setScalar(ENGINE_SCALE); group.rotation.order = 'YZX';
  const add = (g, color, opts, parent = group) => { const o = mesh(g, color, opts); parent.add(o); return o; };
  const M = {};

  // ---- casings (far half only) and their cut edges ----
  const outer = [[2.6, 0.60], [1.3, 0.60], [0.5, 0.57], [-1.0, 0.57], [-1.95, 0.60]];
  add(halfTube(outer), PAL.casing, { side: THREE.DoubleSide });
  add(cutEdge(outer, 0.035), PAL.steel);
  add(cutEdge([[2.72, 0.585], [2.6, 0.6]], 0.05), PAL.jetEdge);                         // inlet lip
  const core = [[1.28, 0.43], [0.45, 0.40], [-0.9, 0.43]];
  add(halfTube(core), PAL.steelDark, { side: THREE.DoubleSide });
  add(cutEdge(core, 0.025), PAL.titanium);
  // stiffening rings round the outside, and a few pipes: the detail that makes it read as an engine
  add(merge([2.3, 1.3, 0.5, -0.3, -1.0, -1.9].map((x) => { const t = new THREE.TorusGeometry(0.615, 0.02, 4, 10, Math.PI); t.rotateY(Math.PI / 2); t.rotateX(-Math.PI / 2); t.translate(x, 0, 0); return t; })), PAL.steel);

  // ---- the two spinning shafts ----
  const low = new THREE.Group(), high = new THREE.Group(); group.add(low, high);
  // low-pressure shaft: nose cone, fan, last turbine
  add(merge([cylG(0.03, 0.2, 0.34, { x: 2.38 }, 10), cylG(0.2, 0.26, 0.9, { x: 1.76 }, 10), cylG(0.07, 0.07, 2.4, { x: 0.3 }, 8)]), PAL.titanium, {}, low);
  M.fan = partMaterial(PAL.blade);
  add(merge([bladeRow(2.05, 0.2, 0.565, 16, 0.2, 0.6), bladeRow(1.75, 0.22, 0.565, 18, 0.17, 0.6), bladeRow(1.45, 0.25, 0.565, 20, 0.15, 0.6)]), 0, { mat: M.fan }, low);
  M.turb = partMaterial(PAL.hotMetal, { heat: 0.3 });
  add(merge([bladeRow(-0.66, 0.24, 0.41, 22, 0.1, -0.7), cylG(0.24, 0.24, 0.12, { x: -0.66 }, 10)]), 0, { mat: M.turb }, low);
  // high-pressure shaft: six compressor rows, first turbine
  const cg = [], hub = [];
  for (let i = 0; i < 6; i++) { const x = 1.14 - i * 0.135, h = 0.25 + i * 0.016, t = 0.415 - i * 0.008; cg.push(bladeRow(x, h, t, 20 + i * 2, 0.07, 0.75)); }
  hub.push(cylG(0.24, 0.335, 0.82, { x: 0.80 }, 10), cylG(0.1, 0.1, 0.8, { x: 0.0 }, 8));
  add(merge(cg), PAL.comp, {}, high);
  add(merge(hub), PAL.compDark, {}, high);
  M.turb2 = partMaterial(PAL.hotMetalB, { heat: 0.45 });
  add(merge([bladeRow(-0.42, 0.25, 0.41, 24, 0.1, 0.7), cylG(0.25, 0.25, 0.12, { x: -0.42 }, 10)]), 0, { mat: M.turb2 }, high);

  // ---- the burner: a ring-shaped chamber round the shaft, cut open, fuel nozzles at the front ----
  M.liner = partMaterial(PAL.hotMetal, { heat: 0.25, side: THREE.DoubleSide });
  add(merge([halfTube([[0.36, 0.30], [0.30, 0.385], [-0.22, 0.385], [-0.3, 0.33]]), halfTube([[0.36, 0.22], [0.3, 0.16], [-0.22, 0.16], [-0.3, 0.23]])]), 0, { mat: M.liner });
  M.fire = partMaterial(0xffb347, { emissive: 0.9 });
  M.fireCore = partMaterial(0xfff3c4, { emissive: 0.95 });
  const fire = new THREE.Group(); group.add(fire);
  for (const s of [1, -1]) {
    add(prism([[0.28, s * 0.17], [0.3, s * 0.37], [-0.2, s * 0.37], [-0.28, s * 0.3], [-0.28, s * 0.24], [-0.2, s * 0.17]], -0.01, 0.004).rotateX(-Math.PI / 2), 0, { mat: M.fire }, fire);
    add(prism([[0.24, s * 0.23], [0.24, s * 0.31], [-0.1, s * 0.3], [-0.16, s * 0.27], [-0.1, s * 0.24]], -0.012, 0.01).rotateX(-Math.PI / 2), 0, { mat: M.fireCore }, fire);
  }
  add(merge([1, -1].flatMap((s) => [boxG(0.12, 0.03, 0.03, { x: 0.38, y: s * 0.27 }), boxG(0.03, 0.16, 0.03, { x: 0.43, y: s * 0.35 })])), PAL.pipe);    // fuel nozzles
  add(cylG(0.2, 0.04, 0.42, { x: -0.98 }, 10), PAL.steelDark);                                       // tail cone behind the turbines

  // ---- afterburner: a ring of fuel sprayers and flame holders in the tail pipe ----
  const sprayG = [], holdG = [];
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; sprayG.push(boxG(0.03, 0.26, 0.03, { x: -1.22, y: 0.43 }).rotateX(a)); holdG.push(boxG(0.06, 0.3, 0.05, { x: -1.36, y: 0.37 }).rotateX(a + 0.3)); }
  add(merge(sprayG), PAL.pipe);
  const ringG = new THREE.TorusGeometry(0.3, 0.035, 4, 14); ringG.rotateY(Math.PI / 2); ringG.translate(-1.36, 0, 0);
  add(merge([ringG, ...holdG]), PAL.steelDark);
  M.abLiner = partMaterial(0x7a6a62, { side: THREE.DoubleSide, heat: 0 });
  add(halfTube([[-1.05, 0.52], [-1.95, 0.55]]), 0, { mat: M.abLiner });

  // ---- nozzle: flat top and bottom flaps on hinges (here they are left and right of the cut) ----
  const nozMat = partMaterial(PAL.nozzle);
  const flap = (s) => { const g = prism([[0, -0.55], [-0.7, -0.55], [-0.86, -0.28], [-0.7, 0], [-0.86, 0.28], [-0.7, 0.55], [0, 0.55]], -0.035, 0.035); g.translate(-1.95, s * 0.6, 0); return g; };
  const nozT = hinged(group, flap(1), [-1.95, 0.6, -0.5], [-1.95, 0.6, 0.5], nozMat);
  const nozB = hinged(group, flap(-1), [-1.95, -0.6, -0.5], [-1.95, -0.6, 0.5], nozMat);
  add(prism([[-1.9, -0.62], [-2.62, -0.42], [-2.62, 0.42], [-1.9, 0.62]], -0.03, 0.03).rotateX(-Math.PI / 2).translate(0, 0, -0.56), 0, { mat: nozMat });   // far side wall

  // ---- flames ----
  const abMat = flameMaterial(0xff9a3c, 6);
  const cone = new THREE.CylinderGeometry(1, 0.25, 1, 10, 8, true); cone.rotateZ(-Math.PI / 2); cone.translate(-0.5, 0, 0);
  const abPivot = new THREE.Group(); abPivot.position.x = -1.4; group.add(abPivot);
  const abFlame = new THREE.Mesh(cone, abMat); abFlame.frustumCulled = false; abPivot.add(abFlame);
  // the thin hot jet that leaves the core even without afterburner
  const dryMat = flameMaterial(0xffa060, 3);
  const dry = new THREE.Mesh(cone, dryMat); dry.position.x = -1.1; dry.frustumCulled = false; group.add(dry);

  // ---- air: little squares that flow through. Blue = cold, white = squeezed, orange/yellow = burning ----
  const NA = 170;
  const air = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 0.035, 0.035), partMaterial(0xffffff, { emissive: 0.9 }), NA);
  air.frustumCulled = false; group.add(air);
  const cCold = new THREE.Color(0x66d8ff), cSq = new THREE.Color(0xe6fbff), cHot = new THREE.Color(0xffa840), cOut = new THREE.Color(0xfff0b0), col = new THREE.Color();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  // radius of the core air path at x (it narrows through the compressor), as [inner, outer]
  const path = (x) => (x > 1.3 ? [0.24, 0.55] : x > 0.4 ? [lerp(0.33, 0.26, (x - 0.4) / 0.9), lerp(0.385, 0.42, (x - 0.4) / 0.9)] : x > -0.3 ? [0.19, 0.36] : x > -0.9 ? [0.26, 0.40] : [0.05, 0.46]);
  function flow(phase, amount) {
    for (let i = 0; i < NA; i++) {
      const bypass = i % 4 === 0;
      const u = fract(hash(i, 1) + phase * (0.8 + 0.4 * hash(i, 2)));
      // air is slow at the front and fast at the back
      const x = 3.3 - 6.6 * Math.pow(u, 0.8);
      const side = i % 2 ? 1 : -1, lane = hash(i, 3);
      let r, c;
      if (bypass && x < 1.3 && x > -1.0) { r = 0.455 + lane * 0.09; c = cCold; }
      else { const [a, b] = path(x); r = a + lane * (b - a); c = x > 1.25 ? cCold : x > 0.36 ? col.copy(cCold).lerp(cSq, clamp01((1.25 - x) / 0.8)) : x > -0.3 ? cHot : cOut; }
      p.set(x, side * r, 0.03 + hash(i, 4) * 0.06);
      const show = hash(i, 5) < amount && (x < 2.9 || Math.abs(side * r) < 0.6);
      sc.setScalar(show ? (x < 0.36 && x > -0.3 ? 1.3 : 1) : 0.0001);
      air.setMatrixAt(i, m4.compose(p, q, sc)); air.setColorAt(i, c);
    }
    air.instanceMatrix.needsUpdate = true; air.instanceColor.needsUpdate = true;
  }

  const api = {
    group, M,
    /**
     * spin: how far the shafts have turned (radians); flow: phase of the air squares; air: 0..1 how many show;
     * burn: 0..1 flame in the burner; ab: 0..1 afterburner; spray: 0..1 fuel mist before it lights; vector: -1..1 nozzle
     */
    set({ spin = 0, flow: ph = 0, air: amount = 1, burn = 1, ab = 0, vector = 0 } = {}) {
      low.rotation.x = spin; high.rotation.x = -spin * 1.6;
      flow(ph, amount);
      fire.visible = burn > 0.05;
      M.liner.uniforms.uHeat.value = 0.25 + 0.45 * burn;
      M.abLiner.uniforms.uHeat.value = ab * 0.7;
      abFlame.visible = ab > 0.02; abMat.uniforms.uPower.value = ab; abFlame.scale.set(1.6 + 3.2 * ab, 0.42, 0.42);
      dry.visible = burn > 0.05 && ab < 0.5; dryMat.uniforms.uPower.value = burn * 0.75; dry.scale.set(1.5, 0.16, 0.16);
      const v = vector * 20 * DEG, sq = 0.2 - ab * 0.14;
      nozT.userData.turn(-v + sq); nozB.userData.turn(-v - sq); abPivot.rotation.z = -v * 0.6;
    },
  };
  api.set({});
  return api;
}
