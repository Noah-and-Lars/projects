// Glue for the renderer: window.renderTime(t), window.renderFrame(n), window.renderStill(name).
import { FPS } from './timeline.js';
import { drawFrame, STILLS } from './frame.js';
import { loadMap } from './map.js';

const canvas = document.getElementById('out');
const ctx = canvas.getContext('2d');
const FONTS = [['Inter', 500], ['Inter', 600], ['Inter', 700], ['Inter', 800], ['Plex', 400], ['Plex', 500]];
const file = (fam, w) => fam === 'Inter' ? `assets/inter-latin-${w}-normal.woff2` : `assets/ibm-plex-mono-latin-${w}-normal.woff2`;
await Promise.all(FONTS.map(async ([fam, w]) => { const f = new FontFace(fam, `url(${file(fam, w)})`, { weight: String(w) }); await f.load(); document.fonts.add(f); }));
await loadMap();

const shot = () => canvas.toDataURL('image/png');
window.renderTime = (t) => { drawFrame(ctx, t); return shot(); };
window.renderFrame = (n) => window.renderTime(n / FPS);
window.stillNames = Object.keys(STILLS);
window.renderStill = (name) => { drawFrame(ctx, STILLS[name]); return shot(); };
const q = new URLSearchParams(location.search);
if (q.has('t')) drawFrame(ctx, Number(q.get('t')));
window.ready = true;
