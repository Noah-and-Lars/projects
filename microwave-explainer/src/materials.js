// Materials for the pixel-art look.
// Every object is drawn twice by pixelpass.js:
//   mode 0 = flat colour in 4 tones with dithering between the tones
//   mode 1 = "surface direction + object number", used to find outlines
import * as THREE from 'three';

export const PAL = {
  outline: 0x0b0d14,
  void: 0x1c1a20,
  ink: 0x12151f,
  // the kitchen
  wall: 0xe7dcc6,          // painted wall, warm cream
  tile: 0x5f9c98,          // splashback tiles, muted teal
  grout: 0xd9d6c8,
  cabinet: 0xf1ece0,       // cabinet doors, warm white
  cabinetDark: 0xcfc7b4,
  carcass: 0xb9b09c,
  wood: 0xc08a52,          // worktop, oiled oak
  woodDark: 0x8a5c34,
  floor: 0x8f8676,
  handle: 0x3a3d45,
  lamp: 0xfff0c4,
  socket: 0xf6f3ea,
  kettle: 0xd9483b,
  toaster: 0xe9e2cf,
  pot: 0x3f6f8f,
  leaf: 0x4f9a4a,
  leafDark: 0x2f6f3a,
  terracotta: 0xb9603a,
  fridge: 0xaeb4c0,
  // the microwave
  steel: 0xbfc4cf,         // the case
  steelMid: 0x9aa2b4,
  steelDark: 0x5c6373,
  charcoal: 0x262a33,      // door frame and control panel
  black: 0x15171c,
  key: 0xcfd3da,
  cavity: 0xdcd9cc,        // painted inside of the cooking box
  cavityDim: 0x8f8d86,
  glass: 0xbfe6df,         // turntable
  plastic: 0xf2efe6,
  mica: 0xc9a878,
  copper: 0xd07a32,
  copperDark: 0x9a4a2a,
  tape: 0xe2c04a,
  brass: 0xd9b24a,
  iron: 0x4a4e5a,
  ironB: 0x6a6f7c,
  fin: 0xd5d9e2,
  ferrite: 0x2e2f38,
  ceramic: 0xe59aa8,
  pcb: 0x2e8a57,
  relay: 0x3b6fd0,
  wireRed: 0xe8413c,
  vfd: 0x7dfcb0,           // the display's glowing digits
  vfdOff: 0x14302a,
  // food
  tray: 0x22242a,
  pasta: 0xf0d79a,
  sauce: 0xd9562e,
  cheese: 0xf6de6a,
  pea: 0x6fbf4a,
  carrot: 0xf08a2a,
  ice: 0xdff3ff,
  skin: 0xe9b08a,
  sleeve: 0x3f6fb5,
  // waves and molecules
  wave: 0x4fe3ff,
  waveDeep: 0x1c8fd0,
  hot: 0xff7a2a,
  red: 0xe8413c,
  oxygen: 0xe8413c,
  hydrogen: 0xf4f1e6,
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
