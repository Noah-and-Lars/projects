// Materials for the pixel-art look.
// Every object is drawn twice by pixelpass.js:
//   mode 0 = flat colour in 4 tones with dithering between the tones
//   mode 1 = "surface direction + object number", used to find outlines
// Night: a cool room light plus two warm/cool pools (the bedside lamp and the phone screen),
// stepped and dithered so they stay inside the four-tone look.
import * as THREE from 'three';

export const PAL = {
  outline: 0x0b0d14,
  void: 0x14141e,
  ink: 0x12151f,
  // the bedroom at night
  wall: 0x5a6a8e,          // painted wall, dusky blue in the dark
  wallLow: 0x4a587a,
  floor: 0x7a5a42,         // wooden floor
  floorLine: 0x4e3828,
  rug: 0x9a4a52,           // a rust-red rug
  rugEdge: 0xd8c08a,
  bedWood: 0x6a4a32,
  sheet: 0xd8dce8,         // bed sheet, pale grey-blue
  duvet: 0x4f7fa0,         // duvet, muted teal-blue
  duvetDark: 0x3a5f7a,
  pillow: 0xeae6dc,
  table: 0x8a6440,
  lampShade: 0xffe2a8,
  lampBase: 0x2f3440,
  bulb: 0xfff2c8,
  book: 0x3f6fb5,
  book2: 0xc9603a,
  book3: 0x52a06a,
  glass: 0xbfe6f0,
  curtain: 0x7a4a6a,
  curtainDark: 0x5a3450,
  sky: 0x1a2a52,           // the night sky through the window
  skyLow: 0x2a3a68,
  moon: 0xf4efd8,
  frameWhite: 0xe6e2d6,
  wardrobe: 0x8c7a62,
  plant: 0x4f9a4a,
  plantDark: 0x2f6f3a,
  terracotta: 0xb9603a,
  paper: 0xf1ece0,
  // the person
  skin: 0xe9b08a,
  hair: 0x3a2a20,
  hoodie: 0xd8743a,        // a warm orange hoodie
  hoodieDark: 0xa8542a,
  pyjama: 0x3e4a6a,
  sock: 0xe6e2d6,
  lips: 0xc9786a,
  eye: 0x1a1418,
  // the phone (made up: no logo, no brand)
  frame: 0x8a94a8,         // satin metal frame
  frameDark: 0x5c6478,
  back: 0x3c5a6e,          // frosted glass back, deep slate blue
  glassBlack: 0x0c0e14,
  lensRing: 0x6a7080,
  lens: 0x14182a,
  lensIR: 0x2a1430,        // infrared parts look dark purple
  flood: 0x3a2440,
  dotLens: 0x301a2a,
  // inside the phone
  board: 0x2e6f4a,
  boardDark: 0x214f36,
  chip: 0x1b1d23,
  chipLid: 0x9aa2b0,
  battery: 0x2a2e38,
  batteryLabel: 0x4a5266,
  copper: 0xd07a32,
  pin: 0xd9b24a,
  // the dots and the depth map
  dot: 0xff3a4a,           // the dots as drawn in the normal picture (they are really invisible)
  dotIR: 0xffffff,
  // the chip close-up
  die: 0x3a3060,
  dieCore: 0x5a7ad0,
  dieGfx: 0x52a06a,
  dieMem: 0xc9a050,
  vault: 0x2a2236,
  vaultWall: 0x8a92a8,
  red: 0xe8413c,
  yellow: 0xffe23d,
  white: 0xf4f1e6,
  green: 0x52e07a,
  cyan: 0x4fe3ff,
};

// Uniforms shared by every material, so one assignment changes them all.
export const G = {
  uMode: { value: 0 },
  uLightDir: { value: new THREE.Vector3(-0.45, 0.8, 0.5).normalize() },
  uTime: { value: 0 },
  uNight: { value: 1 },                                  // 0 = plain daylight tones, 1 = the night room
  uLampPos: { value: new THREE.Vector3(0, 0, 0) },
  uLampOn: { value: 1 },
  uPhonePos: { value: new THREE.Vector3(0, 0, 0) },
  uScreenGlow: { value: 0 },                             // the phone screen lighting the face
  uIR: { value: 0 },                                     // 1 = the infrared camera's view (dots drawn white)
  uFlood: { value: 0 },                                  // the flood light: lights the face in infrared
};

