// Materials for the pixel-art look (same recipe as the other videos in the series).
// Every solid object is drawn twice by pixelpass.js:
//   mode 0 = flat colour in 4 tones with dithering between the tones
//   mode 1 = "surface direction + object number", used to find outlines
// Object number 0 means "never draw an outline round this" (space, stars, sky).
// The galaxies are different: their particles add up light in a separate picture, which
// pixelpass.js then steps into a few tones with a dither (see galaxyMaterial).
import * as THREE from 'three';

export const PAL = {
  outline: 0x05060a,
  void: 0x030409,
  // the night landscape
  grass: 0x22403a,
  grassHi: 0x2b4c42,
  soil: 0x2c2830,
  rock: 0x4a4f5c,
  pine: 0x183530,
  pineDark: 0x112826,
  trunk: 0x3a2a22,
  wood: 0x5a4234,
  woodDark: 0x3e2e26,
  roof: 0x34303a,
  window: 0xffc46a,
  water: 0x10182a,
  white: 0xf4f1e6,
  // light
  yellow: 0xffe23d,
  cyan: 0x3df2ff,
  green: 0x52e07a,
  red: 0xe8413c,
};

// Uniforms shared by every material, so one assignment changes them all.
export const G = {
  uMode: { value: 0 },
  uLightDir: { value: new THREE.Vector3(-0.35, 0.55, 0.6).normalize() },
  uTime: { value: 0 },
  uAmbient: { value: 0 },      // 0 = deep space (hard shadows), 1 = soft
  uNight: { value: 0 },        // 1 = moonlit night: everything a little bluer
};

let nextId = 1;
export const newId = () => { nextId = nextId >= 250 ? 1 : nextId + 1; return nextId; };

export const COMMON = /* glsl */ `
float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y); }
float hash31(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float a = mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x), mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y);
  float b = mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x), mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y);
  return mix(a, b, f.z); }
`;

export const VERT = /* glsl */ `
uniform vec3 uColor;
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol; varying vec3 vLocal;
void main(){
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
  vLocal = position;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
    n = mat3(instanceMatrix) * n;
  #endif
  vCol = uColor;
  #ifdef USE_INSTANCING_COLOR
    vCol *= instanceColor;
  #endif
  vec4 w = modelMatrix * p;
  vWorld = w.xyz;
  #ifdef USE_INSTANCING
    vN = normalize(mat3(modelMatrix) * transpose(inverse(mat3(instanceMatrix))) * normal);
  #else
    vN = normalize(transpose(inverse(mat3(modelMatrix))) * n);
  #endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// Four tones. At night the dark side is a deep blue, not black, so the land still reads.
const TONES = /* glsl */ `
vec3 tones(vec3 base, vec3 n, vec2 px){
  float i = dot(n, normalize(uLightDir)) * 0.5 + 0.5;
  float v = i * 4.0 + (bayer4(px) - 0.5) * 0.85;
  float q = clamp(floor(v), 0.0, 3.0);
  vec3 shade = mix(vec3(0.03, 0.035, 0.07), vec3(0.015, 0.02, 0.06), uNight);
  float d0 = mix(0.70, 0.50, uAmbient), d1 = mix(0.40, 0.26, uAmbient);
  vec3 hi = mix(vec3(1.0, 0.97, 0.90), vec3(0.78, 0.86, 1.0), uNight);
  if (q < 1.0) return mix(base, shade, d0);
  if (q < 2.0) return mix(base, shade, d1);
  if (q < 3.0) return base;
  return mix(base, hi, 0.22);
}`;

const FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform float uEmissive; uniform float uAlpha; uniform float uAmbient; uniform float uNight; uniform float uTex;
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol;
${COMMON}
${TONES}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  if (uAlpha < 1.0) {
    if (uMode == 1) discard;
    if (bayer4(px) >= uAlpha) discard;
  }
  vec3 n = normalize(vN);
  if (dot(n, cameraPosition - vWorld) < 0.0) n = -n;
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * n); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  vec3 base = vCol;
  // grass and soil: a speckled pattern worked out from the position (nothing flat on top of anything)
  if (uTex > 0.0) base *= 0.82 + 0.32 * step(0.55, vnoise(vWorld.xz * 1.1) * 0.7 + vnoise(vWorld.xz * 3.7) * 0.3 + (bayer4(px) - 0.5) * 0.25);
  vec3 c = uEmissive > 0.0 ? base : tones(base, n, px);
  // night: far things fade into a blue haze, in dithered steps, so the hills stand in layers
  if (uNight > 0.5 && uEmissive <= 0.0) {
    float f = clamp((length(vWorld - cameraPosition) - 45.0) / 300.0, 0.0, 0.6);
    if (bayer4(px) < f) c = mix(c, vec3(0.10, 0.13, 0.22), 0.42);
  }
  gl_FragColor = vec4(c, uEmissive);
}`;

