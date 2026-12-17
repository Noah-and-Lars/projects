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
uniform float uNoNeck;
uniform float uCrack, uSoft, uMelt, uGhost, uStretch, uSwirl, uDeform, uErase, uPinStretch, uPixel, uStip, uLong, uEyes, uLid, uIris, uBleed, uRed, uSkin; uniform vec2 uGaze;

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

// A HUMAN head, on real proportions (eyes half way up, nose, nostrils, lips, cheekbones, chin, jaw corners,
// ears, neck, shoulders), built life-size and then scaled up (the creature is 2.8 m tall). What is wrong
// with it is subtle and added on top: the eyes are empty sockets with a pinprick far inside, the lower face
// is a little too long (uLong), the mouth is cut too wide and can hang open, and the whole thing is slightly
// lopsided (uDeform). Coordinates below are metres on a normal head: crown +0.13, eyes 0, chin -0.115.
const float SC = 1.9;
const vec3 EYE_C = vec3(0.0325, 0.0, 0.0655);                  // eyeball centre (mirrored), on the normal-size head
const float EYE_R = 0.0125;
vec3 warp(vec3 p){
  vec3 w = (vec3(n3(p * 5. + 1.7), n3(p * 5. + 5.3), n3(p * 5. + 9.1)) - 0.5) * 0.03 * uDeform;
  w.y += 0.012 * uDeform * smoothstep(-0.08, 0.08, p.x);          // its left side sits a little lower
  w.x += 0.012 * uDeform * sin(p.y * 7. + 0.6);
  return w;
}
vec3 eyeSculpt(float s){ return vec3(s * 0.0325, s < 0. ? -0.001 : 0.002, 0.064) * SC; }
vec3 eyeAt(float s){ vec3 e = eyeSculpt(s); return e - warp(e); }

// to the normal-size, un-warped head (the same steps head() takes)
vec3 toSculpt(vec3 p){ p += warp(p); p /= SC; float y0 = -0.03; if (p.y < y0) p.y = y0 + (p.y - y0) / (1. + uLong); return p; }
// stringy drips: strands stretched between the lips, and threads hanging from the lower lids, the lip, the chin
// and the jaw, each ending in a bead. Coordinates on the normal-size head.
float strings(vec3 p){
  float drop = uOpen * 0.032, d = 1e3;
  // a few uneven strands stretched across the open mouth (slanted, different thicknesses: not a row of bars)
  for (int i = 0; i < 4; i++){
    float fi = float(i), hs = h21(vec2(fi, 2.)), x = -0.016 + 0.0105 * fi + 0.006 * (hs - 0.5);
    float x2 = x + 0.009 * (h21(vec2(fi, 6.)) - 0.5), zz = 0.086 - 9. * x * x;
    d = min(d, sdCap(p, vec3(x, -0.0655, zz), vec3(x2, -0.0765 - drop * 0.9, zz - 0.002), 0.0004 + 0.0006 * hs));
  }
  for (int i = 0; i < 8; i++){
    float fi = float(i), hsh = h21(vec2(fi, 9.)), x = -0.036 + 0.0105 * fi + 0.003 * sin(fi * 5.1);
    float ax = abs(x), y = ax < 0.022 ? -0.122 - drop + 5. * x * x : -0.103 - drop * 0.7, z = ax < 0.022 ? 0.052 : 0.03;
    float L = 0.018 + 0.06 * hsh;
    vec3 a = vec3(x, y, z), b = vec3(x + 0.003 * sin(fi * 2.3), y - L, z - 0.004);
    d = min(d, sdCap(p, a, b, 0.00065));
    d = min(d, length(p - b) - 0.0017 - 0.0008 * hsh);
  }
  // from the lower lids
  for (int i = 0; i < 2; i++){
    float sd = i == 0 ? -1. : 1.;
    vec3 a = vec3(sd * 0.0345, -0.0105, 0.0805), b = vec3(sd * 0.036, -0.03 - (i == 0 ? 0.016 : 0.0), 0.079);
    d = min(d, sdCap(p, a, b, 0.0006)); d = min(d, length(p - b) - 0.0019);
  }
  return d;
}
// trails running down the skin from the eyes (and a little from the nose and the corners of the mouth): 0..1
float trails(vec3 p){
  float m = 0., drop = uOpen * 0.032;
  for (int i = 0; i < 2; i++){
    float sd = i == 0 ? -1. : 1.;
    for (int k = 0; k < 4; k++){
      float fk = float(k), hs = h21(vec2(fk + sd * 3., 4.));
      float x0 = sd * 0.0325 + (fk - 1.5) * 0.0058, len = 0.03 + 0.075 * hs;
      float xw = x0 + 0.0018 * sin(p.y * 140. + fk * 2.) + (p.y + 0.01) * sd * -0.06 * (hs - 0.4);
      float w = 0.0011 + 0.0012 * hs;
      float t = exp(-pow((p.x - xw) / w, 2.)) * smoothstep(-0.006, -0.011, p.y) * smoothstep(-0.011 - len, -0.011 - len * 0.7, p.y);
      // a thicker pool under the lid, thinning as it runs
      m = max(m, t * (0.6 + 0.4 * smoothstep(-0.05, -0.012, p.y)));
    }
    m = max(m, exp(-pow((p.y + 0.0105) / 0.0022, 2.)) * smoothstep(0.019, 0.012, abs(p.x - sd * 0.0325)));   // welling along the lower lid
    m = max(m, 0.7 * exp(-pow((p.x - sd * 0.007 - 0.001 * sin(p.y * 200.)) / 0.0012, 2.)) * smoothstep(-0.048, -0.052, p.y) * smoothstep(-0.066, -0.058, p.y));   // nose
    m = max(m, 0.8 * exp(-pow((p.x - sd * 0.024) / 0.0014, 2.)) * smoothstep(-0.07 - drop * 0.3, -0.074 - drop * 0.3, p.y) * smoothstep(-0.112 - drop, -0.095 - drop, p.y));   // mouth corners
  }
  return m * step(0.02, p.z);
}

