const { chromium } = require('playwright'); const fs = require('fs');
const OUT = process.argv[2], SRC = fs.readFileSync(require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true });
  const sr = (p, s) => p.locator('#__gr_overlay ' + s);
  // --- live + body capture on the fixture page
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(800);
  p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } }))).then(() => p.evaluate(SRC)); await p.waitForTimeout(1500);
  await sr(p, '.tab:has-text("3:tools")').click(); await sr(p, 'label[title^="Capture response bodies"] input').check();
  await p.evaluate(async () => {
    URL.createObjectURL(new Blob([new Uint8Array([0x89,0x50,0x4e,0x47,13,10,26,10,1,2,3])]));           // untyped blob → sniffed as png
    URL.createObjectURL(new Blob(['{"x":1}'], { type: 'application/json' }));
    await fetch('/assets/data.json?v=' + Date.now());                                                  // new live request + body
    const r = await fetch('/emc/pkg.data', { cache: 'no-store' }); await r.arrayBuffer();               // body captured for existing item
  });
  await p.waitForTimeout(2200);
  console.log((await sr(p, '.log').innerText()).split('\n').slice(-2).join('\n'));
  const rows = (await sr(p, '.item').allInnerTexts()).map(r => r.replace(/\n/g, ' | ')).filter(r => /BLOB|LIVE|CACHE|\+C/i.test(r));
  console.log('LIVE ROWS:\n' + rows.join('\n'));
  // --- Unity page: engine detection, auto standalone, universal standalone, zip unpack
  const u = await ctx.newPage(); u.on('pageerror', e => console.log('UNITYERR', e.message));
  await u.goto('http://localhost:8765/unity.html'); await u.waitForTimeout(800);
  u.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } }))).then(() => u.evaluate(SRC)); await u.waitForTimeout(1500);
  console.log('ENGINES:', await sr(u, '.engines').innerText());
  await sr(u, '.tab:has-text("3:tools")').click();
  let [d] = await Promise.all([u.waitForEvent('download'), sr(u, 'button:has-text("Standalone HTML")').click()]);
  await d.saveAs(OUT + '/unity-auto.html');
  await sr(u, 'select[title^="How"]').selectOption('universal');
  [d] = await Promise.all([u.waitForEvent('download'), sr(u, 'button:has-text("Standalone HTML")').click()]);
  await d.saveAs(OUT + '/unity-uni.html');
  [d] = await Promise.all([u.waitForEvent('download'), sr(u, 'button:has-text("Download ZIP")').click()]);
  await d.saveAs(OUT + '/unity.zip');
  await sr(u, '.tab:has-text("Assets")').click(); await sr(u, '.item[title$="g.data.gz"]').click(); await u.waitForTimeout(400);
  console.log('DATA PREVIEW:', (await sr(u, '.pbody').first().innerText()).replace(/\n+/g, ' / '));
  console.log((await sr(u, '.log').innerText()).split('\n').filter(l => /Unity|Decompress|Unpack|Saved/.test(l)).join('\n'));
  // --- run both Unity standalones offline
  for (const f of ['unity-auto.html', 'unity-uni.html']) {
    const q = await ctx.newPage(); q.on('pageerror', e => console.log('ERR', f, e.message));
    await q.route(/^https?:/, r => r.abort());
    await q.goto('file://' + OUT + '/' + f); await q.waitForTimeout(1200);
    console.log(f, JSON.stringify(await q.evaluate(() => window.unityResult)));
  }
  await b.close();
})();
// fullscreen check on exported files
(async () => {
  await new Promise(r => setTimeout(r, 9000));
})();
