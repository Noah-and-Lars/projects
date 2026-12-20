// The cover picture: you on day 365, STANDING in the airport, seen from behind (never your face), flexing huge
// arms, with the title on top. Drawn with the same world, look and fonts as the video.
import * as THREE from 'three';
import { rb, group } from './geo.js';
import { shotAt } from './shots.js';
import { PLACE_AT } from './world.js';
import { text, textW, rr } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let ME = null;
function buildMe(parent) {
  const g = group(parent);
  const SK = '#e7ad85', HOOD = '#2a8f86', PANTS = '#2c3550', SHOE = '#f4f4f0', HAIR = '#3a2a20';
  // legs and shoes
  for (const s of [-1, 1]) { rb(0.17, 0.86, 0.2, PANTS, s * 0.12, 0.08, 0, g, 0.05); rb(0.16, 0.09, 0.3, SHOE, s * 0.12, 0, -0.04, g, 0.04); }
  // a big V-shaped back in a sleeveless hoodie (hood down), wide shoulders
  rb(0.5, 0.2, 0.3, PANTS, 0, 0.9, 0, g, 0.06);
  const torso = rb(0.64, 0.62, 0.34, HOOD, 0, 1.02, 0, g, 0.1); torso.scale.x = 1;
  rb(0.86, 0.2, 0.38, HOOD, 0, 1.5, 0, g, 0.09);
  rb(0.34, 0.12, 0.16, '#237a72', 0, 1.62, 0.12, g, 0.05);                 // the hood, down on the back
  // neck and the back of the head (hair only: no face)
  rb(0.14, 0.1, 0.14, SK, 0, 1.68, 0, g, 0.04);
  rb(0.26, 0.28, 0.27, SK, 0, 1.76, 0, g, 0.08);
  rb(0.27, 0.17, 0.28, HAIR, 0, 1.88, 0.005, g, 0.07);
  rb(0.27, 0.12, 0.1, HAIR, 0, 1.8, 0.1, g, 0.04);
  for (const s of [-1, 1]) rb(0.04, 0.08, 0.06, SK, s * 0.14, 1.79, -0.01, g, 0.02);   // ears
  // arms: a double-biceps flex (upper arms out sideways, forearms up), huge
  for (const s of [-1, 1]) {
    const sh = group(g, s * 0.46, 1.56, 0);
    rb(0.26, 0.26, 0.28, SK, 0, -0.13, 0, sh, 0.1).scale.set(1, 1, 1);              // shoulder ball
    const up = rb(0.42, 0.24, 0.26, SK, s * 0.22, -0.12, 0, sh, 0.1);               // upper arm, sideways
    rb(0.2, 0.17, 0.2, SK, s * 0.2, 0.06, 0, sh, 0.08);                             // the biceps peak
    const fo = rb(0.19, 0.42, 0.2, SK, s * 0.42, -0.05, 0, sh, 0.08);               // forearm, straight up
    rb(0.2, 0.07, 0.21, '#f4f4f0', s * 0.42, 0.26, 0, sh, 0.03);                    // wrist tape
    rb(0.15, 0.15, 0.16, SK, s * 0.42, 0.33, 0, sh, 0.06);                          // fist
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

export function renderCover(ctx, world) {
  const { renderer, stage } = world;
  const S = shotAt(13.4);
  stage.apply(S);
  stage.hands.H.R.root.visible = false; stage.hands.H.L.root.visible = false;
  const air = stage.W.P.airport.g;
  stage.W.P.airport.P.forEach((p) => { p.p.visible = false; }); stage.W.P.airport.bag.visible = false;
  if (!ME) ME = buildMe(air);
  ME.visible = true; ME.position.set(0, 0, -0.6);
  // the camera behind you, a little low, looking up at your back and out through the windows
  const O = V(...PLACE_AT.airport);
  stage.camera.position.copy(O).add(V(0.25, 1.0, 2.6));
  stage.camera.lookAt(O.clone().add(V(0, 2.2, -2)));
  stage.camera.fov = 62; stage.camera.updateProjectionMatrix();
  // a soft light from behind the camera so your back and arms are not just a silhouette against the windows
  const fill = new THREE.PointLight('#fff1e0', 9 * Math.PI, 9, 1.2); fill.position.copy(O).add(V(0.6, 2.2, 3.2)); stage.scene.add(fill);
  // the blue whale, high in the sky outside, on its way down
  const wh = stage.W.whale; wh.g.visible = true; wh.g.position.set(-1.2, 8.5, -9); wh.g.rotation.set(0.25, Math.PI / 2 + 0.35, -0.15);
  wh.fins.forEach((pv, i) => pv.rotation.set(0, 0, (i ? -1 : 1) * 0.3));
  renderer.render(stage.scene, stage.camera);
  stage.scene.remove(fill); wh.g.visible = false; wh.g.rotation.set(0, 0, 0);
  ME.visible = false; stage.W.P.airport.P.forEach((p) => { p.p.visible = true; }); stage.W.P.airport.bag.visible = true;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.filter = 'saturate(1.08)';
  ctx.drawImage(renderer.domElement, 0, 0, 1080, 1920); ctx.filter = 'none';
  const vg = ctx.createRadialGradient(540, 960, 420, 540, 960, 1150); vg.addColorStop(0, 'rgba(10,6,16,0)'); vg.addColorStop(1, 'rgba(10,6,16,0.3)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, 1080, 1920);
  // the title, inside the middle 3:4 that the profile grid shows (y 240-1680)
  const X = 540, y = 1230, INK = '#15172a';
  const l1 = 'POV: you do', l2 = '1,000 push-ups', l3 = 'a day for a year';
  const w2 = textW(ctx, l2, 100, 900), w = Math.max(w2 + 40, textW(ctx, l3, 70, 800)) + 80;
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  rr(ctx, X - w / 2, y, w, 345, 34, 'rgba(18,20,38,0.88)'); ctx.shadowColor = 'transparent';
  text(ctx, l1, X, y + 72, { size: 70, weight: 800, color: '#fff' });
  rr(ctx, X - w2 / 2 - 20, y + 120, w2 + 40, 112, 20, '#38e1ff');
  text(ctx, l2, X, y + 178, { size: 100, weight: 900, color: INK });
  text(ctx, l3, X, y + 282, { size: 70, weight: 800, color: '#fff' });
}
