// Blocky people (about 1.9 m tall), all built by one function from a "look".
// Real leaders are never caricatured: every leader is the same plain figure in a suit,
// told apart on screen only by a label and a flag (drawn by hud.js).
import * as THREE from 'three';
import { PAL, partMaterial } from './materials.js';
import { box, put } from './geo.js';

export const LOOKS = {
  // decision makers and staff
  leader: { torso: PAL.suit, legs: PAL.suit, top: 'hair', tie: PAL.navy, shirt: true },
  leaderB: { torso: PAL.suitB, legs: PAL.suitB, top: 'hairGrey', tie: PAL.red, shirt: true },
  minister: { torso: 0x4a5060, legs: PAL.charcoal, top: 'hair', shirt: true, hair: 0x6a4a30 },
  officer: { torso: PAL.olive, legs: PAL.oliveDark, top: 'cap', capColor: PAL.oliveDark },      // a plain uniform: no badges, no flags
  scientist: { torso: PAL.white, legs: PAL.charcoal, top: 'hair', hair: 0x2a2a2a, skin: PAL.skinB },
  operator: { torso: 0x33506a, legs: PAL.charcoal, top: 'headset', skin: PAL.skinB },
  // at the plant today
  engineer: { torso: PAL.hivis, legs: PAL.navy, top: 'hardhat' },
  hazmat: { torso: PAL.hazmat, legs: PAL.hazmat, skin: PAL.hazmat, top: 'mask', arms: PAL.hazmat, gloves: PAL.hivis },
  firefighter: { torso: 0x2a2f3a, legs: 0x2a2f3a, top: 'helmet', stripe: PAL.hivis },
  // 1986
  soldier86: { torso: PAL.khaki, legs: PAL.khaki, top: 'respirator', apron: true },
  fireman86: { torso: 0x6a654a, legs: 0x6a654a, top: 'helmet86' },
  plant86: { torso: PAL.white, legs: PAL.white, top: 'whitecap' },
  official86: { torso: 0x4a4640, legs: 0x3a3632, top: 'hairGrey', tie: 0x5a2a24, shirt: true },
};

