// Checkpoint stills: name -> [t, options].
// options: noText, noHands, fx (override effects), cam(S) (a different camera, for looking at the set), fov
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// a visitor's camera standing in a corner (to show the whole set)
const from = (p, at) => () => {
  const pos = V(...p), d = V(...at).sub(pos);
  return { pos, yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), roll: 0 };
};
const SET = { noText: true, noHands: true, fov: 85, fx: { blur: 0, wobble: 0, hue: 0, lids: 1, vignette: 0.2, sat: 1.05, red: 0, tint: 0, glare: 0, white: 0 } };

export const STILLS = {
  '01-frame-0.2': [0.2, {}],
  '02-title-0.8s': [0.8, {}],
  '03-curtains-1.4s': [1.4, {}],
  '04-shut-2.0s': [2.0, {}],
  '05-lapse-3.6s': [3.6, {}],
  '06-night-7s': [7.0, {}],
  '07-pale-11s': [11.0, {}],
  '08-cramped-14s': [14.0, {}],
  '09-cramped-15.8s': [15.8, {}],
  '10-reach-16.9s': [16.9, {}],
  '11-open-17.6s': [17.6, {}],
  '12-white-18.4s': [18.4, {}],
  '13-set-day90': [7.0, { ...SET, cam: from([-1.7, 2.1, 2.2], [0.8, 0.4, -1.6]) }],
  '14-set-day364': [14.0, { ...SET, cam: from([1.8, 2.1, -2.2], [-0.6, 0.4, 1.8]) }],
};
