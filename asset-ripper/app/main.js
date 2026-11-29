// Asset Ripper — desktop app.
// A window with an address bar: enter a link, the site opens in the view below with the asset-ripper panel
// injected at page start (so live capture sees everything from the first request). Downloads are saved to
// ~/Downloads/Asset Ripper/<site>/ without a dialog.
const { app, BrowserWindow, WebContentsView, ipcMain, session, shell, Menu, nativeImage, webFrameMain, net } = require("electron");
const path = require("path");
const fs = require("fs");

const TOOLBAR = 46;
const RIPPER_FILE = path.join(__dirname, "asset-ripper.js");
let RIPPER = "";
try { RIPPER = fs.readFileSync(RIPPER_FILE, "utf8"); } catch (e) { console.error("asset-ripper.js missing:", e.message); }

let win = null, view = null, siteSession = null, showingSite = false;
let store = { recent: [], rip: true, bypassCsp: true, ui: "cockpit" };
const cockpit = () => store.ui !== "classic";
let viewBox = { x: 0, y: 0, width: 0, height: 0, visible: false }; // cockpit: where the VIEW pane is

// ── mobile mode: load a site as a phone / tablet (UA + client hints, touch, viewport, DPR, orientation), per site ──
const DEVICES = {
  iphone: { name: "iPhone 15", w: 393, h: 852, dpr: 3, platform: "iPhone", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1", ch: null },
  pixel: { name: "Pixel 8", w: 412, h: 915, dpr: 2.625, platform: "Linux armv81", ua: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36", ch: { platform: "Android", platformVersion: "14.0.0", model: "Pixel 8", mobile: true } },
  ipad: { name: "iPad Air", w: 820, h: 1180, dpr: 2, platform: "iPad", ua: "Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1", ch: null },
};
let mobileOn = null; // what's applied to the view right now: { device, orient } or null
const mobileFor = (url) => { const m = store.mobile && store.mobile[hostOf(url)]; return m && DEVICES[m.device] ? m : null; };
const devSize = (m) => { const d = DEVICES[m.device]; return m.orient === "landscape" ? { w: d.h, h: d.w } : { w: d.w, h: d.h }; };
async function cdp(method, params) {
  const dbg = view.webContents.debugger;
  if (!dbg.isAttached()) dbg.attach("1.3");
  return Promise.race([dbg.sendCommand(method, params || {}), new Promise((_, rej) => setTimeout(() => rej(new Error(method + " timed out")), 3000))]);
}
async function applyMobile(m) {
  const wc = view.webContents;
  try {
    if (m) {
      const d = DEVICES[m.device], sz = devSize(m), box = mobileBox(m);
      wc.setUserAgent(d.ua);
      await cdp("Emulation.setUserAgentOverride", { userAgent: d.ua, platform: d.platform, userAgentMetadata: d.ch ? { brands: [{ brand: "Chromium", version: "126" }, { brand: "Google Chrome", version: "126" }], fullVersion: "126.0.0.0", architecture: "", ...d.ch } : undefined });
      await cdp("Emulation.setDeviceMetricsOverride", { width: sz.w, height: sz.h, deviceScaleFactor: d.dpr, mobile: true, scale: box.scale,
        screenWidth: sz.w, screenHeight: sz.h, screenOrientation: m.orient === "landscape" ? { type: "landscapePrimary", angle: 90 } : { type: "portraitPrimary", angle: 0 } });
      await cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
      await cdp("Emulation.setEmitTouchEventsForMouse", { enabled: true, configuration: "mobile" });
    } else if (mobileOn) {
      wc.setUserAgent(app.userAgentFallback);
      await cdp("Emulation.setUserAgentOverride", { userAgent: app.userAgentFallback });
      await cdp("Emulation.clearDeviceMetricsOverride");
      await cdp("Emulation.setTouchEmulationEnabled", { enabled: false });
      await cdp("Emulation.setEmitTouchEventsForMouse", { enabled: false });
    }
    mobileOn = m;
  } catch (e) { send("ar:toast", { kind: "err", text: "Mobile mode: " + e.message + " (close the site's dev tools and try again)" }); mobileOn = null; }
  layout();
}
// the device fitted into the space the view has, centred (scale ≤ 1)
function mobileBox(m) {
  const sz = devSize(m), area = viewArea();
  const scale = Math.min(1, area.width / sz.w, area.height / sz.h) || 1;
  const w = Math.round(sz.w * scale), h = Math.round(sz.h * scale);
  return { x: Math.round(area.x + (area.width - w) / 2), y: Math.round(area.y + (area.height - h) / 2), width: w, height: h, scale };
}
const storePath = () => path.join(app.getPath("userData"), "settings.json");
const loadStore = () => { try { store = Object.assign(store, JSON.parse(fs.readFileSync(storePath(), "utf8"))); } catch {} };
const saveStore = () => { try { fs.mkdirSync(path.dirname(storePath()), { recursive: true }); fs.writeFileSync(storePath(), JSON.stringify(store, null, 1)); } catch {} };

// "example.com" → https://example.com · "localhost:8080" → http://localhost:8080 · keeps file:, http:, https:
function normalizeUrl(input) {
  let s = String(input || "").trim();
  if (!s) return null;
  if (/^(https?|file):/i.test(s)) return s;
  if (/^(localhost|127\.|0\.0\.0\.0|\[::1\]|192\.168\.|10\.)/i.test(s)) return "http://" + s;
  if (!/\s/.test(s) && /\.[a-z]{2,}(?:[:/?#]|$)/i.test(s)) return "https://" + s;
  return "https://" + s.replace(/\s+/g, "");
}
// Electron falls back to the home folder when there's no Downloads folder: always use <home>/Downloads.
const rootDir = () => { const d = app.getPath("downloads"); return path.join(d === app.getPath("home") ? path.join(d, "Downloads") : d, "Asset Ripper"); };
const hostOf = (u) => { try { return new URL(u).host.replace(/[^a-z0-9.\-]/gi, "_") || "local"; } catch { return "local"; } };

function send(ch, data) { if (win && !win.isDestroyed()) win.webContents.send(ch, data); }
function state() {
  if (!view) return;
  const wc = view.webContents, nh = wc.navigationHistory;
  send("ar:state", {
    url: showingSite ? wc.getURL() : "", title: showingSite ? wc.getTitle() : "", loading: wc.isLoading(),
    back: showingSite && nh.canGoBack(), forward: showingSite && nh.canGoForward(), rip: store.rip, site: showingSite,
    frames: [...frames.values()].map((f) => ({ n: f.n, origin: f.origin, url: f.url, count: f.count })),
    mobile: mobileOn ? { device: mobileOn.device, orient: mobileOn.orient, name: DEVICES[mobileOn.device].name } : null,
  });
}
function viewArea() {
  if (cockpit()) return { x: Math.round(viewBox.x), y: Math.round(viewBox.y), width: Math.max(0, Math.round(viewBox.width)), height: Math.max(0, Math.round(viewBox.height)) };
  const [w, h] = win.getContentSize();
  return { x: 0, y: TOOLBAR, width: w, height: Math.max(0, h - TOOLBAR) };
}
let lastScale = 1;
function layout() {
  if (!win || !view) return;
  if (mobileOn) {
    const b = mobileBox(mobileOn);
    view.setBounds({ x: b.x, y: b.y, width: b.width, height: b.height });
    if (Math.abs(b.scale - lastScale) > 0.001) { lastScale = b.scale; const sz = devSize(mobileOn), d = DEVICES[mobileOn.device]; cdp("Emulation.setDeviceMetricsOverride", { width: sz.w, height: sz.h, deviceScaleFactor: d.dpr, mobile: true, scale: b.scale, screenWidth: sz.w, screenHeight: sz.h, screenOrientation: mobileOn.orient === "landscape" ? { type: "landscapePrimary", angle: 90 } : { type: "portraitPrimary", angle: 0 } }).catch(() => {}); }
  } else view.setBounds(viewArea());
  if (cockpit()) view.setVisible(showingSite && viewBox.visible);
}
function showSite(on) {
  showingSite = on;
  if (cockpit()) layout(); else view.setVisible(on);
  if (on && (!cockpit() || viewBox.visible)) view.webContents.focus();
  state();
}
async function go(input) {
  const url = normalizeUrl(input);
  if (!url) return;
  showSite(true);
  const m = mobileFor(url);
  if (JSON.stringify(m) !== JSON.stringify(mobileOn)) {
    if (m && !view.webContents.getURL()) await view.webContents.loadURL("about:blank").catch(() => {}); // emulation needs a page to attach to
    await applyMobile(m);
  }
  view.webContents.loadURL(url).catch(() => {});
  store.recent = [{ url, at: Date.now() }, ...store.recent.filter((r) => r.url !== url)].slice(0, 12);
  saveStore();
}
function home() { showSite(false); send("ar:recent", store.recent); }

// Show or hide the panel; open it again if it was closed.
async function togglePanel() {
  if (!showingSite) return;
  const r = await view.webContents.executeJavaScript(`(() => { const h = document.getElementById("__gr_overlay"); if (!h) return null;
    h.style.display = h.style.display === "none" ? "" : "none"; return h.style.display !== "none"; })()`).catch(() => null);
  if (r === null && RIPPER) await view.webContents.executeJavaScript("window.__arApp = true; window.__arHidden = false;\n" + RIPPER).catch(() => {});
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 760, minHeight: 480, backgroundColor: "#0b0c0d", title: "Asset Ripper",
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload-shell.js"), contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  win.loadFile(path.join(__dirname, "shell", cockpit() ? "cockpit.html" : "index.html"));

  siteSession = session.fromPartition("persist:sites");
  view = new WebContentsView({
    webPreferences: { preload: path.join(__dirname, "preload-site.js"), contextIsolation: true, sandbox: true, nodeIntegration: false, nodeIntegrationInSubFrames: true, session: siteSession, backgroundThrottling: false },
  });
  view.setBackgroundColor("#ffffff");
  win.contentView.addChildView(view);
  view.setVisible(false);
  layout();
  win.on("resize", layout);
  win.on("page-title-updated", (e) => e.preventDefault());

  const wc = view.webContents;
  for (const ev of ["did-start-loading", "did-stop-loading", "did-navigate", "did-navigate-in-page", "page-title-updated"]) wc.on(ev, state);
  wc.on("did-navigate", () => { frames.clear(); frameSeq = 0; framesSig = ""; });
  wc.on("did-start-navigation", (d) => { if (!d.isMainFrame || d.isSameDocument) return; const m = mobileFor(d.url); if (JSON.stringify(m) !== JSON.stringify(mobileOn)) applyMobile(m); });
  wc.on("page-title-updated", (e, title) => win.setTitle((title ? title + " — " : "") + "Asset Ripper"));
  wc.on("did-fail-load", (e, code, desc, url, isMain) => { if (isMain && code !== -3) send("ar:toast", { kind: "err", text: "Couldn't load " + url + " (" + desc + ")" }); });
  // Links that open new windows load in the same view.
  wc.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) wc.loadURL(url); return { action: "deny" }; });
  wc.on("before-input-event", (e, input) => {
    if (input.type !== "keyDown") return;
    // cockpit: F1–F12 and Ctrl+` always go to the cockpit, even while you're playing in the VIEW pane
    if (cockpit() && (/^F([1-9]|1[0-2])$/.test(input.key) || (input.control && input.key === "`"))) {
      e.preventDefault(); win.webContents.focus(); send("ck:key", { key: input.key, shift: input.shift, control: input.control }); return;
    }
    const mod = process.platform === "darwin" ? input.meta : input.control;
    if (mod && input.key.toLowerCase() === "l") { e.preventDefault(); win.webContents.focus(); send("ar:focus-url"); }
  });

  // Downloads from the panel (zips, standalone html, reports, tree maps) go straight to the Downloads folder.
  siteSession.on("will-download", (e, item, contents) => {
    const dir = path.join(rootDir(), hostOf(contents.getURL()));
    fs.mkdirSync(dir, { recursive: true });
    let name = item.getFilename() || "download", target = path.join(dir, name), k = 1;
    while (fs.existsSync(target)) { const ext = path.extname(name); target = path.join(dir, path.basename(name, ext) + " (" + k++ + ")" + ext); }
    item.setSavePath(target);
    send("ar:toast", { kind: "info", text: "Saving " + path.basename(target) + "…" });
    item.once("done", (ev, st) => send("ar:download", { state: st, name: path.basename(target), path: target, size: item.getTotalBytes() }));
  });
  // Optional: drop Content-Security-Policy headers so the panel's AI features and blob workers aren't blocked.
  siteSession.webRequest.onHeadersReceived((d, cb) => {
    if (!store.bypassCsp || !d.responseHeaders) return cb({});
    const h = {};
    for (const [k, v] of Object.entries(d.responseHeaders)) if (!/^content-security-policy(-report-only)?$/i.test(k)) h[k] = v;
    cb({ responseHeaders: h });
  });
  win.webContents.on("did-finish-load", () => { send("ar:recent", store.recent); state(); });
}

// ── cross-origin frames: poll each frame's agent, relay its files to the page's ripper ──
const frames = new Map(); // "processId:routingId" → { key, n, origin, url, title, w, h, count, since, doc }
let frameSeq = 0, framesSig = "";
async function pollFrames() {
  if (!showingSite || !view) return;
  const top = view.webContents.mainFrame;
  let list = [];
  try { list = top.framesInSubtree; } catch { return; }
  const alive = new Set();
  for (const f of list) {
    if (f === top) continue;
    let origin = "";
    try { origin = f.origin; } catch { continue; }
    if (!origin || origin === "null" || origin === top.origin) continue;
    const key = f.processId + ":" + f.routingId;
    alive.add(key);
    let rec = frames.get(key);
    if (!rec) { rec = { key, n: ++frameSeq, origin, since: 0, count: 0, doc: "" }; frames.set(key, rec); }
    let r = null;
    try { r = await f.executeJavaScript("window.__arAgent ? window.__arAgent.list(" + rec.since + ") : null"); } catch {}
    if (!r) continue;
    if (r.doc !== rec.doc) { // a new document in that frame: start its list over
      if (rec.doc) { try { r = await f.executeJavaScript("window.__arAgent.list(0)"); } catch { continue; } }
      rec.doc = r.doc; rec.count = 0;
    }
    Object.assign(rec, { origin: r.origin, url: r.url, title: r.title, w: r.w, h: r.h, since: r.n, count: r.n });
    if (r.items.length) top.executeJavaScript("window.__assetRipper && window.__assetRipper.api && window.__assetRipper.api.frameItems(" + JSON.stringify({ key, origin: r.origin, url: r.url, items: r.items }) + ")").catch(() => {});
  }
  for (const k of [...frames.keys()]) if (!alive.has(k)) frames.delete(k);
  const sig = [...frames.values()].map((f) => f.key + f.count).join();
  if (sig !== framesSig) { framesSig = sig; state(); }
}
setInterval(() => { pollFrames().catch(() => {}); }, 1000);
const frameByKey = (key) => { const [p, r] = String(key).split(":").map(Number); try { return webFrameMain.fromId(p, r) || null; } catch { return null; } };
ipcMain.handle("ar:frame-fetch", async (e, key, url, max) => {
  if (!view || e.sender !== view.webContents) return { error: "not allowed" };
  const f = frameByKey(key);
  if (!f) return { error: "frame gone" };
  try { return await f.executeJavaScript("window.__arAgent ? window.__arAgent.fetchB64(" + JSON.stringify(url) + "," + (max || 0) + ") : { error: 'no agent' }"); } catch (err) { return { error: String(err && err.message || err) }; }
});
// auto-play bot: trusted input + screenshots for the page's ripper (only the site view's top frame may ask)
ipcMain.handle("ar:input", async (e, ev) => {
  if (!view || e.sender !== view.webContents || e.senderFrame !== view.webContents.mainFrame) return { error: "not allowed" };
  // a hidden view gets no input events (they'd never be acknowledged): the page uses synthetic events instead
  if (!view.getVisible() || view.getBounds().width < 2) return { error: "hidden" };
  try {
    if (ev.type === "click") {
      // sendInputEvent: trusted input without waiting for an acknowledgement (touch emulation turns it into taps)
      const wc = view.webContents, x = Math.round(+ev.x || 0), y = Math.round(+ev.y || 0);
      wc.sendInputEvent({ type: "mouseMove", x, y });
      wc.sendInputEvent({ type: "mouseDown", x, y, button: "left", clickCount: 1 });
      await new Promise((r) => setTimeout(r, 50));
      wc.sendInputEvent({ type: "mouseUp", x, y, button: "left", clickCount: 1 });
    } else if (ev.type === "key") {
      const k = String(ev.key || ""), text = k.length === 1 ? k : k === "Enter" ? "\r" : undefined;
      const base = { key: k, code: String(ev.code || ""), windowsVirtualKeyCode: +ev.keyCode || 0, nativeVirtualKeyCode: +ev.keyCode || 0 };
      await cdp("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", text, ...base });
      await new Promise((r) => setTimeout(r, Math.max(30, Math.min(2000, +ev.ms || 120))));
      await cdp("Input.dispatchKeyEvent", { type: "keyUp", ...base });
    }
    return { ok: true };
  } catch (err) { return { error: String(err && err.message || err) }; }
});
ipcMain.handle("ar:shot", async (e) => {
  if (!view || e.sender !== view.webContents) return null;
  const img = await view.webContents.capturePage();
  const sz = img.getSize(), sc = Math.min(1, 1024 / Math.max(sz.width, sz.height, 1));
  const small = sc < 1 ? img.resize({ width: Math.round(sz.width * sc), height: Math.round(sz.height * sc) }) : img;
  const s2 = small.getSize();
  return { b64: small.toJPEG(60).toString("base64"), w: s2.width, h: s2.height };
});
ipcMain.handle("ar:net-fetch", async (e, url) => {
  if (!view || e.sender !== view.webContents) return { error: "not allowed" };
  if (!/^https:\/\/web\.archive\.org\//.test(url)) return { error: "only web.archive.org" };
  try { const r = await net.fetch(url, { session: siteSession }); const b = Buffer.from(await r.arrayBuffer()); return { status: r.status, url: r.url, b64: b.toString("base64") }; }
  catch (err) { return { error: String(err && err.message || err) }; }
});
ipcMain.handle("ck:frames", () => [...frames.values()].map((f) => ({ n: f.n, origin: f.origin, url: f.url, title: f.title, w: f.w, h: f.h, count: f.count })));

// ── IPC ──
ipcMain.on("ar:src", (e) => { e.returnValue = store.rip ? { src: RIPPER, hidden: cockpit() } : { src: "" }; }); // the site preload asks once per page
// cockpit ↔ the ripper inside the page
const CK_METHODS = new Set(["snap", "run", "bytes", "refs", "cancel", "ask", "panel", "setField"]);
ipcMain.handle("ck:call", async (e, method, args) => {
  if (!CK_METHODS.has(method) || !showingSite) return { noSite: true };
  const js = "(async () => { const a = window.__assetRipper && window.__assetRipper.api; if (!a) return { noRipper: true }; return await a[" + JSON.stringify(method) + "](..." + JSON.stringify(args || []) + "); })()";
  try { return await view.webContents.executeJavaScript(js, true); } catch (err) { return { error: String(err && err.message || err) }; }
});
ipcMain.on("ck:bounds", (e, b) => { viewBox = Object.assign(viewBox, b); layout(); });
ipcMain.on("ck:focus-site", () => { if (showingSite && viewBox.visible) view.webContents.focus(); });
ipcMain.on("ck:ui", (e, mode) => { store.ui = mode === "classic" ? "classic" : "cockpit"; saveStore(); app.relaunch(); app.exit(0); });
ipcMain.on("ar:go", (e, url) => go(url));
ipcMain.on("ar:nav", (e, what) => {
  const wc = view.webContents, nh = wc.navigationHistory;
  if (what === "back" && nh.canGoBack()) nh.goBack();
  else if (what === "forward" && nh.canGoForward()) nh.goForward();
  else if (what === "reload" && showingSite) wc.reload();
  else if (what === "stop") wc.stop();
  else if (what === "home") home();
});
ipcMain.on("ar:panel", () => togglePanel());
ipcMain.on("ar:rip", (e, on) => { store.rip = !!on; saveStore(); state(); if (showingSite) view.webContents.reload(); });
ipcMain.on("ar:csp", (e, on) => { store.bypassCsp = !!on; saveStore(); });
ipcMain.on("ar:downloads", () => { const d = rootDir(); fs.mkdirSync(d, { recursive: true }); shell.openPath(d); });
ipcMain.on("ar:reveal", (e, p) => { if (typeof p === "string" && p.startsWith(rootDir())) shell.showItemInFolder(p); });
ipcMain.on("ar:devtools", () => { if (showingSite) view.webContents.openDevTools({ mode: "detach" }); });
ipcMain.on("ar:forget", (e, url) => { store.recent = store.recent.filter((r) => r.url !== url); saveStore(); send("ar:recent", store.recent); });
// Cockpit layouts, pane slots and q/w/e macro registers, kept across restarts.
ipcMain.handle("ck:store", (e, patch) => {
  store.ck = Object.assign({ slots: null, layouts: {}, regs: {} }, store.ck);
  if (patch && typeof patch === "object") { for (const k of ["slots", "layouts", "regs"]) if (k in patch) store.ck[k] = patch[k]; saveStore(); }
  return store.ck;
});
// :mobile on|off [iphone|pixel|ipad] [portrait|landscape] — for the current site, remembered per site; reloads it
ipcMain.handle("ck:mobile", async (e, cfg) => {
  if (!showingSite) return { error: "no site open" };
  const url = view.webContents.getURL(), host = hostOf(url);
  store.mobile = store.mobile || {};
  if (cfg && cfg.on) {
    const prev = store.mobile[host] || {};
    store.mobile[host] = { device: DEVICES[cfg.device] ? cfg.device : prev.device || "iphone", orient: cfg.orient === "landscape" || cfg.orient === "portrait" ? cfg.orient : prev.orient || "portrait" };
  } else if (cfg && cfg.on === false) delete store.mobile[host];
  saveStore();
  const m = mobileFor(url);
  await applyMobile(m);
  view.webContents.reload();
  return m ? Object.assign({ host, name: DEVICES[m.device].name }, m, devSize(m)) : { host, off: true };
});
ipcMain.handle("ar:settings", () => ({ mobile: showingSite ? mobileFor(view.webContents.getURL()) : null, devices: Object.fromEntries(Object.entries(DEVICES).map(([k, d]) => [k, d.name])), rip: store.rip, bypassCsp: store.bypassCsp, version: app.getVersion(), ui: store.ui, recent: store.recent, downloads: rootDir() }));
ipcMain.on("ar:clear", async () => { await siteSession.clearStorageData(); await siteSession.clearCache(); send("ar:toast", { kind: "info", text: "Cleared cookies, storage and cache for all sites" }); });

function buildMenu() {
  const mac = process.platform === "darwin";
  const t = [
    ...(mac ? [{ role: "appMenu" }] : []),
    { label: "File", submenu: [
      { label: "Open Link…", accelerator: "CmdOrCtrl+L", click: () => { win.webContents.focus(); send("ar:focus-url"); } },
      { label: "Home", accelerator: "CmdOrCtrl+Shift+H", click: home },
      { label: "Open Downloads Folder", accelerator: "CmdOrCtrl+Shift+D", click: () => ipcMain.emit("ar:downloads") },
      { type: "separator" }, mac ? { role: "close" } : { role: "quit" },
    ] },
    { role: "editMenu" },
    { label: "View", submenu: [
      { label: "Reload Site", accelerator: "CmdOrCtrl+R", click: () => showingSite && view.webContents.reload() },
      { label: cockpit() ? "Switch to Classic UI" : "Switch to Cockpit UI", click: () => ipcMain.emit("ck:ui", null, cockpit() ? "classic" : "cockpit") },
      { label: "Force Reload Site", accelerator: "CmdOrCtrl+Shift+R", click: () => showingSite && view.webContents.reloadIgnoringCache() },
      { label: "Back", accelerator: mac ? "Cmd+[" : "Alt+Left", click: () => view.webContents.navigationHistory.canGoBack() && view.webContents.navigationHistory.goBack() },
      { label: "Forward", accelerator: mac ? "Cmd+]" : "Alt+Right", click: () => view.webContents.navigationHistory.canGoForward() && view.webContents.navigationHistory.goForward() },
      { type: "separator" },
      { label: "Show / Hide Ripper Panel", accelerator: "CmdOrCtrl+Shift+P", click: togglePanel },
      { label: "Site Developer Tools", accelerator: cockpit() ? "CmdOrCtrl+Shift+I" : "F12", click: () => ipcMain.emit("ar:devtools") },
      { type: "separator" },
      { label: "Zoom In", accelerator: "CmdOrCtrl+=", click: () => view.webContents.setZoomLevel(view.webContents.getZoomLevel() + 0.5) },
      { label: "Zoom Out", accelerator: "CmdOrCtrl+-", click: () => view.webContents.setZoomLevel(view.webContents.getZoomLevel() - 0.5) },
      { label: "Actual Size", accelerator: "CmdOrCtrl+0", click: () => view.webContents.setZoomLevel(0) },
      { role: "togglefullscreen" },
    ] },
    { role: "windowMenu" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(t));
}

app.whenReady().then(() => {
  loadStore();
  buildMenu();
  createWindow();
  const arg = process.argv.slice(1).find((a) => /^(https?:\/\/|www\.)/i.test(a)); // "Asset Ripper https://site" opens it directly
  if (arg) win.webContents.once("did-finish-load", () => go(arg));
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
