// Checkpoint stills: name -> [t, options].
// options: noText, noHands, guides (mark the no-text zones), fx (override eye effects), cam(S) (another camera)
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const G = { guides: true };
export const STILLS = {
  '01-title-frame-0': [0, G],
  '02-tickle-2.2s': [2.2, G],
  '03-everyone-looks-4.0s': [4.0, G],
  '04-choo-1-5.45s': [5.45, G],
  '05-papers-flying-6.0s': [6.0, G],
  '06-hair-flat-7.5s': [7.5, G],
  '07-choo-2-door-9.75s': [9.75, G],
  '08-teacher-walks-11.5s': [11.5, G],
  '09-choo-3-roll-12.9s': [12.9, G],
  '10-from-the-back-14.5s': [14.5, G],
  '11-banner-17.0s': [17.0, G],
  '12-tissues-shaking-18.5s': [18.5, G],
  '13-fact-20.5s': [20.5, G],
  '14-question-22.5s': [22.5, G],
  '15-tickle-again-teacher-ducks-24.3s': [24.3, G],
  '16-set-overview': [7.0, { noText: true, noHands: true, fx: { lids: 1, blur: 0, vignette: 0.1 }, cam: () => ({ pos: V(3.3, 2.7, 4.6), yaw: 0.55, pitch: -0.32, roll: 0 }) }],
};
