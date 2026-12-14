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
  // the car's own made-up colours: cream white, deep violet, sun yellow
  body: 0xece6d6,
  bodyB: 0x4a2f8c,
  bodyDark: 0x2f1f5e,
  accent: 0xffc21f,
  carbon: 0x24262e,
  carbonB: 0x30333d,
  floor: 0x1a1c22,
  halo: 0x3a3d48,
  // wheels and tyres
  tyre: 0x22232a,
  tread: 0x2c2d35,
  stripe: 0xffd23a,
  rim: 0x3b3f4a,
  rimEdge: 0x8f97a8,
  // mechanical
  steel: 0x9aa2b4,
  steelDark: 0x545b6e,
  titanium: 0xb9c4d6,
  alu: 0xc9ccd4,
  block: 0x6a7080,
  head: 0x8a90a0,
  turbo: 0xa8603f,
  turboCold: 0x5f86c8,
  copper: 0xc98a4a,
  battery: 0x2e8a5a,
  orangeCable: 0xf07a1e,
  gear: 0xb7bfcc,
  disc: 0x3a3a3f,
  pad: 0x6b5a4a,
  caliper: 0xb8b2a8,
  // people
  skin: 0xe9b08a,
  skinDark: 0x9a6a48,
  suit: 0x35246a,
  suitB: 0xece6d6,
  helmet: 0xffc21f,
  visor: 0x1c2230,
  glove: 0x2a2a30,
  boot: 0x1c1d22,
  // the circuit
  tarmac: 0x4a4d55,
  concrete: 0xb7b4aa,
  concreteDark: 0x8d8a82,
  wall: 0xd8d6cf,
  grass: 0x4f8f3a,
  tyreWall: 0x202128,
  armco: 0xb9bfc8,
  fence: 0x7d838e,
  stand: 0x9aa0aa,
  seatA: 0x3d6fb8,
  seatB: 0xd9d4c4,
  roof: 0xe9ebee,
  garage: 0xd2d0c8,
  garageIn: 0x2c2f38,
  glass: 0x5d7f9a,
  gantry: 0x2a2d36,
  // light and accents
  red: 0xff3b2f,
  redOff: 0x3a1a1c,
  cyan: 0x3df2ff,
  yellow: 0xffe23d,
  hot: 0xff8a2a,
  white: 0xf4f1e6,
  green: 0x52e07a,
  blue: 0x3d7dff,
};

// Uniforms shared by every material, so one assignment changes them all.
export const G = {
  uMode: { value: 0 },
  uLightDir: { value: new THREE.Vector3(-0.35, 0.55, 0.6).normalize() },
  uTime: { value: 0 },
  uScroll: { value: new THREE.Vector3() },   // how far the world has slid past the car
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
  return mix(base, vec3(1.0, 0.98, 0.92), 0.26);      // sunlit top tone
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
    vec3 hot = uHeat < 0.5 ? mix(vec3(0.62, 0.12, 0.06), vec3(1.0, 0.36, 0.08), uHeat * 2.0) : mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.72, 0.28), uHeat * 2.0 - 1.0);
    float k = min(1.0, uHeat * 1.3);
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