/** A plain coloured part. opts: emissive (0..1 glow), alpha (dithered see-through), id, side */
export function partMaterial(color, opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...G,
      uColor: { value: new THREE.Color(color) },
      uId: { value: opts.id ?? newId() },
      uEmissive: { value: opts.emissive ?? 0 },
      uAlpha: { value: opts.alpha ?? 1 },
      uTex: { value: opts.tex ?? 0 },
    },
    vertexShader: VERT, fragmentShader: FRAG, side: opts.side ?? THREE.FrontSide,
  });
}

// ---- the sky behind everything: almost black, with the faint band of the Milky Way ----
// Seen from Earth on a dark night the band is brighter and a little coloured (uBand up to ~2).
// uGlow adds a soft wash of light over the whole sky (the merged galaxy, at the very end).
const SPACE_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uBandAxis; uniform float uBand; uniform float uGlow; uniform vec3 uGlowDir;
varying vec3 vWorld;
${COMMON}
void main(){
  if (uMode == 1) { gl_FragColor = vec4(0.5, 0.5, 1.0, 0.0); return; }
  vec2 px = floor(gl_FragCoord.xy);
  vec3 d = normalize(vWorld - cameraPosition);
  vec3 c = vec3(0.010, 0.012, 0.024);
  float h = dot(d, normalize(uBandAxis));
  float n = vnoise3(d * 7.0) * 0.6 + vnoise3(d * 17.0 + 3.0) * 0.4;
  float band = exp(-h * h / 0.030) * (0.55 + 0.75 * n);
  float lane = exp(-pow((h - 0.02 - (vnoise3(d * 5.0 + 9.0) - 0.5) * 0.08) / 0.035, 2.0)) * smoothstep(0.45, 0.7, vnoise3(d * 4.0 + 1.0));
  band *= (1.0 - 0.75 * lane) * uBand;
  // a soft wash round one direction (the giant merged galaxy filling the sky)
  float gl = uGlow * pow(max(dot(d, normalize(uGlowDir)), 0.0), 3.0);
  band += gl * 1.6;
  float b = bayer4(px);
  float v = band + (b - 0.5) * 0.22;
  vec3 warm = mix(vec3(1.0), vec3(1.0, 0.86, 0.66), clamp(gl * 2.0, 0.0, 1.0));
  if (v > 1.6) c = vec3(0.16, 0.15, 0.15) * warm;
  else if (v > 0.95) c = vec3(0.085, 0.082, 0.092) * warm;
  else if (v > 0.62) c = vec3(0.050, 0.051, 0.070) * warm;
  else if (v > 0.36) c = vec3(0.028, 0.030, 0.048);
  gl_FragColor = vec4(c, 0.0);
}`;
export function spaceMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uBandAxis: { value: new THREE.Vector3(0.35, 0.8, -0.48) }, uBand: { value: 1 }, uGlow: { value: 0 }, uGlowDir: { value: new THREE.Vector3(0, 1, 0) } },
    vertexShader: VERT, fragmentShader: SPACE_FRAG, side: THREE.BackSide, depthWrite: false,
  });
}

// ---- background stars: real points, 1 to 3 small pixels each, in believable colours ----
const STAR_VERT = /* glsl */ `
attribute float aSize; attribute vec3 aCol;
varying vec3 vC; varying float vS;
void main(){
  vC = aCol; vS = aSize;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize;
}`;
const STAR_FRAG = /* glsl */ `
uniform int uMode; uniform float uFade;
varying vec3 vC; varying float vS;
void main(){
  if (uMode == 1) discard;
  vec2 q = floor(gl_PointCoord * vS);
  if (vS > 2.5) { float m = floor(vS / 2.0); if (q.x != m && q.y != m) discard; }
  gl_FragColor = vec4(vC * uFade, 0.0);
}`;
export function starMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...G, uFade: { value: 1 } }, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, depthWrite: false });
}

// ---- a star seen up close: a glowing ball with a dithered halo ----
const GLOW_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uInner; uniform vec3 uOuter;
varying vec3 vN; varying vec3 vWorld;
${COMMON}
void main(){
  if (uMode == 1) discard;
  vec2 px = floor(gl_FragCoord.xy);
  vec3 vd = normalize(cameraPosition - vWorld);
  float f = abs(dot(normalize(vN), vd));
  float v = f * f + (bayer4(px) - 0.5) * 0.35;
  if (v < 0.10) discard;
  vec3 c = v > 0.62 ? uInner : uOuter;
  gl_FragColor = vec4(c, v > 0.62 ? 1.0 : 0.0);
}`;
export function haloMaterial(inner, outer) {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uInner: { value: new THREE.Color(inner) }, uOuter: { value: new THREE.Color(outer) } },
    vertexShader: VERT, fragmentShader: GLOW_FRAG, depthWrite: false,
  });
}
/** A star's surface: bright, with slowly drifting granules so it does not look like a flat disc */
const SUN_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uColor; uniform float uTime; uniform float uId;
varying vec3 vN; varying vec3 vWorld; varying vec3 vLocal;
${COMMON}
void main(){
  vec3 n = normalize(vN);
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * n); gl_FragColor = vec4(vn * 0.5 + 0.5, 0.0); return; }
  vec2 px = floor(gl_FragCoord.xy);
  vec3 vd = normalize(cameraPosition - vWorld);
  float f = abs(dot(n, vd));
  float g = vnoise3(normalize(vLocal) * 6.0 + uTime * 0.3);
  float v = f * 0.8 + g * 0.35 + (bayer4(px) - 0.5) * 0.25;
  vec3 c = v > 0.85 ? mix(uColor, vec3(1.0), 0.75) : v > 0.55 ? mix(uColor, vec3(1.0), 0.35) : uColor;
  gl_FragColor = vec4(c, 1.0);
}`;
export function sunMaterial(color) {
  return new THREE.ShaderMaterial({ uniforms: { ...G, uColor: { value: new THREE.Color(color) }, uId: { value: 0 } }, vertexShader: VERT, fragmentShader: SUN_FRAG });
}

// ---- galaxies: every particle adds its light into a separate picture (and dust adds "darkness" to the
// alpha channel). Nothing is decided here about tones: pixelpass.js steps the sum into a few levels. ----
const GAL_VERT = /* glsl */ `
attribute vec3 aCol; attribute float aKind;
uniform float uSize; uniform float uGain; uniform float uDust; uniform float uHaze; uniform float uAge;
varying vec4 vOut;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  bool dust = aKind > 2.5 && aKind < 3.5;
  float w = aKind > 3.5 ? 1.0 : aKind > 1.5 && aKind < 2.5 ? 1.5 : aKind > 0.5 && aKind < 1.5 ? 1.25 : 1.0;
  // the haze pass draws every particle as a big soft dot at low strength: the smooth glow of the disc
  gl_PointSize = uHaze > 0.5 ? uSize : 1.0;
  // uAge: long after the crash the young blue stars and pink clouds are gone; everything turns old and warm
  vec3 col = mix(aCol, vec3(1.0, 0.84, 0.62) * max(max(aCol.r, aCol.g), aCol.b) * 0.8, uAge);
  vOut = dust ? vec4(0.0, 0.0, 0.0, uDust * (1.0 - uAge)) : vec4(col * w * uGain, 0.0);
}`;
const GAL_FRAG = /* glsl */ `
uniform int uMode; uniform float uHaze;
varying vec4 vOut;
void main(){
  if (uMode == 1) discard;
  if (uHaze > 0.5) { vec2 q = gl_PointCoord - 0.5; float r = dot(q, q) * 4.0; if (r > 1.0) discard; gl_FragColor = vOut * (1.0 - r); return; }
  gl_FragColor = vOut;
}`;
export function galaxyMaterial(opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uSize: { value: opts.size ?? 1 }, uGain: { value: opts.gain ?? 1 }, uDust: { value: opts.dust ?? 1 }, uHaze: { value: opts.haze ? 1 : 0 }, uAge: { value: 0 } },
    vertexShader: GAL_VERT, fragmentShader: GAL_FRAG,
    depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  });
}
