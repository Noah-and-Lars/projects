// Single source of truth for the whole video: timing, text and cues.
// Picture (scene.js, hud.js) and sound (tools/music.js) both read from here.
//
// 120 BPM, 30 fps  ->  one beat = 0.5 s = exactly 15 frames, one bar = 2 s.
import { ROLES } from './roles.js';

export const FPS = 30;
export const BPM = 120;
export const BEAT = 60 / BPM;      // 0.5 s
export const BAR = BEAT * 4;       // 2 s
export const W = 1080, H = 1920;
export const LOW_W = 270, LOW_H = 480;

// ---- The running order. Each line: [what happens, seconds]. Times are worked out from the lengths. ----
// "hero" = one character's hero shot. Everything is a whole number of beats.
const R = (id, len = 4) => ({ hero: id, len });
export const PLAN = [
  { name: 'HOOK', what: 'Alarm in a corridor. Title: WHO RUNS THE FOUNDATION?', parts: [{ len: 6 }] },
  { name: 'THE TOP', what: 'O5 Council, Ethics Committee', parts: [R('o5', 5), R('ethics', 4)] },
  { name: 'SITE COMMAND', what: 'Site Director; clearance levels 0-5; classes A-E', parts: [R('director', 4), { len: 5 }, { len: 5 }] },
  { name: 'SITE STAFF', what: 'Researcher, Containment Specialist', parts: [R('researcher'), R('containment')] },
  { name: 'ON-SITE SECURITY', what: 'Guards, rapid response, Security Director', parts: [R('guard'), R('tro', 5), R('secdir')] },
  { name: 'TASK FORCE ROSTER', what: 'Fast run of 8 hero shots', parts: [{ len: 3 }, ...['e11', 'nu7', 'a1', 'o1', 'b7', 'eta10', 'mu4', 'tau5'].map((id) => R(id, 3.5))] },
  { name: 'FIELD + COVER-UP', what: 'Field Agent, cover-up team, amnestics', parts: [R('agent'), R('disinfo', 3.5), R('amnestic', 3.5)] },
  { name: 'INTERNAL WATCHERS', what: 'Internal Security, Intelligence Agency', parts: [R('isd'), R('ia')] },
  { name: 'CRISIS + CLEAN-UP', what: 'Engineers, medics, clean-up, warhead', parts: [R('engineer'), R('medic', 3.5), R('cleanup', 3.5), R('warhead', 5)] },
  { name: 'THE BOTTOM', what: 'Class-D', parts: [R('classd', 5)] },
  { name: 'RECAP', what: 'The whole chain of command in one shot', parts: [{ len: 8 }] },
  { name: 'LOOP', what: 'Credit card, then back to the first frame', parts: [{ len: 5 }] },
];
{ let t = 0; for (const s of PLAN) { s.t0 = t; for (const p of s.parts) { p.t0 = t; t += p.len; } s.t1 = t; } }
export const DURATION = PLAN[PLAN.length - 1].t1;
export const CAST = ROLES.map((r) => r.id);