let nextId = 1;
export const newId = () => { nextId = nextId >= 250 ? 1 : nextId + 1; return nextId; };

const COMMON = /* glsl */ `
uniform float uNight, uLampOn, uScreenGlow, uIR, uFlood; uniform vec3 uLampPos, uPhonePos;
float bayer2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float hash21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// night light: a cool dim room, a warm pool round the lamp, a cool pool round the phone screen.
// The light is stepped into a few levels with a dither, so it keeps the pixel-art look.
vec3 nightLight(vec3 c, vec3 w, vec3 n, vec2 px){
  if (uNight <= 0.0) return c;
  vec3 amb = vec3(0.46, 0.50, 0.72);
  vec3 dl = uLampPos - w; float d1 = length(dl);
  float l1 = uLampOn * 1.25 * exp(-d1 * 0.85) * (0.55 + 0.45 * max(0.0, dot(n, dl / max(d1, 1e-4))));
  vec3 dp = uPhonePos - w; float d2 = length(dp);
  float l2 = uScreenGlow * 0.85 * exp(-d2 * 4.0) * max(0.0, dot(n, dp / max(d2, 1e-4)));
  vec3 L = amb + vec3(1.0, 0.72, 0.42) * l1 + vec3(0.70, 0.82, 1.0) * l2;
  float lum = dot(L, vec3(0.33));
  float q = floor(lum * 5.0 + bayer4(px + 3.0) * 0.9) / 5.0;          // stepped
  L *= q / max(lum, 1e-3);
  return mix(c, c * L * 1.05, uNight);
}
`;

const VERT = /* glsl */ `
uniform vec3 uColor;
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol; varying vec3 vLocal; varying vec2 vUv; varying vec3 vNL;
void main(){
  vec4 p = vec4(position, 1.0);
  vec3 n = normal;
  vLocal = position;
  vNL = normal;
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
}
// the infrared camera sees in grey: skin and cloth turn pale under the flood light, the room stays dark
vec3 infra(vec3 c, vec3 w){
  float l = dot(c, vec3(0.45, 0.35, 0.20));
  float lit = 0.30 + 0.85 * uFlood * exp(-length(uPhonePos - w) * 1.6);
  return mix(c, vec3(l * lit * 1.15), uIR);
}`;

const FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform float uEmissive; uniform float uAlpha; uniform float uDark;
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
  vec3 c = uEmissive > 0.0 ? vCol : nightLight(tones(vCol, n, px), vWorld, n, px);
  if (uEmissive <= 0.0) c = infra(c, vWorld);
  else c = mix(c, vec3(dot(c, vec3(0.33)) * 0.6), uIR * uDark);
  gl_FragColor = vec4(c, uEmissive * (1.0 - uIR * uDark));
}`;

/** A plain coloured part. opts: emissive (0..1 glow), flat (unlit: black glass), alpha (dithered see-through), id, side, dark (1 = not lit in infrared) */
export function partMaterial(color, opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...G,
      uColor: { value: new THREE.Color(color) },
      uId: { value: opts.id ?? newId() },
      uEmissive: { value: opts.emissive ?? (opts.flat ? 0.001 : 0) },
      uAlpha: { value: opts.alpha ?? 1 },
      uDark: { value: opts.dark ?? 1 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    side: opts.side ?? THREE.FrontSide,
  });
}

// ---- patterned flat surfaces: floor planks, wallpaper stripes ----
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
  vec2 uv = abs(n.y) > 0.7 ? vWorld.xz : abs(n.z) > 0.7 ? vWorld.xy : vWorld.zy;
  float fw = max(fwidth(uv.x), fwidth(uv.y));
  vec2 g = uv / uCell;
  if (uKind > 0.5) g.x += 0.5 * mod(floor(g.y), 2.0) + 0.23 * floor(g.y);   // planks: every row shifted
  vec2 cell = fract(g) * uCell;
  float h = hash21(floor(g) + 7.0);
  vec3 base = vCol;
  if (uKind > 0.5) base *= h > 0.66 ? 1.07 : h < 0.33 ? 0.90 : 1.0;
  else base *= h > 0.8 ? 1.03 : h < 0.2 ? 0.97 : 1.0;
  vec3 c = tones(base, n, px);
  float lw = max(uLineW, fw * 0.9);
  float far = clamp(1.0 - fw / (uCell.y * 0.22), 0.0, 1.0);
  if ((cell.x < lw || (uKind > 0.5 && cell.y < lw)) && bayer4(px) < far * 1.4) c = mix(uLine, c, 0.12);
  c = nightLight(c, vWorld, n, px);
  gl_FragColor = vec4(infra(c, vWorld), 0.0);
}`;
/** kind: 'tile' (stripes along x) or 'plank' (shifted rows). cell: [width, height] of one cell. */
export function surfaceMaterial(color, { kind = 'tile', cell = [1, 1], line = 0xd9d6c8, lineW = 0.005 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...G, uColor: { value: new THREE.Color(color) }, uId: { value: newId() }, uLine: { value: new THREE.Color(line) },
      uCell: { value: new THREE.Vector2(cell[0], cell[1]) }, uKind: { value: kind === 'plank' ? 1 : 0 }, uLineW: { value: lineW },
    },
    vertexShader: VERT, fragmentShader: SURF_FRAG,
  });
}

