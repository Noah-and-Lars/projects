// Single source of truth for the whole video: timing, text and cues.
// Picture (scene.js, hud.js) and sound (tools/music.js) both read from here.
//
// 120 BPM, 30 fps  ->  one beat = 0.5 s = exactly 15 frames, one bar = 2 s.
import { ROLES, GROUPS } from './roles.js';

export const FPS = 30;
export const BPM = 120;
export const BEAT = 60 / BPM;      // 0.5 s
export const BAR = BEAT * 4;       // 2 s
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

// ---- The running order -------------------------------------------------------------
// Each group: a short "intro" (the whole group standing together), then one hero shot per role.
// Change a number here and everything after it moves along. Keep lengths to whole beats (0.5 s).
const HERO = 3.5, FAST = 3;           // seconds per hero shot (the task-force roster runs faster)
const ORDER = [
  { kind: 'title', len: 6 },                                             // tower, alarm, title
  { kind: 'intro', group: 'command', len: 2, line: 'THE TOP OF THE CHAIN' },
  { kind: 'hero', id: 'o5', len: 4 }, { kind: 'hero', id: 'ethics', len: HERO }, { kind: 'hero', id: 'director', len: HERO },
  { kind: 'levels', len: 5 },                                            // clearance levels 0-5
  { kind: 'classes', len: 5 },                                           // personnel classes A-E
  { kind: 'intro', group: 'science', len: 2, line: 'ANSWER TO THE SITE DIRECTOR' },
  { kind: 'hero', id: 'researcher', len: HERO }, { kind: 'hero', id: 'containment', len: HERO },
  { kind: 'intro', group: 'security', len: 1.5, line: 'ALWAYS ON SITE' },
  { kind: 'hero', id: 'guard', len: HERO }, { kind: 'hero', id: 'tro', len: HERO }, { kind: 'hero', id: 'secdir', len: HERO },
  { kind: 'intro', group: 'mtf', len: 2, line: 'SENT WHEREVER THEY ARE NEEDED' },
  ...['e11', 'nu7', 'a1', 'o1', 'b7', 'eta10', 'mu4', 'tau5'].map((id) => ({ kind: 'hero', id, len: FAST })),
  { kind: 'intro', group: 'field', len: 1.5, line: 'OUT IN THE PUBLIC WORLD' },
  { kind: 'hero', id: 'agent', len: HERO }, { kind: 'hero', id: 'disinfo', len: HERO }, { kind: 'hero', id: 'amnestic', len: HERO },
  { kind: 'intro', group: 'internal', len: 2, line: 'THEY WATCH THE WATCHERS' },
  { kind: 'hero', id: 'isd', len: HERO }, { kind: 'hero', id: 'ia', len: HERO },
  { kind: 'intro', group: 'crisis', len: 2, line: 'CALLED WHEN IT ALL GOES WRONG' },
  { kind: 'hero', id: 'engineer', len: HERO }, { kind: 'hero', id: 'medic', len: HERO }, { kind: 'hero', id: 'cleanup', len: HERO }, { kind: 'hero', id: 'warhead', len: HERO },
  { kind: 'hero', id: 'classd', len: 5 },
  { kind: 'recap', len: 8 },                                             // the whole tower, top to bottom
  { kind: 'outro', len: 6 },                                             // credit card, back to the first frame
];
export const SHOTS = [];
{ let t = 0, n = 0; for (const o of ORDER) { SHOTS.push({ ...o, t0: t, t1: t + o.len, n: o.kind === 'hero' ? n++ : 0 }); t += o.len; } }
export const DURATION = SHOTS[SHOTS.length - 1].t1;
export const shotAt = (t) => SHOTS.find((s) => t >= s.t0 && t < s.t1) ?? SHOTS[SHOTS.length - 1];
const first = (kind) => SHOTS.find((s) => s.kind === kind);
export const T = { title: 0, whip: 4.0, levels: first('levels').t0, classes: first('classes').t0, recap: first('recap').t0, pull: first('recap').t0 + 5, outro: first('outro').t0, end: DURATION };

