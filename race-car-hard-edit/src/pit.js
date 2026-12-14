// The pit stop crew: 20 people round the car, each with one job. Everything here is in the car's own
// space (car faces +x, its left side is -z). crewAt(ph) gives every person's pose and the loose things
// (jacks, wheels) for a moment of the stop:
//   ph < 0     waiting, ready in position (the freeze frame)
//   0 .. 1     the stop itself, about 2 seconds: jacks up, wheels off, wheels on, jacks down
// Jobs: per wheel a gunner (kneels with the wheel gun), an "off" (pulls the old wheel), an "on" (fits the new one);
// a front and a rear jack; two holding the car steady; two at the front wing; the chief who gives the go;
// and one with a fire extinguisher.
import { WHEELS, WHEEL } from './car.js';
import { clamp01, smooth, lerp } from './geo.js';

const DEGR = 180 / Math.PI;
const face = (dx, dz) => Math.atan2(dx, dz) * DEGR;               // ry (degrees) so the person's +z points along (dx, dz)
/** a car-space point -> a person's own space (person at p = [x, z], turned ry degrees) */
function local(p, ry, q) {
  const a = -ry / DEGR, dx = q[0] - p[0], dz = q[2] - p[1];
  return [dx * Math.cos(a) + dz * Math.sin(a), q[1], -dx * Math.sin(a) + dz * Math.cos(a)];
}
const ph01 = (ph, a, b) => smooth((ph - a) / (b - a));
export const LIFT = 0.1;          // how far the jacks lift the car

