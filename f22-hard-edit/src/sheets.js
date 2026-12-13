// Model sheets: fixed views of each model, used to check them before any timing exists.
//   node tools/render.js sheets   ->   out/sheets/*.png
const jet = (ctl = {}, rot = [0, 0, 0]) => ({ pos: [0, 0, 0], rot, ctl });
export const SHEETS = [
  { name: 'jet-front-quarter', jet: jet({ ab: 0 }), cam: { pos: [34, 12, 26], look: [0, 0, 0], fov: 30, roll: 35 } },
  { name: 'jet-top', jet: jet({}, [0, 0, 0]), cam: { pos: [0.01, 50, 0], look: [0, 0, 0], fov: 30 } },
  { name: 'jet-side', jet: jet({ ab: 1 }), cam: { pos: [-2, 1, 52], look: [-2, 0, 0], fov: 30, roll: 55 } },
  { name: 'jet-rear-afterburner', jet: jet({ ab: 1, vector: 0.8, pitch: 0.8 }), cam: { pos: [-30, 9, 10], look: [-6, 0, 0], fov: 32 } },
  { name: 'jet-controls', jet: jet({ roll: 1, yaw: 1, flap: 1, vapour: 1 }), cam: { pos: [-22, 24, -8], look: [-2, 0, 0], fov: 34 } },
  { name: 'jet-belly-bay-open', jet: jet({ door: 1, push: 1 }), cam: { pos: [0.01, -30, 0], look: [0, 0, 0], fov: 34 }, light: [0.3, -0.7, 0.5] },
  { name: 'bay-close', jet: jet({ door: 1, push: 0.6 }), cam: { pos: [6.5, -5.5, 4.2], look: [1.4, -0.9, 0], fov: 34 }, light: [0.3, -0.7, 0.5] },
  { name: 'missile-skin', missile: { pos: [0, 0, 0], scale: 8, burn: 1 }, cam: { pos: [6, 6, 30], look: [-3, 0, 0], fov: 30, roll: 58 }, tol: 0.2 },
  { name: 'missile-cutaway', missile: { pos: [0, 0, 0], scale: 8, burn: 1, skin: 0, steer: [0.4, 0] }, cam: { pos: [2, 5, 30], look: [0, 0, 0], fov: 28, roll: 62 }, tol: 0.2 },
  { name: 'missile-nose', missile: { pos: [0, 0, 0], scale: 8, skin: 0, gimbal: [0.3, 0.2] }, cam: { pos: [10, 2, 9], look: [10.5, 0, 0], fov: 30 }, tol: 0.1 },
  { name: 'missile-tail', missile: { pos: [0, 0, 0], scale: 8, skin: 0, burn: 1, steer: [0.5, 0.2] }, cam: { pos: [-12, 3, 9], look: [-12.5, 0, 0], fov: 34 }, tol: 0.1 },
  { name: 'drone', drone: { pos: [0, 0, 0] }, cam: { pos: [9, 4, 11], look: [0, 0, 0], fov: 30 } },
  { name: 'engine-whole', engine: { rot: [0, 0, 90], ab: 0, flow: 0.3 }, cam: { pos: [0, 0, 62], look: [0, -1, 0], fov: 34 }, nearClouds: false },
  { name: 'engine-afterburner', engine: { rot: [0, 0, 90], ab: 1, flow: 0.6 }, cam: { pos: [6, -8, 40], look: [0, -9, 0], fov: 34 }, nearClouds: false },
  { name: 'engine-front', engine: { rot: [0, 0, 90], flow: 0.1 }, cam: { pos: [3, 9, 22], look: [0, 8, 0], fov: 34 }, nearClouds: false },
  { name: 'engine-burner', engine: { rot: [0, 0, 90], flow: 0.8 }, cam: { pos: [2, 0, 18], look: [0, -0.5, 0], fov: 34 }, nearClouds: false },
  { name: 'cockpit', cockpit: { rot: [0, 0, 0], stick: [0, 0] }, cam: { pos: [-9, 11.5, 5.5], look: [3, 5.6, 0.6], fov: 50 } },
  { name: 'cockpit-banked', cockpit: { rot: [35, 0, 8], stick: [0.9, 0.5] }, cam: { pos: [-1.2, 7.0, 1.0], look: [4.4, 4.9, 0.5], fov: 64 } },
  { name: 'cockpit-stick', cockpit: { rot: [0, 0, 0], stick: [-0.8, 0.6] }, cam: { pos: [-1.2, 7.6, 6.2], look: [1.6, 4.9, 2.1], fov: 40 } },
  { name: 'cockpit-hud', cockpit: { rot: [-20, 0, 5], stick: [0, 0] }, cam: { pos: [-0.6, 6.9, 0.0], look: [5.2, 6.85, 0], fov: 46 } },
];
