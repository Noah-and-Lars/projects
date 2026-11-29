// Auto-play bot: plays the fixture game (Play button, canvas grid, keys, menus) and captures the lazily loaded files,
// never touches logout / buy, stops early when nothing new turns up, shows progress. AI mode: screenshot → Claude
// (mocked) → click; cost estimated + confirmed first. Never calls the real API.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http'); const { execFileSync } = require('child_process');
const S = process.argv[2], ROOT = S + '/sites/site19', PORT = 8800, SRC = fs.readFileSync(path.resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(PORT);
const check = (n, ok, x = '') => console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
const cdnCache = {};
const cdn = (url) => /@anthropic-ai\/sdk@1\.8\.0\/\+esm/.test(url) ? fs.readFileSync(S + '/sdk-1.8.0-esm.js') : (cdnCache[url] || (cdnCache[url] = execFileSync('curl', ['-sS', '--max-time', '20', url])));
async function open(b, mock) {
  const ctx = await b.newContext(); const p = await ctx.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message));
  p.on('dialog', (d) => { p.lastDialog = d.message(); d.accept(); });
  const reqs = [];
  await ctx.route('https://cdn.jsdelivr.net/**', (route) => route.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' }, body: cdn(route.request().url()) }));
  await ctx.route('https://esm.sh/**', (route) => route.abort());
  await ctx.route('https://api.anthropic.com/**', async (route) => {
    const rq = route.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (rq.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const body = JSON.parse(rq.postData() || '{}'); reqs.push(body);
    const answer = mock ? mock(reqs.length) : { action: 'wait', why: 'mock' };
    route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'msg_' + reqs.length, type: 'message', role: 'assistant', model: body.model, content: [{ type: 'text', text: JSON.stringify(answer) }], stop_reason: 'end_turn', usage: { input_tokens: 1100, output_tokens: 40 } }) });
  });
  await p.goto('http://127.0.0.1:' + PORT + '/');
  await p.evaluate(() => localStorage.setItem('__assetRipper.v2.settings', JSON.stringify({ opts: { keepAlive: false, deep: false } })));
  p.evaluate(SRC);
  await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy, null, { timeout: 30000 });
  await p.waitForTimeout(300);
  return { p, reqs };
}
(async () => {
  const b = await chromium.launch();
  try {
    const { p } = await open(b);
    const sr = (s) => p.locator('#__gr_overlay ' + s);
    const before = await p.evaluate(() => window.__assetRipper.state.items.length);
    await sr('.tab:has-text("3:tools")').click();
    await p.evaluate(() => { const r = document.querySelector('#__gr_overlay').shadowRoot; r.querySelector('input[aria-label="Bot minutes"]').value = '0.3'; r.querySelector('input[aria-label="Bot minutes"]').dispatchEvent(new Event('input')); });
    await sr('button:has-text("start bot")').click();
    const mid = await p.waitForFunction(() => document.querySelector('#__gr_overlay').shadowRoot.textContent.match(/bot \d+s · \+\d+ new · [\d.]+\/min/)?.[0], null, { timeout: 8000, polling: 200 }).then((h) => h.jsonValue(), () => '');
    check('progress shows new files per minute while it plays', /\+\d+ new · [\d.]+\/min/.test(mid), mid.slice(0, 80));
    await p.waitForFunction(() => !window.__assetRipper.state.busy, null, { timeout: 40000 });
    const r = await p.evaluate(() => ({ items: window.__assetRipper.state.items.map((x) => x.path), started: window.started, menu: window.menuOpened, bought: window.bought, url: location.href, clicks: window.clicks.length, keys: window.keys.length, log: document.querySelector('#__gr_overlay').shadowRoot.querySelector('.log').innerText.split('\n').slice(-3).join(' / ') }));
    const lv = r.items.filter((x) => /level-\d+\.json$/.test(x)).length, sfx = r.items.filter((x) => /sfx-.*\.ogg$/.test(x)).length;
    check('pressed Play', r.started === true);
    check('canvas grid clicks loaded several levels', lv >= 3, lv + ' level files');
    check('random walk keys loaded several sounds', sfx >= 2, sfx + ' sound files · ' + r.keys + ' keys');
    check('opened the menu (menu-only image captured)', r.menu === true && r.items.includes('assets/menu-bg.png'));
    check('never pressed Log out / Buy, stayed on the page', !r.bought && !/logout/.test(r.url), r.url);
    check('summary logged', /Bot finished/.test(r.log), r.log.slice(-120));
    // early stop when nothing new turns up
    const { p: p2 } = await open(b);
    const t0 = Date.now();
    const out = await p2.evaluate(() => window.__assetRipper.api.run('auto_play', { minutes: 2, idle_stop_minutes: 0.05 }));
    check('stops early when nothing new turns up', Date.now() - t0 < 30000 && /nothing new/.test(out), Math.round((Date.now() - t0) / 1000) + 's · ' + String(out).slice(0, 90));
    // AI mode, mocked: Claude picks a canvas cell → that level loads
    const { p: p3, reqs } = await open(b, (n) => (n === 1 ? { action: 'click', x: 0.875, y: 0.833, why: 'try the bottom-right cell' } : { action: 'key', key: 'ArrowUp', why: 'move' }));
    await p3.evaluate(() => { window.started = true; const r = document.querySelector('#__gr_overlay').shadowRoot; r.querySelector('input[type=password]').value = 'sk-ant-test'; r.querySelector('input[type=password]').dispatchEvent(new Event('input', { bubbles: true })); });
    const sr3 = (s) => p3.locator('#__gr_overlay ' + s);
    await sr3('.tab:has-text("3:tools")').click();
    await p3.evaluate(() => { const r = document.querySelector('#__gr_overlay').shadowRoot; r.querySelector('input[aria-label="Bot minutes"]').value = '0.1'; r.querySelector('input[aria-label="AI picks the moves"]').checked = true; });
    await sr3('button:has-text("start bot")').click();
    await p3.waitForTimeout(1000);
    await p3.waitForFunction(() => !window.__assetRipper.state.busy, null, { timeout: 40000 });
    check('AI mode: cost estimate shown and confirmed first', /≈ \$/.test(p3.lastDialog || ''), p3.lastDialog);
    const ai = await p3.evaluate(() => ({ items: window.__assetRipper.state.items.map((x) => x.path), keys: window.keys, spent: document.querySelector('#__gr_overlay').shadowRoot.textContent.match(/this session ≈ \$[\d.]+/)?.[0] }));
    check('AI mode: screenshot sent as an image', reqs.length >= 1 && reqs[0].messages[0].content.some((c) => c.type === 'image' && c.source.media_type === 'image/jpeg' && c.source.data.length > 100), reqs.length + ' request(s)');
    check('AI mode: Claude\'s click is performed (bottom-right cell → level-11)', ai.items.includes('assets/level-11.json'), ai.items.filter((x) => /level/.test(x)).join(' '));
    check('AI mode: Claude\'s key is pressed + cost counted', ai.keys.includes('ArrowUp') && /\$0\.\d+/.test(ai.spent || ''), ai.spent);
  } finally { await b.close(); srv.close(); }
})();
