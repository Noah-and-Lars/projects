// Materials for the pixel-art look.
// Every object is drawn twice by pixelpass.js:
//   mode 0 = flat colour in 4 tones with dithering between the tones
//   mode 1 = "surface direction + object number", used to find outlines
import * as THREE from 'three';

export const PAL = {
  outline: 0x0b0d14,
  void: 0x1c1a20,
  ink: 0x12151f,
  // the room and the desk
  wall: 0xd9cfbd,          // painted wall, warm grey-cream
  peg: 0xc9a77a,           // pegboard
  wood: 0xa8743f,          // desk top, oiled wood
  woodDark: 0x6f4a2a,
  floor: 0x6b6258,
  mat: 0x4f7f8a,           // the grey-teal anti-static mat
  lamp: 0xfff0c4,
  lampArm: 0x2f3440,
  mug: 0xe9e2cf,
  coffee: 0x4a2c1c,
  plant: 0x4f9a4a,
  plantDark: 0x2f6f3a,
  terracotta: 0xb9603a,
  paper: 0xf1ece0,
  // the computer
  caseDark: 0x2a2e38,      // tower case
  caseMid: 0x3c4250,
  caseLight: 0x5a6274,
  board: 0x2e6f4a,         // motherboard
  boardDark: 0x214f36,
  ram: 0x2a5fa8,
  cpuCool: 0xb8bec9,
  fanBlade: 0x1d2027,
  psu: 0x34383f,
  screen: 0x101820,
  screenLit: 0x23405a,
  ui: 0xd8e6f0,
  uiBar: 0x4fd6ff,
  // the hard drive
  alu: 0xb7bcc6,           // cast aluminium base
  aluDark: 0x8a909c,
  aluDeep: 0x5d6370,
  lid: 0xc9ced6,           // steel cover
  platter: 0xc8d2e0,       // mirror-like disk
  platterDark: 0x7c8aa0,
  hub: 0xd6d9df,
  screw: 0x6a707c,
  arm: 0xa9afba,           // actuator arms
  armDark: 0x707784,
  slider: 0x1e2028,        // the head's slider: tiny black ceramic block
  magnet: 0x3a3e48,        // voice coil magnet plates
  coil: 0xd07a32,          // copper coil
  coilDark: 0x9a4a2a,
  flex: 0xe0a040,          // amber flexible cable
  flexDark: 0xb4762a,
  ramp: 0x22252c,          // black plastic parking ramp
  filter: 0xf2efe6,
  label: 0xf4f1e6,
  labelInk: 0x2a2e38,
  pcb: 0x2a7f52,
  chip: 0x1b1d23,
  pin: 0xd9b24a,
  sataRed: 0xd8413a,
  sataBlack: 0x1a1c22,
  // close-ups
  carbon: 0x3a3f4c,        // protective carbon layer
  lube: 0x6f9aa6,          // the lubricant film
  magLayer: 0x6a5a8a,      // the magnetic layer
  substrate: 0xa7b0bd,     // aluminium or glass under it
  north: 0xe8413c,         // magnet ends: red and blue
  south: 0x3f7fe0,
  dust: 0x9c8a6a,
  hair: 0x4a3020,
  smoke: 0x8a8f99,
  air: 0x9fe8ff,
  wave: 0x4fe3ff,
  hot: 0xff7a2a,
  red: 0xe8413c,
  yellow: 0xffe23d,
  white: 0xf4f1e6,
  green: 0x52e07a,
};

// Uniforms shared by every material, so one assignment changes them all.
export const G = {
  uMode: { value: 0 },
  uLightDir: { value: new THREE.Vector3(-0.45, 0.8, 0.5).normalize() },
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
  vec3 shade = vec3(0.10, 0.07, 0.13);
  if (q < 1.0) return mix(base, shade, 0.50);
  if (q < 2.0) return mix(base, shade, 0.26);
  if (q < 3.0) return base;
  return mix(base, vec3(1.0, 0.98, 0.92), 0.22);
}`;

const FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform float uEmissive; uniform float uAlpha; uniform float uHeat; uniform float uFrost;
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
  // frost: frozen food is pale and icy
  if (uFrost > 0.0) {
    vec3 ice = vec3(0.86, 0.94, 1.0);
    c = bayer4(px + 2.0) < uFrost * 0.7 ? mix(c, ice, 0.9) : mix(c, ice, 0.45 * uFrost);
  }
  // heat: the part glows from dull red to orange-yellow as it warms up
  if (uHeat > 0.0) {
    vec3 hot = mix(vec3(1.0, 0.30, 0.16), vec3(1.0, 0.80, 0.30), uHeat);
    float k = uHeat * 0.85;
    c = bayer4(px) < k ? mix(c, hot, 0.85) : mix(c, hot, 0.35 * uHeat);
  }
  gl_FragColor = vec4(c, max(uEmissive, uHeat * 0.42));
}`;

/** A plain coloured part. opts: emissive (0..1 glow), alpha (dithered see-through), heat, frost (0..1), id, side */
export function partMaterial(color, opts = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...G,
      uColor: { value: new THREE.Color(color) },
      uId: { value: opts.id ?? newId() },
      uEmissive: { value: opts.emissive ?? 0 },
      uAlpha: { value: opts.alpha ?? 1 },
      uHeat: { value: opts.heat ?? 0 },
      uFrost: { value: opts.frost ?? 0 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: opts.side ?? THREE.FrontSide,
  });
  return m;
}

