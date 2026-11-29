// Asset gallery: one self-contained HTML (thumbnails, audio, fonts, built-in glb viewer, filters, detail view) that
// works offline; and the folder version (zip with index.html + files/ loaded lazily) for huge rips.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http'); const { execSync } = require('child_process');
const S = process.argv[2], ROOT = S + '/sites/site9', PORT = 8793, SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', ttf: 'font/ttf', glb: 'model/gltf-binary' };
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(PORT);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('PAGEERR', e.message));
    await p.goto('http://127.0.0.1:' + PORT + '/panes.html');
    await p.evaluate(() => localStorage.setItem('__assetRipper.v2.settings', JSON.stringify({ opts: { keepAlive: false } })));
    p.evaluate(SRC);
    await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length >= 4, null, { timeout: 30000 });
    await p.waitForTimeout(800);
    const sr = (s) => p.locator('#__gr_overlay ' + s);
    await sr('.tab:has-text("3:tools")').click();
    let [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("gallery")').click()]);
    const out = S + '/gallery.html'; await d.saveAs(out);
    check('gallery saved as one .html', /-gallery\.html$/.test(d.suggestedFilename()) && fs.statSync(out).size > 1000, d.suggestedFilename());
    // open it from disk with the network off
    const g = await b.newPage(); g.on('pageerror', (e) => console.log('GALERR', e.message));
    const blocked = []; await g.route(/^https?:/, (r) => { blocked.push(r.request().url()); r.abort(); });
    await g.goto('file://' + out);
    await g.waitForFunction(() => window.__gallery && document.querySelectorAll('.card').length > 0, null, { timeout: 10000 });
    const n = await g.evaluate(() => document.querySelectorAll('.card').length);
    check('grid lists every file', n >= 4, n);
    await g.waitForTimeout(800);
    const img = await g.evaluate(() => { const im = [...document.querySelectorAll('.card img')].find((x) => /sprite/.test(x.alt)); return im ? im.naturalWidth + 'x' + im.naturalHeight : null; });
    check('image thumbnail decodes offline', img === '32x24', img);
    const au = await g.evaluate(async () => { const a = document.querySelector('.card audio'); if (!a) return null; if (!(a.duration > 0)) await new Promise((r) => { a.onloadedmetadata = r; setTimeout(r, 3000); }); return a.duration; });
    check('audio player loads offline (duration known)', au > 1, au);
    const font = await g.evaluate(async () => { await new Promise((r) => setTimeout(r, 500)); const s = [...document.querySelectorAll('.card')].find((c) => /block\.ttf/.test(c.getAttribute('aria-label'))); const ic = s && s.querySelector('.ic'); return ic ? ic.style.fontFamily : null; });
    check('font card rendered in the font', /gf\d/.test(font || ''), font);
    // filters + search
    await g.click('.chip[data-k="audio"]');
    const onlyAudio = await g.evaluate(() => [...document.querySelectorAll('.card')].every((c) => /\.(wav|ogg|mp3)$/.test(c.getAttribute('aria-label'))) && document.querySelectorAll('.card').length > 0);
    check('type filter (audio)', onlyAudio);
    await g.click('.chip[data-k="audio"]');
    await g.fill('input[type=search]', 'box');
    check('search filters by name', await g.evaluate(() => document.querySelectorAll('.card').length === 1 && /box\.glb/.test(document.querySelector('.card').getAttribute('aria-label'))));
    // detail view with the built-in 3D viewer
    await g.click('.card');
    await g.waitForFunction(() => window.__galModel, null, { timeout: 8000 }).catch(() => {});
    const m = await g.evaluate(() => { const r = window.__galModel; if (!r) return null; const gl = r.gl, px = new Uint8Array(4); gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return { tris: r.tris, meshes: r.meshes, centre: [...px] }; });
    check('glb viewer: 12 triangles, 1 mesh, model drawn in the centre', m && m.tris === 12 && m.meshes === 1 && m.centre[0] > 60 && m.centre[0] > m.centre[2], JSON.stringify(m));
    await g.keyboard.press('Escape');
    check('Escape closes the detail view', await g.evaluate(() => document.getElementById('det').hidden));
    await g.fill('input[type=search]', '');
    await g.click('.card[aria-label$="sprite.png"]');
    check('detail view shows the image', await g.evaluate(() => { const im = document.querySelector('#det img'); return !!im && im.complete && im.naturalWidth === 32; }));
    check('nothing fetched from the network', blocked.length === 0, blocked.join(' '));
    // folder version (huge rips): zip with index.html + files/
    await p.evaluate(() => { const s = document.querySelector('#__gr_overlay').shadowRoot.querySelector('select[title="Gallery format"]'); s.value = 'folder'; s.dispatchEvent(new Event('change')); });
    [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("gallery")').click()]);
    const zp = S + '/gallery.zip'; await d.saveAs(zp);
    const list = execSync('unzip -l "' + zp + '"').toString();
    check('folder version: zip with index.html + files/', /index\.html/.test(list) && /files\/panes\/sprite\.png/.test(list) && /files\/panes\/tone\.wav/.test(list));
    fs.rmSync(S + '/galx', { recursive: true, force: true }); execSync('mkdir -p "' + S + '/galx" && cd "' + S + '/galx" && unzip -q "' + zp + '"');
    const gs = http.createServer((q, r) => { const f = path.join(S + '/galx', decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(8794);
    const g2 = await b.newPage(); await g2.goto('http://127.0.0.1:8794/index.html');
    await g2.waitForFunction(() => document.querySelectorAll('.card img').length > 0, null, { timeout: 8000 }).catch(() => {});
    await g2.waitForTimeout(600);
    const img2 = await g2.evaluate(() => { const im = [...document.querySelectorAll('.card img')].find((x) => /sprite/.test(x.alt)); return im ? im.naturalWidth + ' ' + im.getAttribute('src') : null; });
    check('folder version: thumbnails load lazily from files/', /^32 files\//.test(img2 || ''), img2);
    gs.close();
  } finally { await b.close(); srv.close(); }
})();
