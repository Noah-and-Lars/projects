// Checkpoint stills: name -> [t, options].
// options: noText, noHands, fx (override effects), cam(S) (a different camera, for looking at the set), fov, light
import * as THREE from 'three';
import { ROOM_AT } from './flat.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// a visitor's camera standing somewhere in a set (to look at the whole set)
const from = (room, p, at) => () => {
  const o = V(...ROOM_AT[room]), pos = o.clone().add(V(...p)), d = o.clone().add(V(...at)).sub(pos);
  return { pos, yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), roll: 0 };
};
const SET = { noText: true, noHands: true, fov: 80, fx: { lids: 1, vignette: 0.2 } };

export const STILLS = {
  '01-title-thud-0.1s': [0.1, {}],
  '02-phone-home-alone-2.6s': [2.6, {}],
  '03-creak-4.3s': [4.3, {}],
  '04-torch-button-5.85s': [5.85, {}],
  '05-torch-on-6.3s': [6.3, {}],
  '06-grab-racket-7.62s': [7.62, {}],
  '07-armed-8.2s': [8.2, {}],
  '08-door-open-8.9s': [8.9, {}],
  '09-top-of-stairs-9.3s': [9.3, {}],
  '10-stairs-11.5s': [11.5, {}],
  '11-stairs-flicker-13.0s': [13.0, {}],
  '12-bottom-14.6s': [14.6, {}],
  '13-fridge-door-15.3s': [15.3, {}],
  '14-shadow-15.9s': [15.9, {}],
  '15-clang-16.45s': [16.45, {}],
  '16-pan-16.8s': [16.8, {}],
  '17-on-three-17.6s': [17.6, {}],
  '18-reveal-18.4s': [18.4, {}],
  '19-biscuit-19.2s': [19.2, {}],
  '20-my-pizza-20.6s': [20.6, {}],
  '21-chewing-22.2s': [22.2, {}],
  '22-prompt-23.6s': [23.6, {}],
  '23-loop-24.8s': [24.8, {}],
  '30-set-bedroom': [3.0, { ...SET, cam: from('bed', [-1.6, 2.0, -2.0], [0.8, 0.6, 1.6]) }],
  '31-set-kitchen': [16.0, { ...SET, cam: from('house', [-1.3, 2.0, 1.5], [0.9, 0.9, -1.3]) }],
  '32-set-cat-close': [19.0, { ...SET, cam: from('house', [0.4, 1.3, -0.5], [1.0, 1.1, -1.4]) }],
  '33-set-stairs': [10.0, { ...SET, cam: from('house', [0.0, 4.3, 6.8], [0.0, 1.0, 2.0]) }],
};
