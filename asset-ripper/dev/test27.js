// Engine helpers: RPG Maker MV/MZ decryption (key from System.json, or from a PNG header), sprite sheets cut into frames
// (TexturePacker hash + array, Phaser multiatlas, Spine .atlas, Cocos .plist; rotated + trimmed frames), Godot .pck,
// Construct 3 data.json (object types + asset references).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http');
const S = process.argv[2], ROOT = S + '/sites/site12', PORT = 8792, SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.png') ? 'image/png' : f.endsWith('.json') ? 'application/json' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(PORT);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
async function rip(b, page) {
  const p = await (await b.newContext()).newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  await p.goto('http://127.0.0.1:' + PORT + '/' + page);
  await p.evaluate(() => localStorage.setItem('__assetRipper.v2.settings', JSON.stringify({ opts: { keepAlive: false } })));
  p.evaluate(SRC);
  await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length >= 1, null, { timeout: 30000 });
  await p.waitForTimeout(500);
  const sr = (s) => p.locator('#__gr_overlay ' + s);
  await sr('.tab:has-text("3:tools")').click();
  await sr('button:has-text("unpack now")').click();
  await p.waitForTimeout(300);
  await p.waitForFunction(() => !window.__assetRipper.state.busy, null, { timeout: 30000 });
  return p;
}
const pix = (p, file, pts) => p.evaluate(async ([file, pts]) => {
  const it = window.__assetRipper.state.items.find((i) => i.path === file); if (!it) return null;
  const bm = await createImageBitmap(it.blob); const c = new OffscreenCanvas(bm.width, bm.height), g = c.getContext('2d'); g.drawImage(bm, 0, 0);
  return { w: bm.width, h: bm.height, px: pts.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data]) };
}, [file, pts]);
const isC = (px, c) => px && Math.abs(px[0] - c[0]) < 8 && Math.abs(px[1] - c[1]) < 8 && Math.abs(px[2] - c[2]) < 8 && Math.abs(px[3] - c[3]) < 8;
const RED = [255, 0, 0, 255], GREEN = [0, 255, 0, 255], BLUE = [0, 0, 255, 255], CLEAR = [0, 0, 0, 0];
(async () => {
  const b = await chromium.launch();
  try {
    const p = await rip(b, 'index.html');
    const paths = await p.evaluate(() => window.__assetRipper.state.items.filter((x) => x.virtual).map((x) => x.path + ' [' + x.source + ']'));
    const has = (f) => paths.some((x) => x.startsWith(f + ' '));
    // RPG Maker
    const hero = await pix(p, 'img/pictures/hero.rpgmvp_unpacked/hero.png', [[3, 3]]);
    check('RPG Maker .rpgmvp → PNG (key from System.json)', hero && hero.w === 8 && isC(hero.px[0], [200, 30, 120, 255]), JSON.stringify(hero));
    const ogg = await p.evaluate(async () => { const it = window.__assetRipper.state.items.find((i) => i.path === 'audio/bgm/theme.rpgmvo_unpacked/theme.ogg'); if (!it) return null; const u = new Uint8Array(await it.blob.arrayBuffer()); return String.fromCharCode(...u.subarray(0, 4)) + ':' + u[4] + ',' + u[63] + ':' + new TextDecoder().decode(u.subarray(64)); });
    check('RPG Maker .rpgmvo → OGG, bytes restored', ogg === 'OggS:4,63:vorbis-ish body', ogg);
    // sprite sheets
    const a = await pix(p, 'atlas-tp.json_unpacked/frames/a_plain.png', [[0, 0], [3, 1]]);
    check('TexturePacker hash: plain frame 4×2 (red | green)', a && a.w === 4 && a.h === 2 && isC(a.px[0], RED) && isC(a.px[1], GREEN), JSON.stringify(a));
    const r = await pix(p, 'atlas-tp.json_unpacked/frames/b_rot.png', [[0, 0], [3, 1]]);
    check('TexturePacker: rotated frame turned back (4×2, red | green)', r && r.w === 4 && r.h === 2 && isC(r.px[0], RED) && isC(r.px[1], GREEN), JSON.stringify(r));
    const t = await pix(p, 'atlas-tp.json_unpacked/frames/c_trim.png', [[0, 0], [1, 1], [2, 2], [3, 3]]);
    check('TexturePacker: trimmed frame back on its 4×4 source size', t && t.w === 4 && t.h === 4 && isC(t.px[0], CLEAR) && isC(t.px[1], BLUE) && isC(t.px[2], BLUE) && isC(t.px[3], CLEAR), JSON.stringify(t));
    check('TexturePacker array format', has('atlas-arr.json_unpacked/frames/b_rot.png') && has('atlas-arr.json_unpacked/frames/c_trim.png'));
    check('Phaser multiatlas: frames from both pages', has('multi.json_unpacked/frames/m_a_plain.png') && has('multi.json_unpacked/frames/m_hero_plain.png'));
    const sp = await pix(p, 'hero.atlas_unpacked/frames/spine_rot.png', [[0, 0], [3, 1]]);
    check('Spine .atlas: rotated region turned back (4×2, red | green)', sp && sp.w === 4 && sp.h === 2 && isC(sp.px[0], RED) && isC(sp.px[1], GREEN), JSON.stringify(sp));
    check('Spine .atlas: plain region', has('hero.atlas_unpacked/frames/spine_plain.png'));
    const pl = await pix(p, 'sprites.plist_unpacked/frames/b_rot.png', [[0, 0], [3, 1]]);
    check('Cocos .plist: rotated frame (4×2, red | green)', pl && pl.w === 4 && isC(pl.px[0], RED) && isC(pl.px[1], GREEN), JSON.stringify(pl));
    // Godot
    const tscn = await p.evaluate(async () => { const it = window.__assetRipper.state.items.find((i) => i.path === 'game.pck_unpacked/scenes/main.tscn'); return it ? await it.blob.text() : null; });
    check('Godot .pck: files extracted with their res:// paths', /gd_scene/.test(tscn || '') && has('game.pck_unpacked/icon.png'), String(tscn).slice(0, 30));
    // Construct 3
    const c3 = await p.evaluate(async () => { const it = window.__assetRipper.state.items.find((i) => i.path === 'data.json_unpacked/construct-project.txt'); return it ? await it.blob.text() : ''; });
    check('Construct 3: project name + object types with their images', /Demo Game/.test(c3) && /Player\s+→\s+images\/player-sheet0\.png/.test(c3) && /Enemy\s+→\s+images\/enemy-sheet0\.png/.test(c3), c3.split('\n').slice(0, 6).join(' / '));
    const queued = await p.evaluate(() => window.__assetRipper.state.items.filter((x) => /images\/player-sheet0\.png$|media\/theme\.webm$/.test(x.path)).map((x) => x.path + ':' + x.source));
    check('Construct 3: referenced assets added to the list', queued.length === 2, queued.join(' '));
    check('sources tagged (rpgm / frame / pck / c3)', ['[rpgm]', '[frame]', '[pck]', '[c3]'].every((s) => paths.some((x) => x.endsWith(s))));
    // turning a helper off in tools leaves those files alone
    // RPG Maker without System.json: key recovered from the PNG header
    const q = await rip(b, 'nokey.html');
    const face = await pix(q, 'nokey/face.png__unpacked/face.png', [[1, 1]]);
    check('RPG Maker without System.json: key from the PNG header', face && face.w === 4 && isC(face.px[0], [10, 220, 30, 255]), JSON.stringify(face));
  } finally { await b.close(); srv.close(); }
})();
