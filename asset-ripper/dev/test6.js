const { chromium } = require('playwright'); const fs = require('fs');
const OUT = process.argv[2], DSF = +process.argv[3] || 1, SRC = fs.readFileSync(require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: DSF });
  p.on('pageerror', e => console.log('PAGEERR', e.message));
  await p.goto('http://localhost:8770/'); await p.waitForTimeout(600);
  p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } }))).then(() => p.evaluate(SRC)); await p.waitForTimeout(1200);
  const sr = s => p.locator('#__gr_overlay ' + s);
  await sr('.tab:has-text("2:live")').click();
  await p.evaluate(() => window.startGame());
  await p.waitForTimeout(2800);
  const rows = await sr('.frow').evaluateAll(rs => rs.map(r => [...r.children].filter(c => !c.hidden).map(c => c.textContent).join(' | ')));
  console.log('FEED (' + rows.length + ' rows):\n' + rows.join('\n'));
  // detail of a binary msgpack frame
  await sr('.frow:has-text("msgpack"), .frow:has(.fev:text-is("state"))').first().click();
  console.log('\nDETAIL:', await sr('.preview:not([hidden]) .pt').last().innerText(), '\n' + (await sr('.preview:not([hidden]) pre').last().innerText()).slice(0, 200));
  await p.screenshot({ path: OUT + '/live-feed.png', clip: await (async () => { const bb = await p.locator('#__gr_overlay').boundingBox(); return { x: bb.x - 12, y: bb.y - 12, width: bb.width + 24, height: bb.height + 24 }; })() });
  await sr('.chip:has-text("Players")').click(); await p.waitForTimeout(300);
  console.log('\nPLAYERS CHIP rows:', await sr('.frow').count());
  await sr('.seg button:text-is("Players")').click(); await p.waitForTimeout(1200);
  console.log('\nPLAYERS TABLE:\n' + (await sr('.prow').evaluateAll(rs => rs.map(r => [...r.children].map(c => c.textContent).join(' | ')))).join('\n'));
  console.log('\nACTIVITY:\n' + (await sr('.arow').allInnerTexts()).map(t => t.replace(/\n/g, ' ')).join('\n'));
  console.log('\nSTATS:', (await sr('.playersView .stat, .pane:not([hidden]) .stat').allInnerTexts()).map(t => t.replace(/\n/g, ': ')).join(' | '));
  await p.screenshot({ path: OUT + '/live-players.png', clip: await (async () => { const bb = await p.locator('#__gr_overlay').boundingBox(); return { x: bb.x - 12, y: bb.y - 12, width: bb.width + 24, height: bb.height + 24 }; })() });
  // maximize
  await sr('.ib[title^="Maximize"]').click(); await p.waitForTimeout(300);
  const bb = await p.locator('#__gr_overlay').boundingBox(); console.log('\nMAXIMIZED box:', JSON.stringify(bb));
  await p.screenshot({ path: OUT + '/live-max.png' });
  // export feed
  const [d] = await Promise.all([p.waitForEvent('download'), sr('button[title^="Export"]').click()]);
  await d.saveAs(OUT + '/players.json'); console.log('players.json:', fs.readFileSync(OUT + '/players.json', 'utf8').slice(0, 300));
  // destroy restores hooks
  await p.evaluate(() => window.__assetRipper.destroy());
  console.log('\nAFTER DESTROY native WebSocket restored:', await p.evaluate(() => WebSocket.toString().includes('[native code]') && console.log.toString().includes('[native code]') && history.pushState.toString().includes('[native code]') && fetch.toString().includes('[native code]')));
  await b.close();
})();
