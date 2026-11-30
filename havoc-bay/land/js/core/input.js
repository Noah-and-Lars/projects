// Keyboard, mouse (with pointer lock) and gamepad, mapped to actions.

const BINDINGS = {
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  jump: ['Space'],
  stance: ['ControlLeft', 'ControlRight'],
  camera: ['KeyC'],
  reload: ['KeyR'],
  debug: ['F3'],
  map: ['KeyM'],
  fly: ['KeyV'],
};

// Gamepad (standard mapping) buttons per action.
const PAD_BUTTONS = {
  jump: 0,
  stance: 1,
  reload: 2,
  camera: 3,
  sprint: 10,
};

const PREVENT = new Set(['Space', 'F3', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseButtons = new Set();
    this.pressQueue = new Set();
    this.lookX = 0;
    this.lookY = 0;
    this.locked = false;
    this.enabled = false;
    this.onLockChange = null;
    this.onEscape = null;
    this.lockUnavailable = false;
    this.cursorX = 0.5;
    this.cursorY = 0.5;
    // Simulated input for tests (window.HBLand); merged with real input.
    this.sim = {};
    this.padState = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, fire: false, aim: false, buttons: [] };

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseButtons.clear();
    });
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled) {
        return;
      }
      e.preventDefault();
      if (this.locked || this.lockUnavailable) {
        this.mouseButtons.add(e.button);
        if (e.button === 0) {
          // Remembered so a click shorter than one physics step still fires.
          this.pressQueue.add('fire');
        }
      } else {
        // Not captured yet: this click (a fresh user gesture) asks again instead of firing.
        this.requestLock();
      }
    });
    window.addEventListener('mouseup', (e) => {
      this.mouseButtons.delete(e.button);
    });
    window.addEventListener('contextmenu', (e) => {
      if (this.enabled) {
        e.preventDefault();
      }
    });
    // Without capture the mouse still turns the view (until the cursor reaches the edge).
    document.addEventListener('mousemove', (e) => {
      if (this.locked || this.enabled) {
        this.lookX += e.movementX || 0;
        this.lookY += e.movementY || 0;
      }
      this.cursorX = e.clientX / Math.max(1, window.innerWidth);
      this.cursorY = e.clientY / Math.max(1, window.innerHeight);
    });
    document.addEventListener('mouseleave', () => {
      this.cursorX = 0.5;
      this.cursorY = 0.5;
    });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) {
        this.mouseButtons.clear();
      }
      if (this.onLockChange) {
        this.onLockChange(this.locked);
      }
    });
  }

  onKeyDown(e) {
    if (!this.enabled) {
      return;
    }
    if (PREVENT.has(e.code)) {
      e.preventDefault();
    }
    // Esc only reaches the page when the mouse isn't captured (otherwise the browser uses it
    // to release the mouse, which pauses through pointerlockchange).
    if (e.code === 'Escape' && !this.locked && this.onEscape) {
      this.onEscape();
      return;
    }
    if (!e.repeat) {
      for (const action of Object.keys(BINDINGS)) {
        if (BINDINGS[action].includes(e.code)) {
          this.pressQueue.add(action);
        }
      }
    }
    this.keys.add(e.code);
  }

  // Asks for mouse capture. The answer arrives as a pointerlockchange (or pointerlockerror)
  // event; a refusal is never an error here, the game simply carries on uncaptured.
  requestLock() {
    const noted = (err) => {
      // Some windows can never capture the mouse (the Claude app's browser pane, some
      // embedded views). Then clicks fire instead of asking again.
      const name = err && err.name;
      if (name === 'WrongDocumentError' || name === 'NotSupportedError') {
        this.lockUnavailable = true;
      }
    };
    try {
      const req = this.canvas.requestPointerLock();
      if (req && req.catch) {
        req.catch(noted);
      }
    } catch (err) {
      noted(err);
    }
  }

  exitLock() {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  held(action) {
    if (this.sim[action]) {
      return true;
    }
    const codes = BINDINGS[action];
    if (codes) {
      for (const c of codes) {
        if (this.keys.has(c)) {
          return true;
        }
      }
    }
    if (action === 'fire') {
      return this.mouseButtons.has(0) || this.padState.fire;
    }
    if (action === 'aim') {
      return this.mouseButtons.has(2) || this.padState.aim;
    }
    const b = PAD_BUTTONS[action];
    if (b !== undefined && this.padState.buttons[b]) {
      return true;
    }
    return false;
  }

  // True once for each press of an action.
  consumePress(action) {
    if (this.pressQueue.has(action)) {
      this.pressQueue.delete(action);
      return true;
    }
    return false;
  }

  press(action) {
    this.pressQueue.add(action);
  }

  // Movement vector: x = right, y = forward, length up to 1.
  move() {
    let x = 0;
    let y = 0;
    if (this.held('forward')) {
      y += 1;
    }
    if (this.held('back')) {
      y -= 1;
    }
    if (this.held('right')) {
      x += 1;
    }
    if (this.held('left')) {
      x -= 1;
    }
    x += this.padState.moveX;
    y += this.padState.moveY;
    if (this.sim.moveX !== undefined) {
      x += this.sim.moveX;
    }
    if (this.sim.moveY !== undefined) {
      y += this.sim.moveY;
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  // Mouse movement since the last call, in pixels.
  takeLook() {
    const out = { x: this.lookX, y: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return out;
  }

  pollGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let pad = null;
    for (const p of pads) {
      if (p && p.connected) {
        pad = p;
        break;
      }
    }
    const st = this.padState;
    if (!pad) {
      st.moveX = 0;
      st.moveY = 0;
      st.lookX = 0;
      st.lookY = 0;
      st.fire = false;
      st.aim = false;
      st.buttons = [];
      return;
    }
    const dz = (v) => {
      const a = Math.abs(v);
      if (a < 0.15) {
        return 0;
      }
      const t = (a - 0.15) / 0.85;
      return Math.sign(v) * t * t;
    };
    st.moveX = dz(pad.axes[0] || 0);
    st.moveY = -dz(pad.axes[1] || 0);
    st.lookX = dz(pad.axes[2] || 0);
    st.lookY = dz(pad.axes[3] || 0);
    st.fire = !!(pad.buttons[7] && pad.buttons[7].value > 0.4);
    st.aim = !!(pad.buttons[6] && pad.buttons[6].value > 0.4);
    const prev = st.buttons;
    st.buttons = pad.buttons.map((b) => b.pressed);
    for (const action of Object.keys(PAD_BUTTONS)) {
      const i = PAD_BUTTONS[action];
      if (st.buttons[i] && !prev[i]) {
        this.pressQueue.add(action);
      }
    }
    if (st.buttons[8] && !prev[8]) {
      this.pressQueue.add('debug');
    }
  }
}
