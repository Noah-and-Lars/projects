// Instanced effects: one draw call per kind, however many are on screen.

import * as THREE from 'three';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _z = new THREE.Vector3(0, 0, 1);
const _c = new THREE.Color();

// Small dust or spark puffs where bullets land. They grow and shrink; no transparency needed.
export class Puffs {
  constructor(scene, max) {
    this.max = max;
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, _c.set(0xffffff));
    scene.add(this.mesh);
    this.items = [];
  }

  spawn(pos, normal, color, size) {
    if (this.items.length >= this.max) {
      this.items.shift();
    }
    for (let i = 0; i < 3; i++) {
      if (this.items.length >= this.max) {
        break;
      }
      const v = new THREE.Vector3(
        normal.x + (Math.random() - 0.5) * 0.9,
        normal.y + (Math.random() - 0.5) * 0.9 + 0.3,
        normal.z + (Math.random() - 0.5) * 0.9,
      ).multiplyScalar(0.8 + Math.random() * 1.2);
      this.items.push({
        pos: new THREE.Vector3(pos.x, pos.y, pos.z),
        vel: v,
        age: 0,
        life: 0.45 + Math.random() * 0.3,
        size: (size || 0.12) * (0.7 + Math.random() * 0.6),
        color: new THREE.Color(color),
      });
    }
  }

  update(dt) {
    const items = this.items;
    let n = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      it.age += dt;
      if (it.age >= it.life) {
        continue;
      }
      it.vel.y -= 1.5 * dt;
      it.vel.multiplyScalar(1 - 2.5 * dt);
      it.pos.addScaledVector(it.vel, dt);
      const k = it.age / it.life;
      const s = it.size * (0.4 + 2.2 * Math.sin(Math.min(1, k) * Math.PI) * (1 - k * 0.5));
      _s.setScalar(s);
      _m.compose(it.pos, _q.identity(), _s);
      this.mesh.setMatrixAt(n, _m);
      this.mesh.setColorAt(n, it.color);
      items[n] = it;
      n++;
    }
    items.length = n;
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }
}

// Glowing streaks drawn between two points, rebuilt each frame from the live bullets.
export class Tracers {
  constructor(scene, max) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0, -0.5);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffb35a, fog: false, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.max = max;
    this.n = 0;
    scene.add(this.mesh);
  }

  begin() {
    this.n = 0;
  }

  // A streak from `head` back along `vel` for `length` metres.
  add(head, vel, length, width) {
    if (this.n >= this.max) {
      return;
    }
    _dir.copy(vel).normalize();
    _q.setFromUnitVectors(_z, _dir);
    _s.set(width, width, length);
    _p.copy(head);
    _m.compose(_p, _q, _s);
    this.mesh.setMatrixAt(this.n, _m);
    this.n++;
  }

  end() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
