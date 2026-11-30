// The battleground: 20 x 20 km world, 4 x 5 km ground battle zone in the middle.
// Same interface as TestArea (spawn, ammo, targets, update, heightAt, waterAt, titleView)
// so the soldier, rifle and main loop don't care which map is loaded.

import * as THREE from 'three';
import { BattleTerrain } from './terrain.js';
import { TerrainLOD } from '../terrainLOD.js';
import { makeGroundDetail, DETAIL_MEAN } from '../groundDetail.js';
import { makeRoadTextures } from '../roadTexture.js';
import { StaticBuilder } from '../staticBuilder.js';
import { WORLD, SPAWNS, GROUND_BOUNDS, POINT_SPAWNS, POINTS, BASES, TRAVEL, RIVER } from './layout.js';
import { Vegetation } from './vegetation.js';
import { GrassTufts } from '../grass.js';
import { buildSettlements } from './settlements.js';
import { WarProps } from './warProps.js';
import { Extras } from './extras.js';
import { SmokeColumns } from '../smoke.js';
import { ParticleFX } from '../particles.js';
import { Artillery } from './artillery.js';
import { mulberry32 } from '../../core/mathx.js';
import { GROUND_BOUNDS as GB } from './layout.js';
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
    this.bounds = GROUND_BOUNDS;
    // For the shared map checks and map screen.
    this.layout = { WORLD, SPAWNS, POINT_SPAWNS, POINTS, BASES, TRAVEL, GROUND_BOUNDS, RIVER };
    // War-time weather: smoky haze, a greyer sky, a weaker, warmer sun.
    this.atmosphere = {
      fog: 0xb4ae9f,
      skyTop: 0x7d8fa0,
      skyHorizon: 0xc3bcab,
      sun: 0xffdcb0,
      sunIntensity: 2.8,
      hemiSky: 0xb8c0c4,
      hemiGround: 0x4a4430,
      hemiIntensity: 0.68,
    };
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
    this.scene.add(buildRoadMesh(terrain, this.physics, makeRoadTextures(8)));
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

    await tick('Leaving the scars of the fighting…');
    const t5 = performance.now();
    this.war = new WarProps(this.scene, terrain, this.physics, quality, this.settlements.list);
    this.timings.war = Math.round(performance.now() - t5);

    await tick('Farms, bunkers, landmarks and roadside wrecks…');
    const t6 = performance.now();
    this.extras = new Extras(this.scene, terrain, this.physics, quality, this.war.rules);
    this.ammoCrates.push(...this.extras.crates);
    this.timings.extras = Math.round(performance.now() - t6);

    await tick('Planting hedgerows and woods…');
    const t3 = performance.now();
    const houseCircles = [...this.settlements.list, ...this.extras.newHouses].map((h) => ({ x: h.x, z: h.z, r: h.rad + 3 }));
    // war.rules now also holds everything the extras placed.
    this.veg = new Vegetation(this.scene, terrain, this.physics, quality, [...this.war.avoidCircles(), ...houseCircles]);
    this.timings.vegetation = Math.round(performance.now() - t3);
    this.grass = new GrassTufts(this.scene, terrain, quality);

    // Explosions, splashes and flames.
    this.fx = new ParticleFX(this.scene, (x, z) => terrain.sample(x, z), quality);

    // Smoke columns all over: burning wrecks, the worst-hit ruins, burning fields along the
    // front, and big fires far off on the horizon. Many have flames at the bottom.
    const spots = [];
    const fire = (x, y, z, s) => this.fx.addFire(x, y, z, s);
    for (const sp of this.war.smokeSpots) {
      spots.push(sp);
      fire(sp.x, sp.y - 0.5, sp.z, 1.2);
    }
    const ruins = this.settlements.list.filter((h) => h.ruin > 0.5 && h.z > 0).sort((a, b) => b.ruin - a.ruin).slice(0, 10);
    for (const h of ruins) {
      for (const k of [1, -1]) {
        spots.push({ x: h.x * k, y: h.floorY + 3, z: h.z * k, size: 1.3 });
        fire(h.x * k, h.floorY + 1.2, h.z * k, 1.6);
      }
    }
    const rand = mulberry32(777);
    let fields = 0;
    for (let i = 0; i < 400 && fields < 16; i++) {
      const x = (rand() * 2 - 1) * (GB.x - 100);
      const z = 60 + rand() * 1700;
      if (rand() > terrain.damageAt(x, z) || terrain.waterAt(x, z) !== null) {
        continue;
      }
      const near = terrain.roadIndex.nearest(x, z, 20);
      if (near && near.d < 12) {
        continue;
      }
      fields++;
      for (const k of [1, -1]) {
        const y = terrain.sample(x * k, z * k);
        spots.push({ x: x * k, y: y + 1, z: z * k, size: 1.1 + rand() * 0.6 });
        fire(x * k, y + 0.3, z * k, 1.3);
      }
    }
    for (let i = 0; i < 5; i++) {
      const a = rand() * Math.PI * 2;
      const r = 3800 + rand() * 3500;
      for (const k of [1, -1]) {
        const x = Math.cos(a) * r * k;
        const z = Math.sin(a) * r * k;
        spots.push({ x, y: terrain.sample(x, z) + 4, z, size: 3 + rand() * 1.5 });
      }
    }
    this.smoke = new SmokeColumns(this.scene, spots, quality);
    // Merge all the static boxes into a few triangle-mesh colliders (fast physics).
    this.colliderStats = this.physics.flushBatches();
    this.timings.total = Math.round(performance.now() - t0);
  }

  setQuality(q) {
    this.lod.splitK = LOD_SPLIT[q] || LOD_SPLIT.medium;
    this.veg.setQuality(q);
    this.grass.setQuality(q);
    this.war.setQuality(q);
    this.extras.setQuality(q);
    this.smoke.setQuality(q);
    this.fx.setQuality(q);
  }

  // Sound and camera shake come from main; the barrages start once these are set.
  attachEffects(audio, onShake) {
    this.artillery = new Artillery(this.terrain, this.fx, audio, onShake);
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

  // Once per rendered frame: terrain detail, what's in draw range, smoke.
  frame(camera, dt) {
    const p = camera.position;
    this.lod.update(p);
    this.veg.update(p);
    this.grass.update(p);
    this.war.update(p);
    this.extras.update(p);
    this.smoke.update(dt || 0, camera);
    if (this.artillery && dt > 0) {
      this.artillery.update(dt, p);
    }
    this.fx.update(dt || 0, camera);
  }
}
