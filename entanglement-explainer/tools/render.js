// Draws pictures in a hidden browser and (later) hands every frame to ffmpeg.
//
//   node tools/render.js sheets        -> out/sheets/*.png   (model sheets: every model on its own)
//   node tools/render.js stills        -> out/stills/*.png   (one per second of the video)
//   node tools/render.js at 12.5 13    -> out/stills/t_12.50.png ... (any moments)
//   node tools/render.js anchors 12.5  -> prints where the label anchors are on screen
//   node tools/render.js preview       -> out/preview.mp4    (half size, no sound, quick)
//   node tools/render.js final         -> out/final.mp4      (full size, with out/music.wav if it exists)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { FPS, DURATION } from '../src/timeline.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2] ?? 'sheets';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.png': 'image/png' };

const server = http.createServer((req, res) => {
  const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/index.html`;

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
page.on('pageerror', (e) => console.log('[page error]', e.message));
await page.goto(url);
await page.waitForFunction(() => window.ready === true, null, { timeout: 20000 });

const png = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');

if (mode === 'sheets') {
  fs.mkdirSync(path.join(root, 'out/sheets'), { recursive: true });
  const want = process.argv.slice(3);
  const names = (await page.evaluate(() => window.sheetNames)).filter((n) => !want.length || want.some((w) => n.includes(w)));
  for (const n of names) {
    const file = path.join(root, `out/sheets/${n}.png`);
    fs.writeFileSync(file, png(await page.evaluate((nn) => window.renderSheet(nn), n)));
    console.log('wrote', path.relative(root, file));
  }
} else if (mode === 'sheetanchors') {
  for (const n of process.argv.slice(3)) console.log(n, JSON.stringify(await page.evaluate((nn) => window.sheetAnchors(nn), n)));
} else if (mode === 'anchors') {
  for (const t of process.argv.slice(3).map(Number)) {
    const st = await page.evaluate((tt) => window.debugState(tt), t);
    console.log(t, Object.entries(st.anchors).filter(([, v]) => v[2] && v[0] > -200 && v[0] < 1280 && v[1] > -200 && v[1] < 2120).map(([k, v]) => `${k}:${Math.round(v[0])},${Math.round(v[1])}`).join('  '));
  }
} else if (mode === 'stills' || mode === 'at') {
  fs.mkdirSync(path.join(root, 'out/stills'), { recursive: true });
  const times = mode === 'at' ? process.argv.slice(3).map(Number) : Array.from({ length: DURATION }, (_, i) => i + 0.8);
  for (const t of times) {
    const file = path.join(root, `out/stills/t_${t.toFixed(2).padStart(5, '0')}.png`);
    fs.writeFileSync(file, png(await page.evaluate((tt) => window.renderTime(tt), t)));
    console.log('wrote', path.relative(root, file));
  }
} else {
  const preview = mode === 'preview';
  const outFile = path.join(root, preview ? 'out/preview.mp4' : 'out/final.mp4');
  const music = path.join(root, 'out/music.wav');
  fs.mkdirSync(path.join(root, 'out'), { recursive: true });
  const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-'];
  if (!preview && fs.existsSync(music)) args.push('-i', music, '-af', 'volume=0.93', '-c:a', 'aac', '-b:a', '256k', '-shortest');      // a little headroom: the sound encoder can overshoot on hard drum hits
  if (preview) args.push('-vf', 'scale=540:960:flags=neighbor', '-crf', '24');
  else args.push('-crf', process.env.CRF ?? '17', '-preset', 'slow');
  args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile);
  const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] });
  const total = Math.round(DURATION * FPS), started = Date.now();
  for (let f = 0; f < total; f++) {
    const buf = png(await page.evaluate(([n, o]) => window.renderFrame(n, o), [f, preview ? { watermark: 'PREVIEW' } : {}]));
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 60 === 0) process.stdout.write(`\rframe ${f}/${total}  (${((Date.now() - started) / 1000).toFixed(0)} s)`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log(`\nwrote ${path.relative(root, outFile)}`);
  const fx = path.join(root, 'out/fx.wav');
  if (!preview && fs.existsSync(fx)) {
    // the effects-only copy, for posting with a trending sound added in the app
    const nm = path.join(root, 'out/final-no-music.mp4');
    await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', outFile, '-i', fx, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'volume=0.93', '-c:a', 'aac', '-b:a', '256k', '-shortest', nm], { stdio: 'inherit' }).on('close', r));
    console.log(`wrote ${path.relative(root, nm)}`);
  }
}
await browser.close();
server.close();
