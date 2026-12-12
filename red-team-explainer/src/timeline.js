// Single source of truth for the whole video: timing, text and cues.
// Picture (scene.js, hud.js) and sound (tools/music.js) both read from here.
//
// 120 BPM, 30 fps  ->  one beat = 0.5 s = exactly 15 frames, one bar = 2 s.

export const FPS = 30;
export const BPM = 120;
export const BEAT = 60 / BPM;      // 0.5 s
export const BAR = BEAT * 4;       // 2 s
export const DURATION = 40;        // seconds (20 bars). The video loops.
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

// ---- Scene times (seconds) --------------------------------------------------
export const T = {
  hook: 0,          // night: a hooded figure walks up to an office door
  granted: 3.2,     //   the door lock goes green
  rewind: 4.0,      // "how did they get here?" - rewind to day 1
  hq: 5.0,          //   red team HQ
  ch1: 6,           // 1 Who sent them?      (the permission letter)
  approved: 10.0,   //   APPROVED stamp
  ch2: 12,          // 2 How do they scout?  (watching from the van)
  ch3: 18,          // 3 How do they get in? (a fake email, a held door)
  click: 20.0,      //   the worker clicks
  door: 21.0,       //   cut to the front door
  inside: 23.0,     //   they walk in behind someone
  ch4: 24,          // 4 Who hunts them?     (the blue team)
  sneak: 26.5,      //   cut to the server room
  flag: 28.0,       //   flag planted
  spotted: 28.6,    //   the blue team's screen turns red
  recap: 30,        // debrief: both teams at one table
  fixed: 34.0,      //   every hole fixed
  outro: 36,        // next job: back to the opening shot (seamless loop)
  end: 40,
};

const clamp01 = (u) => Math.min(1, Math.max(0, u));

/** Which day of the job it is (top-right corner). */
export function dayAt(t) {
  if (t < T.rewind) return 9;
  if (t < T.hq) return Math.max(1, Math.round(9 - 8 * ((t - T.rewind) / 0.9)));
  if (t < T.ch2) return 1;
  if (t < T.ch3) return 3;
  if (t < T.ch4) return 9;
  if (t < T.recap) return 10;
  if (t < T.outro) return 14;
  return 9;
}
/** How close the red team is to being caught, 0..1 (the meter in the top bar). */
export function alertAt(t) {
  if (t < T.rewind) return 0.2;
  if (t < T.ch2) return 0;
  if (t < T.ch3) return 0.1;
  if (t < T.click) return 0.2;
  if (t < T.ch4) return 0.35;
  if (t < T.spotted) return 0.4 + 0.25 * clamp01((t - T.sneak) / 1.5);
  if (t < T.recap) return 1;
  if (t < T.outro) return 0;
  return 0.2;
}
export function modeTag(t) {
  if (t < T.rewind) return { text: 'ON THE JOB', mode: 'red' };
  if (t < T.hq) return { text: 'REWIND <<', mode: 'amber' };
  if (t < T.ch2) return { text: 'THE DEAL', mode: 'green' };
  if (t < T.ch3) return { text: 'STAKEOUT', mode: 'green' };
  if (t < T.ch4) return { text: 'BREAK-IN', mode: 'red' };
  if (t < T.spotted) return { text: 'STEALTH', mode: 'green' };
  if (t < T.recap) return { text: 'SPOTTED!', mode: 'red' };
  if (t < T.outro) return { text: 'WRAP-UP', mode: 'amber' };
  return { text: 'ON THE JOB', mode: 'red' };
}
/** 1 = night-vision camera look, 0 = normal colours. */
export function nightVisionAt(t) {
  if (t < T.hq) return 1;
  if (t >= T.ch2 && t < T.ch3) return 1;
  if (t >= T.outro) return 1;
  return 0;
}
/** Little "camera feed" caption, bottom left. */
export function feedAt(t) {
  if (t < T.hq) return 'CAM 01 // NIGHT VISION';
  if (t < T.ch2) return 'RED TEAM HQ';
  if (t < T.ch3) return 'CAM 02 // FROM THE VAN';
  if (t < T.door) return 'TARGET OFFICE // FLOOR 1';
  if (t < T.ch4) return 'TARGET OFFICE // FRONT DOOR';
  if (t < T.sneak) return 'TARGET OFFICE // SECURITY ROOM';
  if (t < T.recap) return 'TARGET OFFICE // SERVER ROOM';
  if (t < T.outro) return 'RED TEAM HQ';
  return 'CAM 01 // NIGHT VISION';
}

