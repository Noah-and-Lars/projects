// The face, properly: a sculpted 3D head (a distance-field model, ray-marched in a shader) lit by one hard
// light with real shadows, then PRINTED as a flat picture in the look of the person's references:
// dotted stipple / 1-bit dither, charcoal streaks, cracks, scan lines and tape tearing, heavy black.
// Our own creature (nothing copied): a long gaunt bald head, deep sockets with a pinprick of light far
// inside, a collapsed nose, high cheekbones over hollow cheeks, a long jaw hanging open (a dark gap, no
// teeth), and a grin cut too far up the cheeks. A thin neck and bony shoulders fade into the black.
// The printed picture goes on the monster's flat face card (toCard) or straight onto the screen (toScreen).
// F: { k exposure, amb, open 0..1 (jaw), smile 0..1 (how far the grin runs up the cheeks), pins [l, r],
//      pinSize, yaw, pitch, roll (the head's turn, radians), light [x, y, z], seed (grain frame), vhs 0..1,
//      view: { dist, tan (half-height), cx, cy (shift), roll, ty (aim height) } }
import * as THREE from 'three';

const FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform vec2 uRes; uniform float uSeed, uK, uAmb, uOpen, uSmile, uPinSize, uVhs, uDist, uTan, uVRoll, uTy;
uniform vec2 uPins, uShift; uniform vec3 uRot, uLight;
uniform float uCrack, uSoft, uMelt, uGhost, uStretch, uSwirl, uDeform, uErase, uPinStretch, uPixel, uStip;

float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float smax(float a, float b, float k){ return -smin(-a, -b, k); }
float sdEll(vec3 p, vec3 r){ float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / k1; }
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)) - r; }
mat3 rotY(float a){ float c = cos(a), s = sin(a); return mat3(c, 0, -s, 0, 1, 0, s, 0, c); }
mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1, 0, 0, 0, c, s, 0, -s, c); }
mat3 rotZ(float a){ float c = cos(a), s = sin(a); return mat3(c, s, 0, -s, c, 0, 0, 0, 1); }

const float WIDE = 1.62;                                        // a thick, heavy head (fuller cheeks, broad jaw, thick neck)
// Deformed on purpose: as if something tried to grow a human face and got it wrong. Nothing is mirrored
// properly: one socket huge and low, the other small and high; a sealed dent where a third eye failed;
// a swollen lobe on the skull; the nose a single crooked slit; the jaw slid to one side; the grin cut far
// up one cheek and sagging on the other; a blind seam on the cheek; one lump of an ear; a bent neck.
vec3 warp(vec3 p){
  vec3 w = vec3(n3(p * 8. + 1.7), n3(p * 8. + 5.3), n3(p * 8. + 9.1)) - 0.5;
  w = (w * 0.03 + (vec3(n3(p * 19. + 2.), n3(p * 19. + 7.), n3(p * 19. + 4.)) - 0.5) * 0.008) * uDeform;
  w.y += 0.014 * uDeform * smoothstep(-0.05, 0.05, p.x);       // its left side sits lower
  w.x += (0.016 * sin(p.y * 10. + 0.6) - 0.03 * smoothstep(-0.07, -0.26, p.y)) * uDeform;   // the face snakes; the jaw has slid sideways
  return w;
}
// where the two pinpricks sit (the sockets are different sizes and heights)
vec3 eyeSculpt(float s){ return s < 0. ? vec3(-0.04 * WIDE, 0.036, 0.06) : vec3(0.037 * WIDE, 0.056, 0.066); }
vec3 eyeAt(float s){ vec3 e = eyeSculpt(s); return e - warp(e); }

