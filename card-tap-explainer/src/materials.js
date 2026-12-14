// Materials for the pixel-art look.
// Every object is drawn twice by pixelpass.js:
//   mode 0 = flat colour in 4 tones with dithering between the tones
//   mode 1 = "surface direction + object number", used to find outlines
import * as THREE from 'three';

export const PAL = {
  outline: 0x0b0d14,
  void: 0x1c1a20,
  ink: 0x12151f,
  // the café
  wall: 0xe8dcc6,          // warm cream plaster
  tile: 0xf2efe6,          // white tiles behind the counter
  tileLine: 0xb9b2a4,
  floor: 0x8a7a68,         // warm stone floor tiles
  floorLine: 0x5e5246,
  wood: 0xb07a46,          // counter front and shelves
  woodDark: 0x7a4f2c,
  top: 0xd9d4ca,           // light stone counter top
  topDark: 0x9c968c,
  chalk: 0x2c3530,         // the menu board
  steel: 0xb7bcc6,
  steelDark: 0x7d838f,
  machine: 0xc8432f,       // the coffee machine's red panels
  cup: 0xf4f1e6,
  coffee: 0x5a3420,
  crema: 0xc08a52,
  pastry: 0xd99a4e,
  pastryDark: 0xa8682e,
  plant: 0x4f9a4a,
  plantDark: 0x2f6f3a,
  terracotta: 0xb9603a,
  lamp: 0xfff0c4,
  sky: 0xa8d4ee,
  glass: 0xbfe8f0,
  paper: 0xf1ece0,
  // people
  skin: 0xe0a77e,
  skinDark: 0x9a6340,
  hair: 0x3a2618,
  hairLight: 0x8a5a2a,
  coat: 0x3f7f6a,          // the customer's green jacket
  coatDark: 0x2c5a4c,
  jeans: 0x34486e,
  shirt: 0xf1ece0,
  apron: 0x2e3440,
  shoe: 0x22252c,
  // the card
  card: 0x2b6fd6,          // a made-up blue card
  cardDeep: 0x1d3f8a,
  gold: 0xe0b552,          // chip contacts
  goldDark: 0xa8822e,
  copper: 0xd07a32,        // the antenna wire
  die: 0x1b1d23,           // the chip itself
  // the reader
  body: 0x2a2e38,
  bodyMid: 0x3c4250,
  bodyLight: 0x5a6274,
  key: 0xd3d6dc,
  keyDark: 0x9aa0aa,
  keyRed: 0xd8413a,
  keyYellow: 0xf0c43a,
  keyGreen: 0x3fae5a,
  screenOff: 0x101820,
  // the route
  grass: 0x6aa056,
  road: 0x4a4e58,
  stone: 0xd9d2c2,
  server: 0x3a3f4c,
  wave: 0x4fe3ff,
  field: 0x6ff0ff,
  red: 0xe8413c,
  yellow: 0xffe23d,
  white: 0xf4f1e6,
  green: 0x52e07a,
  orange: 0xff8a2a,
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
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol; varying vec3 vLocal; varying vec2 vUv; varying vec3 vLN;
void main(){
  vLN = normal;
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

// ---- a printed face: a picture (canvas) painted onto a flat face, still in four tones with outlines.
// The picture is worked out in the shader from the position on the part, so print and part are one
// surface (nothing stacked, nothing to flicker). Used for the card's two faces and the menu board.
//   axis: which local axis the printed faces look along ('y' or 'z'); size: [w, h] of the face in the
//   part's own units; tFront for the + side, tBack for the - side (or null for plain colour).
const PRINT_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform sampler2D tFront; uniform sampler2D tBack; uniform vec2 uSize; uniform float uAxisZ;
uniform float uHasBack; uniform float uAlpha; uniform float uFlat; uniform float uEmissive;
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol; varying vec3 vLocal; varying vec3 vLN;
${COMMON}
${TONES}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  if (uAlpha < 1.0) {
    if (uMode == 1) discard;
    if (bayer4(px) >= uAlpha) discard;
  }
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * n); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  vec3 base = vCol;
  vec3 ln = normalize(vLN);           // the face's direction in the part's own frame
  float a = uAxisZ > 0.5 ? ln.z : ln.y;
  if (abs(a) > 0.9) {
    vec2 uv = uAxisZ > 0.5 ? vLocal.xy / uSize + 0.5 : vec2(vLocal.x, -vLocal.z) / uSize + 0.5;
    if (a > 0.0) {
      vec4 c = texture2D(tFront, vec2(uv.x, uv.y));
      base = c.rgb;
    } else if (uHasBack > 0.5) {
      vec4 c = texture2D(tBack, vec2(1.0 - uv.x, uv.y));
      base = c.rgb;
    }
  }
  vec3 c = uEmissive > 0.0 ? base : uFlat > 0.0 ? mix(base, tones(base, n, px), 0.5) : tones(base, n, px);
  gl_FragColor = vec4(c, uEmissive);
}`;
export function printMaterial(color, { front, back = null, size, axis = 'y', flat = 0, alpha = 1, emissive = 0 }) {
  const tex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; return t; };
  const tf = tex(front), tb = back ? tex(back) : tf;
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...G, uColor: { value: new THREE.Color(color) }, uId: { value: newId() }, tFront: { value: tf }, tBack: { value: tb },
      uSize: { value: new THREE.Vector2(size[0], size[1]) }, uAxisZ: { value: axis === 'z' ? 1 : 0 }, uHasBack: { value: back ? 1 : 0 },
      uAlpha: { value: alpha }, uFlat: { value: flat }, uEmissive: { value: emissive },
    },
    vertexShader: VERT, fragmentShader: PRINT_FRAG,
  });
  m.userData.textures = [tf, tb];
  return m;
}
