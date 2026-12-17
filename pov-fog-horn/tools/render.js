// Draws frames in a hidden browser and hands the pictures to ffmpeg.
//   node tools/render.js stills            -> out/stills/*.png   (the fixed checkpoint moments in frame.js)
//   node tools/render.js at 1.5 20         -> out/stills/t_1.50.png ... (any moments)
//   node tools/render.js preview           -> out/preview.mp4    (half size, no sound, quick)
//   node tools/render.js final             -> out/final.mp4 (picture + out/sound.wav)
//   node tools/render.js sound             -> puts fresh sound on the picture already rendered
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { FPS, DURATION } from '../src/timeline.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2] ?? 'stills';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png', '.json': 'application/json', '.mjs': 'text/javascript' };
const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
page.on('pageerror', (e) => console.log('[page error]', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
await page.waitForFunction(() => window.ready === true, null, { timeout: 30000 });
const png = (d) => Buffer.from(d.slice(d.indexOf(',') + 1), 'base64');
const O = (f) => path.join(root, 'out', f);
const mux = (video, wav, dst) => new Promise((res) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-aac_pns', '0', '-shortest', '-movflags', '+faststart', dst], { stdio: 'inherit' }).on('close', res));

if (mode === 'stills') {
  fs.mkdirSync(O('stills'), { recursive: true });
  const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
  for (const name of await page.evaluate(() => window.stillNames)) {
    if (only && !only.test(name)) continue;
    fs.writeFileSync(O(`stills/${name}.png`), png(await page.evaluate((k) => window.renderStill(k), name)));
    console.log('wrote', `out/stills/${name}.png`);
  }
} else if (mode === 'at') {
  fs.mkdirSync(O('stills'), { recursive: true });
  for (const t of process.argv.slice(3).map(Number)) {
    fs.writeFileSync(O(`stills/t_${t.toFixed(2)}.png`), png(await page.evaluate(([tt, o]) => window.renderTime(tt, o), [t, JSON.parse(process.env.OPTS ?? '{}')])));
    console.log('wrote', `out/stills/t_${t.toFixed(2)}.png`);
  }
} else if (mode === 'face') {
  // node tools/render.js face  -> out/face.png (the face alone, for design rounds). FACE='{"k":0.6}' to change it
  fs.mkdirSync(O(''), { recursive: true });
  fs.writeFileSync(O('face.png'), png(await page.evaluate((f) => window.renderFace(f.F ?? f, f.view ?? {}), JSON.parse(process.env.FACE ?? '{}'))));
  console.log('wrote out/face.png');
} else if (mode === 'debug') {
  for (const t of process.argv.slice(3).map(Number)) console.log(t, JSON.stringify(await page.evaluate((tt) => window.debugState(tt), t)));
} else if (mode === 'test') {
  // node tools/render.js test hall  -> out/test-hall.mp4 (a test scene on its own; sound from out/test-hall.wav if there)
  const name = process.argv[3] ?? 'hall', len = Number(process.env.LEN ?? 13);
  const outFile = O(`test-${name}-picture.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-crf', '19', '-preset', 'medium', '-profile:v', 'high', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = 0; f < Math.round(len * FPS); f++) {
    const buf = png(await page.evaluate(([n, nm]) => window.renderTime(n, { test: nm }), [f / FPS, name]));
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r));
  if (fs.existsSync(O(`test-${name}.wav`))) { await mux(outFile, O(`test-${name}.wav`), O(`test-${name}.mp4`)); console.log(`wrote out/test-${name}.mp4`); } else console.log(`wrote ${path.relative(root, outFile)} (no sound)`);
} else if (mode === 'sound') {
  await mux(O('picture.mp4'), O('sound.wav'), O('final.mp4'));
  console.log('new sound on out/final.mp4');
} else if (mode === 'preview' || mode === 'final') {
  const preview = mode === 'preview';
  const outFile = preview ? O('preview.mp4') : O('picture.mp4');
  const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-'];
  if (preview) args.push('-vf', 'scale=540:960', '-crf', '24');
  else args.push('-crf', process.env.CRF ?? '17', '-preset', 'slow', '-profile:v', 'high');
  args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile);
  const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] });
  const total = Math.round(DURATION * FPS), started = Date.now();
  for (let f = 0; f < total; f++) {
    const buf = png(await page.evaluate((n) => window.renderFrame(n), f));
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 60 === 0) process.stdout.write(`\rframe ${f}/${total}  (${((Date.now() - started) / 1000).toFixed(0)} s)`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log(`\nwrote ${path.relative(root, outFile)}`);
  if (!preview) {
    if (fs.existsSync(O('sound.wav'))) { await mux(outFile, O('sound.wav'), O('final.mp4')); console.log('wrote out/final.mp4'); }
  }
}
await browser.close();
server.close();