// ---- patterned flat surfaces: wall tiles, floor tiles, a planked worktop ----
// The pattern is worked out from the position in the room, so nothing is stacked on
// top of anything else (stacked flat things flicker when the camera moves).
const SURF_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform vec3 uLine; uniform vec2 uCell; uniform float uKind; uniform float uLineW;
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol;
${COMMON}
${TONES}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  vec3 n = normalize(vN);
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * n); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  // which two directions run along the surface
  vec2 uv = abs(n.y) > 0.7 ? vWorld.xz : abs(n.z) > 0.7 ? vWorld.xy : vWorld.zy;
  float fw = max(fwidth(uv.x), fwidth(uv.y));
  vec2 g = uv / uCell;
  if (uKind > 0.5) g.x += 0.5 * mod(floor(g.y), 2.0) + 0.23 * floor(g.y);   // planks and bricks: every row shifted
  vec2 cell = fract(g) * uCell;
  float h = hash21(floor(g) + 7.0);
  vec3 base = vCol;
  if (uKind > 0.5) base *= h > 0.66 ? 1.07 : h < 0.33 ? 0.90 : 1.0;          // planks vary in tone
  else base *= h > 0.8 ? 1.05 : h < 0.2 ? 0.95 : 1.0;
  vec3 c = tones(base, n, px);
  float lw = max(uLineW, fw * 0.9);
  float far = clamp(1.0 - fw / (uCell.y * 0.22), 0.0, 1.0);                  // lines fade out in the distance instead of turning to noise
  if ((cell.x < lw || cell.y < lw) && bayer4(px) < far * 1.4) c = mix(uLine, c, 0.12);
  gl_FragColor = vec4(c, 0.0);
}`;
/** kind: 'tile' (a plain grid) or 'plank' (shifted rows). cell: [width, height] of one tile in cm. */
export function surfaceMaterial(color, { kind = 'tile', cell = [10, 10], line = 0xd9d6c8, lineW = 0.5 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...G, uColor: { value: new THREE.Color(color) }, uId: { value: newId() }, uLine: { value: new THREE.Color(line) },
      uCell: { value: new THREE.Vector2(cell[0], cell[1]) }, uKind: { value: kind === 'plank' ? 1 : 0 }, uLineW: { value: lineW },
    },
    vertexShader: VERT, fragmentShader: SURF_FRAG,
  });
}

// ---- the metal screen in the door: a sheet full of small round holes ----
// Far away it is drawn as a fine checkerboard (which is how pixel art shows a mesh).
// uHole > 0: a close-up sheet with real round holes, that many cm apart.
const MESH_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform float uHole;
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol; varying vec3 vLocal;
${COMMON}
${TONES}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  if (uHole > 0.0) {
    vec2 g = vLocal.xy / uHole;
    g.x += 0.5 * mod(floor(g.y), 2.0);
    if (length(fract(g) - 0.5) < 0.30) discard;
  } else {
    if (mod(px.x + px.y, 2.0) < 1.0) discard;
    if (uMode == 1) discard;
  }
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * n); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  gl_FragColor = vec4(tones(vCol, n, px), 0.0);
}`;
export function meshMaterial(color, hole = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uColor: { value: new THREE.Color(color) }, uId: { value: newId() }, uHole: { value: hole } },
    vertexShader: VERT, fragmentShader: MESH_FRAG, side: THREE.DoubleSide,
  });
}

// ---- a platter: a mirror-like disk. Faint rings (the data tracks, in zones) and a bright
// reflection that stays still while the disk turns, which is how a spinning mirror looks.
const PLATTER_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform vec3 uCentre; uniform float uR0; uniform float uR1; uniform vec3 uGlint;
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol;
${COMMON}
${TONES}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * n); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  vec3 c = tones(vCol, n, px);
  if (abs(n.y) > 0.7) {
    vec2 d = vWorld.xz - uCentre.xz;
    float r = length(d);
    float u = (r - uR0) / (uR1 - uR0);
    // the reflection: a soft wedge of sky-coloured light, fixed in the room (it does not turn with the disk)
    vec3 eye = normalize(cameraPosition - vWorld);
    vec3 refl = reflect(-eye, n);
    float glint = pow(max(0.0, dot(refl, normalize(uGlint))), 6.0);
    float band = 0.5 + 0.5 * sin(atan(d.y, d.x) * 2.0 + 0.6);
    float k = clamp(glint * 1.3 + band * 0.35 - 0.1, 0.0, 1.0);
    if (bayer4(px) < k) c = mix(c, vec3(0.93, 0.97, 1.0), 0.55);
    else if (bayer4(px + 1.0) < k * 0.5) c = mix(c, vec3(0.75, 0.85, 0.98), 0.3);
    // faint zone rings
    float zone = floor(u * 7.0);
    if (mod(zone, 2.0) < 1.0) c *= 0.965;
    if (fract(u * 7.0) < 0.06 && bayer4(px) < 0.5) c *= 0.88;
  }
  gl_FragColor = vec4(c, 0.0);
}`;
export function platterMaterial(color, centre, r0, r1) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...G, uColor: { value: new THREE.Color(color) }, uId: { value: newId() }, uCentre: { value: centre }, uR0: { value: r0 }, uR1: { value: r1 },
      uGlint: { value: new THREE.Vector3(-0.3, 1, -0.6) },
    },
    vertexShader: VERT, fragmentShader: PLATTER_FRAG,
  });
}
