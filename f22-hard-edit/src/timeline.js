// Single source of truth for the whole video: tempo, shot times, every word on screen,
// hit times and sound cues. Picture (shots.js, fx.js, hud.js) and sound (tools/music.js)
// all read from here, so every cut and hit lands on a beat.
//
// 150 BPM at 30 fps: one beat = 0.4 s = exactly 12 frames, one bar = 1.6 s, 16 bars = 25.6 s.
export const FPS = 30;
// The tempo can be changed without touching anything else, to fit another song:
//   BPM=178 npm run all      (every cut, hit and sound effect moves with it; 64 beats in all)
const askedBpm = (typeof process !== 'undefined' && process.env && process.env.BPM) || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('bpm'));
export const BPM = Number(askedBpm) || 150;
export const BEAT = 60 / BPM;
// LAYOUT=worry moves a few moments onto the accents of one particular song (LONOWN, "worry (ultra slowed)",
// started at 0:00 and used with BPM=139.08). Everything is still written in the usual beat numbers below;
// this table says where each of those beats ends up. Two short shots (the wide cockpit view and the wing
// flaps) are squeezed to nothing to make room.
//   afterburner: beat 20 -> 22 (the song's big accent at 9.5 s)      bay doors: beat 36 -> 37 (accent at 16.0 s)
const askedLayout = (typeof process !== 'undefined' && process.env && process.env.LAYOUT) || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('layout')) || '';
export const LAYOUT = askedLayout;
const MOVES = {
  worry: [[0, 0], [16, 16], [18, 19], [20, 22], [24, 26], [25, 26], [28, 29], [31, 32], [32, 32], [34, 34], [36, 37], [38, 38], [64, 64]],
  // worry2: built round the song's own shape when it is started at 0:00. The song runs for 31 beats, falls
  // silent for the last two of them, then its bass slams in. So: the super slow motion sits in that silence,
  // the missile's IGNITION lands on the slam (video beat 62), and each new part starts on one of the song's
  // bar lines (video beats 6, 14, 22, 30, 38, 46, 54). Most shots get twice as long to fill the time;
  // the pull-up shot is dropped. 90 video beats in all. Works for both the slowed and the ultra slowed
  // version, because they are the same song at two speeds: BPM=175.9 (slowed) or BPM=139.07 (ultra slowed).
  worry2: [[0, 0], [4, 4], [6, 4], [8, 6], [16, 22], [18, 26], [20, 30], [24, 38], [25, 40], [26, 42], [28, 46], [32, 54], [34, 56], [42, 64], [44, 68], [56, 80], [58, 82], [60, 86], [64, 90]],
}[LAYOUT];
const moved = (n) => { if (!MOVES) return n; for (let i = 1; i < MOVES.length; i++) { const [a0, b0] = MOVES[i - 1], [a1, b1] = MOVES[i]; if (n <= a1) return a1 === a0 ? b1 : b0 + ((n - a0) / (a1 - a0)) * (b1 - b0); } return n; };
/** a plain beat count -> seconds, on the nearest frame */
export const RB = (n) => Math.round(n * BEAT * 30) / 30;
/** beat number of the running order -> seconds (after any moves), on the nearest frame so a cut is never late */
export const B = (n) => RB(moved(n));
/** added to output file names when the tempo is not the usual one, e.g. "-139.08bpm" */
export const TAG = (BPM === 150 ? '' : `-${BPM}bpm`) + (LAYOUT ? `-${LAYOUT}` : '');
export const BAR = BEAT * 4;
export const BARS = 16;
/** how many beats the finished video has (64 unless a layout stretches it) */
export const TOTAL = moved(64);
export const DURATION = RB(TOTAL);      // 25.6 s. The video loops.
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

// ---- The numbers the video uses (rounded, approximate; sources are in the README) ----
export const FACTS_USED = { thrustLb: '35,000', ejectG: '40', missileMach: '4' };