// ---- The chain-of-command tracker along the bottom: one box per group, lit when reached ----
export const CHAIN = GROUPS.map((g) => {
  const s = SHOTS.find((x) => (x.kind === 'intro' && x.group === g.id) || (x.kind === 'hero' && ROLES.find((r) => r.id === x.id).group === g.id));
  return { id: g.id, t: s.t0, short: { command: 'CMD', science: 'STAFF', security: 'SEC', mtf: 'MTF', field: 'FIELD', internal: 'INT', crisis: 'CRISIS', classd: 'D' }[g.id] };
});

// ---- Title (hook) ------------------------------------------------------------------
export const TITLE = {
  lines: [
    { t: 0.5, text: 'WHO GIVES', kind: 'plain' },
    { t: 1.0, text: 'THE ORDERS?', kind: 'plain' },
    { t: 2.0, text: 'THE SCP', kind: 'plate' },
    { t: 2.5, text: 'FOUNDATION', kind: 'plate' },
    { t: 3.0, text: 'EVERY ROLE. TOP TO BOTTOM.', kind: 'sub' },
  ],
  out: 4.0,
};

// ---- Clearance levels (names as in the SCP Wiki's guide) -------------------------------
export const LEVELS = {
  t0: T.levels, t1: T.classes, title: 'SECURITY CLEARANCE', note: ['CLEARANCE IS NOT RANK.', 'IT IS WHAT YOU NEED TO KNOW.'],
  rows: [
    { n: 5, name: 'THAUMIEL', who: 'O5 COUNCIL', color: '#f5c542' },
    { n: 4, name: 'TOP SECRET', who: 'SITE + SECURITY DIRECTORS', color: '#ff3b30' },
    { n: 3, name: 'SECRET', who: 'SENIOR STAFF, TASK FORCES', color: '#ff8a1a' },
    { n: 2, name: 'RESTRICTED', who: 'RESEARCHERS, FIELD AGENTS', color: '#ffd84a' },
    { n: 1, name: 'CONFIDENTIAL', who: 'WORKS NEAR ANOMALIES', color: '#7dff6a' },
    { n: 0, name: 'OFFICIAL USE ONLY', who: 'OFFICE + SUPPORT STAFF', color: '#aab3c2' },
  ].map((r, i) => ({ ...r, t: T.levels + 0.5 + i * 0.5 })),
};
// ---- Personnel classes ------------------------------------------------------------------
export const CLASSES = {
  t0: T.classes, t1: T.classes + 5, title: 'PERSONNEL CLASSES', note: ['HOW CLOSE YOU MAY GET', 'TO THE DANGEROUS THINGS.'],
  rows: [
    { n: 'A', name: 'TOO VITAL TO RISK', who: 'NEVER NEAR AN ANOMALY', color: '#f5c542' },
    { n: 'B', name: 'KEY LOCAL STAFF', who: 'ONLY SAFE, CHECKED ONES', color: '#3da5ff' },
    { n: 'C', name: 'HANDS-ON STAFF', who: 'WORKS WITH MOST ANOMALIES', color: '#7dff6a' },
    { n: 'D', name: 'EXPENDABLE', who: 'SENT IN TO THE WORST ONES', color: '#f07a1a' },
    { n: 'E', name: 'QUARANTINED', who: 'EXPOSED. HELD UNTIL CLEARED', color: '#9a5cff' },
  ].map((r, i) => ({ ...r, t: T.classes + 0.5 + i * 0.5 })),
};

// ---- A terminal window on the Debuggers' shot. Real commands, real output layout. ------------
const mu4 = SHOTS.find((s) => s.id === 'mu4').t0;
export const TERMINALS = [
  {
    t0: mu4 + 0.4, t1: mu4 + 3, y: 250, scale: 2, title: 'agent@mu4: ~', user: 'agent@mu4', dir: '~',
    lines: [
      { t: mu4 + 0.5, prompt: true, type: 0.5, text: 'ps -e | grep anomaly' },
      { t: mu4 + 1.1, text: '   4127 pts/0    00:13:37 anomaly', hi: 'red' },
      { t: mu4 + 1.3, prompt: true, type: 0.4, text: 'kill -9 4127' },
      { t: mu4 + 1.9, prompt: true, type: 0.4, text: 'ps -e | grep anomaly' },
      { t: mu4 + 2.5, prompt: true, type: 0, text: '' },
    ],
  },
];

