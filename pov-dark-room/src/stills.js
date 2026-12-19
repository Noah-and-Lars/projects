// Checkpoint stills: name -> [t, options].  options: noText, noHands, fx, cam(S), fov
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const from = (p, at) => () => { const pos = V(...p), d = V(...at).sub(pos); return { pos, yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), roll: 0 }; };
const SET = { noText: true, noHands: true, fov: 90 };
export const STILLS = {
  '01-click-0.2s': [0.2, {}],
  '02-title-0.9s': [0.9, {}],
  '03-mark-2.3s': [2.3, {}],
  '04-lapse-5.0s': [5.0, {}],
  '05-fast-7.4s': [7.4, {}],
  '06-awake-10.0s': [10.0, {}],
  '07-lapse2-12.6s': [12.6, {}],
  '08-count-13.9s': [13.9, {}],
  '09-turn-15.2s': [15.2, {}],
  '10-door-15.9s': [15.9, {}],
  '11-reveal-17.4s': [17.4, {}],
  '12-set-wide': [17.4, { ...SET, cam: from([-1.0, 1.7, 1.2], [0.4, 0.8, -0.6]) }],
};
