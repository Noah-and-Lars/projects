// Draws every frame in a hidden browser and hands the pictures to ffmpeg.
//
//   node tools/render.js lineup          -> out/lineup/sheet_*.png  (every character, nine to a sheet)
//   node tools/render.js hero <id|all>   -> out/hero/<id>.png       (a hero shot with its name card)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2] ?? 'lineup';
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
} else if (mode === 'hero') {
  // node tools/render.js hero <role id> [seconds into the shot] [camera 0-3]
  const ids = process.argv[3] === 'all' ? await page.evaluate(() => window.roleIds) : [process.argv[3]];
  const age = Number(process.argv[4] ?? 3), cam = process.argv[5];
  for (const [i, id] of ids.entries()) await save(`hero/${id}.png`, await page.evaluate(([a, b, c]) => window.renderHero(a, b, 4, c), [id, age, Number(cam ?? i)]));
}
await browser.close();
server.close();
