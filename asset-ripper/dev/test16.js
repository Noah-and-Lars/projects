const { chromium } = require('playwright'); const fs = require('fs');
const SRC = fs.readFileSync(require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'utf8'); const OUT = process.argv[2] + '/split';
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
  await p.goto('http://localhost:8778/index.html'); await p.waitForTimeout(500);
  await p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false, splitZip: true }, fields: { splitMB: "1" } })));
  p.evaluate(SRC); await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length > 5, null, { timeout: 60000 });
  const names = [];
  p.on('download', async (d) => { const n = d.suggestedFilename(); names.push(n); await d.saveAs(OUT + '/' + n); });
  await p.locator('#__gr_overlay button:has-text("Download ZIP")').click();
  await p.waitForFunction(() => !window.__assetRipper.state.busy, null, { timeout: 60000 }); await p.waitForTimeout(1500);
  console.log('downloads:', names.join(', '));
  console.log((await p.locator('#__gr_overlay .log .ln').allInnerTexts()).filter(t => /Split|part|bigger/.test(t)).map(t => '  ' + t.slice(8)).join('\n'));
  await b.close();
})();
