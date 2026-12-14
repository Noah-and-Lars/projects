// Checkpoint stills: name -> [t, options].
// options: noText, noHands, fx (override effects), cam(S) (a different camera, for looking at the set), fov
import * as THREE from 'three';
import { ROOM_AT } from './flat.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// a visitor's camera standing in a corner of a room (to show the whole set)
const from = (room, p, at) => () => {
  const o = V(...ROOM_AT[room]), pos = o.clone().add(V(...p)), d = o.clone().add(V(...at)).sub(pos);
  return { pos, yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), roll: 0 };
};
const SET = { noText: true, noHands: true, fov: 80, fx: { blur: 0, wobble: 0, hue: 0, lids: 1, vignette: 0.25, sat: 1.05 } };

export const STILLS = {
  '01-title-frame-0.4s': [0.4, {}],
  '02-hands-holding-phone-alarm-1.0s': [1.0, {}],
  '03-set-bedroom': [16.2, { ...SET, cam: from('bed', [1.55, 1.85, 1.9], [-0.55, 0.55, -1.3]) }],
  '04-set-kitchen': [9.0, { ...SET, cam: from('kitchen', [-1.35, 1.85, 1.45], [0.45, 0.95, -1.3]) }],
  '05-set-bathroom': [11.2, { ...SET, noProps: true, cam: from('bath', [0.95, 1.85, 1.25], [-0.35, 0.85, -1.0]) }],
  '06-coffee-day1-2.5s': [2.5, {}],
  '07-hands-holding-mug-2.75s': [2.75, {}],
  '08-cereal-in-fridge-day3-9.0s': [9.0, {}],
  '09-steamed-mirror-day5-11.5s': [11.5, {}],
  '10-microsleep-eyelids-12.85s': [12.85, {}],
  '11-woke-up-sitting-14.5s': [14.5, {}],
  '12-lamp-waving-day7-17.75s': [17.75, {}],
  '13-waving-back-19.05s': [19.05, {}],
  '14-face-into-pillow-21.9s': [21.9, {}],
  '15-end-card-25s': [25.0, {}],
};
