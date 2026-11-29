// Publish-ready export: page-relative links (root-relative "/img/a.png", absolute same-origin URLs, url(/x) in CSS, a
// "/data/level.json" fetch), index.html at the root (keeps the ?query), 404.html, .nojekyll, PUBLISH.txt, no service
// worker. Verified by serving the extracted rip from a sub-folder (/games/mygame/): it loads; a normal zip doesn't.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http'); const { execSync } = require('child_process');
const S = process.argv[2], ROOT = S + '/sites/site23', SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', txt: 'text/plain' };
const serve = (root, port, prefix = '') => http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (prefix) { if (!u.startsWith(prefix)) { r.writeHead(404); return r.end('outside the folder'); } u = u.slice(prefix.length - 1); }
  let f = path.join(root, u); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(port);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const site = serve(ROOT, 8808);
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message));
    await p.goto('http://127.0.0.1:8808/play.html?game=demo');
    await p.evaluate(() => localStorage.setItem('__assetRipper.v2.settings', JSON.stringify({ opts: { keepAlive: false, deep: false } })));
    p.evaluate(SRC);
    await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length >= 4, null, { timeout: 30000 }); await sleep(500);
    const sr = (s) => p.locator('#__gr_overlay ' + s);
    await sr('.tab:has-text("3:tools")').click();
    const zipWith = async (pub, name) => {
      await p.evaluate((pub) => { const r = document.querySelector('#__gr_overlay').shadowRoot; const c = r.querySelector('input[aria-label="Publish-ready"]'); c.checked = pub; const o = r.querySelector('input[aria-label="Offline-ready"]') || [...r.querySelectorAll('input[type=checkbox]')].find((x) => /offline/i.test(x.closest('label') && x.closest('label').textContent)); if (o) o.checked = true; }, pub);
      const [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Download ZIP")').click()]);
      const zp = S + '/' + name + '.zip'; await d.saveAs(zp);
      const ex = S + '/' + name; fs.rmSync(ex, { recursive: true, force: true }); fs.mkdirSync(ex); execSync('cd "' + ex + '" && unzip -q "' + zp + '"');
      return ex;
    };
    const pub = await zipWith(true, 'pubx');
    check('index.html at the root, 404.html, .nojekyll, PUBLISH.txt', ['index.html', '404.html', '.nojekyll', 'PUBLISH.txt'].every((f) => fs.existsSync(pub + '/' + f)));
    const txt = fs.readFileSync(pub + '/PUBLISH.txt', 'utf8');
    check('PUBLISH.txt explains GitHub Pages and itch.io', /GitHub Pages/.test(txt) && /itch\.io/.test(txt));
    const page = fs.readFileSync(pub + '/play.html', 'utf8');
    check('links are page-relative (no root-relative / absolute same-origin left)', /src="img\/a\.png"/.test(page) && /href="css\/s\.css"/.test(page) && /fetch\('data\/level\.json'\)/.test(page) && !/127\.0\.0\.1:8808/.test(page), (page.match(/<img[^>]*>|<link[^>]*css[^>]*>|fetch\([^)]*\)/g) || []).join(' '));
    check('css url(/img/b.png) → relative to the css file', /url\(\.\.\/img\/b\.png\)/.test(fs.readFileSync(pub + '/css/s.css', 'utf8')));
    // serve from a sub-folder, the way a GitHub Pages project site or any host folder works
    const host = serve(pub, 8809, '/games/mygame/');
    const g = await b.newPage(); const outside = []; g.on('response', (r) => { if (r.status() === 404) outside.push(r.url()); });
    await g.goto('http://127.0.0.1:8809/games/mygame/');
    await g.waitForFunction(() => window.level, null, { timeout: 8000 }).catch(() => {});
    await sleep(800);
    const st = await g.evaluate(() => ({ url: location.pathname + location.search, level: window.level, st: document.getElementById('st') && document.getElementById('st').textContent, img: document.getElementById('a') && document.getElementById('a').naturalWidth, bg: getComputedStyle(document.getElementById('bg')).backgroundImage, noSW: window.__arNoSW, swOn: window.swOn }));
    let bgOk = false; const u = (st.bg.match(/url\("?([^")]+)/) || [])[1]; if (u) bgOk = (await fetch(u)).status === 200;
    check('from /games/mygame/: index.html opens the page with its ?query', /\/games\/mygame\/play\.html\?game=demo/.test(st.url), st.url);
    check('…image, stylesheet background and fetched level all load', st.level === 'Sub Folder Level' && st.img === 32 && bgOk && /demo: Sub Folder Level/.test(st.st), JSON.stringify(st) + ' 404s: ' + outside.join(' '));
    check('…no service worker gets registered', st.noSW === true && st.swOn === false && (await g.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)) === 0);
    host.close();
    // a normal (root-relative) zip from the same sub-folder breaks — that's what publish-ready fixes
    const plain = await zipWith(false, 'plainx');
    const host2 = serve(plain, 8811, '/games/mygame/');
    const g2 = await b.newPage(); await g2.goto('http://127.0.0.1:8811/games/mygame/play.html?game=demo'); await sleep(1500);
    check('(a normal offline zip served from the same sub-folder does not load)', await g2.evaluate(() => !window.level));
    host2.close();
  } finally { await b.close(); site.close(); }
})();
