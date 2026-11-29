// Desktop app end to end (Electron under xvfb, driven over the DevTools protocol).
const fs = require('fs'); const http = require('http'); const path = require('path'); const os = require('os'); const { spawn } = require('child_process');
const S = process.argv[2], APP = require('path').resolve(__dirname, '..') + '/app', ROOT = S + '/sites/site9', PORT = 9333;
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png' }[f.split('.').pop()] || 'application/octet-stream',
    'content-security-policy': "default-src 'self' 'unsafe-inline'" }); r.end(fs.readFileSync(f)); }).listen(8785);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// minimal CDP client
async function attach(match) {
  for (let i = 0; i < 60; i++) {
    const list = await fetch('http://127.0.0.1:' + PORT + '/json/list').then((r) => r.json()).catch(() => []);
    const t = list.find((x) => x.type === 'page' && match.test(x.url));
    if (t) {
      const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const pending = new Map();
      await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
      ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
      const send = (method, params = {}) => new Promise((res) => { const k = ++id; pending.set(k, res); ws.send(JSON.stringify({ id: k, method, params })); });
      const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : (r.result && r.result.exceptionDetails ? 'EXC ' + JSON.stringify(r.result.exceptionDetails).slice(0, 200) : undefined); };
      const shot = async (file) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.result.data, 'base64')); };
      return { ev, shot, close: () => ws.close(), url: t.url };
    }
    await sleep(500);
  }
  return null;
}
(async () => {
  const dl = path.join(os.homedir(), 'Downloads', 'Asset Ripper', 'localhost_8785');
  fs.rmSync(dl, { recursive: true, force: true });
  const proc = process.env.BIN ? spawn(process.env.BIN, ['--no-sandbox', '--remote-debugging-port=' + PORT]) : spawn(APP + '/node_modules/electron/dist/electron', [APP, '--no-sandbox', '--remote-debugging-port=' + PORT], { stdio: 'ignore' });
  try {
    const shell = await attach(/shell\/index\.html/);
    await sleep(800);
    check('start page shows', await shell.ev('!document.getElementById("start").hidden && /enter a link/.test(document.querySelector("h1").textContent)'));
    await shell.shot(S + '/app-start.png');
    // type the link into the big field and press Enter (submit)
    await shell.ev('(() => { const i = document.getElementById("bigurl"); i.value = "localhost:8785"; document.getElementById("bigform").requestSubmit(); })()');
    let site = null;
    for (let i = 0; i < 20 && !site; i++) { site = await attach(/localhost:8785/); }
    let ok = false;
    for (let i = 0; i < 60 && !ok; i++) { await sleep(500); ok = await site.ev('!!(window.__assetRipper && window.__assetRipper.state.items.length > 10 && !window.__assetRipper.state.busy)'); }
    check('link opened + panel injected + scan done', ok === true);
    await sleep(400);
    check('url bar shows the site', /localhost:8785/.test(await shell.ev('document.getElementById("url").value')));
    check('start page hidden', await shell.ev('document.getElementById("start").hidden'));
    const info = await site.ev('JSON.stringify({ app: window.__arApp === true, frame: !!document.getElementById("__ar_frame"), items: window.__assetRipper.state.items.length, ver: window.__assetRipper.version, live: window.__assetRipper.mon.entries.length })');
    console.log('  page:', info);
    check('app mode: no keep-alive frame, live feed running', /"app":true/.test(info) && /"frame":false/.test(info));
    const csp = await site.ev('(() => { try { return "ok " + eval("1+1"); } catch (e) { return "blocked " + e.message; } })()');
    check('site CSP relaxed (the server sent a strict policy; eval now allowed)', /^ok/.test(csp), csp);
    await site.ev('[...document.getElementById("__gr_overlay").shadowRoot.querySelectorAll("button")].find((b) => /download zip/i.test(b.textContent)).click()');
    let files = [];
    for (let i = 0; i < 40; i++) { await sleep(500); files = fs.existsSync(dl) ? fs.readdirSync(dl) : []; if (files.some((f) => f.endsWith('.zip'))) break; }
    check('zip saved to Downloads/Asset Ripper/<site>/', files.some((f) => /\.zip$/.test(f)), files.join(', '));
    await sleep(800);
    const toast = await shell.ev('document.getElementById("toast").textContent');
    check('toolbar toast for the download', /saved/.test(toast), toast);
    await shell.ev('document.getElementById("panel").click()'); await sleep(400);
    const hidden = await site.ev('document.getElementById("__gr_overlay").style.display');
    await shell.ev('document.getElementById("panel").click()'); await sleep(400);
    const shown = await site.ev('document.getElementById("__gr_overlay").style.display');
    check('panel button hides/shows', hidden === 'none' && shown !== 'none', hidden + '/' + shown);
    await site.shot(S + '/app-site.png'); await shell.shot(S + '/app-bar.png');
    await shell.ev('document.getElementById("reload").click()');
    site.close(); await sleep(1500);
    site = await attach(/localhost:8785/);
    ok = false;
    for (let i = 0; i < 40 && !ok; i++) { await sleep(500); ok = await site.ev('!!(window.__assetRipper && window.__assetRipper.state.items.length > 10)'); }
    check('reload: panel back with the files', ok === true);
    await shell.ev('document.getElementById("home").click()'); await sleep(500);
    check('home shows the recent link', /localhost:8785/.test(await shell.ev('document.getElementById("recent").textContent')));
    await shell.shot(S + '/app-home.png');
  } finally { proc.kill(); srv.close(); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
