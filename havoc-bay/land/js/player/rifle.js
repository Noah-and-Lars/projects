// The soldier's rifle: real bullets (speed, drag, drop), zeroed at 100 m, aiming down sights,
// recoil, sway, magazine and reloads, and a first-person model drawn in the viewmodel pass.

import * as THREE from 'three';
import { mergeGeometries } from '../../lib/BufferGeometryUtils.js';
import { clamp, lerp, approach, damp } from '../core/mathx.js';
import { GRAVITY } from '../core/physics.js';

export const RIFLE = {
  muzzleVelocity: 900,
  drag: 0.00085,
  rpm: 750,
  magazine: 30,
  reserve: 210,
  reload: 2.3,
  reloadEmpty: 2.9,
  zero: 100,
  aimTime: 0.2,
  aimFovScale: 0.55,
  hipSpread: 0.011,
  hipMoveSpread: 0.022,
  aimSpread: 0.0004,
  aimMoveSpread: 0.004,
  airSpread: 0.05,
  kickHip: 0.0105,
  kickAim: 0.0075,
  kickKeep: 0.35,
  recoverRate: 7,
  tracerEvery: 5,
  maxLife: 3,
};

const SIM_DT = 1 / 60;

const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _p = new THREE.Vector3();
const _euler = new THREE.Euler();

// Simulates a shot fired at `angle` (radians up) and returns its height at `range` metres.
function heightAtRange(angle, range) {
  let x = 0;
  let y = 0;
  let vx = Math.cos(angle) * RIFLE.muzzleVelocity;
  let vy = Math.sin(angle) * RIFLE.muzzleVelocity;
  while (x < range) {
    const px = x;
    const py = y;
    vy -= GRAVITY * SIM_DT;
    const sp = Math.hypot(vx, vy);
    const k = 1 - RIFLE.drag * sp * SIM_DT;
    vx *= k;
    vy *= k;
    x += vx * SIM_DT;
    y += vy * SIM_DT;
    if (x >= range) {
      const t = (range - px) / (x - px);
      return py + (y - py) * t;
    }
  }
  return y;
}

function zeroAngle(range) {
  let lo = 0;
  let hi = 0.01;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (heightAtRange(mid, range) < 0) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}

// Box part for the viewmodel: [w, h, d, x, y, z, color, rx].
function part(list, w, h, d, x, y, z, color, rx) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx) {
    g.rotateX(rx);
  }
  g.translate(x, y, z);
  list.push({ g, color });
}

// A square-section box from point `a` to point `b`.
function limb(list, a, b, thick, color) {
  const va = new THREE.Vector3(a[0], a[1], a[2]);
  const vb = new THREE.Vector3(b[0], b[1], b[2]);
  const len = va.distanceTo(vb);
  const g = new THREE.BoxGeometry(thick, thick, len);
  const q = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    vb.clone().sub(va).normalize(),
  );
  g.applyQuaternion(q);
  const mid = va.add(vb).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  list.push({ g, color });
}

function cyl(list, r, len, x, y, z, color, open) {
  const g = new THREE.CylinderGeometry(r, r, len, 12, 1, !!open);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  list.push({ g, color });
}

