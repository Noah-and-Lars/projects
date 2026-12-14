// Materials for the pixel-art look (same recipe as the other videos in the series).
// Every object is drawn twice by pixelpass.js:
//   mode 0 = flat colour in 4 tones with dithering between the tones
//   mode 1 = "surface direction + object number", used to find outlines
// Object number 0 means "never draw an outline round this" (space, stars, glows, trails).
import * as THREE from 'three';

export const PAL = {
  outline: 0x05060a,
  void: 0x030409,
  // the two particles: one cool, one warm, so you can always tell them apart
  coolCore: 0xeaf6ff, cool: 0x8fd0ff, coolDeep: 0x2c5f9a,
  warmCore: 0xfff4e0, warm: 0xffc070, warmDeep: 0x8a4a1c,
  link: 0xb8b0ff,
  // the coins
  silver: 0xc9d2dc, silverDark: 0x7e8896, gold: 0xe2b85a, goldDark: 0x9a7428,
  // the measuring devices
  frame: 0x3a3f4a, frameDark: 0x262a32, frameLight: 0x6a7282, plateGrey: 0x9aa3b0,
  screenOff: 0x0e1418, lamp: 0x52e07a, magnetN: 0xa65a4e, magnetS: 0x4e6a9a,
  white: 0xf4f1e6, yellow: 0xffe23d, cyan: 0x3df2ff, green: 0x52e07a, red: 0xe8413c,
};

// Uniforms shared by every material, so one assignment changes them all.
export const G = {
  uMode: { value: 0 },
  uLightDir: { value: new THREE.Vector3(-0.35, 0.55, 0.6).normalize() },
  uTime: { value: 0 },
  uAmbient: { value: 0 },      // 0 = deep space (hard shadows), 1 = daylight on Earth (soft)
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
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol; varying vec3 vLocal; varying vec2 vUv; varying vec3 vLocalN;
void main(){
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
  vLocal = position; vLocalN = normal;
  vUv = uv;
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
  vN = normalize(transpose(inverse(mat3(modelMatrix))) * n);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

// Four tones. In deep space the dark side is very dark (there is no air to scatter light);
// on Earth (uAmbient = 1) the shadows are softer.
const TONES = /* glsl */ `
vec3 tones(vec3 base, vec3 n, vec2 px){
  float i = dot(n, normalize(uLightDir)) * 0.5 + 0.5;
  float v = i * 4.0 + (bayer4(px) - 0.5) * 0.85;
  float q = clamp(floor(v), 0.0, 3.0);
  vec3 shade = vec3(0.03, 0.035, 0.07);
  float d0 = mix(0.70, 0.50, uAmbient), d1 = mix(0.40, 0.26, uAmbient);
  if (q < 1.0) return mix(base, shade, d0);
  if (q < 2.0) return mix(base, shade, d1);
  if (q < 3.0) return base;
  return mix(base, vec3(1.0, 0.97, 0.90), 0.22);
}`;

const FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform float uEmissive; uniform float uAlpha; uniform float uAmbient;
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
  if (dot(n, cameraPosition - vWorld) < 0.0) n = -n;          // thin two-sided parts (the dish): always use the side we can see
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * n); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  vec3 c = uEmissive > 0.0 ? vCol : tones(vCol, n, px);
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
    },
    vertexShader: VERT, fragmentShader: FRAG, side: opts.side ?? THREE.FrontSide,
  });
}