// ---- Pop words. big: true = a huge stamp across the screen ----------------------------------
const hero = (id) => SHOTS.find((s) => s.id === id).t0;
export const POPS = [
  { t: T.whip, dur: 1.9, text: 'START AT', at: [150, 700], style: 'amber', big: true },
  { t: T.whip + 0.5, dur: 1.4, text: 'THE TOP', at: [190, 880], style: 'amber', big: true },
  { t: hero('o5') + 2.2, dur: 1.6, text: 'NAMES: [REDACTED]', at: [150, 300], style: 'white', small: true },
  { t: hero('o1') + 1.6, dur: 1.3, text: 'YES, EVEN THE O5', at: [170, 300], style: 'white', small: true },
  { t: hero('tau5') + 1.6, dur: 1.3, text: 'YES, REALLY', at: [300, 300], style: 'white', small: true },
  { t: hero('warhead') + 1.8, dur: 1.5, text: 'LAST RESORT', at: [120, 300], style: 'red', mid: true },
  { t: hero('classd') + 2.4, dur: 2.4, text: 'THE BOTTOM', at: [110, 290], style: 'amber', big: true },
  { t: T.pull, dur: 1.7, text: 'ONE CHAIN', at: [130, 240], style: 'white', big: true },
  { t: T.pull + 0.5, dur: 1.2, text: 'OF COMMAND', at: [110, 400], style: 'amber', big: true },
];

// ---- The credit card at the end (the licence needs this on screen) ---------------------------
export const CREDIT = {
  t0: T.outro + 0.3, t1: DURATION - 1.4,
  lines: [
    ['BASED ON THE SCP FOUNDATION UNIVERSE', 'white'],
    ['SCPWIKI.COM AND ITS AUTHORS', 'amber'],
    ['', ''],
    ['SOURCES: "SECURITY CLEARANCE LEVELS",', 'grey'],
    ['"TASK FORCES", "DEPARTMENTS" (SCP WIKI)', 'grey'],
    ['', ''],
    ['SOME ROLES ARE FAN LORE FROM GAMES', 'grey'],
    ['AND ROLE-PLAY. THEY ARE TAGGED.', 'grey'],
    ['', ''],
    ['THIS VIDEO: CC BY-SA 3.0', 'green'],
  ],
};

/** Little "camera feed" caption, bottom left. */
export function feedAt(t) {
  const s = shotAt(t);
  if (s.kind === 'hero') return 'SITE-[REDACTED] // FILE ' + String(s.n + 1).padStart(2, '0') + ' OF ' + ROLES.length;
  if (s.kind === 'intro') return 'SITE-[REDACTED] // ROLL CALL';
  if (s.kind === 'levels' || s.kind === 'classes') return 'SITE-[REDACTED] // ORIENTATION';
  return 'SITE-[REDACTED] // ALL LEVELS';
}

// ---- Screen shake, flash and zoom punches: [time, strength 0..1] ------------------------------
export const HITS = [
  [0, 0.5], [0.5, 0.3], [1.0, 0.3], [2.0, 0.7], [2.5, 0.7], [T.whip, 1], [T.pull, 1], [T.outro, 0.8],
  ...SHOTS.filter((s) => s.kind === 'intro').map((s) => [s.t0, 0.95]),
  ...SHOTS.filter((s) => s.kind === 'hero').map((s) => [s.t0, 0.62]),
  [T.levels, 0.8], [T.classes, 0.8], [T.recap, 0.9],
  ...LEVELS.rows.map((r) => [r.t, 0.25]), ...CLASSES.rows.map((r) => [r.t, 0.25]),
];

// ---- Cues shared with the soundtrack -------------------------------------------------------------
export const CUES = {
  intros: SHOTS.filter((s) => s.kind === 'intro').map((s) => s.t0),
  heroes: SHOTS.filter((s) => s.kind === 'hero').map((s) => s.t0),
  rows: [...LEVELS.rows, ...CLASSES.rows].map((r) => r.t),
  titleWords: TITLE.lines.map((l) => l.t),
  keys: TERMINALS.flatMap((w) => w.lines.filter((l) => l.prompt && l.type > 0).map((l) => [l.t, l.type, l.text.length])),
  termLines: TERMINALS.flatMap((w) => w.lines.filter((l) => !l.prompt).map((l) => l.t)),
};