// ---- The running order. b0 / b1 are beat numbers (64 beats in all). ----
// speed: 1 = real speed, lower = slow motion (drives the speed tag, the clouds and the sound).
// sec: which section it belongs to (0 hook, 1 engines, 2 controls, 3 launch, 4 missile, 5 hit).
export const SHOTS = [
  // hook: the jet screams past, the title slams in
  { id: 'pass', b0: 0, b1: 2, sec: 0 },
  { id: 'top', b0: 2, b1: 4, sec: 0 },
  { id: 'pull', b0: 4, b1: 6, sec: 0 },
  { id: 'dive-in', b0: 6, b1: 8, sec: 0 },
  // engines: air in, squeeze, burn, blast; the afterburner lights; the nozzles steer
  { id: 'fan', b0: 8, b1: 10, sec: 1 },
  { id: 'compressor', b0: 10, b1: 12, sec: 1 },
  { id: 'burner', b0: 12, b1: 14, sec: 1 },
  { id: 'blast', b0: 14, b1: 16, sec: 1 },
  { id: 'engine-whole', b0: 16, b1: 18, sec: 1, slowFrom: 17 },
  { id: 'spray', b0: 18, b1: 20, sec: 1, speed: 0.06 },
  { id: 'light', b0: 20, b1: 21, sec: 1, speed: 0.06 },
  { id: 'climb', b0: 21, b1: 22, sec: 1 },
  { id: 'vector', b0: 22, b1: 24, sec: 1 },
  // controls: the pilot moves the stick, computers move the surfaces
  { id: 'cockpit', b0: 24, b1: 25, sec: 2 },
  { id: 'stick', b0: 25, b1: 26, sec: 2 },
  { id: 'eyes', b0: 26, b1: 28, sec: 2 },
  { id: 'wires', b0: 28, b1: 29, sec: 2 },
  { id: 'tail', b0: 29, b1: 30, sec: 2 },
  { id: 'rudders', b0: 30, b1: 31, sec: 2 },
  { id: 'flaps', b0: 31, b1: 32, sec: 2 },
  { id: 'roll', b0: 32, b1: 34, sec: 2 },
  // launch, in super slow motion: doors snap open, the missile is pushed out, its motor lights
  { id: 'belly', b0: 34, b1: 36, sec: 3, slowFrom: 34 },
  { id: 'doors', b0: 36, b1: 38, sec: 3, speed: 0.05 },
  { id: 'eject', b0: 38, b1: 40, sec: 3, speed: 0.05 },
  { id: 'ignite', b0: 40, b1: 42, sec: 4, fastFrom: 40 },
  // the missile: the camera rides it
  { id: 'xray', b0: 42, b1: 44, sec: 4, speed: 0 },
  { id: 'seeker', b0: 44, b1: 46, sec: 4 },
  { id: 'search', b0: 46, b1: 48, sec: 4 },
  { id: 'fins', b0: 48, b1: 50, sec: 4 },
  { id: 'turn', b0: 50, b1: 52, sec: 4 },
  { id: 'motor', b0: 52, b1: 54, sec: 4 },
  { id: 'ride', b0: 54, b1: 56, sec: 4 },
  // the target drone, the hit, and back to the jet
  { id: 'drone', b0: 56, b1: 58, sec: 5 },
  { id: 'closing', b0: 58, b1: 60, sec: 5, slowFrom: 58 },
  { id: 'hit', b0: 60, b1: 62, sec: 5, speed: 0.08 },
  { id: 'return', b0: 62, b1: 64, sec: 0 },
].map((s) => ({ ...s, t0: B(s.b0), t1: B(s.b1) }));

