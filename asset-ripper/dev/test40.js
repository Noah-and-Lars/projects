// Regression: the standalone export got stuck on "Packing N files … (virtual filesystem)" when one file never finished
// downloading (server answers nothing, or stops halfway). A stalled file must be skipped after the stall limit and the
// export must still finish; a slow file that keeps sending must not be cut off.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http');
const S = process.argv[2], PORT = 8802, SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
const PAGE = '<!DOCTYPE html><html><body><h1>stall test</h1><script src="game.js"></script></body></html>';
const GAME = 'window.loaded = 0; for (const f of ["ok.json", "slow.json"]) fetch(f).then((r) => r.text()).then(() => window.loaded++);' +
  ' fetch("never.json").catch(() => {}); fetch("half.bin").catch(() => {});';
const open = new Set();
const srv = http.createServer((q, r) => {
  open.add(r); r.on('close', () => open.delete(r));
  const u = q.url.split('?')[0];
  if (u === '/' ) { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(PAGE); }
  if (u === '/game.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(GAME); }
  if (u === '/ok.json') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end('{"ok":true}'); }
  if (u === '/slow.json') { // keeps sending a little every 0.5 s for 4 s: longer than the stall limit, never idle that long
    r.writeHead(200, { 'content-type': 'application/json' }); r.write('{"slow":"');
    let i = 0; const t = setInterval(() => { if (++i < 8) r.write('x'); else { clearInterval(t); r.end('"}'); } }, 500); return;
  }
  if (u === '/never.json') return; // never answers
  if (u === '/half.bin') { r.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': '100000' }); r.write(Buffer.alloc(1000)); return; } // stops halfway
  r.writeHead(404); r.end();
}).listen(PORT);
(async () => {
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ acceptDownloads: true });
    await ctx.addInitScript({ content: 'window.__arStallMs = 2000; window.__arApp = true; window.__arHidden = false;\n' + SRC });
    const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message));
    await p.goto('http://127.0.0.1:' + PORT + '/');
    await p.waitForFunction(() => window.loaded === 2, null, { timeout: 15000 });
    await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy, null, { timeout: 30000 });
    check('scan finishes despite stalled files', true);
    // the page never finishes these, so live capture can't list them: add them the way the app adds a frame's files
    await p.evaluate((o) => window.__assetRipper.api.frameItems({ key: 't', origin: o, url: o + '/', items: [{ url: o + '/never.json' }, { url: o + '/half.bin' }] }), 'http://127.0.0.1:' + PORT);
    const paths = await p.evaluate(() => window.__assetRipper.state.items.map((x) => x.path));
    check('stalled files are in the list (never.json, half.bin)', paths.some((x) => /never\.json$/.test(x)) && paths.some((x) => /half\.bin$/.test(x)), paths.join(' '));
    const sr = (s) => p.locator('#__gr_overlay ' + s);
    await sr('.tab:has-text("3:tools")').click();
    for (let i = 0; i < 60 && await sr('button:has-text("Standalone HTML")').isDisabled(); i++) await p.waitForTimeout(500);
    const t0 = Date.now();
    const d = await Promise.all([p.waitForEvent('download', { timeout: 60000 }), sr('button:has-text("Standalone HTML")').click()]).then(([x]) => x, () => null);
    const secs = Math.round((Date.now() - t0) / 1000);
    check('standalone export finishes despite stalled files', !!d, secs + 's');
    if (d) {
      const out = S + '/stall-standalone.html'; await d.saveAs(out);
      const html = fs.readFileSync(out, 'utf8');
      check('normal file packed', html.includes('ok.json'));
      check('slow-but-moving file packed (not cut off)', html.includes('slow.json'));
    }
    const log = await p.evaluate(() => document.querySelector('#__gr_overlay').shadowRoot.querySelector('.log').innerText);
    check('stalled files reported as timed out', /never\.json \(timed out/.test(log) && /half\.bin \(timed out/.test(log), (log.match(/Failed:[^)]*\)/g) || []).join(' / '));
    check('stall limit honoured (no endless retries)', secs < 25, secs + 's');
  } finally { await b.close(); for (const r of open) r.destroy(); srv.close(); }
})();
