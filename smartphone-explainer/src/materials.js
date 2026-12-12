// Materials for the pixel-art look.
// Every object is drawn twice by pixelpass.js:
//   mode 0 = flat colour in 4 tones with dithering between the tones
//   mode 1 = "surface direction + object number", used to find outlines
import * as THREE from 'three';

export const PAL = {
  outline: 0x0a0820,
  void: 0x0d0b24,
  ink: 0x15122e,
  plum: 0x2a2550,
  violet: 0x8a4dff,
  violetDark: 0x5a2fc0,
  magenta: 0xff3d9a,
  cyan: 0x3df2ff,
  yellow: 0xffe23d,
  gold: 0xffa726,
  orange: 0xf08a24,
  red: 0xff4a4a,
  green: 0x52e07a,
  teal: 0x178f7f,
  white: 0xfffdf4,
  cream: 0xf4f0e2,
  metal: 0x9da3d6,
  metalDark: 0x4a4780,
  lightBlue: 0xbfefff,
  skin: 0xf5b38e,
  nail: 0xffe1d0,
};

// Uniforms shared by every material, so one assignment changes them all.
export const G = {
  uMode: { value: 0 },
  uLightDir: { value: new THREE.Vector3(-0.45, 0.8, -0.4).normalize() },
  uBeat: { value: 0 },      // 1 on each beat, fading quickly: the floor grid pulses with the music
  uScroll: { value: 0 },    // the floor grid slides along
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
  vec3 shade = vec3(0.07, 0.05, 0.22);
  if (q < 1.0) return mix(base, shade, 0.52);
  if (q < 2.0) return mix(base, shade, 0.27);
  if (q < 3.0) return base;
  return mix(base, vec3(1.0), 0.22);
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

// ---- the neon floor grid far below the phone ----
const FLOOR_FRAG = /* glsl */ `
uniform int uMode; uniform float uId; uniform float uBeat; uniform float uScroll;
varying vec3 vN; varying vec3 vWorld;
${COMMON}
void main(){
  if (uMode == 1) { gl_FragColor = vec4(0.5, 0.5, 1.0, uId / 255.0); return; }
  vec2 uv = vWorld.xz + vec2(0.0, uScroll);
  float fw = max(fwidth(uv.x), fwidth(uv.y));
  vec2 cell = mod(uv, 5.0);
  float lw = max(0.22, fw * 0.9);
  vec3 c = vec3(0.050, 0.043, 0.140);
  float em = 0.0;
  if (cell.x < lw || cell.y < lw) { c = mix(vec3(0.22, 0.10, 0.46), vec3(0.80, 0.24, 0.95), uBeat); em = uBeat * 0.35; }
  else if (hash21(floor(uv / 5.0)) > 0.86) c = vec3(0.075, 0.06, 0.20);
  gl_FragColor = vec4(c, em);
}`;
export function floorMaterial() {
  return new THREE.ShaderMaterial({ uniforms: { ...G, uColor: { value: new THREE.Color(0xffffff) }, uId: { value: newId() } }, vertexShader: VERT, fragmentShader: FLOOR_FRAG });
}

// ---- the phone's screen: app icons, which turn into red/green/blue dots up close ----
const SCREEN_FRAG = /* glsl */ `
uniform int uMode; uniform float uId; uniform float uAlpha;
uniform vec2 uTap; uniform float uPop; uniform float uWaveZ; uniform float uLit;
varying vec3 vN; varying vec3 vLocal;
${COMMON}
vec3 iconColour(float h){
  if (h < 0.17) return vec3(1.0, 0.24, 0.60);
  if (h < 0.34) return vec3(0.24, 0.95, 1.0);
  if (h < 0.50) return vec3(1.0, 0.89, 0.24);
  if (h < 0.67) return vec3(0.32, 0.88, 0.48);
  if (h < 0.84) return vec3(1.0, 0.55, 0.16);
  return vec3(0.62, 0.42, 1.0);
}
// the picture on the screen at phone position p (x across, y along). em = how much it glows
vec3 picture(vec2 p, out float em){
  em = 0.0;
  vec3 c = mix(vec3(0.05, 0.10, 0.34), vec3(0.20, 0.07, 0.40), clamp((p.y + 7.1) / 14.2, 0.0, 1.0));
  if (p.y > 6.5) c = vec3(0.06, 0.05, 0.18);                              // status bar
  if (p.y < -4.7 && p.y > -6.7 && abs(p.x) < 3.0) c = vec3(0.20, 0.17, 0.42);   // dock
  float lit = p.y > uWaveZ ? uLit : 0.0;
  for (int j = 0; j < 6; j++) {
    float cz = j == 5 ? -5.7 : 4.9 - 1.9 * float(j);
    for (int i = 0; i < 4; i++) {
      vec2 centre = vec2(-2.4 + 1.6 * float(i), cz);
      float tapped = distance(centre, uTap) < 0.1 ? 1.0 : 0.0;
      float grow = tapped * max(uPop, lit) * 0.16;
      vec2 d = abs(p - centre);
      float s = 0.56 + grow;
      if (max(d.x, d.y) < s && d.x + d.y < s * 1.72) {
        c = iconColour(i == 1 && j == 3 ? 0.1 : hash21(vec2(float(i) + 1.3, float(j) + 4.1)));
        float white = tapped * max(uPop, lit);
        c = mix(c, vec3(1.0), white);
        em = white * 0.8;
      }
    }
  }
  return c;
}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  if (uAlpha < 1.0) { if (uMode == 1) discard; if (bayer4(px) >= uAlpha) discard; }
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * normalize(vN)); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  vec2 p = vLocal.xz;
  float fw = max(fwidth(p.x), fwidth(p.y));
  float em;
  vec3 c = picture(p, em);
  // up close, every dot of the picture is three little lights
  float cell = 0.07;
  float m = clamp((0.42 * cell - fw) / (0.22 * cell), 0.0, 1.0);
  if (m > 0.0) {
    vec2 q = p / cell; vec2 f = fract(q);
    float em2;
    vec3 src = picture((floor(q) + 0.5) * cell, em2);
    float k = floor(f.x * 3.0);
    float fx = fract(f.x * 3.0);
    vec3 sub = vec3(0.02, 0.02, 0.05);
    if (fx > 0.14 && fx < 0.86 && f.y > 0.12 && f.y < 0.88) {
      vec3 chan = k < 0.5 ? vec3(1.0, 0.16, 0.22) : k < 1.5 ? vec3(0.20, 1.0, 0.32) : vec3(0.24, 0.38, 1.0);
      float v = k < 0.5 ? src.r : k < 1.5 ? src.g : src.b;
      sub = chan * (0.10 + 0.90 * v);
    }
    c = mix(c, sub, m); em = mix(em, em2 * 0.4, m);
  }
  // the redraw line sweeping down the screen
  if (uLit > 0.0 && abs(p.y - uWaveZ) < max(0.05, fw * 1.2)) { c = vec3(1.0); em = 1.0; }
  gl_FragColor = vec4(c, em);
}`;
export function screenMaterial() {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...G, uColor: { value: new THREE.Color(0xffffff) }, uId: { value: newId() }, uAlpha: { value: 1 },
      uTap: { value: new THREE.Vector2(0, 0) }, uPop: { value: 0 }, uWaveZ: { value: 99 }, uLit: { value: 0 },
    },
    vertexShader: VERT, fragmentShader: SCREEN_FRAG,
  });
  m.userData.baseAlpha = 1;
  return m;
}