export function shotAt(t) {
  t = ((t % DURATION) + DURATION) % DURATION;
  for (const s of SHOTS) if (t >= s.t0 - 1e-6 && t < s.t1 - 1e-6) return s;
  return SHOTS[SHOTS.length - 1];
}
const clamp01 = (u) => Math.min(1, Math.max(0, u));
const smooth = (u) => { u = clamp01(u); return u * u * (3 - 2 * u); };
/** 1 = real speed .. 0 = frozen. */
export function speedAt(t) {
  const s = shotAt(t);
  if (s.slowFrom !== undefined) { const a = B(s.slowFrom); return t < a ? 1 : 1 - 0.94 * smooth((t - a) / (s.t1 - a)); }
  if (s.fastFrom !== undefined) return 0.06 + 0.94 * smooth((t - s.t0) / 0.25);
  return s.speed ?? 1;
}
export function speedTag(t) {
  const s = shotAt(t);
  if (s.slowFrom !== undefined && t >= B(s.slowFrom)) return { text: 'SLOWING...', mode: 'slowing' };
  if (s.id === 'xray') return { text: 'FREEZE FRAME', mode: 'slow' };
  if (s.fastFrom !== undefined && t < s.t0 + 0.25) return { text: 'SPEEDING UP', mode: 'slowing' };
  if ((s.speed ?? 1) < 0.5) return { text: 'SUPER SLO-MO', mode: 'slow' };
  return { text: 'REAL SPEED', mode: 'real' };
}

// ---- Title (over the hook, and it is what the loop comes back to) ----
export const TITLE = { t0: 0, out: B(6), lines: [{ text: 'F-22', kind: 'huge', t: 0 }, { text: 'RAPTOR', kind: 'plate', t: B(1) }, { text: 'JET + MISSILE, EXPLAINED', kind: 'sub', t: B(2) }] };

// ---- Section tracker along the top ----
export const SECTIONS = [{ name: 'ENGINES', t: B(8) }, { name: 'CONTROLS', t: B(24) }, { name: 'LAUNCH', t: B(34) }, { name: 'MISSILE', t: B(40) }];

// ---- Huge words that slam in. One per moment. at = left edge x and top y (1080x1920). ----
// style: fill colour. size: 'big' fits the width, 'mid' is smaller.
export const STAMPS = [
  { b: 8, len: 1.2, text: 'AIR IN', style: 'cyan', at: [150, 1180] },
  { b: 10, len: 1.2, text: 'SQUEEZE', style: 'white', at: [100, 1180] },
  { b: 12, len: 1.2, text: 'BURN', style: 'orange', at: [240, 1180] },
  { b: 14, len: 1.2, text: 'BLAST', style: 'yellow', at: [170, 1180] },
  { b: 20, len: 2, text: 'AFTERBURNER', style: 'orange', at: [60, 330] },
  { b: 22, len: 2, text: 'STEER', style: 'cyan', at: [190, 1220] },
  { b: 27, len: 1, text: 'FLY-BY-WIRE', style: 'cyan', at: [60, 420] },
  { b: 32, len: 2, text: 'ROLL', style: 'white', at: [250, 1230] },
  { b: 36, len: 2, text: 'DOORS OPEN', style: 'white', at: [70, 1240] },
  { b: 38, len: 2, text: 'PUSHED OUT', style: 'yellow', at: [70, 330] },
  { b: 40, len: 1, text: 'IGNITION', style: 'orange', at: [110, 1220] },
  { b: 44, len: 2, text: 'SEEKER', style: 'cyan', at: [150, 1240] },
  { b: 48, len: 2, text: 'FINS', style: 'white', at: [260, 1240] },
  { b: 52, len: 2, text: 'ROCKET MOTOR', style: 'white', at: [60, 330], size: 'mid' },
  { b: 54, len: 2, text: 'MACH 4', style: 'yellow', at: [150, 1230] },
  { b: 59, len: 1, text: 'LOCKED', style: 'cyan', at: [150, 330] },
  { b: 60, len: 1.5, text: 'HIT', style: 'white', at: [330, 1230] },
].map((s) => ({ ...s, t: B(s.b), dur: B(s.b + s.len) - B(s.b) })).filter((s) => s.dur > 0.05);

