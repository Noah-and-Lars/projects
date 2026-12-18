// Puts a moment onto the 3D world: lights, the camera, your chair, the flying papers / books / door,
// everyone's pose (looking at you, wide eyes, hair blown flat), the teacher, the sneeze effects,
// the car alarm lights outside, and your hands.
import * as THREE from 'three';
import { buildRoom, ROOM, DOOR } from './room.js';
import { pose } from './people.js';
import { buildHands } from './hands.js';
import { M, GLOW } from './geo.js';
import { camQ, teacherAt, VIS, EYE } from './shots.js';
import { BLASTS, POWER, TEACHER, ROLL, CUES } from './timeline.js';
import { clamp, lerp, seg, ease, easeOut, easeIO, bump, hash } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;
const MOUTH = EYE.clone().add(V(0, -0.1, -0.12));      // where the sneeze comes from
const FWD = V(0, -0.08, -1).normalize();
// when blast b's air front reaches point p (visual speed)
const arrive = (b, p) => BLASTS[b] + p.distanceTo(MOUTH) / VIS;

// ---------- flying things: a list of kicks, each a new start from wherever it was ----------
function kicksFor(item) {
  const out = [];
  BLASTS.forEach((b, i) => {
    const d = item.rest.distanceTo(MOUTH);
    // sneeze 1 only lifts the papers on your own desk; sneeze 2 sends every paper and the nearest books; sneeze 3 everything
    if (i === 0 && (item.kind === 'book' || d > 1.2)) return;
    if (i === 1 && item.kind === 'book' && d > 3.2) return;
    const dir = item.rest.clone().sub(MOUTH).setY(0).normalize();
    const h = hash(item.seed * 3.3 + i);
    const sp = 7 / (1 + 0.22 * d) * (0.8 + 0.4 * h) * POWER[i];
    out.push({ t: arrive(i, item.rest), v: dir.multiplyScalar(sp).add(V(0, ((item.kind === 'paper' ? 3.0 : 2.6) + 2.4 * hash(item.seed + i * 7)) * Math.min(1, 0.3 + 0.7 * POWER[i]), 0)), spin: V(hash(item.seed + 11 + i) - 0.5, hash(item.seed + 21 + i) - 0.5, hash(item.seed + 31 + i) - 0.5).multiplyScalar(item.kind === 'paper' ? 14 : 10) });
  });
  return out;
}
const floorY = (item) => (item.kind === 'paper' ? 0.004 + (item.seed % 20) * 0.003 : 0.02 + (item.seed % 7) * 0.003);   // a few mm apart, so papers on the floor never flicker
function fly(item, p, k, dt) {
  const f = floorY(item);
  if (item.kind === 'paper') {
    const kh = 1.3, kv = 2.6, vt = 0.32;
    const pos = V(p.x + (k.v.x / kh) * (1 - Math.exp(-kh * dt)), p.y + (k.v.y / kv) * (1 - Math.exp(-kv * dt)) - vt * dt + 0.05 * Math.sin(dt * 7 + item.seed), p.z + (k.v.z / kh) * (1 - Math.exp(-kh * dt)));
    pos.x += 0.12 * Math.sin(dt * 3.1 + item.seed) * (1 - Math.exp(-dt));
    const landed = pos.y <= f;
    return { pos, landed };
  }
  const kb = 1.0, tl = (k.v.y + Math.sqrt(k.v.y * k.v.y + 19.6 * Math.max(0, p.y - f))) / 9.8;
  const ta = Math.min(dt, tl);
  const pos = V(p.x + (k.v.x / kb) * (1 - Math.exp(-kb * ta)), p.y + k.v.y * ta - 4.9 * ta * ta, p.z + (k.v.z / kb) * (1 - Math.exp(-kb * ta)));
  if (dt > tl) { const vx = k.v.x * Math.exp(-kb * tl), vz = k.v.z * Math.exp(-kb * tl), s = (1 - Math.exp(-5 * (dt - tl))) / 5; pos.x += vx * s; pos.z += vz * s; }
  return { pos, landed: dt >= tl, tl };
}
function placeLoose(item, t) {
  if (!item.kicks) item.kicks = kicksFor(item);
  let p = item.rest.clone(), yaw = item.yaw, rot = V(0, 0, 0), air = 0, pos = p;
  for (let i = 0; i < item.kicks.length; i++) {
    const k = item.kicks[i];
    if (t < k.t) break;
    const end = i + 1 < item.kicks.length ? Math.min(t, item.kicks[i + 1].t) : t;
    const dt = end - k.t;
    const r = fly(item, p, k, dt);
    pos = r.pos; pos.y = Math.max(pos.y, floorY(item));
    pos.x = clamp(pos.x, ROOM.x0 + 0.15, ROOM.x1 - 0.15); pos.z = clamp(pos.z, ROOM.z0 + 0.15, ROOM.z1 - 0.2);
    const flyT = item.kind === 'book' && r.tl !== undefined ? Math.min(dt, r.tl) : dt;
    air = item.kind === 'paper' ? clamp((pos.y - floorY(item)) / 0.25) : (r.landed ? 1 - ease(seg(dt - r.tl, 0, 0.15)) : 1);
    rot = k.spin.clone().multiplyScalar(flyT);
    yaw = item.yaw + k.spin.y * flyT * 0.6;
    p = pos.clone();
  }
  item.m.position.copy(pos);
  item.m.rotation.set(rot.x * air, yaw, rot.z * air, 'YXZ');
}