// the head: metres, origin between the cheekbones, +z towards the viewer, +y up
float head(vec3 p){
  p += warp(p);
  p.x /= WIDE;
  vec3 q = vec3(abs(p.x), p.y, p.z);
  float d = sdEll(p - vec3(0., 0.14, -0.008), vec3(0.082, 0.108, 0.108));                  // cranium
  d = smin(d, sdEll(p - vec3(0.045, 0.185, 0.012), vec3(0.05, 0.06, 0.06)), 0.03);         // a swollen lobe on one side
  d = smin(d, sdEll(p - vec3(-0.03, 0.105, 0.07), vec3(0.024, 0.014, 0.024)), 0.025);       // a lump of brow over the bigger socket
  d = smin(d, sdEll(p - vec3(0., -0.03, 0.012), vec3(0.074, 0.15, 0.084)), 0.045);          // long, full face
  // the long jaw and narrow chin; it drops as the mouth opens
  vec3 pj = p - vec3(0., -0.2 - uOpen * 0.055, 0.012);
  pj.x *= 1. + 0.25 * smoothstep(0.02, -0.08, pj.y);
  d = smin(d, sdEll(pj, vec3(0.064, 0.09, 0.058)), 0.045);
  d = smin(d, sdEll(p - vec3(-0.058, 0.0, 0.05), vec3(0.024, 0.014, 0.026)), 0.03);        // one cheekbone too big
  d = smin(d, sdEll(p - vec3(0.05, 0.018, 0.052), vec3(0.014, 0.009, 0.02)), 0.03);        // the other barely there
  d = smin(d, sdEll(p - vec3(-0.07, 0.035, -0.005), vec3(0.012, 0.022, 0.016)), 0.012);    // one lump of an ear
  // hollows: temples, cheeks (one caved in far more)
  d = smax(d, -(length(q - vec3(0.088, 0.085, 0.035)) - 0.03), 0.03);
  d = smax(d, -sdEll(p - vec3(-0.078, -0.09, 0.07), vec3(0.018, 0.05, 0.026)), 0.03);
  d = smax(d, -sdEll(p - vec3(0.08, -0.07, 0.074), vec3(0.024, 0.06, 0.03)), 0.03);
  // the sockets: one huge and low, one small and high
  float er = 1. - 0.62 * uErase;
  d = smax(d, -(length(p - vec3(-0.04, 0.036, 0.088 + 0.012 * uErase)) - 0.035 * er), 0.012);
  d = smax(d, -(length(p - vec3(0.037, 0.056, 0.09 + 0.008 * uErase)) - 0.029 * er), 0.01);
  // a third eye that never opened: a shallow sealed dent in the brow; two blind pits on the cheek
  d = smax(d, -(length(p - vec3(0.006, 0.142, 0.103)) - 0.014), 0.014);
  d = smax(d, -(length(p - vec3(0.05, -0.012, 0.083)) - 0.0075), 0.006);
  d = smax(d, -(length(p - vec3(0.036, -0.036, 0.094)) - 0.005), 0.005);
  // the nose: a bent sliver of bone and one crooked slit
  d = smin(d, sdCap(p, vec3(0.006, 0.06, 0.086), vec3(-0.006, 0.0, 0.097), 0.008), 0.012);
  d = smax(d, -sdCap(p, vec3(-0.002, -0.014, 0.106), vec3(0.006, -0.04, 0.1), 0.0085 * (1. - 0.8 * uErase)), 0.005);
  // the mouth: a tall dark hole (no teeth), off-centre and tilted, longer as the jaw drops
  vec3 pm = p - vec3(-0.006, -0.135 - uOpen * 0.045, 0.07); pm.y += pm.x * 0.45;
  d = smax(d, -sdEll(pm, vec3(0.04 + 0.004 * uOpen, 0.014 + uOpen * 0.06, 0.07)), 0.008);
  // the grin: on one side cut far up the cheek, almost to the socket; on the other it sags and gives up
  float s = uSmile;
  d = smax(d, -min(sdCap(p, vec3(-0.036, -0.118, 0.078), vec3(-0.06, -0.092 + 0.03 * s, 0.062), 0.0068),
                   sdCap(p, vec3(-0.06, -0.092 + 0.03 * s, 0.062), vec3(-0.072, -0.05 + 0.085 * s, 0.045), 0.0052)), 0.004);
  d = smax(d, -sdCap(p, vec3(0.034, -0.128, 0.078), vec3(0.058 + 0.006 * s, -0.138 - 0.012 * s, 0.06), 0.0056), 0.004);
  // a blind seam on the cheek, like a mouth that started in the wrong place
  d = smax(d, -sdCap(p, vec3(0.03, -0.062, 0.088), vec3(0.058, -0.082, 0.066), 0.0032), 0.003);
  // a fold of skin sagging under the big socket
  d = smin(d, sdCap(p, vec3(-0.064, -0.012, 0.062), vec3(-0.024, -0.02, 0.084), 0.0055), 0.008);
  // a neck too long and bent, one shoulder higher than the other
  float nk = sdCap(p, vec3(0.004, -0.2, -0.04), vec3(0.02, -0.52, -0.055), 0.042);
  nk = smin(nk, sdCap(p, vec3(-0.008, -0.25, -0.004), vec3(-0.004, -0.5, -0.014), 0.0085), 0.012);
  nk = smin(nk, sdCap(p, vec3(0.02, -0.26, -0.006), vec3(0.055, -0.49, -0.016), 0.007), 0.012);
  float sh = sdCap(p, vec3(-0.2, -0.5, -0.07), vec3(0.2, -0.57, -0.07), 0.045);
  sh = smin(sh, sdCap(p, vec3(0.0, -0.47, -0.012), vec3(-0.18, -0.43, -0.04), 0.011), 0.014);
  d = smin(d, smin(nk, sh, 0.03), 0.02);
  return d * 0.62;
}
// fine relief for the lighting only: brow wrinkles, pits like old paint
float relief(vec3 p){
  float fore = smoothstep(0.1, 0.12, p.y) * smoothstep(0.2, 0.15, p.y) * smoothstep(0.35, 0.6, n3(p * vec3(14., 5., 14.)) + 0.25);
  float w = sin(p.y * 300. + 9. * n3(p * vec3(9., 30., 9.))) * 0.0006 * fore;
  float pits = (n3(p * 170.) - 0.5) * 0.0012 + (n3(p * 60.) - 0.5) * 0.0016;
  return w * (0.3 + 0.7 * uCrack) + pits * uCrack;
}
float mapN(vec3 p){ return head(p) + relief(p); }
vec3 normalAt(vec3 p){ vec2 e = vec2(0.0012, 0.); return normalize(vec3(mapN(p + e.xyy) - mapN(p - e.xyy), mapN(p + e.yxy) - mapN(p - e.yxy), mapN(p + e.yyx) - mapN(p - e.yyx))); }
float shadow(vec3 ro, vec3 rd){ float res = 1., t = 0.006; for (int i = 0; i < 22; i++){ float h = head(ro + rd * t); res = min(res, 9. * h / t); t += clamp(h, 0.004, 0.03); if (res < 0.01 || t > 0.5) break; } return clamp(res, 0., 1.); }
float occ(vec3 p, vec3 n){ float o = 0., s = 1.; for (int i = 1; i <= 5; i++){ float h = 0.008 * float(i); o += (h - head(p + n * h)) * s; s *= 0.7; } return clamp(1. - 9. * o, 0., 1.); }
// cracks: the edges of cells laid over the front of the face
float cracks(vec2 p){
  vec2 i = floor(p), f = fract(p); float f1 = 9., f2 = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){ vec2 g = vec2(float(x), float(y)); vec2 o = vec2(h21(i + g), h21(i + g + 17.3)); float d = length(g + o - f); if (d < f1){ f2 = f1; f1 = d; } else if (d < f2) f2 = d; }
  return f2 - f1;
}
float bayer(vec2 p){ vec2 q = floor(mod(p, 4.)); float i = q.x + q.y * 4.;
  float v = 0.; if (i < 0.5) v = 0.; else if (i < 1.5) v = 8.; else if (i < 2.5) v = 2.; else if (i < 3.5) v = 10.; else if (i < 4.5) v = 12.; else if (i < 5.5) v = 4.; else if (i < 6.5) v = 14.; else if (i < 7.5) v = 6.;
  else if (i < 8.5) v = 3.; else if (i < 9.5) v = 11.; else if (i < 10.5) v = 1.; else if (i < 11.5) v = 9.; else if (i < 12.5) v = 15.; else if (i < 13.5) v = 7.; else if (i < 14.5) v = 13.; else v = 5.;
  return (v + 0.5) / 16.; }

