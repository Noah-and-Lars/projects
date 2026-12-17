// Puts a shot state (shots.js) onto the 3D world: which room shows, its lights, the bar, the squatting
// gym-goer, the whiteboard graph, your day-365 body, the camera, your hands and what they hold.
import * as THREE from 'three';
import { buildFlat, barbellMesh } from './flat.js';
import { buildHands } from './hands.js';
import { M } from './geo.js';
import { clamp } from './kit.js';
import { camQ, GRAPH, boardUV } from './shots.js';

export function buildStage(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');
  const camera = new THREE.PerspectiveCamera(80, 1080 / 1920, 0.02, 60);
  camera.rotation.order = 'YXZ';
  const F = buildFlat(scene);
  const hands = buildHands(scene);
  const bar = barbellMesh(scene); bar.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const phoneCtx = hands.P.phone.cv.getContext('2d');
  const boardCtx = F.gym.board.cv.getContext('2d');
  let lastGraph = '';
  const FOV = { bench1: 88, bench3: 88, bench6: 88, reset: 88, pull: 92, curl: 80, bed: 76, board: 78, payoff: 82 };

  function apply(S) {
    F.bed.g.visible = S.room === 'bed';
    F.gym.g.visible = S.room === 'gym';
    const Lb = S.light.bed, Lg = S.light.gym;
    if (Lb) {
      const L = F.bed.L;
      L.hemi.intensity = Lb.hemi; L.hemi.color.set(Lb.hemiSky); L.hemi.groundColor.set(Lb.hemiGround);
      L.moon.intensity = Lb.moon * Math.PI; L.lamp.intensity = Lb.lamp * Math.PI; L.fill.intensity = Lb.fill * Math.PI;
    }
    hands.P.phone.light.intensity = (S.light.phone ?? 0) * Math.PI;
    if (Lg) { const L = F.gym.L; L.hemi.intensity = Lg.hemi; L.sun.intensity = Lg.sun * Math.PI; L.fill.intensity = Lg.fill * Math.PI; L.spot.intensity = Lg.spot * Math.PI; }
    // the bar
    const bp = S.props.barbell;
    bar.visible = !!bp && S.room === 'gym';
    if (bp) { bar.position.copy(bp.pos); bar.quaternion.copy(bp.quat); bar.plates(S.plates ?? 2); }
    // the gym-goer squatting in the corner
    F.gym.guy.pose(clamp(S.squat ?? 0.6));
    // the whiteboard: redraw only when the drawing changes
    const gkey = `${S.graph.draw.toFixed(3)}|${S.graph.circ.toFixed(3)}`;
    if (gkey !== lastGraph) { drawBoard(boardCtx, S.graph); F.gym.board.tex.needsUpdate = true; lastGraph = gkey; }
    F.gym.lying.visible = !!S.lying;
    if (S.lying) F.gym.lying.scale.set(1 + 0.45 * (S.arm - 1), 1 + 0.5 * (S.arm - 1), 1);
    // your day-365 body
    const me = F.gym.me;
    me.g.visible = !!S.me;
    if (S.me) {
      me.g.position.copy(S.me.pos).sub(F.gym.g.position); me.g.rotation.set(0, S.me.yaw, 0);
      me.up.position.y = -0.12;
      me.legs.forEach((l, i) => { l.rotation.set(0.0, 0, (i ? 1 : -1) * 0.06 * S.me.wobble * Math.sin(S.t * 40)); });
    }
    // camera
    const cam = S.cam;
    if (cam) { camera.position.copy(cam.pos); camera.quaternion.copy(camQ(cam)); camera.fov = S.fov ?? FOV[S.scene.id] ?? 80; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
    hands.pose(S);
    if (S.phoneUI) { drawPhone(phoneCtx, S.phoneUI); hands.P.phone.tex.needsUpdate = true; }
    // screen anchors for labels (pixels on the 1080 x 1920 frame)
    const anchors = {};
    if (S.ouchAt) {
      const p = hands.acheWorld?.(S.ouchAt);
      if (p) { const v = p.clone().project(camera); anchors.ouch = [(v.x + 1) / 2 * 1080, (1 - v.y) / 2 * 1920]; }
    }
    return anchors;
  }
  return { scene, camera, apply, F, hands };
}

// the whiteboard: "MY BENCH (kg)" with months 1-6; the last line (month 5 -> 6, down) is drawn by the marker
function drawBoard(c, gr) {
  const W = c.canvas.width, H = c.canvas.height;
  c.fillStyle = '#f7f8fa'; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(120,140,170,0.12)'; c.fillRect(20, 20, W - 40, 6);
  const P = (m, kg) => { const [u, v] = boardUV(m, kg); return [u * W, v * H]; };
  const pen = (col, w) => { c.strokeStyle = col; c.fillStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; };
  pen('#1f3f8f', 5);
  c.font = '800 46px Inter'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('MY BENCH', 40, 58);
  c.font = '700 30px Inter'; c.fillStyle = '#5a6475'; c.fillText('(kg)', 290, 62);
  // axes
  pen('#2b2f38', 4);
  const [x0] = P(1, 40), [, yb] = P(1, 40);
  c.beginPath(); c.moveTo(x0 - 40, 105); c.lineTo(x0 - 40, yb + 8); c.lineTo(W - 40, yb + 8); c.stroke();
  c.font = '700 26px Inter'; c.fillStyle = '#2b2f38'; c.textAlign = 'center';
  for (let m = 1; m <= 6; m++) { const [x] = P(m, 40); c.fillText(`M${m}`, x, yb + 36); }
  c.textAlign = 'right'; for (const kg of [40, 50, 60, 70]) { const [, y] = P(1, kg); c.fillText(String(kg), x0 - 50, y); }
  // months 1-5, blue
  pen('#1f3f8f', 7);
  c.beginPath(); for (let m = 1; m <= 5; m++) { const [x, y] = P(m, GRAPH[m - 1]); m === 1 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
  for (let m = 1; m <= 5; m++) { const [x, y] = P(m, GRAPH[m - 1]); c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fill(); }
  c.font = '800 30px Inter'; c.textAlign = 'center';
  const [xm4, ym4] = P(4, GRAPH[3]); c.fillText('67!', xm4, ym4 - 34);
  // month 6, red, drawn now
  if (gr.draw > 0) {
    pen('#d62d2d', 7);
    const [xa, ya] = P(5, GRAPH[4]), [xb, yb2] = P(6, GRAPH[5]);
    const x = xa + (xb - xa) * gr.draw, y = ya + (yb2 - ya) * gr.draw;
    c.beginPath(); c.moveTo(xa, ya); c.lineTo(x, y); c.stroke();
    if (gr.draw >= 1) { c.beginPath(); c.arc(xb, yb2, 9, 0, Math.PI * 2); c.fill(); c.font = '800 34px Inter'; c.fillText('55', xb, yb2 + 50); }
    if (gr.circ > 0) { c.lineWidth = 5; c.beginPath(); c.ellipse(xb, yb2 + 10, 0.04 * W, 0.055 * H, 0, -Math.PI / 2, -Math.PI / 2 + gr.circ * Math.PI * 2); c.stroke(); }
    if (gr.circ >= 1) { c.font = '900 64px Inter'; c.fillText('?!', xb - 70, yb2 + 80); }
  }
}

// the phone screen at night: the time, and a sleep line
function drawPhone(c, ui) {
  const W = 300, H = 620;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d2148'); g.addColorStop(1, '#3a2b55');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '600 22px Inter'; c.globalAlpha = 0.85; c.fillText('Wednesday', W / 2, 92); c.globalAlpha = 1;
  c.font = '800 104px Inter'; c.fillText(ui.time, W / 2, 180);
  c.font = '700 30px Inter'; c.fillText('AM', W / 2, 250);
  c.fillStyle = 'rgba(255,255,255,0.14)'; c.beginPath(); c.roundRect(28, 400, 244, 110, 22); c.fill();
  c.fillStyle = '#ffd23f'; c.font = '700 24px Inter'; c.fillText('Sleep', W / 2, 432);
  c.fillStyle = '#fff'; c.font = '800 34px Inter'; c.fillText('still awake', W / 2, 478);
}
