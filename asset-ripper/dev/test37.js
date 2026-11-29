// Wayback Machine (archive.org mocked): a 404 file restored from its latest capture (CDX lookup + raw id_ fetch, a 429
// handled by the throttle), "fill missing", and ripping the page's version from a date (+ files its CSS references).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http'); const zlib = require('zlib'); const { execSync } = require('child_process');
const S = process.argv[2], ROOT = S + '/sites/site21', PORT = 8802, SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end('gone'); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'image/png' }); r.end(fs.readFileSync(f)); }).listen(PORT);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
const png = (rgb) => { const raw = Buffer.alloc(4 * 4 * 4 + 4); for (let y = 0; y < 4; y++) { raw[y * 17] = 0; for (let x = 0; x < 4; x++) raw.set([...rgb, 255], y * 17 + 1 + x * 4); } const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } c = 0xffffffff; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const ch = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(4, 0); ih.writeUInt32BE(4, 4); ih[8] = 8; ih[9] = 6; return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), ch('IHDR', ih), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))]); };
const SITE = 'http://127.0.0.1:' + PORT + '/', T19 = '20190304050607', T23 = '20230512010203';
const ARCH = { [T19 + 'id_/' + SITE + 'img/gone.png']: [png([200, 0, 200]), 'image/png'],
  [T23 + 'id_/' + SITE]: ['<!doctype html><html><head><link rel="stylesheet" href="css/old.css"><script src="js/old.js"></script></head><body><img src="img/old-logo.png"></body></html>', 'text/html'],
  [T23 + 'id_/' + SITE + 'css/old.css']: ['body{background:url(../img/old-bg.png)}', 'text/css'], [T23 + 'id_/' + SITE + 'js/old.js']: ['var old = 2023;', 'text/javascript'],
  [T23 + 'id_/' + SITE + 'img/old-logo.png']: [png([0, 120, 255]), 'image/png'], [T23 + 'id_/' + SITE + 'img/old-bg.png']: [png([10, 10, 10]), 'image/png'] };
(async () => {
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message));
    const seen = []; let first429 = true;
    await ctx.route('https://web.archive.org/**', (route) => {
      const u = route.request().url(); seen.push(u); const cors = { 'access-control-allow-origin': '*' };
      if (u.includes('/cdx/search/cdx')) {
        const q = new URL(u).searchParams, target = q.get('url');
        if (target === SITE) return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify([['timestamp', 'original', 'statuscode', 'mimetype'], [T23, SITE, '200', 'text/html']]) });
        const rows = target.endsWith('img/gone.png') ? [['timestamp', 'original', 'statuscode', 'mimetype'], ['20170101000000', target, '200', 'image/png'], [T19, target, '200', 'image/png']] : [['timestamp', 'original', 'statuscode', 'mimetype']];
        return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(rows) });
      }
      const m = /\/web\/(\d+)id_\/(.*)$/.exec(u);
      if (m && m[1].length < 14) { // like the real Wayback: a partial date redirects to the closest capture
        return route.fulfill({ status: 302, headers: { ...cors, location: 'https://web.archive.org/web/' + T23 + 'id_/' + m[2] } });
      }
      if (m && m[1] === T19 && first429) { first429 = false; return route.fulfill({ status: 429, headers: { ...cors, 'retry-after': '1' }, body: 'slow down' }); }
      const hit = m && ARCH[m[1] + 'id_/' + m[2]];
      if (!hit) return route.fulfill({ status: 404, headers: cors, body: 'not archived' });
      route.fulfill({ status: 200, headers: { ...cors, 'content-type': hit[1] }, body: hit[0] });
    });
    await p.goto(SITE);
    await p.evaluate(() => localStorage.setItem('__assetRipper.v2.settings', JSON.stringify({ opts: { keepAlive: false, deep: false, wayback: true } })));
    p.evaluate(SRC);
    await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length >= 2, null, { timeout: 30000 });
    const sr = (s) => p.locator('#__gr_overlay ' + s);
    await sr('.tab:has-text("3:tools")').click();
    const [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Download ZIP")').click()]);
    const zp = S + '/wb.zip'; await d.saveAs(zp);
    const gone = execSync('unzip -p "' + zp + '" img/gone.png').toString('hex').slice(0, 16);
    check('404 file restored from archive.org into the zip', gone === '89504e470d0a1a0a', gone);
    const it = await p.evaluate(() => { const x = window.__assetRipper.state.items.find((i) => i.path === 'img/gone.png'); return x && { src: x.source, ts: x.wbTs }; });
    check('…marked source wayback + its capture timestamp (the latest one)', it && it.src === 'wayback' && it.ts === T19, JSON.stringify(it));
    const cdx = seen.find((u) => u.includes('/cdx/') && u.includes('gone.png')) || '';
    check('CDX lookup asks for good captures of that exact URL', /filter=statuscode:200/.test(cdx) && cdx.includes(encodeURIComponent(SITE + 'img/gone.png')), cdx.slice(0, 120));
    check('a 429 from archive.org is backed off and retried (throttle)', seen.filter((u) => u.includes(T19 + 'id_/')).length >= 2 && !first429);
    // fill missing (button)
    const p2 = await ctx.newPage(); await p2.goto(SITE);
    await p2.evaluate(() => localStorage.setItem('__assetRipper.v2.settings', JSON.stringify({ opts: { keepAlive: false, deep: false } })));
    p2.evaluate(SRC); await p2.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length >= 2, null, { timeout: 30000 });
    const out = await p2.evaluate(() => window.__assetRipper.api.run('wayback', { action: 'missing' }));
    check('"fill missing": 404s found and restored', /1 missing file\(s\), 1 restored/.test(out), String(out).slice(0, 90));
    // a version from a date
    const v = await p2.evaluate(() => window.__assetRipper.api.run('wayback', { action: 'version', date: '2023-05' }));
    const wb = await p2.evaluate(() => window.__assetRipper.state.items.filter((x) => /^_wayback\//.test(x.path)).map((x) => x.path + '@' + x.wbTs));
    check('version from 2023-05: archived page saved under its capture day', wb.some((x) => x.startsWith('_wayback/20230512/index.html@' + T23)), wb.join(' '));
    check('…with its script, stylesheet and image', ['js/old.js', 'css/old.css', 'img/old-logo.png'].every((f) => wb.some((x) => x.startsWith('_wayback/20230512/' + f + '@'))));
    check('…and the image its CSS references', wb.some((x) => x.startsWith('_wayback/20230512/img/old-bg.png@')), String(v).slice(0, 100));
  } finally { await b.close(); srv.close(); }
})();
