// Puts a shot state (shots.js) onto the 3D world and renders it: which place shows, fog, lights, the
// clock, the monster and its drawn face, your hands and the phone, the reflection in the phone's dark
// window (a second camera looking back at you), and the peephole's fish-eye lens.
import * as THREE from 'three';
import { buildHouse } from './house.js';
import { buildMonster } from './monster.js';
import { createFacePrint } from './faceprint.js';
import { buildHands, drawLCD, SELF_LAYER, HS } from './hands.js';
import { camQ } from './shots.js';

export function buildStage(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#000000');
  scene.fog = new THREE.FogExp2('#000000', 0.05);
  const camera = new THREE.PerspectiveCamera(72, 1080 / 1920, 0.02, 120);
  camera.rotation.order = 'YXZ';
  const house = buildHouse(scene);
  const face = createFacePrint(renderer);
  const mon = buildMonster(scene, face);
  const hands = buildHands(scene);
  const ph = hands.phone;

  // the reflection: rendered from the phone, looking back at you
  const reflRT = new THREE.WebGLRenderTarget(420, 560, { samples: 4 });
  reflRT.texture.colorSpace = THREE.NoColorSpace;
  const reflCam = new THREE.PerspectiveCamera(84, HS.scr.w / HS.scr.h, 0.02, 30);
  reflCam.layers.enable(SELF_LAYER);
  ph.mat.uniforms.refl.value = reflRT.texture;

  // the peephole: render wide into a texture, then bend it into a fish-eye circle
  const peepRT = new THREE.WebGLRenderTarget(1080, 1920, { samples: 4 });
  peepRT.texture.colorSpace = THREE.NoColorSpace;
  const post = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const peepMat = new THREE.ShaderMaterial({
    uniforms: { src: { value: peepRT.texture }, aspect: { value: 1080 / 1920 }, t: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D src; uniform float aspect; uniform float t; varying vec2 vUv;
      void main(){
        vec2 p = vUv * 2.0 - 1.0; p.x *= aspect;                     // circle in screen space
        float R = 0.98 * aspect;                                     // the lens fills the width
        p.y -= 0.06;
        float r = length(p) / R;
        // barrel: the middle is magnified, the edge squeezed
        float k = 0.55 + 0.45 * r * r;
        vec2 q = p * k; q.x /= aspect; q.y += 0.06;
        vec2 uv = q * 0.5 + 0.5;
        vec3 c = texture2D(src, uv).rgb;
        // a little colour fringe towards the rim of the glass
        float fr = 0.004 * r * r;
        c.r = texture2D(src, uv + vec2(fr, 0.0)).r; c.b = texture2D(src, uv - vec2(fr, 0.0)).b;
        // the dark rim of the lens and the door around it
        float edge = smoothstep(1.0, 0.86, r);
        c *= edge * (1.0 - 0.35 * r * r);
        gl_FragColor = vec4(c, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), peepMat));

  const K = house.kit, F = house.far;
  function apply(S) {
    // which place
    K.g.visible = S.room === 'kitchen'; F.g.visible = S.room === 'farm';
    K.hall.visible = !!S.hall; K.hallDoor.visible = !S.hall;
    K.chairs[1].visible = !S.hall;                                 // the middle chair is pulled away when the hall door stands open (a clear view down it)
    // fog
    const fg = S.fog ?? { col: '#000000', d: 0.05 };
    scene.fog.color.set(fg.col); scene.fog.density = fg.d; scene.background.set(fg.col);
    // lights
    const Lk = S.light?.kitchen, Lf = S.light?.farm;
    if (Lk) {
      const L = K.L;
      L.hemi.intensity = Lk.hemi; L.candle.intensity = Lk.candle * Math.PI; L.yard.intensity = Lk.yard * Math.PI;
      L.porch.intensity = Lk.porch * Math.PI; L.spill.intensity = (Lk.spill ?? 0) * Math.PI; L.hall.intensity = (Lk.hall ?? 0) * Math.PI; L.hall.castShadow = (Lk.hall ?? 0) > 0.001; L.radio.intensity = Lk.radio * Math.PI; L.phone.intensity = Lk.phone * Math.PI;
      L.yard.castShadow = Lk.yard > 0.001; L.candle.castShadow = Lk.candle > 0.001;
      K.flame.visible = !!S.flame;
      const on = Lk.yard > 0.001 || Lk.porch > 0;
      K.bulb.material.color.set(on ? '#dfe6f0' : '#2a2622'); K.bulb.material.emissive.set(on ? '#dfe6f0' : '#000000');
      K.halo.visible = on; K.halo.material.opacity = Math.min(1, (Lk.yard + Lk.porch) * 0.8);
      K.dial.material.emissive.set(Lk.radio > 0.01 ? '#ffb54a' : '#1a1206');
    }
    if (Lf) { const L = F.L; L.hemi.intensity = Lf.hemi; L.moon.intensity = Lf.moon * Math.PI; L.win.intensity = Lf.win * Math.PI; }
    // the clock
    if (S.clock) {
      const [h, m, s] = S.clock;
      K.clock.hSec.rotation.z = -(s / 60) * Math.PI * 2;
      K.clock.hMin.rotation.z = -((m % 60) / 60) * Math.PI * 2;
      K.clock.hHour.rotation.z = -(((h % 12) + m / 60) / 12) * Math.PI * 2;
    }
    // the monster
    mon.visible = !!S.monster;
    if (S.monster) { mon.skin(!!S.monster.pale); mon.pose(S.monster); if (S.face) mon.paint(S.face); }
    ph.mat.uniforms.seed.value = Math.floor((S.t ?? 0) * 30) % 97;
    // camera
    const cam = S.cam;
    if (cam) { camera.position.copy(cam.pos); camera.quaternion.copy(camQ(cam)); camera.fov = S.fov ?? 72; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
    // hands, phone, its screen
    hands.pose(S);
    if (S.phonePose) {
      drawLCD(ph, S.lcd ?? {});
      ph.talk.position.z = HS.d / 2 - 0.002 - 0.004 * (S.thumbPress ?? 0);
      const L = K.L.phone; ph.scr.getWorldPosition(L.position); L.position.add(new THREE.Vector3(0, 0, 0.12).applyQuaternion(ph.g.quaternion));
    }
    ph.mat.uniforms.reflK.value = S.refl ? S.refl.k : 0;
  }

  function render(S) {
    apply(S);
    if (S.refl && S.refl.k > 0.001) {
      // the camera sits on the phone's window and looks back up past your head (a mirror's view)
      ph.scr.updateMatrixWorld(true);
      const p = new THREE.Vector3(); ph.scr.getWorldPosition(p);
      const n = new THREE.Vector3(0, 0, 1).applyQuaternion(ph.g.quaternion);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(ph.g.quaternion);
      const eye = camera.position.clone();
      // what a mirror shows: the eye's line of sight bounced off the window's plane
      reflCam.position.copy(p).addScaledVector(n, 0.01);
      const lookDir = p.clone().sub(eye).normalize().reflect(n);
      reflCam.up.copy(up); reflCam.lookAt(reflCam.position.clone().add(lookDir));
      reflCam.updateMatrixWorld();
      const was = ph.g.visible; ph.g.visible = false;
      const arms = hands.arms.map((a) => a.visible); hands.arms.forEach((a) => (a.visible = false));
      renderer.setRenderTarget(reflRT); renderer.render(scene, reflCam); renderer.setRenderTarget(null);
      ph.g.visible = was; hands.arms.forEach((a, i) => (a.visible = arms[i]));
      if (S.debugRefl) { renderer.render(scene, reflCam); return; }
    }
    if (S.peep) {
      peepMat.uniforms.t.value = S.t;
      renderer.setRenderTarget(peepRT); renderer.render(scene, camera);
      renderer.setRenderTarget(null); renderer.render(post, postCam);
    } else renderer.render(scene, camera);
  }
  return { scene, camera, apply, render, house, mon, hands, face };
}
