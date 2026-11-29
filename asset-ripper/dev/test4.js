const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext();
  const check = async (p) => p.evaluate(() => ({ out: document.getElementById('out')?.textContent, modOk: window.modOk, metaOk: window.metaOk,
    absOk: window.absOk, audio: (window.audioSrc || '').slice(0, 30), css: getComputedStyle(document.getElementById('out')).color,
    logo: document.getElementById('logo')?.naturalWidth, load: window.loadFired }));
  // 1) offline zip via bundled server
  const p1 = await ctx.newPage(); p1.on('pageerror', e => console.log('ERR1', e.message));
  await p1.goto('http://127.0.0.1:8766/'); await p1.waitForTimeout(1200);
  console.log('ZIP via serve.py :', JSON.stringify(await check(p1)));
  // 2) standalone from file:// with ALL http blocked
  const p2 = await ctx.newPage(); p2.on('pageerror', e => console.log('ERR2', e.message));
  const blocked = []; await p2.route(/^https?:/, r => { blocked.push(r.request().url()); r.abort(); });
  await p2.goto('file://' + process.argv[2] + '/uni.html'); await p2.waitForTimeout(1500);
  console.log('Standalone (net off):', JSON.stringify(await check(p2)));
  console.log('blocked requests:', blocked);
  await b.close();
})();
