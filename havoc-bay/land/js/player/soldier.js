// The on-foot soldier: a capsule driven by Rapier's kinematic character controller.
// Weight comes from acceleration limits, slope slow-down, stamina and a slightly
// heavier-than-real gravity for jumps, not from the camera.

import * as THREE from 'three';
import { clamp, lerp, approach, DEG } from '../core/mathx.js';

const RADIUS = 0.3;
const STEP_UP = 0.42;
const STEP_PROBE = 0.34;

export const STANCES = {
  stand: { half: 0.6, eye: 1.64, speed: 4.5, aimSpeed: 1.9, stride: 1.55, bob: 0.035 },
  crouch: { half: 0.3, eye: 1.08, speed: 2.2, aimSpeed: 1.4, stride: 1.0, bob: 0.025 },
  prone: { half: 0.01, eye: 0.36, speed: 0.9, aimSpeed: 0.6, stride: 0.8, bob: 0.012 },
};

export const MOVE = {
  sprint: 6.5,
  sprintStride: 2.0,
  sprintBob: 0.06,
  accel: 11,
  decel: 13,
  airAccel: 1.6,
  gravity: 12.3,
  jumpSpeed: 3.95,
  backFactor: 0.72,
  strafeFactor: 0.88,
  uphillSlow: 0.65,
  staminaDrain: 1 / 7.5,
  staminaRegen: 1 / 4.5,
  staminaDelay: 0.9,
  jumpCost: 0.08,
  swim: 1.5,
  swimFast: 2.2,
  swimDepth: 1.45,
};

const _v = new THREE.Vector3();

