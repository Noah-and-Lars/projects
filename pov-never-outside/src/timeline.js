// Single source of truth for timing. Picture and sound both read this file.
export const FPS = 30;
export const DURATION = 20.0;          // ends ~2 s after the door opens (the punchline), fully white, then loops to frame 0 (also white)

// Scenes (hard cuts between them). day: the counter. clutter: how many delivery boxes are in the flat (by day).
// pale: how pale your skin has gone (0..1). thin: how thin your forearms are (0..1). gloom: how dark and grey it feels.
export const SCENES = [
  { id: 'curtain', t: 0, end: 2.2, day: 1, pale: 0, thin: 0, gloom: 0 },
  { id: 'lapse', t: 2.2, end: 5.2, day: 1, pale: 0.05, thin: 0, gloom: 0.15 },
  { id: 'night', t: 5.2, end: 9.2, day: 90, pale: 0.4, thin: 0.15, gloom: 0.4 },
  { id: 'pale', t: 9.2, end: 13.0, day: 180, pale: 0.75, thin: 0.35, gloom: 0.55 },
  { id: 'cramped', t: 13.0, end: 16.2, day: 364, pale: 0.95, thin: 0.45, gloom: 0.85 },
  { id: 'door', t: 16.2, end: DURATION, day: 365, pale: 1, thin: 0.45, gloom: 0.8 },
];
export const sceneAt = (t) => SCENES.find((s) => t >= s.t && t < s.end) ?? SCENES[SCENES.length - 1];

// the time-lapse: the counter races from day 1 to day 30 while boxes pile up by the door
export const LAPSE = [2.45, 4.9];
export const dayAt = (t) => {
  const sc = sceneAt(t);
  if (sc.id !== 'lapse') return sc.day;
  return Math.max(1, Math.min(30, 1 + Math.floor(29 * (t - LAPSE[0]) / (LAPSE[1] - LAPSE[0]))));
};
// how many boxes are in the flat on a given day (they never leave)
export const boxesOnDay = (d) => d <= 30 ? Math.round(2 + 12 * (d - 1) / 29) : d <= 90 ? Math.round(14 + 16 * (d - 30) / 60) : d <= 180 ? Math.round(30 + 22 * (d - 90) / 90) : Math.round(52 + 30 * Math.min(1, (d - 180) / 184));
// the moments a new box lands by the door in the time-lapse (one sound each)
export const DROPS = (() => { const out = []; let last = boxesOnDay(1); for (let f = 0; f < (LAPSE[1] - LAPSE[0]) * 120; f++) { const t = LAPSE[0] + f / 120, n = boxesOnDay(dayAt(t)); if (n > last) { out.push(t); last = n; } } return out; })();

// Inner-thought subtitles (plain words)
export const SUBS = [
  { t: 2.45, end: 5.1, text: 'Everything gets delivered. Why go out?' },
  { t: 5.45, end: 9.1, text: 'Wait… is it day or night?' },
  { t: 9.45, end: 12.9, text: 'Why am I so pale… and so weak?' },
  { t: 13.25, end: 16.1, text: 'I feel so low. I need to go out.' },
  { t: 17.55, end: 19.25, text: 'AAH! Too bright!' },
];

// Fact cards (checked numbers; sources in the README). lines: [text, style]
export const FACTS = [
  { t: 6.0, end: 9.1, head: 'YOUR BODY CLOCK', lines: [['Runs ~24 h 10 min', 'big'], ['Morning daylight resets it', 'mid'], ['No daylight: sleep drifts later', 'red']] },
  { t: 9.9, end: 12.9, head: 'VITAMIN D', lines: [['Sunlight is your', 'mid'], ['main source', 'big'], ['Too little: weaker bones', 'red'], ['and muscles', 'red']] },
  { t: 13.55, end: 16.1, head: 'THE SHOCKING PART', shock: true, lines: [['300x', 'huge'], ['Sunlight can be up to 300x', 'mid'], ['brighter than your room', 'mid'], ['sunny day ~100,000 lux vs room ~300 lux', 'note']] },
];

// "FOLLOW FOR MORE" about halfway (standing rule), top-left, under the counter
export const FOLLOW = { t: 10.0, end: 12.6, text: 'FOLLOW FOR MORE' };

// the door: reach (16.3), unlock (16.85), swing open (17.0-17.9); light floods in; your hand shields your eyes;
// a slow fade to white (17.5 -> 19.3), then pure white until the end. Frame 0 starts white and fades into the sunny flat.
export const DOOR = { reach: 16.3, unlock: 16.85, open0: 17.0, open1: 17.9, shield0: 17.25, shield1: 17.85, white0: 17.5, white1: 19.3 };
export const INTRO_WHITE = 0.5;        // seconds of white fading out at the very start (the loop's other half)
export const CURTAIN = [0.55, 1.65];   // the curtains are pulled shut

// Eyelids: 1 = fully open. Keys [t, open]; eased between them.
export const LIDS = [
  [0, 1], [5.2, 1],
  [5.2, 0.82], [9.2, 0.82],                                             // 3:40 AM, tired eyes
  [9.2, 0.9], [13.0, 0.9],
  [13.0, 0.85], [14.4, 0.85], [14.55, 0.1], [14.75, 0.1], [14.95, 0.8], [16.2, 0.8],   // a slow, heavy blink
  [16.2, 0.9], [17.2, 0.9], [17.45, 0.35], [DURATION, 0.4],            // squinting into the light
];

// Sound cues (tools/sound.js reads these)
export const CUES = {
  curtain: CURTAIN,
  drops: DROPS,
  typing: [5.2, 9.2],
  tick: [5.2, 9.2],
  hum: [2.2, 17.0],
  cards: FACTS.map((f) => f.t),
  follow: FOLLOW.t,
  shock: FACTS[2].t,
  door: DOOR,
};