// ---- a part painted with a small picture (the record's cover, the record itself), still lit in 4 tones ----
const TEX_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform sampler2D uMap; uniform float uAmbient; uniform float uEmissive;
varying vec3 vN; varying vec2 vUv; varying vec3 vCol; varying vec3 vWorld;
${COMMON}
${TONES}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  vec4 tx = texture2D(uMap, vUv);
  if (tx.a < 0.5) discard;
  vec3 n = normalize(vN); if (dot(n, cameraPosition - vWorld) < 0.0) n = -n;
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * n); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  gl_FragColor = uEmissive > 0.0 ? vec4(tx.rgb * vCol, uEmissive) : vec4(tones(tx.rgb * vCol, n, px), 0.0);
}`;
export function texMaterial(canvas, opts = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (opts.smooth) { tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; }
  else { tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; }
  const m = new THREE.ShaderMaterial({
    uniforms: { ...G, uColor: { value: new THREE.Color(opts.tint ?? 0xffffff) }, uMap: { value: tex }, uId: { value: opts.id ?? newId() }, uEmissive: { value: opts.emissive ?? 0 } },
    vertexShader: VERT, fragmentShader: TEX_FRAG, side: opts.side ?? THREE.FrontSide,
  });
  m.userData.tex = tex;
  return m;
}

// ---- deep space behind everything: almost black, with the faint band of the Milky Way ----
// The stars themselves are real points (space.js), so they stay put when the camera turns.
const SPACE_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uBandAxis; uniform float uBand;
varying vec3 vWorld;
${COMMON}
void main(){
  if (uMode == 1) { gl_FragColor = vec4(0.5, 0.5, 1.0, 0.0); return; }
  vec2 px = floor(gl_FragCoord.xy);
  vec3 d = normalize(vWorld - cameraPosition);
  vec3 c = vec3(0.010, 0.012, 0.022);
  // the Milky Way: a soft band around the sky, clumpy, with a dark dust lane down its middle
  float h = dot(d, normalize(uBandAxis));
  float n = vnoise3(d * 7.0) * 0.6 + vnoise3(d * 17.0 + 3.0) * 0.4;
  float band = exp(-h * h / 0.030) * (0.55 + 0.75 * n);
  float lane = exp(-pow((h - 0.02 - (vnoise3(d * 5.0 + 9.0) - 0.5) * 0.08) / 0.035, 2.0)) * smoothstep(0.45, 0.7, vnoise3(d * 4.0 + 1.0));
  band *= (1.0 - 0.75 * lane) * uBand;
  float b = bayer4(px);
  if (band + (b - 0.5) * 0.22 > 0.95) c = vec3(0.075, 0.072, 0.080);
  else if (band + (b - 0.5) * 0.22 > 0.62) c = vec3(0.045, 0.046, 0.062);
  else if (band + (b - 0.5) * 0.22 > 0.36) c = vec3(0.026, 0.028, 0.044);
  gl_FragColor = vec4(c, 0.0);
}`;
export function spaceMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uBandAxis: { value: new THREE.Vector3(0.35, 0.8, -0.48) }, uBand: { value: 1 } },
    vertexShader: VERT, fragmentShader: SPACE_FRAG, side: THREE.BackSide, depthWrite: false,
  });
}

