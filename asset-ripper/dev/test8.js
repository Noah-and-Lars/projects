const { chromium } = require('playwright'); const fs = require('fs');
const OUT = process.argv[2], SRC = fs.readFileSync(require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(600);
  p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } }))).then(() => p.evaluate(SRC)); await p.waitForTimeout(2000);
  const sr = s => p.locator('#__gr_overlay ' + s);
  await sr('.tab:has-text("3:tools")').click();
  await sr('label[title^="Strip links"] input').check();
  let [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Download ZIP")').click()]);
  await d.saveAs(OUT + '/strip.zip');
  [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Standalone HTML")').click()]);
  await d.saveAs(OUT + '/strip-uni.html');
  await p.waitForTimeout(300);
  console.log((await sr('.log .ln').allInnerTexts()).filter(t => /stripper|Saved/.test(t)).join('\n'));
  // strip-files tool on an ordinary (unstripped) zip + a loose html file
  await sr('label[title^="Strip links"] input').uncheck();
  [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Download ZIP")').click()]);
  await d.saveAs(OUT + '/plain.zip');
  fs.writeFileSync(OUT + '/loose.html', '<a href="https://ads.example/x">ad</a><a href="page2.html">next</a>');
  await sr('input.txt[title^="What every"]').fill('your link');
  [d] = await Promise.all([p.waitForEvent('download'), sr('input[type=file]').setInputFiles([OUT + '/plain.zip'])]);
  await d.saveAs(OUT + '/plain-stripped.zip');
  [d] = await Promise.all([p.waitForEvent('download'), sr('input[type=file]').setInputFiles([OUT + '/loose.html'])]);
  await d.saveAs(OUT + '/loose-stripped.html');
  await p.waitForTimeout(300);
  console.log((await sr('.log .ln').allInnerTexts()).filter(t => /stripper|Reading|Saved .*stripped/.test(t)).slice(-4).join('\n'));
  // standalone with net blocked: game must still work, promo link replaced
  const q = await ctx.newPage(); q.on('pageerror', e => console.log('ERR', e.message));
  await q.route(/^https?:/, r => r.abort());
  await q.goto('file://' + OUT + '/strip-uni.html'); await q.waitForTimeout(1500);
  console.log('standalone:', JSON.stringify(await q.evaluate(() => ({ out: document.getElementById('out').textContent, modOk: window.modOk, metaOk: window.metaOk, promo: document.getElementById('promo').href, credits: window.credits, brand: document.getElementById('brand').textContent, brand2: window.brand2, svgNs: document.createElementNS('http://www.w3.org/2000/svg','svg').namespaceURI }))));
  await b.close();
})();
