// Regression: a site's play page (game in an iframe set by script, ?game= in the address, a loading overlay that waits
// for the game, a script that loads its helper from its own folder) must run from the standalone HTML with the network off.
// Before the fix: the query was lost, the iframe wasn't served from the file, and the overlay never went away.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http');
const S = process.argv[2], ROOT = S + '/sites/site10', PORT = 8790, SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const TYPES = { html: 'text/html', js: 'text/javascript', json: 'application/json', png: 'image/png' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(PORT);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
(async () => {
  const b = await chromium.launch();
  try {
    // rip it the way the desktop app does: ripper injected before the page's own scripts
    const ctx = await b.newContext({ acceptDownloads: true });
    await ctx.addInitScript({ content: 'window.__arApp = true; window.__arHidden = false;\n' + SRC });
    const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message));
    await p.goto('http://127.0.0.1:' + PORT + '/play.html?game=demo');
    await p.waitForFunction(() => window.gameReady === true, null, { timeout: 15000 });
    await p.waitForTimeout(3000);
    const sr = (s) => p.locator('#__gr_overlay ' + s);
    await sr('.tab:has-text("3:tools")').click();
    for (let i = 0; i < 60 && await sr('button:has-text("Standalone HTML")').isDisabled(); i++) await p.waitForTimeout(500);
    let [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Standalone HTML")').click()]);
    const out = S + '/play-standalone.html'; await d.saveAs(out);
    [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Download ZIP")').click()]);
    const zipOut = S + '/play-rip.zip'; await d.saveAs(zipOut);
    const html = fs.readFileSync(out, 'utf8');
    check('frame files captured (level.json, atlas.png, engine.js)', ['games/demo/data/level.json', 'games/demo/atlas.png', 'games/demo/engine.js'].every((x) => html.includes(x)));
    // open the standalone from disk with every http(s) request blocked
    const q = await b.newPage(); q.on('pageerror', (e) => console.log('PAGEERR2', e.message));
    const blocked = []; await q.route(/^https?:/, (r) => { blocked.push(r.request().url()); r.abort(); });
    await q.goto('file://' + out);
    const ok = await q.waitForFunction(() => window.gameReady === true, null, { timeout: 15000 }).then(() => true, () => false);
    const st = await q.evaluate(() => { const f = document.getElementById('frame'), o = { search: location.search, overlay: document.getElementById('loading')?.className, helper: window.helperOk === true };
      try { o.gameOk = f.contentWindow.gameOk === true; o.status = f.contentDocument.getElementById('status').textContent; } catch (e) { o.err = e.message; } return o; });
    check('standalone keeps ?game=', st.search === '?game=demo', st.search);
    check('standalone: loading screen goes away', ok && /\bdone\b/.test(st.overlay || ''), st.overlay);
    check('standalone: game in the iframe loads its level + atlas', st.gameOk === true, st.status || st.err);
    check('standalone: script-relative helper.js found', st.helper);
    check('standalone: nothing from the network', blocked.length === 0, blocked.join(' '));
    // zip: the server opens the page with its query; a no-Python fallback for Windows is included
    const { execSync } = require('child_process');
    const list = execSync('unzip -l "' + zipOut + '"').toString();
    const servePy = execSync('unzip -p "' + zipOut + '" serve.py').toString();
    const bat = execSync('unzip -p "' + zipOut + '" start-server.bat').toString();
    check('zip: serve.py opens play.html?game=demo', /START = "play\.html\?game=demo"/.test(servePy));
    check('zip: start-server.ps1 + bat falls back to it', /start-server\.ps1/.test(list) && /powershell/i.test(bat) && /goto end/.test(bat));
  } finally { await b.close(); srv.close(); }
})();
