// The running order: for any moment t (seconds) this says where the camera is and how
// everything is posed. scene.js then draws that description. (Filled in at checkpoint 2.)
export function stateAt(t) {
  const lift = Math.min(1, t / 0.8);
  return { t, cam: { pos: [1.1, 1.62, 1.2], look: [-0.3, 1.42, 0.55], fov: 34 }, me: { lift }, glow: 1, dots: { on: t > 0.8 ? 1 : 0, spread: (t - 0.8) * 2 } };
}
