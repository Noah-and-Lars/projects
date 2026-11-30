// Havoc Bay: Land Battle (test build).
// Boot, map choice, the fixed-step game loop, menus, HUD, map screen and fly camera.

import * as THREE from 'three';
import { Graphics } from './core/renderer.js';
import { Input } from './core/input.js';
import { Physics } from './core/physics.js';
import { Audio } from './core/audio.js';
import { Puffs, Tracers } from './core/fx.js';
import { loadSettings, saveSettings, qualityFromUrl, isLocalhost, QUALITIES } from './core/settings.js';
import { clamp, DEG } from './core/mathx.js';
import { TestArea } from './world/testArea.js';
import { Desert } from './world/desert/index.js';
import { runChecks } from './world/mapChecks.js';
// The battleground (js/world/battleground/) is only loaded when BATTLEGROUND_ENABLED is on.
import { Soldier } from './player/soldier.js';
import { Rifle, RIFLE } from './player/rifle.js';
import { FlyCam } from './player/flycam.js';
import { MapView } from './ui/mapView.js';

const STEP = 1 / 60;
const MOUSE_RAD_PER_PX = 0.0022;
const PAD_LOOK_RATE = 3.2;
const EDGE_TURN = 2.4;
// Test-build tools (fly camera, teleport from the map). Off for the release.
const DEV_TOOLS = true;
// The 20 km farmland battleground (phases 2a-2e) is switched off (the owner's choice, 2026-11-30):
// the files are kept and it loads again with ?map=battle (and a title-screen button) when this is true.
// The desert (?map=desert, the default) replaced it; ?map=test is the phase 1 test area.
const BATTLEGROUND_ENABLED = false;
const MAPS = BATTLEGROUND_ENABLED ? ['desert', 'test', 'battle'] : ['desert', 'test'];
// Ground-unit bounds on maps that don't set their own (the 1.6 km test area).
const TEST_BOUNDS = { x: 790, z: 790 };

const $ = (id) => document.getElementById(id);

const game = {
  state: 'loading',
  mapName: 'desert',
  settings: null,
  graphics: null,
  physics: null,
  input: null,
  audio: new Audio(),
  area: null,
  soldier: null,
  rifle: null,
  puffs: null,
  tracers: null,
  fly: new FlyCam(),
  mapView: null,
  checks: null,
  thirdPerson: false,
  acc: 0,
  alpha: 0,
  last: 0,
  time: 0,
  debug: false,
  fps: 60,
  hitT: 0,
  msgT: 0,
  menuStack: [],
  lookFrame: { x: 0, y: 0 },
  autoplay: false,
  shake: 0,
  shakes: [],
  outT: 0,
};

// How long you may stay outside the battlefield before being sent back to base.
const EDGE_SECONDS = 10;

const _eye = new THREE.Vector3();
const _back = new THREE.Vector3();
const _camTarget = new THREE.Vector3();

// ---------- boot ----------

function setLoading(text) {
  $('loadingText').textContent = text;
}

