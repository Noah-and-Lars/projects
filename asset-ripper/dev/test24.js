// Cockpit UI end to end (Electron under xvfb, driven over CDP with real key events).
const fs = require('fs'); const http = require('http'); const path = require('path'); const os = require('os'); const { spawn } = require('child_process');
const S = process.argv[2], APP = require('path').resolve(__dirname, '..') + '/app', ROOT = S + '/sites/site9', PORT = 9334;
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav' }[f.split('.').pop()] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(8786);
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
      const send = (method, params = {}) => new Promise((res) => { const k = ++id; pending.set(k, res); ws.send(JSON.stringify({ id: k, method, params })); });
      const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : 'EXC ' + JSON.stringify(r.result && r.result.exceptionDetails || r).slice(0, 300); };
      const key = async (k, code, text) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: code || k, text: text != null ? text : (k.length === 1 ? k : undefined), windowsVirtualKeyCode: k === 'Enter' ? 13 : k === 'Escape' ? 27 : /^F\d+$/.test(k) ? 111 + +k.slice(1) : undefined }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: code || k }); };
      const type = async (s) => { await send('Input.insertText', { text: s }); };
      const cmd = async (line) => { await key(line[0]); await sleep(60); await type(line.slice(1)); await sleep(60); await key('Enter'); await sleep(150); };
      const shot = async (file) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.result.data, 'base64')); };
      await send('Page.bringToFront'); return { ev, key, type, cmd, shot, close: () => ws.close() };
    }
    await sleep(500);
  }
  return null;
}
const waitFor = async (c, expr, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await c.ev(expr); if (v === true) return true; await sleep(300); } return false; };
(async () => {
  const dl = path.join(os.homedir(), 'Downloads', 'Asset Ripper', 'localhost_8786');
  fs.rmSync(dl, { recursive: true, force: true });
  // start from the default pane slots (layouts / slots / macros persist in settings.json)
  const settingsFile = path.join(os.homedir(), '.config', 'Asset Ripper', 'settings.json');
  try { const st = JSON.parse(fs.readFileSync(settingsFile, 'utf8')); delete st.ck; fs.writeFileSync(settingsFile, JSON.stringify(st)); } catch {}
  let proc = spawn(APP + '/node_modules/electron/dist/electron', [APP, '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-audio-output', '--remote-debugging-port=' + PORT], { stdio: 'ignore' });
  try {
    const ck = await attach(/cockpit\.html/);
    check('cockpit loads as the main screen', !!ck);
    await sleep(800);
    check('home: NO TARGET + logo', await ck.ev('!document.getElementById("home").hidden && /NO TARGET/.test(document.getElementById("home").textContent)'));
    await ck.shot(S + '/ck-home.png');
    await ck.cmd(':o localhost:8786');
    check('typed :o opens the target', await waitFor(ck, 'S.site === true && /8786/.test(S.url)', 15000));
    check('snapshot + items arrive', await waitFor(ck, 'S.items.length > 10 && S.snap && !S.snap.busy', 40000), await ck.ev('S.items.length'));
    check('in-page panel hidden (cockpit drives it)', (await (async () => { const site = await attach(/localhost:8786/); const v = await site.ev('document.getElementById("__gr_overlay").style.display'); site.close(); return v; })()) === 'none');
    await sleep(1500);
    check('AST pane lists files', await ck.ev('document.querySelectorAll("#ast .rw[data-i]").length > 5'));
    check('OPS graph: 23 nodes + live counts', await ck.ev('document.querySelectorAll("#graph g.node").length === 23 && document.querySelectorAll("#graph text.cnt").length > 3'));
    check('MAP pane drawn', await ck.ev('document.querySelectorAll("#map rect").length > 5'));
    check('top bar: Σ count', await ck.ev('/Σ \\d+/.test(document.getElementById("top").textContent)'));
    // flag scan via F4
    await ck.key('F4', 'F4');
    check('F4 → flag scan → heatmap', await waitFor(ck, 'S.snap && S.snap.flags && S.snap.flags.flagged > 5 && document.querySelectorAll("#hm i[style]").length > 20', 40000));
    check('HM owner header', /Starlight/.test(await ck.ev('document.getElementById("hmH").textContent')));
    // move to an audio file → spectrogram
    await ck.ev('(() => { const i = S.view.findIndex((x) => /sweep\\.wav$/.test(x.path)); move(0, i); return i; })()');
    check('HX dump of the selected file', await waitFor(ck, 'S.bytesPath.endsWith("sweep.wav") && /RIFF|riff/.test(document.getElementById("hx").textContent)', 15000));
    check("SPEC: real audio decoded → spectrogram", await waitFor(ck, '!!(S.spec && S.spec.cols && S.spec.cols.length > 50)', 15000), await ck.ev('S.spec && (S.spec.err || (S.spec.cols.length + " cols"))'));
    check('H(x) entropy header', /×256B/.test(await ck.ev('document.getElementById("entH2").textContent')));
    check('DEP radial graph from refs', await waitFor(ck, 'Array.isArray(S.refs) && S.refs.length > 5 && document.querySelectorAll("#dep path").length > 5', 20000), await ck.ev('S.refs && S.refs.length'));
    // keys: j / n / filter
    const s0 = await ck.ev('S.sel'); await ck.key('j'); await sleep(100);
    check('j moves the selection', (await ck.ev('S.sel')) === s0 + 1);
    await ck.cmd('/png$');
    check('/ filter (regex)', await waitFor(ck, 'S.view.length > 0 && S.view.every((x) => /png$/.test(x.path))', 3000), await ck.ev('S.view.length + "/" + S.items.length'));
    await ck.cmd('/'); await ck.key('Escape');
    // record a macro: q q :sort size q, then @q
    await ck.key('q'); await ck.key('q'); await ck.cmd(':sort size'); await ck.key('q'); await sleep(100);
    check('macro recorded into "q', await ck.ev('S.regs.q.length === 1 && S.regs.q[0] === ":sort size"'));
    await ck.cmd(':sort scr'); await ck.key('@'); await ck.key('q'); await sleep(200);
    check('@q replays it', (await ck.ev('S.sort')) === 'size');
    // rename + pack + tree via commands
    await ck.cmd(':ρn "Pixel Racer">"Super Kart" str');
    check(':ρn sets the renamer', await waitFor(ck, 'S.snap && S.snap.set.rn === "Pixel Racer" && S.snap.set.rnTo === "Super Kart" && S.snap.set.rnScope === "everywhere"', 8000));
    await ck.cmd(':pk');
    let files = [];
    for (let i = 0; i < 60; i++) { await sleep(500); files = fs.existsSync(dl) ? fs.readdirSync(dl) : []; if (files.some((f) => f.endsWith('.zip'))) break; }
    check(':pk → zip saved', files.some((f) => /\.zip$/.test(f)), files.join(', '));
    await waitFor(ck, '!S.snap.busy', 20000);
    await ck.cmd(':tr formal');
    for (let i = 0; i < 60; i++) { await sleep(500); files = fs.readdirSync(dl); if (files.some((f) => /structure\.html$/.test(f))) break; }
    check(':tr formal → report saved', files.some((f) => /structure\.html$/.test(f)), files.join(', '));
    await waitFor(ck, '!S.snap.busy', 20000);
    // overlays
    await ck.key('F1', 'F1'); await sleep(200);
    check('F1 help overlay', await ck.ev('!document.getElementById("ovl").hidden && /COMMANDS/.test(document.getElementById("ovlB").textContent)'));
    await ck.key('Escape'); await sleep(100);
    await ck.cmd(':Φ?');
    check(':Φ? shows findings', await waitFor(ck, '!document.getElementById("ovl").hidden && /score/.test(document.getElementById("ovlB").textContent)', 8000));
    await ck.key('Escape');
    await ck.cmd(':ai who owns this game?');
    check(':ai without a key → clear message', await waitFor(ck, '/key/i.test(document.getElementById("ovlB").textContent)', 15000), await ck.ev('document.getElementById("ovlB").textContent.slice(0,80)'));
    await ck.key('Escape');
    await ck.cmd(':nonsense');
    check('unknown command → E492', /E492/.test(await ck.ev('document.getElementById("msg").textContent')));
    await ck.shot(S + '/ck-ops.png');
    // live view
    await ck.key('v'); await sleep(600);
    check('v → VW mode (site view placed in the centre pane)', await ck.ev('S.center === "view" && !document.getElementById("viewSlot").hidden'));
    await ck.shot(S + '/ck-view-shell.png');
    const site = await attach(/localhost:8786/); await site.shot(S + '/ck-view-site.png'); site.close();
    const rect = await ck.ev('JSON.stringify(document.getElementById("ctrB").getBoundingClientRect())');
    fs.writeFileSync(S + '/ck-view-rect.json', rect);
    await ck.key('v'); await sleep(300);
    // ── viewer panes: IMG / MDL / AUD / FNT in slots, layouts, persistence ──
    await ck.cmd(':o localhost:8786/panes.html');
    check('panes fixture opens', await waitFor(ck, 'S.items.some((x) => x.path.endsWith("panes/box.glb")) && S.items.some((x) => x.path.endsWith("panes/block.ttf"))', 30000), await ck.ev('S.items.map((x) => x.path).join(" ")'));
    await ck.cmd(':pane 1 img'); await ck.cmd(':pane 2 mdl'); await ck.cmd(':pane 3 aud'); await ck.cmd(':pane 4 fnt');
    check(':pane puts viewers in slots 1-4', (await ck.ev('S.slots.join(",")')) === 'img,mdl,aud,fnt,pkt,reg,map' && await ck.ev('!!document.getElementById("pImg").offsetParent && !document.getElementById("pHx").offsetParent'), await ck.ev('S.slots.join(",")'));
    const pick = async (rx) => { await ck.ev('(() => { const i = S.view.findIndex((x) => ' + rx + '.test(x.path)); move(0, i); loadFile(S.view[i].path); return i; })()'); };
    await pick('/sprite\.png$/');
    check('IMG: decoded, size + zoom shown', await waitFor(ck, '/32×24/.test(document.getElementById("imgH").textContent) && /z×/.test(document.getElementById("imgH2").textContent)', 15000), await ck.ev('document.getElementById("imgH").textContent + " " + document.getElementById("imgH2").textContent'));
    await ck.ev('S.focus = "img"; renderFocus()'); const z0 = await ck.ev('IMG.z'); await ck.key('+'); 
    check('IMG: + zooms in (pane key)', (await ck.ev('IMG.z')) > z0);
    await ck.key('0'); check('IMG: 0 fits again', await ck.ev('IMG.fit === true'));
    check('IMG: transparent half shows the checkerboard', await ck.ev('(() => { const c = document.getElementById("img"), x = c.getContext("2d"), d = devicePixelRatio || 1; const px = (IMG.ox + IMG.w * IMG.z * 0.85) * d, py = (IMG.oy + IMG.h * IMG.z * 0.5) * d; const p = x.getImageData(Math.floor(px), Math.floor(py), 1, 1).data; return p[0] < 40 && p[1] < 40; })()'));
    await pick('/box\.glb$/');
    check('MDL: glb parsed → counts (12 tris, 24 verts, 1 mesh, 1 material)', await waitFor(ck, '/▲12 v24 me1 mt1/.test(document.getElementById("mdlH2").textContent)', 20000), await ck.ev('document.getElementById("mdlH2").textContent'));
    await ck.cmd(':mdl wire');
    check('MDL: :mdl wire toggles wireframe', await ck.ev('window.MDL.wireframe === true && /wire/.test(document.getElementById("mdlH2").textContent)'));
    await pick('/tone\.wav$/');
    check('AUD: waveform + duration', await waitFor(ck, '!!AU.buf && /Hz/.test(document.getElementById("audH2").textContent) && !!AU.peaks', 15000), await ck.ev('document.getElementById("audH2").textContent'));
    await ck.cmd(':au'); await sleep(400); 
    // (this test machine has no sound device, so the audio clock may not advance: check the transport state)
    check('AUD: :au plays', await ck.ev('AU.playing === true && !!AU.src && AU.ctx.state === "running" && /▶/.test(document.getElementById("audH").textContent)'), await ck.ev('auPos() + " " + (AU.ctx && AU.ctx.state)'));
    await ck.cmd(':au'); check('AUD: :au again pauses', await ck.ev('AU.playing === false'));
    await ck.cmd(':au 0.2'); { const p = await ck.ev('auPos()'); check('AUD: :au <sec> seeks', Math.abs(p - 0.2) < 0.01, p); }
    await ck.cmd(':au stop');
    await pick('/block\.ttf$/');
    check('FNT: name table read', await waitFor(ck, '/Block Racer/.test(document.getElementById("fntH").textContent) && /Fixture Foundry/.test(document.getElementById("fnt").textContent)', 15000), await ck.ev('document.getElementById("fntH").textContent'));
    check('FNT: font loaded and used for the samples', await waitFor(ck, '!!FNT.fam && !!document.querySelector("#fnt .smp") && document.fonts.check("16px " + FNT.fam)', 10000), await ck.ev('FNT.err || FNT.fam'));
    await ck.shot(S + '/ck-panes.png');
    await ck.cmd(':layout save viewers');
    await ck.cmd(':pane reset');
    check(':pane reset → default slots', (await ck.ev('S.slots.join(",")')) === 'hx,ent,dep,net,pkt,reg,map');
    await ck.cmd(':layout load viewers');
    check(':layout load restores', (await ck.ev('S.slots.join(",")')) === 'img,mdl,aud,fnt,pkt,reg,map');
    await sleep(500);
    // restart the app: slots, layouts and macro registers come back
    ck.close(); proc.kill(); await sleep(1500);
    proc = spawn(APP + '/node_modules/electron/dist/electron', [APP, '--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-audio-output', '--remote-debugging-port=' + PORT], { stdio: 'ignore' });
    const ck2 = await attach(/cockpit\.html/); await sleep(1500);
    check('after restart: layout + slots + "q macro persisted', await waitFor(ck2, 'S.slots.join(",") === "img,mdl,aud,fnt,pkt,reg,map" && !!S.layouts.viewers && S.regs.q[0] === ":sort size"', 10000), await ck2.ev('JSON.stringify({ s: S.slots, l: Object.keys(S.layouts), q: S.regs.q })'));
    await ck2.cmd(':pane reset'); await sleep(300); ck2.close();
  } finally { proc.kill(); srv.close(); }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