export class Soldier {
  constructor(physics, scene) {
    this.physics = physics;
    const R = physics.R;
    this.stance = 'stand';
    this.feet = new THREE.Vector3();
    this.prevFeet = new THREE.Vector3();
    this.velH = new THREE.Vector2();
    this.vy = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.grounded = false;
    this.groundNormal = new THREE.Vector3(0, 1, 0);
    this.groundSurface = 'grass';
    this.stamina = 1;
    this.staminaWait = 0;
    this.exhausted = false;
    this.sprinting = false;
    this.eye = STANCES.stand.eye;
    this.stepPhase = 0;
    this.bobAmp = 0;
    this.dip = 0;
    this.breathT = 0;
    this.airTime = 0;
    this.speed = 0;
    this.wallNormals = [];
    this.wish = null;
    this.stepSmooth = 0;
    this.swimming = false;
    // Set by the map: (x, z) => water surface height there, or null.
    this.waterAt = null;

    const st = STANCES.stand;
    this.body = physics.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 5, 0));
    this.collider = physics.world.createCollider(R.ColliderDesc.capsule(st.half, RADIUS), this.body);
    physics.tag(this.collider, { kind: 'player' });

    const cc = physics.world.createCharacterController(0.02);
    cc.setUp({ x: 0, y: 1, z: 0 });
    // Slopes up to about 40 degrees can be walked (slowly); 45 and steeper can't.
    cc.setMaxSlopeClimbAngle(45 * DEG);
    cc.setMinSlopeSlideAngle(50 * DEG);
    // Steps are handled by moveWithSteps (Rapier's own autostep stalls on box edges).
    cc.disableAutostep();
    cc.enableSnapToGround(0.4);
    cc.setApplyImpulsesToDynamicBodies(true);
    this.cc = cc;

    // Third-person stand-in body (until the soldier model arrives).
    const geo = new THREE.CapsuleGeometry(RADIUS, 1.2, 4, 10);
    geo.translate(0, 0.9, 0);
    const mat = new THREE.MeshStandardMaterial({ color: 0x3f6fb5, roughness: 0.8 });
    this.bodyMesh = new THREE.Mesh(geo, mat);
    const gun = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.09, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 }),
    );
    gun.position.set(0.22, 1.35, -0.35);
    this.bodyMesh.add(gun);
    this.bodyMesh.castShadow = true;
    this.bodyMesh.visible = false;
    scene.add(this.bodyMesh);
  }

  get stanceInfo() {
    return STANCES[this.stance];
  }

  centerY(stance) {
    return this.feet.y + STANCES[stance].half + RADIUS + 0.02;
  }

  spawn(x, y, z, yaw) {
    this.setStanceNow('stand');
    this.feet.set(x, y, z);
    this.prevFeet.copy(this.feet);
    this.velH.set(0, 0);
    this.vy = 0;
    this.yaw = yaw;
    this.pitch = 0;
    this.stamina = 1;
    this.eye = STANCES.stand.eye;
    this.body.setTranslation({ x, y: this.centerY('stand'), z }, true);
    this.body.setNextKinematicTranslation({ x, y: this.centerY('stand'), z });
    this.physics.world.propagateModifiedBodyPositionsToColliders();
  }

  setStanceNow(s) {
    this.stance = s;
    this.collider.setHalfHeight(STANCES[s].half);
  }

  // Is there room above the feet for `stance`?
  roomFor(stance) {
    const need = (STANCES[stance].half + RADIUS) * 2 + 0.05;
    const offs = [
      [0, 0],
      [0.2, 0],
      [-0.2, 0],
      [0, 0.2],
      [0, -0.2],
    ];
    for (const [ox, oz] of offs) {
      const o = { x: this.feet.x + ox, y: this.feet.y + 0.1, z: this.feet.z + oz };
      const hit = this.physics.raycast(o, { x: 0, y: 1, z: 0 }, need - 0.1, this.collider);
      if (hit) {
        return false;
      }
    }
    return true;
  }

  trySetStance(s) {
    if (s === this.stance) {
      return true;
    }
    const goingUp = STANCES[s].half > STANCES[this.stance].half;
    if (goingUp && !this.roomFor(s)) {
      return false;
    }
    this.setStanceNow(s);
    // Move the collider right away so this step's movement query uses the new shape in place.
    const c = { x: this.feet.x, y: this.centerY(s), z: this.feet.z };
    this.body.setTranslation(c, true);
    this.body.setNextKinematicTranslation(c);
    this.physics.world.propagateModifiedBodyPositionsToColliders();
    return true;
  }

  cycleStance() {
    if (this.stance === 'stand') {
      return this.trySetStance('crouch');
    }
    if (this.stance === 'crouch') {
      return this.trySetStance('prone');
    }
    return this.trySetStance('stand');
  }

  readGround() {
    const o = { x: this.feet.x, y: this.feet.y + 0.15, z: this.feet.z };
    const hit = this.physics.raycast(o, { x: 0, y: -1, z: 0 }, 0.7, this.collider);
    if (hit) {
      this.groundNormal.set(hit.normal.x, hit.normal.y, hit.normal.z);
      this.groundSurface = (hit.tag && hit.tag.surface) || 'grass';
    } else {
      this.groundNormal.set(0, 1, 0);
    }
  }

  // One fixed physics step. `aim` is 0..1 (aiming down sights).
  step(dt, input, aim, audio) {
    this.prevFeet.copy(this.feet);
    const st = this.stanceInfo;

    // Deep water: swim at the surface (stand, slow, no jumping or shooting).
    const water = this.waterAt ? this.waterAt(this.feet.x, this.feet.z) : null;
    const wasSwimming = this.swimming;
    this.swimming = water !== null && this.feet.y < water - (wasSwimming ? 1.15 : 1.3);
    if (this.swimming) {
      if (this.stance !== 'stand') {
        this.trySetStance('stand');
      }
      input.consumePress('stance');
      input.consumePress('jump');
    }

    if (input.consumePress('stance')) {
      this.cycleStance();
    }
    const mv = input.move();
    const wantsSprint = input.held('sprint') && mv.y > 0.3 && aim < 0.5 && !input.held('fire');
    if (wantsSprint && this.stance !== 'stand') {
      this.trySetStance('stand');
    }
    if (input.consumePress('jump')) {
      if (this.stance !== 'stand') {
        this.trySetStance(this.stance === 'prone' ? 'crouch' : 'stand');
      } else if (this.grounded && this.stamina > MOVE.jumpCost) {
        this.vy = MOVE.jumpSpeed;
        this.grounded = false;
        this.stamina -= MOVE.jumpCost;
        this.staminaWait = MOVE.staminaDelay;
      }
    }

    // Stamina.
    const canSprint = !this.exhausted && this.stamina > 0 && this.stance === 'stand';
    this.sprinting = wantsSprint && canSprint && this.grounded;
    this.readGround();

    // Desired horizontal velocity in world space.
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw);
    const rz = -Math.sin(this.yaw);
    let speed = this.sprinting ? MOVE.sprint : lerp(st.speed, st.aimSpeed, aim);
    if (this.swimming) {
      speed = input.held('sprint') ? MOVE.swimFast : MOVE.swim;
    }
    let my = mv.y;
    if (my < 0) {
      my *= MOVE.backFactor;
    }
    const mx = mv.x * MOVE.strafeFactor;
    let wx = rx * mx + fx * my;
    let wz = rz * mx + fz * my;
    const wl = Math.hypot(wx, wz);
    this.wish = wl > 0.05 ? { x: wx / wl, z: wz / wl } : null;
    let grade = 0;
    if (wl > 0.001) {
      const n = this.groundNormal;
      // Positive when walking uphill: rise per metre along the wanted direction.
      grade = -(n.x * wx + n.z * wz) / wl / Math.max(0.3, n.y);
      if (grade > 0 && this.grounded) {
        speed *= clamp(1 - MOVE.uphillSlow * grade, 0.25, 1);
      }
    }
    wx *= speed;
    wz *= speed;

    if (this.sprinting) {
      const drain = MOVE.staminaDrain * (1 + Math.max(0, grade) * 1.5);
      this.stamina = Math.max(0, this.stamina - drain * dt);
      this.staminaWait = MOVE.staminaDelay;
      if (this.stamina <= 0) {
        this.exhausted = true;
      }
    } else if (this.staminaWait > 0) {
      this.staminaWait -= dt;
    } else {
      this.stamina = Math.min(1, this.stamina + MOVE.staminaRegen * dt);
    }
    if (this.exhausted && this.stamina > 0.35) {
      this.exhausted = false;
    }

    // Accelerate towards it.
    const ax = wx - this.velH.x;
    const az = wz - this.velH.y;
    const al = Math.hypot(ax, az);
    let rate = this.grounded ? (wl > 0.001 ? MOVE.accel : MOVE.decel) : MOVE.airAccel;
    const maxDv = rate * dt;
    if (al > maxDv) {
      this.velH.x += (ax / al) * maxDv;
      this.velH.y += (az / al) * maxDv;
    } else {
      this.velH.x = wx;
      this.velH.y = wz;
    }

    // Vertical.
    const vyBefore = this.vy;
    if (this.swimming) {
      // Float with the head just above the surface.
      const targetFeet = water - MOVE.swimDepth;
      this.vy = clamp((targetFeet - this.feet.y) * 3, -2, 2.5);
    } else if (this.grounded && this.vy <= 0) {
      this.vy = -1.5;
    } else {
      this.vy -= MOVE.gravity * dt;
    }

    const desired = { x: this.velH.x * dt, y: this.vy * dt, z: this.velH.y * dt };
    const wasGrounded = this.grounded;
    const moved = this.moveWithSteps(desired);

    if (!this.grounded && desired.y > 0 && moved.y < desired.y * 0.5) {
      this.vy = 0;
    }
    // Walls take away the speed going into them (so it doesn't pile up), but slopes and
    // steps don't: they're climbed, not hit.
    for (const n of this.wallNormals) {
      const hl = Math.hypot(n.x, n.z);
      if (hl < 1e-4) {
        continue;
      }
      const nx = n.x / hl;
      const nz = n.z / hl;
      const into = this.velH.x * nx + this.velH.y * nz;
      if (into < 0) {
        this.velH.x -= into * nx;
        this.velH.y -= into * nz;
      }
    }

    this.feet.x += moved.x;
    this.feet.y += moved.y;
    this.feet.z += moved.z;
    this.body.setNextKinematicTranslation({
      x: this.feet.x,
      y: this.centerY(this.stance),
      z: this.feet.z,
    });

    // Stepping down off a kerb: the camera eases down too.
    if (wasGrounded && this.grounded && moved.y < -0.12) {
      this.stepSmooth = Math.min(0.5, this.stepSmooth - moved.y);
    }
    this.stepSmooth = approach(this.stepSmooth, 0, dt * 2.4);
    if (!this.grounded) {
      this.airTime += dt;
    }
    if (this.grounded && !wasGrounded) {
      const impact = -vyBefore;
      if (impact > 3 && this.airTime > 0.15) {
        const k = clamp((impact - 3) / 6, 0, 1);
        this.dip = Math.max(this.dip, 0.3 + k * 0.7);
        audio.land(k);
      }
      this.airTime = 0;
    }
    if (this.grounded && this.vy < 0) {
      this.vy = 0;
    }

    // Steps, bob and footsteps.
    this.speed = Math.hypot(this.velH.x, this.velH.y);
    const stride = this.sprinting ? MOVE.sprintStride : st.stride;
    const targetAmp = this.grounded ? (this.sprinting ? MOVE.sprintBob : st.bob) * clamp(this.speed / 4.5, 0, 1.2) : 0;
    this.bobAmp = approach(this.bobAmp, targetAmp * (1 - aim * 0.7), dt * 0.3);
    if (this.grounded && this.speed > 0.3) {
      const before = Math.floor(this.stepPhase);
      this.stepPhase += (this.speed * dt) / stride;
      if (Math.floor(this.stepPhase) !== before) {
        const loud = this.stance === 'prone' ? 0.4 : this.sprinting ? 1.4 : this.speed < 2.5 ? 0.6 : 1;
        audio.footstep(this.groundSurface, loud);
      }
    }

    this.eye = approach(this.eye, st.eye, dt * 3.2);
    this.dip = Math.max(0, this.dip - dt * 2.5);

    if (this.stamina < 0.35 && !this.sprinting) {
      this.breathT -= dt;
      if (this.breathT <= 0) {
        this.breathT = 1.1 + this.stamina * 1.5;
        audio.breath(1 - this.stamina / 0.35);
      }
    }

    if (this.feet.y < -60) {
      this.spawn(this.feet.x, 5, this.feet.z, this.yaw);
    }
  }

  // Moves the collider, stepping up kerbs and steps up to STEP_UP high when a wall blocks
  // the way on the ground. Sets this.grounded and returns the movement made.
  moveWithSteps(desired) {
    const cc = this.cc;
    cc.computeColliderMovement(this.collider, desired);
    const m = cc.computedMovement();
    const base = { x: m.x, y: m.y, z: m.z };
    this.grounded = cc.computedGrounded();
    // Remember the walls touched, for taking away speed into them.
    const walls = [];
    const nc = cc.numComputedCollisions();
    for (let i = 0; i < nc; i++) {
      const c = cc.computedCollision(i);
      if (c && Math.abs(c.normal1.y) < 0.5) {
        walls.push({ x: c.normal1.x, z: c.normal1.z });
      }
    }
    this.wallNormals = walls;
    const wantH = Math.hypot(desired.x, desired.z);
    const gotH = Math.hypot(base.x, base.z);
    const wish = this.wish;
    if (!this.grounded || !wish || gotH > wantH * 0.6 || this.vy > 0 || walls.length === 0) {
      return base;
    }
    // Only step when pushing into the wall, not when sliding along it.
    let facing = false;
    for (const n of walls) {
      const hl = Math.hypot(n.x, n.z) || 1;
      if ((n.x * wish.x + n.z * wish.z) / hl < -0.5) {
        facing = true;
      }
    }
    if (!facing) {
      return base;
    }
    // Probe far enough forward that the capsule's rounded bottom ends up over the step.
    const probe = Math.max(wantH, STEP_PROBE);
    const px = wish.x * probe;
    const pz = wish.z * probe;

    // Try: up, across, down.
    const start = this.collider.translation();
    const place = (x, y, z) => {
      this.body.setTranslation({ x, y, z }, false);
      this.physics.world.propagateModifiedBodyPositionsToColliders();
    };
    cc.disableSnapToGround();
    cc.computeColliderMovement(this.collider, { x: 0, y: STEP_UP, z: 0 });
    const up = cc.computedMovement().y;
    let result = base;
    if (up > 0.05) {
      place(start.x, start.y + up, start.z);
      cc.computeColliderMovement(this.collider, { x: px, y: 0, z: pz });
      const h = cc.computedMovement();
      const hx = h.x;
      const hz = h.z;
      if (Math.hypot(hx, hz) > probe * 0.9) {
        place(start.x + hx, start.y + up, start.z + hz);
        cc.computeColliderMovement(this.collider, { x: 0, y: -(up + 0.06), z: 0 });
        const down = cc.computedMovement().y;
        const rise = up + down;
        if (cc.computedGrounded() && rise > 0.02 && rise <= STEP_UP + 0.01) {
          result = { x: hx, y: rise, z: hz };
          this.grounded = true;
          this.wallNormals = [];
          // The camera eases up instead of popping.
          this.stepSmooth = Math.max(-0.5, this.stepSmooth - rise);
        }
      }
    }
    place(start.x, start.y, start.z);
    cc.enableSnapToGround(0.4);
    return result;
  }

  look(dx, dy) {
    this.yaw -= dx;
    this.pitch = clamp(this.pitch - dy, -88 * DEG, 88 * DEG);
  }

  // Eye position for rendering, between the last two physics steps.
  eyePosition(alpha, out) {
    out.lerpVectors(this.prevFeet, this.feet, alpha);
    const p = this.stepPhase * Math.PI * 2;
    out.y += this.eye + this.stepSmooth - this.dip * 0.14 + this.bobAmp * (Math.cos(p) - 1) * 0.5;
    _v.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    out.addScaledVector(_v, this.bobAmp * 0.45 * Math.sin(p * 0.5));
    return out;
  }

  bobRoll() {
    return this.bobAmp * 0.25 * Math.sin(this.stepPhase * Math.PI);
  }

  showBody(visible, alpha) {
    this.bodyMesh.visible = visible;
    if (visible) {
      this.bodyMesh.position.lerpVectors(this.prevFeet, this.feet, alpha);
      this.bodyMesh.rotation.y = this.yaw;
      const h = (STANCES[this.stance].half + RADIUS) * 2 / 1.8;
      this.bodyMesh.scale.set(1, h, 1);
    }
  }
}