function buildViewmodel() {
  const parts = [];
  const metal = 0x26282a;
  const poly = 0x3b3a33;
  const glove = 0x4a4b3a;
  const sleeve = 0x5b6146;
  // Optic centre line is at y = 0 so aiming lines it up with the screen centre.
  cyl(parts, 0.021, 0.11, 0, 0, -0.1, 0x1c1d1e, true);
  part(parts, 0.026, 0.03, 0.06, 0, -0.033, -0.1, metal);
  part(parts, 0.05, 0.07, 0.34, 0, -0.072, -0.06, metal);
  part(parts, 0.058, 0.062, 0.26, 0, -0.07, -0.34, poly);
  cyl(parts, 0.0105, 0.22, 0, -0.066, -0.57, metal);
  cyl(parts, 0.015, 0.055, 0, -0.066, -0.7, 0x161616);
  part(parts, 0.03, 0.17, 0.07, 0, -0.17, -0.12, poly, 0.22);
  part(parts, 0.032, 0.11, 0.045, 0, -0.14, 0.05, poly, -0.35);
  part(parts, 0.046, 0.085, 0.24, 0, -0.08, 0.21, poly);
  // Gloved hands, and forearms running off the bottom corners of the screen.
  part(parts, 0.07, 0.06, 0.1, -0.005, -0.105, -0.33, glove);
  limb(parts, [-0.02, -0.12, -0.3], [-0.26, -0.42, 0.02], 0.075, sleeve);
  part(parts, 0.065, 0.075, 0.08, 0.01, -0.15, 0.04, glove);
  limb(parts, [0.02, -0.16, 0.06], [0.2, -0.45, 0.28], 0.085, sleeve);

  const geos = [];
  const c = new THREE.Color();
  for (const p of parts) {
    const g = p.g;
    if (g.index) {
      // CylinderGeometry and BoxGeometry are both indexed; keep them that way.
    }
    g.deleteAttribute('uv');
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    c.set(p.color);
    for (let i = 0; i < n; i++) {
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geos.push(g);
  }
  const merged = mergeGeometries(geos, false);
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.65,
    metalness: 0.25,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(merged, mat);

  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xffc070,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const flashGeo = new THREE.PlaneGeometry(0.16, 0.16);
  const flash = new THREE.Group();
  const f1 = new THREE.Mesh(flashGeo, flashMat);
  const f2 = new THREE.Mesh(flashGeo, flashMat);
  f2.rotation.y = Math.PI / 2;
  const f3 = new THREE.Mesh(flashGeo, flashMat);
  f3.rotation.x = Math.PI / 2;
  flash.add(f1, f2, f3);
  flash.position.set(0, -0.066, -0.76);
  flash.visible = false;
  mesh.add(flash);
  return { mesh, flash };
}

const HIP_POS = new THREE.Vector3(0.15, -0.13, -0.32);
// Muzzle flash size and brightness while aiming (1 = same as from the hip).
const FLASH_AIM_SCALE = 0.32;
const FLASH_AIM_OPACITY = 0.6;
const AIM_POS = new THREE.Vector3(0, 0, -0.27);

export class Rifle {
  constructor(graphics, physics, fx, audio) {
    this.g = graphics;
    this.physics = physics;
    this.fx = fx;
    this.audio = audio;
    this.zeroAngle = zeroAngle(RIFLE.zero);
    this.mag = RIFLE.magazine;
    this.reserve = RIFLE.reserve;
    this.cooldown = 0;
    this.reloading = 0;
    this.reloadTotal = 0;
    this.aim = 0;
    this.bullets = [];
    this.shots = 0;
    this.recoilP = 0;
    this.recoilY = 0;
    this.kick = 0;
    this.flashT = 0;
    this.swayT = Math.random() * 10;
    this.swayP = 0;
    this.swayY = 0;
    this.lagX = 0;
    this.lagY = 0;
    this.sprintT = 0;
    this.spread = RIFLE.hipSpread;
    this.dryLatch = false;
    this.thirdPerson = false;
    this.hidden = false;

    const vm = buildViewmodel();
    this.vm = vm.mesh;
    this.flash = vm.flash;
    this.flashMat = vm.flash.children[0].material;
    this.g.vmCamera.add(this.vm);
    this.vm.position.copy(HIP_POS);
  }

  get reloadProgress() {
    return this.reloadTotal > 0 ? 1 - this.reloading / this.reloadTotal : 0;
  }

  refill() {
    const before = this.reserve;
    this.reserve = RIFLE.reserve;
    return this.reserve !== before;
  }

  startReload() {
    if (this.reloading > 0 || this.mag >= RIFLE.magazine || this.reserve <= 0) {
      return;
    }
    const empty = this.mag === 0;
    this.reloadTotal = empty ? RIFLE.reloadEmpty : RIFLE.reload;
    this.reloading = this.reloadTotal;
    this.audio.reload(empty);
  }

  finishReload() {
    const need = RIFLE.magazine - this.mag;
    const take = Math.min(need, this.reserve);
    this.mag += take;
    this.reserve -= take;
    this.reloadTotal = 0;
  }

  // Fixed-rate update: aiming, firing, bullets.
  step(dt, input, soldier, ctx) {
    // Sprinting or swimming: rifle down, no aiming or firing.
    const sprinting = soldier.sprinting || soldier.swimming;
    const wantAim = input.held('aim') && !sprinting && this.reloading <= 0;
    this.aim = approach(this.aim, wantAim ? 1 : 0, dt / RIFLE.aimTime);
    this.sprintT = approach(this.sprintT, sprinting ? 1 : 0, dt * 5);

    if (input.consumePress('reload')) {
      this.startReload();
    }
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) {
        this.reloading = 0;
        this.finishReload();
      }
    }

    // Spread grows with movement and in the air.
    const moving = clamp(soldier.speed / 4.5, 0, 1.5);
    const hip = RIFLE.hipSpread + RIFLE.hipMoveSpread * moving;
    const ads = RIFLE.aimSpread + RIFLE.aimMoveSpread * moving;
    let spread = lerp(hip, ads, this.aim);
    if (!soldier.grounded) {
      spread += RIFLE.airSpread;
    }
    if (soldier.stance === 'crouch') {
      spread *= 0.8;
    } else if (soldier.stance === 'prone') {
      spread *= 0.6;
    }
    this.spread = spread;

    this.cooldown = Math.max(-SIM_DT, this.cooldown - dt);
    const held = input.held('fire');
    const tapped = input.consumePress('fire');
    const ready = this.sprintT < 0.3 && this.reloading <= 0;
    if (!held && !tapped) {
      this.dryLatch = false;
    }
    // A quick click that was already released still fires one round.
    if (tapped && !held && ready && this.cooldown <= 0) {
      if (this.mag > 0) {
        this.shoot(soldier, ctx);
        this.cooldown += 60 / RIFLE.rpm;
      } else {
        this.audio.dryFire();
        this.startReload();
      }
    }
    const firing = held && ready;
    while (firing && this.cooldown <= 0) {
      if (this.mag <= 0) {
        if (!this.dryLatch) {
          this.audio.dryFire();
          this.dryLatch = true;
          this.startReload();
        }
        break;
      }
      this.shoot(soldier, ctx);
      this.cooldown += 60 / RIFLE.rpm;
    }

    // Recoil recovers towards the point of aim.
    const rec = damp(RIFLE.recoverRate, dt);
    this.recoilP -= this.recoilP * rec;
    this.recoilY -= this.recoilY * rec;

    this.stepBullets(dt, soldier, ctx);
  }

  shoot(soldier, ctx) {
    const cam = this.g.camera;
    // The line of sight, from the soldier's view angles (including recoil and sway).
    _euler.set(soldier.pitch + this.recoilP + this.swayP, soldier.yaw + this.recoilY + this.swayY, 0, 'YXZ');
    _dir.set(0, 0, -1).applyEuler(_euler);
    const origin = ctx.eye.clone();
    if (this.thirdPerson) {
      cam.getWorldDirection(_dir);
      // Aim where the crosshair points, but fire from the soldier's eye.
      const hit = this.physics.raycast(cam.position, _dir, 1500, soldier.collider);
      const target = hit
        ? new THREE.Vector3(hit.point.x, hit.point.y, hit.point.z)
        : cam.position.clone().addScaledVector(_dir, 1500);
      _dir.subVectors(target, origin).normalize();
    }
    // Sights are zeroed at 100 m: the barrel points slightly up from the line of sight.
    _right.crossVectors(_dir, THREE.Object3D.DEFAULT_UP).normalize();
    _q.setFromAxisAngle(_right, this.zeroAngle);
    _dir.applyQuaternion(_q);
    // Random spread within a cone.
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * this.spread;
    const up = _v.crossVectors(_right, _dir).normalize();
    _dir.addScaledVector(_right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();

    this.shots++;
    this.bullets.push({
      pos: origin.clone(),
      vel: _dir.clone().multiplyScalar(RIFLE.muzzleVelocity),
      start: origin.clone(),
      age: 0,
      travelled: 0,
      tracer: this.shots % RIFLE.tracerEvery === 0,
    });
    this.mag--;

    let kick = lerp(RIFLE.kickHip, RIFLE.kickAim, this.aim);
    if (soldier.stance === 'crouch') {
      kick *= 0.8;
    } else if (soldier.stance === 'prone') {
      kick *= 0.55;
    }
    soldier.pitch += kick * RIFLE.kickKeep;
    this.recoilP += kick * (1 - RIFLE.kickKeep);
    this.recoilY += (Math.random() - 0.5) * kick * 0.7;
    this.kick = 1;
    this.flashT = 0.05;
    this.audio.rifleShot();
  }

  stepBullets(dt, soldier, ctx) {
    const keep = [];
    for (const b of this.bullets) {
      b.age += dt;
      _p.copy(b.pos);
      b.vel.y -= GRAVITY * dt;
      const sp = b.vel.length();
      b.vel.multiplyScalar(1 - RIFLE.drag * sp * dt);
      b.pos.addScaledVector(b.vel, dt);
      const seg = _v.subVectors(b.pos, _p);
      const len = seg.length();
      b.travelled += len;
      seg.divideScalar(len);
      const hit = this.physics.raycast(_p, seg, len, soldier.collider);
      if (hit) {
        this.impact(b, hit, ctx);
        continue;
      }
      if (b.age < RIFLE.maxLife && b.pos.y > -100) {
        keep.push(b);
      }
    }
    this.bullets = keep;
  }

  impact(b, hit, ctx) {
    const tag = hit.tag || {};
    const n = hit.normal;
    if (tag.kind === 'target') {
      ctx.area.hitTarget(tag.target);
      const dist = b.start.distanceTo(_v.set(hit.point.x, hit.point.y, hit.point.z));
      this.audio.ding(dist);
      ctx.onHit(dist);
      this.fx.spawn(hit.point, n, 0xffd29a, 0.05);
      return;
    }
    const colors = {
      grass: 0x7a6a4c,
      dirt: 0x8f8160,
      concrete: 0xb3b0a8,
      wood: 0x8a6a45,
      metal: 0xffd29a,
    };
    const c = colors[tag.surface] || 0x9a9488;
    this.fx.spawn(hit.point, n, c, tag.surface === 'metal' ? 0.05 : 0.11);
  }

  // Per-frame: sway, viewmodel pose, tracers. `look` is this frame's mouse turn in radians.
  frame(dt, soldier, look, tracers) {
    this.swayT += dt;
    // Sway only matters when aiming; it moves the actual point of aim.
    const stanceSway = soldier.stance === 'prone' ? 0.25 : soldier.stance === 'crouch' ? 0.6 : 1;
    const tired = 1 + (1 - soldier.stamina) * 2.2;
    const moving = 1 + clamp(soldier.speed / 2, 0, 2);
    const amp = 0.0024 * stanceSway * tired * moving * this.aim;
    const t = this.swayT;
    this.swayY = amp * (Math.sin(t * 0.83) + 0.4 * Math.sin(t * 2.1 + 1.3));
    this.swayP = amp * (Math.sin(t * 1.27 + 0.6) * 0.8 + 0.3 * Math.sin(t * 3.3)) + amp * 0.6 * Math.sin(t * 0.45);

    // Viewmodel lags the mouse a little.
    this.lagX = lerp(this.lagX, clamp(look.x * 1.6, -0.06, 0.06), damp(12, dt));
    this.lagY = lerp(this.lagY, clamp(look.y * 1.6, -0.06, 0.06), damp(12, dt));
    this.kick = Math.max(0, this.kick - dt * 9);
    this.flashT -= dt;
    // Through the sight the flash shrinks and dims so it flickers below the red dot
    // without hiding the target.
    const aimK = clamp(this.aim, 0, 1);
    this.flash.visible = this.flashT > 0 && !this.thirdPerson;
    if (this.flash.visible) {
      this.flash.rotation.z = Math.random() * Math.PI;
      const s = (0.8 + Math.random() * 0.6) * lerp(1, FLASH_AIM_SCALE, aimK);
      this.flash.scale.set(s, s, s);
      this.flashMat.opacity = lerp(0.95, FLASH_AIM_OPACITY, aimK);
    }

    const aimE = this.aim * this.aim * (3 - 2 * this.aim);
    const vm = this.vm;
    vm.visible = !this.thirdPerson && !this.hidden;
    vm.position.lerpVectors(HIP_POS, AIM_POS, aimE);
    const bobP = soldier.stepPhase * Math.PI * 2;
    const bob = soldier.bobAmp * (1 - aimE * 0.85);
    vm.position.x += Math.sin(bobP * 0.5) * bob * 0.5 + this.lagX * 0.3 * (1 - aimE * 0.7);
    vm.position.y += (Math.cos(bobP) - 1) * bob * 0.35 - this.lagY * 0.3 * (1 - aimE * 0.7);
    vm.position.z += this.kick * 0.035;
    let rx = this.kick * 0.05 + this.lagY * 0.6;
    let ry = this.lagX * 0.6;
    let rz = 0;
    // Sprinting: rifle tilted down and across.
    const sp = this.sprintT;
    vm.position.x += sp * 0.03;
    vm.position.y -= sp * 0.06;
    rx -= sp * 0.35;
    ry += sp * 0.55;
    rz += sp * 0.15;
    // Reloading: rifle dips and rolls.
    if (this.reloadTotal > 0) {
      const k = Math.sin(this.reloadProgress * Math.PI);
      vm.position.y -= k * 0.09;
      rx -= k * 0.35;
      rz += k * 0.45;
    }
    vm.rotation.set(rx, ry, rz, 'YXZ');

    // Tracers.
    tracers.begin();
    for (const b of this.bullets) {
      if (!b.tracer || b.travelled < 4) {
        continue;
      }
      const d = b.pos.distanceTo(this.g.camera.position);
      tracers.add(b.pos, b.vel, Math.min(14, b.travelled - 2), 0.025 + d * 0.0012);
    }
    tracers.end();
  }

  fovScale() {
    const aimE = this.aim * this.aim * (3 - 2 * this.aim);
    return lerp(1, RIFLE.aimFovScale, aimE);
  }
}
