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
  '01-title-frame-0': [0.0, {}],
  '02-hour1-jump-0.6s': [0.6, {}],
  '03-set-bedroom': [16.2, { ...SET, cam: from('bed', [1.55, 1.85, 1.9], [-0.55, 0.55, -1.3]) }],
  '04-h12-can-open-1.7s': [1.7, {}],
  '05-h12-drink-2.5s': [2.5, {}],
  '06-h12-shaky-hand-4.5s': [4.5, {}],
  '07-h24-reach-6.9s': [6.9, {}],
  '08-h24-missed-7.5s': [7.5, {}],
  '09-h24-fact-8.6s': [8.6, {}],
  '10-microsleep-9.7s': [9.7, {}],
  '11-h48-melting-phone-12.3s': [12.3, {}],
  '12-h48-shadow-13.4s': [13.4, {}],
  '12b-follow-tag-8.5s': [8.5, {}],
  '12c-h48-fact-15.2s': [15.2, {}],
  '13-h48-shadow-looks-15.3s': [15.3, {}],
  '14-h72-you-wave-16.4s': [16.4, {}],
  '15-h72-lamp-waves-17.0s': [17.0, {}],
  '16-dont-try-this-17.8s': [17.8, {}],
  '17-loop-fade-18.85s': [18.85, {}],
};
