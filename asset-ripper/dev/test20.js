// Renaming names on export: every spelling, matching style; safe vs everywhere; renamed files with fixed links.
const { chromium } = require('playwright'); const fs = require('fs'); const http = require('http'); const path = require('path'); const { execFileSync } = require('child_process');
const S = process.argv[2], SRC = fs.readFileSync(require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'utf8'), ROOT = S + '/sites/site9';
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png' }[f.split('.').pop()] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(8781);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
const unz = (zip, file) => { try { return execFileSync('unzip', ['-p', zip, file]).toString(); } catch { return null; } };
const list = (zip) => execFileSync('unzip', ['-Z1', zip]).toString().split('\n');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
  p.on('pageerror', (e) => /Failed to fetch/.test(e.message) || console.log('PAGEERROR', e.message));
  await p.goto('http://localhost:8781/index.html'); await p.waitForTimeout(400);
  await p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } })));
  p.evaluate(SRC); await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length > 10, null, { timeout: 60000 });
  await p.waitForTimeout(2000);
  const O = '#__gr_overlay';
  await p.locator(O + ' .tab:has-text("3:tools")').click();
  await p.locator(O + ' input[placeholder="e.g. Retro Bowl, Slope"]').fill('Pixel Racer');
  await p.locator(O + ' input[title="What each listed name becomes"]').fill('Super Kart');
  const zipNow = async (name) => { await p.waitForFunction(() => !window.__assetRipper.state.busy); const [d] = await Promise.all([p.waitForEvent('download'), p.locator(O + ' button:has-text("Download ZIP")').click()]); await d.saveAs(S + '/' + name); await p.waitForFunction(() => !window.__assetRipper.state.busy); return S + '/' + name; };
  // 1. safe
  let z = await zipNow('rename-safe.zip');
  let html = unz(z, 'index.html'), js = unz(z, 'js/game.min.js'), man = unz(z, 'manifest.json'), strs = unz(z, 'data/strings_en.json');
  check('safe: <title> renamed', /<title>Super Kart — Play free<\/title>/.test(html));
  check('safe: <h1> + alt renamed', /<h1>Super Kart<\/h1>/.test(html) && /alt="Super Kart logo"/.test(html));
  check('safe: copyright/trademark line untouched', /© 2024 Starlight Games\. Pixel Racer™ is a trademark of Starlight Games\./.test(html));
  check('safe: sentence in code renamed', /Thanks for playing Super Kart!/.test(js));
  check('safe: short strings / keys untouched', /title:"Pixel Racer"/.test(js) && /pixelracer_save_v2/.test(js) && /"short_name":"PixelRacer"/.test(man));
  check('safe: minified © comment untouched', /\/\*! © 2024 Starlight Games/.test(js));
  check('safe: file names unchanged', list(z).includes('img/pixel-racer-logo.png'));
  const log1 = (await p.locator(O + ' .log .ln').allInnerTexts()).filter((t) => /Stripper/.test(t)).pop() || '';
  console.log('  log:', log1.slice(8, 220));
  // 2. everywhere + rename files
  await p.locator(O + ' select[title^="Safe: on-screen text"]').selectOption('everywhere');
  await p.locator(O + ' input[aria-label="Rename files too"]').check();
  z = await zipNow('rename-all.zip');
  html = unz(z, 'index.html'); js = unz(z, 'js/game.min.js'); man = unz(z, 'manifest.json'); strs = unz(z, 'data/strings_en.json');
  check('everywhere: title:"Super Kart"', /title:"Super Kart"/.test(js));
  check('everywhere: save key keeps style', /superkart_save_v2/.test(js));
  check('everywhere: joined + camel', /"short_name":"SuperKart"/.test(man) && /"name":"Super Kart"/.test(man));
  check('everywhere: JSON strings', /"title": "Super Kart"/.test(strs));
  check('everywhere: copyright still untouched', /© 2024 Starlight Games\. Pixel Racer™ is a trademark/.test(html) && /\/\*! © 2024 Starlight Games/.test(js));
  check('files: renamed in zip', list(z).includes('img/super-kart-logo.png') && !list(z).includes('img/pixel-racer-logo.png'), list(z).filter((x) => /logo/.test(x)).join(','));
  check('files: page links to new name', /src="\/?img\/super-kart-logo\.png"/.test(html), (html.match(/<img id="lg"[^>]*>/) || [''])[0]);
  check('original item path unchanged in panel', await p.evaluate(() => window.__assetRipper.state.items.some((x) => x.path === 'img/pixel-racer-logo.png')));
  // 3. run the renamed rip offline: the renamed logo must load
  fs.rmSync(S + '/rn', { recursive: true, force: true }); fs.mkdirSync(S + '/rn'); execFileSync('unzip', ['-q', z, '-d', S + '/rn']);
  const srv2 = http.createServer((q, r) => { let f = path.join(S + '/rn', decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.png') ? 'image/png' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(8782);
  const p2 = await ctx.newPage(); await p2.goto('http://localhost:8782/index.html'); await p2.waitForTimeout(800);
  check('renamed rip: logo loads', await p2.evaluate(() => { const i = document.getElementById('lg'); return i.complete && i.naturalWidth === 1; }));
  check('renamed rip: page title', (await p2.title()) === 'Super Kart — Play free');
  srv2.close();
  // 4. AI-free helper: flags tab button fills the renamer
  await p.locator(O + ' .tab:has-text("6:flags")').click();
  await p.locator(O + ' input[placeholder^="official game names"]').fill('Pixel Racer');
  await p.locator(O + ' button:has-text("scan for flags")').first().click(); await p.waitForFunction(() => !window.__assetRipper.state.busy && window.__assetRipper.state.flagReport);
  await p.locator(O + ' .fxit:has-text("game.min.js")').click();
  check('flags: "rename these" button', (await p.locator(O + ' button:has-text("rename these")').count()) === 1);
  await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
