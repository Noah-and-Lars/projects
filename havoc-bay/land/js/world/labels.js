// All sign texts drawn into one canvas texture, so every sign shares one material.

import * as THREE from 'three';

const COLS = 4;
const ROWS = 8;
const CW = 256;
const CH = 128;

export class LabelAtlas {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = COLS * CW;
    this.canvas.height = ROWS * CH;
    this.ctx = this.canvas.getContext('2d');
    this.cells = new Map();
    this.next = 0;
    this.tex = null;
  }

  // Returns the UV rectangle for `text`, drawing it the first time.
  add(text) {
    if (this.cells.has(text)) {
      return this.cells.get(text);
    }
    if (this.next >= COLS * ROWS) {
      console.warn('LabelAtlas full; reusing the last cell for', text);
      return this.cells.values().next().value;
    }
    const i = this.next++;
    const cx = (i % COLS) * CW;
    const cy = Math.floor(i / COLS) * CH;
    const g = this.ctx;
    g.fillStyle = '#e9e4d6';
    g.fillRect(cx, cy, CW, CH);
    g.strokeStyle = '#2f2a22';
    g.lineWidth = 8;
    g.strokeRect(cx + 6, cy + 6, CW - 12, CH - 12);
    g.fillStyle = '#1f1c17';
    let size = 72;
    g.font = 'bold ' + size + 'px Arial, Helvetica, sans-serif';
    while (g.measureText(text).width > CW - 36 && size > 20) {
      size -= 4;
      g.font = 'bold ' + size + 'px Arial, Helvetica, sans-serif';
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, cx + CW / 2, cy + CH / 2 + 4);
    const W = this.canvas.width;
    const H = this.canvas.height;
    const cell = {
      u0: cx / W,
      u1: (cx + CW) / W,
      v0: 1 - (cy + CH) / H,
      v1: 1 - cy / H,
    };
    this.cells.set(text, cell);
    if (this.tex) {
      this.tex.needsUpdate = true;
    }
    return cell;
  }

  texture() {
    if (!this.tex) {
      this.tex = new THREE.CanvasTexture(this.canvas);
      this.tex.colorSpace = THREE.SRGBColorSpace;
      this.tex.anisotropy = 4;
    }
    return this.tex;
  }
}
