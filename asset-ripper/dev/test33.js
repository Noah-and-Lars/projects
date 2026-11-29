// Desktop app mobile mode (Electron under xvfb, CDP): :mobile on|off [iphone|pixel|ipad] [portrait|landscape] sets the UA
// (+ client hints), touch, viewport, DPR and orientation for the site, the ripper sees the mobile-only files, and the
// setting is remembered per site across restarts.
const fs = require('fs'); const http = require('http'); const path = require('path'); const os = require('os'); const { spawn } = require('child_process');
const S = process.argv[2], APP = path.resolve(__dirname, '..') + '/app', ROOT = S + '/sites/site17', PORT = 9335, SITE = 8787;
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'image/png' }); r.end(fs.readFileSync(f)); }).listen(SITE);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function attach(match, tries = 60) {
  for (let i = 0; i < tries; i++) {
    const list = await fetch('http://127.0.0.1:' + PORT + '/json/list').then((r) => r.json()).catch(() => []);
    const t = list.find((x) => x.type === 'page' && match.test(x.url));
    if (t) {
      const ws = new WebSocket(t.webSocketDebuggerUrl); let id = 0; const pending = new Map();
      await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
      ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
      const send = (method, params = {}) => new Promise((res) => { const k = ++id; pending.set(k, res); ws.send(JSON.stringify({ id: k, method, params })); setTimeout(() => { if (pending.has(k)) { pending.delete(k); res({ timeout: method }); } }, 8000); });
      const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : 'EXC ' + JSON.stringify(r.result && r.result.exceptionDetails || r).slice(0, 300); };
      const key = async (k) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, text: k.length === 1 ? k : undefined, windowsVirtualKeyCode: k === 'Enter' ? 13 : undefined }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k }); };
      const cmd = async (line) => { await key(line[0]); await sleep(60); await send('Input.insertText', { text: line.slice(1) }); await sleep(60); await key('Enter'); await sleep(200); };
      if (/cockpit/.test(t.url)) await send('Page.bringToFront');
      return { ev, cmd, close: () => ws.close() };
    }
    await sleep(500);
  }
  return null;
}
const waitFor = async (c, expr, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if ((await c.ev(expr)) === true) return true; await sleep(300); } return false; };
const siteEnv = async () => { for (let i = 0; i < 20; i++) { const s = await attach(/localhost:8787/, 4); if (s) { const v = await s.ev('document.readyState === "complete" && window.env ? window.env() : null'); s.close(); if (v && typeof v === 'object') return v; } await sleep(400); } return null; };
const launch = () => spawn(APP + '/node_modules/electron/dist/electron', [APP, '--no-sandbox', '--remote-debugging-port=' + PORT], { stdio: 'ignore' });
(async () => {
  const settingsFile = path.join(os.homedir(), '.config', 'Asset Ripper', 'settings.json');
  try { const st = JSON.parse(fs.readFileSync(settingsFile, 'utf8')); delete st.mobile; fs.writeFileSync(settingsFile, JSON.stringify(st)); } catch {}
  let proc = launch();
  try {
    let ck = await attach(/cockpit\.html/); await sleep(800);
    await ck.cmd(':o localhost:8787');
    await waitFor(ck, 'S.site === true && S.items.length > 0', 20000); await sleep(800);
    let e = await siteEnv();
    check('desktop by default (no touch, desktop UA)', e && e.touch === 0 && !/iPhone|Android/.test(e.ua), JSON.stringify(e));
    await ck.cmd(':mobile on iphone'); await sleep(2500);
    e = await siteEnv();
    check(':mobile on iphone → iPhone UA', e && /iPhone/.test(e.ua), e && e.ua);
    check('…viewport 393 wide at DPR 3', e && e.w === 393 && e.dpr === 3, e && e.w + '×' + e.h + ' @' + e.dpr);
    check('…touch emulation (maxTouchPoints, coarse pointer, ontouchstart)', e && e.touch > 0 && e.coarse && e.ontouch, JSON.stringify(e && { t: e.touch, c: e.coarse, o: e.ontouch }));
    check('…portrait orientation', e && /portrait/.test(e.orient || ''), e && e.orient);
    check('ripper captured the mobile-only file', await waitFor(ck, 'S.items.some((x) => /mobile-only\\.png$/.test(x.path))', 15000), await ck.ev('S.items.map((x) => x.path).join(" ")'));
    check('top bar shows the device', await waitFor(ck, '/iPhone 15/.test(document.getElementById("top").textContent)', 5000));
    await ck.cmd(':mobile on pixel landscape'); await sleep(2500);
    e = await siteEnv();
    check(':mobile on pixel landscape → Android UA, 915×412, landscape, UA-CH mobile', e && /Android.*Pixel 8/.test(e.ua) && e.w === 915 && e.h === 412 && /landscape/.test(e.orient || '') && e.uaMobile === true, JSON.stringify(e));
    await ck.cmd(':mobile off'); await sleep(2500);
    e = await siteEnv();
    check(':mobile off → desktop again (UA + no touch)', e && e.touch === 0 && !/Android|iPhone/.test(e.ua) && !e.coarse, e && e.ua.slice(0, 30) + ' ' + e.touch);
    await ck.cmd(':mobile on ipad'); await sleep(2000);
    const st = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
    check('remembered per site in the settings', st.mobile && st.mobile.localhost_8787 && st.mobile.localhost_8787.device === 'ipad', JSON.stringify(st.mobile));
    ck.close(); { const old = proc; await new Promise((r) => { let t = 0; old.once('exit', () => { clearTimeout(t); r(); }); old.kill(); t = setTimeout(() => { try { old.kill('SIGKILL'); } catch {} r(); }, 8000); }); } await sleep(1000);
    for (let i = 0; i < 40; i++) { const up = await fetch('http://127.0.0.1:' + PORT + '/json/version').then(() => true, () => false); if (!up) break; await sleep(250); } // old app fully gone
    proc = launch(); ck = await attach(/cockpit\.html/); await sleep(1500);
    await ck.cmd(':o localhost:8787');
    const okRestart = await waitFor(ck, 'S.site === true && /localhost:8787/.test(S.url) && !!S.mobile && S.mobile.device === "ipad" && /iPad Air/.test(document.getElementById("top").textContent)', 20000);
    check('after a restart the site opens as an iPad again', okRestart, await ck.ev('JSON.stringify({ url: S.url, mob: S.mobile })'));
    // auto-play bot through the app: real (trusted) clicks / touches / keys reach the page
    await ck.ev('S.center === "view" || toggleCenter(), 1'); await sleep(800); // watch it play: the site is on screen → real input
    ck.ev('exec(":bot 8s")');
    check(':bot plays with trusted input (the page saw it)', await waitFor(ck, 'S.items.some((x) => /img\\/trusted\\.png$/.test(x.path))', 20000), await ck.ev('S.items.map((x) => x.path).join(" ")'));
    check(':bot finishes with a summary', await waitFor(ck, 'S.logs.some((l) => /Bot finished/.test(l.msg)) || /Bot finished/.test(document.getElementById("msg").textContent)', 25000), await ck.ev('JSON.stringify({ msg: document.getElementById("msg").textContent, logs: S.logs.slice(-4).map((l) => l.msg) })'));
    await ck.ev('S.center === "view" && toggleCenter(), 1'); await sleep(300);
    await ck.cmd(':mobile off'); await sleep(800); ck.close();
  } finally { proc.kill(); srv.close(); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
