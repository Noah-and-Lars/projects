// Checkpoint stills: name -> [t, options].
// options: noText, noHands, see (show the road even while the eyes are shut), guides (mark the no-text zones), cam(S)
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const G = { guides: true };
export const STILLS = {
  '01-title-frame-0': [0, G],
  '02-driving-1.2s': [1.2, G],
  '03-tickle-2.6s': [2.6, G],
  '04-ah-brake-lights-5.0s': [5.0, G],
  '05-AHHH-6.2s': [6.2, G],
  '06-choo-6.7s': [6.7, G],
  '07-counter-starts-8.5s': [8.5, G],
  '08-counter-follow-12.4s': [12.4, G],
  '09-counter-28m-14.5s': [14.5, G],
  '10-eyes-open-15.15s': [15.15, G],
  '11-braking-16.0s': [16.0, G],
  '12-payoff-near-miss-17.0s': [17.0, G],
  '13-car-lengths-20.0s': [20.0, G],
  '14-question-22.5s': [22.5, G],
  '15-last-frame-24.97s': [24.967, G],
  '16-set-from-outside': [2.0, { noText: true, noHands: false, cam: () => ({ pos: V(4.5, 3.2, 6), yaw: 0.55, pitch: -0.22, roll: 0 }) }],
  '17-truck-close-blind-view': [10.0, { noText: true, see: true, fx: { lids: 1, blur: 0 } }],
};
