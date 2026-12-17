// Checks a finished video before it is sent to anyone.
//   node tools/check.js [file]      (default: out/final.mp4)
// 1. the file format Instagram wants   2. loudness and peak
// 3. FLASHES: counts full-screen brightness steps and flashes in every one-second window (limit: 3 a second;
//    this video means to have none except the one jump scare: a step up when the face appears, a step down
//    at the cut to black)
import { execFileSync, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FPS, DURATION } from '../src/timeline.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.resolve(process.argv[2] ?? path.join(root, 'out/final.mp4'));
let ok = true;
const say = (good, msg) => { if (!good) ok = false; console.log(`${good ? 'OK  ' : 'FAIL'}  ${msg}`); };

// ---- 1. format ----
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]).toString());
const v = probe.streams.find((s) => s.codec_type === 'video'), a = probe.streams.find((s) => s.codec_type === 'audio');
say(v.width === 1080 && v.height === 1920, `size ${v.width}x${v.height}`);
say(v.codec_name === 'h264' && v.profile === 'High' && v.pix_fmt === 'yuv420p', `video ${v.codec_name} ${v.profile} ${v.pix_fmt}`);
say(v.r_frame_rate === `${FPS}/1`, `frame rate ${v.r_frame_rate}`);
say(Math.abs(Number(probe.format.duration) - DURATION) < 0.06, `length ${Number(probe.format.duration).toFixed(2)} s (wanted ${DURATION})`);
say(!!a && a.codec_name === 'aac' && a.channels === 2, `sound ${a ? `${a.codec_name} ${a.channels} channels ${a.sample_rate} Hz` : 'MISSING'}`);

// ---- 2. loudness ----
const eb = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
const sum = eb.slice(eb.lastIndexOf('Summary:'));
const I = Number(/I:\s+(-?[\d.]+) LUFS/.exec(sum)[1]), peak = Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(sum)[1]);
say(peak < -1, `true peak ${peak} dBFS (must be under -1)`);
console.log(`      loudness ${I} LUFS`);

// ---- 3. flashes ----
// The picture is shrunk to a 16 x 28 grid of cells. A "flash step" is a frame where at least a quarter
// of the screen gets brighter (or darker) by 10% of full brightness or more at once. Two opposite steps
// make one flash (the usual broadcasting / web-accessibility definition).
const GW = 16, GH = 28, n = GW * GH;
const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `scale=${GW}:${GH}:flags=area,format=rgb24`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 28 }).stdout;
const frames = raw.length / (n * 3);
const lin = (c) => Math.pow(c / 255, 2.2);
const lum = [], red = [];
for (let f = 0; f < frames; f++) {
  const L = new Float32Array(n); let r = 0;
  for (let i = 0; i < n; i++) { const o = (f * n + i) * 3; const R = raw[o], G = raw[o + 1], B = raw[o + 2]; L[i] = 0.2126 * lin(R) + 0.7152 * lin(G) + 0.0722 * lin(B); if (R > 150 && R / (R + G + B + 1) > 0.8) r++; }
  lum.push(L); red.push(r / n);
}
const steps = [];                                 // { f, dir }
for (let f = 1; f <= frames; f++) {               // the last step compares the final frame with the first: the video loops
  const A = lum[f - 1], Bf = lum[f % frames]; let up = 0, down = 0;
  for (let i = 0; i < n; i++) { const d = Bf[i] - A[i]; if (d >= 0.1 && A[i] < 0.8) up++; else if (d <= -0.1 && Bf[i] < 0.8) down++; }
  if (up / n >= 0.25) steps.push({ f, dir: 1 }); else if (down / n >= 0.25) steps.push({ f, dir: -1 });
}
// pair opposite steps into flashes
const flashes = []; let last = null;
for (const s of steps) { if (last && last.dir !== s.dir) { flashes.push(s.f); last = null; } else last = s; }
let worst = 0, worstAt = 0;
for (let f0 = 0; f0 < frames; f0++) { const c = flashes.filter((f) => f >= f0 && f < f0 + FPS).length + flashes.filter((f) => f + frames >= f0 && f + frames < f0 + FPS).length; if (c > worst) { worst = c; worstAt = f0; } }
say(worst <= 3, `most full-screen flashes in any one second: ${worst} (at ${(worstAt / FPS).toFixed(2)} s). Limit 3.`);
console.log(`      ${steps.length} big brightness steps and ${flashes.length} flashes in the whole video, at: ${flashes.map((f) => (f / FPS).toFixed(2)).join(' ')}`);
// ---- 4. red ---- (the face prints grey: there must be no strong red anywhere)
const maxRed = Math.max(...red);
say(maxRed < 0.01, `largest share of the screen that is ever strong red: ${(maxRed * 100).toFixed(2)}% (must stay under 1%)`);
console.log(`      brightness steps at: ${steps.map((x) => `${(x.f / FPS).toFixed(2)}${x.dir > 0 ? '+' : '-'}`).join(' ')}`);
console.log(ok ? '\nAll checks passed.' : '\nSOMETHING FAILED - see above.');
process.exit(ok ? 0 : 1);