function showError(err) {
  const el = $('loadingError');
  el.textContent = String(err && err.stack ? err.stack : err);
  $('loading').classList.remove('hidden');
  console.error(err);
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

async function boot() {
  game.settings = loadSettings();
  const params = new URLSearchParams(location.search);
  const urlQ = qualityFromUrl();
  const quality = urlQ || game.settings.quality;
  game.autoplay = isLocalhost() && params.has('autoplay');
  game.mapName = MAPS.includes(params.get('map')) ? params.get('map') : 'desert';

  const canvas = $('view');
  try {
    game.graphics = new Graphics(canvas, quality);
  } catch (err) {
    showError('This browser could not start WebGL 2, which the game needs.\n\n' + err);
    return;
  }
  game.audio.setVolume(game.settings.volume);
  game.input = new Input(canvas);
  game.input.onLockChange = onLockChange;
  game.input.onEscape = onEscape;

  setLoading('Starting physics…');
  await nextFrame();
  game.physics = await Physics.create();

  const scene = game.graphics.scene;
  if (game.mapName === 'test') {
    setLoading('Building the test area…');
    await nextFrame();
    game.area = new TestArea(scene, game.physics);
  } else if (game.mapName === 'desert') {
    game.area = await Desert.create(scene, game.physics, quality, setLoading);
  } else {
    setLoading('Loading the battleground…');
    const { Battleground } = await import('./world/battleground/index.js');
    game.area = await Battleground.create(scene, game.physics, quality, setLoading);
  }
  if (game.area.atmosphere) {
    game.graphics.setAtmosphere(game.area.atmosphere);
  }
  if (game.area.attachEffects) {
    // The blast reaches you a moment after the flash, shaking the view.
    game.area.attachEffects(game.audio, (amp, delay) => {
      game.shakes.push({ at: game.time + delay, amp });
    });
  }
  game.puffs = new Puffs(scene, 300);
  game.tracers = new Tracers(scene, 48);
  game.soldier = new Soldier(game.physics, scene);
  game.soldier.waterAt = (x, z) => (game.area.waterAt ? game.area.waterAt(x, z) : null);
  game.rifle = new Rifle(game.graphics, game.physics, game.puffs, game.audio);
  respawn();
  game.physics.step();

  if (game.area.layout) {
    setLoading('Checking the map…');
    await nextFrame();
    const t = performance.now();
    game.checks = runChecks(game.area);
    game.checks.ms = Math.round(performance.now() - t);
    game.mapView = new MapView(document.body, game.area.terrain, {
      onTeleport: DEV_TOOLS ? teleportFromMap : null,
      layout: game.area.layout,
      palette: game.area.mapPalette,
    });
    game.mapView.setIssues(game.checks.issues);
    game.mapView.setReport(checksHtml(game.checks));
    if (isLocalhost()) {
      console.log('Map checks', game.checks.ok ? 'passed' : 'found ' + game.checks.issues.length + ' problems', game.checks);
    }
  }

  wireMenus();
  if (matchMedia('(pointer: coarse)').matches) {
    $('touchNote').classList.remove('hidden');
  }
  // Holding W while pressing Ctrl (crouch) can trigger Ctrl+W, which closes the tab.
  window.addEventListener('beforeunload', (e) => {
    if (!game.autoplay && (game.state === 'playing' || game.state === 'paused' || game.state === 'map')) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  // M and Esc close the map (the game's own key handling is off while it's open).
  window.addEventListener('keydown', (e) => {
    if (game.state === 'map' && (e.code === 'KeyM' || e.code === 'Escape')) {
      e.preventDefault();
      closeMap();
    }
  });

  if (isLocalhost()) {
    exposeTestHooks();
  }

  $('loading').classList.add('hidden');
  if (game.autoplay) {
    startPlaying();
  } else {
    setState('title');
  }
  game.last = performance.now();
  requestAnimationFrame(loop);
}

function respawn() {
  const s = game.area.spawn;
  const y = game.physics.groundY(s.x, s.z, 300);
  game.soldier.spawn(s.x, y + 0.05, s.z, s.yaw);
  game.rifle.mag = RIFLE.magazine;
  game.rifle.reserve = RIFLE.reserve;
  game.fly.active = false;
  game.rifle.hidden = false;
}

function checksHtml(c) {
  const rows = [];
  rows.push('<h3>Map checks: ' + (c.ok ? '<span class="ok">all passed</span>' : '<span class="bad">' + c.issues.length + ' problems</span>') + '</h3>');
  const worstGrade = Math.max(...c.roads.map((r) => r.maxGrade));
  const worstTilt = Math.max(...c.roads.map((r) => r.maxTilt));
  const km = c.roads.reduce((s, r) => s + r.lengthM, 0) / 1000;
  rows.push(
    '<p>' + c.roads.length + ' roads, ' + km.toFixed(1) + ' km. Steepest ' + (worstGrade * 100).toFixed(1) +
      '% (limit 12.5%), most tilt ' + (worstTilt * 100).toFixed(1) + '%.</p>',
  );
  if (c.bridges.length) {
    rows.push(
      '<p>' + c.bridges.length + ' bridges, ' + c.bridges[0].width + ' m wide, longest ' +
        Math.max(...c.bridges.map((b) => b.lengthM)) + ' m.</p>',
    );
  }
  rows.push('<p>' + c.spawns.checked + ' spawn spots checked, ' + c.spawns.problems + ' problems.</p>');
  const blue = c.contact.filter((r) => r.from === 'Blue gate');
  rows.push('<table><tr><th>From Blue gate</th><th>km</th><th>Humvee</th><th>Tank</th></tr>');
  for (const r of blue) {
    rows.push('<tr><td>' + r.to + '</td><td>' + r.roadKm + '</td><td>' + r.humveeSec + ' s</td><td>' + r.tankSec + ' s</td></tr>');
  }
  rows.push('</table>');
  if (!c.ok) {
    rows.push('<p class="bad">' + c.issues.slice(0, 6).map((i) => i.kind + ' ' + (i.road || i.type || '')).join('<br>') + '</p>');
  }
  return rows.join('');
}

// ---------- states and menus ----------

const SCREENS = ['title', 'pause', 'settings', 'controls', 'credits'];

function showScreen(name) {
  for (const s of SCREENS) {
    $(s).classList.toggle('hidden', s !== name);
  }
}

function setState(state) {
  game.state = state;
  game.menuStack = [];
  const playing = state === 'playing';
  $('hud').classList.toggle('hidden', !playing && state !== 'paused');
  game.input.enabled = playing;
  if (game.mapView && state !== 'map') {
    game.mapView.show(false);
  }
  if (state === 'title') {
    showScreen('title');
    game.soldier.showBody(false, 1);
    game.rifle.vm.visible = false;
  } else if (state === 'paused') {
    showScreen('pause');
  } else {
    showScreen(null);
  }
  game.input.pressQueue.clear();
}

// The game starts at once. Capturing the mouse is asked for at the same time, but a browser
// that refuses (or is slow) doesn't block play: clicking the game asks again.
function startPlaying() {
  game.audio.unlock();
  setState('playing');
  if (!game.autoplay) {
    game.input.requestLock();
  }
}

function onLockChange(locked) {
  if (locked) {
    if (game.state !== 'playing' && game.state !== 'map') {
      setState('playing');
    }
  } else if (game.state === 'playing' && !game.autoplay) {
    // Esc released the mouse.
    setState('paused');
  }
}

function onEscape() {
  if (game.state === 'playing' && !game.autoplay) {
    setState('paused');
  }
}

function openMap() {
  if (!game.mapView) {
    message('No map on the test area');
    return;
  }
  setState('map');
  game.input.exitLock();
  game.mapView.show(true);
}

function closeMap() {
  game.mapView.show(false);
  startPlaying();
}

function groundBounds() {
  return game.area.bounds || TEST_BOUNDS;
}

function teleportFromMap(x, z) {
  const GROUND_BOUNDS = groundBounds();
  const cx = clamp(x, -GROUND_BOUNDS.x + 5, GROUND_BOUNDS.x - 5);
  const cz = clamp(z, -GROUND_BOUNDS.z + 5, GROUND_BOUNDS.z - 5);
  if (game.fly.active) {
    game.fly.pos.set(x, game.physics.groundY(x, z, 2000) + 60, z);
  } else {
    const y = game.physics.groundY(cx, cz, 2000);
    game.soldier.spawn(cx, y + 0.05, cz, game.soldier.yaw);
  }
  closeMap();
}

function toggleFly() {
  const fly = game.fly;
  const s = game.soldier;
  if (!fly.active) {
    s.eyePosition(1, _eye);
    fly.enter(_eye, s.yaw, s.pitch);
    game.rifle.hidden = true;
    message('Fly camera: WASD, Space up, Ctrl down, Shift fast. V to land.');
  } else {
    fly.active = false;
    game.rifle.hidden = false;
    const GROUND_BOUNDS = groundBounds();
    const x = clamp(fly.pos.x, -GROUND_BOUNDS.x + 5, GROUND_BOUNDS.x - 5);
    const z = clamp(fly.pos.z, -GROUND_BOUNDS.z + 5, GROUND_BOUNDS.z - 5);
    const y = game.physics.groundY(x, z, Math.max(fly.pos.y, 50) + 5);
    s.spawn(x, y + 0.05, z, fly.yaw);
    s.pitch = clamp(fly.pitch, -0.6, 0.6);
  }
}

function openMenu(name) {
  const current = SCREENS.find((s) => !$(s).classList.contains('hidden'));
  if (current) {
    game.menuStack.push(current);
  }
  showScreen(name);
  if (name === 'settings') {
    syncSettingsUI();
  }
}

function backMenu() {
  const prev = game.menuStack.pop();
  showScreen(prev || (game.state === 'paused' ? 'pause' : 'title'));
}

function syncSettingsUI() {
  const s = game.settings;
  for (const b of $('qualitySeg').querySelectorAll('button')) {
    b.classList.toggle('on', b.dataset.q === game.graphics.quality);
  }
  $('sens').value = s.sensitivity;
  $('sensVal').textContent = s.sensitivity.toFixed(2);
  $('fov').value = s.fov;
  $('fovVal').textContent = s.fov + '°';
  $('vol').value = s.volume;
  $('volVal').textContent = Math.round(s.volume * 100) + '%';
  $('invertY').checked = s.invertY;
}

function wireMenus() {
  $('playBtn').addEventListener('click', startPlaying);
  $('resumeBtn').addEventListener('click', startPlaying);
  $('respawnBtn').addEventListener('click', () => {
    respawn();
    startPlaying();
  });
  $('quitBtn').addEventListener('click', () => {
    respawn();
    setState('title');
  });
  for (const b of $('mapSeg').querySelectorAll('button')) {
    b.classList.toggle('hidden', !MAPS.includes(b.dataset.map));
    b.classList.toggle('on', b.dataset.map === game.mapName);
    b.addEventListener('click', () => {
      if (b.dataset.map === game.mapName) {
        return;
      }
      const p = new URLSearchParams(location.search);
      if (b.dataset.map === 'desert') {
        p.delete('map');
      } else {
        p.set('map', b.dataset.map);
      }
      const qs = p.toString();
      location.search = qs ? '?' + qs : '';
    });
  }
  const PLAY = { desert: 'Play desert', test: 'Play test area', battle: 'Play battleground' };
  const NOTES = {
    desert:
      'Phase D1: the desert ground. Coast, bays, wadis, ridges, the old town hill, roads and both bases. ' +
      'No buildings yet. Press M for the map and V to fly.',
    test: 'Walk the test area, climb the hill road and the ramps, explore the building and shoot the range targets (25 to 400 m).',
    battle: 'The farmland battleground (switched off). Press M for the map and V to fly.',
  };
  $('playBtn').textContent = PLAY[game.mapName];
  $('mapNote').textContent = NOTES[game.mapName];
  for (const b of document.querySelectorAll('[data-open]')) {
    b.addEventListener('click', () => openMenu(b.dataset.open));
  }
  for (const b of document.querySelectorAll('[data-back]')) {
    b.addEventListener('click', backMenu);
  }
  for (const b of $('qualitySeg').querySelectorAll('button')) {
    b.addEventListener('click', () => {
      const q = b.dataset.q;
      if (!QUALITIES.includes(q)) {
        return;
      }
      game.settings.quality = q;
      saveSettings(game.settings);
      game.graphics.setQuality(q);
      if (game.area.setQuality) {
        game.area.setQuality(q);
      }
      syncSettingsUI();
    });
  }
  $('sens').addEventListener('input', (e) => {
    game.settings.sensitivity = parseFloat(e.target.value);
    saveSettings(game.settings);
    syncSettingsUI();
  });
  $('fov').addEventListener('input', (e) => {
    game.settings.fov = parseInt(e.target.value, 10);
    saveSettings(game.settings);
    syncSettingsUI();
  });
  $('vol').addEventListener('input', (e) => {
    game.settings.volume = parseFloat(e.target.value);
    game.audio.setVolume(game.settings.volume);
    saveSettings(game.settings);
    syncSettingsUI();
  });
  $('invertY').addEventListener('change', (e) => {
    game.settings.invertY = e.target.checked;
    saveSettings(game.settings);
  });
}

// ---------- loop ----------

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, Math.max(0, (now - game.last) / 1000));
  game.last = now;
  frame(dt);
}

function frame(dt) {
  game.time += dt;
  if (dt > 0) {
    game.fps += (1 / dt - game.fps) * 0.05;
  }
  const input = game.input;
  input.pollGamepad();
  if (input.consumePress('debug')) {
    game.debug = !game.debug;
    $('debug').classList.toggle('hidden', !game.debug);
  }

  if (game.state === 'playing') {
    if (input.consumePress('map')) {
      openMap();
    }
  }
  if (game.state === 'playing') {
    applyLook(dt);
    game.acc += dt;
    let steps = 0;
    while (game.acc >= STEP && steps < 8) {
      simStep(STEP);
      game.acc -= STEP;
      steps++;
    }
    if (steps === 8) {
      game.acc = 0;
    }
    game.alpha = game.acc / STEP;
    game.rifle.frame(dt, game.soldier, game.lookFrame, game.tracers);
  }
  game.puffs.update(dt);
  if (game.area.kind === 'battleground' && (game.state === 'playing' || game.state === 'title')) {
    game.audio.ambience(dt);
  }
  updateCamera(dt);
  if (game.area.frame) {
    game.area.frame(game.graphics.camera, dt);
  }
  updateHud(dt);
  if (game.state === 'map' && game.mapView) {
    const p = game.fly.active ? game.fly.pos : game.soldier.feet;
    const yaw = game.fly.active ? game.fly.yaw : game.soldier.yaw;
    game.mapView.drawOverlay(p.x, p.z, yaw);
  }
  game.graphics.render();
  if (game.debug) {
    updateDebug();
  }
}

function applyLook(dt) {
  const s = game.settings;
  const input = game.input;
  const fovK = game.fly.active ? 1 : game.rifle.fovScale();
  const look = input.takeLook();
  const inv = s.invertY ? -1 : 1;
  let dx = look.x * MOUSE_RAD_PER_PX * s.sensitivity * fovK;
  let dy = look.y * MOUSE_RAD_PER_PX * s.sensitivity * fovK * inv;
  dx += input.padState.lookX * PAD_LOOK_RATE * dt * s.sensitivity * fovK;
  dy += input.padState.lookY * PAD_LOOK_RATE * dt * s.sensitivity * fovK * inv;
  if (input.sim.lookX) {
    dx += input.sim.lookX * dt;
  }
  // Mouse not captured: holding the cursor near an edge keeps turning that way.
  if (!input.locked && !game.autoplay) {
    const edge = 0.1;
    const cx = input.cursorX;
    const cy = input.cursorY;
    if (cx < edge) {
      dx -= EDGE_TURN * ((edge - cx) / edge) * dt * s.sensitivity;
    } else if (cx > 1 - edge) {
      dx += EDGE_TURN * ((cx - (1 - edge)) / edge) * dt * s.sensitivity;
    }
    if (cy < edge) {
      dy -= EDGE_TURN * 0.5 * ((edge - cy) / edge) * dt * s.sensitivity * inv;
    } else if (cy > 1 - edge) {
      dy += EDGE_TURN * 0.5 * ((cy - (1 - edge)) / edge) * dt * s.sensitivity * inv;
    }
  }
  if (game.fly.active) {
    game.fly.look(dx, dy);
  } else {
    game.soldier.look(dx, dy);
  }
  game.lookFrame.x = dx;
  game.lookFrame.y = dy;
}

function simStep(dt) {
  const input = game.input;
  const soldier = game.soldier;
  if (DEV_TOOLS && input.consumePress('fly')) {
    toggleFly();
  }
  if (game.fly.active) {
    game.fly.step(dt, input);
    input.consumePress('jump');
    input.consumePress('stance');
    input.consumePress('reload');
    input.consumePress('camera');
    input.consumePress('fire');
    game.area.update(dt);
    game.physics.step();
    return;
  }
  if (input.consumePress('camera')) {
    game.thirdPerson = !game.thirdPerson;
    game.rifle.thirdPerson = game.thirdPerson;
  }
  soldier.step(dt, input, game.rifle.aim, game.audio);
  soldier.eyePosition(1, _eye);
  game.rifle.step(dt, input, soldier, {
    eye: _eye,
    area: game.area,
    onHit: onHit,
  });
  game.area.update(dt);
  game.physics.step();

  // Outside the battlefield: a countdown, then back to base.
  if (game.area.bounds) {
    const B = game.area.bounds;
    const out = Math.abs(soldier.feet.x) > B.x || Math.abs(soldier.feet.z) > B.z;
    game.outT = out ? game.outT + dt : 0;
    if (game.outT > EDGE_SECONDS) {
      game.outT = 0;
      respawn();
      message('Sent back to base: you left the battlefield');
    }
  }

  const crates = game.area.ammoCrates || (game.area.ammo ? [game.area.ammo] : []);
  for (const a of crates) {
    if (Math.hypot(soldier.feet.x - a.x, soldier.feet.z - a.z) < 2.4) {
      if (game.rifle.refill()) {
        message('Ammo refilled');
      }
    }
  }
}

function onHit() {
  game.hitT = 0.18;
  game.audio.hitTick();
}

function message(text) {
  const el = $('msg');
  el.textContent = text;
  el.style.opacity = '1';
  game.msgT = 2.5;
}

function updateCamera(dt) {
  const g = game.graphics;
  const cam = g.camera;
  const soldier = game.soldier;

  if (game.state === 'title') {
    const tv = game.area.titleView;
    const t = game.time * 0.03;
    if (tv) {
      // Slow drift round the centre of the battleground.
      const off = tv.pos.clone().sub(tv.target);
      off.applyAxisAngle(THREE.Object3D.DEFAULT_UP, Math.sin(t) * 0.35);
      cam.position.copy(tv.target).add(off);
      _camTarget.copy(tv.target);
    } else {
      cam.position.set(Math.sin(t) * 160 - 40, 42, Math.cos(t) * 160 - 60);
      _camTarget.set(-10, 4, -90);
    }
    cam.lookAt(_camTarget);
    if (cam.fov !== game.settings.fov) {
      cam.fov = game.settings.fov;
      cam.updateProjectionMatrix();
    }
    g.followSun(_camTarget);
    return;
  }

  if (game.fly.active) {
    cam.position.copy(game.fly.pos);
    cam.rotation.set(game.fly.pitch, game.fly.yaw, 0, 'YXZ');
    if (cam.fov !== game.settings.fov) {
      cam.fov = game.settings.fov;
      cam.updateProjectionMatrix();
    }
    soldier.showBody(true, 1);
    g.followSun(game.fly.pos);
    return;
  }

  soldier.eyePosition(game.alpha, _eye);
  const r = game.rifle;
  // Camera shake from nearby explosions.
  for (let i = game.shakes.length - 1; i >= 0; i--) {
    if (game.time >= game.shakes[i].at) {
      game.shake = Math.min(1.5, game.shake + game.shakes[i].amp);
      game.shakes.splice(i, 1);
    }
  }
  game.shake *= Math.exp(-dt * 5);
  const sk = game.shake * game.shake * 0.02;
  const pitch = soldier.pitch + r.recoilP + r.swayP + (Math.random() - 0.5) * sk;
  const yaw = soldier.yaw + r.recoilY + r.swayY + (Math.random() - 0.5) * sk;
  cam.rotation.set(pitch, yaw, soldier.bobRoll(), 'YXZ');
  if (game.thirdPerson) {
    // Over the right shoulder, pulled in if a wall is behind.
    _back.set(0.55, 0.25, 3.2).applyEuler(cam.rotation);
    const len = _back.length();
    _back.divideScalar(len);
    const hit = game.physics.raycast(_eye, _back, len, soldier.collider);
    const d = hit ? Math.max(0.3, hit.distance - 0.25) : len;
    cam.position.copy(_eye).addScaledVector(_back, d);
  } else {
    cam.position.copy(_eye);
  }
  soldier.showBody(game.thirdPerson, game.alpha);
  const fov = game.settings.fov * (game.thirdPerson ? 1 : r.fovScale());
  if (Math.abs(cam.fov - fov) > 0.01) {
    cam.fov = fov;
    cam.updateProjectionMatrix();
  }
  g.followSun(soldier.feet);
}

function updateHud(dt) {
  if (game.state !== 'playing' && game.state !== 'paused') {
    return;
  }
  const s = game.soldier;
  const r = game.rifle;
  const flying = game.fly.active;
  $('magText').textContent = r.mag;
  $('resText').textContent = '/ ' + r.reserve;
  $('reloadText').textContent = r.reloadTotal > 0 ? 'RELOADING' : r.mag === 0 ? 'R TO RELOAD' : '';
  const stanceNames = { stand: 'STANDING', crouch: 'CROUCHING', prone: 'PRONE' };
  let stanceText = (s.sprinting ? 'SPRINTING' : s.swimming ? 'SWIMMING' : stanceNames[s.stance]) + (s.exhausted ? ' · OUT OF BREATH' : '');
  if (flying) {
    const ground = game.physics.groundY(game.fly.pos.x, game.fly.pos.z, game.fly.pos.y + 1);
    stanceText = 'FLYING · ' + Math.round(game.fly.pos.y - ground) + ' m up · ' + Math.round(game.fly.speed * 3.6) + ' km/h';
  }
  $('stanceText').textContent = stanceText;
  $('staminaFill').style.width = Math.round(s.stamina * 100) + '%';
  $('staminaBar').style.opacity = s.stamina < 0.995 && !flying ? '1' : '0';

  const yawNow = flying ? game.fly.yaw : s.yaw;
  const heading = ((-yawNow / DEG) % 360 + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const dname = dirs[Math.round(heading / 45) % 8];
  $('compass').textContent = dname + ' ' + String(Math.round(heading) % 360).padStart(3, '0');

  // Crosshair gap shows the current spread; it gives way to the red dot when aiming.
  const aiming = r.aim > 0.6 && !game.thirdPerson;
  $('crosshair').style.opacity = aiming || flying ? '0' : '1';
  $('reddot').classList.toggle('hidden', !(r.aim > 0.85 && !game.thirdPerson) || flying);
  $('ammo').style.opacity = flying ? '0' : '1';
  const cam = game.graphics.camera;
  const pxPerRad = window.innerHeight / (cam.fov * DEG);
  const gap = clamp(4 + r.spread * pxPerRad, 4, 80);
  $('chL').style.transform = 'translate(' + (-gap - 8) + 'px, 0)';
  $('chR').style.transform = 'translate(' + gap + 'px, 0)';
  $('chT').style.transform = 'translate(0, ' + (-gap - 8) + 'px)';
  $('chB').style.transform = 'translate(0, ' + gap + 'px)';

  $('edgeWarn').classList.toggle('hidden', !(game.outT > 0) || flying);
  if (game.outT > 0) {
    $('edgeTime').textContent = Math.ceil(EDGE_SECONDS - game.outT);
  }

  const showCapture = game.state === 'playing' && !game.input.locked && !game.autoplay;
  $('capture').classList.toggle('hidden', !showCapture);
  if (showCapture) {
    const text = game.input.lockUnavailable
      ? "This window can't capture the mouse. Hold the cursor near an edge to keep turning, or open " +
        location.host + location.pathname + ' in Chrome for the real feel.'
      : 'Click the game to capture the mouse';
    if ($('capture').textContent !== text) {
      $('capture').textContent = text;
    }
  }

  game.hitT = Math.max(0, game.hitT - dt);
  $('hitmarker').style.opacity = game.hitT > 0 ? '1' : '0';
  if (game.msgT > 0) {
    game.msgT -= dt;
    if (game.msgT <= 0) {
      $('msg').style.opacity = '0';
    }
  }
}

function updateDebug() {
  const info = game.graphics.renderer.info;
  const s = game.soldier;
  const p = game.fly.active ? game.fly.pos : s.feet;
  const lines = [
    'fps        ' + game.fps.toFixed(0),
    'quality    ' + game.graphics.quality,
    'draw calls ' + info.render.calls,
    'triangles  ' + info.render.triangles.toLocaleString(),
    'programs   ' + info.programs.length,
    'textures   ' + info.memory.textures,
    'pos        ' + p.x.toFixed(1) + ', ' + p.y.toFixed(1) + ', ' + p.z.toFixed(1),
    'speed      ' + s.speed.toFixed(2) + ' m/s',
    'stance     ' + s.stance + (s.grounded ? ' (ground)' : ' (air)') + (s.swimming ? ' swimming' : ''),
    'stamina    ' + (s.stamina * 100).toFixed(0) + '%',
    'surface    ' + s.groundSurface,
  ];
  if (game.area.lod) {
    lines.push('terrain    ' + game.area.lod.visibleCount + ' chunks, ' + game.area.lod.cache.size + ' cached');
  }
  $('debug').textContent = lines.join('\n');
}

// ---------- test hooks (localhost only) ----------

function exposeTestHooks() {
  const hooks = {
    THREE,
    game,
    // Run `seconds` of simulation at the fixed step, even if the tab isn't drawing frames.
    step(seconds) {
      const n = Math.round(seconds / STEP);
      for (let i = 0; i < n; i++) {
        simStep(STEP);
        game.rifle.frame(STEP, game.soldier, { x: 0, y: 0 }, game.tracers);
        game.puffs.update(STEP);
      }
      game.alpha = 1;
      return hooks.status();
    },
    render() {
      updateCamera(0);
      if (game.area.frame) {
        game.graphics.camera.updateMatrixWorld();
        for (let i = 0; i < 40; i++) {
          game.area.frame(game.graphics.camera, 0);
        }
      }
      updateHud(0);
      game.graphics.render();
      const info = game.graphics.renderer.info.render;
      return { calls: info.calls, triangles: info.triangles };
    },
    setInput(obj) {
      game.input.sim = { ...obj };
    },
    press(action) {
      game.input.press(action);
    },
    teleport(x, z, yaw) {
      const y = game.physics.groundY(x, z, 2000);
      game.soldier.spawn(x, y + 0.05, z, yaw === undefined ? game.soldier.yaw : yaw);
      game.physics.step();
      return hooks.status();
    },
    look(yaw, pitch) {
      game.soldier.yaw = yaw;
      game.soldier.pitch = pitch;
    },
    status() {
      const s = game.soldier;
      return {
        x: +s.feet.x.toFixed(3),
        y: +s.feet.y.toFixed(3),
        z: +s.feet.z.toFixed(3),
        speed: +s.speed.toFixed(3),
        stance: s.stance,
        grounded: s.grounded,
        swimming: s.swimming,
        stamina: +s.stamina.toFixed(3),
        mag: game.rifle.mag,
        reserve: game.rifle.reserve,
        eye: +s.eye.toFixed(3),
      };
    },
    checkMap() {
      return game.area.layout ? runChecks(game.area) : null;
    },
    // Compare the physics ground with the map's own height function at a few points.
    selfTest() {
      const out = [];
      const pts = [
        [123.4, -321.7],
        [-410.2, 277.9],
        [300, 150],
        [-55.5, 600.1],
        [512.3, -12.8],
        [-1777.7, 2222.2],
        [6000, -4000],
      ];
      for (const [x, z] of pts) {
        const phys = game.physics.groundY(x, z, 3000);
        const fn = game.area.heightAt(x, z);
        out.push({ x, z, phys: +phys.toFixed(3), fn: +fn.toFixed(3), diff: +(phys - fn).toFixed(3) });
      }
      return out;
    },
    shaderErrors() {
      const bad = [];
      for (const p of game.graphics.renderer.info.programs) {
        if (p.diagnostics && p.diagnostics.runnable === false) {
          bad.push(p.name);
        }
      }
      return bad;
    },
  };
  window.HBLand = hooks;
}

boot().catch(showError);