export function buildStage(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#bcd9f0');
  const camera = new THREE.PerspectiveCamera(70, 1080 / 1920, 0.03, 200);
  camera.rotation.order = 'YXZ';
  const R = buildRoom(scene);
  const hands = buildHands(scene);
  // light: soft daylight fill, the sun through the left windows, ceiling lamps
  scene.add(new THREE.HemisphereLight('#fff8ee', '#c8baa0', 2.1));
  const sun = new THREE.DirectionalLight('#fff1d8', 1.05 * Math.PI);
  sun.position.set(-14, 9, -3); sun.target.position.set(0, 0, -2); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -6, near: 2, far: 40 }); sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
  for (const z of [-5, -1, 3]) { const l = new THREE.PointLight('#fff5e6', 0.35 * PI, 7, 1.6); l.position.set(0, 2.4, z); scene.add(l); }
  const myChair = R.chairs.find((c) => c.x === 0 && c.z === 0);

  function apply(S) {
    const t = S.t, cam = S.cam;
    camera.position.copy(cam.pos); camera.quaternion.copy(camQ(cam)); camera.updateMatrixWorld();
    myChair.g.position.z = S.roll; myChair.g.rotation.y = 0.6 * S.cam.yaw;
    // flying papers and books
    for (const it of R.loose) placeLoose(it, t);
    // the door: blown off its hinges by sneeze 3, out into the corridor
    {
      const ta = arrive(2, V(DOOR.x, 1, DOOR.z0 + 0.5)), dt = t - ta;
      if (dt <= 0) { R.door.position.set(DOOR.x, 0, DOOR.z0); R.door.rotation.set(0, 0, 0); }
      else {
        const tl = 0.62, a = Math.min(dt, tl);
        R.door.position.set(Math.min(DOOR.x + 5.2 * (1 - Math.exp(-1.2 * a)) / 1.2 * 1.3, 7.4), Math.max(0, 1.4 * a - 4.9 * a * a), DOOR.z0 - 1.6 * (1 - Math.exp(-1.5 * a)));
        R.door.rotation.set(0.0, -2.4 * a, -1.6 * ease(Math.min(1, a / tl)));
      }
    }
    // the students
    const camP = cam.pos;
    R.students.forEach((s, i) => {
      const P = s.P, head = P.root.position.clone().add(V(0, 1.15, 0));
      const d = camP.clone().sub(head);
      let yaw = Math.atan2(-d.x, -d.z);
      if (Math.abs(yaw) > 2.4) yaw = (s.c === 0 ? -1 : s.c === 2 ? 1 : (i % 2 ? 1 : -1)) * Math.abs(yaw);   // turn round over the shoulder away from the wall
      const look = ease(seg(t, 2.9 + 0.11 * i, 3.4 + 0.11 * i));
      // sneeze 1 only ruffles the hair of the kids nearest you; sneeze 2 blows everyone's flat
      const near = clamp(1.6 - head.distanceTo(MOUTH) / 2.5), ta = arrive(0, head), tb = arrive(1, head);
      const blown = 0.35 * near * ease(seg(t, ta, ta + 0.12)) * (1 - ease(seg(t, tb, tb + 0.12))) + ease(seg(t, tb, tb + 0.12));
      const push = BLASTS.reduce((acc, b, k) => acc + POWER[k] * bump(t, arrive(k, head), arrive(k, head) + 0.08, arrive(k, head) + 0.25, arrive(k, head) + 0.7), 0);
      const shield = BLASTS.reduce((acc, b, k) => (k === 0 ? acc : Math.max(acc, bump(t, arrive(k, head) - 0.05, arrive(k, head) + 0.1, arrive(k, head) + 0.8, arrive(k, head) + 1.3))), 0);
      const tw = clamp(yaw * 0.5, -1.25, 1.25), twist = tw * look, hy = clamp(yaw - tw, -1.45, 1.45) * look;
      const surprise = Math.max(0.25 * look, 0.6 * ease(seg(t, ta, ta + 0.15)), blown);
      const arms = [0, 1].map(() => ({ sh: [lerp(0.45, 2.3, shield), lerp(0.08, 0.35, shield)], el: lerp(1.0, 1.2, shield) }));
      const wind = head.clone().sub(MOUTH), windYaw = Math.atan2(wind.x, wind.z) - (twist + hy);   // wind direction seen from the head
      pose(P, { twist, headYaw: hy, headPitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) * 0.6 * look, lean: -0.3 * push, surprise, blow: blown, windYaw, arms });
    });
    // the teacher
    {
      const T = R.teacher, at = teacherAt(t);
      const d = camP.clone().sub(at.pos.clone().add(V(0, 1.6, 0)));
      const face = Math.atan2(-d.x, -d.z);
      const turn = ease(seg(t, TEACHER.turn, TEACHER.turn + 0.5));
      T.root.position.copy(at.pos);
      T.root.rotation.y = lerp(0, face, turn);
      const head = at.pos.clone().add(V(0, 1.7, 0));
      const blown = ease(seg(t, arrive(1, head), arrive(1, head) + 0.12));             // too far for sneeze 1
      const push = BLASTS.reduce((acc, b, k) => acc + (k === 0 ? 0 : POWER[k]) * bump(t, arrive(k, head), arrive(k, head) + 0.1, arrive(k, head) + 0.3, arrive(k, head) + 0.9), 0);
      const write = t < TEACHER.turn ? 1 : 0;
      const offer = seg(t, TEACHER.offer - 0.6, TEACHER.offer) * (1 - seg(t, 23.95, 24.15));
      const duck = ease(seg(t, 23.95, 24.25));                                          // you go "ah... ah..." again: the teacher ducks
      const shake = 0.05 * Math.sin(t * 43) * offer + 0.03 * Math.sin(t * 29) * offer;
      const hands = Math.max(bump(t, 5.6, 6.0, 9.2, 9.6) + bump(t, 9.9, 10.2, 10.3, 10.6), duck);    // hands up: "whoa"
      const armR = write ? { sh: [2.55 + 0.08 * Math.sin(t * 6), 0.15], el: 0.35 + 0.15 * Math.sin(t * 9) } : offer > 0 ? { sh: [lerp(0.2, 1.2, offer) + shake, 0.05], el: lerp(0.3, 0.15, offer) } : { sh: [lerp(0.15, 2.4, hands), lerp(0.1, 0.5, hands)], el: lerp(0.25, 0.8, hands) };
      const armL = { sh: [lerp(0.15, 2.4, hands) + (write ? 0.3 : 0), lerp(0.1, 0.5, hands)], el: lerp(0.25, 0.8, hands) + (write ? 0.9 : 0) };
      const tw = at.pos.clone().sub(MOUTH);
      pose(T, { windYaw: Math.atan2(tw.x, tw.z) - T.root.rotation.y, lean: -0.35 * push + 0.04 * offer + 0.45 * duck, headPitch: write ? -0.05 : -0.08 * offer, headYaw: write ? 0.4 * bump(t, 2.9, 3.2, 3.5, 3.8) : 0, surprise: Math.max(blown, 0.3 * turn, duck), blow: blown, arms: [armL, armR], walk: at.walking ? t * 9 : 0, walkAmp: at.walking ? 1 : 0 });
    }
    // the sneeze effects
    let ri = 0, pi = 0, li = 0;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    BLASTS.forEach((b, bi) => {
      const dt = t - b;
      const big = [0.45, 1.0, 1.5][bi], np = [55, 140, 190][bi], nl = [6, 22, 36][bi];   // small, bigger, huge
      for (let k = 0; k < 3; k++) {
        const ring = R.rings[ri++], d = dt - 0.06 * k;
        ring.visible = d > 0 && d < 0.75;
        if (!ring.visible) continue;
        const dist = VIS * d * (1 - 0.25 * d);
        ring.position.copy(MOUTH).addScaledVector(FWD, 0.3 + dist);
        ring.quaternion.setFromUnitVectors(V(0, 0, 1), FWD);
        ring.scale.setScalar((0.12 + 0.42 * dist) * big);
        ring.material.opacity = 0.55 * (1 - seg(d, 0.2, 0.75)) * (k === 0 ? 1 : 0.6) * (bi === 0 ? 0.6 : 1);
      }
      for (let j = 0; j < 190; j++) {
        if (pi >= R.puffs.count) break;
        const h1 = hash(j * 1.7 + bi * 50), h2 = hash(j * 3.1 + bi * 70), h3 = hash(j * 5.3 + bi * 90);
        const d = dt - 0.1 * h3 * h3;
        if (j >= np || d <= 0 || d > 1.5) { m4.makeScale(0, 0, 0); R.puffs.setMatrixAt(pi++, m4); continue; }
        const a = h1 * PI * 2, c = 0.42 * Math.sqrt(h2) * big;
        const dir = V(Math.cos(a) * c, Math.sin(a) * c * 0.8, -1).normalize().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, -1), FWD));
        const s0 = (7 + 11 * h3) * big, kd = 2.0;
        const pos = MOUTH.clone().addScaledVector(dir, (s0 / kd) * (1 - Math.exp(-kd * d))).add(V(0, -0.25 * d * d, 0));
        const r = (0.008 + 0.02 * h2) * (1 - seg(d, 0.6, 1.5)) * (1 + 0.8 * seg(d, 0, 0.6));
        m4.compose(pos, q.identity(), sc.set(r, r, r)); R.puffs.setMatrixAt(pi++, m4);
      }
      for (let j = 0; j < 36; j++) {
        if (li >= R.lines.count) break;
        const h1 = hash(j * 2.9 + bi * 33), h2 = hash(j * 7.7 + bi * 44), d = dt - 0.08 * hash(j * 4.4 + bi);
        if (j >= nl || d <= 0 || d > 0.5) { m4.makeScale(0, 0, 0); R.lines.setMatrixAt(li++, m4); continue; }
        const a = h1 * PI * 2, rr = 0.15 + 0.5 * h2;
        const pos = MOUTH.clone().add(V(Math.cos(a) * rr, Math.sin(a) * rr * 0.7, 0)).addScaledVector(FWD, 0.5 + 16 * d);
        q.setFromUnitVectors(V(0, 0, 1), FWD);
        m4.compose(pos, q, sc.set(1, 1, 0.9 * (1 - seg(d, 0.3, 0.5)))); R.lines.setMatrixAt(li++, m4);
      }
    });
    m4.makeScale(0, 0, 0);
    while (pi < R.puffs.count) R.puffs.setMatrixAt(pi++, m4);           // unused ones: hidden
    while (li < R.lines.count) R.lines.setMatrixAt(li++, m4);
    R.puffs.instanceMatrix.needsUpdate = true; R.lines.instanceMatrix.needsUpdate = true;
    // car alarms outside: indicators blinking orange (small lights, not the screen)
    const on = t >= CUES.alarms && Math.floor((t - CUES.alarms) * 2.6) % 2 === 0;
    for (const l of R.alarm) l.material = on ? GLOW('#ffb030') : M('#7a5a20');
    // your hands
    hands.pose(S);
  }
  return { scene, camera, apply, R, hands };
}
