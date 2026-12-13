// Draws every frame in a hidden browser and hands the pictures to ffmpeg.
//
//   node tools/render.js final           -> out/final.mp4   (full size, with out/music.wav if it exists)
//   node tools/render.js preview         -> out/preview.mp4 (half size, no sound, quick)
//   node tools/render.js stills          -> out/stills/*.png (one still per shot)
//   node tools/render.js at 12.5         -> any single moment
//   node tools/render.js lineup          -> out/lineup/sheet_*.png  (every character, nine to a sheet)
//   node tools/render.js hero <id|all>   -> out/hero/<id>.png       (a hero shot with its name card)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { FPS, DURATION, SHOTS } from '../src/timeline.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2] ?? 'stills';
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
fs.mkdirSync(path.join(root, 'out/stills'), { recursive: true });

const save = async (name, dataUrl) => { const file = path.join(root, 'out', name); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, png(dataUrl)); console.log('wrote', path.relative(root, file)); };
if (mode === 'lineup') {
  // character line-up sheets: nine characters to a sheet
  const ids = await page.evaluate(() => window.roleIds);
  for (let i = 0, n = 1; i < ids.length; i += 9, n++) {
    await save(`lineup/sheet_${n}.png`, await page.evaluate(([list, title, first]) => window.renderSheet(list, title, first), [ids.slice(i, i + 9), `THE CAST ${n}/${Math.ceil(ids.length / 9)}`, i + 1]));
  }
} else if (mode === 'anchors') {
  for (const t of process.argv.slice(3).map(Number)) {
    const st = await page.evaluate((tt) => window.debugState(tt), t);
    console.log(t, Object.entries(st.anchors).map(([k, v]) => `${k}:${Math.round(v[0])},${Math.round(v[1])}`).join('  '));
  }
} else if (mode === 'stills' || mode === 'at') {
  const times = mode === 'at' ? process.argv.slice(3).map(Number) : SHOTS.map((s) => +(s.t0 + Math.min(2.6, (s.t1 - s.t0) * 0.75)).toFixed(2)).concat([1.2, 4.8, 121, 124.5, 131.9]);
  for (const t of times) await save(`stills/t_${t.toFixed(2).padStart(6, '0')}.png`, await page.evaluate((tt) => window.renderTime(tt), t));
} else {
  const preview = mode === 'preview';
  const outFile = path.join(root, preview ? 'out/preview.mp4' : 'out/final.mp4');
  const music = path.join(root, 'out/music.wav');
  const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-'];
  if (!preview && fs.existsSync(music)) args.push('-i', music, '-c:a', 'aac', '-b:a', '192k', '-shortest');
  if (preview) args.push('-vf', 'scale=540:960:flags=neighbor', '-crf', '24');
  else args.push('-crf', process.env.CRF ?? '17', '-preset', 'slow');
  args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile);
  const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] });
  const from = Number(process.env.FROM ?? 0), to = Number(process.env.TO ?? DURATION);
  const f0 = Math.round(from * FPS), f1 = Math.round(to * FPS);
  const started = Date.now();
  for (let f = f0; f < f1; f++) {
    const buf = png(await page.evaluate(([n, o]) => window.renderFrame(n, o), [f, preview ? { watermark: 'PREVIEW' } : {}]));
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 60 === 0) process.stdout.write(`\rframe ${f}/${f1}  (${((Date.now() - started) / 1000).toFixed(0)} s)`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log(`\nwrote ${path.relative(root, outFile)}`);
}
await browser.close();
server.close();