// ---- Banners: a slanted strip under the top bar that names what we are looking at ----
export const BANNERS = [
  { b0: 16, b1: 20, text: 'TWIN ENGINES' },
  { b0: 24, b1: 26, text: 'THE CONTROLS' },
  { b0: 34, b1: 36, text: 'WEAPON BAY' },
  { b0: 41, b1: 44, text: 'AIM-120 AMRAAM' },
  { b0: 56, b1: 59, text: 'TARGET DRONE' },
].map((s) => ({ ...s, t0: B(s.b0), t1: B(s.b1) }));

// ---- Labels with a leader line to a thing in the picture. anchor names come from shots.js ----
export const LABELS = [
  { b0: 8.4, b1: 9.2, text: 'FAN', anchor: 'fan', at: [640, 760], tab: 'cyan' },
  { b0: 10.4, b1: 11.2, text: 'COMPRESSOR', anchor: 'comp', at: [540, 690], tab: 'white' },
  { b0: 12.4, b1: 13.2, text: 'FUEL + FLAME', anchor: 'burner', at: [500, 620], tab: 'orange' },
  { b0: 14.4, b1: 15.2, text: 'TURBINES', anchor: 'turbine', at: [80, 560], tab: 'yellow' },
  { b0: 18, b1: 20, text: 'FUEL SPRAY', anchor: 'spray', at: [100, 620], tab: 'cyan' },
  { b0: 22.5, b1: 24, text: 'NOZZLES TILT', anchor: 'nozzle', at: [80, 560], tab: 'cyan' },
  { b0: 25, b1: 26, text: 'SIDE-STICK', anchor: 'stick', at: [120, 560], tab: 'yellow' },
  { b0: 26, b1: 27, text: 'HEAD-UP DISPLAY', anchor: 'hud', at: [230, 1000], tab: 'green' },
  { b0: 28, b1: 29, text: 'AILERONS', anchor: 'aileron', at: [120, 1240], tab: 'cyan' },
  { b0: 29, b1: 30, text: 'TAIL PLANES', anchor: 'stab', at: [120, 1240], tab: 'cyan' },
  { b0: 30, b1: 31, text: 'RUDDERS', anchor: 'rudder', at: [120, 1240], tab: 'cyan' },
  { b0: 31, b1: 32, text: 'WING FLAPS', anchor: 'lef', at: [120, 1240], tab: 'cyan' },
  { b0: 37, b1: 38, text: '6 MISSILES INSIDE', anchor: 'bay', at: [170, 330], tab: 'white', free: true },
  { b0: 38.5, b1: 40, text: 'LAUNCHER ARM', anchor: 'arm', at: [500, 1130], tab: 'yellow' },
  { b0: 42.2, b1: 44, text: 'SEEKER', anchor: 'mSeeker', at: [600, 330], tab: 'cyan' },
  { b0: 42.5, b1: 44, text: 'GUIDANCE', anchor: 'mGuide', at: [220, 520], tab: 'green' },
  { b0: 42.8, b1: 44, text: 'WARHEAD', anchor: 'mWarhead', at: [712, 800], tab: 'white' },
  { b0: 43.1, b1: 44, text: 'ROCKET MOTOR', anchor: 'mMotor', at: [500, 1250], tab: 'orange' },
  { b0: 43.4, b1: 44, text: 'FINS', anchor: 'mFins', at: [250, 1450], tab: 'yellow' },
  { b0: 44.5, b1: 46, text: 'RADAR DISH', anchor: 'dish', at: [120, 560], tab: 'cyan' },
  { b0: 48.5, b1: 50, text: 'THEY TWIST', anchor: 'fin', at: [120, 560], tab: 'yellow' },
  { b0: 52.5, b1: 54, text: 'SOLID FUEL BURNS', anchor: 'grain', at: [60, 1240], tab: 'orange' },
].map((s) => ({ ...s, t0: B(s.b0), t1: B(s.b1) }));

