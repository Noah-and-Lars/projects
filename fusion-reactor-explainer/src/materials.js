// Materials for the pixel-art look.
// Every object is drawn twice by pixelpass.js:
//   mode 0 = flat colour in 4 tones with dithering between the tones
//   mode 1 = "surface direction + object number", used to find outlines
import * as THREE from 'three';

export const PAL = {
  outline: 0x05061a,
  void: 0x070a20,
  ink: 0x10142e,
  navy: 0x1a2148,
  concrete: 0x4a5078,
  concreteDark: 0x333858,
  steel: 0x9aa3c8,
  steelDark: 0x555c88,
  cryo: 0xc3cbe8,          // the big outer flask
  cryoRib: 0x8d96c0,
  // cold side
  coil: 0x58b8ff,          // magnet coils: icy blue
  coilDark: 0x2c5fd0,
  ring: 0x6f7dff,          // the flat ring magnets
  solenoid: 0x8a5cff,
  solenoidDark: 0x5b36c8,
  ice: 0xd8f6ff,
  cyan: 0x3df2ff,
  // hot side
  plasma: 0xff3d9a,
  magenta: 0xff3d9a,
  hot: 0xff7a2a,
  orange: 0xffa726,
  red: 0xff4a4a,
  blanket: 0xb86a45,       // copper-coloured wall tiles
  blanketB: 0x9c5638,
  tungsten: 0x3a3558,
  // everything else
  yellow: 0xffe23d,
  gold: 0xf5b82e,
  green: 0x52e07a,
  lime: 0xb6ff4a,
  teal: 0x1fa58f,
  tealDark: 0x14705f,
  white: 0xfffdf4,
  cream: 0xe9e4d0,
  skin: 0xe9b08a,
  hivis: 0xffd21f,
  charcoal: 0x23263c,
};

// Uniforms shared by every material, so one assignment changes them all.
export const G = {
  uMode: { value: 0 },
  uLightDir: { value: new THREE.Vector3(-0.45, 0.8, 0.5).normalize() },
  uBeat: { value: 0 },      // 1 on each beat, fading quickly: the floor grid pulses with the music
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
  vec3 shade = vec3(0.05, 0.05, 0.22);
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

// ---- the plasma: a glowing ring of gas, white-hot in the middle, pink at the edge ----
// uv.x runs round the ring, uv.y runs round the tube. uHot: 0 = thin cold gas, 1 = 150 million degrees.
const PLASMA_FRAG = /* glsl */ `
uniform int uMode; uniform float uId; uniform float uHot; uniform float uTime; uniform float uOn;
varying vec3 vN; varying vec3 vWorld; varying vec2 vUv;
${COMMON}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  vec3 n = normalize(vN);
  vec3 vd = normalize(cameraPosition - vWorld);
  float f = clamp(dot(n, vd), 0.0, 1.0);                    // 1 = looking through the thick middle of the tube
  float b = bayer4(px);
  // wispy edge, and thinner still while the gas is cold
  float body = f * (0.55 + 0.75 * uHot) * 2.4 * uOn;
  if (body < b * 0.9 + 0.08) discard;
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * n); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  // streaks that wind round the ring like the magnetic field lines do
  float s = fract(vUv.x * 24.0 + vUv.y * 4.0 - uTime * 0.9);
  float streak = smoothstep(0.0, 0.5, s) * (1.0 - smoothstep(0.5, 1.0, s));
  float flick = hash21(floor(vec2(vUv.x * 72.0 - uTime * 2.6, vUv.y * 10.0)) + floor(uTime * 8.0));
  float v = f * f * 0.92 + streak * 0.24 + flick * 0.14 - 0.12 + (b - 0.5) * 0.2;
  v *= 0.35 + 0.65 * uHot;
  vec3 cold = vec3(0.45, 0.25, 0.95);
  vec3 c;
  if (v < 0.24) c = mix(cold, vec3(0.80, 0.14, 0.62), uHot);
  else if (v < 0.48) c = mix(vec3(0.62, 0.36, 1.0), vec3(1.0, 0.24, 0.60), uHot);
  else if (v < 0.72) c = mix(vec3(0.75, 0.55, 1.0), vec3(1.0, 0.48, 0.30), uHot);
  else if (v < 0.96) c = vec3(1.0, 0.84, 0.40);
  else c = vec3(1.0, 0.99, 0.92);
  gl_FragColor = vec4(c, 0.55 + 0.45 * uHot);
}`;
export function plasmaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uId: { value: newId() }, uHot: { value: 1 }, uOn: { value: 1 } },
    vertexShader: VERT, fragmentShader: PLASMA_FRAG,
  });
}

// ---- the hall floor: dark, with a glowing grid that pulses on the beat and a hazard ring round the machine ----
const FLOOR_FRAG = /* glsl */ `
uniform int uMode; uniform float uId; uniform float uBeat;
varying vec3 vN; varying vec3 vWorld;
${COMMON}
void main(){
  if (uMode == 1) { gl_FragColor = vec4(0.5, 0.5, 1.0, uId / 255.0); return; }
  vec2 uv = vWorld.xz;
  float fw = max(fwidth(uv.x), fwidth(uv.y));
  vec2 cell = mod(uv + 2.5, 5.0);
  float lw = max(0.16, fw * 0.9);
  vec3 c = vec3(0.036, 0.046, 0.125);
  float em = 0.0;
  float r = length(uv);
  float far = clamp(1.0 - fw / 1.6, 0.0, 1.0);             // the grid fades out in the distance instead of turning to noise
  if ((cell.x < lw || cell.y < lw) && bayer4(floor(gl_FragCoord.xy)) < far * 1.2) { c = mix(vec3(0.07, 0.12, 0.36), vec3(0.16, 0.46, 0.95), uBeat * 0.6); em = uBeat * 0.2 * far; }
  else if (hash21(floor((uv + 2.5) / 5.0)) > 0.84) c = vec3(0.048, 0.062, 0.165);
  // hazard ring: yellow and dark blocks
  if (r > 17.2 && r < 18.0) { float a = atan(uv.y, uv.x); c = mod(floor(a * 28.6), 2.0) < 1.0 ? vec3(0.86, 0.70, 0.16) : vec3(0.06, 0.06, 0.16); em = 0.0; }
  gl_FragColor = vec4(c, em);
}`;
export function floorMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uId: { value: newId() } }, vertexShader: VERT, fragmentShader: FLOOR_FRAG });
}
