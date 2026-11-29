// AI features against a MOCKED api.anthropic.com — no real requests, no spend.
const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
const http = require('http'); const path = require('path');
const S = process.argv[2];
const SRC = fs.readFileSync(require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const SITE = S + '/sites/site8';
const srv = http.createServer((q, r) => {
  let f = path.join(SITE, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const ext = path.extname(f); r.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' }[ext] || 'application/octet-stream' });
  r.end(fs.readFileSync(f));
}).listen(8779);
const cdnCache = {};
const cdn = (url) => {
  if (/@anthropic-ai\/sdk@1\.8\.0\/\+esm/.test(url)) return fs.readFileSync(S + '/sdk-1.8.0-esm.js');
  return cdnCache[url] || (cdnCache[url] = execFileSync('curl', ['-sS', '--max-time', '20', url]));
};
const reqs = []; const MT = require('./mock_thinking.js'); const tstats = { checked: 0, bad: 0 };
const sse = (events) => events.map(([t, d]) => 'event: ' + t + '\ndata: ' + JSON.stringify({ type: t, ...d }) + '\n\n').join('');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await ctx.route('https://cdn.jsdelivr.net/**', (route) => route.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' }, body: cdn(route.request().url()) }));
  await ctx.route('https://esm.sh/**', (route) => route.abort());
  await ctx.route('https://api.anthropic.com/**', async (route) => {
    const rq = route.request(); const u = new URL(rq.url());
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (rq.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const body = rq.postData() ? JSON.parse(rq.postData()) : null;
    reqs.push({ method: rq.method(), path: u.pathname + u.search, headers: rq.headers(), body });
    const h = rq.headers();
    if (h['x-api-key'] === 'sk-ant-bad' || h['authorization'] === 'Bearer sk-ant-bad') return route.fulfill({ status: 401, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }) });
    if (u.pathname.startsWith('/v1/models/')) return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ type: 'model', id: u.pathname.split('/').pop(), display_name: 'Claude Haiku 5.5', created_at: '2026-01-01T00:00:00Z' }) });
    const usage = { input_tokens: 1200, output_tokens: 80, cache_read_input_tokens: 0, cache_creation_input_tokens: 3000 };
    const model = body.model;
    if (body.stream) {
      const bad = MT.check(body, tstats);
      if (bad) return route.fulfill({ status: 400, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: bad } }) });
      const text = 'This is a test game (mock answer).';
      return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: sse([
        ['message_start', { message: { id: 'msg_1', type: 'message', role: 'assistant', model, content: [], stop_reason: null, usage: { ...usage, output_tokens: 1 } } }],
        ['content_block_start', { index: 0, content_block: { type: 'thinking', thinking: '', signature: '' } }],
        ['content_block_delta', { index: 0, delta: { type: 'thinking_delta', thinking: 'mock reasoning' } }],
        ['content_block_delta', { index: 0, delta: { type: 'signature_delta', signature: MT.newSig(body) } }],
        ['content_block_stop', { index: 0 }],
        ['content_block_start', { index: 1, content_block: { type: 'text', text: '' } }],
        ['content_block_delta', { index: 1, delta: { type: 'text_delta', text: text.slice(0, 10) } }],
        ['content_block_delta', { index: 1, delta: { type: 'text_delta', text: text.slice(10) } }],
        ['content_block_stop', { index: 1 }],
        ['message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 80 } }],
        ['message_stop', {}],
      ]) });
    }
    const list = JSON.stringify(body.messages[0].content);
    const paths = [...list.matchAll(/(?:\\n|:\\n)([^|\\]+?) \| /g)].map((m) => m[1]);
    let out;
    if (/"tags"/.test(JSON.stringify(body.output_config))) out = { tags: paths.map((pp) => ({ path: pp, tag: /png/.test(pp) ? 'character' : 'other' })) };
    else out = { matches: [{ path: paths[0], why: 'first file' }, { path: 'not/a/real/file.png', why: 'made up' }] };
    return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ id: 'msg_2', type: 'message', role: 'assistant', model, content: [{ type: 'text', text: JSON.stringify(out) }], stop_reason: 'end_turn', usage }) });
  });
  await p.goto('http://localhost:8779/index.html'); await p.waitForTimeout(300);
  await p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } })));
  p.evaluate(SRC); await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length > 3, null, { timeout: 60000 });
  const O = '#__gr_overlay';
  const lastLog = async () => (await p.locator(O + ' .log .ln').allInnerTexts()).slice(-1)[0];
  const idle = () => p.waitForFunction(() => !window.__assetRipper.state.busy, null, { timeout: 30000 });
  const check = (name, ok, extra = '') => console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? ' — ' + extra : ''));

  // no key → friendly error
  await p.locator(O + ' .tab:has-text("5:ai")').click();
  await p.locator(O + ' .aiq:has-text("what is this game?")').click();
  await p.waitForFunction(() => document.querySelector('#__gr_overlay').shadowRoot ? true : true); await p.waitForTimeout(400);
  check('no key message', /add your Anthropic API key/.test(await p.locator(O + ' .aimsg.err').last().innerText()) && (await p.locator(O + ' .aimsg.user').last().innerText()).includes('what is this game?'));

  // bad key → auth error text
  await p.locator(O + ' .tab:has-text("3:tools")').click();
  await p.locator(O + ' input[type=password]').fill('sk-ant-bad');
  await p.locator(O + ' button:has-text("test key")').click(); await idle();
  check('bad key → rejected message', /key was rejected/.test(await lastLog()), await lastLog());

  // good key, test key
  await p.locator(O + ' input[type=password]').fill('sk-ant-test');
  await p.locator(O + ' button:has-text("test key")').click(); await idle();
  check('test key ok', /API key works/.test(await lastLog()), await lastLog());
  check('key not saved by default', await p.evaluate(() => localStorage.getItem('__assetRipper.v2.aiKey')) === null);

  // chat (streaming)
  await p.locator(O + ' .tab:has-text("5:ai")').click();
  await p.locator(O + ' textarea.aiin').fill('what engine?');
  await p.locator(O + ' textarea.aiin').press('Enter');
  await p.waitForFunction(() => /mock answer/.test(document.querySelector('#__gr_overlay').shadowRoot.querySelector('.ailog').textContent), null, { timeout: 15000 });
  const chatReq = reqs.filter((r) => r.body && r.body.stream).pop();
  check('chat streamed into panel', true);
  check('key sent in auth header', chatReq.headers['x-api-key'] === 'sk-ant-test' || chatReq.headers['authorization'] === 'Bearer sk-ant-test');
  check('browser-access header', chatReq.headers['anthropic-dangerous-direct-browser-access'] === 'true');
  check('model haiku default', chatReq.body.model === 'claude-haiku-5-5');
  check('top-level cache_control', chatReq.body.cache_control && chatReq.body.cache_control.type === 'ephemeral');
  check('no temperature; thinking stays adaptive', !('temperature' in chatReq.body) && chatReq.body.thinking.type === 'adaptive');
  check('snapshot in first message, system fixed', /Scan snapshot[\s\S]*Files found/.test(chatReq.body.messages[0].content[0].text) && chatReq.body.system.length === 1);
  check('block_binding drop_block + beta header', chatReq.body.thinking && chatReq.body.thinking.block_binding.prefix_mismatch_behavior === 'drop_block' && /thinking-binding-controls-2026-08-01/.test(chatReq.headers['anthropic-beta'] || ''));
  check('no fallbacks for haiku', !('fallbacks' in chatReq.body));
  console.log('  cost line:', await p.locator(O + ' .aicost').innerText());
  // follow-up carries history
  await p.locator(O + ' textarea.aiin').fill('and the levels?'); await p.locator(O + ' textarea.aiin').press('Enter');
  await p.waitForFunction(() => document.querySelector('#__gr_overlay').shadowRoot.querySelectorAll('.aimsg').length >= 4 && !/^…$/.test([...document.querySelector('#__gr_overlay').shadowRoot.querySelectorAll('.aimsg span:nth-child(2)')].pop().textContent), null, { timeout: 15000 }).catch(() => {});
  const chat2 = reqs.filter((r) => r.body && r.body.stream).pop();
  check('history sent on follow-up', chat2.body.messages.length === 3 && chat2.body.messages[1].role === 'assistant', 'messages=' + chat2.body.messages.length);

  // opus: beta header + fallbacks
  await p.locator(O + ' .tab:has-text("3:tools")').click();
  await p.locator(O + ' select').filter({ has: p.locator('option[value="claude-opus-5-5"]') }).selectOption('claude-opus-5-5');
  await p.locator(O + ' .tab:has-text("5:ai")').click();
  await p.locator(O + ' textarea.aiin').fill('opus q'); await p.locator(O + ' textarea.aiin').press('Enter');
  await p.waitForFunction((n) => document.querySelector('#__gr_overlay').shadowRoot.querySelectorAll('.aimsg').length >= n && !/^…$/.test([...document.querySelector('#__gr_overlay').shadowRoot.querySelectorAll('.aimsg span:nth-child(2)')].pop().textContent), 6, { timeout: 15000 }); await p.waitForTimeout(500);
  const op = reqs.filter((r) => r.body && r.body.stream).pop();
  check('opus model', op.body.model === 'claude-opus-5-5');
  check('opus fallbacks + beta header', op.body.fallbacks === 'default' && /server-side-fallback-2026-07-01/.test(op.headers['anthropic-beta'] || ''), op.headers['anthropic-beta']);
  check('no betas key leaked into body', !('betas' in op.body));
  await p.locator(O + ' .tab:has-text("3:tools")').click();
  await p.locator(O + ' select').filter({ has: p.locator('option[value="claude-opus-5-5"]') }).selectOption('claude-haiku-5-5');

  // ai find
  await p.locator(O + ' .tab:has-text("1:assets")').click();
  await p.locator(O + ' input[placeholder^="filter"]').fill('main character sprite');
  await p.locator(O + ' button:has-text("ai find")').click(); await idle();
  console.log('find log:', await lastLog()); const fr = reqs.filter((r) => r.body && r.body.output_config && /matches/.test(JSON.stringify(r.body.output_config))).pop();
  check('find uses json_schema output', fr && fr.body.output_config.format.type === 'json_schema');
  const st = await p.evaluate(() => ({ n: window.__assetRipper.state.aiMatches.size, tf: window.__assetRipper.state.typeFilter }));
  check('find keeps only real paths', st.n === 1 && st.tf === '__ai', JSON.stringify(st) + ' · ' + await lastLog());
  check('ai chip shown', (await p.locator(O + ' .chip:has-text("ai:")').count()) === 1);
  await p.locator(O + ' input[placeholder^="filter"]').fill('');

  // tag all
  await p.locator(O + ' .chip').first().click();
  await p.locator(O + ' .tab:has-text("5:ai")').click();
  await p.locator(O + ' .aiq:has-text("tag all files")').click(); await idle();
  const tagged = await p.evaluate(() => window.__assetRipper.state.items.filter((x) => x.aiTag).length);
  const total = await p.evaluate(() => window.__assetRipper.state.items.length);
  check('tag all', tagged === total, tagged + '/' + total + ' · ' + await lastLog());
  await p.locator(O + ' .tab:has-text("1:assets")').click();
  check('tags shown in list', (await p.locator(O + ' .atag').count()) > 0);
  await p.locator(O + ' input[placeholder^="filter"]').fill('character');
  await p.waitForTimeout(400);
  const vis = await p.locator(O + ' .item').count();
  check('filter by tag', vis > 0 && vis < total, vis + ' visible');

  // remember key
  await p.locator(O + ' .tab:has-text("3:tools")').click();
  await p.locator(O + ' input[aria-label="Remember key"]').click();
  check('remember stores key', await p.evaluate(() => localStorage.getItem('__assetRipper.v2.aiKey')) === '"sk-ant-test"', await p.evaluate(() => localStorage.getItem('__assetRipper.v2.aiKey')));
  await p.locator(O + ' input[aria-label="Remember key"]').click();
  check('unremember deletes key', await p.evaluate(() => localStorage.getItem('__assetRipper.v2.aiKey')) === null);
  check('key not in saved session', !(await p.evaluate(() => JSON.stringify(Object.assign({}, sessionStorage)))).includes('sk-ant-test'));
  check('key not in activity log', !(await p.locator(O + ' .log').innerText()).includes('sk-ant'));
  check('every replayed thinking block still matches its conversation', tstats.bad === 0 && tstats.checked >= 2, JSON.stringify(tstats));
  console.log('requests to mocked API:', reqs.length);
  await p.locator(O + ' .tab:has-text("5:ai")').click(); await p.waitForTimeout(300); await p.locator(O + ' .panel').screenshot({ path: S + '/ai.png' });
  await b.close(); srv.close();
})().catch((e) => { console.error(e); process.exit(1); });
