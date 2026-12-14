// The stage. It builds everything once, then poses it from a plain description (a "state"):
// where the camera is, where the card is, what the reader's screen shows, whether the card is
// see-through and how strongly its coil is picking up the field, whether the little town is shown.
// Model sheets (sheets.js) and the video's shots (shots.js) both hand it states.
import * as THREE from 'three';
import { W, H } from './timeline.js';
import { G, PAL, partMaterial } from './materials.js';
import { buildCafe, CAFE } from './cafe.js';
import { buildReader, FIELD_AT, RD } from './reader.js';
import { buildCard, CARD, CHIP } from './card.js';
import { buildPerson } from './person.js';
import { buildRoute, SPOTS } from './route.js';

const GRIP = 52.8 + 25;                  // the wrist sits this far from the card's middle, along the card's +x
const Q_TAP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);     // card frame -> reader frame when tapping

export function buildScene() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 270 / 480, 20, 20000);
  const cafe = buildCafe(); scene.add(cafe.group);
  const reader = buildReader(); scene.add(reader.root);
  reader.root.position.set(...CAFE.reader);
  const card = buildCard(); scene.add(card.group);
  const customer = buildPerson('customer'); scene.add(customer.group);
  const barista = buildPerson('barista'); scene.add(barista.group);
  const route = buildRoute(); scene.add(route.group);
  // the one-time code leaving the chip: a short stream of bright blocks from the card to the reader
  const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 2.2, 2.2), partMaterial(PAL.yellow, { emissive: 1 }), 24);
  bits.frustumCulled = false; scene.add(bits);
  card.body.layers.enable(1);

  const v = new THREE.Vector3(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const project = (p) => { v.set(p[0], p[1], p[2]).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z < 1 && v.z > -1 ? 1 : 0]; };
  const P = (vec) => project(vec.toArray());

  /**
   * st = {
   *   t, cam: { pos, look, fov, near, far, roll },
   *   card: { h: mm above the reader's screen (tap pose) | pos + rot (free), wob, see: x-ray 0..1, power 0..1, hidden },
   *   hold: the customer holds the card,   customer / barista: { x, z, ry, walk, visible },
   *   screen: { mode, t, amount }, lit: 0..4 lights,   field: 0..1,   code: 0..1 (blocks flying chip -> reader),
   *   route: { u, back } shows the little town instead of the café
   * }
   */
  function update(st) {
    const t = st.t ?? 0;
    G.uTime.value = t;
    const town = !!st.route;
    cafe.group.visible = reader.root.visible = customer.group.visible = barista.group.visible = !town;
    route.group.visible = town;
    if (town) route.setPacket(st.route.u ?? 0, st.route.back, st.route.show ?? true);
    reader.root.updateMatrixWorld(true);

    // ---- the reader ----
    reader.setScreen(st.screen ?? { mode: 'pay', t }, st.lit ?? 0);
    reader.setField(st.field ?? 0, t);

    // ---- the card ----
    const c = st.card ?? { hidden: true };
    card.group.visible = !c.hidden && !town;
    if (c.h !== undefined) {
      // tap pose: lying flat over the screen, c.h mm above it, a little turned by c.wob
      const p = reader.toWorld(FIELD_AT[0] + (c.dx ?? 0), FIELD_AT[1] + 1.5 + c.h, FIELD_AT[2] + (c.dz ?? 0));
      reader.dev.getWorldQuaternion(q);
      q.multiply(Q_TAP);
      if (c.wob) q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(c.wob[0], c.wob[1], c.wob[2])));
      card.group.position.copy(p); card.group.quaternion.copy(q);
    } else if (c.pos) {
      card.group.position.set(...c.pos);
      if (c.quat) card.group.quaternion.set(...c.quat); else card.group.rotation.set(...(c.rot ?? [0, 0, 0]));
    }
    card.group.updateMatrixWorld(true);
    const see = c.see ?? 0;
    card.setInside(see > 0, c.power ?? 0, t);

    // ---- people ----
    const cu = st.customer ?? {};
    customer.pose({ x: cu.x ?? CAFE.customer[0], z: cu.z ?? CAFE.customer[2], ry: cu.ry ?? Math.PI, walk: cu.walk ?? null, visible: (cu.visible ?? true) && !town, lean: cu.lean ?? 0.03 });
    if (st.hold && card.group.visible) {
      const wrist = customer.toLocal(card.group.localToWorld(new THREE.Vector3(GRIP, 0, 0)));
      const hq = customer.qToLocal(card.group.getWorldQuaternion(new THREE.Quaternion()));
      customer.pose({ x: cu.x ?? CAFE.customer[0], z: cu.z ?? CAFE.customer[2], ry: cu.ry ?? Math.PI, visible: (cu.visible ?? true) && !town, lean: cu.lean ?? 0.03, right: { wrist, handQ: hq, hold: true, pole: [-0.35, -1, -0.1] } });
    }
    const ba = st.barista ?? {};
    barista.pose({ x: ba.x ?? CAFE.barista[0], z: ba.z ?? CAFE.barista[2], ry: ba.ry ?? 0, visible: (ba.visible ?? true) && !town });
    barista.setSmile(ba.smile); customer.setSmile(cu.smile);

    // ---- the code leaving the chip ----
    const chipW = card.group.localToWorld(card.chipAt.clone());
    const padW = reader.toWorld(FIELD_AT[0], FIELD_AT[1] + 1.6, FIELD_AT[2]);
    bits.visible = (st.code ?? 0) > 0 && card.group.visible;
    if (bits.visible) {
      for (let i = 0; i < 24; i++) { const u = ((i / 24) + t * 1.6) % 1; v.copy(chipW).lerp(padW, u); v.y += Math.sin(u * Math.PI) * 6; bits.setMatrixAt(i, m4.makeTranslation(v.x, v.y, v.z)); }
      bits.count = Math.round(24 * Math.min(1, st.code)); bits.instanceMatrix.needsUpdate = true;
    }

    // ---- camera ----
    const cm = st.cam;
    camera.fov = cm.fov ?? 40; camera.near = cm.near ?? 20; camera.far = cm.far ?? 20000;
    camera.position.set(...cm.pos);
    if (cm.up) camera.up.set(...cm.up); else camera.up.set(Math.sin(cm.roll ?? 0), Math.cos(cm.roll ?? 0), 0);
    camera.lookAt(...cm.look);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();

    const CL = (x, y, z) => P(card.group.localToWorld(v.set(x, y, z)));
    const RL = (x, y, z) => P(reader.toWorld(x, y, z));
    const anchors = {
      card: CL(0, 0, 0), chip: CL(CHIP.x, 0.4, CHIP.z), coil: CL(CARD.W / 2 - 3.6, 0, 6), coilCorner: CL(CARD.W / 2 - 3.6, 0, CARD.H / 2 - 3.6), coilEnd: CL(-CARD.W / 2 + 3.2, 0, -CARD.H / 2 + 15.2),
      screen: RL(0, RD.face + 2, (RD.screen.z0 + RD.screen.z1) / 2), lights: RL(0, RD.face + 2, RD.screen.z0 - 7), keys: RL(0, RD.face + 3, 40),
      reader: RL(0, 0, 0), fieldTop: RL(FIELD_AT[0], FIELD_AT[1] + 40, FIELD_AT[2]),
      shop: P(route.group.localToWorld(v.set(...route.top.shop))), net: P(route.group.localToWorld(v.set(...route.top.net))), bank: P(route.group.localToWorld(v.set(...route.top.bank))),
      packet: town ? P(route.at(st.route.u ?? 0)) : [0, 0, 0],
      customer: P(customer.group.localToWorld(v.set(0, 1600, 0))), barista: P(barista.group.localToWorld(v.set(0, 1600, 0))),
    };
    return { t, xray: see, anchors, bg: town ? 0x9cc4dc : PAL.void, shells: [card.body] };
  }
  return { scene, camera, update, reader, card, route };
}
