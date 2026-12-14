// Materials for the pixel-art look (same recipe as the other videos in the series).
// Every object is drawn twice by pixelpass.js:
//   mode 0 = flat colour in 4 tones with dithering between the tones
//   mode 1 = "surface direction + object number", used to find outlines
// Object number 0 means "never draw an outline round this" (space, stars, sky, smoke, flames).
import * as THREE from 'three';

export const PAL = {
  outline: 0x05060a,
  void: 0x030409,
  // the probe
  dish: 0xe9e5d8,
  dishBack: 0x9aa0ab,
  bus: 0x2b2e36,
  busDark: 0x1c1e24,
  louver: 0xb9c0cc,
  blanket: 0x3a3d47,
  goldFoil: 0xc99a3a,
  record: 0xd8ae4a,
  recordDark: 0x9a7428,
  boom: 0xaab1bd,
  boomDark: 0x6c7380,
  rtg: 0x3b3e45,
  rtgFin: 0x2a2c31,
  rtgCap: 0x6f737c,
  instr: 0xd8d4ca,
  instrDark: 0x4a4e58,
  lens: 0x14161c,
  white: 0xf4f1e6,
  // the 1977 launch
  shroud: 0xe9e6dd,
  core: 0x9a8f7c,
  coreDark: 0x6f6656,
  srb: 0xd6d3cb,
  srbBand: 0x55575c,
  tower: 0x8a3b2a,
  towerDark: 0x5d2a20,
  concrete: 0xa9a49a,
  steel: 0x8e95a2,
  steelDark: 0x545b6e,
  // light
  hot: 0xff8a2a,
  yellow: 0xffe23d,
  cyan: 0x3df2ff,
  green: 0x52e07a,
  red: 0xe8413c,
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
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform sampler2D uMap; uniform float uAmbient;
varying vec3 vN; varying vec2 vUv; varying vec3 vCol; varying vec3 vWorld;
${COMMON}
${TONES}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  vec4 tx = texture2D(uMap, vUv);
  if (tx.a < 0.5) discard;
  vec3 n = normalize(vN); if (dot(n, cameraPosition - vWorld) < 0.0) n = -n;
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * n); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  gl_FragColor = vec4(tones(tx.rgb * vCol, n, px), 0.0);
}`;
export function texMaterial(canvas, opts = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (opts.smooth) { tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4; }
  else { tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; }
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uColor: { value: new THREE.Color(opts.tint ?? 0xffffff) }, uMap: { value: tex }, uId: { value: opts.id ?? newId() } },
    vertexShader: VERT, fragmentShader: TEX_FRAG, side: opts.side ?? THREE.FrontSide,
  });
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

// ---- the giant planets: banded clouds, lit from one side, dark on the night side ----
// uKind 0 = Jupiter (cream zones, brown belts, the Great Red Spot), 1 = Saturn (pale gold, soft bands),
// 2 = Titan (a smooth orange haze). Saturn's rings cast a shadow on it (uRing).
const PLANET_FRAG = /* glsl */ `
uniform int uMode; uniform float uId; uniform int uKind; uniform float uSpin; uniform vec3 uSun; uniform float uRing;
varying vec3 vN; varying vec3 vWorld; varying vec3 vLocal;
${COMMON}
vec3 jupiter(float lat, float lon, vec3 p){
  float t = lat + (vnoise(vec2(lon * 9.0, lat * 26.0)) - 0.5) * 0.035 + (vnoise(vec2(lon * 30.0, lat * 70.0)) - 0.5) * 0.012;
  float a = abs(t);
  vec3 zone = vec3(0.90, 0.85, 0.74), belt = vec3(0.70, 0.50, 0.36), deep = vec3(0.55, 0.37, 0.27), pole = vec3(0.56, 0.52, 0.50);
  vec3 c = zone;
  if (t > 0.10 && t < 0.30) c = belt;                       // north equatorial belt
  if (t > 0.16 && t < 0.24) c = deep;
  if (t < -0.08 && t > -0.30) c = belt;                     // south equatorial belt
  if (t < -0.13 && t > -0.19) c = mix(belt, zone, 0.45);
  if (a < 0.06) c = vec3(0.93, 0.88, 0.78);                 // the bright equatorial zone
  if (t > 0.38 && t < 0.46) c = mix(belt, zone, 0.4);
  if (t < -0.40 && t > -0.47) c = mix(belt, zone, 0.4);
  if (a > 0.55) c = mix(c, pole, 0.7);
  if (a > 0.70) c = pole * 0.9;
  // the Great Red Spot, about 22 degrees south
  vec2 s = vec2((fract((lon - 1.2) / 6.2832 + 0.5) - 0.5) * 6.2832 * cos(lat), lat + 0.38);
  float e = length(s * vec2(1.0 / 0.26, 1.0 / 0.12));
  if (e < 1.35) c = vec3(0.92, 0.84, 0.72);
  if (e < 1.0) c = vec3(0.80, 0.45, 0.32);
  if (e < 0.55) c = vec3(0.74, 0.38, 0.27);
  // small white storms in the southern belts
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 o = vec2((fract((lon - 2.4 - fi * 0.9) / 6.2832 + 0.5) - 0.5) * 6.2832 * cos(lat), lat + 0.60);
    if (length(o * vec2(1.0 / 0.06, 1.0 / 0.04)) < 1.0) c = vec3(0.95, 0.93, 0.88);
  }
  return c;
}
vec3 saturn(float lat, float lon){
  float t = lat + (vnoise(vec2(lon * 6.0, lat * 22.0)) - 0.5) * 0.02;
  vec3 c = vec3(0.90, 0.80, 0.58);
  if (abs(t) < 0.07) c = vec3(0.94, 0.86, 0.66);
  if (t > 0.12 && t < 0.22) c = vec3(0.80, 0.66, 0.45);
  if (t < -0.12 && t > -0.22) c = vec3(0.82, 0.69, 0.47);
  if (abs(t) > 0.32 && abs(t) < 0.40) c = vec3(0.84, 0.72, 0.52);
  // towards the poles: more thin bands in deeper butterscotch, no grey (as in the 1980 photos)
  if (abs(t) > 0.46 && abs(t) < 0.52) c = vec3(0.82, 0.70, 0.50);
  if (abs(t) > 0.58) c = vec3(0.80, 0.68, 0.48);
  if (abs(t) > 0.66 && abs(t) < 0.72) c = vec3(0.74, 0.62, 0.43);
  if (abs(t) > 0.80) c = vec3(0.76, 0.64, 0.45);
  return c;
}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  vec3 n = normalize(vN);
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * n); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  vec3 p = normalize(vLocal);
  float lat = asin(clamp(p.y, -1.0, 1.0)), lon = atan(p.z, p.x) + uSpin;
  vec3 c = uKind == 0 ? jupiter(lat, lon, p) : uKind == 1 ? saturn(lat, lon) : vec3(0.86, 0.60, 0.30) + (vnoise(vec2(lon * 3.0, lat * 8.0)) - 0.5) * 0.04;
  float b = bayer4(px);
  // light: a soft day side, a narrow dithered dusk line, a night side close to black
  float l = dot(n, normalize(uSun));
  if (uRing > 0.0) {
    // Saturn's rings shade a band of the planet: follow the sunlight back to the ring plane
    vec3 L = normalize(uSun); vec3 q = vLocal / length(vLocal) ;
    if (abs(L.y) > 0.02) { float k = -q.y / L.y; if (k > 0.0) { vec3 r = q + L * k; float rr = length(r.xz); if (rr > 1.24 && rr < 2.27 && !(rr > 1.95 && rr < 2.03)) l *= 0.45; } }
  }
  float v = l * 3.2 + 1.0 + (b - 0.5) * 0.9;
  if (v < 0.25) c = vec3(0.012, 0.012, 0.020);
  else if (v < 1.0) c = mix(c, vec3(0.03, 0.03, 0.06), 0.72);
  else if (v < 2.0) c = mix(c, vec3(0.04, 0.04, 0.08), 0.35);
  else if (v > 3.6) c = mix(c, vec3(1.0), 0.10);
  gl_FragColor = vec4(c, 0.0);
}`;
export function planetMaterial(kind, opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uId: { value: newId() }, uKind: { value: kind }, uSpin: { value: 0 }, uSun: { value: new THREE.Vector3(1, 0.1, 0.3) }, uRing: { value: opts.ring ?? 0 } },
    vertexShader: VERT, fragmentShader: PLANET_FRAG,
  });
}

// ---- Saturn's rings, measured in planet radii from the middle: C ring, B ring, Cassini Division, A ring, Encke Gap, F ring ----
const RING_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uSun; uniform vec3 uCentre; uniform float uR;
varying vec3 vWorld; varying vec3 vLocal;
${COMMON}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  float b = bayer4(px);
  float r = length(vLocal.xy);                 // the ring shape is built in planet radii
  float dens = 0.0; vec3 c = vec3(0.0);
  if (r > 1.24 && r < 1.53) { dens = 0.30; c = vec3(0.55, 0.50, 0.44); }
  else if (r >= 1.53 && r < 1.95) { dens = 0.95; c = mix(vec3(0.90, 0.82, 0.66), vec3(0.80, 0.70, 0.54), step(0.5, fract(r * 14.0))); }
  else if (r >= 1.95 && r < 2.03) { dens = 0.08; c = vec3(0.40, 0.37, 0.34); }
  else if (r >= 2.03 && r < 2.27) { dens = 0.75; c = vec3(0.78, 0.71, 0.60); if (r > 2.205 && r < 2.225) dens = 0.0; }
  else if (r > 2.31 && r < 2.33) { dens = 0.5; c = vec3(0.80, 0.76, 0.70); }
  if (dens < b * 0.98 + 0.01) discard;
  if (uMode == 1) { gl_FragColor = vec4(0.5, 1.0, 0.5, 0.0); return; }
  // the planet's shadow falls across the rings behind it
  vec3 L = normalize(uSun), o = vWorld - uCentre;
  float along = dot(o, L);
  if (along < 0.0 && length(o - L * along) < uR) c *= 0.18;
  // lit side or unlit side of the ring plane
  c *= 0.75 + 0.25 * abs(L.y);
  gl_FragColor = vec4(c, 0.0);
}`;
export function ringMaterial(R) {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uSun: { value: new THREE.Vector3(1, 0.1, 0.3) }, uCentre: { value: new THREE.Vector3() }, uR: { value: R } },
    vertexShader: VERT, fragmentShader: RING_FRAG, side: THREE.DoubleSide,
  });
}

