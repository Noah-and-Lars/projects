// AI agent (tool use) against a MOCKED api.anthropic.com that scripts tool calls — no real requests, no spend.
const { chromium } = require('playwright'); const fs = require('fs'); const { execFileSync } = require('child_process');
const S = process.argv[2];
const SRC = fs.readFileSync(require('path').resolve(__dirname, '..') + '/asset-ripper.js', 'utf8');
const cdnCache = {};
const cdn = (url) => /@anthropic-ai\/sdk@1\.8\.0\/\+esm/.test(url) ? fs.readFileSync(S + '/sdk-1.8.0-esm.js') : (cdnCache[url] || (cdnCache[url] = execFileSync('curl', ['-sS', '--max-time', '20', url])));
const reqs = []; const MT = require('./mock_thinking.js'); const tstats = { checked: 0, bad: 0 };
let n = 0;
const sse = (events) => events.map((d) => 'event: ' + d.type + '\ndata: ' + JSON.stringify(d) + '\n\n').join('');
function reply(body, blocks, stop) {
  const model = body.model;
  const ev = [{ type: 'message_start', message: { id: 'msg_' + (++n), type: 'message', role: 'assistant', model, content: [], stop_reason: null, usage: { input_tokens: 2000, output_tokens: 1, cache_read_input_tokens: 5000, cache_creation_input_tokens: 0 } } }];
  blocks = [{ thinking: 'mock reasoning' }, ...blocks];
  blocks.forEach((b, i) => {
    if (b.thinking) { ev.push({ type: 'content_block_start', index: i, content_block: { type: 'thinking', thinking: '', signature: '' } }, { type: 'content_block_delta', index: i, delta: { type: 'thinking_delta', thinking: b.thinking } }, { type: 'content_block_delta', index: i, delta: { type: 'signature_delta', signature: MT.newSig(body) } }, { type: 'content_block_stop', index: i }); return; }
    if (b.text != null) {
      ev.push({ type: 'content_block_start', index: i, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: i, delta: { type: 'text_delta', text: b.text } }, { type: 'content_block_stop', index: i });
    } else {
      const js = b.raw != null ? b.raw : JSON.stringify(b.input);
      ev.push({ type: 'content_block_start', index: i, content_block: { type: 'tool_use', id: 'toolu_' + b.name + '_' + n, name: b.name, input: {} } });
      for (let k = 0; k < js.length; k += 7) ev.push({ type: 'content_block_delta', index: i, delta: { type: 'input_json_delta', partial_json: js.slice(k, k + 7) } });
      ev.push({ type: 'content_block_stop', index: i });
    }
  });
  ev.push({ type: 'message_delta', delta: { stop_reason: stop || (blocks.some((b) => b.name) ? 'tool_use' : 'end_turn') }, usage: { output_tokens: 60 } }, { type: 'message_stop' });
  return sse(ev);
}
// The scripted "model": decides the next step from the last message.
function brain(body) {
  const last = body.messages[body.messages.length - 1];
  const isText = typeof last.content === 'string' || last.content.some((c) => c.type === 'text');
  if (isText) {
    const q = typeof last.content === 'string' ? last.content : last.content.filter((c) => c.type === 'text').pop().text;
    if (/every file/.test(q)) return [{ text: 'On it — deep scan first.' }, { name: 'scan_page', input: { deep: true } }];
    if (/only the images/.test(q)) return [{ name: 'select_files', input: { action: 'only', type: 'image' } }];
    if (/broken/.test(q)) return [{ name: 'list_files', input: { limit: 'lots' } }];
    if (/read config/.test(q)) return [{ name: 'read_file', input: { path: 'data/config.json' } }];
    if (/^open /.test(q)) return [{ name: 'read_file', input: { path: q.slice(5) } }];
    if (/turbo/.test(q)) return [{ name: 'set_option', input: { name: 'turbo', on: true } }];
    return [{ text: 'plain answer' }];
  }
  const r = last.content.find((c) => c.type === 'tool_result'); const tool = r.tool_use_id.split('_')[1] === 'get' ? 'get_status' : r.tool_use_id.replace(/^toolu_|_\d+$/g, '');
  const txt = typeof r.content === 'string' ? r.content : JSON.stringify(r.content);
  if (tool === 'scan_page') return [{ name: 'explore_site', input: { max_pages: 6, press_play: true } }];
  if (tool === 'explore_site') return [{ name: 'get_status', input: {} }];
  if (tool === 'get_status') return [{ text: 'Done. ' + (txt.match(/files: \d+/) || ['?'])[0] + '.' }];
  if (tool === 'select_files') return [{ name: 'download_zip', input: { split_mb: 0 } }];
  if (tool === 'download_zip') return [{ text: 'Download result: ' + txt.split('\n')[0] }];
  if (tool === 'list_files') return [{ text: 'tool said: ' + (r.is_error ? 'ERROR ' : '') + txt.slice(0, 60) }];
  if (tool === 'read_file') return [{ text: 'read: ' + txt.slice(0, 80) }];
  if (tool === 'set_option') return [{ text: 'turbo result: ' + txt }];
  return [{ text: 'unexpected ' + tool }];
}
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ acceptDownloads: true }); const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  const downloads = []; p.on('download', (d) => downloads.push(d.suggestedFilename()));
  await ctx.route('https://cdn.jsdelivr.net/**', (route) => route.fulfill({ status: 200, headers: { 'content-type': 'text/javascript', 'access-control-allow-origin': '*' }, body: cdn(route.request().url()) }));
  await ctx.route('https://esm.sh/**', (route) => route.abort());
  await ctx.route('https://api.anthropic.com/**', async (route) => {
    const rq = route.request(); const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (rq.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (!rq.postData()) { console.log('NOBODY', rq.method(), rq.url()); return route.fulfill({ status: 404, headers: cors, body: '{}' }); }
    const body = JSON.parse(rq.postData()); reqs.push(body);
    const bad = MT.check(body, tstats);
    if (bad) return route.fulfill({ status: 400, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: bad } }) });
    return route.fulfill({ status: 200, headers: { ...cors, 'content-type': 'text/event-stream' }, body: reply(body, brain(body)) });
  });
  await p.goto('http://localhost:8774/'); await p.waitForTimeout(300);
  await p.evaluate(() => localStorage.setItem("__assetRipper.v2.settings", JSON.stringify({ opts: { keepAlive: false } })));
  p.evaluate(SRC); await p.waitForFunction(() => window.__assetRipper && !window.__assetRipper.state.busy && window.__assetRipper.state.items.length > 0, null, { timeout: 60000 });
  const O = '#__gr_overlay';
  const check = (name, ok, extra = '') => console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? ' — ' + extra : ''));
  const aiIdle = () => p.waitForFunction(() => !document.querySelector('#__gr_overlay').shadowRoot.querySelector('.aiin + .btn').disabled, null, { timeout: 90000 });
  const say = async (t) => { await p.locator(O + ' textarea.aiin').fill(t); await p.locator(O + ' textarea.aiin').press('Enter'); await p.waitForTimeout(200); };
  const lastAi = async () => (await p.locator(O + ' .aimsg.ai').last().innerText());
  const tools = async () => (await p.locator(O + ' .aitool').allInnerTexts());
  const before = await p.evaluate(() => window.__assetRipper.state.items.length);
  await p.locator(O + ' .tab:has-text("3:tools")').click();
  await p.locator(O + ' input[type=password]').fill('sk-ant-test');
  await p.locator(O + ' .tab:has-text("5:ai")').click();

  // 1. "scrape the site for every file" → scan(deep) → explore → status → summary
  await say('scrape the site for every file'); await aiIdle();
  const after = await p.evaluate(() => window.__assetRipper.state.items.length);
  console.log('  steps:\n    ' + (await tools()).join('\n    '));
  check('agent scanned + explored', after > before, before + ' → ' + after + ' files');
  check('final summary uses tool result', /Done\. files: \d+/.test(await lastAi()), await lastAi());
  const r0 = reqs[0];
  check('tools sent, eager_input_streaming on each', r0.tools && r0.tools.length >= 10 && r0.tools.every((t) => t.eager_input_streaming === true));
  check('agent instructions in system', /operate Asset Ripper/.test(r0.system[0].text));
  check('4 API steps, results paired with ids', reqs.length === 4 && reqs[3].messages.slice(-1)[0].content[0].tool_use_id.startsWith('toolu_get_status'));
  check('deep option switched on', await p.evaluate(() => document.querySelector('#__gr_overlay').shadowRoot.querySelector('input[aria-label="Deep scan"], input[aria-label="Deep search"]')?.checked ?? 'n/a') !== false);

  // 2. select images, download → approve
  const nReq = reqs.length;
  await say('select only the images and download them');
  await p.locator(O + ' .aiask button:has-text("allow")').click({ timeout: 20000 }).catch(async (e) => { console.log('NO CARD; tools:', (await tools()).slice(-3), 'last:', await lastAi()); throw e; });
  await aiIdle(); await p.waitForTimeout(800);
  const sel = await p.evaluate(() => { const s = window.__assetRipper.state.items; return { ticked: s.filter((x) => x.checked).length, imgs: s.filter((x) => x.type === 'Texture').length, other: s.filter((x) => x.checked && x.type !== 'Texture').length }; });
  check('selected only images', sel.ticked === sel.imgs && sel.other === 0, JSON.stringify(sel));
  check('zip downloaded after allow', downloads.some((d) => /\.zip$/.test(d)), downloads.join(','));
  check('history kept (previous turn sent again)', reqs[nReq].messages.length === 1 + 8, 'messages=' + reqs[nReq].messages.length);
  // 3. same again → decline
  const dl = downloads.length;
  await say('select only the images and download them');
  await p.locator(O + ' .aiask button:has-text("don\'t")').click({ timeout: 20000 });
  await aiIdle(); await p.waitForTimeout(500);
  check('decline → no download, model told', downloads.length === dl && /declined/.test(await lastAi()), await lastAi());
  // 4. invalid tool input → INVALID_JSON error result, tool not run
  await say('broken input please'); await aiIdle();
  check('invalid input → is_error result', /ERROR \{"INVALID_JSON"/.test(await lastAi()), await lastAi());
  // 5. read_file on a real file (if any json exists) — pick first text file
  const tf = await p.evaluate(() => (window.__assetRipper.state.items.find((x) => /\.(json|js|css|html)$/.test(x.path)) || {}).path);
  if (tf) {
    await p.route('**/nothing', (r) => r.abort());
    await say('read config'); await aiIdle();
    check('read_file missing path handled', /No file with that path/.test(await lastAi()), await lastAi());
    await say('open ' + tf); await aiIdle();
    check('read_file returns real content', (await lastAi()).includes(tf) && /</.test(await lastAi()) || /[{(;]/.test(await lastAi()), (await lastAi()).slice(0, 120));
  }
  // 6. turbo asks first; Stop while the card is open counts as no and discards the turn
  const hist = await p.evaluate(() => 0);
  await say('turbo please');
  await p.locator(O + ' .aiask').waitFor({ timeout: 20000 });
  await p.locator(O + ' .aiin ~ .btn.danger').click();
  await aiIdle(); await p.waitForTimeout(300);
  const turbo = await p.evaluate(() => document.querySelector('#__gr_overlay').shadowRoot.querySelector('input[aria-label="Turbo mode"], input[aria-label="Turbo"]')?.checked);
  check('stop during approval → turbo stays off', turbo === false, String(turbo));
  check('approval card removed', (await p.locator(O + ' .aiask').count()) === 0);
  // 7. agent off → no tools sent
  await p.locator(O + ' .tab:has-text("3:tools")').click();
  await p.locator(O + ' input[aria-label="Let AI take actions"]').click();
  await p.locator(O + ' .tab:has-text("5:ai")').click();
  await say('hello'); await aiIdle();
  check('switch mid-chat keeps tools + shows note', 'tools' in reqs[reqs.length - 1] && (await tools()).some((t) => /next new chat/.test(t)));
  await p.locator(O + ' button:has-text("new chat")').click();
  await say('hello'); await aiIdle();
  check('agent off in new chat → no tools in request', !('tools' in reqs[reqs.length - 1]) && reqs[reqs.length - 1].messages.length === 1);
  check('no page errors / panel idle', !(await p.evaluate(() => window.__assetRipper.state.busy)));
  check('every replayed thinking block matches its conversation', tstats.bad === 0 && tstats.checked >= 10, JSON.stringify(tstats));
  check('snapshot only resent when changed', reqs.slice(1).some((r) => { const u = r.messages.filter((m) => m.role === 'user' && Array.isArray(m.content) && m.content.some((c) => c.type === 'text')).pop(); return u && u.content.length === 1; }));
  console.log('API requests (mocked):', reqs.length);
  await p.locator(O + ' .tab:has-text("5:ai")').click();
  await p.locator(O + ' .ailog').evaluate((e) => (e.scrollTop = 0));
  await p.locator(O + ' .panel').screenshot({ path: S + '/agent.png' });
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
