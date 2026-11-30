// The desert map: a 20 x 20 km world with the ground fight on an isthmus between two bays.
// Same interface as TestArea and the battleground (spawn, ammo, targets, update, heightAt,
// waterAt, titleView, layout, bounds) so the soldier, rifle and main loop don't care which
// map is loaded.
//
// Phase D1 is the ground only: coast and sea, rolling sand and gravel, ridges, wadis, the
// old town's hill, roads, bases with runways, capture-point flags and spawns. Buildings,
// scrub, palms, rocks and effects come in later phases.

import * as THREE from 'three';
import { DesertTerrain } from './terrain.js';
import { TerrainLOD } from '../terrainLOD.js';
import { makeGroundDetail, DETAIL_MEAN } from '../groundDetail.js';
import { makeRoadTextures } from '../roadTexture.js';
import { buildRoadMesh } from '../roadMesh.js';
import { StaticBuilder } from '../staticBuilder.js';
import { WORLD, SPAWNS, POINT_SPAWNS, POINTS, BASES, TRAVEL, GROUND_BOUNDS } from './layout.js';
import { buildSea, buildBases, buildPointMarkers, buildGroundBounds } from './features.js';
import { ModelField } from '../models.js';
import { dressDesert } from './dressing.js';

export const LOD_SPLIT = { low: 1.1, medium: 1.35, high: 1.75 };

export class Desert {
  // Building takes a few seconds; `progress(text)` is told what's happening.
  static async create(scene, physics, quality, progress) {
    const d = new Desert(scene, physics);
    await d.build(quality, progress);
    return d;
  }

  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.kind = 'desert';
    this.targets = [];
    this.ammo = null;
    this.ammoCrates = [];
    const s = SPAWNS.find((p) => p.team === 0 && p.type === 'infantry');
    this.spawn = { x: s.x, z: s.z, yaw: s.yaw };
    this.bounds = GROUND_BOUNDS;
    // For the shared map checks and map screen.
    this.layout = { WORLD, SPAWNS, POINT_SPAWNS, POINTS, BASES, TRAVEL, GROUND_BOUNDS };
    this.mapPalette = 'desert';
    // Bright, hazy desert light: a pale sky, dusty horizon, strong warm sun.
    this.atmosphere = {
      fog: 0xd8cdb6,
      skyTop: 0x6d9ccc,
      skyHorizon: 0xe2d8c2,
      sun: 0xfff0d8,
      sunIntensity: 3.3,
      hemiSky: 0xc9d6e2,
      hemiGround: 0x8a7458,
      hemiIntensity: 0.62,
    };
    // Over Blue's base, looking up the isthmus to the old town.
    this.titleView = { pos: new THREE.Vector3(-700, 260, 1500), target: new THREE.Vector3(0, 30, 0) };
  }

  async build(quality, progress) {
    const tick = (text) => {
      progress(text);
      return new Promise((r) => setTimeout(r, 0));
    };
    const t0 = performance.now();
    await tick('Shaping the desert…');
    const terrain = new DesertTerrain(4242);
    this.terrain = terrain;
    await tick('Baking the desert (0%)…');
    terrain.bake((f) => progress('Baking the desert (' + Math.round(f * 100) + '%)…'));
    this.timings = { bake: Math.round(performance.now() - t0) };

    await tick('Adding physics…');
    const t1 = performance.now();
    this.physics.addHeightfield(terrain.fineN, WORLD.fineSize, terrain.fine, 'sand');
    this.physics.addHeightfield(terrain.coarseN, WORLD.size, terrain.coarseForPhysics(), 'sand');
    buildGroundBounds(this.physics);
    this.timings.physics = Math.round(performance.now() - t1);

    await tick('Drawing the ground…');
    const detail = makeGroundDetail(8, { style: 'sand' });
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      metalness: 0,
      map: detail.map,
      normalMap: detail.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
    });
    // The detail texture darkens on average; the material colour makes up for it.
    mat.color.setScalar(1 / DETAIL_MEAN);
    this.lod = new TerrainLOD(this.scene, terrain, {
      // 240 m x 2^7: covers the 20 km world; vertices line up with the 5 m physics grid.
      rootSize: 30720,
      leafSize: 240,
      splitK: LOD_SPLIT[quality] || LOD_SPLIT.medium,
      material: mat,
      buildsPerFrame: 3,
    });
    const t2 = performance.now();
    this.lod.prebuild(this.spawn.x, this.spawn.z, 7);
    this.timings.lodPrebuild = Math.round(performance.now() - t2);

    await tick('Laying roads and runways…');
    this.scene.add(buildRoadMesh(terrain, this.physics, makeRoadTextures(8, { patches: false }), { sand: 0xc7ad85, sandAmount: 0.32 }));
    this.scene.add(buildSea());
    const sb = new StaticBuilder(this.physics);
    const marks = new StaticBuilder(this.physics);
    buildBases(sb, marks, this.ammoCrates);
    this.scene.add(buildPointMarkers(terrain, sb));
    const solid = sb.build(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    if (solid) {
      this.scene.add(solid);
    }
    const markMesh = marks.build(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.9,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
    );
    if (markMesh) {
      markMesh.castShadow = false;
      this.scene.add(markMesh);
    }
    this.ammo = this.ammoCrates[0];

    await tick('Loading buildings, props and plants…');
    const t3 = performance.now();
    this.models = new ModelField(this.scene, this.physics, quality);
    await this.models.load();
    this.timings.modelLoad = Math.round(performance.now() - t3);
    await tick('Building the town, ports and bases…');
    const t4 = performance.now();
    this.dressing = dressDesert(terrain, this.models);
    this.models.build();
    this.timings.dressing = Math.round(performance.now() - t4);
    // Merge the static boxes into a few triangle-mesh colliders (fast physics).
    this.colliderStats = this.physics.flushBatches();
    this.timings.total = Math.round(performance.now() - t0);
  }

  setQuality(q) {
    this.lod.splitK = LOD_SPLIT[q] || LOD_SPLIT.medium;
    this.models.setQuality(q);
  }

  heightAt(x, z) {
    return this.terrain.sample(x, z);
  }

  waterAt(x, z) {
    return this.terrain.waterAt(x, z);
  }

  // Unused here (no range targets), kept for the shared interface.
  hitTarget() {}

  update() {
    // Nothing moves on this map yet.
  }

  // Once per rendered frame: terrain detail.
  frame(camera) {
    this.lod.update(camera.position);
    this.models.update(camera.position);
  }
}
