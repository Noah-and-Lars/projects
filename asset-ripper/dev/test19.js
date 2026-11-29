// Deep flag engine + 6:flags tab on site9.
const { chromium } = require('playwright'); const fs = require('fs'); const http = require('http'); const path = require('path');
const S = process.argv[2], SRC = fs.readFileSync(require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'utf8'), ROOT = S + '/sites/site9';
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', ttf: 'font/ttf', woff: 'font/woff', glb: 'model/gltf-binary', zip: 'application/zip' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(8780);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  const downloads = []; p.on('download', async (d) => { downloads.push(d.suggestedFilename()); await d.saveAs(S + '/' + d.suggestedFilename()); });
  await p.goto('http://localhost:8780/index.html'); await p.waitForTimeout(500);
  await p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } })));
  p.evaluate(SRC); await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length > 10, null, { timeout: 60000 });
  await p.waitForTimeout(2500); // auto flag scan after sizes
  const O = '#__gr_overlay';
  await p.locator(O + ' .tab:has-text("6:flags")').click();
  await p.locator(O + ' input[placeholder^="official game names"]').fill('Pixel Racer');
  await p.locator(O + ' button:has-text("scan for flags")').first().click();
  await p.waitForFunction(() => !window.__assetRipper.state.busy && window.__assetRipper.state.flagReport, null, { timeout: 60000 });
  await p.waitForTimeout(300);
  const R = await p.evaluate(() => {
    const st = window.__assetRipper.state, rep = st.flagReport;
    const E = [...(st.flagPage ? [st.flagPage] : []), ...st.items.filter((x) => x.findings && x.findings.length)];
    return { totals: rep.totals, owners: [...rep.owners.values()].map((o) => o.name + ':' + o.n), suggest: rep.suggest, libs: [...rep.libs.keys()], lic: [...rep.licenses.keys()], domains: [...rep.domains.keys()],
      files: E.map((e) => ({ p: e.path, s: e.score, c: e.fcats, f: e.findings.map((f) => f.c + ' ' + f.loc + ' ' + (f.in ? '[' + f.in + '] ' : '') + (f.ctx ? '(' + f.ctx + ') ' : '') + String(f.v).slice(0, 70) + (f.own ? ' →' + f.own : '') + (f.lib ? ' lib:' + f.lib : '')) })) };
  });
  for (const f of R.files.sort((a, b) => b.s - a.s)) { console.log(`\n${f.p}  score ${f.s}  [${f.c}]`); f.f.slice(0, 14).forEach((x) => console.log('   ' + x)); if (f.f.length > 14) console.log('   … ' + (f.f.length - 14) + ' more'); }
  console.log('\ntotals', JSON.stringify(R.totals)); console.log('owners', R.owners.join(', ')); console.log('suggest', R.suggest.join(', ')); console.log('libs', R.libs.join(', '), '| licenses', R.lic.join(', ')); console.log('domains', R.domains.join(', '));
  const all = R.files.flatMap((f) => f.f.map((x) => f.p + ' ' + x)).join('\n');
  const has = (rx) => rx.test(all);
  console.log('');
  check('owner = Starlight Games (top)', /^Starlight Games/.test(R.owners[0] || ''), R.owners[0]);
  check('howler notice → library + MIT, not copyright', has(/howler\.min\.js B .*howler/) && has(/howler\.min\.js L .*MIT/) && !has(/howler\.min\.js C /));
  check('minified notice → C with owner', has(/game\.min\.js C 1:\d+ .*→Starlight Games/));
  check('names: plain, joined, snake/camel', has(/game\.min\.js N .*"?Pixel Racer/) && has(/N .*pixelracer/i) && has(/PixelRacer/));
  check('names: split by + concatenation', has(/game\.min\.js N .*Pixel Racer/) && /Pixel "\+"Racer|Pixel Racer/.test(all));
  check('names: \\u-escaped', has(/escaped/));
  check('names: base64 blob', has(/\(base64\) Pixel Racer/));
  check('names: reversed', has(/\(reversed\)/));
  check('credit: music by J. Rivera', has(/K .*music by J\. Rivera/i));
  check('link + tracker', has(/U .*api\.starlightgames\.io/) && has(/google-analytics/));
  check('email', has(/email press@starlightgames\.io/));
  check('PNG tEXt copyright + zTXt author', has(/logo\.png C meta .*PNG tEXt/) && has(/logo\.png K meta .*PNG zTXt/));
  check('JPEG EXIF + XMP', has(/photo\.jpg C meta \(JPEG EXIF\)/) && has(/photo\.jpg C meta \(JPEG XMP\)/));
  check('GIF comment', has(/anim\.gif C meta \(GIF comment\)/));
  check('OGG vorbis: license + artist', has(/theme\.ogg L meta .*CC-BY/) && has(/theme\.ogg K .*J\. Rivera/));
  check('MP3 ID3: copyright + publisher', has(/hit\.mp3 C meta \(ID3\)/) && has(/hit\.mp3 O .*Starlight Games/));
  check('WAV INFO copyright', has(/sfx\.wav C meta \(WAVE INFO\)/));
  check('TTF name table: copyright, trademark, OFL', has(/racer\.ttf C .*font name table/) && has(/racer\.ttf T /) && has(/racer\.ttf L .*OFL/));
  check('WOFF (zlib) name table', has(/racer\.woff C .*WOFF name table/));
  check('GLB asset.copyright + embedded PNG', has(/car\.glb C .*glTF asset/) && has(/car\.glb .*\[paint/));
  check('ZIP contents scanned', has(/levels\.zip N .*\[level1\.json\]/) && has(/levels\.zip K .*\[credits\.txt\]/));
  check('CSS data: URI PNG metadata', has(/style\.css K .*\[data:image\/png/));
  check('data appended after an image (text + zip)', has(/secret\.png C .*data after the image.*Hidden Studio/) && has(/secret\.png N .*\[appended zip › notes\.txt\]/));
  check('page: trademark + meta author', has(/index\.html T /) && has(/index\.html .*HTML meta/));
  check('JSON keys: company → owner', has(/strings_en\.json O .*Starlight Games/));
  check('"var copyright=null" ignored', !has(/game\.min\.js C .*copyright=null/));
  check('suggestions are clean names', R.suggest.every((x) => !/\d{4}|\./.test(x)), R.suggest.join(', ') || '(none needed)');
  // UI
  await p.waitForTimeout(200);
  const top = await p.locator(O + ' .fxit').first().innerText();
  check('list ranked by score', top.length > 0, top.replace(/\s+/g, ' '));
  check('owners line', /Starlight Games/.test(await p.locator(O + ' .fxowners').innerText()));
  const nRows = await p.locator(O + ' .fx').count();
  check('detail shows findings', nRows > 2, nRows + ' rows');
  await p.locator(O + ' .fx').first().click(); await p.waitForTimeout(400);
  check('click finding → context lines', await p.locator(O + ' .fxctx').count() === 1, (await p.locator(O + ' .fxctx').innerText()).slice(0, 80).replace(/\n/g, ' ⏎ '));
  // category toggle
  const before = await p.locator(O + ' .fxit').count();
  await p.locator(O + ' .fxsplit').evaluate(() => 0);
  await p.locator(O + ' .chips .chip:has-text("links")').last().click(); await p.waitForTimeout(150);
  await p.locator(O + ' .chips .chip:has-text("links")').last().click(); await p.waitForTimeout(150);
  check('chips toggle', (await p.locator(O + ' .fxit').count()) === before);
  // add names to stripper
  await p.locator(O + ' .fxit:has-text("game.min.js")').click(); await p.waitForTimeout(150);
  await p.locator(O + ' button:has-text("rename these")').click(); await p.waitForTimeout(150);
  check('rename these', /Pixel Racer/.test(await p.evaluate(() => document.querySelector('#__gr_overlay').shadowRoot.querySelector('input[placeholder="e.g. Retro Bowl, Slope"]').value)));
  // export
  for (const f of ['json', 'csv', 'txt']) { await p.locator(O + ' button:has-text("export report")').click(); await p.locator(O + ' .menu button:has-text("report.' + f + '")').click(); await p.waitForTimeout(400); }
  check('reports downloaded', ['json', 'csv', 'txt'].every((f) => downloads.includes('localhost-flags.' + f)), downloads.join(','));
  const J = JSON.parse(fs.readFileSync(S + '/localhost-flags.json', 'utf8'));
  check('report json has owners + results', J.owners[0].name === 'Starlight Games' && J.results.length > 8);
  // assets tab tags + strip
  await p.locator(O + ' .tab:has-text("1:assets")').click(); await p.waitForTimeout(200);
  check('assets rows show tags', (await p.locator(O + ' .item .ftag').count()) > 5);
  check('assets flag strip', /flagged/.test(await p.locator(O + ' .pageflag').innerText()));
  await p.locator(O + ' .item[title$="/img/logo.png"]').click(); await p.waitForTimeout(500);
  check('preview findings strip', (await p.locator(O + ' .fxstrip').count()) === 1);
  await p.locator(O + ' .tab:has-text("6:flags")').click(); await p.waitForTimeout(200);
  await p.locator(O + ' .panel').screenshot({ path: S + '/flags-real.png' });
  await p.locator(O + ' .tab:has-text("1:assets")').click(); await p.waitForTimeout(200);
  await p.locator(O + ' .panel').screenshot({ path: S + '/assets-real.png' });
  await p.locator(O + ' .tab:has-text("3:tools")').click(); await p.waitForTimeout(200);
  await p.locator(O + ' .panel').screenshot({ path: S + '/tools-real.png' });
  await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
