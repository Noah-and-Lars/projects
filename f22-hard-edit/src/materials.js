// Materials for the pixel-art look (same recipe as the other videos in the series).
// Every object is drawn twice by pixelpass.js:
//   mode 0 = flat colour in 4 tones with dithering between the tones
//   mode 1 = "surface direction + object number", used to find outlines
// Object number 0 means "never draw an outline round this" (sky, ground, clouds, flames).
import * as THREE from 'three';

export const PAL = {
  outline: 0x06070c,
  void: 0x0a0c13,
  ink: 0x12151f,
  // the jet: two greys, paler edges, a gold-tinted canopy
  jet: 0x7f8998,
  jetDark: 0x626b7a,
  jetEdge: 0xa3acb8,
  jetBelly: 0x8a93a1,
  bay: 0xd9dce0,
  canopy: 0xd09a3a,
  nozzle: 0x3c404d,
  nozzleIn: 0x23252e,
  // metals
  steel: 0x9aa2b4,
  steelDark: 0x545b6e,
  titanium: 0xb9c4d6,
  blade: 0xcfd8e6,
  comp: 0x6f8fd0,
  compDark: 0x4a62a8,
  hotMetal: 0xa8603f,
  hotMetalB: 0x8c4d34,
  casing: 0x4a5062,
  pipe: 0xc9a23a,
  // cockpit
  tub: 0x2b2f3a,
  panel: 0x1b1e27,
  seat: 0x30343c,
  suit: 0x4f5a45,
  helmet: 0x8b939e,
  visor: 0x20242c,
  glove: 0x3a3f36,
  // missile and drone
  missile: 0xdfe2e6,
  missileGrey: 0xa9afb9,
  band: 0xe8c12a,
  bandBrown: 0x7a5236,
  board: 0x2e8a5a,
  chip: 0x1c1f26,
  copper: 0xc98a4a,
  grain: 0x6a6f7c,
  drone: 0xf07a1e,
  droneDark: 0xb8541a,
  // light and accents
  cyan: 0x3df2ff,
  yellow: 0xffe23d,
  hot: 0xff8a2a,
  white: 0xf4f1e6,
  green: 0x52e07a,
  red: 0xe8413c,
};

// Uniforms shared by every material, so one assignment changes them all.
export const G = {
  uMode: { value: 0 },
  uLightDir: { value: new THREE.Vector3(-0.35, 0.55, 0.6).normalize() },
  uTime: { value: 0 },
  uScroll: { value: new THREE.Vector3() },   // how far the world has slid past the jet
};

let nextId = 1;
export const newId = () => { nextId = nextId >= 250 ? 1 : nextId + 1; return nextId; };

export const COMMON = /* glsl */ `
float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y); }
`;

export const VERT = /* glsl */ `
uniform vec3 uColor;
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol; varying vec3 vLocal; varying vec2 vUv;
void main(){
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
  vLocal = position;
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
  vN = normalize(transpose(inverse(mat3(modelMatrix))) * n);     // correct even when a part is stretched
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const TONES = /* glsl */ `
vec3 tones(vec3 base, vec3 n, vec2 px){
  float i = dot(n, normalize(uLightDir)) * 0.5 + 0.5;
  float v = i * 4.0 + (bayer4(px) - 0.5) * 0.85;
  float q = clamp(floor(v), 0.0, 3.0);
  vec3 shade = vec3(0.05, 0.05, 0.14);
  if (q < 1.0) return mix(base, shade, 0.52);
  if (q < 2.0) return mix(base, shade, 0.27);
  if (q < 3.0) return base;
  return mix(base, vec3(1.0, 0.93, 0.84), 0.24);      // the low sun: a slightly warm top tone
}`;

const FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform float uEmissive; uniform float uAlpha; uniform float uHeat;
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol;
${COMMON}
${TONES}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  if (uAlpha < 1.0) {
    if (uMode == 1) discard;                 // see-through things get no outline
    if (bayer4(px) >= uAlpha) discard;
  }
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  if (uMode == 1) {
    vec3 vn = normalize(mat3(viewMatrix) * n);
    gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0);
    return;
  }
  vec3 c = uEmissive > 0.0 ? vCol : tones(vCol, n, px);
  // heat: the part glows from dull orange to yellow-white as it warms up
  if (uHeat > 0.0) {
    vec3 hot = mix(vec3(1.0, 0.42, 0.16), vec3(1.0, 0.86, 0.42), uHeat);
    float k = uHeat * 0.85;
    c = bayer4(px) < k ? mix(c, hot, 0.85) : mix(c, hot, 0.35 * uHeat);
  }
  gl_FragColor = vec4(c, max(uEmissive, uHeat * 0.42));
}`;

/** A plain coloured part. opts: emissive (0..1 glow), alpha (dithered see-through), heat (0..1), id, side */
export function partMaterial(color, opts = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...G,
      uColor: { value: new THREE.Color(color) },
      uId: { value: opts.id ?? newId() },
      uEmissive: { value: opts.emissive ?? 0 },
      uAlpha: { value: opts.alpha ?? 1 },
      uHeat: { value: opts.heat ?? 0 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: opts.side ?? THREE.FrontSide,
  });
  return m;
}