// ---- a summer sky: blue bands with dithered joins, a high sun, a few white clouds, a tree line on the horizon ----
const SKY_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uSunDir;
varying vec3 vWorld;
${COMMON}
vec3 band(float e){
  if (e < 0.012) return vec3(0.80, 0.86, 0.90);
  if (e < 0.05) return vec3(0.72, 0.84, 0.94);
  if (e < 0.11) return vec3(0.58, 0.77, 0.94);
  if (e < 0.20) return vec3(0.45, 0.69, 0.93);
  if (e < 0.34) return vec3(0.35, 0.60, 0.90);
  if (e < 0.55) return vec3(0.27, 0.52, 0.86);
  return vec3(0.21, 0.44, 0.80);
}
void main(){
  if (uMode == 1) { gl_FragColor = vec4(0.5, 0.5, 1.0, 0.0); return; }
  vec2 px = floor(gl_FragCoord.xy);
  vec3 d = normalize(vWorld - cameraPosition);
  float e = asin(clamp(d.y, -1.0, 1.0)) / 1.5708;
  float az = atan(d.z, d.x);
  vec3 c = band(e + (bayer4(px) - 0.5) * 0.03);
  // white fair-weather clouds
  vec2 cp = d.xz / (d.y + 0.08);                                        // clouds painted on a flat layer overhead: no seam
  float n = vnoise(cp * vec2(0.7, 1.3)) * 0.65 + vnoise(cp * vec2(2.6, 4.4) + 3.0) * 0.35;
  float cover = smoothstep(0.03, 0.10, e) * (1.0 - smoothstep(0.25, 0.5, e));
  float cl = n * cover + (bayer4(px) - 0.5) * 0.04;
  if (cl > 0.56) c = vec3(0.98, 0.98, 0.96); else if (cl > 0.52) c = vec3(0.82, 0.87, 0.94); else if (cl > 0.505) c = vec3(0.66, 0.78, 0.92);
  // a dark line of trees and low hills along the horizon
  vec2 hz = normalize(d.xz) * 6.0;
  float h = 0.022 + 0.018 * vnoise(hz * 1.5) + 0.012 * vnoise(hz * 9.0 + 2.0);
  if (e < h) c = e < h - 0.006 ? vec3(0.22, 0.36, 0.25) : vec3(0.30, 0.46, 0.30);
  if (e < 0.0) c = vec3(0.24, 0.38, 0.26);
  float a = 0.0;
  float s = dot(d, normalize(uSunDir));
  if (s > 0.9985) { c = vec3(1.0, 0.99, 0.92); a = 0.9; }
  else if (s > 0.996 && bayer4(px) < 0.6) c = vec3(0.96, 0.96, 0.88);
  gl_FragColor = vec4(c, a);
}`;
export function skyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uSunDir: { value: new THREE.Vector3(-0.45, 0.62, 0.64) } },
    vertexShader: VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false,
  });
}

// ---- the circuit floor, all painted in one shader so nothing flat sits on anything flat (no flicker).
// Track space: x runs along the straight (the car faces +x), z across it. uScroll slides the world past the car.
//   |z| < 7.5      the track: tarmac, a darker rubbered line, white edge lines, the start line and grid slots
//   7.5 .. 8.7     red and white kerbs (both sides)
//   z > 8.7        grass with mowing stripes up to the barriers (z = 16.5), more grass behind
//   -8.7 .. -11    grass, then the pit wall (a 3D wall at -11.2 .. -11.8)
//   -12 .. -25     the pit lane: fast lane, a white line, the working lane with a painted box every 12 m
//   below -25      concrete apron in front of the garages
export const TRACK = { half: 7.5, kerb: 8.7, barrier: 16.5, pitWall: -11.5, pitFast: -12, pitLine: -17.5, pitBox: -21.2, garage: -26.5, boxEvery: 12 };
const GROUND_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uScroll; uniform float uSkid;
varying vec3 vWorld;
${COMMON}
vec3 tarmac(vec2 p, float b, float dist){
  float g = hash21(floor(p * 28.0));
  vec3 c = vec3(0.30, 0.31, 0.34);
  if (g > 0.86 && dist < 12.0) c = vec3(0.345, 0.355, 0.385);              // fine stones in the asphalt, only close up
  if (g < 0.08 && dist < 12.0) c = vec3(0.27, 0.28, 0.31);
  float pch = vnoise(p * 0.08);
  if (pch + (b - 0.5) * 0.08 > 0.68) c *= 0.93;
  return c;
}
void main(){
  if (uMode == 1) { gl_FragColor = vec4(0.5, 0.5, 1.0, 0.0); return; }
  vec2 px = floor(gl_FragCoord.xy);
  float b = bayer4(px);
  vec2 p = vWorld.xz + uScroll.xz;
  float x = p.x, z = p.y, az = abs(z);
  float dist = length(vWorld.xz - cameraPosition.xz);
  vec3 c;
  if (az < 7.5) {
    c = tarmac(p, b, dist);
    // the rubbered racing line, a little darker
    float rl = abs(z - 0.8 - 2.0 * sin(x * 0.004));
    if (rl < 2.2 && b < 0.55 - rl * 0.2) c *= 0.84;
    if (az > 7.15 && az < 7.4) c = vec3(0.93, 0.93, 0.90);                 // white edge lines
    // the start line and grid slots behind it
    if (abs(x) < 0.3 && az < 7.15) c = vec3(0.93, 0.93, 0.90);
    for (int k = 1; k <= 6; k++) {
      float gx = -8.0 * float(k) + 0.5, gz = mod(float(k), 2.0) < 0.5 ? 3.0 : -3.0;
      if (x < gx + 0.2 && x > gx - 0.15 && abs(z - gz) < 1.1) c = vec3(0.93, 0.93, 0.90);
      if (x < gx && x > gx - 1.6 && abs(abs(z - gz) - 1.05) < 0.07) c = vec3(0.93, 0.93, 0.90);
    }
    // black launch marks from the grid
    float sk = abs(abs(z - 3.0) - 0.8);
    if (uSkid > 0.0 && x > -9.0 && x < 18.0 && sk < 0.16 && vnoise(vec2(x * 2.0, z * 9.0)) > 0.35) c = mix(c, vec3(0.12, 0.12, 0.14), 0.8);
  } else if (az < 8.7 && z > -12.0) {
    // kerbs: blocks 1.2 m long, red and white, with a dark gap between blocks
    float k = mod(x, 2.4);
    c = k < 1.2 ? vec3(0.86, 0.17, 0.15) : vec3(0.93, 0.93, 0.90);
    if (mod(x, 1.2) < 0.08) c *= 0.72;
    if (az > 8.55) c *= 0.8;
  } else if (z > 0.0 || z > -11.0) {
    // grass with mowing stripes
    float st = mod(floor(x / 6.0), 2.0);
    c = st < 0.5 ? vec3(0.33, 0.56, 0.24) : vec3(0.38, 0.62, 0.27);
    float tuft = hash21(floor(p * 6.0));
    if (dist < 35.0 && tuft > 0.85) c *= 0.86;
    if (z > 16.0 && z < 17.6) c = vec3(0.52, 0.50, 0.46);                    // a strip of gravel under the barriers
  } else if (z > -12.0) {
    c = vec3(0.62, 0.61, 0.58);                                              // the foot of the pit wall
  } else if (z > -25.0) {
    c = tarmac(p, b, dist) * 1.06;
    if (abs(z + 17.5) < 0.1) c = vec3(0.93, 0.93, 0.90);                     // fast lane / working lane line
    if (abs(z + 12.2) < 0.1) c = vec3(0.93, 0.93, 0.90);
    // the painted pit box: a yellow frame and white marks where each wheel stops
    float bx = mod(x, 12.0) - 6.0, bz = z + 21.2;
    bool frame = (abs(bx) < 3.3 && abs(bz) < 2.9) && !(abs(bx) < 3.15 && abs(bz) < 2.75);
    if (frame) c = vec3(0.98, 0.80, 0.16);
    if (abs(bx) < 3.15 && abs(bz) < 2.75) c *= 1.08;                                       // the box is a little paler
    for (int w = 0; w < 4; w++) {
      float wx = w < 2 ? 1.7 : -1.7, wz = mod(float(w), 2.0) < 0.5 ? 0.8 : -0.8;
      if (abs(bx - wx) < 0.4 && abs(abs(bz) - 0.8 - 0.0) < 0.05 && sign(bz) == sign(wz)) c = vec3(0.93, 0.93, 0.90);
      if (abs(bx - wx) < 0.05 && abs(bz - wz) < 0.25) c = vec3(0.93, 0.93, 0.90);
    }
    // the speed-limit line text is left out on purpose: no words on the floor
  } else {
    c = vec3(0.66, 0.65, 0.62);                                              // concrete apron
    if (mod(x, 6.0) < 0.06 || mod(z, 6.0) < 0.06) c *= 0.85;
  }
  // haze far away
  float fog = smoothstep(150.0, 900.0, dist);
  if (b < fog * 1.1) c = mix(c, vec3(0.70, 0.80, 0.86), 0.45 + 0.4 * fog);
  gl_FragColor = vec4(c, 0.0);
}`;
export function groundMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uSkid: { value: 1 } }, vertexShader: VERT, fragmentShader: GROUND_FRAG });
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
