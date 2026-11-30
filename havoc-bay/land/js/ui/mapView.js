// Top-down map of a big map (M): hill-shaded ground, water, roads and bridges, wadis, bases,
// capture points, spawns, the player, and any problems the map checks found.
// Clicking the map can teleport the player (a test-build tool).
// The map passes its layout as opts.layout ({ WORLD, BASES, POINTS, SPAWNS, POINT_SPAWNS,
// GROUND_BOUNDS, RIVER? }) and opts.palette ('farmland' or 'desert').

const SIZE = 720;

export class MapView {
  constructor(container, terrain, opts) {
    this.terrain = terrain;
    this.L = opts.layout;
    this.palette = opts.palette || 'farmland';
    this.extent = this.L.WORLD.fineSize;
    this.half = this.extent / 2;
    this.scale = SIZE / this.extent;
    this.onTeleport = opts.onTeleport || null;
    this.issues = [];

    this.root = document.createElement('div');
    this.root.className = 'mapview hidden';
    this.root.innerHTML =
      '<div class="mapbox"><canvas width="' + SIZE + '" height="' + SIZE + '"></canvas>' +
      '<canvas class="over" width="' + SIZE + '" height="' + SIZE + '"></canvas></div>' +
      '<div class="mapside"><h2>MAP</h2><div class="maplegend"></div>' +
      '<p class="note">Click the map to teleport there (test build). M or Esc closes it.</p>' +
      '<div class="mapreport"></div></div>';
    container.appendChild(this.root);
    const [base, over] = this.root.querySelectorAll('canvas');
    this.base = base;
    this.over = over;
    this.legend = this.root.querySelector('.maplegend');
    this.report = this.root.querySelector('.mapreport');
    over.addEventListener('click', (e) => {
      if (!this.onTeleport) {
        return;
      }
      const r = over.getBoundingClientRect();
      const px = ((e.clientX - r.left) / r.width) * SIZE;
      const py = ((e.clientY - r.top) / r.height) * SIZE;
      this.onTeleport(px / this.scale - this.half, py / this.scale - this.half);
    });
    this.legend.innerHTML = [
      ['#3f6fb5', 'Blue base and points held at the start'],
      ['#c0463e', 'Red base and points held at the start'],
      ['#e7e2cf', 'Neutral capture points'],
      ['#d7cdb2', 'Roads (bridges darker)'],
      ['#ffd34d', 'You'],
      ['#ff3b30', 'Problems found by the map checks'],
    ]
      .map((l) => '<div><i style="background:' + l[0] + '"></i>' + l[1] + '</div>')
      .join('');
    this.drawBase();
  }

  get visible() {
    return !this.root.classList.contains('hidden');
  }

  show(v) {
    this.root.classList.toggle('hidden', !v);
  }

  toPx(x, z) {
    return [(x + this.half) * this.scale, (z + this.half) * this.scale];
  }