// ---- stars: real points, 1 to 3 small pixels each, in believable colours (mostly white, some pale blue, some pale orange) ----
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
  if (vS > 2.5) { float m = floor(vS / 2.0); if (q.x != m && q.y != m) discard; }   // the brightest: a small plus shape
  gl_FragColor = vec4(vC * uFade, 0.0);
}`;
export function starMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...G, uFade: { value: 1 } }, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, depthWrite: false });
}

// ---- planets: lit from one side, dark on the night side ----
// uKind 0 = Earth (oceans, land, ice caps, clouds, city lights on the night side),
//       1 = the far world (a cold rusty planet round a red dwarf star, made up).
const PLANET_FRAG = /* glsl */ `
uniform int uMode; uniform float uId; uniform int uKind; uniform float uSpin; uniform vec3 uSun; uniform float uClouds;
varying vec3 vN; varying vec3 vWorld; varying vec3 vLocal;
${COMMON}
float fbm(vec3 p){ return vnoise3(p) * 0.55 + vnoise3(p * 2.1 + 7.0) * 0.28 + vnoise3(p * 4.3 + 3.0) * 0.17; }
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  vec3 n = normalize(vN);
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * n); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  vec3 p = normalize(vLocal);
  float cs = cos(uSpin), sn = sin(uSpin);
  vec3 q = vec3(p.x * cs - p.z * sn, p.y, p.x * sn + p.z * cs);
  float b = bayer4(px);
  float lat = abs(p.y);
  vec3 c; float city = 0.0;
  if (uKind == 0) {
    float h = fbm(q * 2.2);
    bool land = h > 0.53;
    c = h > 0.50 ? vec3(0.16, 0.38, 0.58) : vec3(0.10, 0.27, 0.50);          // shallow and deep sea
    if (land) {
      float dry = vnoise3(q * 3.0 + 11.0);
      c = dry > 0.58 ? vec3(0.74, 0.64, 0.42) : dry > 0.42 ? vec3(0.42, 0.52, 0.28) : vec3(0.24, 0.44, 0.22);
      if (h > 0.64) c = vec3(0.50, 0.44, 0.36);
      city = step(0.86, hash31(floor(q * 90.0))) * step(0.40, dry);
    }
    if (lat + (vnoise3(q * 6.0) - 0.5) * 0.08 > 0.84) c = vec3(0.92, 0.95, 0.97);      // ice caps
    float cl = fbm(q * vec3(2.2, 6.0, 2.2) + vec3(5.0, 1.0, 0.0)) * 0.7 + fbm(q * 7.0 + 2.0) * 0.3;
    if (cl * uClouds > 0.60 + (b - 0.5) * 0.08) { c = vec3(0.93, 0.95, 0.97); city = 0.0; }
  } else {
    float h = fbm(q * 2.6);
    c = mix(vec3(0.46, 0.24, 0.17), vec3(0.66, 0.40, 0.26), smoothstep(0.35, 0.7, h));
    if (h > 0.66) c = vec3(0.74, 0.55, 0.40);
    if (vnoise3(q * 9.0) > 0.78) c *= 0.82;                                   // craters and dark patches
    if (lat > 0.80 + (vnoise3(q * 5.0) - 0.5) * 0.1) c = vec3(0.86, 0.82, 0.80);          // frost at the poles
  }
  float l = dot(n, normalize(uSun));
  float v = l * 3.2 + 1.0 + (b - 0.5) * 0.9;
  vec3 night = vec3(0.012, 0.014, 0.024);
  if (v < 0.25) c = city > 0.5 ? vec3(1.0, 0.80, 0.45) : night;
  else if (v < 1.0) c = mix(c, vec3(0.03, 0.03, 0.06), 0.72);
  else if (v < 2.0) c = mix(c, vec3(0.04, 0.04, 0.08), 0.35);
  else if (v > 3.6) c = mix(c, vec3(1.0), 0.10);
  gl_FragColor = vec4(c, city > 0.5 && v < 0.25 ? 0.6 : 0.0);
}`;
export function planetMaterial(kind) {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uId: { value: newId() }, uKind: { value: kind }, uSpin: { value: 0 }, uSun: { value: new THREE.Vector3(1, 0.1, 0.3) }, uClouds: { value: 1 } },
    vertexShader: VERT, fragmentShader: PLANET_FRAG,
  });
}

// ---- a soft glow: a ball with a dithered halo (the particles, the stars up close, the burst) ----
// uFade 0..1 thins the whole glow out (used when the burst dies away).
const GLOW_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uInner; uniform vec3 uOuter; uniform float uFade;
varying vec3 vN; varying vec3 vWorld;
${COMMON}
void main(){
  if (uMode == 1) discard;
  vec2 px = floor(gl_FragCoord.xy);
  vec3 vd = normalize(cameraPosition - vWorld);
  float f = abs(dot(normalize(vN), vd));
  float v = f * f * uFade + (bayer4(px) - 0.5) * 0.35;
  if (v < 0.10) discard;
  vec3 c = v > 0.62 ? uInner : uOuter;
  gl_FragColor = vec4(c, v > 0.62 ? 1.0 : 0.0);
}`;
export function haloMaterial(inner, outer) {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uInner: { value: new THREE.Color(inner) }, uOuter: { value: new THREE.Color(outer) }, uFade: { value: 1 } },
    vertexShader: VERT, fragmentShader: GLOW_FRAG, depthWrite: false,
  });
}
