// Models from glTF files (the CC BY models in ../models/, see CREDITS.md), drawn instanced.
//
// MODEL_DEFS says how each one is used: which file, which of its parts, the scale that makes it
// real size, and how it collides. Every model is recentred on its footprint and stood on the
// ground (min y = 0) unless `keepY` is set (the ship, whose waterline is its own origin).
// ModelField collects placements (key, x, y, z, turn, scale, group), then builds one
// InstancedMesh per model, material and group, adds box colliders to the physics batches, and
// shows or hides each group by its distance from the camera.

import * as THREE from 'three';
import { mergeGeometries } from '../../lib/BufferGeometryUtils.js';

const BASE = new URL('../../models/', import.meta.url).href;

// cat sets the draw distance (see DIST). collide: 'box' (the whole footprint), 'parts' (a box
// per part, for packs and buildings with gaps), or 'none'. parts/drop: regexes on node names.
export const MODEL_DEFS = {
  // ---------- buildings ----------
  // The Arab houses: only the main parts (walls, doors, windows). Drainpipes, signs and lamps
  // added a dozen materials (draw calls) and thousands of triangles each.
  arabHouse: { url: 'buildings/arab_house_model/scene.gltf', scale: 1, cat: 'building', collide: 'box', parts: ['wall\\.002', 'brick', 'DOOR'] },
  arabHouse2: { url: 'buildings/arab_house_model_2/scene.gltf', scale: 1.1, cat: 'building', collide: 'box', parts: ['_wall_', 'door', 'WINDOW', 'Mkyf', 'black'] },
  stoneHouse: { url: 'buildings/desert_house/scene.gltf', scale: 0.65, cat: 'building', collide: 'box' },
  sandHouse: { url: 'buildings/desert_house_01_free/scene.gltf', scale: 0.01, cat: 'building', collide: 'box', drop: ['^GROUND_', '_BLACK_', '_FABRIC_'] },
  concreteHouseA: { url: 'buildings/desert_mud_concrete_house_lowpoly/scene.gltf', scale: 0.9, cat: 'building', collide: 'box', parts: ['^Concrete House_001'] },
  concreteHouseB: { url: 'buildings/desert_mud_concrete_house_lowpoly/scene.gltf', scale: 0.9, cat: 'building', collide: 'box', parts: ['^Concrete House_003'] },
  mudHouseA: { url: 'buildings/desert_mud_concrete_house_lowpoly/scene.gltf', scale: 0.9, cat: 'building', collide: 'box', parts: ['^Desert House_001'] },
  mudHouseB: { url: 'buildings/desert_mud_concrete_house_lowpoly/scene.gltf', scale: 0.9, cat: 'building', collide: 'box', parts: ['^Desert House_006'] },
  block: { url: 'buildings/low_poly_desert_builing/scene.gltf', scale: 0.7, cat: 'building', collide: 'box' },
  shanty: { url: 'buildings/shanty__house__building__enterable/scene.gltf', scale: 1, cat: 'building', collide: 'parts', collideParts: ['Building'] },
  hutA: { url: 'buildings/desert_houses/scene.gltf', scale: 0.011, cat: 'building', collide: 'box', parts: ['^House_01'] },
  hutB: { url: 'buildings/desert_houses/scene.gltf', scale: 0.011, cat: 'building', collide: 'box', parts: ['^House_02'] },
  hutC: { url: 'buildings/desert_houses/scene.gltf', scale: 0.011, cat: 'building', collide: 'box', parts: ['^House_03'] },
  well: { url: 'buildings/desert_houses/scene.gltf', scale: 0.011, cat: 'prop', collide: 'box', parts: ['^Weel'] },
  archHuts: { url: 'buildings/desert_house_01/scene.gltf', scale: 1.6, cat: 'building', collide: 'parts', collideParts: ['walls', 'arch2'], parts: ['walls', 'arch2', 'roof', 'logs', 'door'] },

  // ---------- port, refinery, base ----------
  ship: { url: 'props/container_ship/scene.gltf', scale: 1, cat: 'big', collide: 'box', keepY: true, surface: 'metal' },
  craneKPP: { url: 'props/harbour_crane_kpp-10.12.5/scene.gltf', scale: 0.62, cat: 'big', collide: 'none' },
  craneSokol: { url: 'props/port_crane_sokol/scene.gltf', scale: 0.9, cat: 'big', collide: 'none' },
  // The classic container's paint is dark grey: brightened and tinted per container instead.
  container: {
    url: 'props/classic_shipping_container_freegameready/scene.gltf', scale: 1.03, cat: 'prop', collide: 'box', surface: 'metal',
    boost: 2.6, tints: [0x9c3b2c, 0x2f5c8c, 0x3d6b45, 0xc07a2c, 0x8a8a86, 0x7a2f2f, 0x2b7480, 0xb8b2a4],
  },
  containerRust: { url: 'props/shipping_container_rusted/scene.gltf', scale: 0.47, cat: 'prop', collide: 'box', surface: 'metal' },
  tanks: { url: 'props/large_industrial_storage_tanks/scene.gltf', scale: 1, cat: 'big', collide: 'parts', minPart: 1.5, surface: 'metal' },
  oilTank: { url: 'props/old_oil_tank_.1/scene.gltf', scale: 0.012, cat: 'big', collide: 'box', surface: 'metal' },
  fishingBoat: { url: 'props/fishing_boat/scene.gltf', scale: 4.5, cat: 'prop', collide: 'none', keepY: true },
  hesco: { url: 'props/hesco_barrier_pbr/scene.gltf', scale: 0.021, cat: 'prop', collide: 'box', surface: 'sand' },
  sandbag: { url: 'props/sandbag_low_poly_realist/scene.gltf', scale: 1, cat: 'small', collide: 'none' },
  fenceA: { url: 'props/fences__concretes__metal__desert__old__pack/scene.gltf', scale: 1, cat: 'prop', collide: 'box', parts: ['^fence_1'] },
  fenceB: { url: 'props/fences__concretes__metal__desert__old__pack/scene.gltf', scale: 1, cat: 'prop', collide: 'box', parts: ['^fence_3'] },
  fenceC: { url: 'props/fences__concretes__metal__desert__old__pack/scene.gltf', scale: 1, cat: 'prop', collide: 'box', parts: ['^fence_5'] },
  watchtower: {
    url: 'props/military_set_01lowpoly/scene.gltf', scale: 0.13, cat: 'prop', collide: 'parts', minPart: 0.9,
    parts: ['^pCube138', '^pCube135', '^pCube136', '^pCube2[2-5]_', '^pCube85', '^pCube8[67]', '^pCylinder1[23]', '^pPipe[23]', '^pPlane1', '^Generator'],
    collideParts: ['^pCube135', '^pCube85'],
  },
  tWall: { url: 'props/military_set_01lowpoly/scene.gltf', scale: 0.13, cat: 'prop', collide: 'box', parts: ['^pCube27_Mat'] },
  wallLong: { url: 'props/military_set_01lowpoly/scene.gltf', scale: 0.13, cat: 'prop', collide: 'box', parts: ['^pCube2_Mat'] },
  wallLow: { url: 'props/military_set_01lowpoly/scene.gltf', scale: 0.13, cat: 'prop', collide: 'box', parts: ['^pCube1_Mat'] },
  lampPost: { url: 'props/military_set_01lowpoly/scene.gltf', scale: 0.13, cat: 'prop', collide: 'none', parts: ['^pCube90_Mat'] },
  crateBig: { url: 'props/military_set_01lowpoly/scene.gltf', scale: 0.13, cat: 'small', collide: 'box', parts: ['^pCube121_Mat'] },
  crateMed: { url: 'props/military_set_01lowpoly/scene.gltf', scale: 0.13, cat: 'small', collide: 'box', parts: ['^pCube122_Mat'] },
  pallets: { url: 'props/military_set_01lowpoly/scene.gltf', scale: 0.13, cat: 'small', collide: 'box', parts: ['^Pallet_Mat', '^Pallet_1_', '^Pallet_2_'] },
  barrels: { url: 'props/military_set_01lowpoly/scene.gltf', scale: 0.13, cat: 'small', collide: 'box', parts: ['^Barrel_02'] },

  // ---------- plants ----------
  sagebrush: { url: 'plants/dried_sagebrush/scene.gltf', scale: 1, cat: 'plant', collide: 'none', shadow: false },
  dryGrass: { url: 'plants/dry_grass/scene.gltf', scale: 1, cat: 'grass', collide: 'none', shadow: false },
  agave: { url: 'plants/desert_plant/scene.gltf', scale: 0.1, cat: 'plant', collide: 'none', shadow: false },
  driftwood: { url: 'plants/dune_branch/scene.gltf', scale: 0.1, cat: 'plant', collide: 'none', shadow: false },
  acacia: { url: 'plants/acacia_tree/scene.gltf', scale: 1, cat: 'tree', collide: 'parts', collideParts: ['bark'], trunk: true },
  palm: { url: 'plants/date_palm/scene.gltf', scale: 1, cat: 'tree', collide: 'parts', collideParts: ['Tree_0'], trunk: true },
};

