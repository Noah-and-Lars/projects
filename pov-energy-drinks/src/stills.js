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
const SET = { noText: true, noHands: true, fov: 80, fx: { blur: 0, wobble: 0, hue: 0, lids: 1, vignette: 0.25, sat: 1.05, red: 0 } };

export const STILLS = {
  '01-frame-0': [0, {}],
  '02-title-0.6s': [0.6, {}],
  '03-grab-1.2s': [1.2, {}],
  '04-drinking-1.8s': [1.8, {}],
  '05-fast-3.6s': [3.6, {}],
  '06-stamp-4.7s': [4.7, {}],
  '07-set-kitchen': [16.5, { ...SET, cam: from('kitchen', [-0.4, 1.85, 1.4], [1.2, 0.8, -1.3]) }],
  '08-week2-8s': [8.0, {}],
  '09-brushing-11.6s': [11.6, {}],
  '10-thin-arm-13.8s': [13.8, {}],
  '11-bin-16.5s': [16.5, {}],
  '12-headache-17.9s': [17.9, {}],
  '13-sleepy-19.2s': [19.2, {}],
  '14-better-21.8s': [21.8, {}],
  '15-warning-23s': [23.0, {}],
  '16-set-bedroom': [8.0, { ...SET, cam: from('bed', [1.55, 1.85, 1.9], [-0.55, 0.55, -1.3]) }],
};
