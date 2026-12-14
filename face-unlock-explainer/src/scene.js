// The stage. It builds everything once, then poses it from a plain description (a "state"),
// so model sheets (sheets.js) and the video's shots (shots.js) share all the code.
import * as THREE from 'three';
import { LOW_W, LOW_H, W, H } from './timeline.js';
import { G, PAL, DOTU, pictureMaterial } from './materials.js';
import { buildRoom, ROOM } from './room.js';
import { buildPerson } from './person.js';
import { buildPhone, PHONE } from './phone.js';
import { buildDie, DIE_AT, VAULT } from './die.js';

const lerp = (a, b, u) => a + (b - a) * u;
const lerp3 = (a, b, u) => a.map((x, i) => lerp(x, b[i], u));

// the printed photo: the same face, drawn flat on paper
function photoTexture() {
  const c = document.createElement('canvas'); c.width = 180; c.height = 230;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, 180, 230);
  g.fillStyle = '#5a6a8e'; g.fillRect(10, 10, 160, 210);                        // the wall behind
  g.fillStyle = '#d8743a'; g.fillRect(22, 176, 136, 44);                          // hoodie
  g.fillStyle = '#e9b08a'; g.fillRect(36, 40, 108, 128);                          // face
  g.fillStyle = '#d49a76'; g.fillRect(82, 98, 16, 20);                          // the nose, a small square
  g.fillStyle = '#3a2a20'; g.fillRect(30, 24, 120, 26); g.fillRect(30, 24, 12, 56); g.fillRect(138, 24, 12, 56); g.fillRect(40, 48, 56, 10);  // hair and fringe
  g.fillRect(48, 64, 26, 8); g.fillRect(106, 64, 26, 8);                         // brows
  g.fillStyle = '#1a1418'; g.fillRect(52, 78, 18, 18); g.fillRect(110, 78, 18, 18);   // eyes
  g.fillStyle = '#f4f1e6'; g.fillRect(55, 80, 6, 6); g.fillRect(113, 80, 6, 6);
  g.fillStyle = '#1a1418'; g.fillRect(76, 138, 28, 5);                           // mouth
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.NoColorSpace;
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, LOW_W / LOW_H, 0.05, 60);
  const room = buildRoom(); scene.add(room.group);
  const me = buildPerson(); scene.add(me.group);
  const twin = buildPerson({ top: 0x4f8a6a, topDark: 0x3a6a50 }); scene.add(twin.group);
  const phone = buildPhone(); me.body.add(phone.root);
  const die = buildDie(); scene.add(die.group);
  const photo = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.004), pictureMaterial(photoTexture(), PAL.paper, { dots: true }));
  me.body.add(photo);
  const proj = new THREE.Object3D(); scene.add(proj);
  const v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion();
  const project = (p) => { v.set(p[0], p[1], p[2]).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };

  // ---- named spots and frames for cameras and labels ----
  const X = PHONE.parts, FRONT = PHONE.D / 2, PY = PHONE.pill.y;
  const P = (x, y, z) => phone.at(x, y, z);
  const spots = {
    face: () => me.head.localToWorld(a.set(0, 0, 0.24)).toArray(),
    nose: () => me.head.localToWorld(a.set(0, -0.035, 0.265)).toArray(),
    cheek: () => me.head.localToWorld(a.set(0.12, -0.04, 0.24)).toArray(),
    eye: () => me.head.localToWorld(a.set(-0.09, 0.035, 0.2)).toArray(),
    twinFace: () => twin.head.localToWorld(a.set(0, 0, 0.24)).toArray(),
    phone: () => P(0, 0, 0), screen: () => P(0, -10, FRONT), pill: () => P(0, PY, FRONT),
    ir: () => P(X.ir, PY, FRONT), flood: () => P(X.flood, PY, FRONT), prox: () => P(X.prox, PY, FRONT), cam: () => P(X.cam, PY, FRONT), dots: () => P(X.dots, PY, FRONT),
    chip: () => P(...PHONE.chip, -3.2), battery: () => P(0, -30, -3.2), board: () => P(20, 30, -2.5),
    photo: () => photo.localToWorld(a.set(0, 0.05, 0.002)).toArray(),
    vault: () => die.at((VAULT.x0 + VAULT.x1) / 2, VAULT.h, (VAULT.z0 + VAULT.z1) / 2),
    lock: () => die.at((VAULT.x0 + VAULT.x1) / 2 + 0.22, 0.12, VAULT.z1 + 0.04),
    cores: () => die.at(-0.5, 0.06, -0.5), gfx: () => die.at(0.45, 0.04, -0.5), mem: () => die.at(-0.55, 0.04, 0.45),
  };
  const frames = {
    world: () => new THREE.Matrix4(),
    phone: () => { phone.root.updateMatrixWorld(true); return phone.root.matrixWorld.clone(); },
    head: () => { me.head.updateMatrixWorld(true); return me.head.matrixWorld.clone(); },
    body: () => { me.body.updateMatrixWorld(true); return me.body.matrixWorld.clone(); },
    die: () => new THREE.Matrix4().makeTranslation(...DIE_AT),
  };
  /** A camera description -> { pos, look, up } in the world. */
  function resolve(c) {
    const m = frames[c.frame ?? 'world']();
    const toW = (p) => (typeof p === 'string' ? spots[p]() : a.set(...p).applyMatrix4(m).toArray());
    const look = toW(c.look);
    const pos = c.rel ? look.map((x, i) => x + c.rel[i]) : toW(c.pos);
    const up = c.frame && c.frame !== 'world' && c.frame !== 'die' ? b.set(0, 1, 0).transformDirection(m).toArray() : [0, 1, 0];
    return { pos, look, up };
  }

  /**
   * st = {
   *   t, cam: a camera description, or { a, b, u } to fly from one to the other,
   *   show: 'room' | 'die',   me: pose for the person (+ lift 0..1: phone from lap to face, photo 0..1)
   *   twin: pose or null,   screen: 'lock' | 'open' | 'home' | 'fail',   glow: screen light on the face 0..1
   *   dots: { on, spread, depth }, ir, flood, laser, xray (the phone's frame and back see-through), lock: 0..1
   * }
   */
  function update(st) {
    const t = st.t ?? 0;
    G.uTime.value = t;
    const inDie = st.show === 'die';
    room.group.visible = me.group.visible = !inDie;
    die.group.visible = inDie;
    // ---- the twin (posed first: the phone may aim at their face), the person and the phone ----
    twin.group.visible = !!st.twin && !inDie;
    if (st.twin) { twin.pose({ ...st.twin }); twin.group.updateMatrixWorld(true); }
    const mp = st.me ?? {};
    me.pose({ ...ROOM_SEAT, ...mp, handR: null, handL: null });
    const lift = mp.lift ?? 1;
    const ph = mp.phoneAt ?? lerp3([-0.12, 0.98, 0.44], [-0.06, 1.5, 0.72], lift);
    phone.root.position.set(...ph);
    me.group.updateMatrixWorld(true);
    const aim = mp.aim ?? (mp.photo ? 'photo' : 'face');
    const target = aim === 'photo' ? me.head.localToWorld(a.set(0, 0, 0.36)) : aim === 'twinFace' ? a.set(...spots.twinFace()) : me.head.localToWorld(a.set(0, 0.0, 0.2));
    if (lift < 1 && aim === 'face') target.lerp(me.head.localToWorld(b.set(0, 0.6, 0.6)), (1 - lift) * 0.6);
    phone.root.up.set(0, 1, 0);
    phone.root.lookAt(target);
    phone.root.updateMatrixWorld(true);
    const handL = me.body.worldToLocal(a.set(...phone.at(0, -58, -FRONT - 78))).toArray();
    // the photo, held up in the left hand between the face and the phone
    photo.visible = !!mp.photo;
    let handR = null;
    if (mp.photo) {
      const u = mp.photo;
      // held up flat in front of the face, like a mask
      const front = me.head.localToWorld(b.set(0, 0, 0.36)), side = me.body.localToWorld(v.set(0.5, 1.0, 0.45));
      photo.position.copy(me.body.worldToLocal(side.lerp(front, u)));
      photo.quaternion.copy(me.head.getWorldQuaternion(q)).premultiply(me.body.getWorldQuaternion(new THREE.Quaternion()).invert());
      photo.updateMatrixWorld(true);
      handR = me.body.worldToLocal(photo.localToWorld(a.set(0.17, -0.22, -0.1))).toArray();
    }
    me.pose({ ...ROOM_SEAT, ...mp, handL, handR });
    me.group.updateMatrixWorld(true);
    phone.setScreen(st.screen ?? 'lock', st.screenFade ?? 1);

    // ---- the dots: a projector at the dot projector, looking out of the screen ----
    phone.root.updateMatrixWorld(true);
    proj.position.set(...phone.at(X.dots, PY, FRONT));
    const fwd = v.set(0, 0, 1).transformDirection(phone.root.matrixWorld);
    proj.up.set(0, 1, 0).transformDirection(phone.root.matrixWorld);
    proj.lookAt(b.copy(proj.position).sub(fwd));
    proj.updateMatrixWorld(true);
    DOTU.uProjM.value.copy(proj.matrixWorld).invert();
    const d = st.dots ?? {};
    DOTU.uDots.value = d.on ?? 0; DOTU.uDarkFace.value = d.dark ?? 0; DOTU.uSpread.value = d.spread ?? 9; DOTU.uDepth.value = d.depth ?? 0;
    (aim === 'twinFace' ? twin : me).head.updateMatrixWorld(true);
    DOTU.uDepthM.value.copy((aim === 'twinFace' ? twin : me).head.matrixWorld).invert();
    G.uIR.value = st.ir ?? 0; G.uFlood.value = st.flood ?? 0;
    G.uPhonePos.value.set(...phone.at(0, 20, FRONT + 20)); G.uScreenGlow.value = st.glow ?? 1;
    G.uLampPos.value.set(...ROOM.lamp); G.uNight.value = st.night ?? 1;
    phone.lights.flood.visible = (st.flood ?? 0) > 0;
    phone.lights.laser.visible = (d.on ?? 0) > 0 || !!st.laser;
    die.setLock(st.lock ?? 0);

    // ---- camera ----
    const c = st.cam;
    let pos, look, up;
    if (c.a) {
      // fly from a to b: the distance changes on a log scale, so the move feels even all the way in
      const A = resolve(c.a), B = resolve(c.b), u = c.u;
      const la = Math.hypot(...A.pos.map((x, i) => x - A.look[i])), lb = Math.hypot(...B.pos.map((x, i) => x - B.look[i]));
      const len = Math.exp(lerp(Math.log(la), Math.log(lb), u)), w = Math.abs(lb - la) < 1e-9 ? u : (len - la) / (lb - la);
      look = lerp3(A.look, B.look, w);
      const dir = A.pos.map((x, i) => lerp((x - A.look[i]) / la, (B.pos[i] - B.look[i]) / lb, w)), dn = Math.hypot(...dir);
      pos = look.map((x, i) => x + (dir[i] / dn) * len);
      up = lerp3(A.up, B.up, w);
      camera.fov = lerp(c.a.fov ?? 40, c.b.fov ?? 40, u);
      camera.near = Math.max(0.0004, len * 0.05); camera.far = Math.max(8, len * 60);
    } else {
      ({ pos, look, up } = resolve(c));
      camera.fov = c.fov ?? 40;
      const len = Math.hypot(...pos.map((x, i) => x - look[i]));
      camera.near = c.near ?? Math.max(0.0004, len * 0.05); camera.far = c.far ?? Math.max(8, len * 60);
    }
    camera.position.set(...pos);
    const roll = (c.roll ?? 0);
    camera.up.set(...up).applyAxisAngle(v.set(...look.map((x, i) => x - pos[i])).normalize(), roll);
    camera.lookAt(...look);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();

    const anchors = {};
    for (const [name, f] of Object.entries(spots)) anchors[name] = project(f());
    const camDist = camera.position.distanceTo(v.set(...look));
    return { t, xray: st.xray ?? 0, anchors, bg: inDie ? 0xb8bfd0 : st.ir ? 0x050507 : PAL.void, camDist };
  }
  return { scene, camera, update, shell: phone.shell, spots };
}

const ROOM_SEAT = { x: ROOM.seat[0], y: ROOM.seat[1], z: ROOM.seat[2], ry: 0, sit: true };
