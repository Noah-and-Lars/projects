// The card reader: a made-up countertop payment terminal (no brand). Sizes in mm.
// Its own frame: the face (screen and keys) looks along +y, the printer end is -z, the card slot end +z.
// It sits tilted in a charging cradle. The screen is a picture drawn every frame (status bar, amount,
// "tap card", approved...), the four green lights above it are the contactless lights every reader has.
// The field: the reader's coil (under the screen) makes a magnetic field, drawn as loops of moving dashes.
import * as THREE from 'three';
import { PAL, partMaterial, printMaterial } from './materials.js';
import { Kit, blk, bx, cy, pipeGeo } from './geo.js';
import { glyphs } from './pixfont.js';

export const RD = { W: 78, L: 170, face: 12, screen: { x: 31, z0: -42, z1: 3 }, tilt: 0.52 };
export const FIELD_AT = [0, RD.face, (RD.screen.z0 + RD.screen.z1) / 2];       // the middle of the screen, where you tap
const SPX = 4;                                                                 // screen picture pixels per mm

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; }
const word = (g, str, x, y, s, col) => g.drawImage(glyphs(str, col), Math.round(x), Math.round(y), str.length * 8 * s, 8 * s);
const tw = (str, s) => str.length * 8 * s - s;
const centre = (g, str, y, s, col, W) => word(g, str, (W - tw(str, s)) / 2, y, s, col);

/** the screen picture. sc = { mode: 'off'|'pay'|'read'|'wait'|'ok', amount, t (seconds in this mode), clock } */
function drawScreen(g, W, H, sc) {
  const mode = sc.mode ?? 'pay', t = sc.t ?? 0;
  if (mode === 'off') { g.fillStyle = '#0c1016'; g.fillRect(0, 0, W, H); return; }
  const ok = mode === 'ok';
  g.fillStyle = ok ? '#1f9e4a' : '#f4f6f8'; g.fillRect(0, 0, W, H);
  // status bar: time, signal bars, wifi, battery
  g.fillStyle = ok ? '#17803a' : '#26303c'; g.fillRect(0, 0, W, 16);
  word(g, sc.clock ?? '10:42', 6, 4, 1, '#f4f6f8');
  for (let i = 0; i < 4; i++) { g.fillStyle = '#f4f6f8'; g.fillRect(W - 78 + i * 5, 12 - i * 2 - 2, 3, i * 2 + 2); }
  g.fillStyle = '#f4f6f8'; g.fillRect(W - 52, 4, 6, 2); g.fillRect(W - 54, 7, 10, 2); g.fillRect(W - 50, 10, 2, 2);
  g.fillRect(W - 34, 4, 22, 8); g.fillRect(W - 12, 6, 2, 4);
  g.fillStyle = ok ? '#17803a' : '#26303c'; g.fillRect(W - 32, 6, 18, 4);
  g.fillStyle = '#52e07a'; g.fillRect(W - 32, 6, 14, 4);
  const amount = sc.amount ?? '$5.50';
  if (mode === 'pay' || mode === 'read') {
    centre(g, 'TOTAL', 26, 1, '#6a7484', W);
    centre(g, amount, 40, 4, '#12151f', W);
    g.fillStyle = '#dde3ea'; g.fillRect(14, 80, W - 28, 2);
    // the wave sign, pulsing: "tap here"
    const cx = W / 2 - 34, cy = 118, k = mode === 'pay' ? Math.floor(t * 3) % 4 : 3;
    g.lineWidth = 5; g.strokeStyle = '#2b6fd6';
    for (let i = 0; i < 3; i++) { if (i >= k && mode === 'pay') continue; g.beginPath(); g.arc(cx, cy, 8 + i * 9, -0.8, 0.8); g.stroke(); }
    g.fillStyle = '#2b6fd6'; g.fillRect(cx - 4, cy - 4, 8, 8);
    word(g, mode === 'pay' ? 'TAP' : 'HOLD', cx + 38, 104, 2, '#12151f');
    word(g, 'CARD', cx + 38, 124, 2, '#12151f');
    if (mode === 'read') {
      g.fillStyle = '#dde3ea'; g.fillRect(24, 152, W - 48, 10);
      g.fillStyle = '#2b6fd6'; g.fillRect(24, 152, Math.round((W - 48) * Math.min(1, t / 0.4)), 10);
    } else centre(g, 'INSERT OR TAP', 156, 1, '#6a7484', W);
  } else if (mode === 'wait') {
    centre(g, 'CARD READ', 34, 2, '#12151f', W);
    centre(g, 'PLEASE WAIT', 62, 1, '#6a7484', W);
    for (let i = 0; i < 8; i++) {                       // a spinner of eight blocks
      const a = (i / 8) * Math.PI * 2, on = (Math.floor(t * 12) - i + 80) % 8;
      g.fillStyle = on < 3 ? '#2b6fd6' : '#c9d2dc';
      g.fillRect(Math.round(W / 2 + Math.cos(a) * 26 - 5), Math.round(124 + Math.sin(a) * 26 - 5), 10, 10);
    }
  } else if (ok) {
    // a big tick in a white circle, then the word
    g.fillStyle = '#f4f6f8'; g.beginPath(); g.arc(W / 2, 76, 40, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1f9e4a'; g.lineWidth = 12; g.lineCap = 'square'; g.beginPath();
    const k = Math.min(1, t / 0.15);
    g.moveTo(W / 2 - 20, 78); g.lineTo(W / 2 - 6, 92);
    if (k > 0.4) g.lineTo(W / 2 - 6 + 28 * (k - 0.4) / 0.6, 92 - 30 * (k - 0.4) / 0.6);
    g.stroke();
    centre(g, 'APPROVED', 134, 3, '#f4f6f8', W);
    centre(g, amount, 162, 1, '#d4f5df', W);
  }
}

function keyCanvas(label, kind) {
  const [c, g] = canvas(68, 32);
  const fill = kind === 'red' ? '#d8413a' : kind === 'yellow' ? '#f0c43a' : kind === 'green' ? '#3fae5a' : '#d3d6dc';
  g.fillStyle = fill; g.fillRect(0, 0, 68, 32);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 0, 68, 3);
  if (kind === 'red') { g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.moveTo(26, 8); g.lineTo(42, 24); g.moveTo(42, 8); g.lineTo(26, 24); g.stroke(); }
  else if (kind === 'yellow') { g.fillStyle = '#12151f'; g.beginPath(); g.moveTo(24, 16); g.lineTo(34, 8); g.lineTo(34, 24); g.fill(); g.fillRect(34, 13, 10, 6); }
  else if (kind === 'green') { g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.beginPath(); g.arc(34, 16, 8, 0, Math.PI * 2); g.stroke(); }
  else g.drawImage(glyphs(label, '#12151f'), 34 - 8, 8, 16, 16);
  return c;
}