export const COUNTER_LABEL = ['DAY OF', 'THE JOB'];

// ---- Title (hook) ---------------------------------------------------------------
export const TITLE = {
  lines: [
    { t: 0.5, text: 'THEY BREAK IN', kind: 'plain' },
    { t: 1.0, text: 'FOR A LIVING', kind: 'plain' },
    { t: 2.0, text: 'RED TEAM', kind: 'plate' },
    { t: 3.0, text: 'AND IT IS 100% LEGAL', kind: 'sub' },
  ],
  out: 4.0,
};

// ---- Banners ----------------------------------------------------------------------
export const BANNERS = [
  { t0: T.ch1, t1: T.ch2, num: 1, text: 'WHO SENT THEM?' },
  { t0: T.ch2, t1: T.ch3, num: 2, text: 'HOW DO THEY SCOUT?' },
  { t0: T.ch3, t1: T.ch4, num: 3, text: 'HOW DO THEY GET IN?' },
  { t0: T.ch4, t1: T.recap, num: 4, text: 'WHO HUNTS THEM?' },
  { t0: T.recap, t1: T.outro, text: 'THE WRAP-UP' },
  { t0: T.outro, t1: 39.4, text: 'NEXT JOB...' },
];

// ---- The job checklist along the bottom ---------------------------------------
export const CHAIN = [
  { t: T.approved, name: 'DEAL' },
  { t: 17.0, name: 'SCOUT' },
  { t: T.inside, name: 'GET IN' },
  { t: T.flag, name: 'FLAG' },
  { t: T.fixed, name: 'FIX' },
];

// ---- The permission letter (chapter 1): lines typed out one by one ------------------
export const ORDERS = {
  t0: 8.4, t1: T.ch2, title: 'PERMISSION LETTER',
  lines: [
    { t: 8.7, ok: true, text: 'BREAK IN' },
    { t: 9.0, ok: true, text: 'TRICK THE STAFF' },
    { t: 9.3, ok: false, text: 'NO REAL DAMAGE' },
    { t: 9.6, ok: false, text: 'NO REAL STEALING' },
  ],
  stamp: { t: T.approved, text: 'APPROVED' },
};

// ---- Terminal windows. These show real commands with their real output layout.
// The address is one reserved for examples, so it points at nobody.
// prompt: true = a typed command (type = seconds taken to type it). hi = highlight colour.
export const TERMINALS = [
  {
    t0: 15.0, t1: T.ch3, y: 700, scale: 3, title: 'alpha@van: ~', user: 'alpha@van', dir: '~',
    lines: [
      { t: 15.2, prompt: true, type: 0.7, text: 'nmap 203.0.113.10' },
      { t: 16.0, text: 'Starting Nmap 7.94 at 21:14' },
      { t: 16.1, text: 'Nmap scan report for 203.0.113.10' },
      { t: 16.2, text: 'Host is up (0.021s latency).' },
      { t: 16.3, text: 'Not shown: 996 closed tcp ports' },
      { t: 16.4, text: 'PORT     STATE SERVICE' },
      { t: 16.55, text: '22/tcp   open  ssh', hi: 'green' },
      { t: 16.7, text: '80/tcp   open  http', hi: 'green' },
      { t: 16.85, text: '443/tcp  open  https', hi: 'green' },
      { t: 17.0, text: '8080/tcp open  http-proxy', hi: 'green' },
      { t: 17.15, text: 'Nmap done: 1 IP address (1 host up)' },
      { t: 17.3, prompt: true, type: 0, text: '' },
    ],
  },
  {
    t0: 27.5, t1: T.spotted, y: 1040, scale: 3, title: 'admin@files01: ~', user: 'admin@files01', dir: '~',
    lines: [
      { t: 27.6, prompt: true, type: 0.35, text: 'touch flag.txt' },
      { t: 28.0, prompt: true, type: 0.2, text: 'ls' },
      { t: 28.25, text: 'backups  flag.txt  payroll  staff', hi: 'white' },
    ],
  },
];

