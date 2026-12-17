// Single source of truth for timing. Picture and sound both read this file.
// Two clocks: video time t (0..25 s) and real time tau. They run together, except while your eyes are
// shut: about 8 s of black screen stand for ONE real second (the counter shows the metres of that second).
export const FPS = 30;
export const DURATION = 25;

export const T_SHUT = 6.85;          // eyelids fully shut (the sneeze)
export const T_OPEN = 15.0;          // eyes snap open
export const BLIND = 1.0;            // real seconds with the eyes shut ("up to about a second")
export const C0 = 7.35, C1 = 14.2;   // the metre counter runs 0 -> 28 m between these video times
export const REAL_T = DURATION - (T_OPEN - T_SHUT) + BLIND;   // one loop in real seconds (17.85)

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const sm = (x) => x * x * (3 - 2 * x);

export function tauOf(t) {
  t = ((t % DURATION) + DURATION) % DURATION;
  if (t < T_SHUT) return t;
  if (t < T_OPEN) return T_SHUT + BLIND * seg(t, C0, C1);
  return T_SHUT + BLIND + (t - T_OPEN);
}
export const counterAt = (t) => seg(t, C0, C1);          // 0..1 of the blind second

// ---------- speeds (m/s) in real time; eased between keys ----------
const KMH = 1 / 3.6;
const keys = (K, x) => { let i = 0; while (i < K.length - 2 && K[i + 1][0] <= x) i++; const [a, va] = K[i], [b, vb] = K[i + 1]; return va + (vb - va) * sm(seg(x, a, b)); };
// you: 100 km/h, then you brake hard the moment your eyes open, then speed back up
export const V_ME = [[0, 100 * KMH], [7.85, 100 * KMH], [9.95, 45 * KMH], [10.6, 45 * KMH], [16.9, 100 * KMH], [REAL_T, 100 * KMH]];
// the truck: 95 km/h, brakes for traffic ahead (lights on at about 4.9 s, while you are going "ah... ah..."), then pulls away
export const V_TRUCK = [[0, 95 * KMH], [4.9, 95 * KMH], [7.5, 43 * KMH], [8.7, 43 * KMH], [12.8, 98.6 * KMH], [15.0, 98.6 * KMH], [16.4, 95 * KMH], [REAL_T, 95 * KMH]];
export const GAP0 = 56.5;            // metres from your front bumper to the truck's back at frame 0
export const BRAKE_LIGHTS = [4.85, 12.4]; // truck brake lights on (real time)

// integrate once: distance you have driven, and the gap to the truck (forced to close the loop exactly)
const STEP = 1 / 400, TAB = [];
{
  let s = 0, g = 0;
  for (let i = 0; i <= Math.ceil(REAL_T / STEP) + 1; i++) {
    const x = i * STEP; TAB.push([s, g]);
    s += keys(V_ME, x) * STEP; g += (keys(V_TRUCK, x) - keys(V_ME, x)) * STEP;
  }
}
const at = (x, k) => { const f = clamp(x, 0, REAL_T) / STEP, i = Math.floor(f), u = f - i; return TAB[i][k] + (TAB[i + 1][k] - TAB[i][k]) * u; };
export const LOOP_DIST = at(REAL_T, 0);                  // metres driven in one loop (about 422)
const GAP_ERR = at(REAL_T, 1);
export const distAt = (tau) => at(tau, 0);
export const gapAt = (tau) => GAP0 + at(tau, 1) - GAP_ERR * sm(seg(tau, 11.5, 17.5));
export const speedAt = (tau) => keys(V_ME, tau);         // m/s
export const truckSpeedAt = (tau) => keys(V_TRUCK, tau);
export const brakeAt = (tau) => clamp(-(keys(V_ME, tau + 0.01) - keys(V_ME, tau - 0.01)) / 0.02 / 9);   // 0..1 how hard you brake

// ---------- words ----------
// inner-thought subtitles (plain); size grows for the "ah..." build-up
export const SUBS = [
  { t: 1.95, end: 3.35, text: 'Hmm… my nose is tickling…' },
  { t: 3.5, end: 4.45, text: 'ah…', size: 54 },
  { t: 4.55, end: 5.6, text: 'ah… AH…', size: 64 },
  { t: 5.7, end: 6.6, text: 'AHHH…', size: 80 },
  { t: 9.3, end: 11.0, text: '(eyes still shut…)' },
  { t: 12.4, end: 14.6, text: 'Wait… where\'s the truck?!' },
  { t: 15.1, end: 16.0, text: 'WHOA—', size: 70 },
];
export const CHOO = { t: 6.62, end: 7.75 };                         // the big "AH-CHOO!" over the fade to black
export const FOLLOW = { t: 11.2, end: 13.7, text: 'FOLLOW FOR MORE' }; // 45-55% of the video, top-left
export const PAYOFF = { t: 16.2, end: 19.0 };                       // YOU JUST DROVE 28 METRES BLIND
export const LENGTHS = { t: 19.15, end: 24.75 };                    // THAT'S ABOUT 6 CAR LENGTHS
export const ASK = { t: 21.2, end: 24.75 };                         // DO YOU CLOSE YOUR EYES ... ?

// ---------- sound cues (video time) ----------
export const CUES = {
  sniff: [2.2, 2.9],
  ah: [3.55, 4.6, 5.75],            // breath in, bigger each time
  brakeLights: 4.85,
  choo: 6.62,
  heart: [8.0, 15.0],
  tick: C0,                          // the counter starts (a tick per metre)
  gasp: 15.02,
  squeal: [15.05, 17.3],
  thunk: 15.05,                      // the pedal hits / seatbelt locks
  payoff: 16.2,
  lengths: 19.15,
  ask: 21.2,
};