export function buildReader() {
  const root = new THREE.Group();          // sits on the counter
  const dev = new THREE.Group(); root.add(dev);
  const k = new Kit();
  const { W, L } = RD, hw = W / 2, hl = L / 2, f = RD.face;
  // ---- the body: a slab with bevelled long edges, a printer hump at the top end ----
  k.add(PAL.body, blk(-hw + 3, hw - 3, -12, f, -hl, hl));
  k.add(PAL.body, blk(-hw, hw, -9, f - 3, -hl + 2, hl - 2));
  k.add(PAL.bodyMid, blk(-hw + 1, hw - 1, -12, -8, -hl + 4, hl - 4));                          // a lighter back shell
  k.add(PAL.body, blk(-hw, hw, f - 2, f + 9, -hl, -52));                                       // printer hump
  k.add(PAL.body, blk(-hw + 3, hw - 3, f + 9, f + 12, -hl + 3, -55));
  k.add(PAL.bodyMid, blk(-hw + 2, hw - 2, f + 11.4, f + 12.6, -hl + 6, -hl + 26));              // the paper lid's seam
  k.add(PAL.ink, blk(-29, 29, f + 11, f + 13, -60, -58));                                     // the paper slot
  k.add(PAL.paper, bx(56, 0.6, 22, 0, f + 15, -66, [0.55, 0, 0]));                            // a receipt sticking out
  for (let i = 0; i < 4; i++) k.add(0x8a909c, blk(-20, -20 + 30 - i * 6, f + 15.2 + 0.6 * i, f + 15.6 + 0.6 * i, -61 - i * 3.5, -60 - i * 3.5), null, 'ink');
  // the screen: a bezel raised 1 mm, the glass 1 mm above that
  k.add(0x15181f, blk(-RD.screen.x - 3, RD.screen.x + 3, f - 1, f + 1, RD.screen.z0 - 3, RD.screen.z1 + 3));
  // the card slot at the bottom end, and a rubber grip at the top end
  k.add(PAL.ink, blk(-30, 30, -2, 1, hl - 0.5, hl + 0.8));
  k.add(PAL.bodyLight, blk(-32, 32, 1.4, 2.4, hl - 0.5, hl + 0.8));
  // a speaker grille under the keys
  for (let i = 0; i < 5; i++) k.add(PAL.ink, blk(-14 + i * 7, -11 + i * 7, f - 0.5, f + 0.6, 79, 82));
  // a little power key on the side
  k.add(PAL.bodyLight, blk(hw - 0.5, hw + 1.2, 0, 6, -30, -18));
  const M = k.build(dev);

  // the screen picture (redrawn when it changes)
  const [sc, sg] = canvas(Math.round(RD.screen.x * 2 * SPX), Math.round((RD.screen.z1 - RD.screen.z0) * SPX));
  const screenMat = printMaterial(0x05070a, { front: sc, size: [RD.screen.x * 2, RD.screen.z1 - RD.screen.z0], axis: 'y', emissive: 0.3 });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(RD.screen.x * 2, 1, RD.screen.z1 - RD.screen.z0), screenMat);
  screen.position.set(0, f + 1.5, (RD.screen.z0 + RD.screen.z1) / 2); dev.add(screen);

  // the four contactless lights above the screen
  const lights = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(7, 1.6, 3), partMaterial(0x3a4a40));
    m.position.set(-16.5 + i * 11, f + 0.8, RD.screen.z0 - 7); dev.add(m); lights.push(m);
  }
  // the keys: 1-9, *, 0, #, then cancel (red), back (yellow), OK (green)
  const labels = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
  for (let i = 0; i < 15; i++) {
    const r = Math.floor(i / 3), c = i % 3, kind = i >= 12 ? ['red', 'yellow', 'green'][c] : 'grey';
    const col = kind === 'red' ? PAL.keyRed : kind === 'yellow' ? PAL.keyYellow : kind === 'green' ? PAL.keyGreen : PAL.key;
    const m = new THREE.Mesh(new THREE.BoxGeometry(17, 3, 8), printMaterial(col, { front: keyCanvas(labels[i] ?? '', kind), size: [17, 8], axis: 'y' }));
    m.position.set(-22 + c * 22, f + 1.2, 16 + r * 12.2 + (r === 4 ? 1.5 : 0)); dev.add(m);
  }
  // ---- the cradle it rests in: a heavy foot, a post, a tilted back that holds the reader, a cable ----
  const kc = new Kit();
  kc.add(PAL.ink, blk(-48, 48, 0, 16, -80, 78));
  kc.add(PAL.body, blk(-46, 46, 16, 18, -76, 74));
  kc.add(PAL.ink, blk(-34, 34, 0, 72, -84, -46));                                              // the post
  kc.add(PAL.ink, blk(-44, 44, 16, 32, 64, 76));                                               // the lip the reader stands on
  kc.add(0x52e07a, blk(30, 38, 18, 21, 50, 58), { emissive: 0.8 }, 'charge');
  kc.add(PAL.ink, pipeGeo([[0, 30, -84], [0, 8, -110], [10, 4, -200], [30, 4, -320]], 7));
  kc.build(root);
  const kb = new Kit();
  kb.add(PAL.ink, blk(-40, 40, -24, -12, -64, 80));                                            // the cradle's back, behind the reader
  kb.build(dev);
  dev.rotation.x = RD.tilt;
  dev.position.set(0, 34 + Math.sin(RD.tilt) * hl, 68 - Math.cos(RD.tilt) * hl);

  // ---- the magnetic field: the reader's coil (a ring under the screen) makes loops that come up
  // through the middle of the ring and go back down outside it, the textbook picture; dashes flow along them ----
  const field = new THREE.Group(); field.position.set(...FIELD_AT); dev.add(field);
  const A = 18, LOOPS = [8, 15, 24, 34], PLANES = 2, PER = 30;
  const N = LOOPS.length * PLANES * 2 * PER + 40;
  const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 1.5, 1.5), partMaterial(PAL.field, { emissive: 1 }), N);
  dash.frustumCulled = false; field.add(dash);
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  /** strength 0..1 (how much field shows), time: makes the dashes flow */
  function setField(strength, time) {
    field.visible = strength > 0.01;
    if (!field.visible) return;
    let n = 0;
    for (let j = 0; j < PLANES * 2; j++) {
      const ph = (j / (PLANES * 2)) * Math.PI * 2 + 0.25, ca = Math.cos(ph), sa = Math.sin(ph);
      LOOPS.forEach((rx, li) => {
        for (let i = 0; i < PER; i++) {
          // half an oval round the wire at radius A: up through the middle, over, and down outside
          const u = (i / PER + time * 0.3 * (1.2 - li * 0.2)) % 1, a = Math.PI * (1 - u);
          const rho = A + (Math.cos(a) < 0 ? Math.min(rx, A * 0.85) : rx) * Math.cos(a), h = rx * 1.35 * Math.sin(a);
          const sc = (0.45 + 0.55 * Math.sin(a)) * (1 - li * 0.16) * strength;
          p.set(rho * ca, h + 1.6, rho * sa); s.setScalar(Math.max(0.001, sc));
          dash.setMatrixAt(n++, m4.compose(p, q, s));
        }
      });
    }
    // the coil itself, a faint ring of light under the screen
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; p.set(Math.cos(a) * A, 1.0, Math.sin(a) * A); s.setScalar(0.8 * strength); dash.setMatrixAt(n++, m4.compose(p, q, s)); }
    dash.count = n; dash.instanceMatrix.needsUpdate = true;
  }
  setField(0, 0);

  let last = '';
  /** sc: the screen (see drawScreen); lit: how many of the four lights are on */
  function setScreen(scr, lit = 0) {
    const key = JSON.stringify([scr.mode, scr.amount, Math.floor((scr.t ?? 0) * 30)]);
    if (key !== last) { last = key; drawScreen(sg, sc.width, sc.height, scr); screenMat.userData.textures[0].needsUpdate = true; }
    lights.forEach((m, i) => { const on = i < lit; m.material.uniforms.uColor.value.set(on ? 0x6dff8a : 0x34403a); m.material.uniforms.uEmissive.value = on ? 0.9 : 0; });
  }
  /** a point on the reader's face (reader frame) -> world */
  const toWorld = (x, y, z) => { root.updateMatrixWorld(true); return dev.localToWorld(new THREE.Vector3(x, y, z)); };
  return { root, dev, screen, lights, setScreen, setField, toWorld, M };
}