// Draw distances (metres from the camera to a group's edge) per graphics level.
export const DIST = {
  low: { building: 1800, big: 3500, prop: 450, small: 200, tree: 650, plant: 160, grass: 90 },
  medium: { building: 2600, big: 5000, prop: 700, small: 300, tree: 900, plant: 230, grass: 140 },
  high: { building: 3400, big: 7000, prop: 950, small: 400, tree: 1000, plant: 250, grass: 160 },
};

const SHADOW_CATS = new Set(['building', 'big', 'prop', 'tree']);
const TYPES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const COMP = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array, 5120: Int8Array, 5122: Int16Array };

const fileCache = new Map();
const texLoader = new THREE.TextureLoader();

// Reads a glTF file and its buffers: a list of parts { name, geo (node transforms applied), mat }.
async function loadFile(url) {
  if (fileCache.has(url)) {
    return fileCache.get(url);
  }
  const p = (async () => {
    const full = BASE + url;
    const dir = full.slice(0, full.lastIndexOf('/') + 1);
    const g = await fetch(full).then((r) => r.json());
    const bins = await Promise.all(g.buffers.map((b) => fetch(dir + b.uri).then((r) => r.arrayBuffer())));
    const read = (ai) => {
      const a = g.accessors[ai];
      const v = g.bufferViews[a.bufferView];
      const n = TYPES[a.type];
      const C = COMP[a.componentType];
      const off = (v.byteOffset || 0) + (a.byteOffset || 0);
      const stride = v.byteStride || n * C.BYTES_PER_ELEMENT;
      if (stride === n * C.BYTES_PER_ELEMENT && off % C.BYTES_PER_ELEMENT === 0) {
        return new C(bins[v.buffer], off, a.count * n).slice();
      }
      const out = new C(a.count * n);
      const src = new C(bins[v.buffer]);
      const step = stride / C.BYTES_PER_ELEMENT;
      const o0 = off / C.BYTES_PER_ELEMENT;
      for (let i = 0; i < a.count; i++) {
        for (let k = 0; k < n; k++) {
          out[i * n + k] = src[o0 + i * step + k];
        }
      }
      return out;
    };
    const texCache = new Map();
    const tex = (ti, srgb) => {
      if (!ti) {
        return null;
      }
      const t0 = g.textures[ti.index];
      const src = t0.source !== undefined ? t0.source : t0.extensions && t0.extensions.EXT_texture_webp ? t0.extensions.EXT_texture_webp.source : undefined;
      if (src === undefined) {
        return null;
      }
      const key = src + (srgb ? 's' : 'l');
      if (!texCache.has(key)) {
        const t = texLoader.load(dir + g.images[src].uri);
        t.flipY = false;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = 4;
        texCache.set(key, t);
      }
      return texCache.get(key);
    };
    // Unlit-by-environment scenes make metal look black, so everything is treated as non-metal;
    // see-through parts (leaves, nets) are cut out rather than blended.
    const mats = (g.materials || []).map((m) => {
      const pbr = m.pbrMetallicRoughness || {};
      const cut = m.alphaMode === 'MASK' || m.alphaMode === 'BLEND';
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color().fromArray((pbr.baseColorFactor || [1, 1, 1, 1]).slice(0, 3)),
        map: tex(pbr.baseColorTexture, true),
        normalMap: tex(m.normalTexture, false),
        roughness: 1,
        roughnessMap: tex(pbr.metallicRoughnessTexture, false),
        metalness: 0,
        side: m.doubleSided || cut ? THREE.DoubleSide : THREE.FrontSide,
        alphaTest: cut ? Math.max(0.35, m.alphaCutoff || 0.5) : 0,
      });
      mat.name = m.name || '';
      return mat;
    });
    const parts = [];
    const walk = (ni, parentM) => {
      const n = g.nodes[ni];
      const m = new THREE.Matrix4();
      if (n.matrix) {
        m.fromArray(n.matrix);
      } else {
        m.compose(
          new THREE.Vector3().fromArray(n.translation || [0, 0, 0]),
          new THREE.Quaternion().fromArray(n.rotation || [0, 0, 0, 1]),
          new THREE.Vector3().fromArray(n.scale || [1, 1, 1]),
        );
      }
      const M = parentM.clone().multiply(m);
      if (n.mesh !== undefined) {
        for (const prim of g.meshes[n.mesh].primitives) {
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(read(prim.attributes.POSITION), 3));
          if (prim.attributes.NORMAL !== undefined) {
            geo.setAttribute('normal', new THREE.BufferAttribute(read(prim.attributes.NORMAL), 3));
          }
          if (prim.attributes.TEXCOORD_0 !== undefined) {
            geo.setAttribute('uv', new THREE.BufferAttribute(read(prim.attributes.TEXCOORD_0), 2));
          }
          if (prim.indices !== undefined) {
            const idx = read(prim.indices);
            geo.setIndex(new THREE.BufferAttribute(idx instanceof Uint8Array ? Uint16Array.from(idx) : idx, 1));
          }
          if (!geo.attributes.normal) {
            geo.computeVertexNormals();
          }
          if (!geo.attributes.uv) {
            geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
          }
          geo.applyMatrix4(M);
          parts.push({ name: n.name || '', geo, mat: prim.material !== undefined ? mats[prim.material] : new THREE.MeshStandardMaterial() });
        }
      }
      for (const c of n.children || []) {
        walk(c, M);
      }
    };
    for (const r of g.scenes[g.scene || 0].nodes) {
      walk(r, new THREE.Matrix4());
    }
    return parts;
  })();
  fileCache.set(url, p);
  return p;
}