  drawBase() {
    const { WORLD, BASES, POINTS, SPAWNS, POINT_SPAWNS, GROUND_BOUNDS, RIVER } = this.L;
    const waterY = WORLD.waterY !== undefined ? WORLD.waterY : WORLD.seaY;
    const desert = this.palette === 'desert';
    const t = this.terrain;
    const g = this.base.getContext('2d');
    const img = g.createImageData(SIZE, SIZE);
    const m = this.extent / SIZE;
    for (let py = 0; py < SIZE; py++) {
      const z = -this.half + (py + 0.5) * m;
      for (let px = 0; px < SIZE; px++) {
        const x = -this.half + (px + 0.5) * m;
        const h = t.sampleFine(x, z);
        const hx = t.sampleFine(x + m, z) - h;
        const hz = t.sampleFine(x, z + m) - h;
        const shade = 0.78 + (-hx * 0.55 - hz * 0.4) / m * 0.9;
        const k = Math.max(0.45, Math.min(1.25, shade));
        const tint = Math.max(0, Math.min(1, (h - 10) / 70));
        let r = (88 + tint * 50) * k;
        let gg = (112 + tint * 22) * k;
        let b = (62 + tint * 18) * k;
        if (desert) {
          const dt = Math.max(0, Math.min(1, h / 40));
          r = (196 - dt * 30) * k;
          gg = (170 - dt * 36) * k;
          b = (124 - dt * 34) * k;
        }
        if (h < waterY + 0.2) {
          const deep = Math.max(0, Math.min(1, (waterY - h) / 20));
          r = 62 - deep * 20;
          gg = 118 - deep * 30;
          b = 138 - deep * 20;
        }
        const i = (py * SIZE + px) * 4;
        img.data[i] = r;
        img.data[i + 1] = gg;
        img.data[i + 2] = b;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);

    // River (the battleground) or dry wadis (the desert).
    const line = (pts) => {
      g.beginPath();
      pts.forEach((p, i) => {
        const [x, y] = this.toPx(p.x, p.z);
        if (i === 0) {
          g.moveTo(x, y);
        } else {
          g.lineTo(x, y);
        }
      });
      g.stroke();
    };
    g.lineCap = 'round';
    if (t.riverPts && RIVER) {
      g.strokeStyle = '#4b7f96';
      g.lineWidth = Math.max(2, RIVER.halfWidth * 2 * this.scale);
      line(t.riverPts);
    }
    if (t.wadiPts) {
      g.strokeStyle = 'rgba(120, 92, 62, 0.75)';
      g.lineWidth = 4;
      for (const pts of t.wadiPts) {
        line(pts);
      }
    }

    // Roads, with bridges drawn darker.
    for (const road of t.roads) {
      g.lineWidth = 2.2;
      for (let i = 1; i < road.pts.length; i++) {
        const a = road.pts[i - 1];
        const b = road.pts[i];
        g.strokeStyle = road.bridge[i] ? '#6d655a' : '#d7cdb2';
        g.lineWidth = road.bridge[i] ? 4 : 2.2;
        g.beginPath();
        g.moveTo(...this.toPx(a.x, a.z));
        g.lineTo(...this.toPx(b.x, b.z));
        g.stroke();
      }
    }

    // Bases and runways.
    for (const b of BASES) {
      const col = b.team === 0 ? '#3f6fb5' : '#c0463e';
      for (const r of [b.core, b.apron]) {
        const [x0, y0] = this.toPx(r.x0, r.z0);
        const [x1, y1] = this.toPx(r.x1, r.z1);
        g.fillStyle = 'rgba(150,150,145,0.85)';
        g.fillRect(x0, y0, x1 - x0, y1 - y0);
        g.strokeStyle = col;
        g.lineWidth = 2;
        g.strokeRect(x0, y0, x1 - x0, y1 - y0);
      }
      const rw = b.runway;
      const [rx0, ry] = this.toPx(rw.x0, rw.z);
      const [rx1] = this.toPx(rw.x1, rw.z);
      g.strokeStyle = '#4a4a46';
      g.lineWidth = Math.max(3, rw.width * this.scale);
      g.beginPath();
      g.moveTo(rx0, ry);
      g.lineTo(rx1, ry);
      g.stroke();
      const [cx, cy] = this.toPx(b.center.x, b.center.z);
      label(g, b.team === 0 ? 'BLUE BASE' : 'RED BASE', cx, cy + (b.team === 0 ? -20 : 26), col, 13);
    }

    // Ground-unit boundary.
    g.setLineDash([6, 5]);
    g.strokeStyle = 'rgba(255,255,255,0.6)';
    g.lineWidth = 1.5;
    const [bx0, by0] = this.toPx(-GROUND_BOUNDS.x, -GROUND_BOUNDS.z);
    const [bx1, by1] = this.toPx(GROUND_BOUNDS.x, GROUND_BOUNDS.z);
    g.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
    g.setLineDash([]);

    // Spawns.
    for (const s of SPAWNS) {
      const [x, y] = this.toPx(s.x, s.z);
      g.fillStyle = s.team === 0 ? '#9bb8ea' : '#eaa49f';
      g.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
    for (const s of POINT_SPAWNS) {
      const [x, y] = this.toPx(s.x, s.z);
      g.fillStyle = '#ffffff';
      g.fillRect(x - 1, y - 1, 2, 2);
    }

    // Capture points.
    for (const p of POINTS) {
      const [x, y] = this.toPx(p.x, p.z);
      const col = p.start === 0 ? '#3f6fb5' : p.start === 1 ? '#c0463e' : '#e7e2cf';
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.beginPath();
      g.arc(x, y, Math.max(10, p.radius * this.scale * 2.2), 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = col;
      g.lineWidth = 3;
      g.stroke();
      label(g, p.id, x, y + 1, col, 15);
      label(g, p.name, x, y + 24, '#f3f0e6', 12);
    }
  }

  setIssues(issues) {
    this.issues = issues;
  }

  setReport(html) {
    this.report.innerHTML = html;
  }

  drawOverlay(px, pz, yaw) {
    const g = this.over.getContext('2d');
    g.clearRect(0, 0, SIZE, SIZE);
    g.strokeStyle = '#ff3b30';
    g.lineWidth = 2.5;
    for (const it of this.issues) {
      const [x, y] = this.toPx(it.x, it.z);
      g.beginPath();
      g.moveTo(x - 5, y - 5);
      g.lineTo(x + 5, y + 5);
      g.moveTo(x + 5, y - 5);
      g.lineTo(x - 5, y + 5);
      g.stroke();
    }
    const [x, y] = this.toPx(px, pz);
    g.save();
    g.translate(x, y);
    g.rotate(-yaw);
    g.fillStyle = '#ffd34d';
    g.strokeStyle = '#000';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, -10);
    g.lineTo(6, 7);
    g.lineTo(0, 3);
    g.lineTo(-6, 7);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
}

function label(g, text, x, y, color, size) {
  g.font = 'bold ' + size + 'px Segoe UI, Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(0,0,0,0.75)';
  g.strokeText(text, x, y);
  g.fillStyle = color;
  g.fillText(text, x, y);
}
