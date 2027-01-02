/* zap.js (2027-01-02): Zap (zap.html), disappearing photos and videos for The Arcade. Opened from Social.
   Five tabs in the hash: #map, #chat, #cam (opens first), #stories, #spot; swipe sideways to move between them.
   - Camera: tap the ring for a photo, hold it for a video (up to 30 s; slide up to zoom). Lenses are in zap-fx.js.
   - Editor: text, drawing, stickers, how long it shows; then Save (Memories), Story, or Send to friends.
   - The server (/zap/*, src/zap.js in the private Worker repo) decides who can open what and wipes it afterwards; this page
     only shows it. Chats are the accounts' normal private messages (/acct/dm, the same ones as Players and Social).
   - Spotlight and Discover show the videos and posts on Social. The map shows which game friends are playing, never where
     anyone is.
   Text from other players is only ever shown with textContent. Memories stay in this browser (IndexedDB 'arcade-zap'). */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), A = window.ArcadeAccount, FX = window.ArcadeFx;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const lc = s => String(s || '').toLowerCase(), me = () => A.kind() === 'online' ? A.name() : '';
  const ls = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'now' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : s < 604800 ? Math.floor(s / 86400) + 'd' : Math.floor(s / 604800) + 'w'; };
  const hue = id => { let h = 0; for (const c of lc(id)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const avatar = n => { const s = el('span', 'av', (String(n).match(/[a-z0-9]/i) || ['?'])[0].toUpperCase()); s.setAttribute('aria-hidden', 'true'); s.style.setProperty('--h', hue(n)); if (window.ArcadeAvatars) ArcadeAvatars.fill(s, n); return s; };
  const game = id => (window.GAMES || []).find(g => g.id === id);
  const svg = d => '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const IC = {
    map: '<path class="f" d="M12 21.500s7-6.300 7-11.700A7 7 0 0 0 5 9.800c0 5.400 7 11.700 7 11.700z"/><circle cx="12" cy="9.700" r="2.300" fill="#000"/>', chat: '<path class="f" d="M20.500 11.500a8.500 8.500 0 0 1-12.600 7.400L3.500 20l1.100-4.200A8.500 8.500 0 1 1 20.500 11.500z"/>',
    cam: '<path class="f" d="M3 8.500A2.500 2.500 0 0 1 5.500 6h1.800l1.400-2h6.600l1.400 2h1.800A2.500 2.500 0 0 1 21 8.500v9a2.500 2.500 0 0 1-2.500 2.500h-13A2.500 2.500 0 0 1 3 17.500z"/><circle cx="12" cy="13" r="3.600" fill="#000"/>',
    people: '<path class="f" d="M2.500 20a6.500 6.500 0 0 1 13 0z"/><circle class="f" cx="9" cy="8" r="3.500"/><path d="M16 4.500a3.500 3.500 0 0 1 0 7M18 14.200a6.500 6.500 0 0 1 3.500 5.800"/>', play: '<path class="f" d="M7 4.500v15l12.500-7.500z"/>',
    flip: '<path d="M4 9a8.500 8.500 0 0 1 15-2M20 15a8.500 8.500 0 0 1-15 2"/><path d="M19.500 2.500V7H15M4.500 21.500V17H9"/>', bolt: '<path d="M13 2.500 5 13.500h6l-1 8 8-11h-6z"/>', clock: '<circle cx="12" cy="13" r="7.500"/><path d="M12 9v4.500l2.500 1.500M9.500 2.500h5"/>', grid: '<path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.500-3.500"/>', add: '<circle cx="9.500" cy="8" r="3.500"/><path d="M3 20a6.500 6.500 0 0 1 13 0M19 7.500v6M16 10.500h6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', back: '<path d="M15 5l-7 7 7 7"/>', none: '<circle cx="12" cy="12" r="8.500"/><path d="M6 18 18 6"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M7.500 13.500a4.800 4.800 0 0 0 9 0M9 9h.01M15 9h.01"/>', cards: '<rect x="7" y="3" width="13" height="16" rx="3"/><path d="M4 7v11a3 3 0 0 0 3 3h9"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>', stick: '<path d="M20 12.500V7a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h5.500zM12.500 20c0-5 2.500-7.500 7.500-7.500"/>',
    undo: '<path d="M8 5 4 9l4 4"/><path d="M4 9h10a5.500 5.500 0 0 1 0 11h-3"/>', save: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M4.500 20h15"/>', send: '<path class="f" d="M5 4l16 8-16 8 3-8z"/>', video: '<rect x="2.500" y="6" width="13" height="12" rx="2.500"/><path d="m15.500 10.500 6-3.500v10l-6-3.500"/>', bin: '<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13"/>',
    flag: '<path d="M5 21V4h13l-2.500 4.500L18 13H5"/>', sound: '<path d="M11 5 6 9H3v6h3l5 4zM15.500 8.500a5 5 0 0 1 0 7"/>', mute: '<path d="M11 5 6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6"/>', photo: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.500" cy="8.500" r="1.800"/><path d="m21 15-5-5L5 21"/>', eye: '<path d="M2 12s3.600-7 10-7 10 7 10 7-3.600 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', heart: '<path d="M12 20.500s-7.500-4.600-9.300-9.200C1.500 8 3.500 4.500 7 4.500c2 0 3.400 1.100 5 3 1.600-1.900 3-3 5-3 3.500 0 5.500 3.500 4.300 6.800-1.800 4.600-9.300 9.200-9.300 9.200z"/>', shield: '<path d="M12 3 4 6v6c0 4.500 3.400 8.300 8 9 4.600-.7 8-4.500 8-9V6z"/>'
  };
  const LOGO = '<svg class="zlogo" viewBox="0 0 96 96" aria-hidden="true"><rect x="4" y="4" width="88" height="88" rx="26" fill="#ff5a2c"/><path d="M54 14 24 54h20l-6 28 34-42H51z" fill="#160500"/></svg>';
  const rb = (ic, label, fn, cls) => { const b = el('button', 'rb ' + (cls || '')); b.type = 'button'; b.innerHTML = svg(ic); b.setAttribute('aria-label', label); b.title = label; if (fn) b.onclick = fn; return b; };
  const btn = (text, fn, cls) => { const b = el('button', 'btn ' + (cls || ''), text); b.type = 'button'; if (fn) b.onclick = e => { e.stopPropagation(); fn(e); }; return b; };
  const none = (title, text, b, fn) => { const d = el('div', 'none'); d.append(el('b', '', title), text || ''); if (b) d.append(el('br'), btn(b, fn)); return d; };
  let snackT = 0; function snack(t) { $('snack').textContent = t; $('snack').classList.add('on'); clearTimeout(snackT); snackT = setTimeout(() => $('snack').classList.remove('on'), 2600); }
  const needAccount = () => A.welcome('signup');

  /* ---------- the server ---------- */
  const auth = () => ({ authorization: 'Bearer ' + A.token() });
  async function zget(p) { try { const r = await fetch(A.server + '/zap/' + p, { headers: auth(), cache: 'no-store' }), j = await r.json().catch(() => ({})); j.status = r.status; return j; } catch (e) { return { status: 0 }; } }
  async function zpost(p, b) { try { const r = await fetch(A.server + '/zap/' + p, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, auth()), body: JSON.stringify(b) }), j = await r.json().catch(() => ({})); j.status = r.status; return j; } catch (e) { return { status: 0 }; } }
  async function clips(p) { try { const r = await fetch(A.server + '/clips/' + p, { cache: 'no-store' }); return r.ok ? await r.json() : null; } catch (e) { return null; } }
  const WHY = { slow: 'Slow down a little and try again.', too_many_today: 'That’s all you can send today. Try again tomorrow.', full: 'Zap is full right now. Try again in a while.', not_friends: 'You can only send to friends.', too_big: 'That video is too big. Try a shorter one.', bad_type: 'That file can’t be sent.', auth: 'You’re signed out. Sign in and try again.' };
  const why = r => WHY[r.error] || (r.status === 0 ? 'Couldn’t reach the server.' : 'That didn’t work. Try again.');

  window.ArcadeZapOpen = true; // account.js: no pop-ups about zaps while this page is open
  let Z = { c: {}, st: {}, my: [], score: 0 }, soc = null, online = {}, standby = {}, loaded = false;
  const seen = new Set(ls.get('arcade-zap-seen', [])), markSeen = id => { seen.add(id); ls.set('arcade-zap-seen', [...seen].slice(-300)); };
  const friends = () => soc ? Object.entries(soc.f).filter(([k, f]) => f.st === 'f' && !soc.b[k]).map(([, f]) => f.n) : [];
  const isFriend = k => !!(soc && soc.f[k] && soc.f[k].st === 'f');
  async function load() {
    if (!me()) { loaded = true; soc = null; Z = { c: {}, st: {}, my: [], score: 0 }; paint(); return; }
    const [z, s] = await Promise.all([zget('list'), A.api('social', { auth: true })]);
    if (z.status === 200) Z = z; else Z.off = s.status === 200 && (z.status === 0 || z.status === 404) ? 1 : 0; // the site is up but the server has no /zap yet
    if (s.status === 200) soc = { f: s.f || {}, c: s.c || {}, b: s.b || {} };
    loaded = true; paint();
  }
  A.onLive(m => {
    if (m.t === 'zap') { Z.c[m.k] = m.c; paint(); }
    else if (m.t === 'zapseen') { Z.c[m.k] = m.c; paint(); }
    else if (m.t === 'zapstory' || m.t === 'social' || m.t === 'friend' || m.t === 'renamed') load();
    else if (m.t === 'dm' && m.m && soc) {
      const c = soc.c[m.k] || (soc.c[m.k] = { un: 0 }), open = chat && chat.k === m.k;
      Object.assign(c, { n: m.n, t: m.m.t.slice(0, 80), ts: m.m.ts, me: m.m.f ? 1 : 0 }); if (!m.m.f && !open) c.un = (c.un || 0) + 1;
      if (open) { if (!chat.msgs.some(x => x.id === m.m.id)) { chat.msgs.push(m.m); drawChat(); } if (!m.m.f) { ArcadeTyping.heard(m.k, m.n, true); setTimeout(() => A.api('dm?with=' + encodeURIComponent(m.n) + '&before=1', { auth: true }), 900); } }
      paint();
    } else if (m.t === 'read' && soc && soc.c[m.k]) { soc.c[m.k].un = 0; paint(); }
  });
  window.ArcadeTyping = window.ArcadeTyping || { dm: () => ({ input() {}, stop() {} }), heard() {}, line: () => el('div') };

  /* ---------- tabs ---------- */
  const TABS = [['map', IC.map, 'Arcade map', '#3ddc97'], ['chat', IC.chat, 'Chat', '#3fa2ff'], ['cam', IC.cam, 'Camera', '#ff5a2c'], ['stories', IC.people, 'Stories', '#a66bff'], ['spot', IC.play, 'Spotlight', '#ff3b5c']];
  let tab = '';
  TABS.forEach(([id, ic, label, c]) => { const b = el('button'); b.type = 'button'; b.innerHTML = svg(ic); b.setAttribute('aria-label', label); b.title = label; b.style.setProperty('--hue', c); b.dataset.t = id; b.onclick = () => { if (tab === id && id !== 'cam') { const d = $('v-' + id).querySelector('.bd, .sp'); if (d) d.scrollTo({ top: 0, behavior: 'smooth' }); } go(id); }; $('nav').append(b); });
  const setHash = h => settle(() => { if (location.hash !== '#' + h) history.replaceState(history.state, '', location.pathname + location.search + '#' + h); });
  function go(id) { setHash(id); show(id); }
  function show(id) {
    if (!TABS.some(t => t[0] === id)) id = 'cam';
    if (id !== 'cam') toName = '';
    if (tab === id) return;
    tab = id;
    TABS.forEach(([t]) => { $('v-' + t).hidden = t !== id; });
    document.querySelectorAll('#nav button').forEach(b => { const on = b.dataset.t === id; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (id === 'cam') camOn(); else camOff();
    if (id !== 'spot') spotOff();
    paint();
  }
  addEventListener('hashchange', () => route());
  function route() {
    const h = decodeURIComponent(location.hash.slice(1)), m = /^dm=([A-Za-z0-9_]{3,16})$/.exec(h);
    if (m) { show('chat'); openChat(m[1]); } else show(h || 'cam');
  }
  // swipe sideways between the tabs
  let sw = null;
  $('zap').addEventListener('touchstart', e => { const t = e.touches[0]; sw = e.touches.length === 1 && !$('layers').children.length && !rec && !e.target.closest('#reel, .circles, .map') ? [t.clientX, t.clientY] : null; }, { passive: true });
  $('zap').addEventListener('touchend', e => { if (!sw) return; const t = e.changedTouches[0], dx = t.clientX - sw[0], dy = t.clientY - sw[1]; sw = null; if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * .6) return; const i = TABS.findIndex(x => x[0] === tab) + (dx < 0 ? 1 : -1); if (TABS[i]) go(TABS[i][0]); }, { passive: true });
  const meBtn = () => { const b = el('button', 'rb'); b.type = 'button'; b.setAttribute('aria-label', 'Your profile'); if (me()) b.append(avatar(me())); else b.innerHTML = svg(IC.people); b.onclick = openMe; return b; };
  const addBtn = () => { const b = rb(IC.add, 'Add friends', openAdd), n = soc ? Object.values(soc.f).filter(f => f.st === 'in').length : 0; if (n) b.append(el('b', 'n', n)); return b; };
  function head(title, ...right) { const h = el('div', 'hd'); h.append(meBtn(), rb(IC.search, 'Search', openFind), el('h1', '', title), ...right, addBtn()); return h; }
  function paint() {
    const un = Object.values(Z.c).reduce((n, c) => n + (c.un || []).length, 0) + (soc ? Object.entries(soc.c).reduce((n, [, c]) => n + (c.un ? 1 : 0), 0) : 0), ns = Object.values(Z.st).filter(s => s.l.some(x => !seen.has(x.id))).length;
    [['chat', un], ['stories', ns]].forEach(([t, n]) => { const b = document.querySelector('#nav [data-t=' + t + ']'); let x = b.querySelector('b'); if (!n) { if (x) x.remove(); return; } if (!x) b.append(x = el('b')); x.textContent = n > 99 ? '99+' : n; });
    if (tab === 'cam') { $('camL').replaceChildren(meBtn(), rb(IC.search, 'Search', openFind)); const t = $('tools'); if (t.firstChild) t.firstChild.replaceWith(addBtn()); }
    if (tab === 'chat') drawList(); if (tab === 'stories') drawStories(); if (tab === 'map') drawMap(); if (tab === 'spot') drawSpot();
    if (chat) drawChat();
    redraws.forEach(f => f());
  }

  /* ---------- layers (pages over the app): the phone's back button closes them ---------- */
  // Each layer is one history entry. Closing some by hand steps back over their entries in one go; anything that changes the
  // address meanwhile (settle) waits until that's done.
  const stack = [], redraws = new Set(); let backs = 0, after = [];
  function settle(f) { if (backs) after.push(f); else f(); }
  function settled() { if (!backs) return; backs = 0; const a = after; after = []; a.forEach(f => f()); }
  function layer(cls, onClose) {
    const d = el('div', cls || ''); d.setAttribute('role', 'dialog'); $('layers').append(d);
    const L = { el: d, close(fromBack) {
      const i = stack.indexOf(L); if (i < 0) return;
      stack.splice(i, 1); if (L.redraw) redraws.delete(L.redraw); d.remove();
      if (!fromBack) { if (!backs++) setTimeout(() => { history.go(-backs); setTimeout(settled, 500); }, 0); }
      if (onClose) onClose(); if (!stack.length && tab === 'cam') camOn();
    } };
    stack.push(L); settle(() => history.pushState({ zap: stack.length }, '')); camOff();
    return L;
  }
  addEventListener('popstate', () => { if (backs) return settled(); const want = (history.state && history.state.zap) || 0; while (stack.length > want) stack[stack.length - 1].close(true); });
  addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'Escape' && stack.length) { e.preventDefault(); stack[stack.length - 1].close(); }
    if (e.key === ' ' && tab === 'cam' && !stack.length && !e.repeat) { e.preventDefault(); shoot(); }
  });
  function page(title, cls, right) { const L = layer(cls || 'side-in'), h = el('div', 'hd'), b = el('div', 'bd'); h.append(rb(IC.back, 'Back', () => L.close()), el('h1', '', title), right || el('span', 'rb')); if (!right) h.lastChild.style.visibility = 'hidden'; L.body = b; L.head = h; L.el.append(h, b); return L; }

  /* ---------- the camera ---------- */
  const stageC = $('stage'), video = document.createElement('video'); video.playsInline = true; video.muted = true; video.setAttribute('playsinline', '');
  let stage = null, stream = null, facing = ls.get('arcade-zap-face', 'user'), lens = null, zoom = 1, flash = 0, timer = 0, raf = 0, rec = null, still = null, starting = 0, want = false, torch = false;
  try { stage = new FX.Stage(stageC); } catch (e) {}
  const sized = () => { const b = $('v-cam').getBoundingClientRect(), h = Math.round(720 * Math.max(1.3, Math.min(2.1, b.height / (b.width || 1))) / 2) * 2; if (!rec && b.width && Math.abs(stageC.height - h) > 6) { stageC.height = h; if (still) drawStill(); } };
  addEventListener('resize', () => { if (tab === 'cam') sized(); });
  function gate(title, text, label, fn) {
    const g = $('gate'), d = el('div'); g.classList.toggle('on', !!title); if (!title) return;
    d.innerHTML = LOGO; d.append(el('h1', '', title), el('p', '', text), btn(label, fn, 'accent'), btn('Use a photo', pickFile, 'ghost')); g.replaceChildren(d);
  }
  async function camOn() {
    want = true; sized();
    if (still) { drawStill(); return; }
    if (stream || starting) { loop(); return; }
    if (!stage) return gate('No camera here', 'This browser can’t draw the camera. You can still chat and watch stories.', 'Open chats', () => go('chat'));
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) return gate('No camera here', 'This browser doesn’t share its camera with websites. You can still use a photo.', 'Open chats', () => go('chat'));
    if (!ls.get('arcade-zap-cam', 0)) return gate('Zap', 'Take a photo or video, add a lens, send it to friends. Then it disappears.', 'Turn on the camera', () => { ls.set('arcade-zap-cam', 1); camOn(); });
    const my = ++starting;
    const ask = a => navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: a ? { echoCancellation: true, noiseSuppression: true } : false });
    try {
      let s; try { s = await ask(true); } catch (e) { s = await ask(false); } // no microphone: videos are silent
      if (my !== starting || !want) { s.getTracks().forEach(t => t.stop()); starting = 0; if (want) camOn(); return; }
      starting = 0; stream = s; s.getAudioTracks().forEach(t => { t.enabled = false; }); // the microphone is only on while recording
      s.getVideoTracks()[0].onended = () => { if (stream === s) { camStop(); if (want) setTimeout(camOn, 500); } };
      video.srcObject = s; await video.play().catch(() => {});
      gate(''); if (stage) stage.reset(); loop();
    } catch (e) {
      starting = 0;
      const no = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
      gate(no ? 'The camera is blocked' : 'No camera found', no ? 'Allow the camera for this site in your browser’s settings, then try again.' : 'Plug one in, or close other apps that are using it.', 'Try again', camOn);
    }
  }
  function camStop() { cancelAnimationFrame(raf); raf = 0; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; torch = false; }
  function camOff() { want = false; if (rec) rec.stop(true); cancelAnimationFrame(raf); raf = 0; setTimeout(() => { if (!want) camStop(); }, 1200); } // a moment later, so going back and forth is instant
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (rec) rec.stop(); want = false; camStop(); } else if (tab === 'cam' && !stack.length) camOn(); });
  addEventListener('pagehide', camStop);
  let lastV = -1, tipT = 0, lost = 0;
  function loop() {
    cancelAnimationFrame(raf);
    const f = () => { raf = requestAnimationFrame(f); if (!stream || video.readyState < 2) return; if (video.currentTime === lastV) return; lastV = video.currentTime; stage.draw(video, { lens: FX.ready() ? lens : null, mirror: facing === 'user', zoom }); if (lens && FX.ready()) { lost = stage.faces ? 0 : lost + 1; if (lost === 25) tip('Find a face', true); else if (!lost && $('lensTip').dataset.s) tip(''); } };
    raf = requestAnimationFrame(f);
  }
  function tip(t, stay) { const e = $('lensTip'); clearTimeout(tipT); if (t) e.textContent = t; e.dataset.s = stay && t ? '1' : ''; e.classList.toggle('on', !!t); if (t && !stay) tipT = setTimeout(() => e.classList.remove('on'), 1600); }
  function drawStill() { if (!still) return; stage.reset(); stage.draw(still, { lens: FX.ready() ? lens : null, still: true, contain: Math.abs(still.width / still.height - stageC.width / stageC.height) > .12 }); if (lens && FX.ready() && !stage.faces) tip('No face found in this photo'); }
  // a photo from the device goes through the lenses like the camera does
  function pickFile() {
    const f = el('input'); f.type = 'file'; f.accept = 'image/*,video/*'; f.onchange = async () => {
      const x = f.files[0]; if (!x) return;
      while (stack.length) stack[stack.length - 1].close();
      if (/^video\//.test(x.type)) { if (x.size > 9.9e6) return snack('That video is too big (10 MB at most).'); const v = el('video'); v.src = URL.createObjectURL(x); v.onloadedmetadata = () => edit({ blob: x, k: 'video', dur: Math.min(60, v.duration || 10), w: v.videoWidth, h: v.videoHeight, au: 1 }); v.onerror = () => snack('This video can’t be opened here.'); return; }
      try {
        const u = URL.createObjectURL(x), i = new Image(); i.src = u; await i.decode(); const s = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = el('canvas'); c.width = Math.round(i.naturalWidth * s); c.height = Math.round(i.naturalHeight * s); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        still = c; go('cam'); gate(''); camStop(); tools(); sized(); drawStill(); tip('Pick a lens, then tap the ring');
      } catch (e) { snack('This photo can’t be opened here.'); }
    }; f.click();
  }
  function tools() {
    const t = $('tools'), p = el('div', 'zt');
    if (still) { p.append(rb(IC.x, 'Back to the camera', () => { still = null; tools(); camOn(); })); t.replaceChildren(addBtn(), p); return; }
    const fl = rb(IC.bolt, 'Flash', () => { flash = flash ? 0 : 1; fl.classList.toggle('on', !!flash); snack(flash ? 'Flash on' : 'Flash off'); }), tm = rb(IC.clock, 'Timer', () => { timer = timer === 0 ? 3 : timer === 3 ? 10 : 0; tm.classList.toggle('on', !!timer); snack(timer ? 'Timer: ' + timer + ' seconds' : 'Timer off'); }), gr = rb(IC.grid, 'Grid', () => { $('grid').hidden = !$('grid').hidden; gr.classList.toggle('on', !$('grid').hidden); });
    fl.classList.toggle('on', !!flash); tm.classList.toggle('on', !!timer); gr.classList.toggle('on', !$('grid').hidden);
    p.append(rb(IC.flip, 'Switch camera', flip), fl, tm, gr, rb(IC.photo, 'Use a photo or video', pickFile)); t.replaceChildren(addBtn(), p);
  }
  function flip() { if (rec || still) return; facing = facing === 'user' ? 'environment' : 'user'; ls.set('arcade-zap-face', facing); zoom = 1; camStop(); if (stage) stage.reset(); camOn(); }
  // double tap switches the camera; two fingers (or the wheel) zoom
  let tapAt = 0, pinch = 0;
  stageC.addEventListener('click', () => { const n = Date.now(); if (n - tapAt < 320) { tapAt = 0; flip(); } else tapAt = n; });
  const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  stageC.addEventListener('touchstart', e => { if (e.touches.length === 2) pinch = gap(e.touches) / zoom; }, { passive: true });
  stageC.addEventListener('touchmove', e => { if (e.touches.length === 2 && pinch) zoom = Math.max(1, Math.min(6, gap(e.touches) / pinch)); }, { passive: true });
  stageC.addEventListener('wheel', e => { zoom = Math.max(1, Math.min(6, zoom * Math.exp(-e.deltaY / 500))); }, { passive: true });

  /* the lens carousel, with the shutter ring in its middle */
  const LS = [null].concat(FX.LENSES), TW = 74; let li = 0;
  LS.forEach((l, i) => { const s = el('span', l ? '' : 'none'), c = el('i'); c.innerHTML = l ? l.icon : svg(IC.none); s.dataset.i = i; s.append(c); $('track').append(s); });
  const slide = dx => { $('track').style.transform = 'translateX(' + (-(li + .5) * TW + (dx || 0)) + 'px)'; };
  function setLens(i) {
    li = Math.max(0, Math.min(LS.length - 1, i)); lens = LS[li]; slide(); lost = 0;
    [...$('track').children].forEach((s, n) => { s.classList.toggle('on', n === li); s.classList.remove('load'); });
    $('lensB').classList.toggle('on', !!lens); tip(lens ? lens.name : '');
    if (!lens) { if (still) drawStill(); return; }
    if (!FX.ready()) {
      const s = $('track').children[li]; s.classList.add('load'); tip('Getting ' + lens.name + ' ready…', true);
      FX.load().then(() => { s.classList.remove('load'); if (lens) tip(lens.name); if (still) drawStill(); }, () => { s.classList.remove('load'); tip('Couldn’t load the lens. Tap it to try again.'); lens = null; li = 0; slide(); });
    } else if (still) drawStill();
  }
  $('lensB').innerHTML = svg(IC.smile); $('lensB').onclick = () => setLens(li ? 0 : 1);
  $('memB').innerHTML = svg(IC.cards); $('memB').onclick = openMem;
  let pd = null;
  $('reel').addEventListener('pointerdown', e => {
    if (e.button) return; const r = $('reel').getBoundingClientRect(), mid = Math.abs(e.clientX - r.left - r.width / 2) < 42;
    try { $('reel').setPointerCapture(e.pointerId); } catch (x) {}
    pd = { x: e.clientX, y: e.clientY, mid, at: r.left + r.width / 2, z: zoom }; if (mid && !still) pd.t = setTimeout(() => { if (pd && !pd.drag) record(); }, 260);
  });
  $('reel').addEventListener('pointermove', e => { if (!pd) return; const dx = e.clientX - pd.x; if (rec) { zoom = Math.max(1, Math.min(6, pd.z * Math.exp((pd.y - e.clientY) / 130))); return; } if (pd.drag || Math.abs(dx) > 12) { pd.drag = true; clearTimeout(pd.t); $('track').style.transition = 'none'; slide(dx); } });
  const up = e => {
    if (!pd) return; const p = pd; pd = null; clearTimeout(p.t); $('track').style.transition = '';
    if (rec) { rec.stop(); return; }
    if (e.type === 'pointercancel') return slide();
    const dx = e.clientX - p.x;
    if (p.drag) return setLens(li - Math.round(dx / TW + Math.sign(dx) * .2));
    if (p.mid) return shoot(); const i = li + Math.round((e.clientX - p.at) / TW); if (i >= 0 && i < LS.length) setLens(i);
  };
  $('reel').addEventListener('pointerup', up); $('reel').addEventListener('pointercancel', up);
  $('reel').addEventListener('contextmenu', e => e.preventDefault());
  $('shut').onclick = () => shoot(); // keyboards (the pointer goes to #reel)

  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function light(on) { // the front camera's flash is the screen, the back camera's is its lamp
    if (!flash || still) return; if (facing === 'user') { $('flash').hidden = !on; } else try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }); torch = on; } catch (e) {}
    if (on) await wait(320);
  }
  let busy = false;
  async function countdown() { for (let i = timer; i > 0 && tab === 'cam'; i--) { $('count').hidden = false; $('count').textContent = i; await wait(1000); } $('count').hidden = true; }
  async function shoot() {
    if (busy || rec || !(still || stream)) return; busy = true;
    try {
      if (timer && !still) await countdown(); if (!(still || stream) || stack.length || tab !== 'cam') return;
      await light(true); if (!still) stage.draw(video, { lens: FX.ready() ? lens : null, mirror: facing === 'user', zoom }); else drawStill();
      const blob = await new Promise(r => stageC.toBlob(r, 'image/jpeg', .92)); light(false);
      if (blob) edit({ blob, k: 'photo', w: stageC.width, h: stageC.height, dur: 0, au: 0 });
    } finally { busy = false; }
  }
  const MIME = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'], MAX_S = 30;
  function record() {
    if (rec || busy || !stream || !window.MediaRecorder || !stageC.captureStream) { if (!window.MediaRecorder || !stageC.captureStream) snack('This browser can’t record video. Tap for a photo.'); return; }
    const s = stageC.captureStream(30), mic = stream.getAudioTracks()[0]; if (mic) { mic.enabled = true; s.addTrack(mic); }
    const type = MIME.find(t => MediaRecorder.isTypeSupported(t)) || ''; let mr;
    try { mr = new MediaRecorder(s, { mimeType: type || undefined, videoBitsPerSecond: 2.2e6, audioBitsPerSecond: 96000 }); } catch (e) { if (mic) mic.enabled = false; return snack('This browser can’t record video.'); }
    const parts = [], t0 = performance.now(); let size = 0, drop = false, ticker = 0;
    const end = d => { if (!rec) return; rec = null; drop = d; clearInterval(ticker); $('shut').classList.remove('rec'); $('shut').querySelector('.p').style.strokeDasharray = '0 100'; if (mic) mic.enabled = false; light(false); try { mr.stop(); } catch (e) {} };
    rec = { stop: end }; $('shut').classList.add('rec'); light(true); tip('');
    mr.ondataavailable = e => { if (e.data.size) { parts.push(e.data); size += e.data.size; if (size > 9.4e6) end(); } };
    mr.onstop = () => { const dur = (performance.now() - t0) / 1000; s.getVideoTracks().forEach(t => t.stop()); zoom = 1; if (drop || !parts.length) return; if (dur < .5) return shoot(); edit({ blob: new Blob(parts, { type: (mr.mimeType || type || 'video/webm').split(';')[0] }), k: 'video', dur: Math.min(MAX_S, dur), w: stageC.width, h: stageC.height, au: mic ? 1 : 0 }); };
    mr.onerror = () => end(true); mr.start(500);
    ticker = setInterval(() => { const d = (performance.now() - t0) / 1000; $('shut').querySelector('.p').style.strokeDasharray = Math.min(100, d / MAX_S * 100) + ' 100'; if (d >= MAX_S) end(); }, 100);
  }

  /* ---------- the editor ---------- */
  const SECS = [1, 2, 3, 5, 7, 10, 0], EMO = '😀 😂 🤣 😍 🥰 😎 🤩 🥳 😜 🤪 😏 😢 😭 😡 🤯 😱 🥶 🤢 💀 👻 🤖 👽 💩 😈 ❤️ 🧡 💛 💚 💙 💜 💔 🔥 ⚡ ⭐ ✨ 💯 💥 💤 👑 🎮 🕹️ 🏆 🥇 🎯 🎲 ♟️ 🏁 🚗 ⚽ 🏀 👍 👎 👏 🙌 🙏 💪 👀 👋 ✌️ 🤙 🐶 🐱 🐸 🐵 🦄 🐍 🍕 🍔 🍟 🍩 🎂 🍿 🌈 ☀️ 🌙 🎉'.split(' ');
  let toName = ''; // the camera was opened from someone's chat: Send goes straight to them
  function edit(z) {
    const L = layer('pop', () => { if (vid) { vid.pause(); } URL.revokeObjectURL(url); still = null; tools(); }), box = el('div', 'ed'), url = URL.createObjectURL(z.blob), foot = el('div', 'ed-foot');
    let m, vid = null, color = '#ffffff', mode = '', sec = z.s != null ? z.s : ls.get('arcade-zap-sec', 5), mute = false; const items = [], strokes = [];
    if (z.k === 'photo') { m = el('img'); m.alt = 'Your photo'; } else { m = vid = el('video'); vid.loop = true; vid.playsInline = true; vid.autoplay = true; vid.setAttribute('playsinline', ''); }
    m.src = url; const cv = el('canvas'), g = cv.getContext('2d'); cv.width = z.w || 720; cv.height = z.h || 1280;
    const bin = el('div', 'ed-bin'); bin.innerHTML = svg(IC.bin); box.append(m, cv, bin);
    if (z.ov) { const o = el('img'); o.src = z.ov; o.alt = ''; box.insertBefore(o, cv); }
    L.el.append(box, foot); if (vid) vid.play().catch(() => { vid.muted = true; vid.play().catch(() => {}); });
    // where the picture really is inside the box (it can have bars at the sides), in box pixels
    const pic = () => { const W = box.clientWidth, H = box.clientHeight, s = Math.min(W / cv.width, H / cv.height); return { x: (W - cv.width * s) / 2, y: (H - cv.height * s) / 2, s, w: cv.width * s, h: cv.height * s }; };
    const pt = e => { const r = box.getBoundingClientRect(), p = pic(); return [(e.clientX - r.left - p.x) / p.s, (e.clientY - r.top - p.y) / p.s]; };
    /* drawing */
    const ink = () => { g.clearRect(0, 0, cv.width, cv.height); inkOn(g); };
    const inkOn = c => strokes.forEach(s => { c.strokeStyle = s.c; c.lineWidth = cv.width * .017; c.lineCap = c.lineJoin = 'round'; c.beginPath(); s.p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); if (s.p.length === 1) c.lineTo(s.p[0][0] + .1, s.p[0][1]); c.stroke(); });
    let st = null; cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); strokes.push(st = { c: color, p: [pt(e)] }); ink(); }; cv.onpointermove = e => { if (st) { st.p.push(pt(e)); ink(); } }; cv.onpointerup = cv.onpointercancel = () => { st = null; };
    /* text and stickers: drag, pinch (or the wheel) to size and turn, drag to the bin to remove */
    function place(t) {
      const p = pic(), e = t.e; e.style.fontSize = t.kind === 'text' ? p.w * (t.bar ? .052 : .105) * (t.bar ? 1 : t.s) + 'px' : '';
      if (t.kind === 'img') e.style.width = e.style.height = p.w * .24 * t.s + 'px'; if (t.kind === 'emo') e.style.fontSize = p.w * .2 * t.s + 'px';
      e.style.width = t.bar ? p.w + 'px' : t.kind === 'text' ? 'max-content' : e.style.width; e.style.maxWidth = p.w + 'px'; e.classList.toggle('bar', !!t.bar); if (t.kind === 'text') { e.style.color = t.bar ? '#fff' : t.c; e.style.fontWeight = t.bar ? 500 : 800; e.style.textShadow = t.bar ? '' : '0 2px 8px #0009'; }
      e.style.transform = 'translate(' + (p.x + p.w * (t.bar ? .5 : t.x)) + 'px,' + (p.y + p.h * t.y) + 'px) translate(-50%,-50%) rotate(' + (t.bar ? 0 : t.r) + 'rad)';
    }
    function add(t) {
      const e = t.e = el('div', 'it'); if (t.kind === 'img') { const i = el('img'); i.src = t.src; i.alt = ''; e.append(i); t.img = i; } else e.textContent = t.t;
      items.push(t); box.insertBefore(e, bin); place(t); const ps = new Map(); let moved = 0, base = null;
      const two = () => { const [a, b] = [...ps.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), a: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
      e.onpointerdown = v => { v.stopPropagation(); e.setPointerCapture(v.pointerId); ps.set(v.pointerId, [v.clientX, v.clientY]); moved = 0; base = ps.size === 2 ? Object.assign(two(), { s: t.s, r: t.r }) : null; };
      e.onpointermove = v => {
        const o = ps.get(v.pointerId); if (!o) return; const p = pic(), dx = v.clientX - o[0], dy = v.clientY - o[1]; moved += Math.abs(dx) + Math.abs(dy); ps.set(v.pointerId, [v.clientX, v.clientY]);
        if (ps.size === 2 && base) { const n = two(); t.s = Math.max(.3, Math.min(5, base.s * n.d / base.d)); t.r = base.r + n.a - base.a; } else { t.x += dx / p.w; t.y += dy / p.h; }
        const b = bin.getBoundingClientRect(); t.hot = moved > 8 && Math.hypot(v.clientX - b.left - 26, v.clientY - b.top - 26) < 44; bin.classList.toggle('on', moved > 8); bin.classList.toggle('hot', !!t.hot); place(t);
      };
      e.onpointerup = e.onpointercancel = v => { ps.delete(v.pointerId); base = null; bin.classList.remove('on', 'hot'); if (t.hot) { items.splice(items.indexOf(t), 1); e.remove(); } else if (moved < 8 && t.kind === 'text') write(t); };
      e.onwheel = v => { v.preventDefault(); if (v.shiftKey) t.r += (v.deltaY || v.deltaX) / 400; else t.s = Math.max(.3, Math.min(5, t.s * Math.exp(-v.deltaY / 400))); place(t); };
    }
    function write(t) { // type text; the T button switches between the caption bar and big letters
      const o = el('div', 'ed-type'), a = el('textarea'), b = el('button', 'rb', 'Done'); a.maxLength = 200; a.value = t ? t.t : ''; a.rows = 3; a.setAttribute('aria-label', 'Text'); a.style.color = t && !t.bar ? t.c : '#fff'; o.append(a, b); box.append(o); setTimeout(() => a.focus(), 30);
      let done = false; const fin = () => { if (done) return; done = true; const v = a.value.trim(); o.remove(); if (t) { if (!v) { items.splice(items.indexOf(t), 1); t.e.remove(); } else { t.t = v; t.e.textContent = v; place(t); } } else if (v) { add({ kind: 'text', t: v, x: .5, y: .5, s: 1, r: 0, bar: true, c: color }); bar(); } };
      b.onclick = fin; o.onpointerdown = e => { if (e.target === o) fin(); e.stopPropagation(); };
    }
    function stickers() {
      const o = el('div', 'stk'), put = t => { o.remove(); add(Object.assign({ x: .5, y: .28, s: 1, r: 0 }, t)); }; o.append(el('h3', '', 'Stickers')); o.onpointerdown = e => e.stopPropagation();
      EMO.forEach(x => { const b = el('button', '', x); b.type = 'button'; b.onclick = () => put({ kind: 'emo', t: x }); o.append(b); }); o.append(el('h3', '', 'Arcade games'));
      (window.GAMES || []).filter(x => x.thumb).forEach(x => { const b = el('button'), i = el('img'); b.type = 'button'; b.title = x.title; b.setAttribute('aria-label', x.title); i.src = x.thumb; i.alt = ''; i.loading = 'lazy'; b.append(i); b.onclick = () => put({ kind: 'img', src: x.thumb }); o.append(b); });
      box.append(o); setTimeout(() => box.addEventListener('pointerdown', () => o.remove(), { once: true }), 0);
    }
    const T = el('div', 'ed-tools'), X = rb(IC.x, 'Throw away', () => L.close(), 'ed-x'); box.append(X, T);
    function bar() {
      const t = rb('', 'Text', () => { const last = items.filter(i => i.kind === 'text').pop(); if (!last) return write(); last.bar = !last.bar; last.c = color; place(last); }); t.innerHTML = '<b class="s">T</b>';
      const d = rb(IC.pen, 'Draw', () => { mode = mode === 'draw' ? '' : 'draw'; box.classList.toggle('drawing', mode === 'draw'); if (mode && color === '#ffffff') color = '#ff3b30'; bar(); }, mode ? 'on' : ''), s = rb('', 'How long it shows', () => { sec = SECS[(SECS.indexOf(sec) + 1) % SECS.length]; ls.set('arcade-zap-sec', sec); bar(); snack(z.k === 'video' ? (sec ? 'Plays once' : 'Loops until they tap') : sec ? 'Shows for ' + sec + (sec === 1 ? ' second' : ' seconds') : 'Shows until they tap'); }); s.innerHTML = '<b class="s">' + (sec || '∞') + '</b>';
      const L1 = [t, d, rb(IC.stick, 'Stickers', stickers), s]; if (items.some(i => i.kind === 'text')) L1.splice(1, 0, rb('<path d="M5 12h14M12 5v14"/>', 'More text', () => write()));
      if (vid) L1.push(rb(mute ? IC.mute : IC.sound, 'Sound', () => { mute = !mute; vid.muted = mute; bar(); }, mute ? 'on' : ''));
      if (mode) { const c = el('div', 'col'), pick = e => { const r = c.getBoundingClientRect(), y = Math.max(0, Math.min(.999, (e.clientY - r.top) / r.height)), q = el('canvas'); q.width = 1; q.height = 100; const k = q.getContext('2d'), gr = k.createLinearGradient(0, 0, 0, 100); ['#fff', '#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00b7ff', '#7a5cff', '#000'].forEach((h, i) => gr.addColorStop(i ? Math.min(1, i * .14) : 0, h)); k.fillStyle = gr; k.fillRect(0, 0, 1, 100); const p = k.getImageData(0, Math.floor(y * 100), 1, 1).data; color = '#' + [p[0], p[1], p[2]].map(v => v.toString(16).padStart(2, '0')).join(''); c.style.borderColor = color; }; c.style.borderColor = color; c.onpointerdown = e => { c.setPointerCapture(e.pointerId); pick(e); c.onpointermove = pick; }; c.onpointerup = () => { c.onpointermove = null; }; L1.push(rb(IC.undo, 'Undo', () => { strokes.pop(); ink(); }), c); }
      T.replaceChildren(...L1);
    }
    bar(); const fit = () => { if (!box.isConnected) return removeEventListener('resize', fit); items.forEach(place); }; addEventListener('resize', fit);
    /* everything on top of the picture, drawn into a canvas k times its size */
    function over(c, k) {
      c.save(); c.scale(k, k); inkOn(c); const W = cv.width, H = cv.height;
      for (const t of items) {
        c.save(); c.translate(W * (t.bar ? .5 : t.x), H * t.y); if (!t.bar) c.rotate(t.r);
        if (t.kind === 'img') { const s = W * .24 * t.s, i = t.img, q = Math.min(i.naturalWidth, i.naturalHeight) || 1; c.beginPath(); if (c.roundRect) c.roundRect(-s / 2, -s / 2, s, s, s * .18); else c.rect(-s / 2, -s / 2, s, s); c.clip(); try { c.drawImage(i, (i.naturalWidth - q) / 2, (i.naturalHeight - q) / 2, q, q, -s / 2, -s / 2, s, s); } catch (e) {} }
        else {
          const f = W * (t.kind === 'emo' ? .2 * t.s : t.bar ? .052 : .105 * t.s), wt = t.bar ? 500 : 800, max = W * (t.bar ? .94 : 1); c.font = (t.kind === 'emo' ? '' : wt + ' ') + f + 'px Archivo, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          const lines = []; for (const para of t.t.split('\n')) { let l = ''; for (const w of para.split(' ')) { const n = l ? l + ' ' + w : w; if (l && c.measureText(n).width > max) { lines.push(l); l = w; } else l = n; } lines.push(l); }
          const lh = f * 1.2, hh = lines.length * lh; if (t.bar) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(-W / 2, -hh / 2 - f * .35, W, hh + f * .7); } else if (t.kind === 'text') { c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = f * .15; c.shadowOffsetY = f * .03; }
          c.fillStyle = t.kind === 'text' && !t.bar ? t.c : '#fff'; lines.forEach((l, i) => c.fillText(l, 0, -hh / 2 + lh * (i + .5)));
        }
        c.restore();
      }
      c.restore();
    }
    async function bake() { // a photo is flattened; a video keeps its picture on top as a see-through layer
      const out = { k: z.k, dur: z.dur, w: cv.width, h: cv.height, s: sec, au: z.au && !mute ? 1 : 0, blob: z.blob, ov: z.ov || '' };
      if (!items.length && !strokes.length) return out; await document.fonts.ready; const c = el('canvas'), q = c.getContext('2d');
      if (z.k === 'photo') { c.width = cv.width; c.height = cv.height; q.drawImage(m, 0, 0, c.width, c.height); over(q, 1); out.blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); return out; }
      const old = z.ov ? await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = z.ov; }) : null;
      for (const [k, ty, qu] of [[1, 'image/webp', .9], [.75, 'image/webp', .8], [.5, 'image/webp', .7], [.4, 'image/png']]) { c.width = cv.width * k; c.height = cv.height * k; if (old) q.drawImage(old, 0, 0, c.width, c.height); over(q, k); const u = c.toDataURL(ty, qu); if (u.length < 290000) { out.ov = u; break; } }
      return out;
    }
    const fb = (ic, text, label, fn, cls) => { const b = el('button', cls || ''); b.type = 'button'; b.innerHTML = svg(ic); if (text) b.append(text); b.setAttribute('aria-label', label); b.onclick = async () => { if (b.disabled) return; b.disabled = true; try { await fn(await bake()); } finally { b.disabled = false; } }; return b; };
    const done = () => { while (stack.length) stack[stack.length - 1].close(); };
    foot.append(fb(IC.save, '', 'Save to Memories', async o => { await memAdd(o); snack('Saved to Memories'); }), fb(IC.people, 'Story', 'Add to your story', o => { if (!me()) return needAccount(); send(o, [], 1); done(); go('stories'); }, 'grow'));
    const to = toName; foot.append(fb(IC.send, to ? to : 'Send to', to ? 'Send to ' + to : 'Send to friends', o => { if (!me()) return needAccount(); if (to) { toName = ''; send(o, [to], 0); done(); go('chat'); } else sendTo(o, done); }, 'to'));
    L.test = { bake, add, items, strokes };
    return L;
  }
  function sendTo(o, done) {
    const L = page('Send to'), pick = new Set(), f = el('div', 'find'), q = el('input'), list = el('div'), b = el('div', 'sendbar'), names = el('span'), go1 = el('button', 'to', 'Send'); q.type = 'search'; q.placeholder = 'Search friends'; q.setAttribute('aria-label', 'Search friends'); f.append(q); L.body.style.paddingBottom = '90px'; L.body.append(f, list);
    go1.type = 'button'; b.append(names, go1); L.el.append(b); let story = false;
    const at = n => { const z = Z.c[lc(n)], c = soc && soc.c[lc(n)]; return Math.max(z && z.o ? z.o.at : 0, z && z.i ? z.i.at : 0, (c && c.ts) || 0); };
    const row = (n, sub, on, fn) => { const r = el('button', 'rw' + (on ? ' on' : '')), tx = el('div', 'tx'); r.type = 'button'; tx.append(el('b', '', n), el('small', '', sub)); r.append(avatar(n === 'My story' ? me() : n), tx, el('span', 'pick')); r.setAttribute('aria-pressed', on ? 'true' : 'false'); r.onclick = fn; return r; };
    L.redraw = () => {
      const t = lc(q.value.trim()), fr = friends().filter(n => !t || lc(n).includes(t)).sort((x, y) => at(y) - at(x) || lc(x).localeCompare(lc(y))); list.replaceChildren();
      if (!t) list.append(el('div', 'sec', 'Stories'), row('My story', 'Friends can see it for 24 hours', story, () => { story = !story; L.redraw(); }));
      if (!soc && !loaded) list.append(none('Loading…')); else if (!fr.length) list.append(t ? none('No friends match') : none('No friends yet', 'You can only send to friends. Add some first.', 'Add friends', openAdd));
      else { list.append(el('div', 'sec', 'Friends')); fr.slice(0, 300).forEach(n => { const z = Z.c[lc(n)], s = z && z.sk && z.sk.n >= 3 ? '🔥 ' + z.sk.n : online[lc(n)] ? 'Online' : 'Friend'; list.append(row(n, s, pick.has(n), () => { if (pick.has(n)) pick.delete(n); else if (pick.size >= 50) return snack('50 friends at a time'); else pick.add(n); L.redraw(); })); }); }
      names.textContent = [story ? 'My story' : ''].concat([...pick]).filter(Boolean).join(', '); b.hidden = !story && !pick.size;
    };
    redraws.add(L.redraw); q.oninput = L.redraw; L.redraw(); if (!loaded) load();
    go1.onclick = () => { send(o, [...pick], story ? 1 : 0); done(); go(pick.size ? 'chat' : 'stories'); };
  }
  /* sending happens behind the scenes; a friend's row shows it, and a failed one can be tapped to try again */
  const outbox = new Map(); let storyUp = '';
  async function send(o, to, story) {
    const ks = to.map(lc), mark = v => { ks.forEach(k => { if (v) outbox.set(k, v); else outbox.delete(k); }); if (story) storyUp = v ? v.st : ''; paint(); };
    mark({ st: 'sending', at: Date.now() });
    const fail = t => { snack(t); mark({ st: 'failed', at: Date.now(), again: () => send(o, to, story) }); };
    const a = await zpost('new', { to, story, k: o.k, s: o.s, dur: o.dur, w: o.w, h: o.h, sz: o.blob.size, au: o.au, ov: o.ov || undefined });
    if (a.status !== 200) return fail(Z.off || a.status === 404 ? 'Zap isn’t switched on yet. Try again soon.' : why(a));
    let p; try { const r = await fetch(A.server + '/zap/m/' + a.id + '?k=' + a.k, { method: 'PUT', body: o.blob }); p = await r.json().catch(() => ({})); p.status = r.status; } catch (e) { p = { status: 0 }; }
    if (p.status !== 200) return fail(why(p));
    mark(null); const miss = to.filter(n => !p.to.some(x => lc(x) === lc(n))); snack(miss.length ? 'Didn’t reach ' + miss.join(', ') : story && !to.length ? 'Added to your story' : 'Sent!'); load();
  }

  /* ---------- chats ---------- */
  const SHAPE = { arrow: '<path d="M3 2.500 13.500 8 3 13.500z"/>', box: '<rect x="2.500" y="2.500" width="11" height="11" rx="2.500"/>', talk: '<path d="M2.500 3.500h11v7.500H7L3.500 14v-3h-1z"/>', again: '<path d="M13 8a5 5 0 1 1-1.700-3.800M11.800 1.500v3h-3"/>' };
  function icon(shape, full, color) { const s = el('span'); s.innerHTML = '<svg class="ic' + (full ? ' full' : '') + '" viewBox="0 0 16 16" aria-hidden="true">' + SHAPE[shape] + '</svg>'; s.firstChild.style.setProperty('--k', color); return s.firstChild; }
  const P = 'var(--zp)', V = 'var(--zv)', C = 'var(--zc)', tone = x => x && x.au ? V : P;
  const replay = new Map(); // friend -> the zap just opened; it can be replayed once for a few minutes
  function status(k) { // what a friend's row says: [shape, filled, colour, words, time, new]
    const z = Z.c[k] || {}, c = (soc && soc.c[k]) || {}, o = outbox.get(k), un = z.un || [];
    if (o) return o.st === 'failed' ? ['again', 0, '#ff5d5d', 'Didn’t send. Tap to try again', o.at, 1] : ['arrow', 0, '#85858f', 'Sending…', o.at];
    if (un.length) return ['box', 1, tone(un[un.length - 1]), un.length > 1 ? un.length + ' new zaps' : un[0].k === 'video' ? 'New video zap' : 'New zap', un[un.length - 1].at, 1];
    if (c.un) return ['talk', 1, C, c.un > 1 ? c.un + ' new chats' : 'New chat', c.ts, 1];
    const a = []; if (z.o) a.push(z.o.st === 'replayed' ? ['again', 0, tone(z.o), 'Replayed', z.o.at] : ['arrow', z.o.st === 'sent', tone(z.o), z.o.st === 'sent' ? 'Sent' : 'Opened', z.o.at]);
    if (z.i) a.push(['box', 0, tone(z.i), replay.has(k) ? 'Hold to replay' : 'Received', z.i.at]); if (c.ts && !c.g) a.push(c.me ? ['arrow', 0, C, 'Chat sent', c.ts] : ['talk', 0, C, 'Chat', c.ts]);
    return a.sort((x, y) => y[4] - x[4])[0] || ['talk', 0, C, 'Tap to chat', 0];
  }
  const streak = k => { const s = Z.c[k] && Z.c[k].sk; return s && s.n >= 3 ? s.n + ' 🔥' + (s.left && s.left < 4 * 3600e3 ? ' ⌛' : '') : ''; };
  const storyRing = (n, size) => { const s = Z.st[lc(n)], a = avatar(n); if (!s) return a; const r = el('span', 'ring' + (s.l.every(x => seen.has(x.id)) ? ' seen' : '')); r.append(a); r.onclick = e => { e.stopPropagation(); playStory(lc(n)); }; return r; };
  function drawList() {
    const v = $('v-chat'), old = v.querySelector('.bd'), top = old ? old.scrollTop : 0, b = el('div', 'bd'); v.replaceChildren(head('Chat'), b);
    if (!me()) return b.append(none('Make an account to chat', 'You need an online Arcade account to add friends and send zaps. It’s free.', 'Make an account', needAccount));
    if (!loaded) return b.append(none('Loading…')); if (!soc) return b.append(none('Couldn’t reach the server', 'Check your connection.', 'Try again', load));
    const rows = new Map(); friends().forEach(n => rows.set(lc(n), { n })); Object.entries(soc.c).forEach(([k, c]) => { if (!soc.b[k]) rows.set(k, { n: c.n, g: c.g }); });
    const L = [...rows].map(([k, r]) => ({ k, ...r, s: r.g ? [c => c, 0, C, '', soc.c[k].ts] : status(k) })).sort((a, c) => (c.s[5] || 0) - (a.s[5] || 0) || c.s[4] - a.s[4] || lc(a.n).localeCompare(lc(c.n)));
    if (!L.length) b.append(none('No friends yet', 'Add friends to send them zaps.', 'Add friends', openAdd));
    for (const r of L) {
      const c = soc.c[r.k] || {}, s = r.g ? ['talk', c.un ? 1 : 0, C, c.un ? 'New group chat' : 'Group chat', c.ts || 0, c.un] : r.s, d = el('div', 'rw' + (s[5] ? ' new' : '')), tx = el('div', 'tx'), sm = el('small'); d.tabIndex = 0; d.setAttribute('role', 'button'); d.style.setProperty('--k', s[2]);
      sm.append(icon(s[0], s[1], s[2]), el('em', '', s[3])); if (s[4]) sm.append('· ' + ago(s[4])); const fk = streak(r.k); if (fk) sm.append('· ' + fk); tx.append(el('b', '', r.n), sm);
      d.append(r.g ? Object.assign(el('span', 'av', '👥'), { style: 'background:#25252c' }) : storyRing(r.n), tx);
      if (isFriend(r.k)) { const g = el('button', 'go'); g.type = 'button'; g.innerHTML = svg(IC.cam); g.setAttribute('aria-label', 'Send ' + r.n + ' a zap'); g.onclick = e => { e.stopPropagation(); toName = r.n; go('cam'); tip('To ' + r.n, false); }; d.append(g); }
      let t = 0, held = false; d.onpointerdown = () => { held = false; t = setTimeout(() => { if (replay.has(r.k)) { held = true; openZaps(r.k, true); } }, 450); }; d.onpointerup = d.onpointerleave = d.onpointercancel = () => clearTimeout(t); d.oncontextmenu = e => e.preventDefault();
      const open = () => { if (held) return; const o = outbox.get(r.k); if (o) { if (o.again) o.again(); return; } if (r.g) { location.href = 'players.html#g=' + encodeURIComponent(r.k.slice(2)); return; } if (((Z.c[r.k] || {}).un || []).length) openZaps(r.k); else openChat(r.n); };
      d.onclick = open; d.onkeydown = e => { if (e.key === 'Enter') open(); }; b.append(d);
    }
    b.scrollTop = top;
  }
  let chat = null; const TX = () => window.ArcadeVoice;
  async function openChat(n) {
    if (!me()) return needAccount(); const k = lc(n), L = layer('side-in', () => { typer.stop(); if (chat && chat.L === L) chat = null; window.ArcadeDmOpen = ''; if (/^#dm=/.test(location.hash)) setHash('chat'); paint(); }), h = el('div', 'hd'), log = el('div', 'log'), f = el('form', 'say'), inp = el('input'), typer = ArcadeTyping.dm(() => n), ty = ArcadeTyping.line(k); ty.classList.add('typ');
    h.append(rb(IC.back, 'Back', () => L.close()), storyRing(n), el('h1', '', n), rb(IC.video, 'Video call ' + n, () => { if (window.ArcadeCall) ArcadeCall.start([n]); })); h.querySelector('.av').style.setProperty('--s', '38px');
    inp.placeholder = 'Send a chat'; inp.maxLength = 500; inp.autocomplete = 'off'; inp.enterKeyHint = 'send'; inp.setAttribute('aria-label', 'Message'); inp.oninput = () => typer.input(inp.value);
    const sb = el('button', 'rb send'); sb.innerHTML = svg(IC.send); sb.setAttribute('aria-label', 'Send'); f.append(rb(IC.cam, 'Send a zap', () => { if (!isFriend(k)) return snack('You can only send zaps to friends'); toName = n; L.close(); go('cam'); }), inp); if (TX()) { f.append(TX().button(inp, f, { check: () => chat && chat.ready })); } f.append(sb); L.el.append(h, log, ty, f);
    log.append(el('p', 'none', 'Loading…')); chat = { k, n, L, log, msgs: [] }; window.ArcadeDmOpen = k;
    f.onsubmit = async e => { e.preventDefault(); const t = inp.value.replace(/\s+/g, ' ').trim(); if (!t || sb.disabled) return; sb.disabled = true; const r = await A.api('dm', { method: 'POST', auth: true, body: { to: n, text: t.slice(0, 500) } }); sb.disabled = false; if (r.status !== 200) return snack(r.error === 'banned_link' ? 'Links aren’t allowed in chats.' : r.error === 'you_blocked' ? 'You blocked this player.' : why(r)); inp.value = ''; typer.stop(); if (soc) soc.c[k] = Object.assign(soc.c[k] || {}, { n, ts: r.m.ts, t: r.m.t.slice(0, 80), me: 1, un: 0 }); if (chat && chat.k === k && !chat.msgs.some(x => x.id === r.m.id)) chat.msgs.push(r.m); drawChat(); };
    const r = await A.api('dm?with=' + encodeURIComponent(n), { auth: true }); if (!chat || chat.L !== L) return;
    if (r.status !== 200) return log.replaceChildren(el('p', 'none', 'Couldn’t load this chat.')); chat.msgs = r.msgs; chat.ready = true; if (soc && soc.c[k]) soc.c[k].un = 0; drawChat();
  }
  function drawChat() {
    if (!chat || !chat.ready) return; const { log, k, n } = chat, z = Z.c[k] || {}, at = log.scrollHeight - log.scrollTop - log.clientHeight < 80; let who = '', day = ''; log.replaceChildren();
    if (!chat.msgs.length) log.append(none('Say hi to ' + n, 'Only the two of you can see this chat.'));
    for (const m of chat.msgs) {
      const d = new Date(m.ts).toDateString(); if (d !== day) { day = d; who = ''; log.append(el('div', 'zd', new Date(m.ts).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }))); }
      const w = m.f ? 'Me' : n, e = el('div', 'zm'); if (w !== who) { who = w; const x = el('div', 'who', w); x.style.setProperty('--k', m.f ? P : C); log.append(x); } e.style.setProperty('--k', m.f ? P : C); e.title = new Date(m.ts).toLocaleString(); if (TX() && TX().content) e.append(TX().content(m.t, x => x)); else e.textContent = m.t; log.append(e);
    }
    if (z.o || (z.un || []).length || z.i) { const s = status(k), c = el('button', 'zcard'); if (/^(box|arrow|again)$/.test(s[0]) && s[2] !== C) { c.type = 'button'; c.append(icon(s[0], s[1], s[2]), s[3] + (s[4] ? ' · ' + ago(s[4]) : '')); c.onclick = () => { if ((z.un || []).length) openZaps(k); else if (replay.has(k)) openZaps(k, true); }; log.append(c); } }
    if (at || !chat.drawn) log.scrollTop = log.scrollHeight; chat.drawn = 1;
  }

  /* ---------- watching zaps and stories ---------- */
  async function fetchZap(id, q) {
    try {
      const r = await fetch(A.server + '/zap/m/' + id + (q || ''), { headers: auth(), cache: 'no-store' }); if (!r.ok) return { err: r.status };
      const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0), m = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); m.url = URL.createObjectURL(new Blob([new Uint8Array(b, 4 + n)], { type: m.ty })); return m;
    } catch (e) { return { err: 0 }; }
  }
  // list: [{ id, n, at, q }]; opt: { story, onDone, mine }
  function watch(list, opt) {
    let i = -1, cur = null, t = 0, left = 0, from = 0, paused = false, gone = false, tick = 0; const L = layer('pop vw', () => { gone = true; clear(); if (opt.onDone) opt.onDone(); load(); }), box = el('div', 'm'), bars = el('div', 'bars'), by = el('div', 'by'), tm = el('div', 'tm'), foot = el('div', 'foot'); L.el.append(box, by, tm); if (opt.story) { list.forEach(() => bars.append(el('i'))); L.el.append(bars); } if (opt.foot) L.el.append(foot);
    function clear() { clearTimeout(t); clearInterval(tick); if (cur) { if (cur.v) cur.v.pause(); URL.revokeObjectURL(cur.url); } cur = null; box.replaceChildren(); }
    async function step(d) {
      clear(); i = Math.max(0, i + d); if (i >= list.length) return L.close(); const it = list[i], my = i; if (opt.story) [...bars.children].forEach((b, n) => b.style.setProperty('--p', n < i ? '100%' : '0%'));
      by.replaceChildren(avatar(it.n)); const x = el('div', '', it.n); x.append(el('small', '', ago(it.at))); by.append(x); tm.replaceChildren(); box.append(el('div', 'spin')); foot.replaceChildren();
      const m = await fetchZap(it.id, it.q); if (gone || i !== my) { if (m.url) URL.revokeObjectURL(m.url); return; } box.replaceChildren();
      if (m.err !== undefined) { snack(m.err === 410 ? 'This one is already gone.' : m.err === 0 ? 'Couldn’t reach the server.' : 'This can’t be opened.'); if (list[i + 1]) return step(1); return L.close(); }
      cur = m; if (opt.onSeen) opt.onSeen(it); const fill = Math.abs(m.w / m.h / (box.clientWidth / box.clientHeight) - 1) < .14 ? 'cov' : ''; let e;
      if (m.k === 'video') { e = m.v = el('video', fill); e.playsInline = true; e.setAttribute('playsinline', ''); e.src = m.url; } else { e = el('img', fill); e.src = m.url; e.alt = 'From ' + m.by; } box.append(e); if (m.ov) { const o = el('img', fill); o.src = m.ov; o.alt = ''; box.append(o); }
      const inf = !opt.story && !m.s, secs = m.k === 'video' ? 0 : opt.story ? m.s || 5 : m.s; if (opt.foot) opt.foot(foot, it, m, L); if (!opt.mine && !opt.adm) tm.append(rb(IC.flag, 'Report', () => report(it, L), '')); let ring = null;
      if (!opt.story && !inf) { const s = document.createElement('span'); s.innerHTML = '<svg class="cd" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="14" pathLength="100" stroke-dasharray="100 100" transform="rotate(-90 18 18)"/></svg>'; ring = s.querySelector('circle'); tm.append(s.firstChild); }
      const prog = p => { if (opt.story) bars.children[i].style.setProperty('--p', p * 100 + '%'); if (ring) ring.setAttribute('stroke-dasharray', (1 - p) * 100 + ' 100'); };
      if (m.v) { m.v.loop = inf; m.v.onended = () => { if (!inf) step(1); }; m.v.ontimeupdate = () => prog(Math.min(1, m.v.currentTime / (m.dur || m.v.duration || 1))); m.v.onerror = () => { snack('This browser can’t play this video.'); }; m.v.play().catch(() => { m.v.muted = true; m.v.play().catch(() => {}); }); }
      else if (!inf) { await e.decode().catch(() => {}); if (gone || cur !== m) return; left = secs * 1000; from = performance.now(); t = setTimeout(() => step(1), left); tick = setInterval(() => { if (!paused) prog(1 - (left - (performance.now() - from)) / (secs * 1000)); }, 50); }
    }
    const pause = on => { if (on === paused || !cur) return; paused = on; if (cur.v) { if (on) cur.v.pause(); else cur.v.play().catch(() => {}); } else if (left) { if (on) { left -= performance.now() - from; clearTimeout(t); } else { from = performance.now(); t = setTimeout(() => step(1), left); } } };
    L.pause = pause; let dn = null; box.onpointerdown = e => { dn = [e.clientX, e.clientY, Date.now()]; if (opt.story) L.h = setTimeout(() => pause(true), 220); }; box.onpointerup = e => { clearTimeout(L.h); if (!dn) return; const dy = e.clientY - dn[1], quick = Date.now() - dn[2] < 260, was = paused; dn = null; pause(false); if (dy > 90) return L.close(); if (!quick && (was || opt.story)) return; if (!cur) return; step(opt.story && e.clientX - box.getBoundingClientRect().left < box.clientWidth * .3 ? -1 : 1); }; box.onpointercancel = () => { dn = null; clearTimeout(L.h); pause(false); };
    step(1); return L;
  }
  function openZaps(k, again) {
    const c = Z.c[k]; if (!c) return; if (again) { const r = replay.get(k); replay.delete(k); if (!r || Date.now() - r.seen > 290000) return paint(); return watch([{ id: r.id, n: c.n, at: r.at, q: '?rp=1' }], {}); }
    const list = (c.un || []).map(u => ({ id: u.id, n: c.n, at: u.at }));
    watch(list, { onSeen: it => { c.un = (c.un || []).filter(u => u.id !== it.id); replay.set(k, { id: it.id, at: it.at, seen: Date.now() }); setTimeout(() => { const r = replay.get(k); if (r && r.id === it.id) { replay.delete(k); paint(); } }, 285000); }, onDone: () => { if (replay.has(k)) snack('Hold the chat to replay it once'); } });
  }
  async function report(it, L) {
    L.pause(true); if (!confirm('Report this from ' + it.n + '? A copy is kept for The Arcade’s admins to look at.')) return L.pause(false);
    const r = await zpost('report', { id: it.id, why: '' }); snack(r.status === 200 ? 'Thanks. An admin will look at it.' : why(r)); L.close();
    if (r.status === 200 && confirm('Block ' + it.n + ' too? They won’t be able to send you anything.')) { await A.api('block', { method: 'POST', auth: true, body: { name: it.n, on: 1 } }); load(); }
  }
  function playStory(k) {
    const s = Z.st[k]; if (!s) return; const first = s.l.findIndex(x => !seen.has(x.id)), list = s.l.slice(Math.max(0, first)).map(x => ({ id: x.id, n: s.n, at: x.at, q: '?st=1' }));
    watch(list, { story: 1, onSeen: it => markSeen(it.id), foot: (f, it, m, L) => { const i = el('input'); i.placeholder = 'Reply to ' + it.n; i.maxLength = 400; i.setAttribute('aria-label', 'Reply'); i.onfocus = () => L.pause(true); i.onblur = () => L.pause(false); const go1 = async () => { const t = i.value.trim(); if (!t) return; i.value = ''; i.blur(); const r = await A.api('dm', { method: 'POST', auth: true, body: { to: it.n, text: '(about your story) ' + t } }); snack(r.status === 200 ? 'Sent' : why(r)); }; i.onkeydown = e => { if (e.key === 'Enter') go1(); }; f.append(i, rb(IC.send, 'Send reply', go1)); } });
  }
  function playMine(at) {
    watch(Z.my.slice(at || 0).map(x => ({ id: x.id, n: me(), at: x.at, q: '?st=1' })), { story: 1, mine: 1, foot: (f, it, m, L) => { const b = btn('Who’s seen it', async () => { L.pause(true); const r = await zget('views?id=' + it.id), Q = page('Seen by'); (r.l || []).forEach(v => { const d = el('div', 'rw'), tx = el('div', 'tx'); tx.append(el('b', '', v.n), el('small', '', ago(v.at))); d.append(avatar(v.n), tx); Q.body.append(d); }); if (!(r.l || []).length) Q.body.append(none('Nobody yet')); }, 'ghost'); f.append(b, el('span', 'grow'), rb(IC.bin, 'Delete from your story', async () => { L.pause(true); if (!confirm('Delete this from your story?')) return L.pause(false); await zpost('del', { id: it.id }); L.close(); })); f.children[1].style.flex = 1; } });
  }

  /* ---------- stories ---------- */
  let feed = null, feedAt = 0; async function getFeed() { if (feed && Date.now() - feedAt < 300000) return feed; const r = await clips('feed?tab=foryou&me=' + encodeURIComponent(me())); if (r) { feed = (r.clips || []).sort((a, b) => b.hot - a.hot); feedAt = Date.now(); } return feed || []; }
  function drawStories() {
    const v = $('v-stories'), old = v.querySelector('.bd'), top = old ? old.scrollTop : 0, keep = v.querySelector('.tiles'), b = el('div', 'bd'); v.replaceChildren(head('Stories'), b); const cs = el('div', 'circles');
    const c = (n, label, ring, fn) => { const x = el('button'); x.type = 'button'; let a = avatar(n); if (ring) { const r = el('span', 'ring' + (ring === 2 ? ' seen' : '')); r.append(a); a = r; } x.append(a, el('span', 't', label)); x.onclick = fn; return x; };
    if (me()) cs.append(c(me(), storyUp === 'sending' ? 'Posting…' : Z.my.length ? 'My story' : 'Add story', Z.my.length ? 1 : 0, () => Z.my.length ? playMine() : go('cam')));
    const L = Object.entries(Z.st).map(([k, s]) => ({ k, n: s.n, at: s.l[s.l.length - 1].at, old: s.l.every(x => seen.has(x.id)) })).sort((a, x) => a.old - x.old || x.at - a.at); L.forEach(s => cs.append(c(s.n, s.n, s.old ? 2 : 1, () => playStory(s.k))));
    b.append(el('div', 'sec', 'Friends'), cs); if (!me()) b.append(none('Make an account to see stories', '', 'Make an account', needAccount)); else if (!L.length) b.append(none('No stories right now', 'When friends add to their story, it shows here for 24 hours.'));
    b.append(el('div', 'sec', 'Discover')); const g = keep || el('div', 'tiles'); b.append(g); b.scrollTop = top; if (keep && keep.children.length) return;
    getFeed().then(l => { g.replaceChildren(...l.filter(x => x.p).slice(0, 24).map(x => { const a = el('a'), s = el('span', '', x.t || (game(x.g) || {}).title || 'Post'); a.href = 'social.html#c=' + x.id; a.style.backgroundImage = 'url("' + x.p + '")'; s.append(el('small', '', x.by)); a.append(s); return a; })); if (!g.children.length) g.replaceWith(none('Nothing here yet', 'Posts from Social show up here.')); });
  }

  /* ---------- spotlight: the videos on Social, one per screen ---------- */
  let spotIO = null; function spotOff() { document.querySelectorAll('#v-spot video').forEach(v => v.pause()); }
  async function drawSpot() {
    const v = $('v-spot'); if (v.firstChild) return; const box = el('div', 'sp'); v.append(box); box.append(none('Loading…')); const l = (await getFeed()).filter(x => x.k !== 'photo' && x.k !== 'text' && !x.x).slice(0, 40); box.replaceChildren(); if (!l.length) { box.append(none('No videos yet', 'Clips and videos posted on Social show here.', 'Open Social', () => { location.href = 'social.html'; })); setTimeout(() => { if (tab !== 'spot') v.replaceChildren(); }, 60000); return; }
    spotIO = new IntersectionObserver(es => es.forEach(e => { const s = e.target, vd = s.querySelector('video'); if (!e.isIntersecting || tab !== 'spot') return vd.pause(); const play = () => { if (tab === 'spot') vd.play().catch(() => { vd.muted = true; vd.play().catch(() => {}); }); }; if (vd.src) return play(); fetch(A.server + '/clips/v/' + s._c.id).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(bl => { vd.src = URL.createObjectURL(bl); play(); }).catch(() => {}); }), { root: box, threshold: .6 });
    l.forEach(x => { const s = el('section'), vd = el('video'), inf = el('div', 'inf'), b = el('b'), sd = el('div', 'sd'), g = game(x.g); s._c = x; if (x.p) s.style.backgroundImage = 'url("' + x.p + '")'; vd.loop = true; vd.playsInline = true; vd.setAttribute('playsinline', ''); vd.preload = 'none'; vd.onclick = () => vd.paused ? vd.play() : vd.pause(); b.append(avatar(x.by), x.by); inf.append(b, el('div', '', x.t || ''));
      if (g) { const a = el('a', '', '🎮 Play ' + g.title); a.href = 'play.html?game=' + encodeURIComponent(x.g); a.style.cssText = 'font-weight:700;display:inline-block;margin-top:6px'; inf.append(a); } const n = el('span', '', x.lk || ''), lk = rb(IC.heart, 'Like', async () => { if (!me()) return needAccount(); x.me = x.me ? 0 : 1; x.lk += x.me ? 1 : -1; lk.classList.toggle('on', !!x.me); n.textContent = x.lk || ''; try { await fetch(A.server + '/clips/like', { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, auth()), body: JSON.stringify({ id: x.id, on: x.me }) }); } catch (e) {} }, x.me ? 'on' : ''), cm = rb(IC.chat, 'Comments', () => { location.href = 'social.html#c=' + x.id; }); sd.append(lk, n, cm, el('span', '', x.cm || '')); s.append(vd, inf, sd); box.append(s); spotIO.observe(s); });
  }

  /* ---------- the arcade map: which game friends are in, never where anyone is ---------- */
  const SPOTS = [[430, 500], [170, 230], [650, 200], [690, 480], [160, 560], [410, 250], [300, 790], [610, 790], [130, 880], [760, 930]];
  const ISLE = '<svg viewBox="0 0 168 150" aria-hidden="true"><path d="M20 84c-8-34 24-62 62-64 44-3 74 22 70 60-3 34-34 52-72 51S27 114 20 84z" fill="#0d4f86" opacity=".35" transform="translate(4 9)"/><path d="M18 80c-8-34 24-64 64-66 46-3 76 22 72 62-3 34-36 54-74 53S25 110 18 80z" fill="#f6e1a4"/><path d="M29 78c-6-27 20-52 54-53 38-2 64 18 60 51-3 27-30 44-62 43S35 104 29 78z" fill="#7bd66f"/><path d="M36 58l9-20 9 20zM118 50l8-18 8 18z" fill="#2f8f4e"/></svg>';
  let mapAt = null;
  function drawMap() {
    const v = $('v-map'), h = head('Arcade map'), box = el('div', 'map'), sea = el('div', 'sea'), old = v.querySelector('.map'); if (old) mapAt = [old.scrollLeft, old.scrollTop]; h.style.position = 'absolute'; h.style.left = h.style.right = 0; h.style.zIndex = 4; v.replaceChildren(box, h, el('div', 'mapnote', 'Friends show up in the game they’re playing. Zap never uses or shares where you are.')); box.append(sea);
    const here = friends().filter(n => online[lc(n)]), by = {}; if (me()) (by.home = by.home || []).push(me()); here.forEach(n => { const g = game(online[lc(n)]) ? online[lc(n)] : 'home'; (by[g] = by[g] || []).push(n); });
    const ids = ['home'].concat(Object.keys(by).filter(g => g !== 'home')); for (const g of window.GAMES || []) { if (ids.length >= SPOTS.length) break; if (!ids.includes(g.id) && g.thumb) ids.push(g.id); }
    ids.slice(0, SPOTS.length).forEach((id, i) => { const [x, y] = SPOTS[i], g = game(id), b = el('button', 'isle'), im = el('img'); b.type = 'button'; b.innerHTML = ISLE; im.src = g ? g.thumb : 'icon-192.png'; im.alt = ''; b.append(im, el('span', '', g ? g.title : 'The Arcade')); b.style.left = x + 'px'; b.style.top = y + 'px'; b.onclick = () => { if (g) location.href = 'play.html?game=' + encodeURIComponent(id); }; sea.append(b);
      (by[id] || []).slice(0, 8).forEach((n, j, a) => { const p = el('button', 'folk'); p.type = 'button'; p.append(avatar(n), el('br'), el('small', '', n === me() ? 'Me' : n + (standby[lc(n)] ? ' 💤' : ''))); p.style.left = x + (j - (a.length - 1) / 2) * 58 + 'px'; p.style.top = y - 50 - (j % 2) * 20 + 'px'; p.onclick = () => n === me() ? openMe() : openChat(n); sea.append(p); }); });
    if (mapAt) { box.scrollLeft = mapAt[0]; box.scrollTop = mapAt[1]; } else { box.scrollLeft = 430 - box.clientWidth / 2; box.scrollTop = 480 - box.clientHeight / 2; } let d = null; box.onpointerdown = e => { if (e.pointerType === 'mouse') d = [e.clientX, e.clientY, box.scrollLeft, box.scrollTop]; }; box.onpointermove = e => { if (d) { box.scrollLeft = d[2] - e.clientX + d[0]; box.scrollTop = d[3] - e.clientY + d[1]; } }; box.onpointerup = box.onpointerleave = () => { d = null; };
  }

  /* ---------- finding and adding people ---------- */
  let players = null; const getPlayers = async () => { if (!players) { const r = await A.api('players'); if (r.status === 200) players = r.players.map(p => p[0]); } return players || []; };
  async function friend(n, op) { if (!me()) return needAccount(); const r = await A.api('friend', { method: 'POST', auth: true, body: { name: n, op } }); if (r.status !== 200) return snack(r.status === 404 ? 'No player called that.' : why(r)); if (soc) { if (r.v) soc.f[lc(n)] = r.v; else delete soc.f[lc(n)]; } paint(); }
  function person(n) { const k = lc(n), f = soc && soc.f[k], d = el('div', 'rw'), tx = el('div', 'tx'); d.tabIndex = 0; tx.append(el('b', '', n), el('small', '', !f ? 'Player' : f.st === 'f' ? 'Friend' + (streak(k) ? ' · ' + streak(k) : '') : f.st === 'in' ? 'Wants to be your friend' : 'Request sent')); d.append(avatar(n), tx, f && f.st === 'f' ? btn('Chat', () => openChat(n), 'ghost') : f && f.st === 'in' ? btn('Accept', () => friend(n, 'add'), 'accent') : f ? btn('Undo', () => friend(n, 'remove'), 'ghost') : btn('+ Add', () => friend(n, 'add'), 'accent')); return d; }
  function people(title, ph, browse) {
    if (!me()) return needAccount(); const L = page(title), f = el('div', 'find'), q = el('input'), list = el('div'); q.type = 'search'; q.placeholder = ph; q.setAttribute('aria-label', ph); f.append(q); L.body.append(f, list);
    L.redraw = async () => { const t = lc(q.value.trim()), all = await getPlayers(); if (!L.el.isConnected) return; list.replaceChildren(); const put = (h, l) => { if (l.length) list.append(el('div', 'sec', h), ...l.slice(0, 40).map(person)); }, f2 = (soc && soc.f) || {};
      if (t) { const l = all.filter(n => lc(n).includes(t) && lc(n) !== lc(me())).sort((a, b) => (lc(b) === t) - (lc(a) === t) || (lc(b).startsWith(t)) - (lc(a).startsWith(t))); put('Players', l); if (!l.length) list.append(none('Nobody matches that')); return; }
      put('Added you', Object.values(f2).filter(x => x.st === 'in').map(x => x.n)); if (browse) put('Players online', Object.keys(online).filter(k => !f2[k] && k !== lc(me())).map(k => all.find(n => lc(n) === k)).filter(Boolean)); put('Waiting', Object.values(f2).filter(x => x.st === 'out').map(x => x.n)); if (!browse) put('Friends', friends()); if (!list.children.length) list.append(none('Search for a username', 'Type a friend’s Arcade name above.')); };
    redraws.add(L.redraw); q.oninput = L.redraw; L.redraw(); if (!browse) q.focus();
  }
  const openAdd = () => people('Add friends', 'Find a username', true), openFind = () => people('Search', 'Search', false);

  /* ---------- your profile ---------- */
  function openMe() {
    if (!me()) return needAccount(); const L = page('Profile', '', rb(IC.add, 'Add friends', openAdd)), b = L.body; L.redraw = () => {
      const fr = friends(), d = el('div', 'me'), ch = el('div', 'chips'), best = Math.max(0, ...Object.values(Z.c).map(c => (c.sk && c.sk.n) || 0)); ch.append(el('span', '', '⚡ ' + (Z.score || 0) + ' score'), el('span', '', '👥 ' + fr.length + (fr.length === 1 ? ' friend' : ' friends')), ...(best ? [el('span', '', '🔥 ' + best + ' best streak')] : [])); d.append(avatar(me()), el('h2', '', me()), ch);
      const row = (ic, t, s, fn) => { const r = el('button', 'rw'), tx = el('div', 'tx'), i = el('span', 'rb'); r.type = 'button'; i.innerHTML = svg(ic); i.style.background = 'var(--row)'; tx.append(el('b', '', t), el('small', '', s)); r.append(i, tx); r.onclick = fn; return r; };
      b.replaceChildren(d, el('div', 'sec', 'My story'), Z.my.length ? row(IC.eye, 'My story', Z.my.length + (Z.my.length === 1 ? ' zap' : ' zaps') + ' · newest ' + ago(Z.my[Z.my.length - 1].at), () => playMine()) : row(IC.cam, 'Add to my story', 'Friends see it for 24 hours', () => { L.close(); go('cam'); }), row(IC.cards, 'Memories', 'Saved on this device', openMem), el('div', 'sec', 'More'), row(IC.add, 'Add friends', 'Find players by name', openAdd), row(IC.people, 'Account and profile picture', 'Change them on Social', () => { location.href = 'social.html#me'; }));
      if (A.isAdmin && A.isAdmin()) b.append(row(IC.shield, 'Reported zaps', 'Admins only', openReports)); b.append(row(IC.back, 'Back to Social', 'The Arcade', () => { location.href = 'social.html'; }), el('div', 'none', 'Zaps are deleted after they’re opened, and stories after 24 hours. Someone could still take a screenshot, so only send what you’re happy to share.'));
    }; redraws.add(L.redraw); L.redraw();
  }
  async function openReports() {
    const L = page('Reported zaps'), r = await zget('reports'), b = L.body; if (r.status !== 200) return b.append(none(why(r))); if (!r.l.length) b.append(none('Nothing reported')); r.l.forEach(x => { const d = el('div', 'rw'), tx = el('div', 'tx'); tx.append(el('b', '', x.by), el('small', '', 'Reported by ' + x.rep.map(y => y.n).join(', ') + ' · ' + ago(x.at))); d.append(avatar(x.by), tx, btn('Look', () => watch([{ id: x.id, n: x.by, at: x.at, q: '?adm=1' }], { adm: 1 }), 'ghost'), btn('Delete', async () => { if (confirm('Delete it for everyone and close the report?')) { await zpost('resolve', { id: x.id }); d.remove(); } }, 'ghost')); b.append(d); }); }

  /* ---------- Memories: kept in this browser only ---------- */
  const db = () => new Promise((ok, no) => { const r = indexedDB.open('arcade-zap', 1); r.onupgradeneeded = () => r.result.createObjectStore('mem', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (mode, f) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('mem', mode), q = f(t.objectStore('mem')); t.oncomplete = () => { d.close(); ok(q && q.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }); };
  async function memAdd(o) { let p = ''; try { p = await poster(o); } catch (e) {} const buf = await o.blob.arrayBuffer(); await tx('readwrite', s => s.put(Object.assign({}, o, { id: Date.now(), blob: undefined, buf, ty: o.blob.type, p }))).catch(() => snack('This browser is out of space.')); memIcon(); }
  async function poster(o) { const u = URL.createObjectURL(o.blob), c = el('canvas'); c.width = 180; c.height = 300; const g = c.getContext('2d'); let m, w, h; if (o.k === 'photo') { m = new Image(); m.src = u; await m.decode(); w = m.naturalWidth; h = m.naturalHeight; } else { m = el('video'); m.muted = true; m.playsInline = true; m.src = u; await new Promise((r, n) => { m.onloadeddata = r; m.onerror = n; setTimeout(n, 4000); }); w = m.videoWidth; h = m.videoHeight; } const s = Math.max(180 / w, 300 / h); g.drawImage(m, 90 - w * s / 2, 150 - h * s / 2, w * s, h * s); URL.revokeObjectURL(u); return c.toDataURL('image/jpeg', .7); }
  async function memIcon() { try { const l = await tx('readonly', s => s.getAll()); const x = l[l.length - 1]; $('memB').style.backgroundImage = x && x.p ? 'url("' + x.p + '")' : ''; $('memB').innerHTML = x && x.p ? '' : svg(IC.cards); } catch (e) {} }
  async function openMem() {
    const L = page('Memories', '', rb(IC.photo, 'Use a photo or video', pickFile)), g = el('div', 'mem'); L.body.append(g); let l = []; try { l = await tx('readonly', s => s.getAll()); } catch (e) {} if (!l.length) return L.body.append(none('No memories yet', 'Press the save button after you take a photo or video. They stay on this device, and only you can see them.', 'Use a photo', pickFile));
    l.reverse().forEach(x => { const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', (x.k === 'photo' ? 'Photo' : 'Video') + ' from ' + new Date(x.id).toLocaleString()); if (x.p) b.style.backgroundImage = 'url("' + x.p + '")'; if (x.k === 'video') b.append(el('em', '', '▶ ' + Math.round(x.dur) + 's')); g.append(b);
      b.onclick = () => { const blob = new Blob([x.buf], { type: x.ty }), E = edit(Object.assign({}, x, { blob })), t = E.el.querySelector('.ed-foot'), sv = t.firstChild; const dl = rb(IC.save, 'Save to this device', () => { const a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'zap-' + x.id + (x.k === 'photo' ? '.jpg' : /mp4/.test(x.ty) ? '.mp4' : '.webm'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }), rm = rb(IC.bin, 'Delete', async () => { if (!confirm('Delete this from Memories?')) return; await tx('readwrite', s => s.delete(x.id)).catch(() => {}); memIcon(); b.remove(); E.close(); }); sv.replaceWith(dl, rm); }; });
  }

  /* ---------- go ---------- */
  tools(); setLens(0); memIcon(); route(); load();
  if (window.ArcadeOnline) { ArcadeOnline.start('social'); ArcadeOnline.onNames((n, s) => { online = n || {}; standby = s || {}; if (tab === 'map') drawMap(); }); }
  const prev = A.onReady; A.onReady = function () { if (prev) prev(); load(); };
  let was = A.kind() + A.name(); setInterval(() => { const n = A.kind() + A.name(); if (n !== was) { was = n; load(); } if (chat) window.ArcadeDmOpen = document.hidden ? '' : chat.k; }, 1000);
  window.ArcadeZap = { _test: { edit, send, load, state: () => ({ Z, soc, tab, lens: lens && lens.id, faces: stage && stage.faces, cost: stage && stage.cost(), chat: chat && chat.k, rec: !!rec, stack: stack.length }), setLens, shoot, pick: c => { still = c; gate(''); tools(); sized(); drawStill(); } } };
})();
