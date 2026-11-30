// Free-flying debug camera for looking over the map (V). It passes through everything.

import * as THREE from 'three';
import { clamp, DEG } from '../core/mathx.js';

export class FlyCam {
  constructor() {
    this.active = false;
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.speed = 0;
  }

  enter(pos, yaw, pitch) {
    this.active = true;
    this.pos.copy(pos);
    this.pos.y += 2;
    this.yaw = yaw;
    this.pitch = pitch;
  }

  look(dx, dy) {
    this.yaw -= dx;
    this.pitch = clamp(this.pitch - dy, -89 * DEG, 89 * DEG);
  }

  // WASD flies where you look, Space up, Ctrl down, Shift much faster.
  step(dt, input) {
    const mv = input.move();
    const fast = input.held('sprint');
    const target = fast ? 260 : 45;
    const fwd = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const v = new THREE.Vector3();
    v.addScaledVector(fwd, mv.y).addScaledVector(right, mv.x);
    if (input.held('jump')) {
      v.y += 1;
    }
    if (input.held('stance')) {
      v.y -= 1;
    }
    if (v.lengthSq() > 1) {
      v.normalize();
    }
    this.speed = v.length() * target;
    this.pos.addScaledVector(v, target * dt);
  }
}
