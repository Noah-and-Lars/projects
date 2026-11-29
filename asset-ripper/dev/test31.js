// PlayCanvas: __settings__.js + config.json + scene files → every asset (and its compressed-texture variants) added,
// labelled with its PlayCanvas type and name; scripts, scenes, engine and start files included; summary written.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http');
const S = process.argv[2], ROOT = S + '/sites/site15', PORT = 8797, SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.json') ? 'application/json' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(PORT);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
(async () => {
  const b = await chromium.launch();
  try {
    const p = await (await b.newContext()).newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message));
    await p.goto('http://127.0.0.1:' + PORT + '/'); await p.waitForTimeout(300);
    await p.evaluate(() => localStorage.setItem('__assetRipper.v2.settings', JSON.stringify({ opts: { keepAlive: false, deep: false } })));
    p.evaluate(SRC);
    await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length >= 1, null, { timeout: 30000 });
    await p.waitForTimeout(400);
    check('engine detected as PlayCanvas', await p.evaluate(() => window.__assetRipper.state.engines.includes('PlayCanvas')));
    const before = await p.evaluate(() => window.__assetRipper.state.items.length);
    const sr = (s) => p.locator('#__gr_overlay ' + s);
    await sr('.tab:has-text("3:tools")').click();
    await sr('button:has-text("playcanvas")').click();
    await p.waitForTimeout(300);
    await p.waitForFunction(() => !window.__assetRipper.state.busy, null, { timeout: 30000 });
    const it = await p.evaluate(() => window.__assetRipper.state.items.map((x) => ({ p: x.path, s: x.source, t: x.aiTag || '' })));
    const get = (rx) => it.find((x) => rx.test(x.p));
    check('assets the game never loaded are added (glb, audio, json, script, template)', ['car.glb', 'engine.ogg', 'levels.json', 'player.js', 'Enemy.json'].every((f) => it.some((x) => x.p.endsWith('/' + f))), it.length - before + ' new');
    check('compressed-texture variants added', !!get(/hero\.dxt\.ktx$/) && !!get(/hero\.etc1\.ktx$/));
    check('labelled with PlayCanvas type + name', (get(/car\.glb$/) || {}).t === 'container:car' && (get(/hero\.png$/) || {}).t === 'texture:hero' && /texture:hero·dxt/.test((get(/hero\.dxt\.ktx$/) || {}).t), JSON.stringify([get(/car\.glb$/), get(/hero\.dxt/)]));
    check('scene file + start/loading scripts included', !!get(/1234567\.json$/) && !!get(/__start__\.js$/) && !!get(/__loading__\.js$/) && /^scene:Main/.test((get(/1234567\.json$/) || {}).t));
    const txt = await p.evaluate(async () => await window.__assetRipper.state.items.find((x) => /playcanvas\.txt$/.test(x.path)).blob.text());
    check('summary: project, engine, scenes, assets by type', /Kart Demo/.test(txt) && /engine playcanvas-stable\.min\.js/.test(txt) && /Main · 1234567\.json · 2 entities · 3 asset reference/.test(txt) && /material \(1\)[\s\S]*red paint\s+\(no file\)/.test(txt), txt.split('\n').slice(0, 5).join(' / '));
  } finally { await b.close(); srv.close(); }
})();
