// Worn country-road asphalt drawn on a canvas at load: grain, wheel-polished tracks, a faded
// broken centre line, cracks (long and crazed), dark repair patches, potholes and crumbling
// gravel edges. A matching normal map makes cracks and potholes catch the light.
// One tile is 8 m across (the road's width) and 32 m along it.

import * as THREE from 'three';
import { mulberry32 } from '../core/mathx.js';

const W = 256;
const H = 1024;

export function makeRoadTextures(anisotropy) {
  const rand = mulberry32(1234);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  // Height field drawn alongside, for the normal map (0 = surface, negative = dips).
  const hc = document.createElement('canvas');
  hc.width = W;
  hc.height = H;
  const hg = hc.getContext('2d');
  hg.fillStyle = 'rgb(128,128,128)';
  hg.fillRect(0, 0, W, H);

  // Base asphalt with fine grain.
  g.fillStyle = '#5e5c58';
  g.fillRect(0, 0, W, H);
  const img = g.getImageData(0, 0, W, H);
  for (let i = 0; i < W * H; i++) {
    const n = (rand() - 0.5) * 26 + (rand() < 0.02 ? 30 : 0);
    img.data[i * 4] += n;
    img.data[i * 4 + 1] += n;
    img.data[i * 4 + 2] += n * 0.9;
  }
  g.putImageData(img, 0, 0);

  // Wheel tracks polished lighter, and a darker oily strip down each lane's middle.
  for (const u of [0.22, 0.38, 0.62, 0.78]) {
    const grd = g.createLinearGradient((u - 0.06) * W, 0, (u + 0.06) * W, 0);
    grd.addColorStop(0, 'rgba(160,156,148,0)');
    grd.addColorStop(0.5, 'rgba(160,156,148,0.14)');
    grd.addColorStop(1, 'rgba(160,156,148,0)');
    g.fillStyle = grd;
    g.fillRect((u - 0.06) * W, 0, 0.12 * W, H);
  }
  for (const u of [0.3, 0.7]) {
    g.fillStyle = 'rgba(30,28,26,0.12)';
    g.fillRect((u - 0.02) * W, 0, 0.04 * W, H);
  }

  // Repair patches: darker, sharper-edged rectangles.
  for (let i = 0; i < 7; i++) {
    const w = (0.12 + rand() * 0.3) * W;
    const h = (40 + rand() * 160);
    const x = rand() * (W - w);
    const y = rand() * (H - h);
    g.fillStyle = 'rgba(38,37,35,' + (0.45 + rand() * 0.3) + ')';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(20,20,20,0.5)';
    g.lineWidth = 1.5;
    g.strokeRect(x, y, w, h);
  }

  // Faded, broken centre line.
  for (let y = 0; y < H; y += 128) {
    if (rand() < 0.25) {
      continue;
    }
    g.fillStyle = 'rgba(214,206,170,' + (0.25 + rand() * 0.35) + ')';
    const len = 60 + rand() * 20;
    g.fillRect(W / 2 - 3, y + 20, 6, len);
  }

  // Cracks: long wandering ones, branching, and patches of crazing.
  const crack = (x, y, ang, len, width, depth) => {
    g.strokeStyle = 'rgba(18,17,16,0.85)';
    hg.strokeStyle = 'rgb(' + (128 - depth) + ',' + (128 - depth) + ',' + (128 - depth) + ')';
    g.lineWidth = width;
    hg.lineWidth = width + 1;
    g.beginPath();
    hg.beginPath();
    g.moveTo(x, y);
    hg.moveTo(x, y);
    for (let s = 0; s < len; s += 6) {
      // Mostly straight with small kinks, like real cracks.
      ang += (rand() - 0.5) * 0.35 + (rand() < 0.08 ? (rand() - 0.5) * 1.2 : 0);
      x += Math.cos(ang) * 6;
      y += Math.sin(ang) * 6;
      g.lineTo(x, y);
      hg.lineTo(x, y);
      if (rand() < 0.06 && width > 1) {
        crack(x, y, ang + (rand() < 0.5 ? 1 : -1) * (0.6 + rand()), len * 0.35, width * 0.6, depth * 0.7);
      }
    }
    g.stroke();
    hg.stroke();
  };
  for (let i = 0; i < 9; i++) {
    crack(rand() * W, rand() * H, Math.PI / 2 + (rand() - 0.5) * 1.2, 120 + rand() * 260, 1.6 + rand(), 60);
  }
  for (let i = 0; i < 6; i++) {
    crack(rand() * W, rand() * H, rand() * Math.PI * 2, 40 + rand() * 80, 1.2, 50);
  }
  for (let p = 0; p < 4; p++) {
    const cx = rand() * W;
    const cy = rand() * H;
    for (let i = 0; i < 14; i++) {
      // Crazing: short criss-crossing cracks in one patch.
      crack(cx + (rand() - 0.5) * 40, cy + (rand() - 0.5) * 60, (rand() < 0.5 ? 0 : Math.PI / 2) + (rand() - 0.5) * 0.6, 14 + rand() * 16, 0.9, 35);
    }
  }

  // Potholes: dark ragged hollows with a lighter broken rim.
  for (let i = 0; i < 5; i++) {
    const x = (0.15 + rand() * 0.7) * W;
    const y = rand() * H;
    const r = 6 + rand() * 12;
    g.fillStyle = 'rgba(120,114,104,0.6)';
    g.beginPath();
    g.ellipse(x, y, r * 1.35, r * 1.1, rand(), 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(28,24,20,0.95)';
    g.beginPath();
    g.ellipse(x, y, r, r * 0.8, rand(), 0, Math.PI * 2);
    g.fill();
    const grd = hg.createRadialGradient(x, y, 0, x, y, r * 1.2);
    grd.addColorStop(0, 'rgb(40,40,40)');
    grd.addColorStop(0.8, 'rgb(110,110,110)');
    grd.addColorStop(1, 'rgba(128,128,128,0)');
    hg.fillStyle = grd;
    hg.beginPath();
    hg.arc(x, y, r * 1.2, 0, Math.PI * 2);
    hg.fill();
  }

  // Crumbling edges: gravel and dirt eating into the tarmac, raggedly.
  for (const side of [0, 1]) {
    for (let y = 0; y < H; y += 4) {
      const reach = (0.04 + rand() * 0.05 + (rand() < 0.05 ? 0.08 : 0)) * W;
      const x0 = side === 0 ? 0 : W - reach;
      g.fillStyle = 'rgba(104,92,72,' + (0.75 + rand() * 0.25) + ')';
      g.fillRect(x0, y, reach, 4);
      for (let k = 0; k < 3; k++) {
        g.fillStyle = 'rgba(' + (120 + rand() * 40) + ',' + (110 + rand() * 30) + ',' + (90 + rand() * 20) + ',0.8)';
        g.fillRect(x0 + rand() * reach, y + rand() * 4, 2, 2);
      }
    }
  }

  // Normal map from the height canvas.
  const hd = hg.getImageData(0, 0, W, H).data;
  const nc = document.createElement('canvas');
  nc.width = W;
  nc.height = H;
  const ng = nc.getContext('2d');
  const nimg = ng.createImageData(W, H);
  const at = (x, y) => hd[(((y + H) % H) * W + ((x + W) % W)) * 4] / 255;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 3;
      const dy = (at(x, y + 1) - at(x, y - 1)) * 3;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * W + x) * 4;
      nimg.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      nimg.data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      nimg.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      nimg.data[i + 3] = 255;
    }
  }
  ng.putImageData(nimg, 0, 0);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = new THREE.CanvasTexture(nc);
  normalMap.colorSpace = THREE.NoColorSpace;
  for (const t of [map, normalMap]) {
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy || 8;
  }
  return { map, normalMap, tileLength: 32 };
}
