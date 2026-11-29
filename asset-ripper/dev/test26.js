// Unity asset-bundle unpacking: UnityFS (LZ4 / LZMA), a WebGL .data with a bundle inside, SerializedFile type trees,
// Texture2D (RGBA32, streamed RGB24 from .resS, DXT1) → PNG, AudioClip (FSB5 PCM16) → WAV, TextAsset → file.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http');
const S = process.argv[2], ROOT = S + '/sites/site11', PORT = 8791, SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(PORT);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
(async () => {
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('PAGEERR', e.message));
    await p.goto('http://127.0.0.1:' + PORT + '/');
    await p.evaluate(() => localStorage.setItem('__assetRipper.v2.settings', JSON.stringify({ opts: { keepAlive: false } })));
    p.evaluate(SRC);
    await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length >= 3, null, { timeout: 30000 });
    const sr = (s) => p.locator('#__gr_overlay ' + s);
    await sr('.tab:has-text("3:tools")').click();
    await sr('button:has-text("unpack now")').click();
    await p.waitForFunction(() => !window.__assetRipper.state.busy && window.__assetRipper.state.items.some((x) => x.source === 'unity'), null, { timeout: 30000 });
    await p.waitForTimeout(300);
    const paths = await p.evaluate(() => window.__assetRipper.state.items.filter((x) => x.source === 'unity').map((x) => x.path).sort());
    const has = (rx) => paths.filter((x) => rx.test(x));
    for (const bun of ['bundle_lz4.unity3d', 'bundle_lzma.unity3d']) {
      const pre = bun + '_unpacked/';
      check(bun + ': textures, audio, text exported', ['Texture2D/red_green.png', 'Texture2D/streamed.png', 'Texture2D/blue_dxt.png', 'AudioClip/beep.wav', 'TextAsset/config.json'].every((f) => paths.includes(pre + f)), paths.filter((x) => x.startsWith(pre)).join(' '));
    }
    check('.data: UnityWebData files + the bundle inside it', paths.includes('Build/game.data_unpacked/files/data.unity3d') && paths.includes('Build/game.data_unpacked/Texture2D/red_green.png'), has(/game\.data/).join(' '));
    // contents
    const px = (p_, x, y) => `(async () => { const it = window.__assetRipper.state.items.find((i) => i.path === ${JSON.stringify(p_)}); const bm = await createImageBitmap(it.blob);
      const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d'); g.drawImage(bm, 0, 0); return [bm.width, bm.height, ...g.getImageData(${x}, ${y}, 1, 1).data]; })()`;
    const rg = await p.evaluate(px('bundle_lz4.unity3d_unpacked/Texture2D/red_green.png', 0, 0)), rg2 = await p.evaluate(px('bundle_lz4.unity3d_unpacked/Texture2D/red_green.png', 0, 1));
    check('RGBA32 4×2: size + flipped to top-down (top row green, bottom red)', rg[0] === 4 && rg[1] === 2 && rg[3] === 255 && rg[2] === 0 && rg2[2] === 255 && rg2[3] === 0, JSON.stringify([rg, rg2]));
    const st = await p.evaluate(px('bundle_lzma.unity3d_unpacked/Texture2D/streamed.png', 1, 1));
    check('RGB24 streamed from .resS (LZMA bundle): yellow 2×2', st[0] === 2 && st[2] === 255 && st[3] === 255 && st[4] === 0, JSON.stringify(st));
    const dx = await p.evaluate(px('bundle_lz4.unity3d_unpacked/Texture2D/blue_dxt.png', 2, 2));
    check('DXT1 decoded: blue 4×4', dx[0] === 4 && dx[2] < 10 && dx[4] > 245 && dx[5] === 255, JSON.stringify(dx));
    const wav = await p.evaluate(async () => { const it = window.__assetRipper.state.items.find((i) => i.path === 'bundle_lz4.unity3d_unpacked/AudioClip/beep.wav'); const u = new Uint8Array(await it.blob.arrayBuffer()); const dv = new DataView(u.buffer);
      return { riff: String.fromCharCode(...u.subarray(0, 4)), ch: dv.getUint16(22, true), rate: dv.getUint32(24, true), bits: dv.getUint16(34, true), bytes: dv.getUint32(40, true), s0: dv.getInt16(44, true), s1: dv.getInt16(46, true) }; });
    check('AudioClip FSB5 PCM16 → WAV (mono 22050 Hz, 100 samples)', wav.riff === 'RIFF' && wav.ch === 1 && wav.rate === 22050 && wav.bits === 16 && wav.bytes === 200 && wav.s0 === -15000 && wav.s1 === -14700, JSON.stringify(wav));
    const txt = await p.evaluate(async () => await window.__assetRipper.state.items.find((i) => i.path === 'bundle_lzma.unity3d_unpacked/TextAsset/config.json').blob.text());
    check('TextAsset kept as-is', txt === '{"level":3,"name":"Ice Cave"}', txt);
    const idx = await p.evaluate(async () => await window.__assetRipper.state.items.find((i) => i.path === 'bundle_lz4.unity3d_unpacked/_index.txt').blob.text());
    check('index lists the bundle, nodes and object types', /UnityFS v7/.test(idx) && /CAB-test\.resS/.test(idx) && /GameObject×1/.test(idx) && /Texture2D×3/.test(idx), idx.split('\n')[1]);
    // virtual files behave like files: preview + zip
    await sr('.tab:has-text("1:assets")').click();
    await sr('.item[title$="Texture2D/red_green.png"]').first().click(); await p.waitForTimeout(400);
    check('virtual PNG previews in the panel', await sr('.pbody img').count() > 0);
    await sr('.tab:has-text("3:tools")').click();
    const [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Download ZIP")').click()]);
    const zp = S + '/unity-unpack.zip'; await d.saveAs(zp);
    const list = require('child_process').execSync('unzip -l "' + zp + '"').toString();
    check('zip contains the unpacked files', /bundle_lz4\.unity3d_unpacked\/Texture2D\/red_green\.png/.test(list) && /AudioClip\/beep\.wav/.test(list));
  } finally { await b.close(); srv.close(); }
})();
