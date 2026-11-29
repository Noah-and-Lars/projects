// Desktop app: a game inside a cross-origin iframe. The frame agent's files show up in the page's list (one list),
// can be read through the agent (no CORS), :frames lists the frame, the zip runs the embedded game offline
// (_external/<host>/ + rewritten links), and :o frame <n> opens the frame's page.
const fs = require('fs'); const http = require('http'); const path = require('path'); const os = require('os'); const { spawn, execSync } = require('child_process');
const { chromium } = require('playwright');
const S = process.argv[2], APP = path.resolve(__dirname, '..') + '/app', PORT = 9336;
const T = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png' };
const serve = (root, port) => http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[f.split('.').pop()] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(port);
const top = serve(S + '/sites/site18/top', 8788), game = serve(S + '/sites/site18/game', 8789);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function attach(match) {
  for (let i = 0; i < 60; i++) {
    const list = await fetch('http://127.0.0.1:' + PORT + '/json/list').then((r) => r.json()).catch(() => []);
    const t = list.find((x) => x.type === 'page' && match.test(x.url));
    if (t) {
      const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const pending = new Map();
      await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
      ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
      const send = (method, params = {}) => new Promise((res) => { const k = ++id; pending.set(k, res); ws.send(JSON.stringify({ id: k, method, params })); setTimeout(() => { if (pending.has(k)) { pending.delete(k); res({ timeout: method }); } }, 8000); });
      const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : 'EXC ' + JSON.stringify(r.result && r.result.exceptionDetails || r).slice(0, 300); };
      const key = async (k) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, text: k.length === 1 ? k : undefined, windowsVirtualKeyCode: k === 'Enter' ? 13 : k === 'Escape' ? 27 : undefined }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k }); };
      const cmd = async (line) => { await key(line[0]); await sleep(60); await send('Input.insertText', { text: line.slice(1) }); await sleep(60); await key('Enter'); await sleep(200); };
      if (/cockpit/.test(t.url)) await send('Page.bringToFront');
      return { ev, cmd, key, close: () => ws.close() };
    }
    await sleep(500);
  }
  return null;
}
const waitFor = async (c, expr, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if ((await c.ev(expr)) === true) return true; await sleep(300); } return false; };
(async () => {
  const dl = path.join(os.homedir(), 'Downloads', 'Asset Ripper', 'localhost_8788');
  fs.rmSync(dl, { recursive: true, force: true });
  const proc = spawn(APP + '/node_modules/electron/dist/electron', [APP, '--no-sandbox', '--remote-debugging-port=' + PORT], { stdio: 'ignore' });
  try {
    const ck = await attach(/cockpit\.html/); await sleep(800);
    await ck.cmd(':o localhost:8788');
    const ext = '_external/127.0.0.1_8789/game/';
    check('frame files appear in the page\'s list (source xframe)', await waitFor(ck, 'S.items.some((x) => x.path === "' + ext + 'img/hero.png" && x.src === "xframe") && S.items.some((x) => x.path === "' + ext + 'data/level.json")', 25000), await ck.ev('S.items.map((x) => x.path + ":" + x.src).join(" ")'));
    check('…including the frame page, its css and script', await ck.ev('["index.html", "css/game.css", "game.js", "img/bg.png"].every((f) => S.items.some((x) => x.path === "' + ext + '" + f))'));
    const lvl = await ck.ev('(async () => { const r = await call("bytes", "' + ext + 'data/level.json", 4000); return r && r.b64 ? atob(r.b64) : JSON.stringify(r); })()');
    check('frame file read through the agent (no CORS on that server)', /Frame Level/.test(lvl || ''), String(lvl).slice(0, 60));
    await ck.cmd(':frames');
    const fr = await ck.ev('document.getElementById("ovlB").textContent');
    check(':frames lists the frame (origin, size, files)', /127\.0\.0\.1:8789/.test(fr) && /\d+ files/.test(fr) && /Frame Game/.test(fr), fr.split('\n')[0]);
    await ck.key('Escape');
    // zip with offline links → the embedded game runs from the rip
    await ck.cmd(':set offline on'); await sleep(300);
    await ck.cmd(':pk');
    let files = [];
    for (let i = 0; i < 60; i++) { await sleep(500); files = fs.existsSync(dl) ? fs.readdirSync(dl) : []; if (files.some((f) => f.endsWith('.zip'))) break; }
    const zip = files.find((f) => f.endsWith('.zip'));
    check(':pk saved a zip', !!zip, files.join(' '));
    const ex = S + '/frx'; fs.rmSync(ex, { recursive: true, force: true }); fs.mkdirSync(ex);
    execSync('cd "' + ex + '" && unzip -q "' + path.join(dl, zip) + '"');
    const idx = fs.readFileSync(ex + '/index.html', 'utf8');
    check('page links the frame to its _external/ copy', /src="\/_external\/127\.0\.0\.1_8789\/game\/index\.html"/.test(idx), (idx.match(/<iframe[^>]*>/) || [''])[0]);
    const zs = serve(ex, 8790);
    const b = await chromium.launch(); const p = await b.newPage();
    const blocked = []; await p.route(/^https?:\/\/(?!127\.0\.0\.1:8790)/, (r) => { blocked.push(r.request().url()); r.abort(); });
    await p.goto('http://127.0.0.1:8790/index.html'); await sleep(1500);
    const fr2 = p.frames().find((f) => /_external/.test(f.url()));
    const st = fr2 ? await fr2.evaluate(() => ({ lvl: window.levelName, hero: document.getElementById('hero').naturalWidth, bg: getComputedStyle(document.getElementById('bg')).backgroundImage })) : null;
    let bgOk = false; if (st) { const u = (st.bg.match(/url\("?([^")]+)/) || [])[1]; bgOk = !!u && (await (await fetch(u)).status) === 200; }
    check('offline copy: the embedded game loads its image, level and root-relative css background', st && st.lvl === 'Frame Level' && st.hero === 32 && bgOk, JSON.stringify(st) + ' blocked=' + blocked.length);
    await b.close(); zs.close();
    await ck.cmd(':o frame 1');
    check(':o frame 1 opens the frame\'s page as the target', await waitFor(ck, '/127\\.0\\.0\\.1:8789\\/game\\/index\\.html/.test(S.url)', 15000), await ck.ev('S.url'));
    ck.close();
  } finally { proc.kill(); top.close(); game.close(); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
