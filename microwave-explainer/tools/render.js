// Draws pictures in a hidden browser and (later) hands every frame to ffmpeg.
//
//   node tools/render.js sheets        -> out/sheets/*.png   (model sheets: every model on its own)
//   node tools/render.js sheets 06 07  -> only the sheets whose names contain 06 or 07
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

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
}
await browser.close();
server.close();
