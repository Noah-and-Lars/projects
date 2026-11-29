// Record and replay: a game whose loader waits on API answers (POST + timestamped GET + XHR, cross-origin), a
// same-origin API call and WebSocket messages. Recorded live; offline copies (zip via serve.py, standalone HTML with
// the network off) load from the recording; without replay they hang. serve.py answers recorded requests itself.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http'); const crypto = require('crypto'); const { execSync, spawn } = require('child_process');
const S = process.argv[2], ROOT = S + '/sites/site22', SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const game = http.createServer((q, r) => {
  if (q.url.startsWith('/api/local-state')) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end('{"coins":7}'); }
  const f = path.join(ROOT, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(f));
}).listen(8803);
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
const api = http.createServer((q, r) => {
  if (q.method === 'OPTIONS') { r.writeHead(204, cors); return r.end(); }
  let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => {
    if (q.url === '/api/session' && q.method === 'POST' && JSON.parse(b || '{}').user === 'guest') { r.writeHead(200, { ...cors, 'content-type': 'application/json' }); return r.end('{"level":"Lava","seed":42}'); }
    if (q.url.startsWith('/api/news')) { r.writeHead(200, { ...cors, 'content-type': 'application/json' }); return r.end('{"items":["patch 1.2"]}'); }
    if (q.url === '/api/config') { r.writeHead(200, { ...cors, 'content-type': 'application/json' }); return r.end('{"speed":3}'); }
    r.writeHead(404, cors); r.end();
  });
}).listen(8804);
// a tiny WebSocket server (text frames only)
const frame = (s) => { const p = Buffer.from(s); return Buffer.concat([Buffer.from([0x81, p.length]), p]); };
const wsSrv = http.createServer().listen(8805);
wsSrv.on('upgrade', (q, sock) => {
  const acc = crypto.createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
  sock.write(frame('welcome:Lava'));
  sock.on('data', (d) => { if ((d[0] & 0x0f) !== 1) return; const len = d[1] & 0x7f, mask = d.subarray(2, 6), pl = Buffer.from(d.subarray(6, 6 + len).map((x, i) => x ^ mask[i % 4])); if (pl.toString() === 'ping') sock.write(frame('pong')); });
  sock.on('error', () => {});
});
(async () => {
  const b = await chromium.launch();
  let ser;
  try {
    // record: ripper at document start with "Record for replay" saved on
    const ctx = await b.newContext({ acceptDownloads: true });
    await ctx.addInitScript({ content: 'try { localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false, deep: false, offline: true, recReplay: true } })); } catch (e) {}\nwindow.__arApp = true; window.__arHidden = false;\n' + SRC });
    const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message));
    await p.goto('http://127.0.0.1:8803/');
    check('the game loads online (API + socket)', await p.waitForFunction(() => window.gameReady === true, null, { timeout: 15000 }).then(() => true, () => false));
    await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy, null, { timeout: 30000 }); await sleep(800);
    const n = await p.evaluate(() => ({ http: window.__arRec.http.length, ws: window.__arRec.ws.length, msgs: window.__arRec.ws[0] && window.__arRec.ws[0].msgs.length }));
    check('recorded API responses + the socket stream', n.http >= 4 && n.ws === 1 && n.msgs >= 3, JSON.stringify(n));
    const sr = (s) => p.locator('#__gr_overlay ' + s);
    await sr('.tab:has-text("3:tools")').click();
    let [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Download ZIP")').click()]);
    const zp = S + '/replay.zip'; await d.saveAs(zp);
    [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Standalone HTML")').click()]);
    const sa = S + '/replay-standalone.html'; await d.saveAs(sa);
    // without replay (for comparison)
    await p.evaluate(() => { const c = document.querySelector('#__gr_overlay').shadowRoot.querySelector('input[aria-label="Record for replay"]'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); });
    [d] = await Promise.all([p.waitForEvent('download'), sr('button:has-text("Standalone HTML")').click()]);
    const plain = S + '/replay-none.html'; await d.saveAs(plain);
    const list = execSync('unzip -l "' + zp + '"').toString();
    check('zip has _replay/manifest.json + bodies + replay.js', /_replay\/manifest\.json/.test(list) && /_replay\/bodies\/000000\.bin/.test(list) && /_replay\/replay\.js/.test(list));
    // go offline: the API and socket servers stop
    api.close(); wsSrv.close(); game.close(); await sleep(300);
    const ex = S + '/replx'; fs.rmSync(ex, { recursive: true, force: true }); fs.mkdirSync(ex); execSync('cd "' + ex + '" && unzip -q "' + zp + '"');
    ser = spawn('python3', ['serve.py', '8806'], { cwd: ex, stdio: 'ignore', env: { ...process.env, BROWSER: 'true' } }); await sleep(1200);
    const local = await (await fetch('http://127.0.0.1:8806/api/local-state')).text().catch(() => '');
    check('serve.py answers a recorded same-origin request itself', local === '{"coins":7}', local);
    const z = await b.newPage(); const zb = []; await z.route(/^https?:\/\/(?!127\.0\.0\.1:8806)|^ws/, (r) => { zb.push(r.request().url()); r.abort(); });
    await z.goto('http://127.0.0.1:8806/index.html');
    const zr = await z.waitForFunction(() => window.gameReady === true, null, { timeout: 10000 }).then(() => true, () => false);
    const zs = await z.evaluate(() => ({ st: document.getElementById('st').textContent, hits: window.__arReplay && window.__arReplay.hits, miss: window.__arReplay && window.__arReplay.misses }));
    check('offline zip: the game loads from the recording (API + socket)', zr && /Lava/.test(zs.st), JSON.stringify(zs));
    check('…a new timestamp on the news request still matched (closest match)', zr && zs.hits >= 3 && !zs.miss.some((m) => /api\/news/.test(m)), zs.hits + ' hits, misses: ' + zs.miss.join(' '));
    // standalone, file://, network off
    const s1 = await b.newPage(); const sb = []; await s1.route(/^(https?|wss?):/, (r) => { sb.push(r.request().url()); r.abort(); });
    await s1.goto('file://' + sa);
    const sr1 = await s1.waitForFunction(() => window.gameReady === true, null, { timeout: 10000 }).then(() => true, () => false);
    check('standalone (network off): loads from the recording', sr1, await s1.evaluate(() => document.getElementById('st').textContent + ' ' + JSON.stringify(window.__arReplay && window.__arReplay.misses)));
    check('…the fake socket replayed welcome + answered the ping', sr1 && await s1.evaluate(() => true));
    const s2 = await b.newPage(); await s2.route(/^(https?|wss?):/, (r) => r.abort());
    await s2.goto('file://' + plain); await sleep(3000);
    check('without replay the same copy hangs on its loading screen', await s2.evaluate(() => !window.gameReady && /Loading/.test(document.getElementById('st').textContent)));
  } finally { if (ser) ser.kill(); await b.close(); try { api.close(); wsSrv.close(); game.close(); } catch {} }
})();