// ---- the touch grid: see-through sheet of rows and columns ----
const TOUCH_FRAG = /* glsl */ `
uniform int uMode; uniform float uAlpha;
uniform vec2 uTouchPos; uniform float uTouch; uniform float uCaught; uniform float uScanZ; uniform float uScanOn;
varying vec3 vLocal;
${COMMON}
void main(){
  if (uMode == 1) discard;
  vec2 px = floor(gl_FragCoord.xy);
  if (uAlpha < 1.0 && bayer4(px) >= uAlpha) discard;
  vec2 p = vLocal.xz;
  float fw = max(fwidth(p.x), fwidth(p.y));
  float lw = max(0.045, fw * 0.75);
  vec2 cell = mod(p + 0.225, 0.45);
  bool col = cell.x < lw, row = cell.y < lw;
  float near = distance(p, uTouchPos);
  float scan = uScanOn * (1.0 - smoothstep(0.0, 0.32, abs(p.y - uScanZ)));
  vec3 c; float em = 0.0;
  if (col || row) {
    c = row ? vec3(0.16, 0.62, 0.78) : vec3(0.62, 0.20, 0.62);
    em = 0.12;
    if (scan > 0.3 && row) { c = vec3(0.85, 1.0, 1.0); em = 0.9; }
    float glow = uTouch * (1.0 - smoothstep(0.5, 1.25, near));
    if (glow > 0.05) { c = mix(c, vec3(1.0, 0.89, 0.24), glow); em = max(em, glow * (0.45 + 0.55 * uCaught)); }
    if (uCaught > 0.02 && abs(near - (1.0 - uCaught) * 5.0) < 0.22) { c = vec3(1.0); em = 1.0; }
  } else {
    float fill = 0.07 + scan * 0.22 + uTouch * (1.0 - smoothstep(0.4, 1.1, near)) * 0.45;
    if (bayer4(px) >= fill) discard;
    c = scan > 0.2 ? vec3(0.50, 0.95, 1.0) : vec3(0.30, 0.45, 0.90);
    if (uTouch > 0.0 && near < 1.1) c = vec3(1.0, 0.89, 0.24);
  }
  gl_FragColor = vec4(c, em);
}`;
export function touchMaterial() {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...G, uColor: { value: new THREE.Color(0xffffff) }, uAlpha: { value: 1 },
      uTouchPos: { value: new THREE.Vector2(0, 0) }, uTouch: { value: 0 }, uCaught: { value: 0 }, uScanZ: { value: 0 }, uScanOn: { value: 0 },
    },
    vertexShader: VERT, fragmentShader: TOUCH_FRAG, side: THREE.DoubleSide,
  });
  m.userData.baseAlpha = 1;
  return m;
}
