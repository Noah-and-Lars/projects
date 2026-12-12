// The cast: every role in the video, top of the chain first.
//   name  = what the role is called on screen
//   nick  = a real nickname (task forces only) or a common short name
//   job   = one line: what they do
//   src   = 'WIKI' (named in the SCP Wiki's own guides), 'WIKI LISTS' (only in the wiki's
//           longer, partly unofficial department lists) or 'FAN LORE' (games and role-play)
//   level = usual security clearance (0-5), where the wiki's guide gives one
//   look  = how the blocky character is built (see buildPerson in models.js)
// Note: in the code 'L' parts sit at -x, which is the character's own RIGHT side (they face +z).
// Every design here is original. They follow the common idea of each role, not any one drawing or game.
import { PAL } from './materials.js';

export const GROUPS = [
  { id: 'command', name: 'COMMAND', accent: PAL.gold },
  { id: 'science', name: 'SITE STAFF', accent: PAL.cyan },
  { id: 'security', name: 'ON-SITE SECURITY', accent: PAL.blue },
  { id: 'mtf', name: 'MOBILE TASK FORCES', accent: PAL.red },
  { id: 'field', name: 'FIELD + COVER-UP', accent: PAL.green },
  { id: 'internal', name: 'INTERNAL WATCHERS', accent: PAL.purple },
  { id: 'crisis', name: 'CRISIS + CLEAN-UP', accent: PAL.orange },
  { id: 'classd', name: 'CLASS-D', accent: PAL.orange },
];

const armour = (main, dark, extra = {}) => ({
  torso: main, legs: main, arms: main, gloves: PAL.black, boots: PAL.black, belt: PAL.black,
  vest: dark, pouches: dark, pads: dark, knees: dark, head: 'helmet', helmet: dark, ...extra,
});

