// Materials for the pixel-art look.
// Every object is drawn twice by pixelpass.js:
//   mode 0 = flat colour in 4 tones with dithering between the tones
//   mode 1 = "surface direction + object number", used to find outlines
import * as THREE from 'three';

export const PAL = {
  outline: 0x05070a,
  night: 0x0a0e14,
  asphalt: 0x1c2128,
  kerb: 0x3a424d,
  wall: 0x39424f,
  wallDark: 0x262d38,
  concrete: 0x5b6675,
  floorLobby: 0x8d8773,
  floorOffice: 0x3f5a63,
  floorTop: 0x2a3140,
  charcoal: 0x23272e,
  gear: 0x2b3038,
  metal: 0x8d97a8,
  metalDark: 0x4a5261,
  red: 0xff3b30,
  redDark: 0xa81e18,
  blue: 0x3da5ff,
  blueDark: 0x1f5fa8,
  green: 0x7dff6a,
  amber: 0xffb000,
  gold: 0xf5c542,
  cyan: 0x66e0ff,
  white: 0xf4f1e6,
  cream: 0xd9d2bd,
  paper: 0xf7f3e3,
  skin: 0xe9b08a,
  skinDark: 0x9a6a48,
  hair: 0x3a2a20,
  wood: 0x7a5a3a,
  plant: 0x3f9a4a,
  hivis: 0xd8ff2a,
  windowLit: 0xffd27a,
  windowDark: 0x16202e,
  // added for the Foundation cast
  black: 0x14171c,
  suit: 0x20242c,
  navy: 0x1d2c4a,
  navyLight: 0x2f4470,
  olive: 0x55633a,
  oliveDark: 0x38432a,
  tan: 0xb59a6a,
  coat: 0xe8e6dc,
  orange: 0xf07a1a,
  orangeDark: 0xb3540e,
  hazmat: 0xf2d21f,
  hazmatDark: 0xb89a10,
  purple: 0x9a5cff,
  teal: 0x2fd0b0,
  tealDark: 0x1c7f72,
  brown: 0x6b5238,
  uniform: 0x6a7382,
  pale: 0xd8dde6,
  shirt: 0xcfd8e6,
  panel: 0x2c3442,
  panelDark: 0x1b212b,
  glass: 0x26384a,
  glassAmber: 0x6e4c14,
};

// Uniforms shared by every material, so one assignment changes them all.
export const G = {
  uMode: { value: 0 },
  uLightDir: { value: new THREE.Vector3(-0.5, 0.8, 0.45).normalize() },
  uRimDir: { value: new THREE.Vector3(0.7, 0.3, -0.6).normalize() },      // a coloured back light, for the hero shots
  uRimCol: { value: new THREE.Color(0xff3b30) },
  uRim: { value: 0 },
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
uniform int uMode; uniform vec3 uLightDir; uniform vec3 uRimDir; uniform vec3 uRimCol; uniform float uRim; uniform float uId; uniform float uEmissive; uniform float uAlpha;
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
  if (uRim > 0.0 && uEmissive <= 0.0) {
    float r = dot(n, normalize(uRimDir));
    if (r > 0.45 + (bayer4(px) - 0.5) * 0.3) c = mix(c, mix(uRimCol, vec3(1.0), 0.65), 0.5 * uRim);
  }
  gl_FragColor = vec4(c, uEmissive);
}`;

/** A plain coloured part. opts: emissive (0..1 glow), alpha (dithered see-through), id, side */
export function partMaterial(color, opts = {}) {
  const m = new THREE.ShaderMaterial({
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
  m.userData.baseAlpha = opts.alpha ?? 1;
  return m;
}