// ---- the sky at dusk: flat bands of colour with dithered joins, a low sun, far streaks of cloud ----
const SKY_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uSunDir;
varying vec3 vWorld;
${COMMON}
vec3 band(float e){
  // e: -1 straight down .. 0 horizon .. 1 straight up
  if (e < -0.02) return vec3(0.30, 0.20, 0.30);
  if (e < 0.035) return vec3(1.00, 0.80, 0.52);
  if (e < 0.085) return vec3(0.98, 0.62, 0.42);
  if (e < 0.15) return vec3(0.86, 0.46, 0.46);
  if (e < 0.24) return vec3(0.62, 0.38, 0.54);
  if (e < 0.36) return vec3(0.40, 0.31, 0.56);
  if (e < 0.52) return vec3(0.26, 0.25, 0.50);
  if (e < 0.72) return vec3(0.17, 0.19, 0.41);
  return vec3(0.11, 0.13, 0.31);
}
void main(){
  if (uMode == 1) { gl_FragColor = vec4(0.5, 0.5, 1.0, 0.0); return; }
  vec2 px = floor(gl_FragCoord.xy);
  vec3 d = normalize(vWorld - cameraPosition);
  float e = asin(clamp(d.y, -1.0, 1.0)) / 1.5708;
  float az = atan(d.z, d.x);
  vec3 c = band(e + (bayer4(px) - 0.5) * 0.045);
  // far streaks of cloud near the horizon, lit from below
  float n = vnoise(vec2(az * 7.0, e * 95.0)) * 0.65 + vnoise(vec2(az * 19.0 + 4.0, e * 190.0)) * 0.35;
  float cover = smoothstep(0.02, 0.10, e) * (1.0 - smoothstep(0.20, 0.42, e));
  if (n * cover > 0.50) c = e < 0.13 ? vec3(0.99, 0.74, 0.60) : vec3(0.80, 0.52, 0.60);
  else if (n * cover > 0.455) c = vec3(0.52, 0.34, 0.52);
  float a = 0.0;
  float s = dot(d, normalize(uSunDir));
  if (s > 0.9984) { c = vec3(1.0, 0.97, 0.84); a = 0.9; }
  else if (s > 0.9955 && bayer4(px) < 0.6) c = vec3(1.0, 0.90, 0.64);
  gl_FragColor = vec4(c, a);
}`;
export function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uSunDir: { value: new THREE.Vector3(-0.55, 0.07, 0.83) } },
    vertexShader: VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false,
  });
}

// ---- the desert test range far below: sand, dune ridges, a dry lake bed, dirt roads, a runway and painted target rings ----
const GROUND_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uScroll;
varying vec3 vWorld;
${COMMON}
void main(){
  if (uMode == 1) { gl_FragColor = vec4(0.5, 0.5, 1.0, 0.0); return; }
  vec2 px = floor(gl_FragCoord.xy);
  vec2 uv = (vWorld.xz + uScroll.xz) * 0.01;
  float b = bayer4(px);
  float dist = length(vWorld.xz - cameraPosition.xz);
  float n = vnoise(uv * 0.35) * 0.6 + vnoise(uv * 1.3 + 7.0) * 0.4;
  vec3 c = vec3(0.50, 0.33, 0.32);                                   // sand in the last light
  if (n + (b - 0.5) * 0.10 > 0.56) c = vec3(0.62, 0.41, 0.35);
  if (n + (b - 0.5) * 0.10 < 0.40) c = vec3(0.38, 0.26, 0.31);
  // dune ridges: thin lit lines with a shadow behind
  float r = fract(uv.x * 1.7 + uv.y * 0.3 + vnoise(uv * vec2(0.5, 1.1)) * 0.9);
  if (dist < 5200.0 && n > 0.47) { if (r < 0.07) c = vec3(0.70, 0.47, 0.38); else if (r < 0.16) c = vec3(0.40, 0.27, 0.31); }
  // a dry lake bed, pale and cracked
  vec2 lk = mod(uv + vec2(30.0, 22.0), vec2(96.0, 70.0)) - vec2(48.0, 35.0);
  float lake = length(lk * vec2(1.0, 1.7)) + vnoise(uv * 0.8) * 5.0;
  if (lake < 16.0) { c = vec3(0.78, 0.62, 0.55); if (hash21(floor(uv * 1.5)) > 0.8) c = vec3(0.70, 0.54, 0.50);
    // the runway and its taxi track on the lake bed
    if (abs(lk.y) < 0.35 && abs(lk.x) < 11.0) c = mod(floor(lk.x * 1.2), 2.0) < 1.0 && abs(lk.y) < 0.06 ? vec3(0.9, 0.86, 0.78) : vec3(0.22, 0.2, 0.25);
  }
  // target rings painted on the range
  vec2 tg = mod(uv + vec2(11.0, 40.0), vec2(64.0, 88.0)) - vec2(32.0, 44.0);
  float tr = length(tg);
  if (tr < 3.6 && mod(floor(tr * 1.6), 2.0) < 1.0) c = vec3(0.86, 0.78, 0.70);
  // long straight dirt roads
  if (abs(fract(uv.y / 37.0 + 0.3) - 0.5) < 0.0035 || abs(fract((uv.x + uv.y * 0.35) / 53.0) - 0.5) < 0.0028) c = vec3(0.70, 0.52, 0.44);
  // haze towards the horizon
  float fog = smoothstep(2500.0, 11000.0, dist);
  if (b < fog * 1.15) c = mix(c, vec3(0.62, 0.40, 0.42), 0.55 + 0.45 * fog);
  gl_FragColor = vec4(c, 0.0);
}`;
export function groundMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) } }, vertexShader: VERT, fragmentShader: GROUND_FRAG });
}

