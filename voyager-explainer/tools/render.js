// Draws frames in a hidden browser and hands the pictures to ffmpeg.
//   node tools/render.js sheets [name...]  -> out/sheets/*.png   (the model sheets; DEBUG=1 adds straight-on check views)
//   node tools/render.js stills            -> out/stills/*.png   (two moments from every shot)
//   node tools/render.js at 12.5 20        -> out/stills/t_12.50.png ... (any moments)
//   node tools/render.js preview           -> out/preview.mp4    (half size, no sound, quick)
//   node tools/render.js final             -> out/final.mp4 (with out/music.wav) and out/final-no-music.mp4 (with out/sfx.wav)
//   node tools/render.js sound             -> puts fresh out/music.wav and out/sfx.wav on the videos already rendered
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { FPS, DURATION, SHOTS } from '../src/timeline.js';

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
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GPU stall')) console.log('[page]', m.text()); });
page.on('pageerror', (e) => console.log('[page error]', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html${process.env.DEBUG ? '?debug' : ''}`);
await page.waitForFunction(() => window.ready === true, null, { timeout: 30000 });
const png = (d) => Buffer.from(d.slice(d.indexOf(',') + 1), 'base64');

if (mode === 'sheets') {
  fs.mkdirSync(path.join(root, 'out/sheets'), { recursive: true });
  const names = await page.evaluate(() => window.sheetNames);
  const want = process.argv.slice(3);
  for (let i = 0; i < names.length; i++) {
    if (want.length && !want.some((w) => names[i].includes(w))) continue;
    fs.writeFileSync(path.join(root, `out/sheets/${names[i]}.png`), png(await page.evaluate((k) => window.renderSheet(k), i)));
    console.log('wrote', `out/sheets/${names[i]}.png`);
  }
}
const mux = (video, wav, dst) => new Promise((res) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', video, '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-aac_pns', '0', '-shortest', '-movflags', '+faststart', dst], { stdio: 'inherit' }).on('close', res));
const O = (f) => path.join(root, 'out', f);
if (mode === 'stills' || mode === 'at') {
  fs.mkdirSync(O('stills'), { recursive: true });
  const times = mode === 'at' ? process.argv.slice(3).map(Number) : SHOTS.flatMap((s) => [s.t0 + 0.12, (s.t0 + s.t1) / 2, s.t1 - 0.12]);
  for (const t of times) {
    const file = O(`stills/t_${t.toFixed(2)}.png`);
    fs.writeFileSync(file, png(await page.evaluate((tt) => window.renderTime(tt), t)));
    console.log('wrote', path.relative(root, file));
  }
} else if (mode === 'sound') {
  await mux(O('picture.mp4'), O('music.wav'), O('final.mp4'));
  await mux(O('picture.mp4'), O('sfx.wav'), O('final-no-music.mp4'));
  console.log('new sound on out/final.mp4 and out/final-no-music.mp4');
} else if (mode === 'preview' || mode === 'final') {
  const preview = mode === 'preview';
  const outFile = preview ? O('preview.mp4') : O('picture.mp4');
  const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-'];
  if (preview) args.push('-vf', 'scale=540:960:flags=neighbor', '-crf', '24');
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
    // the picture is kept on its own (out/picture.mp4) so new sound can go on without drawing it again
    if (fs.existsSync(O('music.wav'))) { await mux(outFile, O('music.wav'), O('final.mp4')); console.log('wrote out/final.mp4'); }
    if (fs.existsSync(O('sfx.wav'))) { await mux(outFile, O('sfx.wav'), O('final-no-music.mp4')); console.log('wrote out/final-no-music.mp4'); }
  }
}
await browser.close();
server.close();