const rx = (list) => (list ? list.map((s) => new RegExp(s)) : null);

// Loads one def: merged geometry per material, scaled, recentred and grounded.
// Result: { meshes: [{ geo, mat }], size: Vector3, boxes: [{ min, max }] (for colliders) }.
async function loadDef(key) {
  const d = MODEL_DEFS[key];
  const all = await loadFile(d.url);
  const keep = rx(d.parts);
  const drop = rx(d.drop);
  const parts = all.filter((p) => (!keep || keep.some((r) => r.test(p.name))) && !(drop && drop.some((r) => r.test(p.name))));
  if (!parts.length) {
    throw new Error('Model ' + key + ': no parts left');
  }
  const box = new THREE.Box3();
  const S = new THREE.Matrix4().makeScale(d.scale, d.scale, d.scale);
  const geos = parts.map((p) => {
    const g = p.geo.clone();
    g.applyMatrix4(S);
    g.computeBoundingBox();
    box.union(g.boundingBox);
    return { g, p };
  });
  const c = box.getCenter(new THREE.Vector3());
  const shift = new THREE.Vector3(-c.x, d.keepY ? 0 : -box.min.y, -c.z);
  const byMat = new Map();
  const boxes = [];
  const collideRx = rx(d.collideParts);
  for (const { g, p } of geos) {
    g.translate(shift.x, shift.y, shift.z);
    g.deleteAttribute('tangent');
    for (const name of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv'].includes(name)) {
        g.deleteAttribute(name);
      }
    }
    if (!byMat.has(p.mat)) {
      byMat.set(p.mat, []);
    }
    byMat.get(p.mat).push(g);
    if (d.collide === 'parts' && (!collideRx || collideRx.some((r) => r.test(p.name)))) {
      g.computeBoundingBox();
      const b = g.boundingBox;
      const sz = b.getSize(new THREE.Vector3());
      const min = d.minPart || 0.3;
      if (Math.max(sz.x, sz.z) >= min && sz.y >= 0.2) {
        boxes.push({ min: b.min.clone(), max: b.max.clone() });
      }
    }
  }
  box.translate(shift);
  if (d.collide === 'box') {
    boxes.push({ min: box.min.clone(), max: box.max.clone() });
  }
  if (d.trunk) {
    // Trees: only a slim trunk collides, whatever box the trunk mesh has.
    boxes.length = 0;
    boxes.push({ min: new THREE.Vector3(-0.25, 0, -0.25), max: new THREE.Vector3(0.25, 3, 0.25) });
  }
  const meshes = [];
  for (const [mat, list] of byMat) {
    const indexed = list.every((g) => g.index);
    const merged = mergeGeometries(indexed ? list : list.map((g) => (g.index ? g.toNonIndexed() : g)), false);
    merged.computeBoundingSphere();
    meshes.push({ geo: merged, mat });
  }
  return { key, def: d, meshes, size: box.getSize(new THREE.Vector3()), box, boxes };
}

