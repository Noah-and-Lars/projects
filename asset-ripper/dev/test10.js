const { chromium } = require('playwright'); const fs = require('fs');
const SRC = fs.readFileSync(require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const sr = (p, s) => p.locator('#__gr_overlay ' + s);
const feed = async (p) => (await sr(p, '.frow').evaluateAll(rs => rs.map(r => [...r.children].filter(c => !c.hidden).map(c => c.textContent).join(' ')))) ;
const logs = async (p) => await sr(p, '.log .ln').allInnerTexts();
(async () => {
  const b = await chromium.launch();
  // ── A: console paste ──
  {
    const ctx = await b.newContext(); const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message, String(e), e.stack && e.stack.slice(0, 300)));
    await p.goto('http://localhost:8770/'); await p.waitForTimeout(500);
    p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } }))).then(() => p.evaluate(SRC)); await p.waitForTimeout(1200);
    await sr(p, '.tab:has-text("2:live")').click();
    await sr(p, '.tab:has-text("3:tools")').click(); await sr(p, 'label[title^="Hide noise"] input').uncheck(); await sr(p, '.tab:has-text("2:live")').click();
    await p.evaluate(() => window.startGame()); await p.waitForTimeout(2500);
    const before = (await feed(p)).length;
    await p.reload(); await p.waitForTimeout(500);
    console.log('A after refresh, panel present before re-paste:', await p.locator('#__gr_overlay').count());
    p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } }))).then(() => p.evaluate(SRC)); await p.waitForTimeout(1500);
    const f = await feed(p);
    console.log('A restored feed rows:', f.length, '(had', before + ')', '| active tab:', await sr(p, '.tab.on').innerText(), '| hide_noise kept off:', !(await sr(p, 'label[title^="Hide noise"] input').isChecked()));
    console.log('A last rows:\n  ' + f.slice(-3).join('\n  '));
    console.log('A log:', (await logs(p)).filter(t => /Restored/.test(t)).join(' | '));
    await sr(p, '.seg button:text-is("Players")').click(); await p.waitForTimeout(1200);
    console.log('A players after refresh:', (await sr(p, '.prow:not(.phead) .pn b').allInnerTexts()).join(', '));
    await p.goto('http://localhost:8770/lobby'); await p.waitForTimeout(400);
    p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } }))).then(() => p.evaluate(SRC)); await p.waitForTimeout(1200);
    await sr(p, '.seg button:text-is("Feed")').click(); await p.waitForTimeout(300);
    console.log('A after page load to /lobby:', (await feed(p)).filter(r => /nav/.test(r)).slice(-2).join(' || '));
    await ctx.close();
  }
  // ── B: userscript (document-start) ──
  {
    const ctx = await b.newContext(); await ctx.addInitScript(SRC);
    const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message, String(e), e.stack && e.stack.slice(0, 300)));
    await p.goto('http://localhost:8770/'); await p.waitForTimeout(800);
    console.log('\nB first visit, panel opened by itself:', await p.locator('#__gr_overlay').count());
    await p.keyboard.press('Alt+Shift+R'); await p.waitForTimeout(1200);
    console.log('B after Alt+Shift+R:', await p.locator('#__gr_overlay').count());
    await p.evaluate(() => window.startGame()); await p.waitForTimeout(2500);
    await p.reload(); await p.waitForTimeout(1500);
    console.log('B after refresh, panel reopened:', await p.locator('#__gr_overlay').count());
    await sr(p, '.tab:has-text("2:live")').click(); await p.waitForTimeout(400);
    const f = await feed(p); const iReload = f.findIndex(r => /Page reloaded/.test(r));
    console.log('B feed rows:', f.length, 'reload marker at', iReload, '| state:', JSON.stringify(await p.evaluate(() => ({ entries: window.__assetRipper.mon.entries.length, nav: window.__assetRipper.mon.entries.filter(e => e.kind === 'nav').map(e => e.summary) }))));
    console.log('B rows after the reload marker (captured during page load):\n  ' + f.slice(iReload, iReload + 6).join('\n  '));
    console.log('B log:', (await logs(p)).filter(t => /Reopened|Restored/.test(t)).join(' | '));
    await sr(p, '.ib.close').click(); await p.waitForTimeout(200);
    await p.reload(); await p.waitForTimeout(1500);
    console.log('B after closing + refresh, panel opened:', await p.locator('#__gr_overlay').count(), '| __assetRipper:', await p.evaluate(() => !!window.__assetRipper));
    await p.keyboard.press('Alt+Shift+R'); await p.waitForTimeout(1000);
    console.log('B Alt+Shift+R again:', await p.locator('#__gr_overlay').count());
    await ctx.close();
  }
  await b.close();
})();
