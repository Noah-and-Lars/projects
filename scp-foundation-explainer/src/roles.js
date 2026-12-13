// The cast: every role in the video, top of the chain first.
//   name  = what the role is called on screen
//   nick  = a real nickname (task forces only) or a common short name
//   job   = one line: what they do
//   src   = 'WIKI' (named in the SCP Wiki's own guides), 'WIKI LISTS' (only in the wiki's
//           longer, partly unofficial department lists) or 'FAN LORE' (games and role-play)
//   level = usual security clearance (0-5), where the wiki's guide gives one
//   to    = who they answer to (only where the wiki's guides say)
//   look  = how the blocky character is built (see buildPerson in models.js)
// Note: in the code 'L' parts sit at -x, which is the character's own RIGHT side (they face +z).
// Every design here is an original blocky build. The colours and kit follow how these teams are
// usually shown in SCP role-play games (white-jacket guards, blue scrubs, orange-and-grey Epsilon-11...),
// without copying any game's models, logos or textures.
import { PAL } from './materials.js';

export const GROUPS = [
  { id: 'command', name: 'COMMAND', accent: PAL.gold },
  { id: 'science', name: 'SITE STAFF', accent: PAL.cyan },
  { id: 'security', name: 'ON-SITE SECURITY', accent: PAL.blue },
  { id: 'mtf', name: 'MOBILE TASK FORCES', accent: PAL.red },
  { id: 'field', name: 'FIELD + COVER-UP', accent: PAL.green },
  { id: 'internal', name: 'INTERNAL WATCHERS', accent: PAL.purple },
  { id: 'crisis', name: 'CRISIS + CLEAN-UP', accent: PAL.orange },
  { id: 'classd', to: 'EVERYONE', name: 'CLASS-D', accent: PAL.orange },
];

// The common combat kit: balaclava, helmet with a headset, vest with pouches, knee pads, holster.
const kit = (main, vest, extra = {}) => ({
  torso: main, legs: main, arms: main, gloves: PAL.black, boots: PAL.black, belt: PAL.black, balaclava: true,
  vest, pouches: PAL.black, knees: PAL.black, head: 'helmet', helmet: vest, holster: true, ...extra,
});

