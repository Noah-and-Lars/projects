// Materials for the pixel-art look.
// Every object is drawn twice by pixelpass.js:
//   mode 0 = flat colour in 4 tones with dithering between the tones
//   mode 1 = "surface direction + object number", used to find outlines
import * as THREE from 'three';

export const PAL = {
  outline: 0x12122e,
  navy: 0x1e2a5e,
  navyDark: 0x18204a,
  navyLight: 0x2c3c82,
  cream: 0xf4f0e2,
  white: 0xfffdf4,
  yellow: 0xf2c230,
  orange: 0xf08a24,
  red: 0xe2453c,
  pink: 0xef8a8f,
  maroon: 0x6b2743,
  blue: 0x2f6fe0,
  lightBlue: 0x9fd3f5,
  teal: 0x2fbfa5,
  slate: 0x3a4468,
  slateLight: 0x7d88b5,
  grey: 0xaab2d4,
  brown: 0x9a6a4a,
  cyan: 0xbfefff,
};

// Uniforms shared by every material, so one assignment changes them all.
export const G = {
  uMode: { value: 0 },
  uLightDir: { value: new THREE.Vector3(0.45, 0.8, 0.4).normalize() },
  uTech: { value: 0 },   // 0 = warm "real room" colours, 1 = navy "explainer" colours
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
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol;
void main(){
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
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
  vec3 shade = vec3(0.09, 0.10, 0.27);
  if (q < 1.0) return mix(base, shade, 0.50);
  if (q < 2.0) return mix(base, shade, 0.26);
  if (q < 3.0) return base;
  return mix(base, vec3(1.0), 0.20);
}`;

const FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform float uEmissive; uniform float uAlpha;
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
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: opts.side ?? THREE.FrontSide,
  });
}

// Floor, walls and ceiling have a drawn pattern (planks, bricks, grid).
const SURF_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform float uTech;
uniform int uKind; uniform float uClean;
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol;
${COMMON}
${TONES}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  vec3 n = normalize(vN);
  if (uMode == 1) {
    vec3 vn = normalize(mat3(viewMatrix) * n);
    gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0);
    return;
  }
  vec3 c;
  if (uKind == 0) {
    // ---- floor planks ----
    vec2 uv = vWorld.xz;
    float fw = max(fwidth(uv.x), fwidth(uv.y));
    float row = floor(uv.x / 14.0);
    float off = mod(row, 2.0) * 35.0 + hash21(vec2(row, 3.0)) * 30.0;
    vec2 cell = vec2(mod(uv.x, 14.0), mod(uv.y + off, 70.0));
    float lw = max(0.55, fw * 0.9);
    float line = (cell.x < lw || cell.y < lw) ? 1.0 : 0.0;
    float plank = hash21(vec2(row, floor((uv.y + off) / 70.0)));
    vec3 dirtyWarm = mix(vec3(0.44, 0.22, 0.29), vec3(0.50, 0.26, 0.32), step(0.5, plank));
    vec3 cleanWarm = mix(vec3(0.90, 0.50, 0.50), vec3(0.94, 0.56, 0.55), step(0.5, plank));
    vec3 dirtyTech = mix(vec3(0.115, 0.16, 0.36), vec3(0.13, 0.18, 0.40), step(0.5, plank));
    vec3 cleanTech = mix(vec3(0.19, 0.27, 0.58), vec3(0.21, 0.30, 0.62), step(0.5, plank));
    vec3 warm = mix(dirtyWarm, cleanWarm, uClean);
    vec3 tech = mix(dirtyTech, cleanTech, uClean);
    c = mix(warm, tech, uTech);
    vec3 lineWarm = mix(vec3(0.33, 0.14, 0.22), vec3(0.74, 0.36, 0.40), uClean);
    vec3 lineTech = mix(vec3(0.085, 0.115, 0.27), vec3(0.14, 0.20, 0.46), uClean);
    if (line > 0.5) c = mix(lineWarm, lineTech, uTech);
    // dust film on the dirty floor: little grey specks
    if (uClean < 0.5 && line < 0.5) {
      vec3 dust = mix(vec3(0.62, 0.50, 0.50), vec3(0.17, 0.23, 0.48), uTech);
      if (fw < 1.3) { if (hash21(floor(uv / 1.3) + 7.0) > 0.86) c = dust; }
      else c = mix(c, dust, 0.14);
    }
  } else if (uKind == 1) {
    // ---- brick wall with a skirting board ----
    float along = abs(n.x) > 0.5 ? vWorld.z : vWorld.x;
    vec2 uv = vec2(along, vWorld.y);
    float fw = max(fwidth(uv.x), fwidth(uv.y));
    float row = floor(uv.y / 11.0);
    vec2 cell = vec2(mod(uv.x + mod(row, 2.0) * 13.0, 26.0), mod(uv.y, 11.0));
    float lw = max(0.6, fw * 0.9);
    float line = (cell.x < lw || cell.y < lw) ? 1.0 : 0.0;
    vec3 warm = vec3(0.118, 0.165, 0.37);
    vec3 tech = vec3(0.118, 0.165, 0.37);
    c = mix(warm, tech, uTech);
    if (line > 0.5) c = vec3(0.085, 0.115, 0.27);
    if (uv.y < 7.0) { c = mix(vec3(0.957, 0.941, 0.886), vec3(0.30, 0.38, 0.70), uTech); }
    if (uv.y >= 7.0 && uv.y < 7.0 + lw) c = vec3(0.07, 0.07, 0.18);
    c = tones(c, n, px);
  } else {
    // ---- ceiling grid (only seen when the camera is under the glass floor) ----
    vec2 uv = vWorld.xz;
    float fw = max(fwidth(uv.x), fwidth(uv.y));
    vec2 cell = mod(uv, 40.0);
    float lw = max(1.0, fw * 0.9);
    c = vec3(0.105, 0.145, 0.33);
    if (cell.x < lw || cell.y < lw) c = vec3(0.075, 0.10, 0.25);
  }
  gl_FragColor = vec4(c, 0.0);
}`;

export function surfaceMaterial(kind, opts = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...G,
      uColor: { value: new THREE.Color(0xffffff) },
      uId: { value: opts.id ?? newId() },
      uKind: { value: kind },
      uClean: { value: opts.clean ?? 0 },
    },
    vertexShader: VERT,
    fragmentShader: SURF_FRAG,
    side: opts.side ?? THREE.FrontSide,
  });
  if (opts.offset) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }
  return m;
}