export const ROLES = [
  // ------------------------------------------------------------ command
  { id: 'o5', group: 'command', name: 'O5 COUNCIL', nick: 'THE OVERSEERS', job: '13 HIDDEN LEADERS. THEY RUN IT ALL.', src: 'WIKI', level: 5,
    look: { torso: PAL.black, legs: PAL.black, arms: PAL.black, skin: PAL.outline, gloves: PAL.outline, boots: PAL.outline, head: 'fedora', hat: PAL.outline, face: 'none',
      shirt: PAL.suit, tie: PAL.gold, coatTail: PAL.black, pin: PAL.gold } },
  { id: 'ethics', group: 'command', name: 'ETHICS COMMITTEE', nick: 'THE CONSCIENCE CHECK', job: 'DECIDES WHAT IS OK TO DO.', src: 'WIKI',
    look: { torso: PAL.uniform, legs: PAL.metalDark, arms: PAL.uniform, skin: PAL.skinDark, boots: PAL.black, head: 'hair', hair: PAL.pale, face: 'glasses',
      shirt: PAL.coat, tie: PAL.purple, pin: PAL.white, hold: ['folder', 'tray', { color: PAL.purple }] } },
  { id: 'director', group: 'command', name: 'SITE DIRECTOR', nick: 'BOSS OF ONE SITE', job: 'RUNS A WHOLE SITE. ANSWERS TO THE O5.', src: 'WIKI', level: 4,
    look: { torso: PAL.suit, legs: PAL.suit, arms: PAL.suit, skin: PAL.skin, boots: PAL.black, head: 'hair', hair: PAL.metal,
      shirt: PAL.coat, tie: PAL.red, badge: PAL.red, hold: ['tablet', 'tray', { color: PAL.cyan }] } },

  // ------------------------------------------------------------ site staff
  { id: 'researcher', group: 'science', name: 'RESEARCHER', nick: 'THE SCIENTISTS', job: 'STUDIES THE ANOMALIES.', src: 'WIKI', level: 2,
    look: { torso: PAL.coat, legs: PAL.blueDark, arms: PAL.coat, skin: PAL.skin, boots: PAL.black, head: 'hair', hair: PAL.hair, face: 'glasses',
      shirt: PAL.blue, tie: PAL.navy, coatTail: PAL.coat, badge: PAL.hazmat, hold: ['clipboard', 'tray'] } },
  { id: 'containment', group: 'science', name: 'CONTAINMENT SPECIALIST', nick: 'THE CATCHERS', job: 'SECURES IT. MOVES IT. LOCKS IT UP.', src: 'WIKI', level: 2,
    look: { torso: PAL.teal, legs: PAL.tealDark, arms: PAL.teal, skin: PAL.skinDark, gloves: PAL.hazmat, boots: PAL.black, belt: PAL.black, head: 'cap', hat: PAL.tealDark, face: 'goggles', lens: PAL.amber,
      vest: PAL.tealDark, pouches: PAL.black, knees: PAL.black, hold: ['pole', 'hand'] } },

  // ------------------------------------------------------------ on-site security
  { id: 'guard', group: 'security', name: 'SECURITY OFFICER', nick: 'THE GUARDS', job: 'PATROLS. CHECKS PASSES. FIRST LINE.', src: 'WIKI', level: 3,
    look: { torso: PAL.uniform, legs: PAL.charcoal, arms: PAL.uniform, skin: PAL.skin, gloves: PAL.black, boots: PAL.black, belt: PAL.black, head: 'cap', hat: PAL.charcoal,
      vest: PAL.charcoal, pouches: PAL.black, badge: PAL.blue, armbandL: PAL.blue, hold: ['pistol', 'low'], side: 'baton' } },
  { id: 'tro', group: 'security', name: 'TACTICAL RESPONSE', nick: 'RAPID RESPONSE TEAM', job: 'FIRST IN WHEN THE ALARM SOUNDS.', src: 'WIKI + FAN LORE', level: 3,
    look: armour(PAL.charcoal, PAL.black, { skin: PAL.skin, face: 'visor', lens: PAL.blue, armbandL: PAL.blue, pack: PAL.black, hold: ['smg', 'hand'], off: 'shield' }) },
  { id: 'secdir', group: 'security', name: 'SECURITY DIRECTOR', nick: 'HEAD OF SITE SECURITY', job: 'COMMANDS EVERY GUARD AND LOCKDOWN.', src: 'WIKI', level: 4,
    look: { torso: PAL.navy, legs: PAL.charcoal, arms: PAL.navy, skin: PAL.skinDark, gloves: PAL.black, boots: PAL.black, belt: PAL.black, head: 'beret', hat: PAL.blueDark, pin: PAL.gold,
      pads: PAL.gold, badge: PAL.gold, holster: true, hold: ['radio', 'raise'] } },

  // ------------------------------------------------------------ mobile task forces
  { id: 'e11', group: 'mtf', name: 'MTF EPSILON-11', nick: 'NINE-TAILED FOX', job: 'SENT IN WHEN A SITE IS LOST.', src: 'WIKI', level: 3,
    look: armour(PAL.navy, PAL.black, { face: 'gasmask', lens: PAL.cyan, armbandR: PAL.orange, pack: PAL.black, hold: ['smg', 'aim', { accent: PAL.cyan }] }) },
  { id: 'nu7', group: 'mtf', name: 'MTF NU-7', nick: 'HAMMER DOWN', job: 'A WHOLE ARMY: TANKS AND HELICOPTERS.', src: 'WIKI', level: 3,
    look: armour(PAL.olive, PAL.oliveDark, { skin: PAL.skinDark, face: 'shades', scale: 1.08, bulk: true, armbandL: PAL.amber, pack: PAL.oliveDark, antenna: true, hold: ['lmg', 'low', { accent: PAL.amber }] }) },
  { id: 'a1', group: 'mtf', name: 'MTF ALPHA-1', nick: 'RED RIGHT HAND', job: "THE O5'S OWN SECRET SQUAD.", src: 'WIKI', level: 5,
    look: { torso: PAL.black, legs: PAL.black, arms: PAL.black, armL: PAL.redDark, gloveL: PAL.red, gloves: PAL.black, skin: PAL.skin, boots: PAL.outline, belt: PAL.outline,
      vest: PAL.outline, pads: PAL.outline, head: 'beret', hat: PAL.red, face: 'mask', lens: PAL.red, hold: ['rifle', 'port', { accent: PAL.red }] } },
  { id: 'o1', group: 'mtf', name: 'MTF OMEGA-1', nick: "LAW'S LEFT HAND", job: 'CAN ARREST ANYONE. EVEN THE BOSSES.', src: 'WIKI',
    look: { torso: PAL.pale, legs: PAL.uniform, arms: PAL.pale, armR: PAL.gold, gloveR: PAL.gold, gloves: PAL.uniform, skin: PAL.skinDark, boots: PAL.metalDark, belt: PAL.metalDark,
      vest: PAL.uniform, pads: PAL.uniform, head: 'helmet', helmet: PAL.pale, face: 'plate', lens: PAL.gold, hold: ['rifle', 'low', { accent: PAL.gold, body: PAL.metal }] } },
  { id: 'b7', group: 'mtf', name: 'MTF BETA-7', nick: 'MAZ HATTERS', job: 'GERMS, CHEMICALS, RADIATION.', src: 'WIKI',
    look: { torso: PAL.hazmat, legs: PAL.hazmat, arms: PAL.hazmat, gloves: PAL.black, boots: PAL.black, belt: PAL.hazmatDark, head: 'hazhood', helmet: PAL.hazmat, face: 'window', lens: PAL.cyan,
      tank: PAL.metal, stripes: PAL.hazmatDark, hold: ['sprayer', 'low', { accent: PAL.green }] } },
  { id: 'eta10', group: 'mtf', name: 'MTF ETA-10', nick: 'SEE NO EVIL', job: 'HUNTS THINGS YOU MUST NOT LOOK AT.', src: 'WIKI',
    look: armour(PAL.metalDark, PAL.charcoal, { face: 'blind', lens: PAL.purple, sensor: PAL.purple, armbandR: PAL.purple, hold: ['rifle', 'aim', { accent: PAL.purple }] }) },
  { id: 'mu4', group: 'mtf', name: 'MTF MU-4', nick: 'DEBUGGERS', job: 'CATCHES HAUNTED TECH AND ROGUE CODE.', src: 'WIKI',
    look: { torso: PAL.gear, legs: PAL.charcoal, arms: PAL.gear, skin: PAL.skin, gloves: PAL.black, boots: PAL.black, belt: PAL.black, head: 'hood', hat: PAL.gear, face: 'visor', lens: PAL.green,
      vest: PAL.charcoal, pouches: PAL.black, pack: PAL.black, antenna: true, hold: ['laptop', 'tray', { color: PAL.green }], holster: true } },
  { id: 'tau5', group: 'mtf', name: 'MTF TAU-5', nick: 'SAMSARA', job: 'FOUR UNDYING CYBORG CLONES.', src: 'WIKI',
    look: { torso: PAL.pale, legs: PAL.metalDark, arms: PAL.metal, gloves: PAL.charcoal, skin: PAL.pale, boots: PAL.charcoal, belt: PAL.charcoal, scale: 1.1, bulk: true,
      vest: PAL.metalDark, pads: PAL.pale, knees: PAL.pale, head: 'bald', face: 'cyber', lens: PAL.cyan, core: PAL.cyan, seams: PAL.cyan, hold: ['cannon', 'low', { accent: PAL.cyan }] } },

  // ------------------------------------------------------------ field + cover-up
  { id: 'agent', group: 'field', name: 'FIELD AGENT', nick: 'EYES AND EARS', job: 'UNDERCOVER. SPOTS THE STRANGE FIRST.', src: 'WIKI', level: 2,
    look: { torso: PAL.brown, legs: PAL.charcoal, arms: PAL.brown, skin: PAL.skin, boots: PAL.black, head: 'hair', hair: PAL.hair, face: 'shades', earpiece: PAL.green,
      shirt: PAL.coat, tie: PAL.charcoal, coatTail: PAL.brown, hold: ['pistol', 'low'] } },
  { id: 'disinfo', group: 'field', name: 'COVER-UP TEAM', nick: 'DISINFORMATION', job: 'FAKE STORIES. "IT WAS A GAS LEAK."', src: 'WIKI LISTS',
    look: { torso: PAL.navyLight, legs: PAL.charcoal, arms: PAL.navyLight, skin: PAL.skinDark, boots: PAL.black, head: 'hair', hair: PAL.black, headset: PAL.green,
      shirt: PAL.coat, badge: PAL.white, hold: ['camera', 'low'] } },
  { id: 'amnestic', group: 'field', name: 'AMNESTIC TEAM', nick: 'MEMORY WIPERS', job: 'MAKES WITNESSES FORGET.', src: 'WIKI + FAN LORE',
    look: { torso: PAL.shirt, legs: PAL.uniform, arms: PAL.shirt, skin: PAL.skin, gloves: PAL.teal, boots: PAL.metalDark, belt: PAL.metalDark, head: 'cap', hat: PAL.tealDark, face: 'respirator',
      vest: PAL.tealDark, pouches: PAL.teal, tank: PAL.teal, hold: ['mister', 'aim', { accent: PAL.teal }] } },

  // ------------------------------------------------------------ internal watchers
  { id: 'isd', group: 'internal', name: 'INTERNAL SECURITY', nick: 'ISD', job: 'HUNTS TRAITORS AND LEAKS INSIDE.', src: 'FAN LORE',
    look: { torso: PAL.outline, legs: PAL.outline, arms: PAL.outline, skin: PAL.skin, gloves: PAL.black, boots: PAL.outline, head: 'hair', hair: PAL.black, face: 'shades',
      shirt: PAL.coat, tie: PAL.purple, coatTail: PAL.outline, armbandL: PAL.purple, hold: ['folder', 'tray', { color: PAL.redDark }], holster: true } },
  { id: 'ia', group: 'internal', name: 'INTELLIGENCE AGENCY', nick: 'IA', job: 'SPIES ON RIVAL GROUPS OUTSIDE.', src: 'FAN LORE',
    look: { torso: PAL.tan, legs: PAL.charcoal, arms: PAL.tan, skin: PAL.skinDark, gloves: PAL.black, boots: PAL.black, belt: PAL.brown, head: 'fedora', hat: PAL.brown, band: PAL.purple,
      shirt: PAL.charcoal, collar: PAL.tan, coatTail: PAL.tan, hold: ['briefcase', 'hand'] } },

  // ------------------------------------------------------------ crisis + clean-up
  { id: 'engineer', group: 'crisis', name: 'CONTAINMENT ENGINEER', nick: 'THE FIXERS', job: 'REPAIRS DOORS, CELLS AND REALITY ANCHORS.', src: 'WIKI',
    look: { torso: PAL.navyLight, legs: PAL.navy, arms: PAL.navyLight, skin: PAL.skin, gloves: PAL.tan, boots: PAL.brown, belt: PAL.brown, head: 'hardhat', hat: PAL.hazmat, face: 'goggles', lens: PAL.cyan,
      vest: PAL.orange, stripes: PAL.hivis, pouches: PAL.brown, knees: PAL.black, hold: ['wrench', 'raise'] } },
  { id: 'medic', group: 'crisis', name: 'MEDICAL TEAM', nick: 'COMBAT MEDICS', job: 'PATCHES UP WHOEVER MADE IT OUT.', src: 'WIKI LISTS',
    look: { torso: PAL.coat, legs: PAL.uniform, arms: PAL.coat, skin: PAL.skinDark, gloves: PAL.cyan, boots: PAL.metalDark, belt: PAL.metalDark, head: 'helmet', helmet: PAL.coat, cross: PAL.green,
      vest: PAL.shirt, pouches: PAL.green, armbandL: PAL.green, pack: PAL.green, hold: ['medbag', 'hand'] } },
  { id: 'cleanup', group: 'crisis', name: 'CLEAN-UP CREW', nick: 'SANITATION', job: 'MOPS UP AFTER A BREACH.', src: 'FAN LORE', level: 1,
    look: { torso: PAL.uniform, legs: PAL.uniform, arms: PAL.uniform, skin: PAL.skin, gloves: PAL.hazmat, boots: PAL.hazmatDark, belt: PAL.metalDark, head: 'cap', hat: PAL.metalDark, face: 'respirator',
      stripes: PAL.hivis, hold: ['mop', 'hand'], off: 'bucket' } },
  { id: 'warhead', group: 'crisis', name: 'WARHEAD OPERATOR', nick: 'THE LAST RESORT', job: 'TWO KEYS. ONE ON-SITE NUKE.', src: 'WIKI + FAN LORE',
    look: { torso: PAL.redDark, legs: PAL.charcoal, arms: PAL.redDark, skin: PAL.skin, gloves: PAL.black, boots: PAL.black, belt: PAL.black, head: 'hair', hair: PAL.hair, headset: PAL.red,
      pads: PAL.black, badge: PAL.hazmat, shirt: PAL.black, hold: ['key', 'raise'] } },

  // ------------------------------------------------------------ the bottom
  { id: 'classd', group: 'classd', name: 'CLASS-D', nick: 'D-CLASS', job: 'EXPENDABLE TEST SUBJECTS.', src: 'WIKI', level: 0,
    look: { torso: PAL.orange, legs: PAL.orange, arms: PAL.orange, skin: PAL.skinDark, boots: PAL.charcoal, belt: PAL.orangeDark, head: 'bald', dnum: true, collar: PAL.orangeDark } },
];

export const roleById = Object.fromEntries(ROLES.map((r) => [r.id, r]));
export const groupById = Object.fromEntries(GROUPS.map((g) => [g.id, g]));
