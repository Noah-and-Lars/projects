// The look. The 3D scene is drawn very small (270x480):
//   - colours, and "surface direction + object number" for finding outlines (solid things: land, trees, stars up close)
//   - the galaxies: every particle adds its light into a separate picture (dust adds to its alpha)
// A final step combines them: dark outlines, a dithered glow round bright things, and the galaxy light
// stepped into a few tones with a dither, so the galaxies are pixel art too. The galaxies only show where
// nothing solid is in front (the sky). main.js then scales the result up 4x with hard pixel edges.
import * as THREE from 'three';
import { G, PAL } from './materials.js';
import { LOW_W, LOW_H } from './timeline.js';

export const GAL_LAYER = 2;

function target(withDepthTexture, float = false) {
  const rt = new THREE.WebGLRenderTarget(LOW_W, LOW_H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, type: float ? THREE.HalfFloatType : THREE.UnsignedByteType });
  if (withDepthTexture) rt.depthTexture = new THREE.DepthTexture(LOW_W, LOW_H);
  return rt;
}

const FRAG = /* glsl */ `
uniform sampler2D tCF, tNF, tDF, tGal;
uniform vec2 uPx; uniform float uNear, uFar, uTol, uExposure, uDustK, uSat;
uniform vec3 uOutline;
varying vec2 vUv;
float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }

// x = outline between objects, y = crease inside one object
vec2 edge(vec2 uv){
  vec4 c = texture2D(tNF, uv);
  float dc = lin(texture2D(tDF, uv).x);
  float sil = 0.0, cr = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 o = i == 0 ? vec2(1.0, 0.0) : i == 1 ? vec2(0.0, -1.0) : i == 2 ? vec2(-1.0, 0.0) : vec2(0.0, 1.0);
    vec4 s = texture2D(tNF, uv + o * uPx);
    float ds = lin(texture2D(tDF, uv + o * uPx).x);
    float tol = 0.05 * dc + uTol;
    float dd = dc - ds;
    if (dd > tol) { if (s.a > 0.002) sil = 1.0; }
    else if (dd > -tol) {
      if (abs(s.a - c.a) > 0.002) { if (s.a > c.a) sil = 1.0; }
      else if (c.a < 0.002) {}
      else if (i < 2 && dot(c.rgb * 2.0 - 1.0, s.rgb * 2.0 - 1.0) < 0.80) cr = 1.0;
    }
  }
  return vec2(sil, cr);
}
vec3 glow(vec2 uv){
  vec3 g = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7853982;
    vec2 d = vec2(cos(a), sin(a));
    vec4 s1 = texture2D(tCF, uv + d * 2.0 * uPx); g += s1.rgb * s1.a;
    vec4 s2 = texture2D(tCF, uv + d * 4.0 * uPx); g += s2.rgb * s2.a * 0.5;
  }
  return g / 6.0;
}
// galaxy light -> a few pixel-art tones
vec3 galaxy(vec2 uv, float b){
  vec4 g = texture2D(tGal, uv);
  vec3 l = g.rgb * exp(-g.a * uDustK) * uExposure;
  float m = max(l.r, max(l.g, l.b));
  if (m < 1e-4) return vec3(0.0);
  vec3 hue = l / m;
  float grey = dot(hue, vec3(0.3, 0.5, 0.2));
  hue = clamp(mix(vec3(grey), hue, uSat), 0.0, 1.0);
  float v = 1.0 - exp(-m);                       // 0..1, soft at the top
  float q = floor(v * 6.0 + (b - 0.5) * 1.15);
  if (q < 1.0) return vec3(0.0);
  if (q < 2.0) return hue * 0.11;
  if (q < 3.0) return hue * 0.24;
  if (q < 4.0) return hue * 0.45;
  if (q < 5.0) return hue * 0.72;
  return mix(hue, vec3(1.0, 0.98, 0.94), 0.55);
}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  float b = bayer4(px);
  vec4 cf = texture2D(tCF, vUv);
  vec2 ef = edge(vUv);
  vec3 col = cf.rgb;
  if (cf.a < 0.5) { if (ef.x > 0.5) col = uOutline; else if (ef.y > 0.5) col = cf.rgb * 0.62; }
  float emis = cf.a;
  // the galaxies: only where nothing solid is in front (the far sky)
  float sky = step(0.99999, texture2D(tDF, vUv).x);
  if (sky > 0.5) col = min(col + galaxy(vUv, b), vec3(1.0));
  vec3 g = glow(vUv);
  float ga = max(g.r, max(g.g, g.b));
  if (emis < 0.5 && ga > 0.02) {
    float a = clamp(ga * 2.4, 0.0, 0.8);
    if (b < a) col = mix(col, g / ga, 0.7);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export function createPixelPass(renderer) {
  const rt = { CF: target(false), NF: target(true), GAL: target(false, true) };
  const quadScene = new THREE.Scene();
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tCF: { value: rt.CF.texture }, tNF: { value: rt.NF.texture }, tDF: { value: rt.NF.depthTexture }, tGal: { value: rt.GAL.texture },
      uPx: { value: new THREE.Vector2(1 / LOW_W, 1 / LOW_H) },
      uNear: { value: 1 }, uFar: { value: 1000 }, uTol: { value: 0.5 }, uExposure: { value: 1 }, uDustK: { value: 1 }, uSat: { value: 1.2 },
      uOutline: { value: new THREE.Color(PAL.outline) },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: FRAG,
    depthTest: false, depthWrite: false,
  });
  quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const bg = new THREE.Color(PAL.void), flat = new THREE.Color(0x8080ff), black = new THREE.Color(0);

  function pass(scene, camera, targetRT, mode, clear) {
    G.uMode.value = mode;
    renderer.setRenderTarget(targetRT);
    renderer.setClearColor(clear, 0);
    renderer.clear();
    renderer.render(scene, camera);
  }

  /** o: tol (metres of depth that count as an edge), exposure and dust (galaxy tones), sat (galaxy colour) */
  function render(scene, camera, o = {}) {
    mat.uniforms.uTol.value = o.tol ?? 0.5;
    mat.uniforms.uExposure.value = o.exposure ?? 1;
    mat.uniforms.uDustK.value = o.dust ?? 1;
    mat.uniforms.uSat.value = o.sat ?? 1.25;
    camera.layers.set(0);
    pass(scene, camera, rt.CF, 0, bg);
    pass(scene, camera, rt.NF, 1, flat);
    camera.layers.set(GAL_LAYER);
    pass(scene, camera, rt.GAL, 0, black);
    camera.layers.set(0);
    mat.uniforms.uNear.value = camera.near; mat.uniforms.uFar.value = camera.far;
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCam);
  }
  return { render };
}
