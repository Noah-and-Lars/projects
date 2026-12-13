// Materials for the pixel-art look.
// Every object is drawn twice by pixelpass.js:
//   mode 0 = flat colour in 4 tones with dithering between the tones
//   mode 1 = "surface direction + object number", used to find outlines
import * as THREE from 'three';

export const PAL = {
  outline: 0x06070c,
  void: 0x0a0c13,
  ink: 0x12151f,
  // old plant: weathered concrete panels
  concrete: 0x8b8f96,
  concreteB: 0x7d8189,
  concreteDark: 0x555a64,
  concreteOld: 0x6f7073,
  soot: 0x2a2b30,
  rubble: 0x4a4b50,
  rubbleB: 0x64656a,
  rust: 0x8a4b32,
  rustDark: 0x5e3324,
  sarco: 0x4b4d54,          // the 1986 cover: dark grey concrete and steel
  sarcoB: 0x3d3f46,
  sarcoSteel: 0x6d7078,
  glassOld: 0x1b2634,
  stackWhite: 0xcfd0cc,
  stackRed: 0xa8473c,
  // steel and machines
  steel: 0x9aa2b4,
  steelDark: 0x545b6e,
  charcoal: 0x23272e,
  arch: 0xc6ccd6,           // the modern shelter: bright steel cladding
  archB: 0xb3bac6,
  archRib: 0x8790a2,
  archIn: 0x6f7788,
  // ground
  grass: 0x1d2b24,
  asphalt: 0x23272e,
  // light and warning colours
  lamp: 0xfff0c4,
  windowLit: 0xffd27a,
  screen: 0x7fd4ff,
  cyan: 0x3df2ff,
  blue: 0x3d8bff,
  hot: 0xff7a2a,
  ember: 0xff4a1c,
  red: 0xe8413c,
  orange: 0xf0902a,
  yellow: 0xffe23d,
  hivis: 0xf2c21a,
  green: 0x52e07a,
  white: 0xf4f1e6,
  cream: 0xd9d2bd,
  // people and uniforms
  skin: 0xe9b08a,
  skinB: 0xc98f6a,
  hair: 0x3a2a20,
  hairGrey: 0x9a9a9a,
  suit: 0x2a3142,
  suitB: 0x3a3f4a,
  shirt: 0xe6e8ee,
  olive: 0x5d6642,
  oliveDark: 0x3f472f,
  khaki: 0x8c855f,
  lead: 0x70757c,
  hazmat: 0xe9e4cf,
  navy: 0x262c3e,
  wood: 0x6a4e36,
};

// Uniforms shared by every material, so one assignment changes them all.
export const G = {
  uMode: { value: 0 },
  uLightDir: { value: new THREE.Vector3(-0.45, 0.8, 0.5).normalize() },
  uDay: { value: 0 },       // 0 = night, 1 = overcast day (sky and ground get lighter)
  uTime: { value: 0 },
};

let nextId = 1;
export const newId = () => { nextId = nextId >= 250 ? 1 : nextId + 1; return nextId; };

