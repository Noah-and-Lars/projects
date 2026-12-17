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
  '01-title-growl-0.0s': [0, {}],
  '02-growl-0.6s': [0.6, {}],
  '03-hallway-1.3s': [1.3, {}],
  '04-creak-freeze-1.65s': [1.65, {}],
  '05-parents-door-2.6s': [2.6, {}],
  '06-stairs-3.2s': [3.2, {}],
  '07-creak-4.5s': [4.5, {}],
  '08-creeeak-5.4s': [5.4, {}],
  '09-plate-6.2s': [6.2, {}],
  '10-plate-in-6.8s': [6.8, {}],
  '11-door-shut-7.3s': [7.3, {}],
  '12-press-0-7.75s': [7.75, {}],
  '13-start-8.3s': [8.3, {}],
  '14-hover-9.4s': [9.4, {}],
  '15-hum-10.5s': [10.5, {}],
  '16-follow-window-12.0s': [12.0, {}],
  '17-display-13.3s': [13.3, {}],
  '18-finger-14.6s': [14.6, {}],
  '19-ready-15.6s': [15.6, {}],
  '20-lunge-16.5s': [16.5, {}],
  '21-beep-16.84s': [16.84, {}],
  '22-beep3-17.75s': [17.75, {}],
  '23-grab-18.6s': [18.6, {}],
  '24-turn-19.5s': [19.5, {}],
  '25-lights-20.7s': [20.7, {}],
  '26-slippers-21.6s': [21.6, {}],
  '27-whos-up-22.3s': [22.3, {}],
  '28-prompt-23.8s': [23.8, {}],
  '29-loop-24.8s': [24.8, {}],
  '30-set-bedroom': [0.5, { ...SET, cam: from('bed', [-1.6, 2.0, -2.0], [0.8, 0.6, 1.6]) }],
  '31-set-kitchen': [8.5, { ...SET, cam: from('house', [-1.3, 2.0, 1.5], [0.9, 0.9, -1.3]) }],
  '32-set-microwave-open': [6.5, { ...SET, cam: from('house', [0.3, 1.5, -0.4], [0.74, 1.05, -1.4]) }],
  '33-set-stairs-lit': [22.0, { ...SET, cam: from('house', [0.0, 1.5, 0.4], [0.0, 2.4, 5.5]) }],
  '34-set-hallway': [1.5, { ...SET, cam: from('house', [0.0, 4.6, 9.4], [0.0, 2.8, 6.0]) }],
};