// ---- Fact chips: one short line (at most one number per section) ----
export const CHIPS = [
  { b0: 21, b1: 22, lines: ['35,000 LB OF PUSH', 'FROM EACH ENGINE'], y: 1230 },
  { b0: 27, b1: 28, lines: ['STICK > COMPUTERS > WINGS'], y: 1010 },
  { b0: 31, b1: 32, lines: ['COMPUTERS MOVE THEM'], y: 420 },
  { b0: 39, b1: 40, lines: ['A 40 G SHOVE.', 'NO ROCKET YET.'], y: 1270 },
  { b0: 46.5, b1: 48, lines: ['ITS OWN RADAR', 'FINDS THE TARGET'], y: 1230 },
  { b0: 50.5, b1: 52, lines: ['IT CHASES THE TURN'], y: 1260 },
  { b0: 56.5, b1: 58, lines: ['NO PILOT ON BOARD.', 'A TEST RANGE.'], y: 1230 },
].map((s) => ({ ...s, t0: B(s.b0), t1: B(s.b1) }));

// ---- Hits. Every beat gets a punch (zoom + shake); these are the special ones. ----
// kind 'big' = an impact frame (one frame blown out to black and white), colour split, heavy shake.
// There is never more than one impact frame in any 0.8 s, well inside the photosensitivity limit.
export const BIG = [0, 20, 36, 40, 60].map(B);
/** [time, strength 0..1]: zoom punch and shake. Built from the beats; half-beats in the busiest bars. */
export const HITS = (() => {
  const list = [];
  // slow motion holds its breath: [from, to) in running-order beats
  const QUIET = [[17, 20], [35, 36], [39, 40], [59, 60], [42, 44]].map(([x, y]) => [B(x), B(y)]);
  for (let b = 0; b < TOTAL; b++) {
    const t = RB(b);
    const big = BIG.some((x) => Math.abs(x - t) < 0.01);
    const quiet = QUIET.some(([x, y]) => t >= x - 0.01 && t < y - 0.01);
    list.push([t, big ? 1 : quiet ? 0.18 : b % 2 === 0 ? 0.7 : 0.45]);
  }
  for (const b of [8.5, 10.5, 12.5, 14.5, 22.5, 23.5, 28.5, 29.5, 30.5, 31.5, 32.5, 33.5, 44.5, 46.5, 48.5, 50.5, 52.5, 53.5, 54.5, 55.5, 56.5]) { const t = B(b); if (!list.some((h) => Math.abs(h[0] - t) < 0.05)) list.push([t, 0.32]); }
  return list.sort((a, b) => a[0] - b[0]);
})();
/** Colour-split glitch bursts: [time, length]. */
export const GLITCH = [[0, 0.14], [B(6), 0.1], [B(8), 0.08], [B(16), 0.08], [B(20), 0.16], [B(24), 0.1], [B(27), 0.14], [B(34), 0.1], [B(36), 0.14], [B(40), 0.18], [B(42), 0.12], [B(46), 0.08], [B(56), 0.1], [B(59), 0.1], [B(60), 0.2], [B(62), 0.1]];
/** Freeze frames: the picture holds still and gets a white border. */
export const FREEZES = [[B(42), B(44)]];
/** Speed lines round the edge of the frame: [t0, t1, strength] */
export const STREAKS = [[0, B(2), 1], [B(6), B(8), 1], [B(21), B(22), 0.8], [B(32), B(34), 0.7], [B(40), B(42), 1], [B(54), B(56), 1], [B(62), B(64), 0.8]];

// ---- Sound cues for tools/music.js ----
export const CUES = {
  pass: 0, sonicBoom: 0.06,
  punchIn: B(6),
  afterburner: B(20), crackle: [B(20), B(24)],
  muffle: [[B(17), B(20)], [B(34), B(40)], [B(58), B(60)]],      // slow motion: the music goes dull until the next hit
  doors: B(36), eject: B(38), ignite: B(40),
  freeze: B(42), radar: [B(44), B(48)], lock: B(59),
  rocket: [B(40), B(60)], impact: B(60), back: B(62),
  stamps: STAMPS.map((s) => s.t), labels: LABELS.map((l) => l.t0),
};
