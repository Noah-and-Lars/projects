// Draws frames in a hidden browser and hands the pictures to ffmpeg.
//   node tools/render.js sheets [name...]  -> out/sheets/*.png   (the model sheets)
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
await browser.close();
server.close();