// ---- clouds: soft lumps in three tones, peach where the sun catches them, slate-violet in shadow ----
const CLOUD_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir;
varying vec3 vN; varying vec3 vWorld;
${COMMON}
void main(){
  if (uMode == 1) { gl_FragColor = vec4(0.5, 0.5, 1.0, 0.0); return; }
  vec2 px = floor(gl_FragCoord.xy);
  vec3 n = normalize(vN);
  float i = dot(n, normalize(vec3(-0.55, 0.25, 0.83))) * 0.5 + 0.5 + n.y * 0.12;
  float v = i * 3.0 + (bayer4(px) - 0.5) * 0.9;
  vec3 c = v < 1.05 ? vec3(0.36, 0.30, 0.50) : v < 1.9 ? vec3(0.60, 0.40, 0.56) : v < 2.62 ? vec3(0.90, 0.60, 0.58) : vec3(1.0, 0.84, 0.72);
  float dist = length(vWorld - cameraPosition);
  float fog = smoothstep(900.0, 5000.0, dist);
  if (bayer4(px + 2.0) < fog) c = mix(c, vec3(0.70, 0.44, 0.50), 0.6);
  gl_FragColor = vec4(c, 0.0);
}`;
export function cloudMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) } }, vertexShader: VERT, fragmentShader: CLOUD_FRAG });
}

// ---- flame: the afterburner plume and the missile's rocket plume ----
// The shape is a cone along -x in its own space, from x = 0 (the nozzle) to x = -1 (the tip).
// uPower: 0 = out, 1 = full. Bright "shock diamonds" march down the middle.
const FLAME_FRAG = /* glsl */ `
uniform int uMode; uniform float uPower; uniform float uTime; uniform float uDiamonds; uniform vec3 uTint;
varying vec3 vN; varying vec3 vWorld; varying vec3 vLocal;
${COMMON}
void main(){
  if (uMode == 1) discard;
  vec2 px = floor(gl_FragCoord.xy);
  float b = bayer4(px);
  float u = clamp(-vLocal.x, 0.0, 1.0);                              // 0 at the nozzle .. 1 at the tip
  vec3 n = normalize(vN);
  vec3 vd = normalize(cameraPosition - vWorld);
  float f = abs(dot(n, vd));                                         // 1 = looking through the thick middle
  float flick = hash21(vec2(floor(u * 14.0 - uTime * 22.0), floor(uTime * 30.0)));
  float body = (f + 0.75) * (1.0 - u * u) * uPower * (0.85 + 0.3 * flick);
  if (body < b * 0.9 + 0.12) discard;
  float dia = 0.5 + 0.5 * cos(u * uDiamonds * 6.2832 - 1.2);
  float v = (0.35 + 0.65 * f * f) * (1.15 - u) + dia * 0.42 * (1.0 - u) + (b - 0.5) * 0.22;
  vec3 c;
  if (v > 0.92) c = vec3(1.0, 0.99, 0.90);
  else if (v > 0.62) c = vec3(1.0, 0.86, 0.46);
  else if (v > 0.36) c = uTint;
  else c = mix(uTint, vec3(0.62, 0.36, 0.72), 0.55);
  gl_FragColor = vec4(c, 0.9);
}`;
export function flameMaterial(tint = 0xff9a3c, diamonds = 5) {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uPower: { value: 1 }, uDiamonds: { value: diamonds }, uTint: { value: new THREE.Color(tint) } },
    vertexShader: VERT, fragmentShader: FLAME_FRAG, side: THREE.DoubleSide,
  });
}

// ---- a picture on a cockpit screen (a small canvas drawn elsewhere), lit from inside ----
const SCREEN_FRAG = /* glsl */ `
uniform int uMode; uniform sampler2D uMap; uniform float uId;
varying vec2 vUv; varying vec3 vN;
void main(){
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * normalize(vN)); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  gl_FragColor = vec4(texture2D(uMap, vUv).rgb, 0.0);
}`;
export function screenMaterial(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  const m = new THREE.ShaderMaterial({ uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uMap: { value: tex }, uId: { value: newId() } }, vertexShader: VERT, fragmentShader: SCREEN_FRAG });
  m.userData.tex = tex;
  return m;
}