export const ROLES = [
  // ------------------------------------------------------------ command
  { id: 'o5', to: 'NOBODY', group: 'command', name: 'O5 COUNCIL', nick: 'THE OVERSEERS', job: '13 HIDDEN LEADERS. THEY RUN IT ALL.', src: 'WIKI', level: 5,
    look: { torso: PAL.black, legs: PAL.black, arms: PAL.black, skin: PAL.outline, gloves: PAL.outline, boots: PAL.outline, head: 'fedora', hat: PAL.outline, face: 'none',
      shirt: PAL.suit, tie: PAL.gold, coatTail: PAL.black, patchR: PAL.white } },
  { id: 'ethics', to: 'ADVISES THE O5', group: 'command', name: 'ETHICS COMMITTEE', nick: 'THE CONSCIENCE CHECK', job: 'DECIDES WHAT IS OK TO DO.', src: 'WIKI',
    look: { torso: PAL.uniform, legs: PAL.metalDark, arms: PAL.uniform, skin: PAL.skinDark, boots: PAL.black, head: 'hair', hair: PAL.pale, face: 'glasses',
      shirt: PAL.coat, tie: PAL.purple, pin: PAL.white, hold: ['folder', 'tray', { color: PAL.purple }] } },
  { id: 'director', to: 'O5 COUNCIL', group: 'command', name: 'SITE DIRECTOR', nick: 'ADMINISTRATION', job: 'RUNS A WHOLE SITE. ANSWERS TO THE O5.', src: 'WIKI', level: 4,
    look: { torso: PAL.suit, legs: PAL.suit, arms: PAL.suit, skin: PAL.skin, boots: PAL.black, head: 'hair', hair: PAL.metal, pin2: PAL.metalDark,
      shirt: PAL.coat, tie: PAL.metal, armbandL: PAL.plant, armbandR: PAL.plant, star: PAL.white, badge: PAL.red } },

  // ------------------------------------------------------------ site staff
  { id: 'researcher', to: 'SITE DIRECTOR', group: 'science', name: 'RESEARCHER', nick: 'SCIENTIFIC DEPARTMENT', job: 'STUDIES THE ANOMALIES.', src: 'WIKI', level: 2,
    look: { torso: PAL.coat, legs: PAL.black, arms: PAL.coat, skin: PAL.skin, boots: PAL.outline, belt: PAL.black, head: 'hair', hair: PAL.hair, face: 'glasses',
      shirt: PAL.white, tie: PAL.black, coatTail: PAL.coat, badge: PAL.hazmat, watch: true } },
  { id: 'containment', to: 'SITE DIRECTOR', group: 'science', name: 'CONTAINMENT SPECIALIST', nick: 'THE CATCHERS', job: 'SECURES IT. MOVES IT. LOCKS IT UP.', src: 'WIKI', level: 2,
    look: { torso: PAL.coat, legs: PAL.black, arms: PAL.coat, skin: PAL.skinDark, gloves: PAL.blue, boots: PAL.black, belt: PAL.black, head: 'hair', hair: PAL.black, face: 'goggles', lens: PAL.glass,
      vest: PAL.blueDark, pouches: PAL.black, knees: PAL.black, badge: PAL.white, hold: ['pole', 'hand'] } },

  // ------------------------------------------------------------ on-site security
  { id: 'guard', to: 'SECURITY DIRECTOR', group: 'security', name: 'SECURITY OFFICER', nick: 'SECURITY DEPARTMENT', job: 'PATROLS. CHECKS PASSES. FIRST LINE.', src: 'WIKI', level: 3,
    look: kit(PAL.coat, PAL.black, { skin: PAL.skin, legs: PAL.coat, pads: PAL.black, visorUp: PAL.hazmat, hold: ['rifle', 'low'] }) },
  { id: 'tro', to: 'SECURITY DIRECTOR', group: 'security', name: 'TACTICAL RESPONSE', nick: 'RAPID RESPONSE TEAM', job: 'FIRST IN WHEN THE ALARM SOUNDS.', src: 'WIKI + FAN LORE', level: 3,
    look: kit(PAL.uniform, PAL.charcoal, { skin: PAL.skin, camo: PAL.metalDark, camoArms: PAL.metalDark, knees: null, exo: true, backPlate: PAL.metal, armbandL: PAL.blue, patchR: PAL.white, vestPatch: PAL.blue,
      face: 'goggles', lens: PAL.redDark, scarf: PAL.charcoal, hold: ['rifle', 'aim'] }) },
  { id: 'secdir', to: 'SITE DIRECTOR', group: 'security', name: 'SECURITY DIRECTOR', nick: 'HEAD OF SITE SECURITY', job: 'COMMANDS EVERY GUARD AND LOCKDOWN.', src: 'WIKI', level: 4,
    look: { torso: PAL.coat, legs: PAL.coat, arms: PAL.coat, skin: PAL.skinDark, gloves: PAL.black, boots: PAL.black, belt: PAL.black, head: 'beret', hat: PAL.blueDark, pin: PAL.gold,
      pads: PAL.black, vest: PAL.uniform, pouches: PAL.black, knees: PAL.black, holster: true, hold: ['radio', 'raise'] } },

  // ------------------------------------------------------------ mobile task forces
  { id: 'e11', to: 'WATCHED BY ALPHA-1', group: 'mtf', name: 'MTF EPSILON-11', nick: 'NINE-TAILED FOX', job: 'SENT IN WHEN A SITE IS LOST.', src: 'WIKI', level: 3,
    look: kit(PAL.uniform, PAL.charcoal, { skin: PAL.skin, legs: PAL.orange, camo: PAL.orangeDark, sidePanel: PAL.orange, cuffs: PAL.orange, patchL: PAL.orange, nvg: 2, hold: ['rifle', 'aim'] }) },
  { id: 'nu7', group: 'mtf', name: 'MTF NU-7', nick: 'HAMMER DOWN', job: 'A WHOLE ARMY: TANKS AND HELICOPTERS.', src: 'WIKI', level: 3,
    look: kit(PAL.metalDark, PAL.charcoal, { skin: PAL.skinDark, legs: PAL.metalDark, camo: PAL.charcoal, face: 'goggles', lens: PAL.glass, lap: PAL.charcoal, patchL: PAL.white, patchR: PAL.white,
      scale: 1.06, bulk: true, pack: PAL.charcoal, nvg: 2, hold: ['lmg', 'low'] }) },
  { id: 'a1', to: 'O5 COUNCIL ONLY', group: 'mtf', name: 'MTF ALPHA-1', nick: 'RED RIGHT HAND', job: "THE O5'S OWN SECRET SQUAD.", src: 'WIKI', level: 5,
    look: kit(PAL.black, PAL.outline, { skin: PAL.skin, legs: PAL.redDark, camo: PAL.black, arms: PAL.redDark, cuffs: PAL.black, gloveL: PAL.red, patchL: PAL.white, patchR: PAL.white,
      face: 'shades', nvg: 4, hold: ['smg', 'aim'], off: 'shieldBack' }) },
  { id: 'o1', to: 'ETHICS COMMITTEE ONLY', group: 'mtf', name: 'MTF OMEGA-1', nick: "LAW'S LEFT HAND", job: 'CAN ARREST ANYONE. EVEN THE BOSSES.', src: 'WIKI',
    look: kit(PAL.coat, PAL.uniform, { skin: PAL.skinDark, legs: PAL.uniform, camo: PAL.metalDark, cuffs: PAL.gold, gloveR: PAL.gold, patchL: PAL.gold, patchR: PAL.gold, nvg: 2, hold: ['rifle', 'low'] }) },
  { id: 'b7', group: 'mtf', name: 'MTF BETA-7', nick: 'MAZ HATTERS', job: 'GERMS, CHEMICALS, RADIATION.', src: 'WIKI',
    look: { torso: PAL.blueDark, legs: PAL.blueDark, arms: PAL.blueDark, gloves: PAL.black, boots: PAL.black, belt: PAL.black, camo: PAL.navy, head: 'hazhood', helmet: PAL.blueDark, face: 'window', lens: PAL.glass,
      vest: PAL.black, pouches: PAL.charcoal, knees: PAL.black, tank: PAL.metal, device: PAL.plant, holster: true, hold: ['smg', 'low'] } },
  { id: 'eta10', group: 'mtf', name: 'MTF ETA-10', nick: 'SEE NO EVIL', job: 'HUNTS THINGS YOU MUST NOT LOOK AT.', src: 'WIKI',
    look: kit(PAL.metalDark, PAL.black, { skin: PAL.skin, legs: PAL.charcoal, camo: PAL.purple, patchL: PAL.purple, patchR: PAL.purple, face: 'blind', sensor: true, hold: ['rifle', 'aim'] }) },
  { id: 'mu4', group: 'mtf', name: 'MTF MU-4', nick: 'DEBUGGERS', job: 'CATCHES HAUNTED TECH AND ROGUE CODE.', src: 'WIKI',
    look: kit(PAL.gear, PAL.charcoal, { skin: PAL.skin, legs: PAL.charcoal, camo: PAL.plant, patchL: PAL.green, patchR: PAL.green, face: 'glasses', balaclava: false, pack: PAL.black, antenna: true, nvg: 2,
      hold: ['laptop', 'tray', { color: PAL.green }] }) },
  { id: 'tau5', group: 'mtf', name: 'MTF TAU-5', nick: 'SAMSARA', job: 'FOUR UNDYING CYBORG CLONES.', src: 'WIKI',
    look: kit(PAL.tan, PAL.brown, { skin: PAL.pale, legs: PAL.tan, camo: PAL.brown, armR: PAL.metal, gloveR: PAL.metalDark, balaclava: false, head: 'bald', face: 'cyber', lens: PAL.red, metalLeg: true,
      patchL: PAL.white, scale: 1.05, hold: ['rifle', 'low'] }) },

  // ------------------------------------------------------------ field + cover-up
  { id: 'agent', group: 'field', name: 'FIELD AGENT', nick: 'EYES AND EARS', job: 'UNDERCOVER. SPOTS THE STRANGE FIRST.', src: 'WIKI', level: 2,
    look: { torso: PAL.brown, legs: PAL.charcoal, arms: PAL.brown, skin: PAL.skin, boots: PAL.black, head: 'hair', hair: PAL.hair, face: 'shades', earpiece: PAL.black,
      shirt: PAL.coat, tie: PAL.charcoal, coatTail: PAL.brown, hold: ['pistol', 'hand'] } },
  { id: 'disinfo', group: 'field', name: 'COVER-UP TEAM', nick: 'DISINFORMATION', job: 'FAKE STORIES. "IT WAS A GAS LEAK."', src: 'WIKI LISTS',
    look: { torso: PAL.navyLight, legs: PAL.charcoal, arms: PAL.navyLight, skin: PAL.skinDark, boots: PAL.black, head: 'hair', hair: PAL.black, headset: PAL.black,
      shirt: PAL.coat, badge: PAL.white, hold: ['camera', 'low'] } },
  { id: 'amnestic', group: 'field', name: 'AMNESTIC TEAM', nick: 'MEMORY WIPERS', job: 'MAKES WITNESSES FORGET.', src: 'WIKI + FAN LORE',
    look: { torso: PAL.tealDark, legs: PAL.charcoal, arms: PAL.tealDark, skin: PAL.skin, gloves: PAL.cyan, boots: PAL.black, belt: PAL.black, head: 'cap', hat: PAL.charcoal, face: 'respirator',
      badge: PAL.white, vest: PAL.charcoal, pouches: PAL.black, tank: PAL.metal, hold: ['mister', 'low', { accent: PAL.metalDark }] } },

  // ------------------------------------------------------------ internal watchers
  { id: 'isd', group: 'internal', name: 'INTERNAL SECURITY', nick: 'ISD', job: 'HUNTS TRAITORS AND LEAKS INSIDE.', src: 'FAN LORE',
    look: kit(PAL.metalDark, PAL.charcoal, { skin: PAL.skin, legs: PAL.metalDark, patchL: PAL.white, patchR: PAL.white, face: 'goggles', lens: PAL.redDark, hold: ['smg', 'low'] }) },
  { id: 'ia', group: 'internal', name: 'INTELLIGENCE AGENCY', nick: 'IA', job: 'SPIES ON RIVAL GROUPS OUTSIDE.', src: 'FAN LORE',
    look: { torso: PAL.black, legs: PAL.black, arms: PAL.black, skin: PAL.skinDark, gloves: PAL.outline, boots: PAL.outline, belt: PAL.outline, head: 'fedora', hat: PAL.black, face: 'shades',
      shirt: PAL.coat, tie: PAL.redDark, vest: PAL.charcoal, pouches: PAL.outline, patchL: PAL.white, patchR: PAL.white, holster: true, hold: ['smg', 'low'] } },

  // ------------------------------------------------------------ crisis + clean-up
  { id: 'engineer', group: 'crisis', name: 'CONTAINMENT ENGINEER', nick: 'THE FIXERS', job: 'REPAIRS DOORS, CELLS AND REALITY ANCHORS.', src: 'WIKI',
    look: { torso: PAL.navyLight, legs: PAL.navy, arms: PAL.navyLight, skin: PAL.skin, gloves: PAL.tan, boots: PAL.brown, belt: PAL.brown, head: 'hardhat', hat: PAL.hazmat, face: 'goggles', lens: PAL.glass,
      vest: PAL.orange, stripes: PAL.hivis, pouches: PAL.brown, knees: PAL.black, hold: ['wrench', 'raise'] } },
  { id: 'medic', group: 'crisis', name: 'MEDICAL TEAM', nick: 'MEDICAL DEPARTMENT', job: 'PATCHES UP WHOEVER MADE IT OUT.', src: 'WIKI LISTS',
    look: { torso: PAL.blue, legs: PAL.blue, arms: PAL.blue, skin: PAL.skinDark, gloves: PAL.cyan, boots: PAL.outline, head: 'hair', hair: PAL.black,
      badge: PAL.white, patchL: PAL.white, patchR: PAL.white, collar: PAL.blueDark, hold: ['medbag', 'hand'] } },
  { id: 'cleanup', group: 'crisis', name: 'CLEAN-UP CREW', nick: 'JANITORS', job: 'MOPS UP AFTER A BREACH.', src: 'FAN LORE', level: 1,
    look: { torso: PAL.blueDark, legs: PAL.blueDark, arms: PAL.blueDark, skin: PAL.skin, gloves: PAL.hazmat, boots: PAL.charcoal, belt: PAL.navy, head: 'hair', hair: PAL.brown,
      sidePanel: PAL.coat, legPanel: PAL.coat, barcode: true, collar: PAL.navy, hold: ['mop', 'hand'], off: 'bucket' } },
  { id: 'warhead', group: 'crisis', name: 'WARHEAD OPERATOR', nick: 'THE LAST RESORT', job: 'TWO KEYS. ONE ON-SITE NUKE.', src: 'WIKI + FAN LORE',
    look: { torso: PAL.suit, legs: PAL.suit, arms: PAL.suit, skin: PAL.skin, boots: PAL.black, head: 'hair', hair: PAL.hair, headset: PAL.black, pin2: PAL.metalDark,
      shirt: PAL.coat, tie: PAL.redDark, badge: PAL.red, hold: ['key', 'high'] } },

  // ------------------------------------------------------------ the bottom
  { id: 'classd', to: 'EVERYONE', group: 'classd', name: 'CLASS-D', nick: 'D-CLASS', job: 'EXPENDABLE TEST SUBJECTS.', src: 'WIKI', level: 0,
    look: { torso: PAL.orange, legs: PAL.orange, arms: PAL.orange, skin: PAL.skinDark, boots: PAL.charcoal, belt: PAL.orangeDark, head: 'hair', hair: PAL.black,
      sidePanel: PAL.coat, legPanel: PAL.coat, barcode: true, collar: PAL.orangeDark } },
];

export const roleById = Object.fromEntries(ROLES.map((r) => [r.id, r]));
export const groupById = Object.fromEntries(GROUPS.map((g) => [g.id, g]));
