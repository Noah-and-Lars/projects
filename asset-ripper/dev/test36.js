// Runtime memory / file-system dump: walks an Emscripten-style in-memory FS (unityInstance.Module.FS) — including a file
// made at runtime and an IDBFS-style mount — and carves PNG / WAV / GLB / OGG / ZIP data out of the WASM heap.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http');
const S = process.argv[2], ROOT = S + '/sites/site20', PORT = 8801, SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(PORT);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
(async () => {
  const b = await chromium.launch();
  try {
    const p = await (await b.newContext()).newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message));
    await p.goto('http://127.0.0.1:' + PORT + '/'); await p.waitForFunction(() => window.done === true);
    await p.evaluate(() => localStorage.setItem('__assetRipper.v2.settings', JSON.stringify({ opts: { keepAlive: false, deep: false } })));
    p.evaluate(SRC);
    await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy, null, { timeout: 30000 });
    const sr = (s) => p.locator('#__gr_overlay ' + s);
    await sr('.tab:has-text("3:tools")').click();
    await p.evaluate(() => { const c = document.querySelector('#__gr_overlay').shadowRoot.querySelector('input[aria-label="Carve the heap"]'); c.checked = true; });
    await sr('button:has-text("dump memory")').click();
    await p.waitForTimeout(300);
    await p.waitForFunction(() => !window.__assetRipper.state.busy, null, { timeout: 30000 });
    const it = await p.evaluate(() => window.__assetRipper.state.items.filter((x) => x.source === 'runtime').map((x) => x.path + ':' + x.size));
    const has = (rx) => it.find((x) => rx.test(x));
    check('in-memory FS walked (config + IDBFS-style save)', !!has(/^_runtime\/fs\/data\/config\.json:/) && !!has(/^_runtime\/fs\/idbfs\/save\/slot1\.dat:5$/), it.filter((x) => /fs\//.test(x)).join(' '));
    check('file created at runtime included', !!has(/^_runtime\/fs\/tmp\/unpacked\/level2\.json:/));
    check('/dev skipped', !has(/\/dev\//));
    const txt = await p.evaluate(async () => await window.__assetRipper.state.items.find((x) => /level2\.json$/.test(x.path)).blob.text());
    check('runtime file content', /"unpacked":true/.test(txt), txt);
    const sizes = { png: 168, wav: 66194, glb: 1128, ogg: 487, zip: 243 };
    for (const [ext, n] of Object.entries(sizes)) check('heap carving: ' + ext + ' found with its exact length', !!has(new RegExp('^_runtime/heap/0x[0-9a-f]+\\.' + ext + ':' + n + '$')), it.filter((x) => x.endsWith(':' + n) || x.includes('.' + ext)).join(' '));
    const png = await p.evaluate(async () => { const x = window.__assetRipper.state.items.find((i) => /heap\/.*\.png$/.test(i.path)); const bm = await createImageBitmap(x.blob); return bm.width + 'x' + bm.height; });
    check('carved PNG decodes', png === '32x24', png);
    const viaApi = await p.evaluate(() => window.__assetRipper.api.run('memory_dump', { heap: false }));
    check('AI / cockpit tool memory_dump', /in-memory file system/.test(viaApi), String(viaApi).slice(0, 80));
  } finally { await b.close(); srv.close(); }
})();
