// WebGL capture: textures (canvas source, typed arrays with/without UNPACK_FLIP_Y, a compressed DXT1 upload) and shader
// programs captured from document start; de-duplicated; sub-image uploads rate-limited; the game keeps running;
// switching it on later (console mode) works; the memory cap skips with a log line.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http');
const S = process.argv[2], ROOT = S + '/sites/site16', PORT = 8798, SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const srv = http.createServer((q, r) => { const f = path.join(ROOT, 'index.html'); r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(f)); }).listen(PORT);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
const ARGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const pix = (p, rx, pts) => p.evaluate(async ([rx, pts]) => {
  const it = window.__assetRipper.state.items.find((i) => new RegExp(rx).test(i.path)); if (!it) return null;
  const bm = await createImageBitmap(it.blob); const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d'); g.drawImage(bm, 0, 0);
  return { path: it.path, w: bm.width, h: bm.height, px: pts.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data].slice(0, 3)), gpu: it.gpu };
}, [rx, pts]);
(async () => {
  const b = await chromium.launch({ args: ARGS });
  try {
    // app / userscript mode: ripper injected at document start with "Capture GPU" saved on
    const ctx = await b.newContext();
    await ctx.addInitScript({ content: 'try { localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false, captureGpu: true } })); } catch (e) {}\nwindow.__arApp = true; window.__arHidden = false;\n' + SRC });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://127.0.0.1:' + PORT + '/');
    await p.waitForFunction(() => window.__assetRipper && window.__assetRipper.state.items.filter((x) => x.source === 'gpu').length >= 9, null, { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(2500);
    const gp = await p.evaluate(() => window.__assetRipper.state.items.filter((x) => x.source === 'gpu').map((x) => x.path).sort());
    const a = await pix(p, '^_gpu/textures/8x4-', [[0, 0], [7, 0]]);
    check('canvas-sourced texture → PNG (8×4, cyan | magenta)', a && a.w === 8 && a.px[0].join() === '0,255,255' && a.px[1].join() === '255,0,255', JSON.stringify(a));
    const t2 = await pix(p, '^_gpu/textures/2x2-', [[0, 0], [0, 1]]);
    check('typed array (no flip): texture top = last data row (green over red)', t2 && t2.px[0].join() === '0,255,0' && t2.px[1].join() === '255,0,0', JSON.stringify(t2));
    const t3 = await pix(p, '^_gpu/textures/3x2-', [[0, 0], [2, 1]]);
    check('typed array RGB with UNPACK_FLIP_Y: kept top-down (blue over white)', t3 && t3.px[0].join() === '0,0,255' && t3.px[1].join() === '255,255,255', JSON.stringify(t3));
    const k = await p.evaluate(async () => { const it = window.__assetRipper.state.items.find((x) => /4x4-DXT1-.*\.ktx$/.test(x.path)); if (!it) return null; const u = new Uint8Array(await it.blob.arrayBuffer()); return { id: [...u.subarray(1, 4)].map((c) => String.fromCharCode(c)).join(''), fmt: new DataView(u.buffer).getUint32(28, true) }; });
    check('compressed DXT1 → raw bytes in a KTX container', k && k.id === 'KTX' && k.fmt === 0x83f0, JSON.stringify(k));
    const dxt = await pix(p, '4x4-DXT1-.*\\.png$', [[1, 1]]);
    check('compressed DXT1 → also decoded to PNG (green)', dxt && dxt.px[0][1] > 245 && dxt.px[0][0] < 10, JSON.stringify(dxt));
    const shaders = gp.filter((x) => /^_gpu\/shaders\//.test(x));
    check('shaders: 2 programs (the repeated one de-duplicated) as .vert + .frag', shaders.length === 4 && shaders.filter((x) => x.endsWith('.vert')).length === 2, shaders.join(' '));
    const frag = await p.evaluate(async () => { const it = window.__assetRipper.state.items.find((x) => /prog-002-.*\.frag$/.test(x.path)) || window.__assetRipper.state.items.find((x) => /\.frag$/.test(x.path) && /texture2D/.test(x.path)); return it ? await it.blob.text() : ''; });
    check('shader source kept', /texture2D\(t, vec2\(0\.5\)\)/.test(frag) || /gl_FragColor = vec4\(1\.0, 0\.0, 0\.0/.test(frag), frag.slice(0, 50));
    check('upload frame + size recorded', a && a.gpu && typeof a.gpu.frame === 'number' && a.gpu.w === 8, JSON.stringify(a && a.gpu));
    const subs = gp.filter((x) => /^_gpu\/textures\/8x4-/.test(x)).length;
    check('per-frame sub-image uploads rate-limited + de-duplicated', subs >= 1 && subs <= 4, subs + ' versions after ~3 s of 60 fps re-uploads');
    const f0 = await p.evaluate(() => window.frames60); await p.waitForTimeout(1000); const f1 = await p.evaluate(() => window.frames60);
    check('the game keeps running (no errors, frames advance)', errs.length === 0 && f1 - f0 > 20, 'fps≈' + (f1 - f0) + (errs.length ? ' errors: ' + errs.join(' | ') : ''));
    // console mode: switched on after load
    const p2 = await (await b.newContext()).newPage();
    await p2.goto('http://127.0.0.1:' + PORT + '/'); await p2.waitForTimeout(300);
    await p2.evaluate(() => localStorage.setItem('__assetRipper.v2.settings', JSON.stringify({ opts: { keepAlive: false } })));
    p2.evaluate(SRC);
    await p2.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy, null, { timeout: 20000 });
    await p2.evaluate(() => { const c = document.querySelector('#__gr_overlay').shadowRoot.querySelector('input[aria-label="Capture GPU textures + shaders"]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
    await p2.evaluate(() => window.uploadMore(3)); await p2.waitForTimeout(1500);
    const late = await p2.evaluate(() => window.__assetRipper.state.items.filter((x) => /^_gpu\/textures\/16x16-/.test(x.path)).length);
    check('switched on later: new uploads captured', late === 3, late);
    await p2.evaluate(() => { window.__arGpu.max = window.__arGpu.bytes + 10; window.uploadMore(5); }); await p2.waitForTimeout(1200);
    const cap = await p2.evaluate(() => ({ skipped: window.__arGpu.skipped, log: document.querySelector('#__gr_overlay').shadowRoot.querySelector('.log').innerText }));
    check('memory cap: further uploads skipped with a log line', cap.skipped >= 5 && /limit reached/.test(cap.log), cap.skipped);
  } finally { await b.close(); srv.close(); }
})();
