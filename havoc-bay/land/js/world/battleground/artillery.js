// Background artillery: salvos of shells falling round the battlefield, mostly along the
// front, sometimes a few hundred metres from you (never closer than SAFE metres for now:
// there's no health yet), and guns flashing on the horizon. Cosmetic: no damage.

import { GROUND_BOUNDS } from './layout.js';

const SAFE = 70;
const FLIGHT = 1.3;

export class Artillery {
  constructor(terrain, fx, audio, onShake) {
    this.t = terrain;
    this.fx = fx;
    this.audio = audio;
    this.onShake = onShake;
    this.queue = [];
    this.nextSalvo = 2;
    this.nextGun = 1;
    this.time = 0;
    this.enabled = true;
    this.stats = { shells: 0, splashes: 0, guns: 0, aaBursts: 0, flak: 0 };
    this.nextAA = 3;
    this.aaQueue = [];
  }

  // Somewhere along the front (weighted by damage), or now and then near the player.
  pickTarget(player) {
    for (let i = 0; i < 40; i++) {
      let x;
      let z;
      if (Math.random() < 0.3) {
        const a = Math.random() * Math.PI * 2;
        const d = 150 + Math.random() * 500;
        x = player.x + Math.cos(a) * d;
        z = player.z + Math.sin(a) * d;
      } else {
        x = (Math.random() * 2 - 1) * (GROUND_BOUNDS.x - 100);
        z = (Math.random() * 2 - 1) * 1900;
      }
      if (Math.abs(x) > GROUND_BOUNDS.x || Math.abs(z) > 2000) {
        continue;
      }
      const dmg = this.t.damageAt(x, z);
      if (Math.random() < dmg * 1.2 + 0.05) {
        return { x, z };
      }
    }
    return null;
  }

  update(dt, player) {
    if (!this.enabled) {
      return;
    }
    this.time += dt;

    this.nextSalvo -= dt;
    if (this.nextSalvo <= 0) {
      this.nextSalvo = 1.5 + Math.random() * 3.5;
      const c = this.pickTarget(player);
      if (c) {
        const n = 3 + Math.floor(Math.random() * 5);
        const heavy = Math.random() < 0.15;
        for (let i = 0; i < n; i++) {
          const r = Math.sqrt(Math.random()) * (heavy ? 60 : 45);
          const a = Math.random() * Math.PI * 2;
          this.queue.push({
            at: this.time + FLIGHT + i * (0.25 + Math.random() * 0.6),
            x: c.x + Math.cos(a) * r,
            z: c.z + Math.sin(a) * r,
            s: heavy ? 1.5 : 0.8 + Math.random() * 0.45,
            whistled: false,
          });
        }
      }
    }

    // Guns firing beyond the map edges: flashes on the horizon, booms seconds later.
    this.nextGun -= dt;
    if (this.nextGun <= 0) {
      this.nextGun = 0.6 + Math.random() * 2;
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = (Math.random() * 2 - 1) * 7000;
      const z = side * (3600 + Math.random() * 3500);
      const y = this.t.sample(x, z) + 3;
      this.fx.muzzleFlash(x, y, z, 1 + Math.random() * 0.6);
      const d = Math.hypot(x - player.x, z - player.z);
      this.audio.explosion(d, 1.6);
      this.stats.guns++;
    }

    // Anti-aircraft guns behind each side's lines hosing tracers into the sky, and flak
    // bursting over the battlefield.
    this.nextAA -= dt;
    if (this.nextAA <= 0) {
      this.nextAA = 2.5 + Math.random() * 5;
      const side = Math.random() < 0.5 ? -1 : 1;
      const gx = (Math.random() * 2 - 1) * 2200;
      const gz = side * (1400 + Math.random() * 1000);
      const gy = this.t.sample(gx, gz) + 2;
      // Aim roughly over the middle of the map, high up.
      const tx = (Math.random() * 2 - 1) * 1500;
      const tz = (Math.random() * 2 - 1) * 900;
      const ty = 500 + Math.random() * 500;
      let dx = tx - gx;
      let dy = ty - gy;
      let dz = tz - gz;
      const l = Math.hypot(dx, dy, dz);
      dx /= l;
      dy /= l;
      dz /= l;
      const n = 10 + Math.floor(Math.random() * 16);
      for (let k = 0; k < n; k++) {
        this.aaQueue.push({ at: this.time + k * 0.09, gx, gy, gz, dx: dx + (Math.random() - 0.5) * 0.04, dy, dz: dz + (Math.random() - 0.5) * 0.04, k });
      }
      // A few flak bursts near where the stream is going.
      const bursts = 2 + Math.floor(Math.random() * 4);
      for (let k = 0; k < bursts; k++) {
        this.aaQueue.push({ at: this.time + 1 + Math.random() * 3, flak: true, x: tx + (Math.random() - 0.5) * 300, y: ty + (Math.random() - 0.5) * 150, z: tz + (Math.random() - 0.5) * 300 });
      }
      this.stats.aaBursts++;
    }
    for (let i = this.aaQueue.length - 1; i >= 0; i--) {
      const a = this.aaQueue[i];
      if (this.time < a.at) {
        continue;
      }
      this.aaQueue.splice(i, 1);
      if (a.flak) {
        this.fx.flak(a.x, a.y, a.z);
        this.audio.explosion(Math.hypot(a.x - player.x, a.y - player.y, a.z - player.z), 0.35);
        this.stats.flak++;
      } else {
        this.fx.tracer(a.gx, a.gy, a.gz, a.dx, a.dy, a.dz, 320);
        if (a.k % 4 === 0) {
          this.audio.explosion(Math.hypot(a.gx - player.x, a.gz - player.z), 0.12);
        }
      }
    }

    for (let i = this.queue.length - 1; i >= 0; i--) {
      const s = this.queue[i];
      const d = Math.hypot(s.x - player.x, s.z - player.z);
      if (!s.whistled && s.at - this.time < 1.15 && d < 450) {
        s.whistled = true;
        this.audio.whistle(s.at - this.time, d);
      }
      if (this.time < s.at) {
        continue;
      }
      this.queue.splice(i, 1);
      if (d < SAFE) {
        continue;
      }
      const water = this.t.waterAt(s.x, s.z);
      if (water !== null) {
        this.fx.splash(s.x, water, s.z, s.s);
        this.stats.splashes++;
      } else {
        this.fx.explosion(s.x, this.t.sample(s.x, s.z), s.z, s.s);
        this.stats.shells++;
      }
      this.audio.explosion(d, s.s);
      if (d < 400 && this.onShake) {
        this.onShake(s.s * Math.pow(1 - d / 400, 2), d / 343);
      }
    }
  }
}