export function crewAt(ph) {
  const people = [], wheels = [], jacks = [];
  const going = ph >= 0, P = Math.max(0, ph);
  const lift = going ? LIFT * (ph01(P, 0.03, 0.1) - ph01(P, 0.76, 0.84)) : 0;
  const hubY = WHEEL.r + lift;
  const wheelsOn = [1, 1, 1, 1];
  WHEELS.forEach((W, i) => {
    const s = Math.sign(W.z), out = Math.abs(W.z) + W.w;            // outer face of the tyre, from the middle
    const fwd = W.front ? 1 : -1;
    // the gunner kneels square to the wheel, gun on the nut
    const gp = [W.x, s * (out + 0.72)], gry = face(0, -s);
    const gunIn = going ? 1 - ph01(P, 0.2, 0.26) + ph01(P, 0.56, 0.6) : 1;      // pulls the gun back while the wheel is swapped
    const gunZ = 0.42 + 0.1 * gunIn;
    const gun = { pos: [0, hubY, gunZ], rot: [0, 0, 0] };
    people.push({ kind: 'crew', x: gp[0], z: gp[1], ry: gry, kneel: true, lean: 0.25, handR: [0.02, hubY - 0.12, gunZ - 0.06], handL: [-0.14, hubY, gunZ + 0.02], gun });
    // old wheel: off the car and pulled out sideways, then carried away to the side
    const offT = going ? ph01(P, 0.24, 0.42) : 0;
    const off = offT > 0;
    if (off) wheelsOn[i] = 0;
    const newIn = going ? ph01(P, 0.36, 0.55) : 0;
    if (newIn >= 0.999) wheelsOn[i] = 1;
    const ow = [W.x - fwd * 0.0 + fwd * 0.9 * offT, hubY - 0.05 * offT, W.z + s * 0.7 * offT];
    if (off) wheels.push({ pos: ow, rot: [0, 0, 0], w: W.w });
    const op = [W.x + fwd * 0.75, s * (out + 0.45)], ory = face(-fwd * 0.6, -s);
    const oHand = off ? ow : [W.x + fwd * 0.18, hubY + 0.3, W.z + s * 0.02];
    people.push({ kind: 'crew', x: op[0], z: op[1], ry: ory, crouch: 0.45, handL: local(op, ory, [oHand[0] - 0.12, oHand[1] + 0.2, oHand[2] - s * 0.05]), handR: local(op, ory, [oHand[0] + 0.12, oHand[1] + 0.2, oHand[2] + s * 0.05]) });
    // new wheel: held ready by the "on", pushed onto the hub
    if (newIn < 0.999) {
      const nw = [W.x - fwd * 0.9 * (1 - newIn), hubY, W.z + s * 0.75 * (1 - newIn)];
      wheels.push({ pos: nw, rot: [0, 0, 0], w: W.w });
      const np = [W.x - fwd * 0.75, s * (out + 0.5)], nry = face(fwd * 0.6, -s);
      people.push({ kind: 'crew', x: np[0] + -fwd * 0.0, z: np[1] - s * 0.2 * newIn, ry: nry, crouch: 0.45, handL: local(np, nry, [nw[0] - 0.14, nw[1] + 0.2, nw[2] - s * 0.05]), handR: local(np, nry, [nw[0] + 0.14, nw[1] + 0.2, nw[2] + s * 0.05]) });
    } else {
      const np = [W.x - fwd * 0.7, s * (out + 0.35)], nry = face(fwd * 0.6, -s);
      people.push({ kind: 'crew', x: np[0], z: np[1], ry: nry, crouch: 0.35, handL: null, handR: null });
    }
  });
  // front jack: in front of the nose, cradle under the nose tip; rear jack behind the crash structure
  for (const [sx, cx, cy] of [[1, 3.02, 0.13], [-1, -2.52, 0.2]]) {
    const px = cx + sx * 1.45, ry = face(-sx, 0);
    const pull = lift / LIFT;                                         // leaning on the handle lifts the cradle
    const jackRot = [0, ry, 0];
    jacks.push({ pos: [cx, cy + lift, 0], rot: jackRot, tilt: -0.25 * pull });
    const handle = [cx + sx * 1.3, 0.78 + cy - 0.35 * pull, 0];
    people.push({ kind: 'crewY', x: px, z: 0, ry, lean: 0.15 + 0.35 * pull, crouch: 0.1 + 0.2 * pull, handL: local([px, 0], ry, [handle[0], handle[1], -0.18]), handR: local([px, 0], ry, [handle[0], handle[1], 0.18]) });
  }
  // two holding the car steady at the sides of the cockpit
  for (const s of [-1, 1]) {
    const p = [0.35, s * 1.15], ry = face(0, -s);
    people.push({ kind: 'crew', x: p[0], z: p[1], ry, crouch: 0.15, lean: 0.3, handL: local(p, ry, [0.15, 0.62 + lift, s * 0.62]), handR: local(p, ry, [0.6, 0.62 + lift, s * 0.62]) });
  }
  // two at the front wing (ready to change its angle if asked)
  for (const s of [-1, 1]) {
    const p = [2.75, s * 1.55], ry = face(0, -s);
    people.push({ kind: 'crew', x: p[0], z: p[1], ry, kneel: true, lean: 0.2, handL: local(p, ry, [2.6, 0.3, s * 1.0]), handR: local(p, ry, [2.9, 0.3, s * 1.0]) });
  }
  // the chief at the front left: watches, then waves the car out
  const go = going ? ph01(P, 0.82, 0.9) : 0;
  const cp = [4.2, -2.1], cry = face(-0.6, 0.8);
  people.push({ kind: 'chief', x: cp[0], z: cp[1], ry: cry, look: -0.1, handL: [-0.25, 0.95, 0.2], handR: [0.3, lerp(1.15, 2.1, go), lerp(0.35, 0.25, go)] });
  // a fire extinguisher behind the car on the right
  const fp = [-3.6, 2.4], fry = face(0.7, -0.7);
  people.push({ kind: 'crew', x: fp[0], z: fp[1], ry: fry, handL: [-0.15, 0.9, 0.35], handR: [0.15, 0.75, 0.3], ext: true });
  // the release: the front jack is pulled out to the left and everyone on the right steps back, so the car's path is clear
  const clear = going ? ph01(P, 0.86, 0.93) : 0;
  if (clear > 0) {
    const fj = people.find((p) => p.kind === 'crewY' && p.x > 3);
    if (fj) { fj.z -= 2.2 * clear; jacks[0].pos[2] -= 2.2 * clear; jacks[0].pos[0] += 0.8 * clear; fj.x += 0.8 * clear; }
    for (const p of people) {
      if (p.z > 0.5) p.z += 0.9 * clear; else if (p.z < -0.5 && p !== fj) p.z -= 0.6 * clear;
      if (clear > 0.5 && p !== fj && !p.gun && p.kind !== 'chief' && !p.ext) { p.handL = null; p.handR = null; }       // hands off the car
    }
  }
  return { people, wheels, jacks, lift, wheelsOn };
}
