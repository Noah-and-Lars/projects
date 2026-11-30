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
      this.physics.addBox(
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

  // A straight wall from (x0, z0) to (x1, z1) standing on `y0`, with openings cut out.
  // Each opening: { at: metres along the wall from the start, w, bottom, top } (bottom/top above y0).
  wall(x0, z0, x1, z1, y0, height, thick, opts, openings) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const ux = (x1 - x0) / len;
    const uz = (z1 - z0) / len;
    const ry = Math.atan2(-uz, ux);
    const piece = (a, b, bottom, top) => {
      if (b - a < 0.01 || top - bottom < 0.01) {
        return;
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