/** The group's origin is between the feet; the face looks along +z. */
export function buildPerson(kind, opts = {}) {
  const L = { skin: PAL.skin, ...LOOKS[kind], ...opts };
  const g = new THREE.Group();
  const M = (c, o) => partMaterial(c, o);
  const limb = (w, h, d, color, x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); put(p, box(w, h, d, color), 0, -h / 2, 0); g.add(p); return p; };
  const legL = limb(0.25, 0.8, 0.27, L.legs, -0.16, 0.8), legR = limb(0.25, 0.8, 0.27, L.legs, 0.16, 0.8);
  const body = new THREE.Group(); g.add(body);
  put(body, box(0.62, 0.72, 0.36, L.torso), 0, 1.16, 0);
  put(body, box(0.44, 0.44, 0.42, L.skin), 0, 1.76, 0);
  const armL = limb(0.19, 0.66, 0.21, L.arms ?? L.torso, -0.42, 1.5), armR = limb(0.19, 0.66, 0.21, L.arms ?? L.torso, 0.42, 1.5);
  body.add(armL, armR);
  for (const a of [armL, armR]) put(a, box(0.2, 0.14, 0.22, L.gloves ?? L.skin), 0, -0.62, 0);
  if (L.shirt) { put(body, box(0.2, 0.5, 0.04, PAL.shirt), 0, 1.3, 0.17); if (L.tie) put(body, box(0.09, 0.44, 0.04, L.tie), 0, 1.28, 0.19); }
  if (L.stripe) { put(body, box(0.64, 0.08, 0.38, L.stripe), 0, 0.95, 0); for (const lg of [legL, legR]) put(lg, box(0.27, 0.08, 0.29, L.stripe), 0, -0.62, 0); }
  const hair = (c) => { put(body, box(0.48, 0.16, 0.46, c), 0, 2.02, -0.01); put(body, box(0.48, 0.3, 0.12, c), 0, 1.86, -0.2); };
  switch (L.top) {
    case 'hair': hair(L.hair ?? PAL.hair); break;
    case 'hairGrey': hair(PAL.hairGrey); break;
    case 'cap': put(body, box(0.5, 0.16, 0.48, L.capColor), 0, 2.04, 0); put(body, box(0.46, 0.05, 0.2, PAL.charcoal), 0, 1.98, 0.3); break;
    case 'headset': hair(PAL.hair); put(body, box(0.56, 0.07, 0.1, PAL.charcoal), 0, 2.12, 0); put(body, box(0.08, 0.2, 0.18, PAL.charcoal), -0.26, 1.78, 0); put(body, box(0.08, 0.2, 0.18, PAL.charcoal), 0.26, 1.78, 0); put(body, box(0.05, 0.05, 0.22, PAL.charcoal), -0.24, 1.66, 0.12); break;
    case 'hardhat': put(body, box(0.52, 0.2, 0.5, PAL.white), 0, 2.04, 0); put(body, box(0.5, 0.05, 0.16, PAL.white), 0, 1.97, 0.3); break;
    case 'helmet': put(body, box(0.54, 0.26, 0.54, PAL.hivis), 0, 2.04, 0); put(body, box(0.56, 0.3, 0.14, 0x2a2f3a), 0, 1.76, -0.24); put(body, box(0.46, 0.2, 0.04, PAL.glassOld), 0, 1.82, 0.22); break;
    case 'helmet86': put(body, box(0.54, 0.24, 0.54, 0x55604a), 0, 2.04, 0); put(body, box(0.6, 0.05, 0.6, 0x55604a), 0, 1.94, 0); break;
    case 'whitecap': put(body, box(0.48, 0.18, 0.46, PAL.white), 0, 2.04, 0); put(body, box(0.4, 0.12, 0.05, PAL.white), 0, 1.66, 0.22); break;
    case 'mask':        // full hood, clear visor, filter canisters
      put(body, box(0.52, 0.52, 0.5, PAL.hazmat), 0, 1.78, -0.02); put(body, box(0.38, 0.2, 0.05, 0x2c4a66), 0, 1.84, 0.24);
      put(body, box(0.14, 0.14, 0.12, PAL.charcoal), -0.12, 1.64, 0.28); put(body, box(0.14, 0.14, 0.12, PAL.charcoal), 0.12, 1.64, 0.28);
      put(body, box(0.4, 0.5, 0.2, PAL.hivis), 0, 1.22, -0.27); put(body, box(0.14, 0.1, 0.05, PAL.green, { emissive: 0.9 }), 0.18, 1.36, 0.19);      // air pack; a dose meter clipped on the chest
      break;
    case 'respirator':  // cloth cap, goggles, a simple face respirator
      put(body, box(0.48, 0.16, 0.46, PAL.khaki), 0, 2.04, 0); put(body, box(0.4, 0.1, 0.05, PAL.glassOld), 0, 1.84, 0.22); put(body, box(0.26, 0.2, 0.1, PAL.cream), 0, 1.64, 0.24);
      break;
    default: break;
  }
  if (L.apron) {        // 1986 roof crews wore home-made lead sheets over chest, back and groin
    put(body, box(0.68, 0.74, 0.06, PAL.lead), 0, 1.14, 0.21); put(body, box(0.68, 0.74, 0.06, PAL.lead), 0, 1.14, -0.21); put(body, box(0.5, 0.3, 0.06, PAL.lead), 0, 0.68, 0.19);
  }
  // things to hold, switched on by the director
  const shovel = new THREE.Group(); put(shovel, box(0.05, 1.3, 0.05, PAL.wood), 0, 0, 0); put(shovel, box(0.3, 0.36, 0.05, PAL.steelDark), 0, -0.8, 0);
  shovel.position.set(0.1, -0.55, 0.2); shovel.rotation.x = 0.9; armR.add(shovel); shovel.visible = false;
  const tablet = put(body, box(0.5, 0.34, 0.04, PAL.screen, { emissive: 0.7 }), 0, 1.2, 0.42); tablet.rotation.x = -0.6; tablet.visible = false;
  const p = { group: g, body, legL, legR, armL, armR, shovel, tablet };
  p.pose = ({ x = 0, y = 0, z = 0, ry = 0, walk = null, sit = false, visible = true, carry = false, crouch = 0, dig = null, point = false }) => {
    g.visible = visible; g.position.set(x, y, z); g.rotation.y = ry;
    const sw = walk === null ? 0 : Math.sin(walk * 7) * 0.65;
    legL.rotation.x = sit ? -Math.PI / 2 : sw; legR.rotation.x = sit ? -Math.PI / 2 : -sw;
    armL.rotation.x = carry ? -1.2 : sit ? -0.9 : -sw * 0.8; armR.rotation.x = carry ? -1.2 : sit ? -0.9 : sw * 0.8;
    if (dig !== null) { const d = Math.sin(dig * 9); armR.rotation.x = -0.9 + d * 0.5; armL.rotation.x = -0.7 + d * 0.4; crouch = 0.12 + 0.06 * d; }
    if (point) armR.rotation.x = -1.5;
    body.position.y = sit ? -0.32 : walk !== null ? Math.abs(Math.sin(walk * 7)) * 0.05 - crouch : -crouch;
    legL.position.y = legR.position.y = sit ? 0.48 : 0.8 - crouch * 0.5;
    body.rotation.x = crouch * 0.6;
    return p;
  };
  return p;
}
