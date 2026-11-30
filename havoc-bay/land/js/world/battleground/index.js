// The battleground: 20 x 20 km world, 4 x 5 km ground battle zone in the middle.
// Same interface as TestArea (spawn, ammo, targets, update, heightAt, waterAt, titleView)
// so the soldier, rifle and main loop don't care which map is loaded.

import * as THREE from 'three';
import { BattleTerrain } from './terrain.js';
import { TerrainLOD } from '../terrainLOD.js';
import { makeGroundDetail, DETAIL_MEAN } from '../groundDetail.js';
import { StaticBuilder } from '../staticBuilder.js';
import { WORLD, SPAWNS, GROUND_BOUNDS } from './layout.js';
import { Vegetation } from './vegetation.js';
import { GrassTufts } from '../grass.js';
import { buildSettlements } from './settlements.js';
import {
  buildRoadMesh,
  buildBridges,
  buildWater,
  buildBases,
  buildPointMarkers,
  buildGroundBounds,
} from './features.js';

export const LOD_SPLIT = { low: 1.1, medium: 1.35, high: 1.75 };

export class Battleground {
  // Building takes a few seconds; `progress(text)` is told what's happening.
  static async create(scene, physics, quality, progress) {
    const bg = new Battleground(scene, physics);
    await bg.build(quality, progress);
    return bg;
  }

  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.kind = 'battleground';
    this.targets = [];
    this.ammo = null;
    this.ammoCrates = [];
    const s = SPAWNS.find((p) => p.team === 0 && p.type === 'infantry');
    this.spawn = { x: s.x, z: s.z, yaw: s.yaw };
    this.boundary = Math.max(GROUND_BOUNDS.x, GROUND_BOUNDS.z);
    this.titleView = { pos: new THREE.Vector3(700, 300, 1700), target: new THREE.Vector3(-100, 20, 100) };
  }

  async build(quality, progress) {
    const tick = (text) => {
      progress(text);
      return new Promise((r) => setTimeout(r, 0));
    };
    const t0 = performance.now();
    await tick('Shaping the land…');
    const terrain = new BattleTerrain(7171);
    this.terrain = terrain;
    await tick('Baking the battleground (0%)…');
    terrain.bake((f) => progress('Baking the battleground (' + Math.round(f * 100) + '%)…'));
    this.timings = { bake: Math.round(performance.now() - t0) };

    await tick('Adding physics…');
    const t1 = performance.now();
    this.physics.addHeightfield(terrain.fineN, WORLD.fineSize, terrain.fine, 'grass');
    this.physics.addHeightfield(terrain.coarseN, WORLD.size, terrain.coarseForPhysics(), 'grass');
    buildGroundBounds(this.physics);
    this.timings.physics = Math.round(performance.now() - t1);

    await tick('Drawing the ground…');
    const detail = makeGroundDetail(8);
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      metalness: 0,
      map: detail.map,
      normalMap: detail.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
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

    await tick('Laying roads and bridges…');
    this.scene.add(buildRoadMesh(terrain, this.physics));
    this.scene.add(buildWater(terrain));
    const sb = new StaticBuilder(this.physics);
    const marks = new StaticBuilder(this.physics);
    this.bridges = buildBridges(terrain, sb);
    buildBases(sb, marks, this.ammoCrates);
    this.scene.add(buildPointMarkers(terrain, sb));
    const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    const solid = sb.build(solidMat);
    if (solid) {
      this.scene.add(solid);
    }
    const markMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const markMesh = marks.build(markMat);
    if (markMesh) {
      markMesh.castShadow = false;
      this.scene.add(markMesh);
    }
    this.ammo = this.ammoCrates[0];

    await tick('Building villages and the town…');
    const t4 = performance.now();
    this.settlements = buildSettlements(this.scene, terrain, this.physics);
    this.timings.settlements = Math.round(performance.now() - t4);

    await tick('Planting hedgerows and woods…');
    const t3 = performance.now();
    this.veg = new Vegetation(this.scene, terrain, this.physics, quality);
    this.timings.vegetation = Math.round(performance.now() - t3);
    this.grass = new GrassTufts(this.scene, terrain, quality);
    // Merge all the static boxes into a few triangle-mesh colliders (fast physics).
    this.colliderStats = this.physics.flushBatches();
    this.timings.total = Math.round(performance.now() - t0);
  }

  setQuality(q) {
    this.lod.splitK = LOD_SPLIT[q] || LOD_SPLIT.medium;
    this.veg.setQuality(q);
    this.grass.setQuality(q);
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

  // Once per rendered frame: choose terrain detail around the camera.
  frame(camPos) {
    this.lod.update(camPos);
    this.veg.update(camPos);
    this.grass.update(camPos);
  }
}