const COMMON = /* glsl */ `
float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;

const VERT = /* glsl */ `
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
  vN = normalize(mat3(modelMatrix) * n);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const TONES = /* glsl */ `
vec3 tones(vec3 base, vec3 n, vec2 px){
  float i = dot(n, normalize(uLightDir)) * 0.5 + 0.5;
  float v = i * 4.0 + (bayer4(px) - 0.5) * 0.85;
  float q = clamp(floor(v), 0.0, 3.0);
  vec3 shade = vec3(0.03, 0.05, 0.12);
  if (q < 1.0) return mix(base, shade, 0.52);
  if (q < 2.0) return mix(base, shade, 0.27);
  if (q < 3.0) return base;
  return mix(base, vec3(1.0), 0.22);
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
  // heat: the part glows from dull red to orange-yellow as it warms up
  if (uHeat > 0.0) {
    vec3 hot = mix(vec3(1.0, 0.30, 0.16), vec3(1.0, 0.80, 0.30), uHeat);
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
  m.userData.baseAlpha = opts.alpha ?? 1;
  return m;
}

// ---- the ground: dark grass, the plant's concrete yard, roads with lane marks ----
const GROUND_FRAG = /* glsl */ `
uniform int uMode; uniform float uId; uniform float uDay;
varying vec3 vN; varying vec3 vWorld;
${COMMON}
void main(){
  if (uMode == 1) { gl_FragColor = vec4(0.5, 0.5, 1.0, uId / 255.0); return; }
  vec2 uv = vWorld.xz;
  vec2 px = floor(gl_FragCoord.xy);
  float fw = max(fwidth(uv.x), fwidth(uv.y));
  float far = clamp(1.0 - fw / 6.0, 0.0, 1.0);
  float h = hash21(floor(uv / 24.0));
  vec3 c = mix(vec3(0.085, 0.13, 0.105), vec3(0.11, 0.16, 0.12), step(0.5, h));        // grass in two tones
  if (hash21(floor(uv / 6.0)) > 0.86 && bayer4(px) < far) c *= 0.8;
  // the plant's yard: big concrete slabs
  if (uv.x > -470.0 && uv.x < 520.0 && uv.y > -190.0 && uv.y < 150.0) {
    float k = hash21(floor(uv / 20.0));
    c = k > 0.7 ? vec3(0.27, 0.28, 0.31) : k < 0.25 ? vec3(0.22, 0.23, 0.26) : vec3(0.245, 0.255, 0.285);
    vec2 cell = mod(uv, 20.0);
    float lw = max(0.5, fw * 0.8);
    if ((cell.x < lw || cell.y < lw) && bayer4(px) < far * 1.2) c = vec3(0.15, 0.16, 0.19);
  }
  // roads: one along the front of the plant, one out to the main road, and the main road itself
  float road = 0.0, mark = 0.0;
  if (abs(uv.y - 175.0) < 7.0 && uv.x > -700.0 && uv.x < 700.0) { road = 1.0; if (abs(uv.y - 175.0) < 0.5 && mod(uv.x, 16.0) < 8.0) mark = 1.0; }
  if (abs(uv.x - 560.0) < 7.0 && uv.y > 168.0 && uv.y < 520.0) { road = 1.0; if (abs(uv.x - 560.0) < 0.5 && mod(uv.y, 16.0) < 8.0) mark = 1.0; }
  if (abs(uv.y - 520.0) < 10.0) { road = 1.0; if (abs(uv.y - 520.0) < 0.6 && mod(uv.x, 20.0) < 10.0) mark = 1.0; if (abs(abs(uv.y - 520.0) - 9.0) < 0.5) mark = 1.0; }
  if (road > 0.5) c = vec3(0.115, 0.125, 0.15);
  if (mark > 0.5 && bayer4(px) < far * 1.5) c = vec3(0.62, 0.62, 0.56);
  c = mix(c, c * 1.9 + vec3(0.03, 0.035, 0.03), uDay);
  gl_FragColor = vec4(c, 0.0);
}`;
export function groundMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uId: { value: newId() } }, vertexShader: VERT, fragmentShader: GROUND_FRAG });
}

// ---- the sky: a dark night with a few stars, or a pale overcast day (uDay) ----
const SKY_FRAG = /* glsl */ `
uniform int uMode; uniform float uDay;
varying vec3 vWorld; varying vec3 vLocal;
${COMMON}
void main(){
  if (uMode == 1) { gl_FragColor = vec4(0.5, 0.5, 1.0, 0.0); return; }
  vec2 px = floor(gl_FragCoord.xy);
  float h = clamp(normalize(vLocal).y, 0.0, 1.0);
  float b = bayer4(px);
  float k = floor(clamp(1.0 - h * 2.2, 0.0, 0.999) * 5.0 + b * 0.9) / 5.0;      // banded, dithered gradient
  vec3 night = mix(vec3(0.030, 0.036, 0.062), vec3(0.105, 0.125, 0.185), k);
  vec3 day = mix(vec3(0.36, 0.44, 0.56), vec3(0.66, 0.70, 0.74), k);
  vec3 c = mix(night, day, uDay);
  vec3 d = normalize(vLocal);
  vec2 cell = floor(vec2(atan(d.z, d.x) * 300.0, d.y * 420.0));
  if (uDay < 0.5 && h > 0.06 && hash21(cell) > 0.9975) c = vec3(0.75, 0.78, 0.85);
  gl_FragColor = vec4(c, 0.0);
}`;
export function skyMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) } }, vertexShader: VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false });
}
