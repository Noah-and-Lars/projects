const { chromium } = require('playwright'); const fs = require('fs');
const run = async (label, file) => {
  const SRC = fs.readFileSync(file, 'utf8');
  const b = await chromium.launch(); const p = await (await b.newContext({ ignoreHTTPSErrors: true })).newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto(process.argv[3] || 'http://localhost:8771/index.html'); await p.waitForTimeout(1200);
  await p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } })));
  const t0 = Date.now(); p.evaluate(SRC);
  await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length > 0, null, { timeout: 60000 });
  const ms = Date.now() - t0;
  if (label === 'new') { await p.waitForTimeout(100); }
  const items = await p.evaluate(() => window.__assetRipper.state.items.map(i => i.path + ' [' + i.source + ']').sort());
  console.log(`${label.toUpperCase()}: ${items.length} files in ${ms} ms`);
  const want = ['secret/boss.glb', 'levels/level8.json', 'sounds/theme.ogg', 'sounds/hit.wav', 'extra/a.png', 'cached/cache-only.json', 'idb/cached-texture.png', 'img/unreferenced_bonus.png', 'worker.js', 'sw.js', 'sounds/menu.mp3'];
  console.log('  found the hard ones: ' + want.map(w => (items.some(i => i.startsWith(w + ' ')) ? '✓ ' : '✗ ') + w).join('  '));
  if (label === 'new') {
    console.log('  ' + (await p.locator('#__gr_overlay .log .ln').allInnerTexts()).filter(t => /Crawl:/.test(t)).join(''));
    console.log('  sources: ' + JSON.stringify(items.reduce((a, i) => { const s = i.match(/\[(\w+)\]$/)[1]; a[s] = (a[s] || 0) + 1; return a; }, {})));
  }
  await b.close();
};
(async () => { await run('old', process.argv[2] + '/old-ripper.js'); await run('new', require('path').resolve(__dirname, '..') + '/asset-ripper.js'); })();
