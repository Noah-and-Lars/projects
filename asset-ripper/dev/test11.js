const { chromium } = require('playwright'); const fs = require('fs');
const SRC = fs.readFileSync(require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const sr = (p, s) => p.locator('#__gr_overlay ' + s);
const feed = async (p) => await sr(p, '.frow').evaluateAll(rs => rs.map(r => [...r.children].filter(c => !c.hidden).map(c => c.textContent).join(' ')));
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext(); const p = await ctx.newPage();
  p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('dialog', d => { console.log('DIALOG', d.type()); d.dismiss(); });
  await p.goto('http://localhost:8770/'); await p.waitForTimeout(600);
  await p.evaluate(SRC); await p.waitForTimeout(2000);
  const fr = () => p.frameLocator('#__ar_frame');
  const frame = () => p.frames().find(f => f.parentFrame() === p.mainFrame());
  console.log('shell frame present:', await p.locator('#__ar_frame').count(), '| panel:', await p.locator('#__gr_overlay').count());
  console.log('old copy stopped → top ws state:', await p.evaluate(() => window.ws && window.ws.readyState), '(3=closed) | top AudioContext:', await p.evaluate(() => window.bgm && window.bgm.state));
  console.log('page loads counted inside frame:', await frame().evaluate(() => window.loads), '| context:', await sr(p, 'select.grow').evaluate(s => s.selectedOptions[0].textContent));
  console.log('assets scanned:', await sr(p, '.stat .v').first().innerText());
  await sr(p, '.tab:has-text("2:live")').click();
  await frame().evaluate(() => window.startGame()); await p.waitForTimeout(2500);
  console.log('address bar synced after in-page pushState:', new URL(p.url()).pathname, '| title:', await p.title());
  // F5 inside the game
  await fr().locator('canvas').click();
  await p.keyboard.press('F5'); await p.waitForTimeout(1800);
  console.log('\nafter F5 → panel:', await p.locator('#__gr_overlay').count(), '| loads:', await frame().evaluate(() => window.loads), '| top url:', new URL(p.url()).pathname);
  let f = await feed(p); let i = f.findIndex(r => /panel kept/.test(r));
  console.log('feed after F5:\n  ' + f.slice(i, i + 5).join('\n  '));
  // Ctrl+R and the game's own reload
  await fr().locator('canvas').click(); await p.keyboard.press('Control+R'); await p.waitForTimeout(1500);
  await frame().evaluate(() => location.reload()); await p.waitForTimeout(1500);
  console.log('after Ctrl+R + location.reload() → panel:', await p.locator('#__gr_overlay').count(), '| loads:', await frame().evaluate(() => window.loads));
  // full page navigation inside the frame
  await frame().evaluate(() => { location.href = '/lobby'; }); await p.waitForTimeout(1500);
  f = await feed(p);
  console.log('after navigating to /lobby → top url:', new URL(p.url()).pathname, '| nav rows:', f.filter(r => /nav/.test(r)).slice(-1).join(''));
  console.log('assets now:', await sr(p, '.stat .v').first().innerText());
  console.log('log:', (await sr(p, '.log .ln').allInnerTexts()).filter(t => /Keep-alive on|reloaded inside|changed to/.test(t)).map(t => t.slice(8, 70)).join(' | '));
  // turning keep-alive off unwraps
  await sr(p, '.tab:has-text("3:tools")').click();
  await sr(p, 'label[title^="Survive refreshes"] input').click({ noWaitAfter: true }).catch(() => {}); await p.waitForTimeout(2000);
  console.log('\nkeep-alive off → shell frame:', await p.locator('#__ar_frame').count(), '| panel:', await p.locator('#__gr_overlay').count(), '| url:', new URL(p.url()).pathname);
  await p.evaluate(SRC); await p.waitForTimeout(1500);
  console.log('re-paste with keep-alive off → frame:', await p.locator('#__ar_frame').count(), '| restored:', (await sr(p, '.log .ln').allInnerTexts()).some(t => /Restored session/.test(t)));
  await ctx.close();
  // site that refuses framing
  const c2 = await b.newContext(); const q = await c2.newPage(); q.on('pageerror', e => console.log('PAGEERR', e.message));
  await q.goto('http://localhost:8770/deny'); await q.waitForTimeout(400);
  await q.evaluate(SRC); await q.waitForTimeout(3000);
  console.log('\nframe-blocking site → frame:', await q.locator('#__ar_frame').count(), '| url:', new URL(q.url()).pathname, '| keepAlive saved off:', await q.evaluate(() => JSON.parse(localStorage.getItem('__assetRipper.v2.settings')).opts.keepAlive));
  await q.evaluate(SRC); await q.waitForTimeout(1200);
  console.log('paste again → frame:', await q.locator('#__ar_frame').count(), '| panel:', await q.locator('#__gr_overlay').count());
  await b.close();
})();