// ---- The scoreboard (debrief) -------------------------------------------------------
export const SCORE = { t0: 31.0, t1: T.outro, found: { t: 31.2, n: 12, label: 'HOLES FOUND' }, fixed: { t: 33.0, n: 12, label: 'HOLES FIXED' } };

// ---- Part labels. bracket: true draws a targeting box round the thing ---------------
export const LABELS = [
  { t0: 6.6, t1: 8.4, text: 'THE COMPANY BOSS', anchor: 'boss', at: [60, 640], tab: 'amber' },
  { t0: 7.2, t1: 8.4, text: 'RED TEAM', anchor: 'redTeam', at: [640, 600], tab: 'red' },

  { t0: 12.8, t1: 15.2, text: 'DOOR LOCK', anchor: 'reader', at: [80, 1210], tab: 'green', bracket: 60 },
  { t0: 13.5, t1: 15.2, text: 'WHO WORKS HERE?', anchor: 'windowWorker', at: [560, 560], tab: 'green', bracket: 70 },
  { t0: 14.2, t1: 15.2, text: 'CAMERA', anchor: 'camera', at: [70, 700], tab: 'green', bracket: 50 },

  { t0: 18.6, t1: 21, text: 'FAKE EMAIL', anchor: 'monitor', at: [600, 620], tab: 'red', bracket: 70 },
  { t0: 21.4, t1: 24, text: 'DISGUISE', anchor: 'alpha', at: [640, 760], tab: 'red' },
  { t0: 22.0, t1: 24, text: 'KIND STAFF HOLD THE DOOR', anchor: 'holder', at: [60, 640], tab: 'amber' },

  { t0: 24.6, t1: 26.5, text: 'BLUE TEAM = DEFENDERS', anchor: 'blue', at: [60, 640], tab: 'blue' },
  { t0: 27.0, t1: T.spotted, text: 'THE CROWN JEWELS', anchor: 'jewels', at: [520, 600], tab: 'amber', bracket: 90 },

  { t0: 30.6, t1: 36, text: 'RED TEAM', anchor: 'redTeam', at: [700, 640], tab: 'red' },
  { t0: 31.0, t1: 36, text: 'BLUE TEAM', anchor: 'blueTeam', at: [60, 640], tab: 'blue' },
  { t0: 31.6, t1: 36, text: 'THE REPORT', anchor: 'report', at: [380, 1090], tab: 'amber' },
];

// ---- Fact boxes ------------------------------------------------------------------
export const FACTS = [
  { t0: 10.6, t1: 12, lines: ['THE COMPANY PAYS THEM TO ATTACK', 'BEFORE REAL CROOKS DO'] },
  { t0: 16.6, t1: 18, lines: ['A SCAN: WHICH DIGITAL DOORS', 'DID THEY LEAVE OPEN?'] },
  { t0: 22.4, t1: 24, lines: ['MOST BREAK-INS START WITH', 'A PERSON, NOT A COMPUTER'] },
  { t0: 28.9, t1: 30, lines: ['RED ATTACKS. BLUE DEFENDS.', 'BOTH WORK FOR THE COMPANY'] },
  { t0: 34.4, t1: 36, lines: ['THE REAL JOB: FIND THE HOLES', 'SO THEY CAN BE FIXED'] },
];