// ---- a picture on a flat face (the phone screen, a printed photo) ----
// The picture is a canvas texture; with uGlow it glows like a lit screen.
// Faces whose local normal is not +z get the plain colour (the card's edges, the back).
const PIC_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform sampler2D uMap; uniform float uGlow; uniform float uFade;
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol; varying vec2 vUv; varying vec3 vNL;
${COMMON}
${TONES}
${'/*DOTS*/'}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * n); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  bool front = vNL.z > 0.5;
  vec3 c = vCol;
  if (front) c = texture2D(uMap, vUv).rgb;
  float e = 0.0;
  if (front && uGlow > 0.0) { c *= uFade; e = uGlow * uFade; c = mix(c, vec3(dot(c, vec3(0.33)) * 0.5), uIR); e *= 1.0 - uIR; }
  else { c = nightLight(tones(c, n, px), vWorld, n, px); c = infra(c, vWorld); }
  float extraDot = 0.0;
  ${'/*DOTSAPPLY*/'}
  gl_FragColor = vec4(c, e);
}`;

// ---- the dots: a pattern fixed in the projector's angles, so the dots land where real
// rays would and bend over a nose but stay in neat rows on a flat card.
// Also the depth map: colour bands by distance from the phone. ----
const DOTS = /* glsl */ `
uniform mat4 uProjM; uniform mat4 uDepthM; uniform float uDarkFace; uniform float uDots; uniform float uSpread; uniform float uDepth; uniform vec2 uDepthRange; uniform float uSpacing;
vec2 hash22(vec2 p){ return vec2(hash21(p), hash21(p + 17.31)); }
vec3 heat(float t){
  // near = red, then orange, yellow, green, far = blue
  vec3 a = vec3(0.95, 0.22, 0.25), b = vec3(1.0, 0.6, 0.2), c = vec3(1.0, 0.92, 0.3), d = vec3(0.35, 0.85, 0.45), e = vec3(0.25, 0.45, 0.95);
  t = clamp(t, 0.0, 1.0) * 4.0;
  if (t < 1.0) return mix(a, b, t); if (t < 2.0) return mix(b, c, t - 1.0); if (t < 3.0) return mix(c, d, t - 2.0); return mix(d, e, t - 3.0);
}
// returns: x = 1 on a grid dot, y = distance from the phone, z = 1 (depth map everywhere), w = 1 if lit by the burst
vec4 dotAt(vec3 w, vec3 n, float keep){
  vec4 q = uProjM * vec4(w, 1.0);
  float z = -q.z;
  if (z <= 0.0) return vec4(0.0, z, 0.0, 0.0);
  vec2 a = q.xy / z;                                         // the ray's angle
  // fewer, bigger dots when they would be closer together than about 3 pixels (far away)
  float fw0 = max(fwidth(a.x), fwidth(a.y)) / uSpacing;
  float lod = max(0.0, ceil(log2(max(fw0, 1e-6) / 0.3)));
  float sp = uSpacing * exp2(lod);
  vec2 g = a / sp;
  vec2 cell = floor(g);
  float best = 9.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
    vec2 cc = cell + vec2(float(i), float(j));
    vec2 ctr = cc + 0.5 + (hash22(cc) - 0.5) * 0.55;           // a scattered pattern, like the real one
    if (hash21(cc + 3.7) < keep) best = min(best, length(g - ctr));
  }
  float fw = max(fwidth(g.x), fwidth(g.y));
  float r = max(0.17, fw * 0.7);                            // never smaller than about one pixel
  float on = best < r ? 1.0 : 0.0;
  float burst = step(length(a), uSpread);                    // the burst grows outwards from the middle
  vec3 toP = normalize(-(transpose(mat3(uProjM)) * q.xyz));
  float facing = step(0.05, dot(n, toP));                   // only faces turned to the phone are hit
  return vec4(on * facing * burst, z, 1.0, facing * burst);  // the depth map covers the whole head, so its sides fall away
}`;
const DOTS_APPLY = /* glsl */ `
  if (uDots > 0.0 || uDepth > 0.0) {
    vec4 d = dotAt(vWorld, n, GRIDKEEP);
    d.x = max(d.x, extraDot * d.w);
    if (uDepth > 0.0 && d.z > 0.5) {
      // depth measured straight out from the face (the head's own frame), near = red, far = blue
      float dz = (uDepthM * vec4(vWorld, 1.0)).z;
      float t = clamp((uDepthRange.y - dz) / (uDepthRange.y - uDepthRange.x), 0.02, 0.999);
      float band = floor(t * 9.0) / 9.0;
      vec3 hc = heat(band + 0.06);
      float edgeL = fract(t * 9.0);
      if (edgeL < 0.14 && fwidth(t * 9.0) < 0.9) hc *= 0.5;   // contour lines
      if (bayer4(px) < uDepth * 1.05) c = mix(c, hc * (0.8 + 0.25 * (dot(n, normalize(uLightDir)) * 0.5 + 0.5)), 0.92);
    }
    if (d.x > 0.5 && uDots > 0.0 && bayer4(px + 1.0) < uDots * 1.05) { c = mix(DOTCOL, vec3(1.0), uIR * 0.9 + uDepth * 0.75); e = max(e, 0.75 * (1.0 - uDepth * 0.6)); }
  }`;

/** The uniforms for the dots, shared by the face and the photo so one setting drives both. */
export const DOTU = {
  uProjM: { value: new THREE.Matrix4() },
  uDepthM: { value: new THREE.Matrix4() },
  uDarkFace: { value: 0 },
  uDots: { value: 0 },
  uSpread: { value: 9 },
  uDepth: { value: 0 },
  uDepthRange: { value: new THREE.Vector2(0.16, 0.27) },
  uSpacing: { value: 0.042 },
};
const DOT_COL = (c) => { const k = new THREE.Color(c); return `vec3(${k.r.toFixed(3)}, ${k.g.toFixed(3)}, ${k.b.toFixed(3)})`; };

export function pictureMaterial(map, color, { glow = 0, dots = false, id } = {}) {
  let frag = PIC_FRAG;
  if (dots) frag = frag.replace('/*DOTS*/', DOTS).replace('/*DOTSAPPLY*/', DOTS_APPLY.replace('DOTCOL', DOT_COL(PAL.dot)).replace('GRIDKEEP', '1.0'));
  return new THREE.ShaderMaterial({
    uniforms: { ...G, ...(dots ? DOTU : {}), uColor: { value: new THREE.Color(color) }, uId: { value: id ?? newId() }, uMap: { value: map }, uGlow: { value: glow }, uFade: { value: 1 } },
    vertexShader: VERT, fragmentShader: frag,
  });
}

// ---- the face: skin with the features painted on from the head's own shape (eyes, brows,
// lips), so nothing flat sits on the face. It takes the dots and the depth map. ----
const FACE_FRAG = /* glsl */ `
uniform int uMode; uniform vec3 uLightDir; uniform float uId; uniform vec3 uEye, uBrow, uLips;
varying vec3 vN; varying vec3 vWorld; varying vec3 vCol; varying vec3 vLocal; varying vec3 vNL;
${COMMON}
${TONES}
${DOTS}
// Dots that trace the features: rows of dots just outside the edge of each feature block, round
// the edge of the face, and over every side of the nose block. 1 = this spot is on such a dot.
float rectDots(vec2 q, vec2 c, vec2 h, float sp, float r){
  // nearest point on the rectangle's outline, snapped to a dot every sp along it
  vec2 d = q - c, a = abs(d);
  vec2 e;
  if (a.x - h.x > a.y - h.y) e = vec2(sign(d.x) * h.x, clamp(floor(d.y / sp + 0.5) * sp, -h.y, h.y));
  else e = vec2(clamp(floor(d.x / sp + 0.5) * sp, -h.x, h.x), sign(d.y) * h.y);
  return length(d - e) < r ? 1.0 : 0.0;
}
float outlineDots(vec3 p, vec3 nl){
  float r = max(0.0055, max(fwidth(p.x), fwidth(p.y)) * 0.75), sp = 0.019, o = 0.012, k = 0.0;
  bool nose = p.z > 0.212 && abs(p.x) < 0.04 && p.y > -0.08 && p.y < 0.01;
  if (nose) {
    // the nose block: an outline on whichever face this is, so the dots climb up and over it
    vec3 nc = vec3(0.0, -0.035, 0.2375), nh = vec3(0.035, 0.04, 0.0275) - 0.006;
    vec3 an = abs(nl);
    if (an.z > 0.9) k = rectDots(p.xy, nc.xy, nh.xy, sp * 0.8, r);
    else if (an.x > 0.9) k = rectDots(p.zy, nc.zy, nh.zy, sp * 0.8, r);
    else k = rectDots(p.xz, nc.xz, nh.xz, sp * 0.8, r);
    return k;
  }
  if (nl.z < 0.9) return 0.0;
  vec2 q = p.xy;
  for (int s = -1; s <= 1; s += 2) {
    float sx = float(s);
    k = max(k, rectDots(q, vec2(sx * 0.0925, 0.045), vec2(0.0325, 0.035) + o, sp, r));    // round each eye
    k = max(k, rectDots(q, vec2(sx * 0.0975, 0.12), vec2(0.0475, 0.015) + o, sp, r));     // round each brow
  }
  k = max(k, rectDots(q, vec2(0.0, -0.12), vec2(0.06, 0.01) + o, sp, r));                  // round the mouth
  k = max(k, rectDots(q, vec2(0.0, -0.035), vec2(0.035, 0.04) + o, sp, r));                // where the nose meets the face
  k = max(k, rectDots(q, vec2(0.0, -0.01), vec2(0.183, 0.183), sp * 1.1, r));              // the edge of the face and jaw
  return k;
}
void main(){
  vec2 px = floor(gl_FragCoord.xy);
  vec3 n = normalize(vN);
  if (uMode == 1) { vec3 vn = normalize(mat3(viewMatrix) * n); gl_FragColor = vec4(vn * 0.5 + 0.5, uId / 255.0); return; }
  vec3 base = vCol, p = vLocal;
  float e = 0.0;
  // plain blocky features (raised blocks on the front of the head): block eyes with a glint,
  // chunky brows, a mouth; painted by position so the blocks' sides get the same colour
  float ax = abs(p.x);
  if (p.z > 0.205 && p.z < 0.24) {
    if (ax > 0.059 && ax < 0.126 && p.y > 0.009 && p.y < 0.081) base = uEye;                          // eyes
    if (ax > 0.07 && ax < 0.09 && p.y > 0.055 && p.y < 0.075 && vNL.z > 0.9) base = vec3(0.95, 0.93, 0.88);   // glint
    if (ax > 0.049 && ax < 0.146 && p.y > 0.104 && p.y < 0.136) base = uBrow;                       // brows
    if (ax < 0.061 && p.y > -0.131 && p.y < -0.109) base = uEye;                                       // mouth
  }
  vec3 c = nightLight(tones(base, n, px), vWorld, n, px);
  c = infra(c, vWorld);
  c *= 1.0 - 0.9 * uDarkFace;                                // "dots only": the face goes dark
  float extraDot = outlineDots(p, vNL);
  ${DOTS_APPLY.replace('DOTCOL', DOT_COL(PAL.dot)).replace('GRIDKEEP', '0.3')}
  gl_FragColor = vec4(c, e);
}`;
export function faceMaterial(skin, { eye = PAL.eye, brow = PAL.hair, lips = PAL.lips } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...G, ...DOTU, uColor: { value: new THREE.Color(skin) }, uId: { value: newId() },
      uEye: { value: new THREE.Color(eye) }, uBrow: { value: new THREE.Color(brow) }, uLips: { value: new THREE.Color(lips) },
    },
    vertexShader: VERT, fragmentShader: FACE_FRAG,
  });
}
