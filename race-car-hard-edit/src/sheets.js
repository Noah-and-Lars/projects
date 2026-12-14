// Model sheets: fixed views of every model, used to check them before any timing exists.
//   node tools/render.js sheets   ->   out/sheets/*.png
import { GRID1, BOX } from './track.js';

const onGrid = [GRID1.x, 0, GRID1.z], inBox = [BOX.x, 0, BOX.z];
const car = (set = {}, o = {}) => ({ pos: [0, 0, 0], rot: [0, 0, 0], set: { wheel: { gear: 3, speed: 182, lights: 0.6 }, ...set }, ...o });
const cam = (pos, look, fov = 34, roll = 0, near = 0.3) => ({ pos, look, fov, roll, near });
export const SHEETS = [
  // ---- the car ----
  { name: '01-car-front-quarter', car: car(), scroll: onGrid, cam: cam([5.2, 1.5, 3.6], [0.2, 0.35, 0], 38) },
  { name: '02-car-side-high', car: car(), scroll: onGrid, cam: cam([-1.5, 4.5, 7.5], [0.0, 0.2, 0], 40) },
  { name: '03-car-rear-quarter', car: car({ drs: 1 }), scroll: onGrid, cam: cam([-5.0, 1.6, -3.2], [-0.6, 0.4, 0], 38) },
  { name: '04-car-top', car: car(), scroll: onGrid, cam: cam([0.01, 9, 0], [0, 0, 0], 40, 90) },
  { name: '05-car-nose-low', car: car({ steer: 0.25 }), scroll: onGrid, cam: cam([4.6, 0.35, 1.0], [1.2, 0.35, 0], 42) },
  { name: '06-cutaway-power-unit', car: car({ engine: 0.6, turboHeat: 0.5 }), xray: 1, scroll: onGrid, cam: cam([0.6, 2.4, 3.4], [-0.9, 0.3, 0], 38, 0, 0.1), tol: 0.08 },
  { name: '07-engine-pistons', car: car({ engine: 1.2, turboHeat: 0.5 }, { skin: 0 }), scroll: onGrid, cam: cam([-0.72, 0.62, -1.3], [-0.72, 0.38, 0], 38, -90, 0.05), tol: 0.03 },
  { name: '08-turbo-gearbox', car: car({ engine: 2.0, turboHeat: 0.7 }, { skin: 0 }), scroll: onGrid, cam: cam([-0.75, 1.2, 1.35], [-1.5, 0.35, 0], 40, 0, 0.05), tol: 0.03 },
  { name: '09-brake-glowing', car: car({ heat: 0.9 }), scroll: onGrid, cam: cam([2.35, 0.62, 0.3], [1.7, 0.36, 0.72], 50, 0, 0.05), tol: 0.03 },
  { name: '10-brake-cool-no-tyre', car: car({ heat: 0.0, bare: [1] }), scroll: onGrid, cam: cam([2.7, 0.7, 1.8], [1.7, 0.36, 0.7], 34, 0, 0.05), tol: 0.03 },
  { name: '11-steering-wheel', car: car({ wheel: { gear: 6, speed: 287, lights: 0.73 } }), scroll: onGrid, cam: cam([0.36, 0.76, 0.0], [0.86, 0.6, 0], 48, 0, 0.02), tol: 0.01 },
  { name: '12-steering-wheel-shift', car: car({ wheel: { gear: 7, speed: 312, lights: 1, flash: true } }), scroll: onGrid, cam: cam([0.36, 0.76, 0.0], [0.86, 0.6, 0], 48, 0, 0.02), tol: 0.01 },
  { name: '13-cockpit-halo', car: car(), scroll: onGrid, cam: cam([-0.6, 1.9, 1.0], [0.55, 0.6, 0], 40, 0, 0.05), tol: 0.05 },
  // ---- people ----
  { name: '14-driver', scroll: inBox, people: [{ kind: 'driver', x: -0.6, z: 0, ry: 20 }, { kind: 'driver', x: 0.6, z: 0, ry: -70 }], cam: cam([0, 1.2, 5.0], [0, 1.0, 0], 34) },
  { name: '15-crew-lineup', scroll: inBox, people: [
    { kind: 'crew', x: -1.6, z: 0, ry: 0 }, { kind: 'crewY', x: -0.55, z: 0, ry: 0 }, { kind: 'chief', x: 0.55, z: 0, ry: 0 }, { kind: 'crew', x: 1.6, z: 0, ry: 0, kneel: true, handR: [0.02, 0.4, 0.42], handL: [-0.14, 0.5, 0.45] },
  ], cam: cam([0.3, 1.4, 11.0], [0.3, 0.9, 0], 34) },
  { name: '16-pit-crew-ready', car: car({ heat: 0.4 }), crew: { ph: -1 }, scroll: inBox, release: 'red', cam: cam([7.5, 6.5, 6.0], [0.0, 0.2, 0], 42) },
  { name: '17-pit-crew-mid-change', car: car({ heat: 0.3 }), crew: { ph: 0.42 }, scroll: inBox, release: 'red', cam: cam([3.5, 3.2, 6.2], [0.0, 0.4, 0.4], 42) },
  { name: '18-pit-gunner-close', car: car({ heat: 0.3 }), crew: { ph: 0.15 }, scroll: inBox, cam: cam([3.6, 1.4, 3.6], [1.6, 0.5, 1.4], 42, 0, 0.1), tol: 0.1 },
  { name: '19-pit-box-and-garage', car: car(), crew: { ph: -1 }, scroll: inBox, release: 'green', cam: cam([10, 2.6, 8], [-1, 1.5, -4], 48) },
  { name: '19b-pit-crew-from-above', car: car(), crew: { ph: -1 }, scroll: inBox, cam: cam([0.01, 13, 0.5], [0, 0, 0.5], 40, 90) },
  // ---- the circuit ----
  { name: '20-start-lights-3', car: car(), scroll: onGrid, lights: 3, cam: cam([-6, 1.8, 0.9], [10, 3.4, 1.8], 46) },
  { name: '21-start-lights-out-launch', car: car({ spin: 2 }), scroll: [GRID1.x + 2, 0, GRID1.z], lights: 0, skid: 1, cam: cam([-6, 1.8, 0.9], [10, 3.4, 1.8], 46) },
  { name: '21b-launch-at-camera', car: car({ spin: 2 }), scroll: [GRID1.x + 6, 0, GRID1.z], skid: 1, cam: cam([5.5, 0.45, 0.4], [0, 0.5, 0], 46) },
  { name: '22-main-straight', car: car({ drs: 1 }), scroll: [120, 0, 1], cam: cam([6, 2.6, -6.5], [-2, 1.2, 4], 50) },
  { name: '23-grandstand-side', car: car(), scroll: [60, 0, 2], cam: cam([3, 1.2, -6], [0, 2.5, 12], 52) },
  { name: '24-kerb-and-barrier', car: car(), scroll: [80, 0, 5.4], cam: cam([2.5, 0.6, -3.5], [0, 0.5, 4], 50) },
];
