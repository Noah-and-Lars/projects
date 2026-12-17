// Checkpoint stills: name -> [t, options].
// options: noText, noHands, fx (override effects), cam(S) (a different camera, for looking at the set), fov
import * as THREE from 'three';
import { ROOM_AT } from './flat.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const from = (room, p, at) => () => {
  const o = V(...ROOM_AT[room]), pos = o.clone().add(V(...p)), d = o.clone().add(V(...at)).sub(pos);
  return { pos, yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), roll: 0 };
};
const SET = { noText: true, noHands: true, fov: 84, fx: { lids: 1, vignette: 0.25, sat: 1.05 } };

export const STILLS = {
  '01-title-grab-bar-0.1s': [0.1, {}],
  '02-bench-day1-1.4s': [1.4, {}],
  '03-set-gym-back': [12.0, { ...SET, cam: from('gym', [-0.5, 2.2, 4.2], [0.5, 1.0, -3]) }],
  '04-set-gym-front': [16.0, { ...SET, cam: from('gym', [1.5, 2.2, -3.8], [-0.5, 1.0, 3.5]) }],
  '05-pullup-hang-2.4s': [2.4, {}],
  '06-pullup-top-2.75s': [2.75, {}],
  '07-curl-4.1s': [4.1, {}],
  '08-month3-grind-6.6s': [6.6, {}],
  '09-bed-awake-9.0s': [9.0, {}],
  '10-twinge-10.75s': [10.75, {}],
  '11-board-13.2s': [13.2, {}],
  '12-board-circle-14.3s': [14.3, {}],
  '13-flex-15.5s': [15.5, {}],
  '14-look-down-legs-17.0s': [17.0, {}],
  '15-shadow-19.0s': [19.0, {}],
  '16-end-lines-22.5s': [22.5, {}],
  '17-reset-25.7s': [25.7, {}],
};
export const DEBUG = {
  'd1-bench-side': [1.4, { noText: true, fov: 60, cam: from('gym', [1.6, 1.2, 0.3], [0, 0.8, 0.2]) }],
  'd2-bench-side-0': [0.1, { noText: true, fov: 60, cam: from('gym', [1.6, 1.2, 0.3], [0, 0.8, 0.2]) }],
  'd3-pull-side': [2.75, { noText: true, fov: 60, cam: from('gym', [1.0, 1.8, -0.2], [2.6, 1.9, -1.0]) }],
  'd4-curl-side': [4.1, { noText: true, fov: 60, cam: from('gym', [-1.8, 1.6, 0.4], [-2.9, 1.2, -0.5]) }],
  'd5-payoff-side': [15.5, { noText: true, fov: 60, cam: from('gym', [0.6, 1.5, 4.5], [-1.05, 1.2, 3.4]) }],
};
