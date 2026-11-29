const { chromium } = require('playwright'); const fs = require('fs');
const OUT = process.argv[2], SRC = fs.readFileSync(require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(100);
  p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } }))).then(() => p.evaluate(SRC));
  await p.waitForTimeout(2500);
  const sr = s => p.locator('#__gr_overlay ' + s);
  const logText = async () => (await sr('.log').innerText());
  console.log(await logText());
  const rows = await sr('.item').allInnerTexts();
  console.log('ROWS:\n' + rows.map(r => r.replace(/\n/g, ' | ')).join('\n'));
  console.log('ENGINES:', await sr('.engines').innerText());
  // preview GLB and data
  await sr('.item[title$="8765/models/hero.glb"]').click(); await p.waitForTimeout(500);
  console.log('GLB PREVIEW:', (await sr('.pbody').first().innerText()).slice(0, 200), 'thumbs=', await sr('.thumbs img').count());
  await sr('.item:has-text("g.data")').count() && console.log('n/a');
  // zip
  await sr('.tab:has-text("3:tools")').click();
  let [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Download ZIP")').click()]);
  await d.saveAs(OUT + '/rip.zip');
  // standalone universal
  [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Standalone HTML")').click()]);
  await d.saveAs(OUT + '/uni.html');
  await p.waitForTimeout(300);
  console.log((await logText()).split('\n').slice(-14).join('\n'));
  // zip64 forced
  await p.evaluate(() => { window.__arForceZip64 = true; });
  [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Download ZIP")').click()]);
  await d.saveAs(OUT + '/rip64.zip');
  await b.close();
})();