// Footprint half-sizes of a model turned by `ry` (quarter turns are exact; others use the
// bounding circle), for placement checks.
export function footprint(info, ry) {
  const hx = info.size.x / 2;
  const hz = info.size.z / 2;
  const q = Math.round(ry / (Math.PI / 2));
  if (Math.abs(ry - q * (Math.PI / 2)) < 0.01) {
    return q % 2 === 0 ? { hx, hz } : { hx: hz, hz: hx };
  }
  const r = Math.hypot(hx, hz);
  return { hx: r, hz: r };
}

export class ModelField {
  constructor(scene, physics, quality) {
    this.scene = scene;
    this.physics = physics;
    this.dist = DIST[quality] || DIST.medium;
    this.info = new Map();
    this.items = [];
    this.groups = [];
    this.counts = {};
  }

  // Loads the given model keys (all of them if omitted).
  async load(keys) {
    const list = keys || Object.keys(MODEL_DEFS);
    const out = await Promise.all(list.map((k) => loadDef(k)));
    for (const info of out) {
      this.info.set(info.key, info);
    }
  }

  get(key) {
    return this.info.get(key);
  }

  // One placement: model key, position (y = the ground under it), turn about y, uniform scale,
  // and the group it is drawn with (groups are shown and hidden together by distance).
  add(key, x, y, z, ry, s, group) {
    this.items.push({ key, x, y, z, ry: ry || 0, s: s || 1, group: group || 'misc' });
    this.counts[key] = (this.counts[key] || 0) + 1;
  }