float head(vec3 p){
  p += warp(p);
  p /= SC;
  // the lower face is too long: everything below the nose is stretched downwards
  float y0 = -0.03; if (p.y < y0) p.y = y0 + (p.y - y0) / (1. + uLong);
  vec3 q = vec3(abs(p.x), p.y, p.z);
  // skull, face, jaw, chin
  float d = sdEll(p - vec3(0., 0.035, -0.018), vec3(0.077, 0.096, 0.096));
  d = smin(d, sdEll(p - vec3(0., -0.035, 0.018), vec3(0.063, 0.085, 0.068)), 0.03);
  float drop = uOpen * 0.032;                                       // the jaw drops as the mouth opens
  d = smin(d, sdEll(p - vec3(0., -0.078 - drop * 0.6, 0.012), vec3(0.056, 0.042, 0.056)), 0.028);
  d = smin(d, length(p - vec3(0., -0.1 - drop, 0.05)) - 0.024, 0.03);                     // chin
  d = smin(d, length(q - vec3(0.05, -0.072 - drop * 0.4, -0.012)) - 0.02, 0.03);         // jaw corners
  // brow ridge, cheekbones, temples, the soft hollow under each cheekbone
  d = smin(d, sdCap(q, vec3(0.014, 0.021, 0.074), vec3(0.05, 0.019, 0.062), 0.0105), 0.016);
  d = smin(d, sdEll(q - vec3(0.053, -0.02, 0.048), vec3(0.018, 0.012, 0.02)), 0.025);
  d = smax(d, -(length(q - vec3(0.078, 0.03, 0.03)) - 0.022), 0.03);
  d = smax(d, -sdEll(q - vec3(0.052, -0.062, 0.056), vec3(0.016, 0.028, 0.02)), 0.03);
  // the eyes: human-shaped openings, but empty: deep dark sockets
  float er = 1. - 0.6 * uErase;
  if (uEyes > 0.5){
    // real eyes: a sunken orbit, an almond opening between the lids (uLid: how wide they are held open), an eyeball
    d = smax(d, -sdEll(q - vec3(0.0325, 0.001, 0.088), vec3(0.024, 0.017, 0.011)), 0.012);
    d = smax(d, -sdEll(q - EYE_C - vec3(0., 0., 0.012), vec3(0.0165, 0.0078 * uLid, 0.02) * er), 0.0035);
    d = min(d, length(q - EYE_C) - EYE_R);
  } else d = smax(d, -sdEll(q - vec3(0.0325, 0.0, 0.08), vec3(0.021, 0.015, 0.024) * er), 0.009);
  // a real nose: bridge, tip, wings, nostrils
  d = smin(d, sdCap(p, vec3(0., 0.006, 0.082), vec3(0., -0.032, 0.104), 0.0085), 0.014);
  d = smin(d, length(p - vec3(0., -0.037, 0.106)) - 0.0115, 0.008);
  d = smin(d, length(q - vec3(0.0135, -0.041, 0.094)) - 0.0085, 0.008);
  d = smax(d, -(length(q - vec3(0.0065, -0.0475, 0.1)) - 0.0042 * (1. - 0.7 * uErase)), 0.003);
  // lips, and the line between them; opening the mouth makes a dark gap (no teeth)
  d = smin(d, sdEll(p - vec3(0., -0.0635, 0.084), vec3(0.023, 0.0058, 0.011)), 0.008);
  d = smin(d, sdEll(p - vec3(0., -0.0765 - drop * 0.9, 0.082), vec3(0.02, 0.0068, 0.011)), 0.008);
  d = smax(d, -sdEll(p - vec3(0., -0.07 - drop * 0.45, 0.078), vec3(0.024 + 0.004 * uOpen, 0.0022 + drop * 0.5, 0.03)), 0.004);
  // the smile: the corners of the mouth cut too far out and up across the cheeks
  float s = uSmile;
  vec3 c0 = vec3(0.021, -0.07 - drop * 0.3, 0.086), c1 = vec3(0.036 + 0.008 * s, -0.066 + 0.008 * s, 0.076), c2 = vec3(0.046 + 0.014 * s, -0.058 + 0.03 * s, 0.062 - 0.008 * s);
  d = smax(d, -min(sdCap(q, c0, c1, 0.0026), sdCap(q, c1, c2, 0.0022 * step(0.05, s))), 0.0025);
  // ears, neck, shoulders
  d = smin(d, sdEll(q - vec3(0.078, -0.008, -0.012), vec3(0.007, 0.028, 0.016)), 0.006);
  float nk = sdCap(p, vec3(0., -0.1, -0.02), vec3(0., -0.3, -0.04), 0.047);
  nk = smin(nk, sdCap(q, vec3(0.012, -0.13, 0.02), vec3(0.03, -0.27, 0.004), 0.008), 0.014);   // tendons
  float sh = sdCap(p, vec3(-0.17, -0.33, -0.05), vec3(0.17, -0.33, -0.05), 0.055);
  sh = smin(sh, sdCap(q, vec3(0.01, -0.285, 0.006), vec3(0.15, -0.275, -0.02), 0.009), 0.014);  // collarbones
  if (uNoNeck < 0.5) d = smin(d, smin(nk, sh, 0.03), 0.02);
  else d = smax(d, -(p.y + 0.16), 0.03);                             // cut off under the jaw: the body's own neck carries it
  if (uBleed > 0. && p.y < -0.004 && p.z > 0.) d = smin(d, strings(p), 0.0022);
  return d * SC * (uBleed > 0. ? 0.6 : 0.75);
}
// fine relief for the lighting only: brow wrinkles, pits like old paint
float relief(vec3 p){
  float fore = smoothstep(0.07, 0.09, p.y) * smoothstep(0.18, 0.13, p.y) * smoothstep(0.35, 0.6, n3(p * vec3(14., 5., 14.)) + 0.25);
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
vec3 shade(vec2 uv){
  float bleed = 0.;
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
    if (uEyes < 0.5) for (int e = 0; e < 2; e++){ float s = e == 0 ? -1. : 1.; vec3 ep = eyeAt(s); vec3 to = ep - p; float dd = dot(to, to); lum += (e == 0 ? uPins.x : uPins.y) * 0.00006 / (dd + 0.00012) * max(dot(n, normalize(to)), 0.) * step(dd, 0.0022); }
    // the sockets stay black: no light reaches in (only when the eyes are pinpricks)
    if (uEyes < 0.5) for (int e = 0; e < 2; e++){ float s = e == 0 ? -1. : 1.; vec3 ec = eyeAt(s); float rs = 1. - 0.5 * uErase; lum *= smoothstep(0.022 * rs, 0.05 * rs, length((p - ec) * vec3(1., 1.25, 1.))); }
    // cracks and blotches (uCrack 0 = smooth, waxy skin)
    float ck = cracks(p.xy * 24. + 3.) * smoothstep(-0.34, -0.2, p.y);
    lum *= mix(1., mix(0.25, 1., smoothstep(0.0, 0.035, ck)), uCrack);
    lum *= mix(1., 0.8 + 0.4 * n3(p * 22.), 0.3 + 0.7 * uCrack);
    lum *= smoothstep(-0.62, -0.3, p.y);
    lum *= uSkin;                                                  // uSkin < 1: the face sinks into the dark, the eyes stay lit
    if (uEyes > 0.5){
      // is this point on an eyeball? (worked out on the normal-size, un-warped head)
      vec3 ps = (p + warp(p)) / SC; vec3 qs = vec3(abs(ps.x), ps.y, ps.z);
      float de = abs(length(qs - EYE_C) - EYE_R);
      if (de < 0.0012){
        float side = ps.x < 0. ? -1. : 1.;
        vec3 c = vec3(side * EYE_C.x, EYE_C.y, EYE_C.z), nrm = normalize(ps - c);
        // it stares at the lens (uGaze nudges it; one eye drifts a little on its own)
        vec3 gz = normalize(lo / SC - c + vec3(uGaze.x + (side > 0. ? 0.035 : 0.), uGaze.y + (side > 0. ? -0.012 : 0.), 0.) * 0.6);
        float ca = dot(nrm, gz), ang = acos(clamp(ca, -1., 1.));
        float ir = 0.44 * uIris, pu = 0.17 * uIris;
        vec3 t1 = normalize(cross(gz, vec3(0., 1., 0.))), t2 = cross(gz, t1);
        float az = atan(dot(nrm, t2), dot(nrm, t1));
        float alb = 0.82 - 0.25 * smoothstep(0.5, 1.1, ang);                                // the white, greyer to the corners
        alb = mix(alb, 0.3 + 0.1 * sin(az * 17.) + 0.08 * sin(az * 41. + 2.), smoothstep(ir, ir - 0.03, ang));   // iris, streaked
        alb *= mix(0.45, 1., smoothstep(0.03, 0.0, abs(ang - ir)) * -1. + 1.);              // a dark ring round the iris
        alb = mix(alb, 0.0, smoothstep(pu, pu - 0.025, ang));                               // pupil
        float lit = dif * sh * 1.2 + uAmb * 2. + 0.3;
        vec3 nw = normalAt(p);
        float spec = pow(max(dot(reflect(-lgt, nw), -ld), 0.), 90.) * 2.2;                  // the wet glint
        // a small fixed glint up and to the light side of each pupil, so the eye looks wet and alive
        vec3 gl = normalize(gz + t1 * -0.2 + vec3(0., 0.22, 0.)); spec += smoothstep(0.9965, 0.9985, dot(nrm, gl)) * 1.4;
        lum = alb * lit * (0.55 + 0.45 * ao) + spec;
      }
    }
    if (uBleed > 0.){
      vec3 pb = toSculpt(p);
      float st = smoothstep(0.0016, 0.0004, strings(pb)), tr = trails(pb) * uBleed;
      // on the eyeball itself nothing runs; on skin the trail is a dark wet streak, the strings glisten
      bleed = max(st, tr);
      lum = mix(lum, lum * 0.38 + 0.05, tr);
      lum += st * 0.25;
    }
    alpha = 1.;
  } else alpha = smoothstep(0.16, 0.03, minD);
  // the pinpricks of light deep in the sockets (hidden when bone is in the way); uPinStretch drags them into streaks
  if (uEyes < 0.5) for (int e = 0; e < 2; e++){
    float s = e == 0 ? -1. : 1.; vec3 ep = eyeAt(s); float te = dot(ep - lo, ld);
    if (!hit || te < t + 0.004){ vec3 dv = lo + ld * te - ep; dv = transpose(R) * dv; if (dv.y > 0.) dv.y /= uPinStretch; float d = length(dv) / max(uPinSize, 0.01); float pin = (e == 0 ? uPins.x : uPins.y);
      lum += pin * (1.6 * exp(-d * d / 0.0000085) + 0.4 * exp(-d * d / 0.00009) + 0.16 * exp(-((d - 0.0085) / 0.0014) * ((d - 0.0085) / 0.0014))); alpha = max(alpha, pin * exp(-d * d / 0.0002)); }
  }
  return vec3(lum, alpha, bleed);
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
  vec3 r = shade(uv);
  if (uGhost > 0.){ vec3 g = shade(uv + uGhost * vec2(0.06, 0.018)); r = vec3(max(r.x, 0.55 * g.x), max(r.y, g.y), max(r.z, g.z)); }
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
  // uRed: the trails and strings print in dark red instead of grey (0 = pure black and white)
  vec3 colr = mix(vec3(v), vec3(min(1., v * 0.95 + 0.2 * r.z), v * 0.05, v * 0.045), clamp(r.z * 1.3, 0., 1.) * uRed);
  gl_FragColor = vec4(colr, max(alpha, step(0.01, v)));
}`;

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export const CARD_VIEW = { w: 1.2, h: 0.92 };                  // the face card's size in metres (the print covers all of it)
// The defaults ARE the approved face ("A", 17 Dec): a human head, real eyes held too wide, black-and-white photocopy
// dots, trails from the eyes and stringy drips (printed grey, never red: red: 0), hard light from the upper left.
const DEF = { k: 1, amb: 0.05, open: 0.6, smile: 0.7, pins: [1, 1], pinSize: 1, yaw: 0, pitch: 0, roll: 0, light: [-0.5, 0.55, 0.75], seed: 0, vhs: 1, skin: 1,
  crack: 0, soft: 0, melt: 0, ghost: 0, stretch: 0, swirl: 0, deform: 0.35, erase: 0, pinStretch: 1, pixel: 1, stip: 0, long: 0.3, eyes: 1, lid: 1.25, iris: 0.8, gaze: [0, 0], bleed: 1, red: 0 };

export function createFacePrint(renderer) {
  const U = {
    uRes: { value: new THREE.Vector2(1, 1) }, uSeed: { value: 0 }, uK: { value: 1 }, uAmb: { value: 0.1 }, uOpen: { value: 0.5 }, uSmile: { value: 0.3 },
    uPinSize: { value: 1 }, uVhs: { value: 1 }, uDist: { value: 1.6 }, uTan: { value: 0.2875 }, uVRoll: { value: 0 }, uTy: { value: 0 },
    uNoNeck: { value: 0 }, uCrack: { value: 1 }, uSoft: { value: 0 }, uMelt: { value: 0 }, uGhost: { value: 0 }, uStretch: { value: 0 }, uSwirl: { value: 0 }, uDeform: { value: 1 }, uErase: { value: 0 }, uPinStretch: { value: 1 }, uPixel: { value: 1 }, uStip: { value: 0 }, uLong: { value: 0.3 }, uEyes: { value: 1 }, uLid: { value: 1.25 }, uIris: { value: 0.8 }, uGaze: { value: new THREE.Vector2(0, 0) }, uBleed: { value: 0 }, uRed: { value: 0 }, uSkin: { value: 1 },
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
    U.uNoNeck.value = F.noNeck ?? 0; U.uCrack.value = F.crack; U.uSoft.value = F.soft; U.uMelt.value = F.melt; U.uGhost.value = F.ghost; U.uStretch.value = F.stretch; U.uSwirl.value = F.swirl; U.uDeform.value = F.deform; U.uErase.value = F.erase; U.uPinStretch.value = F.pinStretch; U.uPixel.value = F.pixel; U.uStip.value = F.stip; U.uLong.value = F.long; U.uEyes.value = F.eyes; U.uLid.value = F.lid; U.uIris.value = F.iris; U.uGaze.value.set(F.gaze[0], F.gaze[1]); U.uBleed.value = F.bleed; U.uRed.value = F.red; U.uSkin.value = F.skin;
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
