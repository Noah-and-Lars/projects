// Sound effects synthesised with Web Audio (no sound files).

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.8;
    this.noiseBuf = null;
  }

  // Must be called from a click or key press (browsers block audio until then).
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        return;
      }
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) {
      this.master.gain.value = v;
    }
  }

  get ready() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  noise(t0, dur, gain, filterType, freq, q, decay) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = c.createBiquadFilter();
    f.type = filterType;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t0, Math.random() * 1.5);
    src.stop(t0 + dur);
  }

  tone(t0, freq, gain, decay, type, endFreq) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (endFreq) {
      o.frequency.exponentialRampToValueAtTime(endFreq, t0 + decay);
    }
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + decay);
    o.connect(g);
    g.connect(this.master);
    o.start(t0);
    o.stop(t0 + decay + 0.05);
  }

  rifleShot() {
    if (!this.ready) {
      return;
    }
    const t = this.ctx.currentTime;
    this.noise(t, 0.25, 0.9, 'lowpass', 5200, 0.7, 0.13);
    this.noise(t, 0.1, 0.5, 'bandpass', 1600, 1.2, 0.05);
    this.tone(t, 150, 0.6, 0.12, 'sine', 45);
    // Echo off the hills.
    this.noise(t + 0.18, 0.6, 0.12, 'lowpass', 900, 0.5, 0.45);
  }

  dryFire() {
    if (!this.ready) {
      return;
    }
    const t = this.ctx.currentTime;
    this.noise(t, 0.05, 0.25, 'highpass', 3000, 1, 0.03);
  }

  footstep(surface, loud) {
    if (!this.ready) {
      return;
    }
    const t = this.ctx.currentTime;
    const g = 0.13 * (loud || 1);
    if (surface === 'concrete' || surface === 'metal') {
      this.noise(t, 0.08, g, 'bandpass', 2400, 1.4, 0.05);
      this.tone(t, 120, g * 0.6, 0.05, 'sine', 70);
    } else if (surface === 'wood') {
      this.noise(t, 0.08, g, 'bandpass', 900, 1.5, 0.06);
      this.tone(t, 180, g * 0.8, 0.07, 'triangle', 110);
    } else {
      this.noise(t, 0.12, g, 'lowpass', 900, 0.6, 0.09);
    }
  }

  land(strength) {
    if (!this.ready) {
      return;
    }
    const t = this.ctx.currentTime;
    this.noise(t, 0.2, 0.15 + 0.25 * strength, 'lowpass', 500, 0.6, 0.15);
    this.tone(t, 90, 0.2 * strength, 0.12, 'sine', 50);
  }

  // A steel target ringing at `distance` metres: sound arrives after distance / 343 s.
  ding(distance) {
    if (!this.ready) {
      return;
    }
    const t = this.ctx.currentTime + distance / 343;
    const g = Math.max(0.05, 0.5 / (1 + distance / 60));
    this.tone(t, 1750, g, 0.5, 'sine');
    this.tone(t, 2730, g * 0.45, 0.35, 'sine');
    this.tone(t, 4400, g * 0.2, 0.2, 'sine');
  }

  hitTick() {
    if (!this.ready) {
      return;
    }
    const t = this.ctx.currentTime;
    this.tone(t, 2600, 0.12, 0.04, 'square');
  }

  reload(empty) {
    if (!this.ready) {
      return;
    }
    const t = this.ctx.currentTime;
    this.noise(t + 0.25, 0.06, 0.25, 'bandpass', 1800, 2, 0.05);
    this.noise(t + 1.3, 0.06, 0.35, 'bandpass', 2200, 2, 0.05);
    if (empty) {
      this.noise(t + 1.95, 0.06, 0.35, 'bandpass', 2600, 2.5, 0.05);
      this.noise(t + 2.1, 0.06, 0.3, 'bandpass', 3000, 2.5, 0.04);
    }
  }

  // A shell exploding `distance` metres away. The sound arrives at 343 m/s; far away it's a
  // dull thump (high frequencies die off), close up a sharp crack, and it rolls on afterwards.
  explosion(distance, scale) {
    if (!this.ready) {
      return;
    }
    const t = this.ctx.currentTime + distance / 343;
    const s = scale || 1;
    const vol = Math.min(1.2, (1.4 * s) / (1 + distance / 70));
    if (vol < 0.01) {
      return;
    }
    const cut = 300 + 7000 / (1 + distance / 120);
    this.noise(t, 0.5, vol * (distance < 200 ? 1 : 0.5), 'lowpass', cut, 0.7, 0.35);
    this.tone(t, 70, vol * 0.9, 0.7, 'sine', 28);
    // Rumble rolling round the hills.
    this.noise(t + 0.08, 2.6, vol * 0.35, 'lowpass', Math.min(cut, 500), 0.4, 2.2);
  }

  // The scream of a shell coming in, ending at the moment it lands (`delay` seconds from now).
  whistle(delay, distance) {
    if (!this.ready) {
      return;
    }
    const c = this.ctx;
    const t1 = c.currentTime + delay;
    const t0 = t1 - 1.1;
    if (t0 < c.currentTime) {
      return;
    }
    const vol = Math.min(0.25, 0.3 / (1 + distance / 120));
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(1500, t0);
    o.frequency.exponentialRampToValueAtTime(420, t1);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t1);
    o.connect(g);
    g.connect(this.master);
    o.start(t0);
    o.stop(t1 + 0.05);
  }

  // Background sound of the battlefield: wind, distant small-arms fire, the odd crow.
  ambience(dt) {
    if (!this.ready) {
      return;
    }
    const c = this.ctx;
    if (!this.wind) {
      const src = c.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 380;
      bp.Q.value = 0.5;
      const g = c.createGain();
      g.gain.value = 0.045;
      // Gusts: a slow wobble on the volume.
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.08;
      const lfoGain = c.createGain();
      lfoGain.gain.value = 0.025;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start();
      lfo.start();
      this.wind = { src, g };
      this.nextArms = 1;
      this.nextCrow = 12;
    }
    this.nextArms -= dt;
    if (this.nextArms <= 0) {
      this.nextArms = 0.6 + Math.random() * 3;
      const d = 300 + Math.random() * 1400;
      const mg = Math.random() < 0.45;
      const n = mg ? 4 + Math.floor(Math.random() * 10) : 1 + Math.floor(Math.random() * 3);
      const gap = mg ? 0.07 + Math.random() * 0.04 : 0.25 + Math.random() * 0.6;
      const vol = 0.16 / (1 + d / 250);
      const cut = 500 + 2500 / (1 + d / 400);
      const t0 = c.currentTime + d / 343;
      for (let k = 0; k < n; k++) {
        this.noise(t0 + k * gap, 0.12, vol * (0.7 + Math.random() * 0.5), 'lowpass', cut, 0.8, 0.08);
      }
    }
    this.nextCrow -= dt;
    if (this.nextCrow <= 0) {
      this.nextCrow = 18 + Math.random() * 30;
      const t0 = c.currentTime;
      const caws = 2 + Math.floor(Math.random() * 3);
      for (let k = 0; k < caws; k++) {
        const t = t0 + k * (0.35 + Math.random() * 0.15);
        const o = c.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(560, t);
        o.frequency.exponentialRampToValueAtTime(430, t + 0.22);
        const f = c.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 1150;
        f.Q.value = 3;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.05, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
        o.connect(f);
        f.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + 0.3);
      }
    }
  }

  breath(strength) {
    if (!this.ready) {
      return;
    }
    const t = this.ctx.currentTime;
    this.noise(t, 0.7, 0.05 * strength, 'bandpass', 700, 0.8, 0.6);
  }
}