// ---- a star seen up close: a glowing ball with a dithered halo (the far-off star the probe will pass) ----
const GLOW_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uInner; uniform vec3 uOuter;
varying vec3 vN; varying vec3 vWorld;
${COMMON}
void main(){
  if (uMode == 1) discard;
  vec2 px = floor(gl_FragCoord.xy);
  vec3 vd = normalize(cameraPosition - vWorld);
  float f = abs(dot(normalize(vN), vd));
  float v = f * f + (bayer4(px) - 0.5) * 0.35;
  if (v < 0.10) discard;
  vec3 c = v > 0.62 ? uInner : uOuter;
  gl_FragColor = vec4(c, v > 0.62 ? 1.0 : 0.0);
}`;
export function haloMaterial(inner, outer) {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uInner: { value: new THREE.Color(inner) }, uOuter: { value: new THREE.Color(outer) } },
    vertexShader: VERT, fragmentShader: GLOW_FRAG, depthWrite: false,
  });
}

// ---- 1977: a clear Florida morning sky, haze near the horizon ----
const SKY_FRAG = /* glsl */ `
uniform int uMode;
varying vec3 vWorld;
${COMMON}
void main(){
  if (uMode == 1) { gl_FragColor = vec4(0.5, 0.5, 1.0, 0.0); return; }
  vec2 px = floor(gl_FragCoord.xy);
  vec3 d = normalize(vWorld - cameraPosition);
  float e = d.y + (bayer4(px) - 0.5) * 0.04;
  vec3 c = vec3(0.30, 0.46, 0.70);
  if (e < 0.45) c = vec3(0.40, 0.56, 0.76);
  if (e < 0.22) c = vec3(0.52, 0.66, 0.82);
  if (e < 0.09) c = vec3(0.68, 0.76, 0.84);
  if (e < 0.025) c = vec3(0.80, 0.84, 0.86);
  // a few thin, high clouds
  float n = vnoise(vec2(atan(d.z, d.x) * 6.0, e * 40.0));
  if (e > 0.05 && e < 0.3 && n > 0.72) c = mix(c, vec3(0.92, 0.94, 0.95), 0.6);
  gl_FragColor = vec4(c, 0.0);
}`;
export function daySkyMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) } }, vertexShader: VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false });
}
// ---- the flat coast round the launch pad: scrub, sand, a road and the sea ----
const GROUND_FRAG = /* glsl */ `
uniform int uMode;
varying vec3 vWorld;
${COMMON}
void main(){
  if (uMode == 1) { gl_FragColor = vec4(0.5, 1.0, 0.5, 0.0); return; }
  vec2 px = floor(gl_FragCoord.xy);
  vec2 p = vWorld.xz;
  float b = bayer4(px);
  float n = vnoise(p * 0.02) * 0.6 + vnoise(p * 0.09) * 0.4;
  vec3 c = vec3(0.40, 0.46, 0.30);
  if (n + (b - 0.5) * 0.12 > 0.58) c = vec3(0.50, 0.53, 0.36);
  if (n + (b - 0.5) * 0.12 < 0.38) c = vec3(0.30, 0.37, 0.25);
  // the pad's concrete apron and the crawlerway
  if (length(p) < 70.0) c = vec3(0.66, 0.64, 0.60);
  if (abs(p.x + 6.0) < 9.0 && p.y > 0.0) c = vec3(0.62, 0.60, 0.56);
  // the beach and the Atlantic to the east (+x)
  if (p.x > 1300.0) c = vec3(0.80, 0.76, 0.64);
  if (p.x > 1360.0) c = vec3(0.26, 0.42, 0.56) + (step(0.8, vnoise(p * vec2(0.01, 0.2))) * 0.08);
  float fog = smoothstep(800.0, 5000.0, length(p - cameraPosition.xz));
  if (b < fog) c = mix(c, vec3(0.74, 0.80, 0.85), 0.6);
  gl_FragColor = vec4(c, 0.0);
}`;
export function coastMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) } }, vertexShader: VERT, fragmentShader: GROUND_FRAG });
}

// ---- rocket flame: a cone along -y in its own space, from y = 0 (the nozzle) to y = -1 (the tip) ----
const FLAME_FRAG = /* glsl */ `
uniform int uMode; uniform float uPower; uniform float uTime; uniform vec3 uTint;
varying vec3 vN; varying vec3 vWorld; varying vec3 vLocal;
${COMMON}
void main(){
  if (uMode == 1) discard;
  vec2 px = floor(gl_FragCoord.xy);
  float b = bayer4(px);
  float u = clamp(-vLocal.y, 0.0, 1.0);
  vec3 n = normalize(vN);
  vec3 vd = normalize(cameraPosition - vWorld);
  float f = abs(dot(n, vd));
  float flick = hash21(vec2(floor(u * 12.0 - uTime * 20.0), floor(uTime * 30.0)));
  float body = (f + 0.75) * (1.0 - u * u) * uPower * (0.85 + 0.3 * flick);
  if (body < b * 0.9 + 0.12) discard;
  float v = (0.35 + 0.65 * f * f) * (1.15 - u) + (b - 0.5) * 0.22;
  vec3 c;
  if (v > 0.85) c = vec3(1.0, 0.99, 0.90);
  else if (v > 0.58) c = vec3(1.0, 0.86, 0.46);
  else if (v > 0.34) c = uTint;
  else c = mix(uTint, vec3(0.75, 0.40, 0.25), 0.55);
  gl_FragColor = vec4(c, 0.9);
}`;
export function flameMaterial(tint = 0xff9a3c) {
  return new THREE.ShaderMaterial({
    uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uPower: { value: 1 }, uTint: { value: new THREE.Color(tint) } },
    vertexShader: VERT, fragmentShader: FLAME_FRAG, side: THREE.DoubleSide,
  });
}