// one look at the head along a screen direction: returns (brightness, alpha)
vec2 shade(vec2 uv){
  vec3 ro = vec3(0., uTy, uDist), rd = normalize(vec3(uv * uTan, -1.));
  mat3 R = rotY(-uRot.x) * rotX(-uRot.y) * rotZ(-uRot.z);
  vec3 lo = R * ro, ld = R * rd, lgt = normalize(R * normalize(uLight));
  float lum = 0., alpha = 0., minD = 1., t = max(0., uDist - 0.75);
  bool hit = false;
  vec3 oc = lo - vec3(0., -0.13, 0.); float bq = dot(oc, ld), cq = dot(oc, oc) - 0.45; float disc = bq * bq - cq;
  if (disc > 0.){
    t = max(t, -bq - sqrt(disc));
    for (int i = 0; i < 110; i++){ float d = head(lo + ld * t); minD = min(minD, d); if (d < 0.0007){ hit = true; break; } t += d; if (t > uDist + 0.8) break; }
  }
  if (hit){
    vec3 p = lo + ld * t, n = normalAt(p);
    float dif = max(dot(n, lgt), 0.), sh = shadow(p + n * 0.004, lgt), ao = occ(p, n);
    lum = dif * sh * (0.4 + 0.6 * ao) * 1.25 + uAmb * ao * (0.5 + 0.5 * n.z) + 0.09 * ao * max(dot(n, normalize(R * vec3(0.8, -0.1, 0.45))), 0.);
    for (int e = 0; e < 2; e++){ float s = e == 0 ? -1. : 1.; vec3 ep = eyeAt(s); vec3 to = ep - p; float dd = dot(to, to); lum += (e == 0 ? uPins.x : uPins.y) * 0.00006 / (dd + 0.00012) * max(dot(n, normalize(to)), 0.) * step(dd, 0.0022); }
    // the sockets stay black: no light reaches in
    for (int e = 0; e < 2; e++){ float s = e == 0 ? -1. : 1.; vec3 ec = eyeAt(s) + vec3(0., 0., 0.014); float rs = (e == 0 ? 1.2 : 1.0) * (1. - 0.5 * uErase); lum *= smoothstep(0.017 * rs, 0.042 * rs, length(p - ec)); }
    // cracks and blotches (uCrack 0 = smooth, waxy skin)
    float ck = cracks(p.xy * 24. + 3.) * smoothstep(-0.34, -0.2, p.y);
    lum *= mix(1., mix(0.25, 1., smoothstep(0.0, 0.035, ck)), uCrack);
    lum *= mix(1., 0.8 + 0.4 * n3(p * 22.), 0.3 + 0.7 * uCrack);
    lum *= smoothstep(-0.62, -0.3, p.y);
    alpha = 1.;
  } else alpha = smoothstep(0.16, 0.03, minD);
  // the pinpricks of light deep in the sockets (hidden when bone is in the way); uPinStretch drags them into streaks
  for (int e = 0; e < 2; e++){
    float s = e == 0 ? -1. : 1.; vec3 ep = eyeAt(s); float te = dot(ep - lo, ld);
    if (!hit || te < t + 0.004){ vec3 dv = lo + ld * te - ep; dv = transpose(R) * dv; if (dv.y > 0.) dv.y /= uPinStretch; float d = length(dv) / max(uPinSize, 0.01); float pin = (e == 0 ? uPins.x : uPins.y);
      lum += pin * (1.6 * exp(-d * d / 0.0000085) + 0.4 * exp(-d * d / 0.00009) + 0.16 * exp(-((d - 0.0085) / 0.0014) * ((d - 0.0085) / 0.0014))); alpha = max(alpha, pin * exp(-d * d / 0.0002)); }
  }
  return vec2(lum, alpha);
}

