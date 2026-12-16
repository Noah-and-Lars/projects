import * as THREE from 'three';
// Checkpoint stills: name -> [t, options].
// options: noText, clean (no grain/glitch), fov, cam(S) (a different camera), light (kitchen light overrides)
export const STILLS = {
  // the monster sheet (step 1)
  'm1-peephole-face-17.0s': [17.0, {}],
  'm2-peephole-smile-stretched-18.4s': [18.4, {}],
  'm3-wall-shadow-hand-in-mouth-12.6s': [12.6, {}],
  'm4-wall-shadow-hand-shorter-15.0s': [15.0, {}],
  'm5-reflection-in-phone-27.0s': [27.0, {}],
  'm6-opening-frame-0.5s': [0.5, {}],
  'm7-jump-scare-27.6s': [27.6, {}],
  'm8-frozen-stare-28.5s': [28.5, {}],
  'm9-eyes-after-end-card-32.3s': [32.3, {}],
  'm0-hidden-in-the-corner-4.0s': [4.0, {}],
  // debug: what the yard light sees (the shadow's shape), and the raw reflection
  'x1-from-the-yard-light-12.6s': [12.6, { noText: true, clean: true, fov: 30, cam: () => { const p = [-0.8, 2.1, 8.6], a = [-0.9, 1.6, 2.9]; const d = [a[0] - p[0], a[1] - p[1], a[2] - p[2]]; return { pos: new THREE.Vector3(...p), yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])), roll: 0 }; } }],
  'x3-peephole-without-lens-17.0s': [17.0, { noText: true, clean: true, noPeep: true }],
  'x2-raw-reflection-27.0s': [27.0, { noText: true, clean: true, debugRefl: true }],
  // the other shots
  's1-dinner-for-four-3.5s': [3.5, {}],
  's2-phone-rings-6.4s': [6.4, {}],
  's3-mom-calling-8.5s': [8.5, {}],
  's4-backing-away-22.5s': [22.5, {}],
  's5-own-number-24.6s': [24.6, {}],
  's6-end-card-31.0s': [31.0, {}],
};
