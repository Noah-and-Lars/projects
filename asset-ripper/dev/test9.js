const { chromium } = require('playwright'); const fs = require('fs');
const OUT = process.argv[2], DSF = +process.argv[3] || 1, SRC = fs.readFileSync(require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true, viewport: { width: 1100, height: 900 }, deviceScaleFactor: DSF });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('http://localhost:8765/index.html'); await p.waitForTimeout(600);
  p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } }))).then(() => p.evaluate(SRC)); await p.waitForTimeout(3500);
  const sr = s => p.locator('#__gr_overlay ' + s);
  console.log('detected names:', await sr('input[placeholder^="official game names"]').inputValue());
  console.log((await sr('.log .ln').allInnerTexts()).filter(t => /Flagged/.test(t)).join('\n'));
  await sr('.chip:has-text("flagged")').click(); await p.waitForTimeout(300);
  console.log('FLAGGED ROWS:\n' + (await sr('.item').evaluateAll(rs => rs.map(r => [...r.children].map(c => c.textContent).filter(Boolean).join(' ')))).join('\n'));
  await sr('.item[title$="index.html"], .item[title$="8765/index.html"]').count();
  console.log('PAGE FLAG:', await sr('.pageflag').innerText()); await sr('.pageflag').click(); await p.waitForTimeout(300); console.log('FLAGS TAB:', (await sr('.fxdet').first().innerText()).replace(/\n/g, ' | ').slice(0, 300)); await sr('.tab:has-text("1:assets")').click(); await p.waitForTimeout(200);
  await sr('.item[title$="assets/bg.png"]').click(); await p.waitForTimeout(500);
  console.log('PREVIEW FLAGS:', (await sr('.fxstrip').first().innerText()).replace(/\n/g, ' | '));
  const bb = await p.locator('#__gr_overlay').boundingBox(); await p.screenshot({ path: OUT + '/flags.png', clip: { x: bb.x - 12, y: bb.y - 12, width: bb.width + 24, height: bb.height + 24 } });
  // replace names on export; copyright line must stay, game must still run
  await sr('.tab:has-text("3:tools")').click();
  await sr('input[placeholder^="e.g. Retro Bowl"]').fill('Retro Bowl');
  const [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Download ZIP")').click()]);
  await d.saveAs(OUT + '/names.zip'); await p.waitForTimeout(300);
  console.log((await sr('.log .ln').allInnerTexts()).filter(t => /Stripper/.test(t)).join('\n'));
  await b.close();
})();