void main(){
  vec2 px = vUv * uRes;
  // uPixel: a brutally low-resolution capture (big square pixels)
  if (uPixel > 1.) px = (floor(px / uPixel) + 0.5) * uPixel;
  vec2 vq = px / uRes;
  // tape tearing: a few bands of rows slide sideways; thin lines drop out
  float row = floor(px.y), band = floor(row / 7.);
  float tear = step(0.955 - 0.03 * max(uVhs - 1., 0.), h21(vec2(band, uSeed))) * (h21(vec2(band + 9., uSeed)) - 0.5) * 0.05 * uVhs;
  float dropLine = step(0.992, h21(vec2(row, uSeed + 3.)));
  vec2 uv = (vq * 2. - 1.); uv.x *= uRes.x / uRes.y; uv.x += tear;
  float cr = cos(uVRoll), sr = sin(uVRoll); uv = mat2(cr, sr, -sr, cr) * uv - uShift;
  // how a bad tape alters a face: pulled long, twisted round a point, and dragged down in streaks
  uv.y = uv.y / (1. + uStretch * smoothstep(0.5, -0.6, uv.y));
  { vec2 c = vec2(0.02, -0.05), dlt = uv - c; float a = uSwirl * exp(-dot(dlt, dlt) * 5.); float ca = cos(a), sa = sin(a); uv = c + mat2(ca, sa, -sa, ca) * dlt; }
  { float col = floor(px.x / 3.); float drag = uMelt * pow(h21(vec2(col, 5.)), 2.5) * (0.4 + 0.6 * n3(vec3(px.x * 0.01, 0., 1.))); uv.y += drag * smoothstep(0.55, -0.5, uv.y) * 0.9; }
  vec2 r = shade(uv);
  if (uGhost > 0.){ vec2 g = shade(uv + uGhost * vec2(0.06, 0.018)); r = vec2(max(r.x, 0.55 * g.x), max(r.y, g.y)); }
  float lum = r.x * uK, alpha = r.y;
  // charcoal streaks (dots look only), scan lines, drop-outs
  lum *= mix(0.74 + 0.26 * sin((px.x * 0.8 + px.y * 0.6) * 1.15 + 5. * h21(vec2(floor(px.y / 2.), floor(px.x / 9.)))), 1., uSoft);
  if (mod(row, 3.) < 1. && uPixel <= 1.) lum *= 0.74;
  lum = mix(lum, lum * 0.25 + 0.07 * h21(px + uSeed), dropLine * uVhs);
  lum = clamp(lum, 0., 1.);
  // print it. Dots: half ordered, half random, three tones. Soft: a noisy camcorder picture, a few grey levels.
  float th = 0.5 * h21(px + uSeed * 7.31) + 0.5 * bayer(px);
  float dots = th < lum * lum * 1.15 ? 0.93 : (th < lum * 1.35 ? 0.34 : 0.);
  float cam = floor(clamp(pow(lum, 0.85) + (h21(px + uSeed * 3.7) - 0.5) * 0.16, 0., 1.) * 7.) / 7.;
  float v = mix(dots, cam, uSoft);
  // uStip: hand-stippled, like dots of ink: one round dot per cell, bigger where it is brighter, some missing
  if (uStip > 0.){
    vec2 cell = floor(px / uStip), f = fract(px / uStip) - 0.5;
    vec2 jit = (vec2(h21(cell + 3.1), h21(cell + 8.7)) - 0.5) * 0.5;
    float r0 = pow(clamp(lum, 0., 1.), 0.85) * 0.66 * (0.6 + 0.6 * h21(cell + 1.3));
    v = (1. - smoothstep(r0 - 0.08, r0 + 0.08, length(f - jit))) * step(0.02, lum) * (0.75 + 0.25 * h21(cell + 5.));
  }
  gl_FragColor = vec4(vec3(v), max(alpha, step(0.01, v)));
}`;

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export const CARD_VIEW = { w: 1.2, h: 0.92 };                  // the face card's size in metres (the print covers all of it)
const DEF = { k: 1, amb: 0.06, open: 0.6, smile: 0.6, pins: [1, 1], pinSize: 1, yaw: 0, pitch: 0, roll: 0, light: [-0.75, 0.75, 0.55], seed: 0, vhs: 1,
  crack: 1, soft: 0, melt: 0, ghost: 0, stretch: 0, swirl: 0, deform: 1, erase: 0, pinStretch: 1, pixel: 1, stip: 0 };

export function createFacePrint(renderer) {
  const U = {
    uRes: { value: new THREE.Vector2(1, 1) }, uSeed: { value: 0 }, uK: { value: 1 }, uAmb: { value: 0.1 }, uOpen: { value: 0.5 }, uSmile: { value: 0.3 },
    uPinSize: { value: 1 }, uVhs: { value: 1 }, uDist: { value: 1.6 }, uTan: { value: 0.2875 }, uVRoll: { value: 0 }, uTy: { value: 0 },
    uCrack: { value: 1 }, uSoft: { value: 0 }, uMelt: { value: 0 }, uGhost: { value: 0 }, uStretch: { value: 0 }, uSwirl: { value: 0 }, uDeform: { value: 1 }, uErase: { value: 0 }, uPinStretch: { value: 1 }, uPixel: { value: 1 }, uStip: { value: 0 },
    uPins: { value: new THREE.Vector2(1, 1) }, uShift: { value: new THREE.Vector2(0, 0) }, uRot: { value: new THREE.Vector3() }, uLight: { value: new THREE.Vector3(-0.75, 0.75, 0.55) },
  };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false });
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const opts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  const cardRT = new THREE.WebGLRenderTarget(880, 676, opts); cardRT.texture.colorSpace = THREE.NoColorSpace;
  const bigRT = new THREE.WebGLRenderTarget(540, 960, { ...opts, magFilter: THREE.NearestFilter }); bigRT.texture.colorSpace = THREE.NoColorSpace;
  // a second quad to put the big print on the screen, dots doubled (chunky, like a bad copy)
  const blitMat = new THREE.MeshBasicMaterial({ map: bigRT.texture, transparent: false, depthTest: false, depthWrite: false });
  const blit = new THREE.Scene(); blit.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blitMat));
  let lastKey = { card: '', big: '' };
  function draw(F0, view, rt, which) {
    const F = { ...DEF, ...F0 };
    const key = JSON.stringify([F, view]);
    if (key === lastKey[which]) return;
    lastKey[which] = key;
    U.uRes.value.set(rt.width, rt.height); U.uSeed.value = F.seed % 977; U.uK.value = F.k; U.uAmb.value = F.amb; U.uOpen.value = F.open; U.uSmile.value = F.smile;
    U.uPins.value.set(F.pins[0], F.pins[1]); U.uPinSize.value = F.pinSize; U.uVhs.value = F.vhs; U.uRot.value.set(F.yaw, F.pitch, F.roll); U.uLight.value.set(...F.light);
    U.uCrack.value = F.crack; U.uSoft.value = F.soft; U.uMelt.value = F.melt; U.uGhost.value = F.ghost; U.uStretch.value = F.stretch; U.uSwirl.value = F.swirl; U.uDeform.value = F.deform; U.uErase.value = F.erase; U.uPinStretch.value = F.pinStretch; U.uPixel.value = F.pixel; U.uStip.value = F.stip;
    U.uDist.value = view.dist; U.uTan.value = view.tan; U.uShift.value.set(view.cx ?? 0, view.cy ?? 0); U.uVRoll.value = view.roll ?? 0; U.uTy.value = view.ty ?? 0;
    const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha();
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
    renderer.setClearColor(cc, ca);
  }
  return {
    cardTexture: cardRT.texture,
    // the print for the face card: the head at its real size in the middle of the card
    toCard(F) { draw(F, { dist: 1.6, tan: CARD_VIEW.h / 2 / 1.6, ty: 0 }, cardRT, 'card'); },
    // the print filling the screen (close-ups): view = { dist, tan, cx, cy, roll, ty }
    toScreen(F, view = {}) {
      draw(F, { dist: 0.62, tan: 0.52, ty: -0.03, ...view }, bigRT, 'big');
      renderer.setRenderTarget(null); renderer.render(blit, cam);
    },
  };
}
