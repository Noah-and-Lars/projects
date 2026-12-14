// The look. The 3D scene is drawn very small (270x480) several times:
//   - colours, and "surface direction + object number" for finding outlines
//   - once with the "shell" (a skin that can turn see-through) on, once with it off, once with only the shell
// A final step combines them: dark outlines, the glowing x-ray skin, and a dithered glow round
// bright things. main.js then scales the result up 4x with hard pixel edges.
// Object number 0 (sky, ground, clouds) never gets an outline.
import * as THREE from 'three';
import { G, PAL } from './materials.js';
import { LOW_W, LOW_H } from './timeline.js';

function target(withDepthTexture) {
  const rt = new THREE.WebGLRenderTarget(LOW_W, LOW_H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  if (withDepthTexture) rt.depthTexture = new THREE.DepthTexture(LOW_W, LOW_H);
  return rt;
}

const FRAG = /* glsl */ `
uniform sampler2D tCF, tNF, tDF, tCI, tNI, tDI, tNS, tDS;
uniform vec2 uPx; uniform float uXray, uNear, uFar, uTol, uOld, uTime; uniform vec3 uOutline;
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
varying vec2 vUv;
float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }

// x = outline between objects, y = crease inside one object
vec2 edge(sampler2D tN, sampler2D tD, vec2 uv){
  vec4 c = texture2D(tN, uv);
  float dc = lin(texture2D(tD, uv).x);
  float sil = 0.0, cr = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 o = i == 0 ? vec2(1.0, 0.0) : i == 1 ? vec2(0.0, -1.0) : i == 2 ? vec2(-1.0, 0.0) : vec2(0.0, 1.0);
    vec4 s = texture2D(tN, uv + o * uPx);
    float ds = lin(texture2D(tD, uv + o * uPx).x);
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
vec3 glow(sampler2D t, vec2 uv){
  vec3 g = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7853982;
    vec2 d = vec2(cos(a), sin(a));
    vec4 s1 = texture2D(t, uv + d * 2.0 * uPx); g += s1.rgb * s1.a;
    vec4 s2 = texture2D(t, uv + d * 4.0 * uPx); g += s2.rgb * s2.a * 0.5;
  }
  return g / 6.0;
}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  float b = bayer4(px);
  float check = mod(px.x + px.y, 2.0);
  vec3 col; float emis; vec3 g;
  if (uXray > 0.0 && b < uXray) {
    // cover off: insides in full colour, cover as a pale tint with a bright outline
    vec4 ci = texture2D(tCI, vUv);
    vec2 ei = edge(tNI, tDI, vUv);
    col = ci.rgb;
    if (ci.a < 0.5) { if (ei.x > 0.5) col = uOutline; else if (ei.y > 0.5) col = ci.rgb * 0.62; }
    vec4 ns = texture2D(tNS, vUv);
    float inShell = step(0.002, ns.a);
    vec2 es = edge(tNS, tDS, vUv);
    if (inShell > 0.5) col = mix(col, vec3(0.45, 1.0, 0.5), 0.06 + 0.05 * check);
    if (es.x > 0.5 || (es.y > 0.5 && inShell > 0.5)) col = vec3(0.49, 1.0, 0.42);
    emis = ci.a;
    g = glow(tCI, vUv);
  } else {
    vec4 cf = texture2D(tCF, vUv);
    vec2 ef = edge(tNF, tDF, vUv);
    col = cf.rgb;
    if (cf.a < 0.5) { if (ef.x > 0.5) col = uOutline; else if (ef.y > 0.5) col = cf.rgb * 0.62; }
    emis = cf.a;
    g = glow(tCF, vUv);
  }
  float ga = max(g.r, max(g.g, g.b));
  if (emis < 0.5 && ga > 0.02) {
    float a = clamp(ga * 2.4, 0.0, 0.8);
    if (b < a) col = mix(col, g / ga, 0.7);
  }
  if (uOld > 0.0) {
    // 1977: old colour film. Washed out and warm, faded blacks, grain, a darker edge, now and then a scratch.
    float l = dot(col, vec3(0.3, 0.55, 0.15));
    vec3 old = mix(vec3(l * 1.10 + 0.05, l * 0.98 + 0.04, l * 0.78 + 0.03), col * vec3(1.0, 0.92, 0.74) + 0.04, 0.35);
    float fr = floor(uTime * 24.0);
    old += (hash21(px + fr * 37.0) - 0.5) * 0.06;
    vec2 q = vUv - 0.5; old *= 1.0 - dot(q * vec2(1.3, 0.9), q * vec2(1.3, 0.9)) * 0.9;
    float sx = floor(hash21(vec2(fr, 3.0)) * 270.0);
    if (hash21(vec2(fr, 7.0)) > 0.55 && abs(px.x - sx) < 0.5 && hash21(vec2(fr, px.y * 0.02)) > 0.3) old = vec3(0.86, 0.80, 0.66);
    if (hash21(vec2(fr, 11.0)) > 0.8 && length(px - vec2(hash21(vec2(fr, 1.0)) * 270.0, hash21(vec2(fr, 2.0)) * 480.0)) < 1.5) old = vec3(0.05, 0.04, 0.03);
    col = mix(col, old, uOld);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export function createPixelPass(renderer) {
  const rt = { CF: target(false), NF: target(true), CI: target(false), NI: target(true), NS: target(true) };
  const quadScene = new THREE.Scene();
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      tCF: { value: rt.CF.texture }, tNF: { value: rt.NF.texture }, tDF: { value: rt.NF.depthTexture },
      tCI: { value: rt.CI.texture }, tNI: { value: rt.NI.texture }, tDI: { value: rt.NI.depthTexture },
      tNS: { value: rt.NS.texture }, tDS: { value: rt.NS.depthTexture },
      uPx: { value: new THREE.Vector2(1 / LOW_W, 1 / LOW_H) },
      uXray: { value: 0 }, uNear: { value: 1 }, uFar: { value: 1000 }, uTol: { value: 0.5 }, uOld: { value: 0 }, uTime: { value: 0 },
      uOutline: { value: new THREE.Color(PAL.outline) },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: FRAG,
    depthTest: false, depthWrite: false,
  });
  quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const bg = new THREE.Color(PAL.void), flat = new THREE.Color(0x8080ff);

  function pass(scene, camera, targetRT, mode) {
    G.uMode.value = mode;
    renderer.setRenderTarget(targetRT);
    renderer.setClearColor(mode === 0 ? bg : flat, 0);
    renderer.clear();
    renderer.render(scene, camera);
  }

  /** tol: how many metres of depth difference count as an edge (small for close-ups of small things) */
  function render(scene, camera, shell, xray, tol = 0.5, old = 0, time = 0) {
    mat.uniforms.uTol.value = tol; mat.uniforms.uOld.value = old; mat.uniforms.uTime.value = time;
    camera.layers.set(0);
    shell.visible = true;
    pass(scene, camera, rt.CF, 0);
    pass(scene, camera, rt.NF, 1);
    if (xray > 0) {
      shell.visible = false;
      pass(scene, camera, rt.CI, 0);
      pass(scene, camera, rt.NI, 1);
      shell.visible = true;
      camera.layers.set(1);
      pass(scene, camera, rt.NS, 1);
      camera.layers.set(0);
    }
    mat.uniforms.uXray.value = xray >= 0.999 ? 1.01 : xray;
    mat.uniforms.uNear.value = camera.near; mat.uniforms.uFar.value = camera.far;
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCam);
  }
  return { render };
}