// ---- Pop words. big: true = a huge stamp across the screen -------------------------
export const POPS = [
  { t: T.granted, dur: 0.8, text: 'ACCESS GRANTED', at: [110, 1330], style: 'green', mid: true },
  { t: T.rewind, dur: 1.0, text: 'REWIND!', at: [150, 760], style: 'amber', big: true },
  { t: 4.3, dur: 0.7, text: 'HOW DID THEY GET HERE?', at: [100, 1010], style: 'white', small: true },
  { t: T.hq, dur: 1.0, text: 'DAY 1', at: [120, 420], style: 'amber', big: true },
  { t: T.ch2, dur: 1.0, text: 'STAKEOUT', at: [110, 420], style: 'green', big: true },
  { t: 12.4, dur: 1.4, text: 'DAYS OF QUIET WATCHING', at: [130, 1100], style: 'white', small: true },
  { t: 17.0, dur: 1.0, text: '4 OPEN DOORS', at: [150, 560], style: 'green', mid: true },
  { t: T.click, dur: 1.0, text: 'CLICK!', at: [120, 900], style: 'red', big: true },
  { t: 20.3, dur: 0.7, text: 'ONE CLICK = A WAY IN', at: [150, 1090], style: 'white', small: true },
  { t: T.inside, dur: 1.0, text: 'WALKED RIGHT IN', at: [90, 1000], style: 'red', mid: true },
  { t: T.flag, dur: 0.6, text: 'FLAG PLANTED', at: [110, 900], style: 'amber', mid: true },
  { t: T.spotted, dur: 1.4, text: 'SPOTTED!', at: [110, 420], style: 'red', big: true },
  { t: T.fixed, dur: 1.6, text: 'ALL FIXED', at: [100, 520], style: 'green', big: true },
  { t: 32.0, dur: 1.0, text: 'MOSTLY PLANNING + PAPERWORK', at: [90, 1230], style: 'white', small: true },
  { t: 38.0, dur: 1.2, text: 'NEW DOOR. SAME JOB.', at: [130, 520], style: 'white', small: true },
];

// ---- Screen shake, flash and zoom punches: [time, strength 0..1] -----------------------
export const HITS = [
  [0, 0.5], [0.5, 0.3], [1.0, 0.3], [2.0, 0.7], [T.granted, 0.5],
  [T.rewind, 1], [T.hq, 0.9], [T.ch1, 0.6], [8.4, 0.4], [T.approved, 1],
  [T.ch2, 0.9], [15.0, 0.5], [17.0, 0.6],
  [T.ch3, 0.7], [T.click, 1], [T.door, 0.6], [T.inside, 0.8],
  [T.ch4, 0.7], [T.sneak, 0.6], [T.flag, 0.8], [T.spotted, 1],
  [T.recap, 0.8], [33.0, 0.4], [T.fixed, 1], [T.outro, 0.9], [38.0, 0.3],
];

// ---- Cues shared with the soundtrack ----------------------------------------------------
export const CUES = {
  chapters: [T.ch1, T.ch2, T.ch3, T.ch4, T.recap],
  cuts: [T.hq, 8.4, T.door, T.sneak, T.outro],
  labels: LABELS.map((l) => l.t0),
  facts: FACTS.map((f) => f.t0),
  titleWords: TITLE.lines.map((l) => l.t),
  typed: ORDERS.lines.map((l) => l.t),
  keys: TERMINALS.flatMap((w) => w.lines.filter((l) => l.prompt && l.type > 0).map((l) => [l.t, l.type, l.text.length])),
  termLines: TERMINALS.flatMap((w) => w.lines.filter((l) => !l.prompt).map((l) => l.t)),
  bigHits: [T.rewind, T.approved, T.click, T.spotted, T.fixed],
};
