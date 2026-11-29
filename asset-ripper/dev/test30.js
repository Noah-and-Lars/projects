// Unity Addressables: catalog.json decoded (internal ids, key / bucket / entry tables), every bundle fetched — also the
// ones the game never loaded — and unpacked; groups + keys listed; remote profile paths reported; catalog found through
// StreamingAssets/aa/settings.json even when the page hasn't requested it yet.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http');
const S = process.argv[2], ROOT = S + '/sites/site14', PORT = 8796, SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.json') ? 'application/json' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(PORT);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
async function rip(b, page) {
  const p = await (await b.newContext()).newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  await p.goto('http://127.0.0.1:' + PORT + '/' + page); await p.waitForTimeout(300);
  await p.evaluate(() => localStorage.setItem('__assetRipper.v2.settings', JSON.stringify({ opts: { keepAlive: false, deep: false } })));
  p.evaluate(SRC);
  await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length >= 1, null, { timeout: 30000 });
  await p.waitForTimeout(400);
  const sr = (s) => p.locator('#__gr_overlay ' + s);
  await sr('.tab:has-text("3:tools")').click();
  await sr('button:has-text("addressables")').click();
  await p.waitForTimeout(300);
  await p.waitForFunction(() => !window.__assetRipper.state.busy, null, { timeout: 30000 });
  return p;
}
(async () => {
  const b = await chromium.launch();
  try {
    const p = await rip(b, 'index.html');
    const items = await p.evaluate(() => window.__assetRipper.state.items.map((x) => x.path + ' [' + x.source + ']'));
    const levels = items.find((x) => /levels_assets_all_.*\.bundle \[/.test(x));
    check('bundle the game never loaded is added (source aa)', /\[aa\]$/.test(levels || ''), levels);
    check('both bundles unpacked (textures from each)', items.some((x) => /defaultlocalgroup.*_unpacked\/Texture2D\/red_green\.png/.test(x)) && items.some((x) => /levels_assets.*_unpacked\/Texture2D\/streamed\.png/.test(x)));
    const txt = await p.evaluate(async () => { const it = window.__assetRipper.state.items.find((x) => /catalog\.json_unpacked\/addressables\.txt$/.test(x.path)); return it ? await it.blob.text() : ''; });
    check('groups listed', /group defaultlocalgroup/.test(txt) && /group levels/.test(txt) && /group remote/.test(txt), txt.split('\n').filter((l) => /^group/.test(l)).join(' | '));
    check('asset keys with their bundle and type', /Player\s+←\s+Assets\/Prefabs\/Player\.prefab\s+\(UnityEngine\.GameObject\)/.test(txt), (txt.match(/.*Player.*/) || [''])[0].trim());
    check('labels kept as extra keys', /Level1\s+\[level\]\s+←\s+Assets\/Levels\/Level1\.asset/.test(txt), (txt.match(/.*Level1.*/) || [''])[0].trim());
    check('remote profile variable reported (not resolvable offline)', /\{MyCDN\.RemoteLoadPath\}/.test(txt) && /\[remote\]/.test(txt));
    const js = await p.evaluate(async () => JSON.parse(await window.__assetRipper.state.items.find((x) => /addressables\.json$/.test(x.path)).blob.text()));
    check('json: 3 bundles, 3 asset entries, runtime path resolved to StreamingAssets/aa', js.bundles.length === 3 && js.assets.length === 3 && /\/StreamingAssets\/aa\/WebGL\/defaultlocalgroup/.test(js.bundles[0].url || ''), JSON.stringify(js.bundles.map((x) => x.url)));
    // the catalog hasn't been requested yet: found through settings.json
    const q = await rip(b, 'quiet.html');
    const qi = await q.evaluate(() => window.__assetRipper.state.items.map((x) => x.path));
    check('quiet page: settings.json → catalog.json → bundles found by probing', qi.some((x) => /StreamingAssets\/aa\/catalog\.json$/.test(x)) && qi.filter((x) => /\.bundle$/.test(x)).length === 2, qi.filter((x) => /aa\//.test(x)).join(' '));
  } finally { await b.close(); srv.close(); }
})();
