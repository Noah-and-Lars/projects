// Collects static boxes (walls, floors, ramps, steps) and turns them into one merged,
// vertex-coloured mesh plus one Rapier box collider each. One draw call per builder.

import * as THREE from 'three';
import { mergeGeometries } from '../../lib/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

export class StaticBuilder {
  constructor(physics) {
    this.physics = physics;
    this.geos = [];
    this.colliders = 0;
  }

  // Box centred at (x, y, z) with full size (w, h, d), turned by rx, ry, rz (radians).
  // `opts`: { color, surface, collide (default true), noShade }.
  box(x, y, z, w, h, d, opts, rx, ry, rz) {
    const o = opts || {};
    const geo = new THREE.BoxGeometry(w, h, d);
    _e.set(rx || 0, ry || 0, rz || 0, 'YXZ');
    _q.setFromEuler(_e);
    _p.set(x, y, z);
    _s.set(1, 1, 1);
    _m.compose(_p, _q, _s);
    geo.applyMatrix4(_m);
    const count = geo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    _c.set(o.color === undefined ? 0x9a9a92 : o.color);
    const normal = geo.attributes.normal;
    for (let i = 0; i < count; i++) {
      // Slightly darker sides and undersides give shape without textures.
      const ny = normal.getY(i);
      const shade = o.noShade ? 1 : ny > 0.5 ? 1 : ny < -0.5 ? 0.55 : 0.82;
      colors[i * 3] = _c.r * shade;
      colors[i * 3 + 1] = _c.g * shade;
      colors[i * 3 + 2] = _c.b * shade;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.deleteAttribute('uv');
    this.geos.push(geo);
    if (o.collide !== false) {
      this.physics.batchBox(
        x,
        y,
        z,
        w / 2,
        h / 2,
        d / 2,
        { x: _q.x, y: _q.y, z: _q.z, w: _q.w },
        { kind: 'static', surface: o.surface || 'concrete' },
      );
      this.colliders++;
    }
  }

  // Adds a finished geometry (no collider): shades it like the boxes.
  addGeometry(geo, color, noShade) {
    const count = geo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    _c.set(color);
    const normal = geo.attributes.normal;
    for (let i = 0; i < count; i++) {
      const ny = normal.getY(i);
      const shade = noShade ? 1 : ny > 0.5 ? 1 : ny < -0.5 ? 0.55 : 0.82;
      colors[i * 3] = _c.r * shade;
      colors[i * 3 + 1] = _c.g * shade;
      colors[i * 3 + 2] = _c.b * shade;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (geo.attributes.uv) {
      geo.deleteAttribute('uv');
    }
    this.geos.push(geo);
  }

  // The triangle under a pitched roof, `width` wide and `rise` tall, standing on baseY,
  // facing along `yaw` (its flat faces point along the yaw direction). Drawn only.
  gable(x, z, yaw, width, baseY, rise, thick, color) {
    const hw = width / 2;
    const ht = thick / 2;
    const pos = [];
    const nrm = [];
    const quad = (a, b, c, d, n) => {
      for (const v of [a, b, c, a, c, d]) {
        pos.push(v[0], v[1], v[2]);
        nrm.push(n[0], n[1], n[2]);
      }
    };
    const tri = (a, b, c, n) => {
      for (const v of [a, b, c]) {
        pos.push(v[0], v[1], v[2]);
        nrm.push(n[0], n[1], n[2]);
      }
    };
    const L0 = [-hw, 0, ht];
    const R0 = [hw, 0, ht];
    const T0 = [0, rise, ht];
    const L1 = [-hw, 0, -ht];
    const R1 = [hw, 0, -ht];
    const T1 = [0, rise, -ht];
    tri(L0, R0, T0, [0, 0, 1]);
    tri(R1, L1, T1, [0, 0, -1]);
    const sl = Math.hypot(hw, rise);
    quad(R0, R1, T1, T0, [rise / sl, hw / sl, 0]);
    quad(L1, L0, T0, T1, [-rise / sl, hw / sl, 0]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setIndex([...Array(pos.length / 3).keys()]);
    _e.set(0, yaw, 0, 'YXZ');
    _q.setFromEuler(_e);
    _p.set(x, baseY, z);
    _s.set(1, 1, 1);
    _m.compose(_p, _q, _s);
    geo.applyMatrix4(_m);
    this.addGeometry(geo, color);
  }

  // An upright cylinder (tanks, towers) with a box collider round it.
  cylinder(x, y, z, r, h, opts) {
    const o = opts || {};
    const geo = new THREE.CylinderGeometry(r, r, h, 14);
    geo.translate(x, y, z);
    this.addGeometry(geo, o.color === undefined ? 0x9a9a92 : o.color, o.noShade);
    if (o.collide !== false) {
      this.physics.batchBox(x, y, z, r * 0.9, h / 2, r * 0.9, null, { kind: 'static', surface: o.surface || 'metal' });
      this.colliders++;
    }
  }

  // A straight wall from (x0, z0) to (x1, z1) standing on `y0`, with openings cut out.
  // Each opening: { at: metres along the wall from the start, w, bottom, top } (bottom/top above y0).
  // opts.ruin (0..1) with opts.rand knocks pieces out and breaks tops off, for ruins.
  wall(x0, z0, x1, z1, y0, height, thick, opts, openings) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ux = (x1 - x0) / len;
    const uz = (z1 - z0) / len;
    const ry = Math.atan2(-uz, ux);
    const ruin = (opts && opts.ruin) || 0;
    const rand = opts && opts.rand;
    const piece = (a, b, bottom, top) => {
      if (b - a < 0.01 || top - bottom < 0.01) {
        return;
      }
      if (ruin > 0 && rand) {
        if (rand() < ruin * 0.35) {
          return;
        }
        if (rand() < ruin) {
          top = bottom + (top - bottom) * (0.35 + rand() * 0.55);
        }
      }
      const mid = (a + b) / 2;
      this.box(
        x0 + ux * mid,
        y0 + (bottom + top) / 2,
        z0 + uz * mid,
        b - a,
        top - bottom,
        thick,
        opts,
        0,
        ry,
        0,
      );
    };
    const ops = (openings || []).slice().sort((p, q) => p.at - q.at);
    let cursor = 0;
    for (const op of ops) {
      const a = op.at - op.w / 2;
      const b = op.at + op.w / 2;
      piece(cursor, a, 0, height);
      piece(a, b, 0, op.bottom);
      piece(a, b, op.top, height);
      cursor = b;
    }
    piece(cursor, len, 0, height);
  }

  // Straight stairs rising from (x, y, z) along direction `ry`, `steps` steps.
  stairs(x, y, z, ry, width, steps, rise, tread, opts) {
    const fx = Math.sin(ry);
    const fz = Math.cos(ry);
    for (let i = 0; i < steps; i++) {
      const top = y + rise * (i + 1);
      const h = rise * (i + 1);
      const along = tread * (i + 0.5);
      this.box(x + fx * along, top - h / 2, z + fz * along, width, h, tread, opts, 0, ry, 0);
    }
  }

  build(material) {
    if (this.geos.length === 0) {
      return null;
    }
    const merged = mergeGeometries(this.geos, false);
    for (const g of this.geos) {
      g.dispose();
    }
    this.geos = [];
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}
