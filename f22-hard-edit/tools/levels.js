// Prints how loud each beat of out/music.wav is (a quick way to "see" the song: drops, breaks, builds).
import fs from 'node:fs';
import { BEAT } from '../src/timeline.js';
const f = process.argv[2] ?? 'out/music.wav';
const b = fs.readFileSync(f), n = (b.length - 44) / 4, per = Math.round(BEAT * 44100);
let line = '';
for (let k = 0; k * per < n; k++) {
  let s = 0, lo = 0, a = 0, hi = 0, h = 0;
  for (let i = k * per; i < Math.min(n, (k + 1) * per); i++) { const v = b.readInt16LE(44 + i * 4) / 32768; s += v * v; a += 0.02 * (v - a); lo += a * a; h += 0.13 * (v - h); hi += (v - h) * (v - h); }
  const db = (x) => (10 * Math.log10(x / per + 1e-9)).toFixed(0).padStart(4);
  line += `${db(s)}/${db(lo)}/${db(hi)}` + ((k + 1) % 4 === 0 ? `   | bar ${Math.floor(k / 4)}\n` : ' ');
}
console.log('each beat: overall dB / below 140 Hz / above 1 kHz\n' + line);
