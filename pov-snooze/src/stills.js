// Checkpoint stills: name -> [t, options].
// options: noText, noHands, fx (override effects), cam(S) (a different camera, for looking at the set), fov
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const from = (p, at) => () => {
  const pos = V(...p), d = V(...at).sub(pos);
  return { pos, yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)), roll: 0 };
};
const SET = { noText: true, fov: 80, fx: { blur: 0, lids: 1, vignette: 0.25, sat: 1.05, dim: 0 } };

export const STILLS = {
  '01-frame-0': [0.0, {}],
  '02-slam-1-0.45s': [0.47, {}],
  '03-eyes-shut-1.7s': [1.7, {}],
  '04-alarm-2-2.6s': [2.6, {}],
  '05-slam-3-4.9s': [4.92, {}],
  '06-awake-7.2s': [7.2, {}],
  '07-lapse-first-days-8.6s': [8.6, {}],
  '08-lapse-christmas-9.4s': [9.4, {}],
  '09-lapse-year-10.5s': [10.5, {}],
  '10-hold-91-hours-11.8s': [11.8, {}],
  '11-decades-13.5s': [13.5, {}],
  '12-decades-15.3s': [15.3, {}],
  '13-reveal-8-months-17.1s': [17.1, {}],
  '14-reveal-tiles-19s': [19.0, {}],
  '15-question-23.5s': [23.5, {}],
  '16-last-frame-24.97s': [24.967, {}],
  '17-set-bedroom': [6.0, { ...SET, cam: from([0.6, 1.7, 0.6], [-1.5, 0.7, -1.7]) }],
};
