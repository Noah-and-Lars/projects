// Draws every frame in a hidden browser and hands the pictures to ffmpeg.
//
//   node tools/render.js sheets    -> out/sheets/*.png   (the model sheets: fixed views of every model)
//   node tools/render.js stills    -> out/stills/*.png   (two moments from every shot)
//   node tools/render.js preview   -> out/preview.mp4    (half size, no sound, quick)
//   node tools/render.js final     -> out/final.mp4      (full size, with the stand-in beat in out/music.wav)
//                                     out/final-no-music.mp4 (same picture, sound effects only: the one to post)
//                                     out/final-click.mp4    (effects + a click on every beat, for checking the timing)
//   node tools/render.js sound     -> puts out/music.wav and out/sfx.wav on the videos already rendered
//   node tools/render.js songs     -> out/final-song-b.mp4 ... the same picture with each alternative song
//   node tools/render.js at 12.5   -> out/stills/t_12.50.png (any single moment)
//   node tools/render.js anchors 12.5 -> prints where each label's target is on screen
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { FPS, DURATION, SHOTS, BPM, TAG, LAYOUT } from '../src/timeline.js';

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
const url = `http://127.0.0.1:${server.address().port}/index.html?bpm=${BPM}&layout=${LAYOUT}`;

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GPU stall')) console.log('[page]', m.text()); });
page.on('pageerror', (e) => console.log('[page error]', e.message));
await page.goto(url);
await page.waitForFunction(() => window.ready === true, null, { timeout: 20000 });

// CALM=1: the calmer cut (same shots and cuts; far less shake, no camera kicks, shorter glitches)
const CALM = !!process.env.CALM;
if (CALM) await page.evaluate(() => { window.CALM = true; });
const png = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
fs.mkdirSync(path.join(root, 'out/stills'), { recursive: true });

if (mode === 'sound') {
  // put a fresh soundtrack on the picture that is already rendered (no need to draw the frames again)
  const mux = (wav, dst) => new Promise((res) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(root, 'out/final.mp4'), '-i', path.join(root, wav), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-aac_pns', '0', '-shortest', '-movflags', '+faststart', path.join(root, dst)], { stdio: 'inherit' }).on('close', res));
  await mux('out/music.wav', 'out/tmp.mp4'); fs.renameSync(path.join(root, 'out/tmp.mp4'), path.join(root, 'out/final.mp4'));
  await mux('out/sfx.wav', 'out/final-no-music.mp4');
  console.log('new sound on out/final.mp4 and out/final-no-music.mp4');
} else if (mode === 'songs') {
  // the same picture with each alternative song (made with SONG=b node tools/music.js, and so on)
  for (const f of fs.readdirSync(path.join(root, 'out')).filter((n) => /^music-[a-z]\.wav$/.test(n))) {
    const dst = `out/final-song-${f[6]}.mp4`;
    await new Promise((res) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(root, 'out/final.mp4'), '-i', path.join(root, 'out', f), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-aac_pns', '0', '-shortest', '-movflags', '+faststart', path.join(root, dst)], { stdio: 'inherit' }).on('close', res));
    console.log('wrote', dst);
  }
} else if (mode === 'sheets') {
  fs.mkdirSync(path.join(root, 'out/sheets'), { recursive: true });
  const names = await page.evaluate(() => window.sheetNames);
  const want = process.argv.slice(3);
  for (let i = 0; i < names.length; i++) {
    if (want.length && !want.some((w) => names[i].includes(w))) continue;
    fs.writeFileSync(path.join(root, `out/sheets/${names[i]}.png`), png(await page.evaluate((k) => window.renderSheet(k), i)));
    console.log('wrote', `out/sheets/${names[i]}.png`);
  }
} else if (mode === 'anchors') {
  for (const t of process.argv.slice(3).map(Number)) {
    const st = await page.evaluate((tt) => window.debugState(tt), t);
    console.log(t, Object.entries(st.anchors).map(([k, v]) => `${k}:${Math.round(v[0])},${Math.round(v[1])}`).join('  '));
  }
} else if (mode === 'stills' || mode === 'at') {
  // 'stills' = two moments from every shot (just after it starts, and near its end)
  const times = mode === 'at' ? process.argv.slice(3).map(Number) : SHOTS.flatMap((s) => [s.t0 + 0.1, s.t1 - 0.1]);
  const opts = process.env.CLEAN ? { clean: true } : {};
  for (const t of times) {
    const file = path.join(root, `out/stills/t_${t.toFixed(2)}.png`);
    fs.writeFileSync(file, png(await page.evaluate(([tt, o]) => window.renderTime(tt, o), [t, opts])));
    console.log('wrote', path.relative(root, file));
  }
} else {
  const preview = mode === 'preview';
  const outFile = path.join(root, preview ? 'out/preview.mp4' : CALM ? `out/final-calm${TAG}.mp4` : `out/final${TAG}.mp4`);
  const music = path.join(root, process.env.MUSIC ?? `out/music${TAG}.wav`);
  const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-'];
  if (!preview && fs.existsSync(music)) args.push('-i', music, '-c:a', 'aac', '-b:a', '256k', '-aac_pns', '0', '-shortest');
  if (preview) args.push('-vf', 'scale=540:960:flags=neighbor', '-crf', '24');
  else args.push('-crf', process.env.CRF ?? '17', '-preset', 'slow');
  args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile);
  const ff = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] });
  const total = Math.round(DURATION * FPS);
  const started = Date.now();
  for (let f = 0; f < total; f++) {
    const buf = png(await page.evaluate(([n, o]) => window.renderFrame(n, o), [f, preview ? { watermark: 'PREVIEW' } : {}]));
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 60 === 0) process.stdout.write(`\rframe ${f}/${total}  (${((Date.now() - started) / 1000).toFixed(0)} s)`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log(`\nwrote ${path.relative(root, outFile)}`);
  // a second copy with the same picture and only the sound effects, for putting a trending sound over in the app
  const sfx = path.join(root, `out/sfx${TAG}.wav`);
  if (!preview && !CALM && fs.existsSync(sfx)) {
    const alt = path.join(root, `out/final-no-music${TAG}.mp4`);
    await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', outFile, '-i', sfx, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-aac_pns', '0', '-shortest', '-movflags', '+faststart', alt], { stdio: 'inherit' }).on('close', r));
    console.log(`wrote ${path.relative(root, alt)}`);
    const click = path.join(root, `out/click${TAG}.wav`), clk = path.join(root, `out/final-click${TAG}.mp4`);
    if (fs.existsSync(click)) { await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', outFile, '-i', click, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-aac_pns', '0', '-shortest', '-movflags', '+faststart', clk], { stdio: 'inherit' }).on('close', r)); console.log(`wrote ${path.relative(root, clk)}`); }
  }
}
await browser.close();
server.close();
