// Source maps → original source tree: inline data: map, external map (webpack://, node_modules, ../ escape attempt),
// map without sourcesContent (sources fetched next to it), a .map found without a comment, a map named only by the
// SourceMap header. Results are virtual files under _src/; the zip includes them only when asked.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http'); const { execSync } = require('child_process');
const S = process.argv[2], ROOT = S + '/sites/site13', PORT = 8795, SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', map: 'application/json', scss: 'text/plain' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const h = { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' };
  if (f.endsWith('hdr.min.js')) h.SourceMap = '../maps/hdr.map';
  r.writeHead(200, h); r.end(q.method === 'HEAD' ? undefined : fs.readFileSync(f)); }).listen(PORT);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
(async () => {
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('PAGEERR', e.message));
    await p.goto('http://127.0.0.1:' + PORT + '/');
    await p.evaluate(() => localStorage.setItem('__assetRipper.v2.settings', JSON.stringify({ opts: { keepAlive: false } })));
    p.evaluate(SRC);
    await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length >= 4, null, { timeout: 30000 });
    await p.waitForTimeout(500);
    const items = () => p.evaluate(() => window.__assetRipper.state.items.map((x) => x.path));
    check('deep crawl finds a .map that no comment mentions (<script>.map)', (await items()).includes('js/nocomment.min.js.map'), (await items()).filter((x) => /\.map$/.test(x)).join(' '));
    const sr = (s) => p.locator('#__gr_overlay ' + s);
    await sr('.tab:has-text("3:tools")').click();
    await sr('button:has-text("rebuild sources")').click();
    await p.waitForTimeout(300);
    await p.waitForFunction(() => !window.__assetRipper.state.busy, null, { timeout: 30000 });
    const src = await p.evaluate(() => window.__assetRipper.state.items.filter((x) => x.source === 'srcmap').map((x) => x.path).sort());
    const text = (f) => p.evaluate(async (f) => { const it = window.__assetRipper.state.items.find((x) => x.path === f); return it ? await it.blob.text() : null; }, f);
    check('inline data: map → webpack://demo/./src/* rebuilt', src.includes('_src/app.min.js/demo/src/main.ts') && src.includes('_src/app.min.js/demo/src/util/math.ts'), src.join(' '));
    check('…with the original content', /import \{ add \}/.test(await text('_src/app.min.js/demo/src/main.ts') || ''));
    check('external map: ../../ and webpack:/// node_modules paths kept tidy', src.includes('_src/lib.min.js/src/lib/index.js') && src.includes('_src/lib.min.js/node_modules/tiny-lib/dist/tiny.js'));
    check('../ escapes can\'t leave _src/', src.every((x) => x.startsWith('_src/') && !x.includes('..')) && src.includes('_src/lib.min.js/etc/passwd'));
    check('no sourcesContent → sources fetched next to the map', /\$red/.test(await text('_src/site.min.css/scss/site.scss') || ''), String(await text('_src/site.min.css/scss/site.scss')).slice(0, 20));
    check('map without a comment (probed <script>.map)', /found without a comment/.test(await text('_src/nocomment.min.js/src/hidden.js') || ''));
    check('map named only by the SourceMap header', /SourceMap header/.test(await text('_src/hdr.min.js/src/header-only.js') || ''), src.filter((x) => /hdr/.test(x)).join(' '));
    // zip: only with the option
    let [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Download ZIP")').click()]);
    await d.saveAs(S + '/srcmap1.zip');
    check('zip leaves _src/ out by default', !/_src\//.test(execSync('unzip -l "' + S + '/srcmap1.zip"').toString()));
    await p.evaluate(() => { const c = document.querySelector('#__gr_overlay').shadowRoot.querySelector('input[aria-label="Include original sources"]'); c.checked = true; c.dispatchEvent(new Event('change')); });
    [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Download ZIP")').click()]);
    await d.saveAs(S + '/srcmap2.zip');
    check('zip includes _src/ with "Include original sources"', /_src\/app\.min\.js\/demo\/src\/main\.ts/.test(execSync('unzip -l "' + S + '/srcmap2.zip"').toString()));
  } finally { await b.close(); srv.close(); }
})();
