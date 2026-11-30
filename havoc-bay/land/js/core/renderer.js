// Renderer, scene, camera, lights, sky and graphics quality levels.
// The first-person weapon is drawn in a second pass (`vmScene`) after clearing depth,
// so it never pokes into walls.

import * as THREE from 'three';

export const QUALITY = {
  low: {
    pixelRatio: 1,
    shadows: false,
    shadowSize: 0,
    shadowRadius: 0,
    fogNear: 300,
    fogFar: 2600,
    far: 4500,
  },
  medium: {
    pixelRatio: 1.25,
    shadows: true,
    shadowSize: 1024,
    shadowRadius: 55,
    fogNear: 500,
    fogFar: 4800,
    far: 8000,
  },
  high: {
    pixelRatio: 2,
    shadows: true,
    shadowSize: 2048,
    shadowRadius: 80,
    fogNear: 800,
    fogFar: 7500,
    far: 13000,
  },
};

const SKY_TOP = new THREE.Color(0x5d8fc9);
const SKY_HORIZON = new THREE.Color(0xc9d8e2);
const FOG_COLOR = 0xbfcfd8;

export class Graphics {
  constructor(canvas, quality) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: quality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.autoClear = false;
    this.renderer.info.autoReset = false;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(FOG_COLOR, 400, 2200);
    this.scene.background = new THREE.Color(FOG_COLOR);

    this.camera = new THREE.PerspectiveCamera(75, 1, 0.1, 4000);
    this.scene.add(this.camera);

    // Lights.
    // A fairly low sun and modest sky light, so slopes and objects show light and shade.
    this.hemi = new THREE.HemisphereLight(0xc4d8f0, 0x4a4430, 0.72);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffe9c8, 3.1);
    this.sunDir = new THREE.Vector3(-0.62, 0.52, 0.45).normalize();
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.sky = this.makeSky();
    this.scene.add(this.sky);

    // Viewmodel pass: its own scene, camera and lights.
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(60, 1, 0.02, 10);
    this.vmScene.add(this.vmCamera);
    this.vmScene.add(new THREE.HemisphereLight(0xdde8ff, 0x4a4535, 1.4));
    const vmSun = new THREE.DirectionalLight(0xfff1d6, 2.0);
    vmSun.position.set(-0.5, 1, 0.6);
    this.vmScene.add(vmSun);

    this.quality = null;
    this.setQuality(quality);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  paintSky(geo, top, horizon) {
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.pow(Math.max(0, y), 0.55);
      c.copy(horizon).lerp(top, t);
      if (y < 0) {
        c.copy(horizon);
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }

  // A map's own weather: { fog, skyTop, skyHorizon, sun, sunIntensity, hemiSky, hemiGround, hemiIntensity }.
  setAtmosphere(a) {
    this.scene.fog.color.set(a.fog);
    this.scene.background.set(a.fog);
    this.paintSky(this.sky.geometry, new THREE.Color(a.skyTop), new THREE.Color(a.skyHorizon));
    this.sun.color.set(a.sun);
    this.sun.intensity = a.sunIntensity;
    this.hemi.color.set(a.hemiSky);
    this.hemi.groundColor.set(a.hemiGround);
    this.hemi.intensity = a.hemiIntensity;
  }

  makeSky() {
    const geo = new THREE.SphereGeometry(1, 24, 12);
    this.paintSky(geo, SKY_TOP, SKY_HORIZON);
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = -1;
    mesh.frustumCulled = false;
    return mesh;
  }

  setQuality(name) {
    const q = QUALITY[name] || QUALITY.medium;
    this.quality = name;
    this.q = q;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
    this.renderer.shadowMap.enabled = q.shadows;
    this.sun.castShadow = q.shadows;
    if (q.shadows) {
      const cam = this.sun.shadow.camera;
      cam.left = -q.shadowRadius;
      cam.right = q.shadowRadius;
      cam.top = q.shadowRadius;
      cam.bottom = -q.shadowRadius;
      cam.near = 1;
      cam.far = 600;
      cam.updateProjectionMatrix();
      if (this.sun.shadow.mapSize.x !== q.shadowSize) {
        this.sun.shadow.mapSize.set(q.shadowSize, q.shadowSize);
        if (this.sun.shadow.map) {
          this.sun.shadow.map.dispose();
          this.sun.shadow.map = null;
        }
      }
    }
    this.scene.fog.near = q.fogNear;
    this.scene.fog.far = q.fogFar;
    this.camera.far = q.far;
    this.sky.scale.setScalar(q.far * 0.9);
    this.camera.updateProjectionMatrix();
    // Materials compile differently with and without shadows.
    this.scene.traverse((o) => {
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          m.needsUpdate = true;
        }
      }
    });
    this.resize();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.vmCamera.aspect = w / h;
    this.vmCamera.updateProjectionMatrix();
  }

  // Keeps the shadow box centred on the player, snapped to shadow texels so edges don't shimmer.
  followSun(focus) {
    const q = this.q;
    const texel = q.shadows ? (q.shadowRadius * 2) / q.shadowSize : 1;
    const fx = Math.round(focus.x / texel) * texel;
    const fz = Math.round(focus.z / texel) * texel;
    this.sun.target.position.set(fx, focus.y, fz);
    this.sun.position.set(fx, focus.y, fz).addScaledVector(this.sunDir, 300);
    this.sky.position.copy(this.camera.position);
  }

  render() {
    const r = this.renderer;
    r.info.reset();
    r.clear();
    r.render(this.scene, this.camera);
    r.clearDepth();
    r.render(this.vmScene, this.vmCamera);
  }
}
