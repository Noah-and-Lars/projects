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
    this.stats = { shells: 0, splashes: 0, guns: 0 };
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
