const { chromium } = require('playwright'); const fs = require('fs');
const SRC = fs.readFileSync(require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const sr = (p, s) => p.locator('#__gr_overlay ' + s);
const URL0 = 'https://localhost:8773/index.html';
async function scan(b, opts) {
  const p = await (await b.newContext({ ignoreHTTPSErrors: true })).newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto(URL0); await p.waitForTimeout(300);
  await p.evaluate((o) => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: o })), opts);
  const t0 = Date.now(); p.evaluate(SRC);
  await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length > 0, null, { timeout: 60000 });
  const ms = Date.now() - t0;
  const n = await p.evaluate(() => window.__assetRipper.state.items.length);
  const crawl = (await sr(p, '.log .ln').allInnerTexts()).find(t => /Crawl/.test(t)) || '';
  return { p, ms, n, crawl: crawl.slice(8) };
}
(async () => {
  const b = await chromium.launch();
  // UI behaviour
  let { p } = await scan(b, { keepAlive: false });
  await sr(p, '.tab:has-text("3:tools")').click();
  const t = sr(p, 'label[title^="Turbo mode"] input');
  console.log('default → turbo on:', await t.isChecked(), '| warning shown:', await sr(p, '.warnrow').isVisible(), '| badge:', await sr(p, '.turbo-badge').isVisible());
  await sr(p, 'label[title^="Stealth mode"] input').check();
  await t.check(); await p.waitForTimeout(200);
  console.log('turbo on → warning:', await sr(p, '.warnrow').isVisible(), '| badge:', await sr(p, '.turbo-badge').isVisible(), '| stealth turned off:', !(await sr(p, 'label[title^="Stealth mode"] input').isChecked()), '| agents box disabled:', await sr(p, 'input[title^="Parallel search agents"]').isDisabled());
  console.log('warning text:', (await sr(p, '.warnrow').innerText()).slice(0, 90) + '…');
  console.log('log:', (await sr(p, '.log .ln').allInnerTexts()).filter(x => /Turbo/.test(x)).map(x => x.slice(8)).join(' | '));
  const bb = await p.locator('#__gr_overlay').boundingBox();
  await p.setViewportSize({ width: 1100, height: 900 });
  await p.waitForTimeout(500);
  await p.screenshot({ path: process.argv[2] + '/turbo.png', clip: { x: (await p.locator('#__gr_overlay').boundingBox()).x - 12, y: 0, width: (await p.locator('#__gr_overlay').boundingBox()).width + 24, height: 560 } });
  await p.waitForTimeout(500);
  await p.reload(); await p.waitForTimeout(300); p.evaluate(SRC); await p.waitForTimeout(1500);
  console.log('after refresh + paste → turbo still on:', await sr(p, 'label[title^="Turbo mode"] input').isChecked(), '| badge:', await sr(p, '.turbo-badge').isVisible());
  await sr(p, 'label[title^="Stealth mode"] input').check().catch(async () => { await sr(p, '.tab:has-text("3:tools")').click(); await sr(p, 'label[title^="Stealth mode"] input').check(); });
  console.log('stealth on → turbo turned off:', !(await sr(p, 'label[title^="Turbo mode"] input').isChecked()));
  await p.context().close();
  // speed, HTTP/2 + 60 ms latency, 362-file game
  for (const [label, o] of [['normal (24 agents)', { keepAlive: false }], ['turbo  (64 agents)', { keepAlive: false, turbo: true }]]) {
    const r = await scan(b, o); console.log(`${label}: ${r.n} files in ${r.ms} ms  |  ${r.crawl}`); await r.p.context().close();
  }
  await b.close();
})();
