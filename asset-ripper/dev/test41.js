// Anti-piracy warning: a game whose script only runs on its own site ("site lock") gets a popup after the scan and
// before an export (export anyway / cancel), a log warning, and a banner in the standalone file. A normal game (that
// only checks for localhost) gets no popup. The ripper never removes or gets around the check.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http');
const S = process.argv[2], PORT = 8803, SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
const page = (js) => '<!DOCTYPE html><html><body><h1>game</h1><script src="' + js + '"></script></body></html>';
const FILES = {
  '/locked/': ['text/html', page('game.js')],
  '/locked/game.js': ['text/javascript', 'var ok=true;if(window.location.hostname!=="www.coolgames-portal.com"&&window.location.hostname!=="127.0.0.1"){ok=false;document.body.textContent="Not allowed here"}window.started=ok;fetch("data.json");'],
  '/locked/data.json': ['application/json', '{"a":1}'],
  '/clean/': ['text/html', page('game.js')],
  '/clean/game.js': ['text/javascript', 'var debug=location.hostname==="localhost";var api="https://api.example.org/scores";window.started=true;fetch("data.json");'],
  '/clean/data.json': ['application/json', '{"a":1}'],
};
const srv = http.createServer((q, r) => { const f = FILES[q.url.split('?')[0]]; if (!f) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f[0] }); r.end(f[1]); }).listen(PORT);
async function open(b, dir, answer) {
  const ctx = await b.newContext({ acceptDownloads: true });
  await ctx.addInitScript({ content: 'window.__arApp = true; window.__arHidden = false;\n' + SRC });
  const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  p.dialogs = []; p.on('dialog', (d) => { p.dialogs.push(d.type() + ': ' + d.message()); d.type() === 'confirm' ? (p.answer ? d.accept() : d.dismiss()) : d.accept(); });
  p.answer = answer;
  await p.goto('http://127.0.0.1:' + PORT + '/' + dir + '/');
  await p.waitForFunction(() => window.started === true, null, { timeout: 15000 });
  await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy, null, { timeout: 30000 });
  return p;
}
const sr = (p, s) => p.locator('#__gr_overlay ' + s);
const exportHtml = async (p) => {
  await sr(p, '.tab:has-text("3:tools")').click();
  for (let i = 0; i < 60 && await sr(p, 'button:has-text("Standalone HTML")').isDisabled(); i++) await p.waitForTimeout(250);
  const dl = p.waitForEvent('download', { timeout: 8000 }).then((d) => d, () => null);
  await sr(p, 'button:has-text("Standalone HTML")').click();
  return dl;
};
(async () => {
  const b = await chromium.launch();
  try {
    const p = await open(b, 'locked', true);
    await p.waitForFunction(() => /Anti-piracy check found/.test(document.querySelector('#__gr_overlay').shadowRoot.querySelector('.log').innerText), null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(300);
    const pop = p.dialogs.find((x) => /^alert: .*anti-piracy check/.test(x)) || '';
    check('popup after the scan says the copy won\'t load (anti-piracy)', /won't load/.test(pop) && /anti-piracy/.test(pop), pop.slice(0, 120));
    check('popup names the locked site + the file', /coolgames-portal\.com/.test(pop) && /game\.js/.test(pop));
    check('popup says the ripper does not get around it', /doesn't get around/.test(pop));
    const n0 = p.dialogs.length;
    const d = await exportHtml(p);
    const conf = p.dialogs.slice(n0).find((x) => /^confirm: /.test(x)) || '';
    check('export asks first: export anyway?', /Export anyway\?/.test(conf), conf.slice(0, 80));
    check('export anyway → file saved', !!d);
    if (d) { const out = S + '/lock-standalone.html'; await d.saveAs(out); const html = fs.readFileSync(out, 'utf8');
      check('standalone carries the warning banner', /may not load from this copy/.test(html));
      const q = await b.newPage(); await q.goto('file://' + out); await q.waitForTimeout(2500);
      const shown = await q.evaluate(() => document.body.innerText);
      check('banner shows when the file is opened', /anti-piracy check \(site lock for coolgames-portal\.com\)/.test(shown), shown.slice(0, 100)); await q.close();
      check('lock check left untouched in the copy', html.includes(Buffer.from(FILES['/locked/game.js'][1]).toString('base64').slice(0, 40)) || html.includes('coolgames-portal')); }
    check('no second popup after the scan for the same page', p.dialogs.filter((x) => /^alert: /.test(x)).length === 1);
    // cancel
    const p2 = await open(b, 'locked', false);
    await p2.waitForTimeout(1500);
    const d2 = await exportHtml(p2);
    const log2 = await p2.evaluate(() => document.querySelector('#__gr_overlay').shadowRoot.querySelector('.log').innerText);
    check('cancel → no file, "Export cancelled" logged', !d2 && /Export cancelled/.test(log2));
    // cockpit / AI path: no popup, a warning in the result log
    const nd = p2.dialogs.length;
    const viaApi = await p2.evaluate(() => window.__assetRipper.api.run('download_standalone', {}).then(String));
    check('cockpit export: no popup, warning in the result', p2.dialogs.length === nd && /Anti-piracy check found/.test(viaApi), String(viaApi).slice(0, 100));
    // clean game: nothing
    const p3 = await open(b, 'clean', true);
    await p3.waitForTimeout(3000);
    const d3 = await exportHtml(p3);
    check('normal game (only checks localhost): no popup at all', p3.dialogs.length === 0, p3.dialogs.join(' | ').slice(0, 120));
    check('normal game exports straight away', !!d3);
  } finally { await b.close(); srv.close(); }
})();