  build() {
    const _m = new THREE.Matrix4();
    const _q = new THREE.Quaternion();
    const _p = new THREE.Vector3();
    const _s = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    // Group items by (group, key).
    const byGroup = new Map();
    for (const it of this.items) {
      const k = it.group + '|' + it.key;
      if (!byGroup.has(k)) {
        byGroup.set(k, []);
      }
      byGroup.get(k).push(it);
    }
    let triangles = 0;
    for (const [k, items] of byGroup) {
      const info = this.info.get(items[0].key);
      const cat = info.def.cat;
      // The group's centre and radius, for distance culling.
      let cx = 0;
      let cz = 0;
      for (const it of items) {
        cx += it.x;
        cz += it.z;
      }
      cx /= items.length;
      cz /= items.length;
      let rad = 0;
      const reach = Math.hypot(info.size.x, info.size.z) / 2;
      for (const it of items) {
        rad = Math.max(rad, Math.hypot(it.x - cx, it.z - cz) + reach * it.s);
      }
      const meshes = [];
      const tints = info.def.tints ? info.def.tints.map((c) => new THREE.Color(c)) : null;
      for (const { geo, mat } of info.meshes) {
        if (info.def.boost && !mat.userData.boosted) {
          mat.color.multiplyScalar(info.def.boost);
          mat.userData.boosted = true;
        }
        const im = new THREE.InstancedMesh(geo, mat, items.length);
        if (tints) {
          // A colour per container, fixed by its position (so the copies match).
          items.forEach((it, i) => {
            const h = Math.abs(Math.round(it.x * 0.7 + it.z * 1.3 + it.y * 3.1)) % tints.length;
            im.setColorAt(i, tints[h]);
          });
          im.instanceColor.needsUpdate = true;
        }
        items.forEach((it, i) => {
          _q.setFromAxisAngle(up, it.ry);
          _p.set(it.x, it.y, it.z);
          _s.setScalar(it.s);
          _m.compose(_p, _q, _s);
          im.setMatrixAt(i, _m);
        });
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingSphere();
        im.castShadow = info.def.shadow !== false && SHADOW_CATS.has(cat);
        im.receiveShadow = true;
        im.name = k;
        this.scene.add(im);
        meshes.push(im);
        triangles += (geo.index ? geo.index.count : geo.attributes.position.count) / 3 * items.length;
      }
      this.groups.push({ key: k, cat, x: cx, z: cz, r: rad, meshes, visible: true });
      // Colliders.
      const surface = info.def.surface || 'concrete';
      for (const it of items) {
        if (!info.boxes.length) {
          continue;
        }
        const c = Math.cos(it.ry);
        const sn = Math.sin(it.ry);
        const q = { x: 0, y: Math.sin(it.ry / 2), z: 0, w: Math.cos(it.ry / 2) };
        for (const b of info.boxes) {
          const lx = ((b.min.x + b.max.x) / 2) * it.s;
          const ly = ((b.min.y + b.max.y) / 2) * it.s;
          const lz = ((b.min.z + b.max.z) / 2) * it.s;
          const wx = it.x + lx * c + lz * sn;
          const wz = it.z - lx * sn + lz * c;
          this.physics.batchBox(
            wx,
            it.y + ly,
            wz,
            ((b.max.x - b.min.x) / 2) * it.s,
            ((b.max.y - b.min.y) / 2) * it.s,
            ((b.max.z - b.min.z) / 2) * it.s,
            q,
            { kind: 'static', surface, model: info.key },
          );
        }
      }
    }
    this.triangles = triangles;
  }

  setQuality(q) {
    this.dist = DIST[q] || DIST.medium;
    this.lastX = undefined;
  }

  update(cam) {
    // Only re-check when the camera has moved a few metres.
    if (this.lastX !== undefined && Math.abs(cam.x - this.lastX) + Math.abs(cam.z - this.lastZ) + Math.abs(cam.y - this.lastY) < 8) {
      return;
    }
    this.lastX = cam.x;
    this.lastY = cam.y;
    this.lastZ = cam.z;
    for (const g of this.groups) {
      // Higher up, see further (jets later).
      const d = this.dist[g.cat] * (1 + Math.max(0, cam.y - 60) / 400);
      const vis = Math.hypot(cam.x - g.x, cam.z - g.z) - g.r < d;
      if (vis !== g.visible) {
        g.visible = vis;
        for (const m of g.meshes) {
          m.visible = vis;
        }
      }
    }
  }
}
