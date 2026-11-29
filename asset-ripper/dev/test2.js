const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true });
  const p = await ctx.newPage();
  await p.goto('http://localhost:8765/unity.html'); await p.waitForTimeout(500);
  await p.evaluate(fs.readFileSync(require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'utf8'));
  await p.waitForTimeout(1500);
  const sr = s => p.locator('#__gr_overlay').locator(s);
  const [d] = await Promise.all([p.waitForEvent('download'), sr('text=Export standalone HTML').click()]);
  await d.saveAs(process.argv[2] + '/unity-out.html'); await p.waitForTimeout(300);
  console.log(await sr('.log').innerText());
  const p2 = await ctx.newPage(); p2.on('pageerror', e => console.log('P2ERR', e.message));
  await p2.goto('file://' + process.argv[2] + '/unity-out.html'); await p2.waitForTimeout(1000);
  console.log('result =', JSON.stringify(await p2.evaluate(() => window.result)));
  await b.close();
})();
